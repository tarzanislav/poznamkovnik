// SPDX-License-Identifier: MPL-2.0
//! Okná lístkov na ploche (0023). Každé má vlastnú malú stránku z vlastnej adresy, takže sa nedostane k úložisku hlavného
//! okna, a smie zavolať len štyri príkazy doplnku `listok`. Obsah mu posiela a zápisy od neho berie hlavné okno; obal správy
//! len podáva ďalej a nečíta ich.

use std::collections::HashMap;
use std::sync::{Mutex, MutexGuard, OnceLock};
use std::time::Duration;

use serde::{Deserialize, Serialize};
use tauri::http::{Request, Response};
use tauri::ipc::Channel;
use tauri::plugin::{Builder, TauriPlugin};
use tauri::webview::{Color, NewWindowResponse};
use tauri::{
    AppHandle, DragDropEvent, Manager, Url, WebviewUrl, WebviewWindow, WebviewWindowBuilder,
    WindowEvent, Wry,
};
use windows::core::{BOOL, HSTRING};
use windows::Win32::Foundation::{HWND, LPARAM, LRESULT, RECT, WPARAM};
use windows::Win32::Graphics::Dwm::{DwmGetWindowAttribute, DWMWA_CLOAKED};
use windows::Win32::Graphics::Gdi::{
    EnumDisplayDevicesW, EnumDisplayMonitors, GetMonitorInfoW, DISPLAY_DEVICEW, HDC, HMONITOR,
    MONITORINFO, MONITORINFOEXW,
};
use windows::Win32::UI::Accessibility::{SetWinEventHook, HWINEVENTHOOK};
use windows::Win32::UI::HiDpi::{GetDpiForMonitor, MDT_EFFECTIVE_DPI};
use windows::Win32::UI::Shell::{DefSubclassProc, RemoveWindowSubclass, SetWindowSubclass};
use windows::Win32::UI::WindowsAndMessaging::{
    GetClassNameW, GetTopWindow, GetWindow, GetWindowLongPtrW, GetWindowRect, IsIconic,
    IsWindowVisible, SetWindowLongPtrW, SetWindowPos, ShowWindow, EDD_GET_DEVICE_INTERFACE_NAME,
    EVENT_SYSTEM_FOREGROUND, GWL_EXSTYLE, GW_HWNDNEXT, HWND_NOTOPMOST, HWND_TOPMOST,
    MONITORINFOF_PRIMARY, SWP_NOACTIVATE, SWP_NOMOVE, SWP_NOSIZE, SWP_NOZORDER, SW_SHOWNOACTIVATE,
    WINEVENT_OUTOFCONTEXT, WM_DISPLAYCHANGE, WM_EXITSIZEMOVE, WM_NCDESTROY, WS_EX_APPWINDOW,
    WS_EX_TOOLWINDOW, WS_EX_TOPMOST,
};

use super::subory::Prijate;
use super::{chyba, listky_v_ponuke, system, Obal, Vysledok};

/// Rovnaký strop má stránka (app/src/moduly/windows/listky.ts).
const NAJVIAC: u8 = 8;
const PREDPONA: &str = "listok-";
/// Vlastná adresa lístkov. S `use_https_scheme` je to vo WebView2 `https://listok.localhost`.
pub const ADRESA: &str = "listok";
const STRANKA: &str = "listok://localhost/listok.html";
const POVOD: &str = "https://listok.localhost/";
/// Lístok nevidí na internet ani na hlavné okno: vlastné súbory a príkazy obalu, nič iné.
const PRAVIDLA: &str =
    "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self'; \
    font-src 'self'; img-src 'self' data:; connect-src 'self' https://ipc.localhost; \
    base-uri 'none'; form-action 'none'; frame-ancestors 'none'";
/// Najdlhšia správa medzi lístkom a hlavným oknom; jeden zápis do poznámky smie mať 4 MB.
const NAJDLHSIA: usize = 8 << 20;
/// Prvé miesto a najmenšia veľkosť, v bodoch bez mierky.
const SIRKA: f64 = 300.0;
const VYSKA: f64 = 320.0;
const NAJMENEJ: f64 = 180.0;
const OKRAJ: f64 = 24.0;
/// Po odpojení monitora posiela Windows viac správ za sebou a sám okná presúva; miesto sa určí, až keď skončí.
const PO_ZMENE_MONITOROV: Duration = Duration::from_millis(700);

/// Kde je lístok: v bodoch bez mierky od ľavého horného rohu monitora. Tvar pozná aj stránka (`MiestoListka`).
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct Miesto {
    monitor: String,
    x: f64,
    y: f64,
    sirka: f64,
    vyska: f64,
}

