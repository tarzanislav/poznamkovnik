// SPDX-License-Identifier: MPL-2.0
//! Nová verzia vo Windows (0015, Aktualizácie). Adresa je pevná, z `verzia.json` sa berie len časť `windows` a platí, až
//! keď ju podpísali oba naše kľúče. Prvý (RSA) je ten istý, ktorým sa podpisuje APK: aplikácia pozná odtlačok jeho
//! certifikátu (`podpis.json`), certifikát aj podpis sú vo `verzia.json`. Druhý (`podpis2.rs`) je len pre Windows a
//! aplikácia pozná celú jeho verejnú časť. Podpísaná je verzia spolu s odtlačkom súboru, takže sa pravý starší
//! inštalátor nedá vydávať za novší.

use std::fs::{self, OpenOptions};
use std::io::Seek;
use std::os::windows::fs::OpenOptionsExt;
use std::path::PathBuf;
use std::process::{Child, Command};
use std::sync::atomic::{AtomicU32, Ordering::Relaxed};
use std::sync::Mutex;

use base64::prelude::{Engine, BASE64_STANDARD};
use serde::Deserialize;
use windows::Networking::Connectivity::{NetworkCostType, NetworkInformation};
use windows::Win32::Security::Cryptography::{
    BCryptDestroyKey, BCryptVerifySignature, CertCreateCertificateContext,
    CertFreeCertificateContext, CryptImportPublicKeyInfoEx2, BCRYPT_KEY_HANDLE, BCRYPT_PAD_PKCS1,
    BCRYPT_PKCS1_PADDING_INFO, BCRYPT_SHA256_ALGORITHM, CRYPT_IMPORT_PUBLIC_KEY_FLAGS,
    X509_ASN_ENCODING,
};

use super::stahovanie::{odtlacok, stiahni, text};
use super::{chyba, podpis2, Vysledok, NA_POZADI};

/// Názvy súborov vo vydaní sú nemenné (0004).
const POPIS: &str = "verzia.json";
const INSTALATOR: &str = "Poznamkovnik-Windows.exe";
const NAJVIAC: u64 = 200 * 1024 * 1024;
/// Iné programy smú inštalátor len čítať, kým ho overujeme a spúšťame.
const LEN_CITAT: u32 = 1;
/// Kódy, ktorými Windows povie, že program nedovolil spustiť správca alebo Inteligentné riadenie aplikácií.
const ZAKAZANE: [i32; 3] = [1260, 4551, 786];

/// Verejné časti oboch podpisových kľúčov z `podpis.json`.
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Kluce {
    /// Odtlačok certifikátu prvého kľúča.
    android_sha256: String,
    /// Druhý kľúč celý.
    windows_slh_dsa: String,
}

/// `None`, kým chýba čo len jeden kľúč; vtedy sa aplikácia neaktualizuje.
fn nase_kluce() -> Option<Kluce> {
    serde_json::from_str::<Kluce>(include_str!("../../podpis.json"))
        .ok()
        .filter(|k| je_odtlacok(&k.android_sha256) && podpis2::je_kluc(&k.windows_slh_dsa))
}

fn je_odtlacok(o: &str) -> bool {
    o.len() == 64 && o.bytes().all(|b| matches!(b, b'0'..=b'9' | b'a'..=b'f'))
}

/// Vie sa táto zostava aktualizovať?
pub fn vie() -> bool {
    nase_kluce().is_some()
}

#[derive(Clone, Deserialize)]
pub struct Ponuka {
    pub verzia: String,
    pub velkost: u64,
    pub sha256: String,
    certifikat: String,
    podpis: String,
    podpis2: String,
}

/// Verzia ako číslo, podľa ktorého sa dajú porovnať. Predpony, prípony ani nuly navyše nie sú dovolené.
fn cislo(verzia: &str) -> Option<[u16; 3]> {
    let mut von = [0; 3];
    let mut casti = verzia.split('.');
    for c in &mut von {
        *c = casti
            .next()
            .filter(|x| x.len() <= 3 && x.bytes().all(|b| b.is_ascii_digit()))?
            .parse()
            .ok()?;
    }
    casti.next().is_none().then_some(von)
}

