// SPDX-License-Identifier: MPL-2.0
//! Úschova malých tajomstiev (0003 §8). Každé je v samostatnom súbore, zašifrované cez DPAPI pre prihlásený účet
//! Windows. Súbory sú v `%LOCALAPPDATA%`, takže nejdú do cestovného profilu.
//!
//! Súbor: verzia (1 bajt) | šifrotext DPAPI. Názov tajomstva je v prídavných bajtoch šifrovania, aby sa súbory nedali
//! navzájom vymeniť.
//!
//! Nič z obsahu nesmie ísť do záznamov ani do textu chyby.

use std::ffi::c_void;
use std::fs::{self, File};
use std::io::{ErrorKind, Write};
use std::path::PathBuf;
use std::sync::Mutex;
use std::time::Duration;

use windows::core::PCWSTR;
use windows::Win32::Foundation::{LocalFree, ERROR_INVALID_DATA, HLOCAL};
use windows::Win32::Security::Cryptography::{
    CryptProtectData, CryptUnprotectData, CRYPTPROTECT_UI_FORBIDDEN, CRYPT_INTEGER_BLOB,
};

use super::{chyba, Vysledok};

const VERZIA: u8 = 1;
const NAJVIAC: usize = 256 * 1024;

pub struct Uschova {
    priecinok: PathBuf,
    zamok: Mutex<()>,
}

impl Uschova {
    pub fn nova(priecinok: PathBuf) -> Self {
        Self {
            priecinok,
            zamok: Mutex::new(()),
        }
    }

    pub fn uloz(&self, nazov: &str, bajty: &[u8]) -> Vysledok<()> {
        let subor = self.subor(nazov)?;
        if bajty.len() > NAJVIAC {
            return Err(chyba("neplatne"));
        }
        let _zamok = self.zamok.lock();
        let mut obsah = vec![VERZIA];
        obsah.extend(sifruj(nazov, bajty).map_err(|_| chyba("uschova_nedostupna"))?);
        // Radšej zistiť teraz, že sa to nedá prečítať, kým starý súbor ešte platí.
        let mut kontrola = desifruj(nazov, &obsah)?;
        let sedi = kontrola == bajty;
        vynuluj(&mut kontrola);
        if !sedi {
            return Err(chyba("uschova_nedostupna"));
        }
        // Najprv celý nový súbor na disk, až potom na miesto starého: výpadok prúdu nechá jeden z nich celý.
        let novy = subor.with_extension("nove");
        let zapis = || {
            fs::create_dir_all(&self.priecinok)?;
            let mut f = File::create(&novy)?;
            f.write_all(&obsah)?;
            f.sync_all()?;
            drop(f);
            fs::rename(&novy, &subor)
        };
        zapis().map_err(|_| {
            let _ = fs::remove_file(&novy);
            chyba("uschova_nedostupna")
        })
    }

    /// `None` znamená, že tajomstvo nikdy nebolo uložené. Nečitateľné tajomstvo je vždy chyba.
    pub fn nacitaj(&self, nazov: &str) -> Vysledok<Option<Vec<u8>>> {
        let subor = self.subor(nazov)?;
        let _zamok = self.zamok.lock();
        match fs::read(subor) {
            Ok(obsah) => desifruj(nazov, &obsah).map(Some),
            Err(e) if e.kind() == ErrorKind::NotFound => Ok(None),
            Err(_) => Err(chyba("uschova_nedostupna")),
        }
    }

    pub fn zmaz(&self, nazov: &str) -> Vysledok<()> {
        let subor = self.subor(nazov)?;
        let _zamok = self.zamok.lock();
        match fs::remove_file(subor) {
            Err(e) if e.kind() != ErrorKind::NotFound => Err(chyba("uschova_nedostupna")),
            _ => Ok(()),
        }
    }

    fn subor(&self, nazov: &str) -> Vysledok<PathBuf> {
        let znak = |z: u8| z.is_ascii_lowercase() || z.is_ascii_digit() || z == b'_' || z == b'-';
        if nazov.is_empty() || nazov.len() > 64 || !nazov.bytes().all(znak) {
            return Err(chyba("neplatne"));
        }
        Ok(self.priecinok.join(format!("{nazov}.bin")))
    }
}

fn blok(bajty: &[u8]) -> CRYPT_INTEGER_BLOB {
    CRYPT_INTEGER_BLOB {
        cbData: bajty.len() as u32,
        pbData: bajty.as_ptr() as *mut u8,
    }
}

fn navyse(nazov: &str) -> Vec<u8> {
    format!("poznamkovnik-uschova-1|{nazov}").into_bytes()
}