impl Miesto {
    fn platne(&self) -> bool {
        let v = [self.x, self.y, self.sirka, self.vyska];
        self.monitor.len() <= 512 && v.iter().all(|c| c.is_finite() && c.abs() < 100_000.0)
    }
}

/// Posun alebo zväčšenie klávesnicou.
#[derive(Clone, Copy, Deserialize)]
pub struct Posun {
    x: f64,
    y: f64,
    sirka: f64,
    vyska: f64,
}

/// Obdĺžnik v bodoch obrazovky.
#[derive(Clone, Copy, Debug, PartialEq)]
struct Plocha {
    x: i32,
    y: i32,
    sirka: i32,
    vyska: i32,
}

impl From<RECT> for Plocha {
    fn from(r: RECT) -> Self {
        Self {
            x: r.left,
            y: r.top,
            sirka: r.right - r.left,
            vyska: r.bottom - r.top,
        }
    }
}

impl Plocha {
    /// Koľko bodov majú dve plochy spoločných.
    fn spolocne(&self, b: &Self) -> i64 {
        let s = (self.x + self.sirka).min(b.x + b.sirka) - self.x.max(b.x);
        let v = (self.y + self.vyska).min(b.y + b.vyska) - self.y.max(b.y);
        i64::from(s.max(0)) * i64::from(v.max(0))
    }
}

#[derive(Clone, Debug)]
struct Monitor {
    meno: String,
    cely: Plocha,
    /// Bez panela úloh.
    volna: Plocha,
    mierka: f64,
    hlavny: bool,
}

/// Kam lístok patrí. Keď jeho monitor nie je, ide na hlavný; vždy ho vidno celý.
fn umiestni(cislo: u8, miesto: Option<&Miesto>, monitory: &[Monitor]) -> Option<Plocha> {
    let svoj = miesto.and_then(|m| monitory.iter().find(|x| x.meno == m.monitor));
    let monitor = svoj
        .or_else(|| monitory.iter().find(|m| m.hlavny))
        .or(monitory.first())?;
    let v = &monitor.volna;
    let bodov = |b: f64| (b * monitor.mierka).round() as i32;
    let (sirka, vyska) = miesto.map_or((SIRKA, VYSKA), |m| (m.sirka, m.vyska));
    let sirka = bodov(sirka.max(NAJMENEJ)).min(v.sirka);
    let vyska = bodov(vyska.max(NAJMENEJ)).min(v.vyska);
    let (x, y) = match miesto {
        Some(m) => (monitor.cely.x + bodov(m.x), monitor.cely.y + bodov(m.y)),
        // Nový lístok je vpravo hore, každý ďalší o kúsok nižšie a bližšie k stredu, aby sa nezakryli.
        None => {
            let krok = bodov(OKRAJ + f64::from(cislo.saturating_sub(1)) * 32.0);
            (v.x + v.sirka - sirka - krok, v.y + krok)
        }
    };
    Some(Plocha {
        x: x.clamp(v.x, v.x + v.sirka - sirka),
        y: y.clamp(v.y, v.y + v.vyska - vyska),
        sirka,
        vyska,
    })
}

/// Opak `umiestni`: miesto okna na monitore, na ktorom je ho najviac.
fn miesto_okna(okno: Plocha, monitory: &[Monitor]) -> Option<Miesto> {
    let m = monitory.iter().max_by_key(|m| okno.spolocne(&m.cely))?;
    let bez_mierky = |b: i32| (f64::from(b) / m.mierka * 10.0).round() / 10.0;
    Some(Miesto {
        monitor: m.meno.clone(),
        x: bez_mierky(okno.x - m.cely.x),
        y: bez_mierky(okno.y - m.cely.y),
        sirka: bez_mierky(okno.sirka),
        vyska: bez_mierky(okno.vyska),
    })
}

struct Otvoreny {
    hwnd: isize,
    /// Kde ho chce mať človek; keď Windows okno presunie sám, toto sa nemení.
    miesto: Option<Miesto>,
    kanal: Option<Channel<String>>,
}

/// Čo sa hlavné okno dozvie o lístku.
#[derive(Clone, Serialize)]
#[serde(tag = "co", rename_all = "lowercase")]
pub enum Udalost {
    /// Lístok niečo hovorí; tvar správy pozná len stránka (app/src/listok/spravy.ts).
    Sprava { cislo: u8, text: String },
    /// Človek ho posunul alebo zväčšil.
    Posunuty { cislo: u8, miesto: Miesto },
    /// Zavrel ho cez systém (Alt + F4).
    Zavrety { cislo: u8 },
    /// Pustil naň súbory myšou.
    Subory {
        cislo: u8,
        #[serde(flatten)]
        prijate: Prijate,
    },
}

