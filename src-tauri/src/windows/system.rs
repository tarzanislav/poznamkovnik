// SPDX-License-Identifier: MPL-2.0
//! Malé služby Windows: jedna bežiaca aplikácia, skratka na klávesnici, spúšťanie s Windows, otvorenie odkazu.

use std::ffi::c_void;
use std::sync::mpsc::{channel, Receiver, Sender};
use std::sync::Mutex;

use tauri::{AppHandle, Url};
use windows::core::{w, Result, HSTRING, PCWSTR};
use windows::Win32::Foundation::{GetLastError, ERROR_ALREADY_EXISTS, HANDLE, HWND, WAIT_OBJECT_0};
use windows::Win32::Graphics::Dwm::{
    DwmSetWindowAttribute, DWMWA_CAPTION_COLOR, DWMWA_USE_IMMERSIVE_DARK_MODE,
    DWMWA_WINDOW_CORNER_PREFERENCE, DWMWCP_ROUND,
};
use windows::Win32::System::Registry::{
    RegDeleteKeyValueW, RegGetValueW, RegSetKeyValueW, HKEY_CURRENT_USER, REG_ROUTINE_FLAGS,
    REG_SZ, RRF_RT_REG_BINARY, RRF_RT_REG_SZ,
};
use windows::Win32::System::Threading::{
    CreateEventW, CreateMutexW, SetEvent, WaitForSingleObject, INFINITE,
};
use windows::Win32::UI::Input::KeyboardAndMouse::{
    RegisterHotKey, UnregisterHotKey, HOT_KEY_MODIFIERS, MOD_ALT, MOD_CONTROL, MOD_NOREPEAT,
    MOD_SHIFT, VK_F1, VK_F11, VK_SPACE,
};
use windows::Win32::UI::Shell::ShellExecuteW;
use windows::Win32::UI::WindowsAndMessaging::{
    AllowSetForegroundWindow, MessageBoxW, MsgWaitForMultipleObjects, PeekMessageW, ASFW_ANY,
    MB_ICONERROR, MB_SETFOREGROUND, MSG, PM_REMOVE, QS_ALLINPUT, SW_SHOWNORMAL, WM_HOTKEY,
};

use super::{MENO, NA_POZADI};

/// Inštalátor ňou bežiacu aplikáciu požiada, aby všetko uložila a skončila.
const UKONCI: &str = "--ukonci";
/// O chvíľu dlhšie, než aplikácia pri ukončení dostane na uloženie.
const CAKAJ_NA_KONIEC: u32 = 15_000;

/// Udalosti a zámky systému sa smú použiť z ktoréhokoľvek vlákna; typ to len nevie.
#[derive(Clone, Copy)]
struct Znacka(HANDLE);
unsafe impl Send for Znacka {}
unsafe impl Sync for Znacka {}

impl Znacka {
    fn nova(meno: PCWSTR) -> Result<Self> {
        // SAFETY: bežné volanie systému; značka žije do konca procesu.
        unsafe { CreateEventW(None, false, false, meno) }.map(Self)
    }
    fn zapni(self) {
        // SAFETY: značka sa nikdy nezatvára.
        let _ = unsafe { SetEvent(self.0) };
    }
}

/// Čím sa druhé spustenie ozve prvému.
pub struct Signaly {
    ukaz: Znacka,
    ukonci: Znacka,
}

/// Aplikácia beží u jedného človeka len raz. Druhé spustenie prvému len povie, čo má urobiť, a vráti `None`.
pub fn jedine_spustenie() -> Option<Signaly> {
    let ma = |a: &str| std::env::args().any(|x| x == a);
    // Značky musia byť skôr než zámok: kto nájde zámok, nájde aj koho sa ozvať.
    let signaly = Signaly {
        ukaz: Znacka::nova(w!("Local\\app.poznamkovnik.ukaz")).ok()?,
        ukonci: Znacka::nova(w!("Local\\app.poznamkovnik.ukonci")).ok()?,
    };
    // SAFETY: zámok sa zámerne neuvoľňuje, systém ho uvoľní s koncom procesu.
    let (zamok, bezi) = unsafe {
        let z = CreateMutexW(None, true, w!("Local\\app.poznamkovnik")).ok()?;
        (z, GetLastError() == ERROR_ALREADY_EXISTS)
    };
    match (bezi, ma(UKONCI)) {
        (false, false) => return Some(signaly),
        (false, true) => {}
        (true, true) => {
            signaly.ukonci.zapni();
            // SAFETY: platný zámok.
            unsafe { WaitForSingleObject(zamok, CAKAJ_NA_KONIEC) };
        }
        (true, false) if ma(NA_POZADI) => {}
        (true, false) => {
            // Okno smie dopredu len aplikácia, ktorú človek práve spustil; toto právo jej odovzdáme.
            // SAFETY: bez ukazovateľov.
            let _ = unsafe { AllowSetForegroundWindow(ASFW_ANY) };
            signaly.ukaz.zapni();
        }
    }
    None
}

