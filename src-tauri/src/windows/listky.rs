// SPDX-License-Identifier: MPL-2.0
//! Okná lístkov na ploche (0023). Obal ich otvára, ukladá na miesto a zatvára; obsah do nich kreslí stránka hlavného okna.
//! Okno lístka nemá v `capabilities` nič, takže žiadny príkaz zavolať nemôže.

use std::collections::HashMap;
use std::sync::{Mutex, MutexGuard, OnceLock};
use std::time::Duration;

use serde::{Deserialize, Serialize};
use tauri::webview::{Color, NewWindowFeatures, NewWindowResponse};
use tauri::{
    AppHandle, Manager, Url, WebviewUrl, WebviewWindow, WebviewWindowBuilder, WindowEvent, Wry,
};
use windows::core::{BOOL, HSTRING};
use windows::Win32::Foundation::{HWND, LPARAM, LRESULT, RECT, WPARAM};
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

use super::{chyba, listky_v_ponuke, ohlas, system, Vysledok};

/// Rovnaký strop má stránka (app/src/moduly/windows/listky.ts).
const NAJVIAC: u8 = 10;
const PREDPONA: &str = "listok-";
/// Okno lístka nič nenačítava ani nikam neodíde.
const PRAZDNA: &str = "about:blank";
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

pub struct Priprava {
    cislo: u8,
    nadpis: String,
    miesto: Option<Miesto>,
    tmavy: bool,
    farba: [u8; 3],
}

#[derive(Default)]
struct Stav {
    /// Jediné okno, ktoré sa smie otvoriť; pripravil ho príkaz tesne predtým.
    caka: Option<Priprava>,
    /// Otvorené okná (HWND) a miesto, na ktorom ich chce mať človek.
    otvorene: HashMap<u8, (isize, Option<Miesto>)>,
    posunute: HashMap<u8, Miesto>,
    zavrete: Vec<u8>,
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
    stav().otvorene.values().map(|(h, _)| hwnd(*h)).collect()
}