#[derive(Default)]
struct Stav {
    hlavne: Option<Channel<Udalost>>,
    otvorene: HashMap<u8, Otvoreny>,
    /// Lístky sú navrchu, lebo človek si zobrazil plochu.
    zdvihnute: bool,
}

static STAV: OnceLock<Mutex<Stav>> = OnceLock::new();
/// Správy systému prichádzajú do obyčajných funkcií, ktorým sa aplikácia nedá odovzdať inak.
static APP: OnceLock<AppHandle> = OnceLock::new();

/// Nikdy ho nedrž pri volaní Tauri ani pri zmene okna: tá môže zavolať `odchyt` na hlavnom vlákne.
fn stav() -> MutexGuard<'static, Stav> {
    STAV.get_or_init(Mutex::default)
        .lock()
        .unwrap_or_else(|e| e.into_inner())
}

fn hwnd(cislo: isize) -> HWND {
    HWND(cislo as *mut _)
}

fn okna() -> Vec<HWND> {
    stav().otvorene.values().map(|o| hwnd(o.hwnd)).collect()
}

pub fn su() -> bool {
    !stav().otvorene.is_empty()
}

/// `false`: hlavné okno práve nepočúva.
fn povedz_hlavnemu(u: Udalost) -> bool {
    let kanal = stav().hlavne.clone();
    kanal.is_some_and(|k| k.send(u).is_ok())
}

/// Číslo lístka z mena okna; hlavné okno ho nemá.
pub fn cislo(meno: &str) -> Option<u8> {
    meno.strip_prefix(PREDPONA)?.parse().ok()
}

fn okno(app: &AppHandle, cislo: u8) -> Vysledok<WebviewWindow> {
    app.get_webview_window(&format!("{PREDPONA}{cislo}"))
        .ok_or(chyba("nejde"))
}

// ── monitory ──

fn monitory() -> Vec<Monitor> {
    unsafe extern "system" fn pridaj(m: HMONITOR, _: HDC, _: *mut RECT, von: LPARAM) -> BOOL {
        // SAFETY: `von` je zoznam nižšie, žije počas celého prechodu a nikto iný ho nemá.
        let von = unsafe { &mut *(von.0 as *mut Vec<Monitor>) };
        von.extend(monitor(m));
        true.into()
    }
    let mut von: Vec<Monitor> = Vec::new();
    // SAFETY: `pridaj` sa volá len počas tohto volania.
    let _ = unsafe { EnumDisplayMonitors(None, None, Some(pridaj), LPARAM(&raw mut von as isize)) };
    von
}

fn monitor(m: HMONITOR) -> Option<Monitor> {
    let mut info = MONITORINFOEXW::default();
    info.monitorInfo.cbSize = size_of::<MONITORINFOEXW>() as u32;
    let mut dpi = (96, 96);
    // SAFETY: `info` hovorí svoju veľkosť, čísla sú platné miesta.
    unsafe {
        if !GetMonitorInfoW(m, (&raw mut info).cast::<MONITORINFO>()).as_bool() {
            return None;
        }
        let _ = GetDpiForMonitor(m, MDT_EFFECTIVE_DPI, &mut dpi.0, &mut dpi.1);
    }
    Some(Monitor {
        meno: meno_monitora(&info.szDevice),
        cely: info.monitorInfo.rcMonitor.into(),
        volna: info.monitorInfo.rcWork.into(),
        mierka: f64::from(dpi.0) / 96.0,
        hlavny: info.monitorInfo.dwFlags & MONITORINFOF_PRIMARY != 0,
    })
}

/// Meno, ktoré patrí monitoru a jeho zásuvke. `\\.\DISPLAY2` sa po odpojení a pripojení môže dostať inému.
fn meno_monitora(zariadenie: &[u16]) -> String {
    let text = |z: &[u16]| String::from_utf16_lossy(z.split(|c| *c == 0).next().unwrap_or(z));
    let meno = text(zariadenie);
    let mut d = DISPLAY_DEVICEW {
        cb: size_of::<DISPLAY_DEVICEW>() as u32,
        ..Default::default()
    };
    // SAFETY: text žije počas volania a `d` hovorí svoju veľkosť.
    let ano = unsafe {
        EnumDisplayDevicesW(
            &HSTRING::from(&meno),
            0,
            &mut d,
            EDD_GET_DEVICE_INTERFACE_NAME,
        )
    };
    let stale = text(&d.DeviceID);
    if ano.as_bool() && !stale.is_empty() {
        stale
    } else {
        meno
    }
}