/// Kláves s Ctrl, Alt a Shift; `kod` je číslo klávesu vo Windows.
#[derive(Clone, Copy, PartialEq, serde::Deserialize)]
pub struct Skratka {
    ctrl: bool,
    alt: bool,
    shift: bool,
    kod: u16,
}

impl Skratka {
    /// Shift a k nemu Ctrl alebo Alt. Samotné Ctrl by zobralo kopírovanie a Ctrl s Alt je na našich klávesniciach
    /// AltGr, ktorým sa píše zavináč. F12 si necháva systém.
    fn platna(self) -> bool {
        let kod = self.kod;
        let znak = (0x30..=0x39).contains(&kod) || (0x41..=0x5A).contains(&kod);
        let kluc = znak || kod == VK_SPACE.0 || (VK_F1.0..=VK_F11.0).contains(&kod);
        self.shift && (self.ctrl || self.alt) && kluc
    }
    fn modifikatory(self) -> HOT_KEY_MODIFIERS {
        let mut m = MOD_NOREPEAT;
        for (je, x) in [
            (self.ctrl, MOD_CONTROL),
            (self.alt, MOD_ALT),
            (self.shift, MOD_SHIFT),
        ] {
            if je {
                m |= x;
            }
        }
        m
    }
}

type Ziadost = (Option<Skratka>, Sender<bool>);

/// Počúva druhé spustenia aj skratku. Obe chodia do toho istého vlákna, lebo skratka patrí vláknu, ktoré si ju vypýtalo.
pub struct Pocuvac {
    ziadosti: Mutex<Sender<Ziadost>>,
    zobud: Znacka,
}

impl Pocuvac {
    pub fn spusti(app: &AppHandle, signaly: Signaly) -> Result<Self> {
        let zobud = Znacka::nova(PCWSTR::null())?;
        let (ziadosti, prichod) = channel();
        let app = app.clone();
        std::thread::spawn(move || pocuvaj(&app, &signaly, zobud, &prichod));
        Ok(Self {
            ziadosti: Mutex::new(ziadosti),
            zobud,
        })
    }

    /// Nastaví alebo vypne skratku. `Some(false)`: používa ju iná aplikácia a platí doterajšia; `None`: neplatná.
    pub fn nastav(&self, skratka: Option<Skratka>) -> Option<bool> {
        if skratka.is_some_and(|s| !s.platna()) {
            return None;
        }
        let (tx, rx) = channel();
        self.ziadosti.lock().ok()?.send((skratka, tx)).ok()?;
        self.zobud.zapni();
        rx.recv().ok()
    }
}

fn pocuvaj(app: &AppHandle, signaly: &Signaly, zobud: Znacka, prichod: &Receiver<Ziadost>) {
    let znacky = [signaly.ukaz.0, signaly.ukonci.0, zobud.0];
    let mut teraz: Option<(i32, Skratka)> = None;
    loop {
        // SAFETY: značky žijú do konca procesu.
        let v = unsafe { MsgWaitForMultipleObjects(Some(&znacky), false, INFINITE, QS_ALLINPUT) };
        match v.0.wrapping_sub(WAIT_OBJECT_0.0) {
            0 => super::ukaz_okno(app),
            1 => super::skonci(app),
            2 => {
                while let Ok((nova, odpoved)) = prichod.try_recv() {
                    let _ = odpoved.send(vymen(&mut teraz, nova));
                }
            }
            3 => {
                let mut sprava = MSG::default();
                // SAFETY: `sprava` je platné miesto.
                while unsafe { PeekMessageW(&mut sprava, None, 0, 0, PM_REMOVE) }.as_bool() {
                    if sprava.message == WM_HOTKEY {
                        super::zapis(app);
                    }
                }
            }
            _ => return,
        }
    }
}

/// Novú skratku si najprv vypýta a až potom pustí starú, aby po neúspechu ostala stará.
fn vymen(teraz: &mut Option<(i32, Skratka)>, nova: Option<Skratka>) -> bool {
    if teraz.map(|(_, s)| s) == nova {
        return true;
    }
    let cislo = teraz.map_or(1, |(c, _)| 3 - c);
    // SAFETY: skratka patrí tomuto vláknu, číslo je 1 alebo 2.
    unsafe {
        if let Some(s) = nova {
            if RegisterHotKey(None, cislo, s.modifikatory(), s.kod.into()).is_err() {
                return false;
            }
        }
        if let Some((stare, _)) = *teraz {
            let _ = UnregisterHotKey(None, stare);
        }
    }
    *teraz = nova.map(|s| (cislo, s));
    true
}

