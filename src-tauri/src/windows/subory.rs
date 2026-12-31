// SPDX-License-Identifier: MPL-2.0
//! Súbory na lístkoch (0024). Kde súbor je, vie len obal: stránka dostane náhodné číslo, meno a príponu a tým číslom si súbor
//! nechá otvoriť. Cestu si obal zapíše, len keď ju človek sám pustí myšou alebo vyberie v okne Windows, a zašifrovanú pre
//! prihláseného človeka ju drží vlastný priečinok, ku ktorému stránka nemá príkaz.

use std::collections::BTreeMap;
use std::ffi::OsStr;
use std::path::{Component, Path, PathBuf, Prefix};
use std::sync::Mutex;

use serde::Serialize;
use windows::core::HSTRING;
use windows::Win32::Foundation::{ERROR_CANCELLED, HWND};
use windows::Win32::Security::Cryptography::{BCryptGenRandom, BCRYPT_USE_SYSTEM_PREFERRED_RNG};
use windows::Win32::System::Com::{
    CoCreateInstance, CoInitializeEx, CoTaskMemFree, CoUninitialize, CLSCTX_INPROC_SERVER,
    COINIT_APARTMENTTHREADED, COINIT_DISABLE_OLE1DDE,
};
use windows::Win32::UI::Shell::{
    FileOpenDialog, IFileOpenDialog, FOS_ALLOWMULTISELECT, FOS_FILEMUSTEXIST, FOS_FORCEFILESYSTEM,
    FOS_NOCHANGEDIR, FOS_NODEREFERENCELINKS, SIGDN_FILESYSPATH,
};

use super::uschova::Uschova;
use super::{chyba, system, Vysledok};

const ZAZNAM: &str = "cesty";
const NAJVIAC: usize = 400;
/// Naraz pustené súbory; viac naraz je skôr omyl.
const NARAZ: usize = 40;

/// Len dokumenty, obrázky, zvuk, video a súbory školských programov. Zoznam toho, čo sa smie, sa na rozdiel od zoznamu
/// zakázaného nedá obísť novým druhom programu alebo skriptu.
const PRIPONY: &str = " pdf doc docx docm dotx odt rtf txt md tex epub \
    xls xlsx xlsm xltx ods csv ppt pptx pptm pps ppsx odp pub one vsd vsdx \
    jpg jpeg png gif webp bmp heic tif tiff svg psd xcf kra cdr ai \
    mp3 wav m4a flac ogg wma aac mid midi mp4 mkv avi mov wmv webm m4v srt \
    zip 7z rar ggb ggt sb3 sb2 sprite3 mblock hex notebook flipchart flp gwb iwb \
    dwg dxf stl 3mf step skp blend musx mscz json xml ics vcf ";

/// Čo sa o súbore dozvie stránka.
#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct Subor {
    id: String,
    meno: String,
    pripona: String,
}

#[derive(Clone, Default, Serialize)]
pub struct Prijate {
    pub subory: Vec<Subor>,
    /// Niektorý sa pridať nedá.
    pub odmietnute: bool,
}

pub struct Subory {
    uschova: Uschova,
    zamok: Mutex<()>,
}

/// Prípona malými písmenami, prázdna pri priečinku. `None`: tento súbor alebo priečinok sa pridať ani otvoriť nesmie.
fn povolena(cesta: &Path, priecinok: bool) -> Option<String> {
    // Len písmeno disku. `\\server\…` by poslalo prihlásenie cudziemu počítaču, `\\?\` a `\\.\` obchádzajú kontroly Windows.
    let mut casti = cesta.components();
    let disk =
        matches!(casti.next(), Some(Component::Prefix(p)) if matches!(p.kind(), Prefix::Disk(_)));
    let koren = matches!(casti.next(), Some(Component::RootDir));
    let text = cesta.to_str()?;
    // Dvojbodka za diskom je skrytý prúd súboru („a.txt:b.exe“); bodku a medzeru na konci mena Windows ticho zahodí.
    let ciste = text.get(2..).is_some_and(|zvysok| !zvysok.contains(':'))
        && !text.contains(['\0', '"', '\u{202e}', '\u{202d}'])
        && !casti.any(|c| !matches!(c, Component::Normal(_)))
        && !text.ends_with(['.', ' ']);
    if !disk || !koren || !ciste || text.len() > 1000 {
        return None;
    }
    if priecinok {
        return Some(String::new());
    }
    let pripona = cesta.extension().and_then(OsStr::to_str)?.to_lowercase();
    PRIPONY
        .split_whitespace()
        .any(|p| p == pripona)
        .then_some(pripona)
}