// ── stránka lístka ──

/// Vydá len stránku lístka a súbory, ktoré potrebuje; nič iné z aplikácie.
pub fn subor(app: &AppHandle, okno: &str, ziadost: &Request<Vec<u8>>) -> Response<Vec<u8>> {
    let cesta = ziadost.uri().path();
    let stranka = cesta == "/listok.html";
    let najdeny = (cislo(okno).is_some() && (stranka || cesta.starts_with("/assets/")))
        .then(|| app.asset_resolver().get_for_scheme(cesta.to_string(), true))
        .flatten()
        // Namiesto súboru, ktorý nie je, dáva Tauri hlavnú stránku.
        .filter(|a| (a.mime_type == "text/html") == stranka);
    let odpoved = Response::builder()
        .header("X-Content-Type-Options", "nosniff")
        .header("Content-Security-Policy", PRAVIDLA);
    match najdeny {
        Some(a) => odpoved.header("Content-Type", a.mime_type).body(a.bytes),
        None => odpoved.status(404).body(Vec::new()),
    }
    .unwrap_or_default()
}

/// Príkazy, ktoré smie volať okno lístka. Každý sa týka len okna, z ktorého prišiel. Zoznam je aj v build.rs.
pub fn doplnok() -> TauriPlugin<Wry> {
    Builder::new("listok")
        .invoke_handler(tauri::generate_handler![pripoj, povedz, tahaj, posun])
        .build()
}

/// Lístok je načítaný a chce počúvať, čo mu hlavné okno pošle.
#[tauri::command(async)]
fn pripoj(okno: WebviewWindow, kanal: Channel<String>) -> Vysledok<()> {
    let c = cislo(okno.label()).ok_or(chyba("nejde"))?;
    // Stránka sa môže načítať skôr, než sa okno po vytvorení zapíše medzi otvorené.
    for _ in 0..40 {
        if let Some(o) = stav().otvorene.get_mut(&c) {
            o.kanal = Some(kanal);
            return Ok(());
        }
        std::thread::sleep(std::time::Duration::from_millis(50));
    }
    Err(chyba("nejde"))
}

#[tauri::command(async)]
fn povedz(okno: WebviewWindow, text: String) -> Vysledok<()> {
    let cislo = cislo(okno.label()).ok_or(chyba("nejde"))?;
    if text.len() > NAJDLHSIA {
        return Err(chyba("neplatne"));
    }
    povedz_hlavnemu(Udalost::Sprava { cislo, text })
        .then_some(())
        .ok_or(chyba("nejde"))
}

/// Volá sa, kým je stlačené tlačidlo myši; ďalej ťahá okno Windows.
#[tauri::command(async)]
fn tahaj(okno: WebviewWindow) -> Vysledok<()> {
    okno.start_dragging().map_err(|_| chyba("nejde"))
}

/// Po jednom: dva rýchle stlačenia by inak vyšli z toho istého miesta a jedno by sa stratilo. Na hlavnom vlákne to byť nesmie,
/// okno by sa z príkazu vlastnej stránky nepohlo; hlavné vlákno preto tento zámok nikdy neberie.
#[tauri::command(async)]
fn posun(okno: WebviewWindow, o: Posun) -> Vysledok<()> {
    static PORADIE: Mutex<()> = Mutex::new(());
    let _poradie = PORADIE.lock().unwrap_or_else(|e| e.into_inner());
    let c = cislo(okno.label()).ok_or(chyba("nejde"))?;
    let h = okno.hwnd().map_err(|_| chyba("nejde"))?;
    let monitory = monitory();
    let mut m = kde_je(h)
        .and_then(|p| miesto_okna(p, &monitory))
        .ok_or(chyba("nejde"))?;
    m.x += o.x;
    m.y += o.y;
    m.sirka += o.sirka;
    m.vyska += o.vyska;
    if !m.platne() {
        return Err(chyba("neplatne"));
    }
    presun(h, umiestni(c, Some(&m), &monitory).ok_or(chyba("nejde"))?);
    zapamataj(c);
    Ok(())
}

// ── príkazy hlavného okna (mod.rs) ──

pub fn pocuvaj(kanal: Channel<Udalost>) {
    stav().hlavne = Some(kanal);
}

/// Čo treba na otvorenie okna.
#[derive(Deserialize)]
pub struct Novy {
    cislo: u8,
    /// Názov okna vidia aj iné programy; z poznámky v ňom nič nie je.
    nadpis: String,
    miesto: Option<Miesto>,
}

impl Novy {
    fn platny(&self) -> bool {
        (1..=NAJVIAC).contains(&self.cislo)
            && self.nadpis.len() <= 200
            && self.miesto.as_ref().is_none_or(Miesto::platne)
    }
}

