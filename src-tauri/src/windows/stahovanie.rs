// SPDX-License-Identifier: MPL-2.0
//! Stiahnutie súboru vydania cez WinHTTP, teda s certifikátmi a sprostredkovateľom (proxy) systému. Pravidlá sú rovnaké
//! ako v Androide (`Stahovanie.kt`): po prerušení pokračuje tam, kde skončilo, a dá sa zrušiť. Čo sa stiahlo, tomu sa tu
//! ešte neverí; podpis overuje `aktualizacia.rs`.

use std::ffi::c_void;
use std::fs::{self, File, OpenOptions};
use std::io::{Read, Write};
use std::path::Path;

use tauri::Url;
use windows::core::{w, HSTRING, PCWSTR};
use windows::Win32::Networking::WinHttp::*;
use windows::Win32::Security::Cryptography::{
    BCryptCreateHash, BCryptDestroyHash, BCryptFinishHash, BCryptHashData, BCRYPT_HASH_HANDLE,
    BCRYPT_SHA256_ALG_HANDLE,
};

use super::{chyba, Vysledok};

/// Nemenná hodnota: docs/nemenne-hodnoty.md, názvy súborov 0004.
const VYDANIE: &str = "https://github.com/tarzanislav/poznamkovnik/releases/latest/download/";
/// Len zostava, ktorou sa skúša aktualizácia na stroji GitHubu (windows.yml). V ostrej zostave nie je nastavená; stráži to
/// scripts/kontrola-pravidiel.mjs.
const SKUSOBNE: Option<&str> = option_env!("POZNAMKOVNIK_SKUSOBNE_VYDANIA");

const KUS: usize = 64 * 1024;
const NAJVIAC_TEXTU: usize = 64 * 1024;

/// Vydania sú na GitHube, ktorý presmeruje na svoje úložisko. Inam sa aplikácia nepýta.
fn povolena(adresa: &Url) -> bool {
    if let Some(skusobne) = SKUSOBNE {
        return adresa.as_str().starts_with(skusobne);
    }
    let hostitel = adresa.host_str().unwrap_or_default();
    adresa.scheme() == "https"
        && adresa.port().is_none()
        && (hostitel == "github.com" || hostitel.ends_with(".githubusercontent.com"))
}

struct Rukovat(*mut c_void);
impl Rukovat {
    fn nova(r: *mut c_void) -> Vysledok<Self> {
        if r.is_null() {
            Err(chyba("io"))
        } else {
            Ok(Self(r))
        }
    }
}
impl Drop for Rukovat {
    fn drop(&mut self) {
        // SAFETY: rukoväť je platná a nikto iný ju nemá.
        let _ = unsafe { WinHttpCloseHandle(self.0) };
    }
}

/// Zatvárajú sa v tomto poradí: žiadosť, spojenie, relácia.
struct Odpoved {
    ziadost: Rukovat,
    _spojenie: Rukovat,
    _relacia: Rukovat,
}

fn io<E>(_: E) -> super::Chyba {
    chyba("io")
}

impl Odpoved {
    fn poziadaj(adresa: &Url, od: u64) -> Vysledok<Self> {
        let hostitel = HSTRING::from(adresa.host_str().ok_or(chyba("neplatna_adresa"))?);
        let port = adresa
            .port_or_known_default()
            .ok_or(chyba("neplatna_adresa"))?;
        let otazka = adresa.query().map(|q| format!("?{q}")).unwrap_or_default();
        let cesta = HSTRING::from(format!("{}{otazka}", adresa.path()));
        let mut priznaky =
            WINHTTP_FLAG_REFRESH | WINHTTP_FLAG_ESCAPE_DISABLE | WINHTTP_FLAG_ESCAPE_DISABLE_QUERY;
        if adresa.scheme() == "https" {
            priznaky |= WINHTTP_FLAG_SECURE;
        }
        // SAFETY: všetky texty aj hodnoty žijú počas volaní; rukoväte zatvára `Rukovat`.
        unsafe {
            let relacia = Rukovat::nova(WinHttpOpen(
                w!("Poznamkovnik"),
                WINHTTP_ACCESS_TYPE_AUTOMATIC_PROXY,
                PCWSTR::null(),
                PCWSTR::null(),
                0,
            ))?;
            WinHttpSetTimeouts(relacia.0, 15_000, 15_000, 15_000, 30_000).map_err(io)?;
            let spojenie = Rukovat::nova(WinHttpConnect(relacia.0, &hostitel, port, 0))?;
            let ziadost = Rukovat::nova(WinHttpOpenRequest(
                spojenie.0,
                w!("GET"),
                &cesta,
                PCWSTR::null(),
                PCWSTR::null(),
                std::ptr::null(),
                priznaky,
            ))?;
            // Presmerovania ideme sami, lebo každú ďalšiu adresu treba najprv posúdiť.
            let zakazy = (WINHTTP_DISABLE_REDIRECTS | WINHTTP_DISABLE_COOKIES).to_ne_bytes();
            WinHttpSetOption(
                Some(ziadost.0),
                WINHTTP_OPTION_DISABLE_FEATURE,
                Some(&zakazy),
            )
            .map_err(io)?;
            let hlavicka: Vec<u16> = format!("Range: bytes={od}-\r\n").encode_utf16().collect();
            let hlavicky = (od > 0).then_some(hlavicka.as_slice());
            WinHttpSendRequest(ziadost.0, hlavicky, None, 0, 0, 0).map_err(io)?;
            WinHttpReceiveResponse(ziadost.0, std::ptr::null_mut()).map_err(io)?;
            Ok(Self {
                ziadost,
                _spojenie: spojenie,
                _relacia: relacia,
            })
        }
    }