// ── spúšťanie s Windows ──

const SPUSTANE: PCWSTR = w!("Software\\Microsoft\\Windows\\CurrentVersion\\Run");
/// Sem si Windows zapíše, keď človek spúšťanie vypne v Správcovi úloh alebo v Nastaveniach.
const POVOLENE: PCWSTR =
    w!("Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\StartupApproved\\Run");

fn prikaz() -> Option<String> {
    let cesta = std::env::current_exe().ok()?;
    Some(format!("\"{}\" {NA_POZADI}", cesta.display()))
}

fn hodnota(kde: PCWSTR, druh: REG_ROUTINE_FLAGS, von: &mut [u8]) -> Option<usize> {
    let mut velkost = von.len() as u32;
    // SAFETY: systém zapíše najviac `velkost` bajtov.
    let v = unsafe {
        RegGetValueW(
            HKEY_CURRENT_USER,
            kde,
            &HSTRING::from(MENO),
            druh,
            None,
            Some(von.as_mut_ptr().cast::<c_void>()),
            Some(&mut velkost),
        )
    };
    v.is_ok().then_some(velkost as usize)
}

/// Naozaj sa spustí? Teda záznam je, vedie na túto aplikáciu a človek ho vo Windows nevypol.
pub fn spusta_sa() -> bool {
    let mut text = [0u8; 2048];
    let Some(n) = hodnota(SPUSTANE, RRF_RT_REG_SZ, &mut text) else {
        return false;
    };
    let znaky: Vec<u16> = text[..n]
        .chunks_exact(2)
        .map(|d| u16::from_le_bytes([d[0], d[1]]))
        .take_while(|z| *z != 0)
        .collect();
    let mut stav = [0u8; 64];
    let vypnute =
        hodnota(POVOLENE, RRF_RT_REG_BINARY, &mut stav).is_some_and(|n| n > 0 && stav[0] & 1 == 1);
    Some(String::from_utf16_lossy(&znaky)) == prikaz() && !vypnute
}

pub fn nastav_spustanie(ano: bool) -> bool {
    let meno = HSTRING::from(MENO);
    // SAFETY: texty žijú počas volania, dĺžka je v bajtoch aj s koncovou nulou.
    unsafe {
        // Záznam o vypnutí patrí k starému rozhodnutiu; bez neho platí to, čo človek zvolil teraz.
        let _ = RegDeleteKeyValueW(HKEY_CURRENT_USER, POVOLENE, &meno);
        if ano {
            let Some(p) = prikaz() else { return false };
            let text: Vec<u16> = p.encode_utf16().chain([0]).collect();
            let _ = RegSetKeyValueW(
                HKEY_CURRENT_USER,
                SPUSTANE,
                &meno,
                REG_SZ.0,
                Some(text.as_ptr().cast::<c_void>()),
                (text.len() * 2) as u32,
            );
        } else {
            let _ = RegDeleteKeyValueW(HKEY_CURRENT_USER, SPUSTANE, &meno);
        }
    }
    spusta_sa() == ano
}

// ── ostatné ──

/// Aplikácia sa nespustila (napríklad v počítači nie je WebView2) a vlastné okno nemá. Jazyk človeka tu ešte nepoznáme.
pub fn povedz_ze_sa_nespustila(preco: &str) {
    let text = format!(
        "Aplikácia sa nespustila. Nainštaluj ju znova, poznámky v počítači ostanú.\n\n\
         The app could not start. Install it again, your notes on this computer will stay.\n\n{preco}"
    );
    // SAFETY: texty žijú počas volania.
    unsafe {
        MessageBoxW(
            None,
            &HSTRING::from(text),
            &HSTRING::from(MENO),
            MB_ICONERROR | MB_SETFOREGROUND,
        )
    };
}

/// Webovú stránku, e-mail alebo telefónne číslo otvorí v programe, ktorý má na to človek. Nič iné: žiadny súbor ani program.
pub fn otvor_odkaz(adresa: &Url) -> bool {
    smie_odkaz(adresa) && otvor(&HSTRING::from(adresa.as_str()))
}

/// Pri e-maile a čísle ide text do príkazového riadka cudzieho programu, preto len znaky, ktoré do nich patria (0024).
fn smie_odkaz(adresa: &Url) -> bool {
    let text = adresa.as_str();
    let zvysok = &text[adresa.scheme().len() + 1..];
    text.len() <= 2000
        && match adresa.scheme() {
            "https" | "http" => adresa.host().is_some(),
            "mailto" => {
                zvysok.split('@').count() == 2
                    && zvysok
                        .chars()
                        .all(|z| z.is_ascii_alphanumeric() || "@._+-".contains(z))
            }
            "tel" => {
                let cislo = zvysok.strip_prefix('+').unwrap_or(zvysok);
                (2..=32).contains(&cislo.len()) && cislo.chars().all(|z| z.is_ascii_digit())
            }
            _ => false,
        }
}