/// Otvorí okno, ešte skryté. Nesmie sa volať z hlavného vlákna, WebView2 by sa zasekol.
pub fn otvor(app: &AppHandle, n: Novy, tmavy: bool, rgb: [u8; 3]) -> Vysledok<()> {
    if !n.platny() {
        return Err(chyba("neplatne"));
    }
    if stav().otvorene.contains_key(&n.cislo) {
        return Err(chyba("nejde"));
    }
    let adresa = STRANKA.parse().map_err(|_| chyba("nejde"))?;
    vytvor(app, adresa, n, tmavy, rgb).map_err(|_| chyba("nejde"))
}

fn vytvor(app: &AppHandle, adresa: Url, n: Novy, tmavy: bool, rgb: [u8; 3]) -> tauri::Result<()> {
    let _ = APP.set(app.clone());
    let meno = format!("{PREDPONA}{}", n.cislo);
    let okno = WebviewWindowBuilder::new(app, meno, WebviewUrl::CustomProtocol(adresa))
        .title(&n.nadpis)
        .use_https_scheme(true)
        .visible(false)
        .focused(false)
        .decorations(false)
        .shadow(true)
        .resizable(true)
        .maximizable(false)
        .minimizable(false)
        .min_inner_size(NAJMENEJ, NAJMENEJ)
        .background_color(farba(rgb))
        .zoom_hotkeys_enabled(true)
        .general_autofill_enabled(false)
        .on_navigation(|a| a.as_str().starts_with(POVOD))
        .on_new_window(|_, _| NewWindowResponse::Deny)
        .build()?;
    let h = okno.hwnd()?;
    let hodnota = h.0 as isize;
    let cislo = n.cislo;
    // Odchytiť správy okna a sledovať popredie sa dá len z vlákna, ktorému okná patria.
    okno.run_on_main_thread(move || {
        // SAFETY: platné okno; keby medzitým zaniklo, volanie len zlyhá.
        let _ = unsafe { SetWindowSubclass(hwnd(hodnota), Some(odchyt), 1, usize::from(cislo)) };
        sleduj_plochu();
    })?;
    // SAFETY: bez ukazovateľov. Okno nástrojov nie je na paneli úloh ani v prepínaní Alt + Tab.
    unsafe {
        let styl = GetWindowLongPtrW(h, GWL_EXSTYLE);
        let bez = styl & !(WS_EX_APPWINDOW.0 as isize);
        SetWindowLongPtrW(h, GWL_EXSTYLE, bez | WS_EX_TOOLWINDOW.0 as isize);
    }
    system::ofarbi(h, tmavy, rgb);
    let monitory = monitory();
    let mut miesto = n.miesto;
    if let Some(kam) = umiestni(cislo, miesto.as_ref(), &monitory) {
        presun(h, kam);
        miesto = miesto.or_else(|| miesto_okna(kam, &monitory));
    }
    let otvoreny = Otvoreny {
        hwnd: hodnota,
        miesto,
        kanal: None,
    };
    stav().otvorene.insert(cislo, otvoreny);
    Ok(())
}

pub fn hwnd_listka(cislo: u8) -> Option<isize> {
    stav().otvorene.get(&cislo).map(|o| o.hwnd)
}

pub fn posli(cislo: u8, text: String) -> Vysledok<()> {
    let kanal = stav().otvorene.get(&cislo).and_then(|o| o.kanal.clone());
    kanal.and_then(|k| k.send(text).ok()).ok_or(chyba("nejde"))
}

fn farba([r, g, b]: [u8; 3]) -> Color {
    Color(r, g, b, 255)
}

/// Na monitore s inou mierkou okno pri prvom posune zmení veľkosť samo; druhý raz už platí presne.
fn presun(h: HWND, kam: Plocha) {
    for _ in 0..2 {
        // SAFETY: bez ukazovateľov; na neexistujúcom okne len zlyhá.
        let _ = unsafe {
            SetWindowPos(
                h,
                None,
                kam.x,
                kam.y,
                kam.sirka,
                kam.vyska,
                SWP_NOACTIVATE | SWP_NOZORDER,
            )
        };
    }
}

pub fn ukaz(app: &AppHandle, cislo: u8, dopredu: bool) -> Vysledok<()> {
    let o = okno(app, cislo)?;
    let h = o.hwnd().map_err(|_| chyba("nejde"))?;
    // SAFETY: bez ukazovateľov. Po prihlásení nesmie lístok vziať klávesnicu programu, v ktorom človek práve píše.
    let _ = unsafe { ShowWindow(h, SW_SHOWNOACTIVATE) };
    if dopredu {
        let _ = o.set_focus();
        let pohlad: &tauri::Webview = o.as_ref();
        let _ = pohlad.set_focus();
    }
    Ok(())
}