pub fn su() -> bool {
    !stav().otvorene.is_empty()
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

// ── príkazy ──

fn over(cislo: u8) -> Vysledok<()> {
    (1..=NAJVIAC)
        .contains(&cislo)
        .then_some(())
        .ok_or(chyba("neplatne"))
}

impl Priprava {
    pub fn nova(
        cislo: u8,
        nadpis: String,
        miesto: Option<Miesto>,
        tmavy: bool,
        farba: [u8; 3],
    ) -> Vysledok<Self> {
        over(cislo)?;
        if nadpis.len() > 200 || miesto.as_ref().is_some_and(|m| !m.platne()) {
            return Err(chyba("neplatne"));
        }
        Ok(Self {
            cislo,
            nadpis,
            miesto,
            tmavy,
            farba,
        })
    }
}

pub fn priprav(p: Priprava) -> Vysledok<()> {
    let mut s = stav();
    if s.otvorene.contains_key(&p.cislo) {
        return Err(chyba("nejde"));
    }
    s.caka = Some(p);
    Ok(())
}

/// Stránka hlavného okna otvára okno. `None`: nie je to pripravený lístok.
pub fn nove_okno(
    app: &AppHandle,
    adresa: &Url,
    vlastnosti: NewWindowFeatures,
) -> Option<NewWindowResponse<Wry>> {
    if adresa.as_str() != PRAZDNA {
        return None;
    }
    let p = stav().caka.take()?;
    let window = vytvor(app, &p, adresa, vlastnosti).ok()?;
    Some(NewWindowResponse::Create { window })
}

fn vytvor(
    app: &AppHandle,
    p: &Priprava,
    prazdna: &Url,
    vlastnosti: NewWindowFeatures,
) -> tauri::Result<WebviewWindow> {
    let _ = APP.set(app.clone());
    let meno = format!("{PREDPONA}{}", p.cislo);
    let okno = WebviewWindowBuilder::new(app, meno, WebviewUrl::External(prazdna.clone()))
        .window_features(vlastnosti)
        .title(&p.nadpis)
        .use_https_scheme(true)
        .visible(false)
        .focused(false)
        .decorations(false)
        .shadow(true)
        .resizable(true)
        .maximizable(false)
        .minimizable(false)
        .min_inner_size(NAJMENEJ, NAJMENEJ)
        .background_color(farba(p.farba))
        .disable_drag_drop_handler()
        .zoom_hotkeys_enabled(true)
        .general_autofill_enabled(false)
        .on_navigation(|a| a.as_str() == PRAZDNA)
        .on_new_window(|adresa, _| {
            system::otvor_odkaz(&adresa);
            NewWindowResponse::Deny
        })
        .build()?;
    let h = okno.hwnd()?;
    // SAFETY: okno práve vzniklo na tomto vlákne. Okno nástrojov nie je na paneli úloh ani v prepínaní Alt + Tab.
    unsafe {
        let styl = GetWindowLongPtrW(h, GWL_EXSTYLE);
        let bez = styl & !(WS_EX_APPWINDOW.0 as isize);
        SetWindowLongPtrW(h, GWL_EXSTYLE, bez | WS_EX_TOOLWINDOW.0 as isize);
        let _ = SetWindowSubclass(h, Some(odchyt), 1, usize::from(p.cislo));
    }
    system::ofarbi(h, p.tmavy, p.farba);
    let monitory = monitory();
    let mut miesto = p.miesto.clone();
    if let Some(kam) = umiestni(p.cislo, miesto.as_ref(), &monitory) {
        presun(h, kam);
        miesto = miesto.or_else(|| miesto_okna(kam, &monitory));
    }
    sleduj_plochu();
    stav().otvorene.insert(p.cislo, (h.0 as isize, miesto));
    Ok(okno)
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

pub fn tahaj(app: &AppHandle, cislo: u8) -> Vysledok<()> {
    okno(app, cislo)?
        .start_dragging()
        .map_err(|_| chyba("nejde"))
}

pub fn posun(app: &AppHandle, cislo: u8, o: Posun) -> Vysledok<()> {
    over(cislo)?;
    let h = okno(app, cislo)?.hwnd().map_err(|_| chyba("nejde"))?;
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
    presun(
        h,
        umiestni(cislo, Some(&m), &monitory).ok_or(chyba("nejde"))?,
    );
    zapamataj(cislo);
    Ok(())
}

pub fn zavri(app: &AppHandle, cislo: u8) -> Vysledok<()> {
    {
        let mut s = stav();
        s.otvorene.remove(&cislo);
        s.posunute.remove(&cislo);
        s.zavrete.retain(|c| *c != cislo);
    }
    okno(app, cislo)?.destroy().map_err(|_| chyba("nejde"))
}

/// Stránka, ktorá do nich kreslila, skončila; ostali by v nich mŕtve obrázky.
pub fn zavri_vsetky(app: &AppHandle) {
    let cisla: Vec<u8> = stav().otvorene.keys().copied().collect();
    for c in cisla {
        let _ = zavri(app, c);
    }
    *stav() = Stav::default();
    listky_v_ponuke(app, false);
}

#[derive(Serialize)]
pub struct Posunuty {
    cislo: u8,
    miesto: Miesto,
}

/// Čo s lístkami urobil človek od posledného opýtania.
#[derive(Serialize)]
pub struct Zmeny {
    miesta: Vec<Posunuty>,
    zavrete: Vec<u8>,
}

pub fn zmeny() -> Zmeny {
    let mut s = stav();
    let posunute = std::mem::take(&mut s.posunute).into_iter();
    Zmeny {
        miesta: posunute
            .map(|(cislo, miesto)| Posunuty { cislo, miesto })
            .collect(),
        zavrete: std::mem::take(&mut s.zavrete),
    }
}

/// Udalosť okna lístka. Alt + F4 lístok zloží z plochy; zavrie ho stránka, keď si to zapíše.
pub fn udalost(app: &AppHandle, cislo: u8, udalost: &WindowEvent) {
    if let WindowEvent::CloseRequested { api, .. } = udalost {
        stav().zavrete.push(cislo);
        if ohlas(app, "listky") {
            api.prevent_close();
        }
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
    let h = stav().otvorene.get(&cislo).map(|(h, _)| *h);
    let Some(m) = h
        .and_then(|h| kde_je(hwnd(h)))
        .and_then(|p| miesto_okna(p, &monitory()))
    else {
        return;
    };
    {
        let mut s = stav();
        if let Some(o) = s.otvorene.get_mut(&cislo) {
            o.1 = Some(m.clone());
        }
        s.posunute.insert(cislo, m);
    }
    if let Some(app) = APP.get() {
        ohlas(app, "listky");
    }
}

/// Pribudol alebo zmizol monitor, zmenilo sa rozlíšenie alebo mierka. Uložené miesto sa nemení, preto sa po pripojení
/// monitora lístok vráti.
fn uloz_na_miesto(cislo: u8) {
    let Some((h, miesto)) = stav().otvorene.get(&cislo).cloned() else {
        return;
    };
    if let Some(kam) = miesto.and_then(|m| umiestni(cislo, Some(&m), &monitory())) {
        presun(hwnd(h), kam);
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
    if je_plocha(h) {
        std::thread::spawn(|| {
            // Plocha ide navrch až chvíľu po tom, čo dostane klávesnicu.
            for cakaj in [0, 60, 150, 300, 600] {
                std::thread::sleep(Duration::from_millis(cakaj));
                if zdvihni() {
                    break;
                }
            }
        });
    } else if !moje.contains(&h) {
        spusti_pod(h);
    }
}

/// Zakrýva plocha lístky? Okná idú za sebou zhora nadol.
fn zakryte(moje: &[HWND]) -> bool {
    // SAFETY: bez ukazovateľov; okno, ktoré medzitým zaniklo, prechod len skončí.
    unsafe {
        let mut h = GetTopWindow(None);
        while let Ok(o) = h {
            if moje.contains(&o) {
                return IsIconic(o).as_bool();
            }
            if IsWindowVisible(o).as_bool() && je_plocha(o) {
                return true;
            }
            h = GetWindow(o, GW_HWNDNEXT);
        }
    }
    false
}

fn zdvihni() -> bool {
    let moje = okna();
    if !zakryte(&moje) {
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

/// Človek prešel do iného okna; lístky už nie sú navrchu.
fn spusti_pod(okno: HWND) {
    if !std::mem::take(&mut stav().zdvihnute) {
        return;
    }
    let moje = okna();
    navrch(&moje, HWND_NOTOPMOST);
    // SAFETY: bez ukazovateľov.
    let stale_navrchu =
        unsafe { GetWindowLongPtrW(okno, GWL_EXSTYLE) } & WS_EX_TOPMOST.0 as isize != 0;
    if !stale_navrchu {
        navrch(&moje, okno);
    }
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
    fn otvorit_sa_da_len_pripravene_cislo() {
        let p = |cislo| Priprava::nova(cislo, "x".into(), None, false, [0; 3]);
        assert!(p(0).is_err() && p(NAJVIAC + 1).is_err());
        assert!(p(1).is_ok() && p(NAJVIAC).is_ok());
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