pub fn otvor_nastavenia_oznameni() -> bool {
    otvor(&HSTRING::from("ms-settings:notifications"))
}

pub fn otvor_vyber_televizora() -> bool {
    otvor(&HSTRING::from(
        "ms-settings-connectabledevices:devicediscovery",
    ))
}

/// Čo smie otvoriť, musí overiť volajúci.
pub fn otvor(adresa: &HSTRING) -> bool {
    // SAFETY: text žije počas volania.
    let v = unsafe {
        ShellExecuteW(
            None,
            w!("open"),
            adresa,
            PCWSTR::null(),
            PCWSTR::null(),
            SW_SHOWNORMAL,
        )
    };
    // Podľa dokumentácie je úspech číslo väčšie než 32.
    v.0 as isize > 32
}

/// Horný pás okna má farbu pozadia aplikácie; Windows 10 farbu nepozná a zmení len svetlý a tmavý.
pub fn ofarbi(okno: HWND, tmavy: bool, rgb: [u8; 3]) {
    let [r, g, b] = rgb.map(u32::from);
    for (co, hodnota) in [
        (DWMWA_USE_IMMERSIVE_DARK_MODE, u32::from(tmavy)),
        (DWMWA_CAPTION_COLOR, r | g << 8 | b << 16),
        // Lístok nemá záhlavie, o zaoblené rohy si musí povedať. Windows 10 ich nemá a nič sa nestane.
        (
            DWMWA_WINDOW_CORNER_PREFERENCE,
            DWMWCP_ROUND.0.unsigned_abs(),
        ),
    ] {
        // SAFETY: všetky tri vlastnosti čítajú štyri bajty.
        let _ = unsafe { DwmSetWindowAttribute(okno, co, (&raw const hodnota).cast(), 4) };
    }
}

#[cfg(test)]
mod skusky {
    use super::*;

    #[test]
    fn odkaz_nesmie_niest_prepinace_ani_kody() {
        let smie = |a: &str| smie_odkaz(&a.parse().unwrap());
        for dobry in [
            "https://kahoot.it/a?b=1#c",
            "http://192.168.1.1/",
            "mailto:jedalen@skola.sk",
            "tel:+421905123456",
            "tel:112",
        ] {
            assert!(smie(dobry), "{dobry}");
        }
        for zly in [
            "file:///C:/a.pdf",
            "ms-settings:notifications",
            "javascript:alert(1)",
            "tel:1\" --prepinac",
            "tel:**21*0900123456%23",
            "tel:",
            "tel:+",
            "mailto:a@b.sk?bcc=c@d.sk",
            "mailto:a@b.sk\" /x",
            "mailto:a",
        ] {
            assert!(!smie(zly), "{zly}");
        }
        assert!(!smie(&format!("https://a.sk/{}", "x".repeat(2001))));
    }

    #[test]
    fn skratka_nesmie_zobrat_bezne_klavesy() {
        let s = |ctrl, alt, shift, kod| {
            Skratka {
                ctrl,
                alt,
                shift,
                kod,
            }
            .platna()
        };
        assert!(s(true, false, true, 0x20));
        assert!(s(false, true, true, 0x5A) && s(true, true, true, 0x70));
        assert!(!s(true, false, false, 0x43), "Ctrl+C");
        assert!(!s(true, true, false, 0x56), "AltGr+V je zavináč");
        assert!(!s(false, false, true, 0x41) && !s(true, false, true, 0x7B));
        assert!(
            !s(true, false, true, 0x2E),
            "Ctrl+Shift+Delete patrí prehliadaču"
        );
    }

    #[test]
    fn spustanie_s_windows_sa_zapne_a_vypne() {
        assert!(!spusta_sa());
        assert!(nastav_spustanie(true) && spusta_sa());
        // Vypnuté v Správcovi úloh.
        let vypnute = [3u8, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
        let v = unsafe {
            RegSetKeyValueW(
                HKEY_CURRENT_USER,
                POVOLENE,
                &HSTRING::from(MENO),
                3,
                Some(vypnute.as_ptr().cast()),
                12,
            )
        };
        assert!(v.is_ok() && !spusta_sa());
        assert!(nastav_spustanie(true) && spusta_sa());
        assert!(nastav_spustanie(false) && !spusta_sa());
    }
}