pub fn vzhlad(app: &AppHandle, cislo: u8, tmavy: bool, rgb: [u8; 3]) -> Vysledok<()> {
    let o = okno(app, cislo)?;
    system::ofarbi(o.hwnd().map_err(|_| chyba("nejde"))?, tmavy, rgb);
    o.set_background_color(Some(farba(rgb)))
        .map_err(|_| chyba("nejde"))
}

pub fn zavri(app: &AppHandle, cislo: u8) -> Vysledok<()> {
    stav().otvorene.remove(&cislo);
    okno(app, cislo)?.destroy().map_err(|_| chyba("nejde"))
}

/// Hlavná stránka skončila alebo už nemá účet. Bez nej by lístky ukazovali, čo už nemusí platiť, a nemal by kto ukladať.
pub fn zavri_vsetky(app: &AppHandle) {
    let cisla: Vec<u8> = stav().otvorene.keys().copied().collect();
    for c in cisla {
        let _ = zavri(app, c);
    }
    *stav() = Stav::default();
    listky_v_ponuke(app, false);
}

/// Udalosť okna lístka. Alt + F4 lístok zloží z plochy; zavrie ho stránka, keď si to zapíše.
pub fn udalost(app: &AppHandle, cislo: u8, udalost: &WindowEvent) {
    match udalost {
        WindowEvent::CloseRequested { api, .. } => {
            if povedz_hlavnemu(Udalost::Zavrety { cislo }) {
                api.prevent_close();
            }
        }
        // Cesty dostane obal rovno od Windows; stránka lístka ani hlavné okno ich nevidia.
        WindowEvent::DragDrop(DragDropEvent::Drop { paths, .. }) => {
            let (app, cesty) = (app.clone(), paths.clone());
            std::thread::spawn(move || {
                let prijate = app.state::<Obal>().subory.prijmi(&cesty);
                povedz_hlavnemu(Udalost::Subory {
                    cislo,
                    prijate: prijate.unwrap_or(Prijate {
                        odmietnute: true,
                        ..Prijate::default()
                    }),
                });
            });
        }
        _ => {}
    }
}

// ── kde lístok je ──

fn kde_je(h: HWND) -> Option<Plocha> {
    let mut r = RECT::default();
    // SAFETY: `r` je platné miesto.
    unsafe { GetWindowRect(h, &mut r) }.ok()?;
    Some(r.into())
}

/// Človek lístok posunul alebo zväčšil: toto miesto platí, kým ho nezmení znova.
fn zapamataj(cislo: u8) {
    let h = stav().otvorene.get(&cislo).map(|o| o.hwnd);
    let Some(miesto) = h
        .and_then(|h| kde_je(hwnd(h)))
        .and_then(|p| miesto_okna(p, &monitory()))
    else {
        return;
    };
    if let Some(o) = stav().otvorene.get_mut(&cislo) {
        o.miesto = Some(miesto.clone());
    }
    povedz_hlavnemu(Udalost::Posunuty { cislo, miesto });
}

/// Pribudol alebo zmizol monitor, zmenilo sa rozlíšenie alebo mierka. Uložené miesto sa nemení, preto sa po pripojení
/// monitora lístok vráti.
fn uloz_na_miesto(cislo: u8) {
    let kde = stav()
        .otvorene
        .get(&cislo)
        .and_then(|o| Some((o.hwnd, o.miesto.clone()?)));
    if let Some((h, miesto)) = kde {
        if let Some(kam) = umiestni(cislo, Some(&miesto), &monitory()) {
            presun(hwnd(h), kam);
        }
    }
}

/// Správy okna, ktoré Tauri nehlási.
unsafe extern "system" fn odchyt(
    h: HWND,
    sprava: u32,
    w: WPARAM,
    l: LPARAM,
    id: usize,
    cislo: usize,
) -> LRESULT {
    let cislo = cislo as u8;
    match sprava {
        WM_EXITSIZEMOVE => {
            std::thread::spawn(move || zapamataj(cislo));
        }
        WM_DISPLAYCHANGE => {
            std::thread::spawn(move || {
                std::thread::sleep(PO_ZMENE_MONITOROV);
                uloz_na_miesto(cislo);
            });
        }
        WM_NCDESTROY => {
            // SAFETY: to isté okno a tá istá funkcia ako pri zapnutí.
            let _ = unsafe { RemoveWindowSubclass(h, Some(odchyt), id) };
        }
        _ => {}
    }
    // SAFETY: správa pokračuje tak, ako prišla.
    unsafe { DefSubclassProc(h, sprava, w, l) }
}