fn nove_id() -> Vysledok<String> {
    let mut b = [0u8; 16];
    // SAFETY: systém zapíše presne dĺžku poľa.
    unsafe { BCryptGenRandom(None, &mut b, BCRYPT_USE_SYSTEM_PREFERRED_RNG) }
        .ok()
        .map_err(|_| chyba("nejde"))?;
    Ok(b.iter().map(|x| format!("{x:02x}")).collect())
}

impl Subory {
    pub fn nove(priecinok: PathBuf) -> Self {
        Self {
            uschova: Uschova::nova(priecinok),
            zamok: Mutex::new(()),
        }
    }

    fn cesty(&self) -> Vysledok<BTreeMap<String, String>> {
        let Some(b) = self.uschova.nacitaj(ZAZNAM)? else {
            return Ok(BTreeMap::new());
        };
        serde_json::from_slice(&b).map_err(|_| chyba("uschova_poskodena"))
    }

    fn uloz(&self, cesty: &BTreeMap<String, String>) -> Vysledok<()> {
        let b = serde_json::to_vec(cesty).map_err(|_| chyba("nejde"))?;
        self.uschova.uloz(ZAZNAM, &b)
    }

    /// Zapíše si cesty, ktoré smie; ostatné odmietne.
    pub fn prijmi(&self, vybrane: &[PathBuf]) -> Vysledok<Prijate> {
        let _zamok = self.zamok.lock();
        // Poškodený zoznam nesmie brániť pridať nový súbor; staré sa z neho už aj tak nedajú otvoriť. Keď sa však len teraz
        // nedá prečítať, nový zápis by všetky staré zmazal.
        let mut cesty = match self.cesty() {
            Err(e) if e.code == "uschova_poskodena" => BTreeMap::new(),
            c => c?,
        };
        let mut von = Prijate {
            odmietnute: vybrane.len() > NARAZ,
            ..Prijate::default()
        };
        for c in vybrane.iter().take(NARAZ) {
            let dobra = std::fs::metadata(c)
                .ok()
                .and_then(|m| povolena(c, m.is_dir()));
            let meno = c.file_name().and_then(OsStr::to_str);
            let (Some(pripona), Some(meno), Some(cesta)) = (dobra, meno, c.to_str()) else {
                von.odmietnute = true;
                continue;
            };
            if cesty.len() >= NAJVIAC {
                von.odmietnute = true;
                break;
            }
            let id = nove_id()?;
            cesty.insert(id.clone(), cesta.to_string());
            von.subory.push(Subor {
                id,
                meno: meno.to_string(),
                pripona,
            });
        }
        if !von.subory.is_empty() {
            self.uloz(&cesty)?;
        }
        Ok(von)
    }

    /// Cesta sa overuje znova: medzitým mohol na jej mieste vzniknúť priečinok alebo sa zmenil zoznam povolených.
    pub fn otvor(&self, id: &str) -> Vysledok<()> {
        let cesta = {
            let _zamok = self.zamok.lock();
            self.cesty()?.remove(id).ok_or(chyba("niet"))?
        };
        let c = Path::new(&cesta);
        let m = std::fs::metadata(c).map_err(|_| chyba("niet"))?;
        povolena(c, m.is_dir()).ok_or(chyba("nejde"))?;
        // S lomkou na konci je to vždy priečinok; bez nej by Windows mohol spustiť program s tým istým menom vedľa neho.
        let kam = if m.is_dir() && !cesta.ends_with('\\') {
            format!("{cesta}\\")
        } else {
            cesta
        };
        system::otvor(&HSTRING::from(kam.as_str()))
            .then_some(())
            .ok_or(chyba("nejde"))
    }

    pub fn ponechaj(&self, ids: &[String]) -> Vysledok<()> {
        let _zamok = self.zamok.lock();
        let mut cesty = self.cesty()?;
        let bolo = cesty.len();
        cesty.retain(|id, _| ids.contains(id));
        if cesty.len() == bolo {
            return Ok(());
        }
        self.uloz(&cesty)
    }
}

/// Okno Windows na výber súborov nad lístkom. Beží vo vlastnom vlákne, lebo potrebuje vlastné nastavenie COM. Prázdny zoznam:
/// človek okno zavrel.
pub fn vyber(nad: isize) -> Vysledok<Vec<PathBuf>> {
    std::thread::spawn(move || {
        // SAFETY: každému úspešnému zapnutiu COM patrí jedno vypnutie na tom istom vlákne; objekty zaniknú skôr.
        unsafe {
            CoInitializeEx(None, COINIT_APARTMENTTHREADED | COINIT_DISABLE_OLE1DDE)
                .ok()
                .map_err(|_| chyba("nejde"))?;
            let v = dialog(HWND(nad as *mut _));
            CoUninitialize();
            v.map_err(|_| chyba("nejde"))
        }
    })
    .join()
    .map_err(|_| chyba("nejde"))?
}