/// Prečíta `verzia.json`. `None`: pre Windows v ňom nie je nič novšie než `nasa`.
fn precitaj(popis: &str, nasa: &str, kluce: &Kluce) -> Vysledok<Option<Ponuka>> {
    #[derive(Deserialize)]
    struct Popis {
        windows: Option<Ponuka>,
    }
    let popis: Popis = serde_json::from_str(popis).map_err(|_| chyba("neplatna_verzia"))?;
    let Some(p) = popis.windows else {
        return Ok(None);
    };
    let sedi = je_odtlacok(&p.sha256) && (1..=NAJVIAC).contains(&p.velkost);
    let nova = cislo(&p.verzia).filter(|_| sedi);
    let nova = nova.ok_or(chyba("neplatna_verzia"))?;
    if Some(nova) <= cislo(nasa) {
        return Ok(None);
    }
    over_podpisy(&p, kluce)
        .then_some(Some(p))
        .ok_or(chyba("iny_podpis"))
}

/// Presný text, ktorý sa podpisuje pri vydaní (scripts/vydanie-android.mjs).
fn podpisane(p: &Ponuka) -> String {
    format!(
        "poznamkovnik-windows-1\n{}\n{}\n{}\n",
        p.verzia, p.velkost, p.sha256
    )
}

/// Jediné miesto, kde sa rozhoduje, či je verzia naša: platiť musia oba podpisy toho istého textu.
fn over_podpisy(p: &Ponuka, kluce: &Kluce) -> bool {
    let text = podpisane(p);
    over_rsa(p, &text, &kluce.android_sha256)
        && podpis2::plati(&kluce.windows_slh_dsa, text.as_bytes(), &p.podpis2)
}

/// RSA (PKCS #1 v1.5) so SHA-256. Certifikát musí byť presne náš, jeho platnosť ani vydavateľ sa neposudzujú.
fn over_rsa(p: &Ponuka, text: &str, nas_odtlacok: &str) -> bool {
    let (Ok(certifikat), Ok(podpis)) = (
        BASE64_STANDARD.decode(&p.certifikat),
        BASE64_STANDARD.decode(&p.podpis),
    ) else {
        return false;
    };
    if !je_odtlacok(nas_odtlacok)
        || odtlacok(&mut certifikat.as_slice()).ok().as_deref() != Some(nas_odtlacok)
    {
        return false;
    }
    let Ok(sucet) = odtlacok(&mut text.as_bytes()) else {
        return false;
    };
    let sucet: Vec<u8> = (0..32)
        .filter_map(|i| u8::from_str_radix(&sucet[2 * i..2 * i + 2], 16).ok())
        .collect();
    // SAFETY: certifikát aj kľúč sa uvoľnia pred návratom; ukazovatele mieria na hodnoty, ktoré dovtedy žijú.
    unsafe {
        let c = CertCreateCertificateContext(X509_ASN_ENCODING, &certifikat);
        if c.is_null() {
            return false;
        }
        let mut kluc = BCRYPT_KEY_HANDLE::default();
        let nacitany = CryptImportPublicKeyInfoEx2(
            X509_ASN_ENCODING,
            &(*(*c).pCertInfo).SubjectPublicKeyInfo,
            CRYPT_IMPORT_PUBLIC_KEY_FLAGS(0),
            None,
            &mut kluc,
        );
        let vypln = BCRYPT_PKCS1_PADDING_INFO {
            pszAlgId: BCRYPT_SHA256_ALGORITHM,
        };
        let sedi = nacitany.is_ok()
            && BCryptVerifySignature(
                kluc,
                Some((&raw const vypln).cast()),
                &sucet,
                &podpis,
                BCRYPT_PAD_PKCS1,
            )
            .is_ok();
        if nacitany.is_ok() {
            let _ = BCryptDestroyKey(kluc);
        }
        let _ = CertFreeCertificateContext(Some(c));
        sedi
    }
}