// ── zobrazenie plochy ──

/// Windows + D neschová lístky samé: ukáže plochu nad všetkými oknami. Lístky na nej majú ostať, preto idú vtedy navrch a
/// s prvým iným oknom sa vrátia pod neho. Používajú sa len opísané volania systému.
fn sleduj_plochu() {
    static HAK: OnceLock<()> = OnceLock::new();
    HAK.get_or_init(|| {
        // SAFETY: funkcia žije stále; volá sa na tomto vlákne, ktoré spracúva správy.
        unsafe {
            SetWinEventHook(
                EVENT_SYSTEM_FOREGROUND,
                EVENT_SYSTEM_FOREGROUND,
                None,
                Some(popredie),
                0,
                0,
                WINEVENT_OUTOFCONTEXT,
            )
        };
    });
}

fn je_plocha(h: HWND) -> bool {
    let mut meno = [0u16; 32];
    // SAFETY: systém zapíše najviac toľko znakov, koľko sa zmestí.
    let n = unsafe { GetClassNameW(h, &mut meno) };
    let meno = String::from_utf16_lossy(&meno[..n.max(0) as usize]);
    meno == "Progman" || meno == "WorkerW"
}

unsafe extern "system" fn popredie(
    _: HWINEVENTHOOK,
    _: u32,
    h: HWND,
    _: i32,
    _: i32,
    _: u32,
    _: u32,
) {
    let moje = okna();
    if moje.is_empty() {
        return;
    }
    let plocha = je_plocha(h);
    if !plocha && !stav().zdvihnute {
        return;
    }
    // Poradie okien sa mení až chvíľu po tom, čo okno dostane klávesnicu.
    let popredne = h.0 as isize;
    std::thread::spawn(move || {
        for cakaj in [0, 60, 150, 300, 600] {
            std::thread::sleep(Duration::from_millis(cakaj));
            let hotovo = if plocha {
                zdvihni()
            } else {
                spusti_pod(hwnd(popredne))
            };
            if hotovo {
                break;
            }
        }
    });
}

/// Je plocha nad všetkými obyčajnými oknami, teda zobrazená? Okná idú za sebou zhora nadol, tie navrchu a `okrem` sa preskočia.
fn plocha_je_zobrazena(okrem: &[HWND]) -> bool {
    // SAFETY: bez ukazovateľov; okno, ktoré medzitým zaniklo, prechod len skončí.
    unsafe {
        let mut h = GetTopWindow(None);
        while let Ok(o) = h {
            let obycajne = IsWindowVisible(o).as_bool() && !IsIconic(o).as_bool() && !navrchu(o);
            if obycajne && !okrem.contains(&o) && !zahalene(o) {
                return je_plocha(o);
            }
            h = GetWindow(o, GW_HWNDNEXT);
        }
    }
    false
}

fn navrchu(h: HWND) -> bool {
    // SAFETY: bez ukazovateľov.
    unsafe { GetWindowLongPtrW(h, GWL_EXSTYLE) & WS_EX_TOPMOST.0 as isize != 0 }
}

/// Windows drží niektoré okná aplikácií z obchodu pripravené, ale nekreslí ich; človek ich nevidí.
fn zahalene(h: HWND) -> bool {
    let mut v = 0u32;
    // SAFETY: vlastnosť sú štyri bajty.
    let ano = unsafe { DwmGetWindowAttribute(h, DWMWA_CLOAKED, (&raw mut v).cast(), 4) };
    ano.is_ok() && v != 0
}

fn zdvihni() -> bool {
    let moje = okna();
    if !plocha_je_zobrazena(&moje) {
        return false;
    }
    stav().zdvihnute = true;
    navrch(&moje, HWND_TOPMOST);
    true
}

fn navrch(moje: &[HWND], kam: HWND) {
    for h in moje {
        // SAFETY: bez ukazovateľov.
        unsafe {
            if IsIconic(*h).as_bool() {
                let _ = ShowWindow(*h, SW_SHOWNOACTIVATE);
            }
            let co = SWP_NOACTIVATE | SWP_NOMOVE | SWP_NOSIZE;
            let _ = SetWindowPos(*h, Some(kam), 0, 0, 0, 0, co);
        }
    }
}

/// Plocha už zobrazená nie je; lístky idú späť medzi okná, pod to, do ktorého človek prešiel. `false`: ešte je.
fn spusti_pod(okno: HWND) -> bool {
    let moje = okna();
    if plocha_je_zobrazena(&moje) {
        return false;
    }
    if std::mem::take(&mut stav().zdvihnute) {
        navrch(&moje, HWND_NOTOPMOST);
        if !moje.contains(&okno) && !navrchu(okno) {
            navrch(&moje, okno);
        }
    }
    true
}