    fn stav(&self) -> Vysledok<u32> {
        let (mut stav, mut dlzka) = (0u32, 4u32);
        // SAFETY: výstup má presne štyri bajty, ktoré číselná hodnota potrebuje.
        unsafe {
            WinHttpQueryHeaders(
                self.ziadost.0,
                WINHTTP_QUERY_STATUS_CODE | WINHTTP_QUERY_FLAG_NUMBER,
                PCWSTR::null(),
                Some((&raw mut stav).cast()),
                &mut dlzka,
                std::ptr::null_mut(),
            )
        }
        .map_err(io)?;
        Ok(stav)
    }

    fn hlavicka(&self, ktora: u32) -> Vysledok<String> {
        // Adresa úložiska GitHubu má aj s podpisom asi tisíc znakov.
        let mut text = vec![0u16; 8192];
        let mut dlzka = (text.len() * 2) as u32;
        // SAFETY: `dlzka` je veľkosť poľa v bajtoch; pri dlhšej hlavičke systém vráti chybu a nič nezapíše.
        unsafe {
            WinHttpQueryHeaders(
                self.ziadost.0,
                ktora,
                PCWSTR::null(),
                Some(text.as_mut_ptr().cast()),
                &mut dlzka,
                std::ptr::null_mut(),
            )
        }
        .map_err(io)?;
        String::from_utf16(&text[..dlzka as usize / 2]).map_err(io)
    }

    /// Prázdny výsledok je koniec odpovede.
    fn citaj<'a>(&self, kus: &'a mut [u8]) -> Vysledok<&'a [u8]> {
        let mut pocet = 0u32;
        // SAFETY: systém zapíše najviac toľko bajtov, koľko pole má.
        unsafe {
            WinHttpReadData(
                self.ziadost.0,
                kus.as_mut_ptr().cast(),
                kus.len() as u32,
                &mut pocet,
            )
        }
        .map_err(io)?;
        Ok(&kus[..pocet as usize])
    }
}

/// Vráti odpoveď a miesto, od ktorého údaje sú; server smie pokračovanie odmietnuť a poslať všetko od začiatku.
fn otvor(nazov: &str, od: u64) -> Vysledok<(Odpoved, u64)> {
    let zla = |_| chyba("neplatna_adresa");
    let mut adresa = Url::parse(SKUSOBNE.unwrap_or(VYDANIE))
        .and_then(|z| z.join(nazov))
        .map_err(zla)?;
    for _ in 0..5 {
        if !povolena(&adresa) {
            break;
        }
        let o = Odpoved::poziadaj(&adresa, od)?;
        match o.stav()? {
            200 => return Ok((o, 0)),
            206 if o
                .hlavicka(WINHTTP_QUERY_CONTENT_RANGE)?
                .starts_with(&format!("bytes {od}-")) =>
            {
                return Ok((o, od))
            }
            206 | 416 => return Err(chyba("odznova")),
            301 | 302 | 303 | 307 | 308 => {
                adresa = adresa
                    .join(&o.hlavicka(WINHTTP_QUERY_LOCATION)?)
                    .map_err(zla)?;
            }
            // Vydanie ešte nie je.
            404 => return Err(chyba("nenajdene")),
            _ => return Err(chyba("io")),
        }
    }
    Err(chyba("neplatna_adresa"))
}

pub fn text(nazov: &str) -> Vysledok<String> {
    let (o, _) = otvor(nazov, 0)?;
    let mut spolu = Vec::new();
    let mut kus = vec![0; KUS];
    loop {
        let bajty = o.citaj(&mut kus)?;
        if bajty.is_empty() {
            return String::from_utf8(spolu).map_err(|_| chyba("neplatna_verzia"));
        }
        spolu.extend_from_slice(bajty);
        if spolu.len() > NAJVIAC_TEXTU {
            return Err(chyba("neplatna_verzia"));
        }
    }
}