pub struct Aktualizacia {
    priecinok: PathBuf,
    ponuka: Mutex<Option<Ponuka>>,
    /// Sťahuje sa vždy len raz.
    stahovanie: Mutex<()>,
    /// Zvýši sa pri každom zrušení; sťahovanie, ktoré sa začalo skôr, sa zastaví.
    zruseni: AtomicU32,
    instalator: Mutex<Option<Child>>,
}

impl Aktualizacia {
    pub fn nova(priecinok: PathBuf) -> Self {
        Self {
            priecinok,
            ponuka: Mutex::default(),
            stahovanie: Mutex::default(),
            zruseni: AtomicU32::new(0),
            instalator: Mutex::default(),
        }
    }

    pub fn zisti(&self, nasa: &str) -> Vysledok<Option<Ponuka>> {
        let kluce = nase_kluce().ok_or(chyba("nepodporovane"))?;
        let nova = precitaj(&text(POPIS)?, nasa, &kluce)?;
        if nova.is_none() {
            // Po úspešnej aktualizácii tu ostal jej inštalátor.
            if let Ok(_nestahuje) = self.stahovanie.try_lock() {
                let _ = fs::remove_dir_all(&self.priecinok);
            }
        }
        *self.ponuka.lock().map_err(|_| chyba("nejde"))? = nova.clone();
        Ok(nova)
    }

    fn ponuka(&self) -> Vysledok<Ponuka> {
        let ponuka = self.ponuka.lock().map_err(|_| chyba("nejde"))?;
        ponuka.clone().ok_or(chyba("nenajdene"))
    }

    fn subor(&self, p: &Ponuka) -> PathBuf {
        self.priecinok
            .join(format!("Poznamkovnik-{}.exe", p.verzia))
    }
    fn ciastka(&self, p: &Ponuka) -> PathBuf {
        let znacka = &p.sha256[..16];
        self.priecinok
            .join(format!("stahuje-sa-{}-{znacka}", p.verzia))
    }

    /// Koľko z novej verzie už v počítači je, aj z prerušeného sťahovania; a či je celá.
    pub fn mame(&self, p: &Ponuka) -> (u64, bool) {
        let dlzka = |s: PathBuf| fs::metadata(s).map_or(0, |m| m.len());
        if dlzka(self.subor(p)) == p.velkost {
            (p.velkost, true)
        } else {
            (dlzka(self.ciastka(p)).min(p.velkost), false)
        }
    }

    pub fn zrus(&self) {
        self.zruseni.fetch_add(1, Relaxed);
    }
    pub fn zruseni(&self) -> u32 {
        self.zruseni.load(Relaxed)
    }

    /// `pred` je hodnota `zruseni` vo chvíli, keď si človek sťahovanie vyžiadal. `postup` je 0 až 1.
    pub fn stiahni(&self, pred: u32, mut postup: impl FnMut(f64)) -> Vysledok<()> {
        let p = self.ponuka()?;
        let _jediny = self.stahovanie.lock().map_err(|_| chyba("nejde"))?;
        let ciel = self.subor(&p);
        let hotovy = fs::File::open(&ciel).and_then(|mut f| odtlacok(&mut f));
        if hotovy.is_ok_and(|o| o == p.sha256) {
            return Ok(());
        }
        let ciastka = self.ciastka(&p);
        fs::create_dir_all(&self.priecinok).map_err(|_| chyba("malo_miesta"))?;
        // Zvyšky iných verzií by len zaberali miesto.
        for iny in fs::read_dir(&self.priecinok)
            .into_iter()
            .flatten()
            .flatten()
        {
            if iny.path() != ciastka {
                let _ = fs::remove_file(iny.path());
            }
        }
        let mut naposledy = 0;
        stiahni(INSTALATOR, &ciastka, p.velkost, &p.sha256, |spolu| {
            if self.zruseni() != pred {
                return Err(chyba("zrusene"));
            }
            // Najviac asi 100 hlásení, nech stránka nerobí zbytočnú prácu.
            if spolu - naposledy >= p.velkost / 100 || spolu == p.velkost {
                naposledy = spolu;
                postup(spolu as f64 / p.velkost as f64);
            }
            Ok(())
        })?;
        fs::rename(&ciastka, &ciel).map_err(|_| chyba("malo_miesta"))
    }