/// „Ukázať lístky“ v ponuke pri hodinách: pred ostatné okná, ale nie natrvalo.
pub fn dopredu() {
    let moje = okna();
    navrch(&moje, HWND_TOPMOST);
    navrch(&moje, HWND_NOTOPMOST);
}

#[cfg(test)]
mod skusky {
    use super::*;

    fn plocha(x: i32, y: i32, sirka: i32, vyska: i32) -> Plocha {
        Plocha { x, y, sirka, vyska }
    }
    /// Vľavo notebook s mierkou 100 % a panelom úloh dole, vpravo monitor s mierkou 200 %.
    fn dva() -> Vec<Monitor> {
        vec![
            Monitor {
                meno: "notebook".into(),
                cely: plocha(0, 0, 1920, 1080),
                volna: plocha(0, 0, 1920, 1032),
                mierka: 1.0,
                hlavny: true,
            },
            Monitor {
                meno: "velky".into(),
                cely: plocha(1920, -200, 3840, 2160),
                volna: plocha(1920, -200, 3840, 2160),
                mierka: 2.0,
                hlavny: false,
            },
        ]
    }

    #[test]
    fn listok_sa_vrati_presne_na_svoje_miesto() {
        for kde in [plocha(100, 120, 300, 320), plocha(4000, 300, 640, 700)] {
            let m = miesto_okna(kde, &dva()).unwrap();
            assert_eq!(umiestni(1, Some(&m), &dva()), Some(kde), "{m:?}");
        }
        let m = miesto_okna(plocha(4000, 300, 640, 700), &dva()).unwrap();
        assert_eq!((m.monitor.as_str(), m.sirka), ("velky", 320.0));
    }

    #[test]
    fn bez_svojho_monitora_je_cely_na_hlavnom() {
        let m = miesto_okna(plocha(5000, 1500, 640, 700), &dva()).unwrap();
        let kde = umiestni(1, Some(&m), &dva()[..1]).unwrap();
        // Rovnako veľký na pohľad, teda v menej bodoch, a nie pod panelom úloh.
        assert_eq!((kde.sirka, kde.vyska), (320, 350));
        assert!(kde.x >= 0 && kde.x + kde.sirka <= 1920);
        assert!(kde.y >= 0 && kde.y + kde.vyska <= 1032);
    }

    #[test]
    fn nove_listky_sa_neprekryvaju_celkom_a_vidno_ich() {
        let miesta: Vec<_> = (1..=NAJVIAC)
            .map(|c| umiestni(c, None, &dva()).unwrap())
            .collect();
        for (i, a) in miesta.iter().enumerate() {
            assert!(a.x >= 0 && a.y >= 0 && a.y + a.vyska <= 1032);
            assert!(miesta[..i].iter().all(|b| b.x != a.x || b.y != a.y));
        }
    }

    #[test]
    fn prilis_velky_alebo_maly_sa_zmesti() {
        let m = |sirka, vyska| Miesto {
            monitor: "notebook".into(),
            x: -500.0,
            y: 9000.0,
            sirka,
            vyska,
        };
        let v = umiestni(1, Some(&m(9000.0, 9000.0)), &dva());
        assert_eq!(v, Some(plocha(0, 0, 1920, 1032)));
        let v = umiestni(1, Some(&m(1.0, 1.0)), &dva());
        assert_eq!(v, Some(plocha(0, 852, 180, 180)));
        assert!(!m(f64::NAN, 1.0).platne() && m(1.0, 1.0).platne());
        assert_eq!(umiestni(1, None, &[]), None);
    }

    #[test]
    fn cislo_okna_a_nazov_maju_hranice() {
        let p = |cislo, dlzka| Novy {
            cislo,
            nadpis: "x".repeat(dlzka),
            miesto: None,
        };
        assert!(!p(0, 1).platny() && !p(NAJVIAC + 1, 1).platny() && !p(1, 201).platny());
        assert!(p(1, 1).platny() && p(NAJVIAC, 200).platny());
        assert_eq!(cislo("listok-7"), Some(7));
        assert_eq!(cislo("main"), None);
    }

    #[test]
    fn tento_pocitac_ma_monitor() {
        let v = monitory();
        assert!(v.iter().any(|m| m.hlavny && !m.meno.is_empty()), "{v:?}");
        assert!(v.iter().all(|m| m.mierka >= 1.0 && m.volna.sirka > 0));
    }
}