/// # Safety
/// Na tomto vlákne musí byť zapnutý COM.
unsafe fn dialog(nad: HWND) -> windows::core::Result<Vec<PathBuf>> {
    let okno: IFileOpenDialog = CoCreateInstance(&FileOpenDialog, None, CLSCTX_INPROC_SERVER)?;
    let volby = okno.GetOptions()?;
    // Odkaz (.lnk) ostane odkazom a ako taký sa odmietne, aby neviedol na program.
    okno.SetOptions(
        volby
            | FOS_ALLOWMULTISELECT
            | FOS_FILEMUSTEXIST
            | FOS_FORCEFILESYSTEM
            | FOS_NOCHANGEDIR
            | FOS_NODEREFERENCELINKS,
    )?;
    if let Err(e) = okno.Show(Some(nad)) {
        let zavrel = e.code() == ERROR_CANCELLED.to_hresult();
        return if zavrel { Ok(Vec::new()) } else { Err(e) };
    }
    let vybrane = okno.GetResults()?;
    let mut von = Vec::new();
    for i in 0..vybrane.GetCount()? {
        let meno = vybrane.GetItemAt(i)?.GetDisplayName(SIGDN_FILESYSPATH)?;
        let text = meno.to_string();
        CoTaskMemFree(Some(meno.0 as *const _));
        von.extend(text.ok().map(PathBuf::from));
    }
    Ok(von)
}

#[cfg(test)]
mod skusky {
    use super::*;

    fn p(cesta: &str) -> Option<String> {
        povolena(Path::new(cesta), false)
    }

    #[test]
    fn len_dokumenty_z_disku_s_pismenom() {
        assert_eq!(p(r"C:\Skola\Písomka.DOCX").as_deref(), Some("docx"));
        assert_eq!(p(r"H:\a b\plan.pdf").as_deref(), Some("pdf"));
        for zle in [
            r"C:\a.exe",
            r"C:\a.pdf.lnk",
            r"C:\a.pdf.js",
            r"C:\a",
            r"C:\a.pdf ",
            r"C:\a.pdf.",
            r"C:\a.pdf:b.exe",
            r"C:\a.pdf doc",
            "ľ.pdf",
            r"C:\x\..\a.pdf",
            r"C:a.pdf",
            r"a.pdf",
            r"\a.pdf",
            r"\\server\zdielane\a.pdf",
            r"\\?\C:\a.pdf",
            r"\\.\C:\a.pdf",
            r"\\?\UNC\server\a\b.pdf",
            "C:\\gpj.\u{202e}fdp.pdf",
            "https://a.sk/a.pdf",
        ] {
            assert_eq!(p(zle), None, "{zle}");
        }
        assert_eq!(povolena(Path::new(r"C:\Skola"), true).as_deref(), Some(""));
        assert_eq!(povolena(Path::new(r"\\server\Skola"), true), None);
    }

    #[test]
    fn ziadna_pripona_nespusta_program() {
        for zla in "exe com bat cmd ps1 psm1 vbs vbe js jse wsf wsh hta msi msp msix appx scr cpl lnk url pif reg jar \
            inf scf msc chm py pyw rb pl sh application appref-ms settingcontent-ms search-ms library-ms iso img vhd html htm"
            .split_whitespace()
        {
            assert!(!PRIPONY.contains(&format!(" {zla} ")), "{zla}");
        }
    }

    #[test]
    fn prijaty_subor_sa_zapise_a_zabudne() {
        let kde = std::env::temp_dir().join(format!("poznamkovnik-subory-{}", std::process::id()));
        std::fs::create_dir_all(&kde).unwrap();
        let (dobry, zly) = (kde.join("plan.txt"), kde.join("plan.exe"));
        std::fs::write(&dobry, b"x").unwrap();
        std::fs::write(&zly, b"x").unwrap();
        let s = Subory::nove(kde.join("uschova"));
        let v = s
            .prijmi(&[dobry.clone(), zly, kde.join("niet.txt")])
            .ok()
            .unwrap();
        assert!(v.odmietnute);
        assert_eq!(v.subory.len(), 1);
        let prvy = v.subory[0].clone();
        assert_eq!(
            (prvy.meno.as_str(), prvy.pripona.as_str(), prvy.id.len()),
            ("plan.txt", "txt", 32)
        );
        assert_eq!(s.cesty().ok().unwrap().len(), 1);
        std::fs::remove_file(&dobry).unwrap();
        assert_eq!(s.otvor(&prvy.id).err().map(|e| e.code), Some("niet"));
        assert_eq!(s.otvor("vymyslene").err().map(|e| e.code), Some("niet"));
        s.ponechaj(&[]).ok().unwrap();
        assert!(s.cesty().ok().unwrap().is_empty());
        std::fs::remove_dir_all(kde).unwrap();
    }
}