fn sifruj(nazov: &str, bajty: &[u8]) -> windows::core::Result<Vec<u8>> {
    let (vstup, n) = (blok(bajty), navyse(nazov));
    let mut von = CRYPT_INTEGER_BLOB::default();
    // SAFETY: vstupné bloky ukazujú na živé polia, výstup pridelí systém a uvoľní ho `prevezmi`.
    unsafe {
        CryptProtectData(
            &vstup,
            PCWSTR::null(),
            Some(&blok(&n)),
            None,
            None,
            CRYPTPROTECT_UI_FORBIDDEN,
            &mut von,
        )?;
        Ok(prevezmi(von))
    }
}

fn desifruj(nazov: &str, obsah: &[u8]) -> Vysledok<Vec<u8>> {
    let [VERZIA, telo @ ..] = obsah else {
        return Err(chyba("uschova_poskodena"));
    };
    let (vstup, n) = (blok(telo), navyse(nazov));
    // Služba s kľúčmi účtu vie hneď po prihlásení chvíľu neodpovedať; jeden pokus navyše. Zlý obsah prechodný nie je.
    for pokus in 0.. {
        let mut von = CRYPT_INTEGER_BLOB::default();
        // SAFETY: ako pri `sifruj`.
        let v = unsafe {
            CryptUnprotectData(
                &vstup,
                None,
                Some(&blok(&n)),
                None,
                None,
                CRYPTPROTECT_UI_FORBIDDEN,
                &mut von,
            )
            .map(|()| prevezmi(von))
        };
        match v {
            Ok(b) => return Ok(b),
            Err(e) if e.code() == ERROR_INVALID_DATA.to_hresult() => break,
            Err(_) if pokus > 0 => return Err(chyba("uschova_nedostupna")),
            Err(_) => std::thread::sleep(Duration::from_millis(150)),
        }
    }
    Err(chyba("uschova_poskodena"))
}

/// Skopíruje výstup systému a jeho pamäť vynuluje a uvoľní.
///
/// # Safety
/// `von` musí byť výstup úspešného volania DPAPI.
unsafe fn prevezmi(von: CRYPT_INTEGER_BLOB) -> Vec<u8> {
    if von.pbData.is_null() {
        return Vec::new();
    }
    let pole = std::slice::from_raw_parts_mut(von.pbData, von.cbData as usize);
    let kopia = pole.to_vec();
    vynuluj(pole);
    LocalFree(Some(HLOCAL(von.pbData as *mut c_void)));
    kopia
}

fn vynuluj(pole: &mut [u8]) {
    for b in pole {
        // SAFETY: zápis do platného miesta; `volatile`, aby ho prekladač nevynechal.
        unsafe { std::ptr::write_volatile(b, 0) };
    }
}

#[cfg(test)]
mod skusky {
    use super::*;

    #[test]
    fn dpapi_ulozi_precita_a_poskodene_odmietne() {
        let kde = std::env::temp_dir().join(format!("poznamkovnik-skuska-{}", std::process::id()));
        let u = Uschova::nova(kde.clone());
        let kod = |v: Vysledok<Option<Vec<u8>>>| v.err().map(|e| e.code);
        assert_eq!(u.nacitaj("a").ok(), Some(None));
        u.uloz("a", b"Tajne-udaje").ok().unwrap();
        u.uloz("a", b"Tajne-udaje-2").ok().unwrap();
        assert_eq!(u.nacitaj("a").ok(), Some(Some(b"Tajne-udaje-2".to_vec())));
        let subor = fs::read(kde.join("a.bin")).unwrap();
        assert!(!subor.windows(5).any(|o| o == b"Tajne"));
        // Súbor iného tajomstva sa nedá podstrčiť a poškodený nie je prázdny.
        fs::write(kde.join("b.bin"), &subor).unwrap();
        assert_eq!(kod(u.nacitaj("b")), Some("uschova_poskodena"));
        fs::write(kde.join("a.bin"), &subor[..subor.len() - 1]).unwrap();
        assert!(kod(u.nacitaj("a")).is_some());
        fs::write(kde.join("a.bin"), []).unwrap();
        assert_eq!(kod(u.nacitaj("a")), Some("uschova_poskodena"));
        for zle in ["", "../von", "A", "a.b", "c:d"] {
            assert_eq!(kod(u.nacitaj(zle)), Some("neplatne"), "{zle}");
        }
        u.zmaz("a").ok().unwrap();
        u.zmaz("a").ok().unwrap();
        assert_eq!(u.nacitaj("a").ok(), Some(None));
        fs::remove_dir_all(kde).unwrap();
    }
}