    /// Spustí inštalátor. Ten aplikáciu požiada, aby uložila a skončila, nahradí ju a novú znova spustí. V skrytom okne
    /// prebehne potichu a nová verzia ostane pri hodinách.
    pub fn nainstaluj(&self, vidno: bool) -> Vysledok<()> {
        let p = self.ponuka()?;
        let _nestahuje = self.stahovanie.lock().map_err(|_| chyba("nejde"))?;
        let cesta = self.subor(&p);
        // Súbor ostane otvorený, kým sa nespustí: čo sme overili, to sa aj spustí.
        let mut subor = OpenOptions::new()
            .read(true)
            .share_mode(LEN_CITAT)
            .open(&cesta)
            .map_err(|_| chyba("nenajdene"))?;
        if odtlacok(&mut subor).map_err(|_| chyba("io"))? != p.sha256 || subor.rewind().is_err() {
            drop(subor);
            let _ = fs::remove_file(&cesta);
            return Err(chyba("nesedi_sucet"));
        }
        let mut prikaz = Command::new(&cesta);
        if vidno {
            prikaz.args(["/P", "/UPDATE", "/R"]);
        } else {
            prikaz.args(["/S", "/UPDATE", "/R", "/ARGS", NA_POZADI]);
        }
        let dieta = prikaz.spawn().map_err(|e| {
            let zakazane = e.raw_os_error().is_some_and(|k| ZAKAZANE.contains(&k));
            chyba(if zakazane {
                "zablokovane"
            } else {
                "instalacia_zlyhala"
            })
        })?;
        *self.instalator.lock().map_err(|_| chyba("nejde"))? = Some(dieta);
        Ok(())
    }

    /// Pri úspechu sa nevráti, lebo inštalátor aplikáciu medzitým ukončí. Vždy teda povie, prečo sa to nepodarilo.
    pub fn vysledok(&self) -> Vysledok<()> {
        let dieta = self.instalator.lock().map_err(|_| chyba("nejde"))?.take();
        let stav = dieta.ok_or(chyba("nenajdene"))?.wait();
        // Kód 1 inštalátor vráti, keď ho človek zatvoril.
        let zrusil = stav.is_ok_and(|s| s.code() == Some(1));
        Err(chyba(if zrusil {
            "zrusene"
        } else {
            "instalacia_zlyhala"
        }))
    }
}

/// Mobilné dáta alebo iné pripojenie, za ktoré sa môže platiť podľa objemu. Keď sa to nevie, tiež áno.
pub fn merane_pripojenie() -> bool {
    let cena = NetworkInformation::GetInternetConnectionProfile()
        .and_then(|p| p.GetConnectionCost())
        .and_then(|c| c.NetworkCostType());
    !cena.is_ok_and(|c| c == NetworkCostType::Unrestricted)
}

#[cfg(test)]
mod skusky {
    use super::*;
    use std::sync::LazyLock;