/// Doplní `subor` na sľúbenú veľkosť a overí jeho odtlačok. Prerušený ostane na ďalší pokus, zlý sa zmaže.
/// `kus` dostane, koľko bajtov už je, a chybou sťahovanie zastaví.
pub fn stiahni(
    nazov: &str,
    subor: &Path,
    velkost: u64,
    sha256: &str,
    kus: impl FnMut(u64) -> Vysledok<()>,
) -> Vysledok<()> {
    let vysledok = dopln(nazov, subor, velkost, sha256, kus);
    match vysledok {
        // Po týchto chybách čiastočný súbor nemá cenu: je zlý alebo zaberá miesto, ktoré chýba.
        Err(e) if matches!(e.code, "nesedi_sucet" | "malo_miesta") => {
            let _ = fs::remove_file(subor);
            Err(e)
        }
        // Zlý bol len kúsok z minula; nabudúce sa začne od začiatku.
        Err(e) if e.code == "odznova" => {
            let _ = fs::remove_file(subor);
            Err(chyba("io"))
        }
        v => v,
    }
}

fn dopln(
    nazov: &str,
    subor: &Path,
    velkost: u64,
    sha256: &str,
    mut kus: impl FnMut(u64) -> Vysledok<()>,
) -> Vysledok<()> {
    let mut mame = fs::metadata(subor).map_or(0, |m| m.len());
    if mame > velkost {
        let _ = fs::remove_file(subor);
        mame = 0;
    }
    let mut naraz = false;
    if mame < velkost {
        let (o, od) = otvor(nazov, mame)?;
        naraz = od == 0;
        let mut spolu = od;
        let mut von = OpenOptions::new()
            .create(true)
            .write(true)
            .truncate(naraz)
            .open(subor)
            .and_then(|mut f| std::io::Seek::seek(&mut f, std::io::SeekFrom::Start(od)).map(|_| f))
            .map_err(|_| chyba("malo_miesta"))?;
        let mut pole = vec![0; KUS];
        loop {
            let bajty = o.citaj(&mut pole)?;
            if bajty.is_empty() {
                break;
            }
            spolu += bajty.len() as u64;
            if spolu > velkost {
                return Err(chyba("nesedi_sucet"));
            }
            von.write_all(bajty).map_err(|_| chyba("malo_miesta"))?;
            kus(spolu)?;
        }
        von.sync_all().map_err(|_| chyba("malo_miesta"))?;
        if spolu != velkost {
            return Err(chyba("io"));
        }
    }
    let sedi = File::open(subor).and_then(|mut f| odtlacok(&mut f)).ok();
    if sedi.as_deref() == Some(sha256) {
        Ok(())
    } else {
        // Až keď nesedí súbor stiahnutý naraz, je zlé samotné vydanie.
        Err(chyba(if naraz { "nesedi_sucet" } else { "odznova" }))
    }
}

/// SHA-256 malými šestnástkovými číslicami.
pub fn odtlacok(vstup: &mut impl Read) -> std::io::Result<String> {
    struct Sucet(BCRYPT_HASH_HANDLE);
    impl Drop for Sucet {
        fn drop(&mut self) {
            // SAFETY: platná rukoväť, ktorú nikto iný nemá.
            let _ = unsafe { BCryptDestroyHash(self.0) };
        }
    }
    let mut sucet = Sucet(BCRYPT_HASH_HANDLE::default());
    // SAFETY: pamäť na výpočet si spravuje systém.
    unsafe { BCryptCreateHash(BCRYPT_SHA256_ALG_HANDLE, &mut sucet.0, None, None, 0) }.ok()?;
    let mut kus = vec![0; KUS];
    loop {
        let pocet = vstup.read(&mut kus)?;
        if pocet == 0 {
            break;
        }
        // SAFETY: platná rukoväť a pole.
        unsafe { BCryptHashData(sucet.0, &kus[..pocet], 0) }.ok()?;
    }
    let mut von = [0u8; 32];
    // SAFETY: SHA-256 má presne 32 bajtov.
    unsafe { BCryptFinishHash(sucet.0, &mut von, 0) }.ok()?;
    Ok(von.iter().map(|b| format!("{b:02x}")).collect())
}

#[cfg(test)]
mod skusky {
    use super::*;

    #[test]
    fn odtlacok_sedi_so_vzorkou() {
        let abc = "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad";
        assert_eq!(odtlacok(&mut b"abc".as_slice()).unwrap(), abc);
    }

    #[test]
    fn pyta_sa_len_githubu() {
        let smie = |a: &str| povolena(&Url::parse(a).unwrap());
        assert!(smie(VYDANIE));
        assert!(smie(
            "https://release-assets.githubusercontent.com/github-production?sp=r&sig=a%2Bb"
        ));
        for zla in [
            "http://github.com/a",
            "https://github.com:444/a",
            "https://github.com.example.com/a",
            "https://zlygithubusercontent.com/a",
            "https://example.com/github.com",
            "file:///C:/a",
        ] {
            assert!(!smie(zla), "{zla}");
        }
    }
}