    // Skúšobný kľúč RSA; vznikol príkazom openssl len pre tento test a tajná časť sa zahodila.
    const ODTLACOK: &str = "1c2ff1b3fb4027f3e9a06c2bf279de78afe39d491a0bc1c31d448c89fe0bde75";
    const CERTIFIKAT: &str = "MIIFHzCCAwegAwIBAgIUA5a0RpqMer62KNegwbEI7g0SHLMwDQYJKoZIhvcNAQELBQAwHjEcMBoGA1UEAwwTUG96bmFta292bmlr\
         IHNrdXNrYTAgFw0yNjEyMjkwODQ5MDNaGA8yMDc2MDQxMDA4NDkwM1owHjEcMBoGA1UEAwwTUG96bmFta292bmlrIHNrdXNrYTCC\
         AiIwDQYJKoZIhvcNAQEBBQADggIPADCCAgoCggIBAKoMhYvYk7iPKJeOkmKjyLYfx5YeHcj5yba9ikBNt7FtxoexhrF8Ln3qV7Ho\
         f+LwyWVb3ILDjlI0w3Vfq+7a8ip1gC1V8tigC20FyErA3kHp3o4I2srDnucDd5RpPK97WZbLhWlUCCEPl5SFcFq7CNX/W9DIY7wx\
         IpWCFDeNmxd7AlC0m+9gb2i5CsZMIq30+j5ZbzYoCkS7hqaDFbSZ2VVbzp/n/SE9FSyaciy1Q4QvRUd8Hzl8z06Cq8Ru+fix4AL/\
         quJURNLAymuQ7m6Wyd+6aZEn4+7B3ieByfpHYvK7ubvQnTfF0WhmafohiQZX1LMI0PxgCF1fCtN8EPzUttrqzkR1eNmua6uwp2LC\
         bOTxD5ONCeH2UtnJQJsJp1A6+n6B6gLjD3PCSwKK+/LHR0p+qHlgCznq2wpZwKRiOhPKG8ae/zLlLw3DUgdCuS9oSROy6Z36s4ar\
         adY+osNDa0CVw8pnaEDYwb3YVuQe0E41lQMTngMJKiNOwcdlQ1uMS4XZdbI7ooS9HsVLPxI/2NoR51uqBslO5/+exX7UEzehFYk2\
         4qp1jN72aohP1fyg759AE+pER2P8RQ0sWdc0yp04ycprhSwWn1nXls4+KqirG/GSJHVr3A4BjtM1lTCdkFyQtw730/uQO6SUuT94\
         tB3erzQNGGSfhdmZywr3JEKbAgMBAAGjUzBRMB0GA1UdDgQWBBTM+DJEHrc7aYApbBcDFFPld491OjAfBgNVHSMEGDAWgBTM+DJE\
         Hrc7aYApbBcDFFPld491OjAPBgNVHRMBAf8EBTADAQH/MA0GCSqGSIb3DQEBCwUAA4ICAQCl+uV7ajRjafapEsFZafb9kulzExrz\
         3hh7j7xaGma+F5Fpk6CglHJO4BQyXsSVsjbWRwBb3a6tWYb9FWNOUbZ3CdLQmd/gNbe8O52Z1WO1k1/ngKqob1i0xsKvqgqsX9AJ\
         13FtxLPFuHlLL4fxDh5gD8WSDcb5RTmZCYuOWdRB8wmUzqgxRz+uzkGI5/Oie0GEHeZm8HVujiBistnROfC8bJDuGZz1SLMFKDcm\
         M3M4MKQUcxINboWXV2XmhRlZKRSYXYgrYs9QmjmTWOmh1S8KIuMycODyNMG5aHOcpCPFlpmk4eRzX53mi3uMfmZS0x1bRfYtvgoK\
         2j5mnZnZJvHaWAFTQtGOzJrGeXL4Es+bVXXC5s1MWCsmjsZ1Kq1zoFNw/9nln0QRcVHWASNUvndxobAQWjOj37rPexMzQ/7K0BFy\
         RTL1xA4qEJRHxJ17GC2qKy3TWNuraMBCj0NnL2DOg29jxtzrX5R4I/xsF81IyKUmujVeOWBGL1BST7BKqKoFWwdpPvkqrFOeL/V3\
         Y/pGL+Lcz2/1SS3YNxpONRu32A1rXn7WWmkOJzCRRp4IsJQt3R9EntSqMU3hqI2weherLhIoPor1XK1ZSaY9YhtrP8rnMVZJI31T\
         a/4QgE/Epb6FUWIOk5a2PLQFMSHOM3dr8eKMTVWDgP0KTUCUZGHikA==";
    const PODPIS: &str = "cbBJ5vrw+J+Kh2fk2nyuDJP7QRQVw76UpFz+e2YfEEwU//9B+syTa6MdwrAcgegDx4w8PUjXvR422ZXLOyQ9ok/AlEuYCWTRbR4N\
         ed8gEGFfZd6Fi3EaPeicmmVmXBwyfXPwo+vL7F5icqkfBOTVJ2jd8JhS7o4aQmcvL+HEcv0D98bJvu2SurhwuPp8snYCD3TdZ0ao\
         jAV2Jv1uX+mJWJp/NTafekIi4fEFTW2I9jlKz1VJ1QCFCyhDWj+YXLAWS/nzC+DMB4x8pN17OhTFd+xIwVR2myfSan38QJnZXMEf\
         bhl39K6BnU01todnFi8B/kG26Zn2yN9euUn/4Ruo4OIoX8Jt9lOZsR9SILhm2SbYVENq/xZ3Y0efI6+Lj0O202dzzyg7IzKAy9qH\
         6I+yqx7M/iK+cUBfFipGugDpX8JqThx9rVt+ahCXRpGmuV4npprjqQp38xV9oJGN/hRJLTp5G37oXJsBuGLY04SiF/OTvcGBYBgU\
         WJ6oQQtyoGgKL2/Ex7S4eeGzaGvtv5nKeTVEwI/49Edxm2Co5LC2c01g6osrErfL9PjqCLU/nrD0pdQ6dPGYjVm+ag8/zLhI+Ht3\
         94V59qbJPYLMBPino9m/OkMzYCYRdCCp/TA9F/8G2fLGLJeN6YWBB+h6MywPIW2tk0jcOkHYy09n9pJ3yWM=";
    const SUCET: &str = "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad";

    /// Druhý kľúč vznikne pri každom spustení. Podpísaná je verzia 99.0.0, tri bajty, `SUCET`.
    static DRUHY: LazyLock<(podpis2::skusobny::Kluc, String)> = LazyLock::new(|| {
        let kluc = podpis2::skusobny::Kluc::novy();
        let text = format!("poznamkovnik-windows-1\n99.0.0\n3\n{SUCET}\n");
        let podpis = kluc.podpis(text.as_bytes(), b"poznamkovnik-aktualizacia-windows-1");
        (kluc, podpis)
    });

    fn kluce() -> Kluce {
        Kluce {
            android_sha256: ODTLACOK.into(),
            windows_slh_dsa: DRUHY.0.verejny(),
        }
    }
    fn popis2(verzia: &str, velkost: u64, sha256: &str, podpis: &str, podpis2: &str) -> String {
        format!(
            r#"{{"android":{{"verzia":"1.0.0"}},"windows":{{"verzia":"{verzia}","velkost":{velkost},"sha256":"{sha256}","certifikat":"{CERTIFIKAT}","podpis":"{podpis}","podpis2":"{podpis2}"}}}}"#
        )
    }
    fn popis(verzia: &str, velkost: u64, sha256: &str, podpis: &str) -> String {
        popis2(verzia, velkost, sha256, podpis, &DRUHY.1)
    }
    fn kod_s(popis: &str, nasa: &str, kluce: &Kluce) -> Result<Option<String>, &'static str> {
        precitaj(popis, nasa, kluce)
            .map(|p| p.map(|p| p.verzia))
            .map_err(|e| e.code)
    }
    fn kod(popis: &str, nasa: &str) -> Result<Option<String>, &'static str> {
        kod_s(popis, nasa, &kluce())
    }

    #[test]
    fn podpisanu_novsiu_verziu_ponukne_a_starsiu_nie() {
        let dobry = popis("99.0.0", 3, SUCET, PODPIS);
        assert_eq!(kod(&dobry, "0.2.0"), Ok(Some("99.0.0".into())));
        assert_eq!(kod(&dobry, "98.999.999"), Ok(Some("99.0.0".into())));
        for nasa in ["99.0.0", "99.0.1", "100.0.0"] {
            assert_eq!(kod(&dobry, nasa), Ok(None), "{nasa}");
        }
        assert_eq!(kod(r#"{"android":{}}"#, "0.2.0"), Ok(None));
    }

    #[test]
    fn cokolvek_ine_nez_podpisane_odmietne() {
        let iny_sucet = SUCET.replace("ba78", "ba79");
        let iny_podpis = PODPIS.replacen(&PODPIS[..4], "AAAA", 1);
        for zle in [
            popis("99.0.1", 3, SUCET, PODPIS),
            popis("99.0.0", 4, SUCET, PODPIS),
            popis("99.0.0", 3, &iny_sucet, PODPIS),
            popis("99.0.0", 3, SUCET, &iny_podpis),
            popis("99.0.0", 3, SUCET, ""),
            popis("99.0.0", 3, SUCET, "nie je base64"),
        ] {
            assert_eq!(kod(&zle, "0.2.0"), Err("iny_podpis"), "{zle}");
        }
        // Pravý podpis, ale nie kľúčom, ktorý pozná táto aplikácia; a zostava, ktorá zatiaľ nepozná žiadny.
        let dobry = popis("99.0.0", 3, SUCET, PODPIS);
        for cudzi in [SUCET, "", &ODTLACOK[..63]] {
            let nase = Kluce {
                android_sha256: cudzi.into(),
                ..kluce()
            };
            let vysledok = kod_s(&dobry, "0.2.0", &nase);
            assert_eq!(vysledok, Err("iny_podpis"), "{cudzi}");
        }
        for zle in [
            popis("99.0", 3, SUCET, PODPIS),
            popis("99.0.0-a", 3, SUCET, PODPIS),
            popis("..\\\\x", 3, SUCET, PODPIS),
            popis("99.0.0", 0, SUCET, PODPIS),
            popis("99.0.0", NAJVIAC + 1, SUCET, PODPIS),
            popis("99.0.0", 3, "../../x", PODPIS),
            String::from("[]"),
            String::new(),
        ] {
            assert_eq!(kod(&zle, "0.2.0"), Err("neplatna_verzia"), "{zle}");
        }
    }

    /// Každý podpis zvlášť je správny; bez druhého sa verzia aj tak neponúkne.
    #[test]
    fn jeden_dobry_podpis_nestaci() {
        let iny_druhy = DRUHY.1.replacen(&DRUHY.1[..4], "AAAA", 1);
        let bez_konca = &DRUHY.1[..DRUHY.1.len() - 4];
        for druhy in ["", "nie je base64", PODPIS, &iny_druhy, bez_konca] {
            let zle = popis2("99.0.0", 3, SUCET, PODPIS, druhy);
            assert_eq!(kod(&zle, "0.2.0"), Err("iny_podpis"), "{druhy}");
        }
        for prvy in ["", &DRUHY.1] {
            let zle = popis("99.0.0", 3, SUCET, prvy);
            assert_eq!(kod(&zle, "0.2.0"), Err("iny_podpis"), "{prvy}");
        }
        let dobry = popis("99.0.0", 3, SUCET, PODPIS);
        // Popis s jediným podpisom nie je popis pre túto aplikáciu.
        let bez = dobry.replace(&format!(r#","podpis2":"{}""#, DRUHY.1), "");
        assert!(bez.len() < dobry.len());
        assert_eq!(kod(&bez, "0.2.0"), Err("neplatna_verzia"));
        for cudzi in [podpis2::skusobny::Kluc::novy().verejny(), String::new()] {
            let nase = Kluce {
                windows_slh_dsa: cudzi,
                ..kluce()
            };
            assert_eq!(kod_s(&dobry, "0.2.0", &nase), Err("iny_podpis"));
        }
    }

    #[test]
    fn verzie_porovna_ako_cisla() {
        assert!(cislo("0.10.0") > cislo("0.9.9"));
        assert_eq!(cislo("1.2.3"), Some([1, 2, 3]));
        for zle in [
            "", "1", "1.2", "1.2.3.4", "1.2.x", "+1.2.3", "1.2.3 ", "1.2.1000",
        ] {
            assert_eq!(cislo(zle), None, "{zle}");
        }
    }
}
