// SPDX-License-Identifier: MPL-2.0
//! Obal pre Windows (0015): okno, ikona pri hodinách, upozornenia a príkazy pre `app/src/platforma/windows.ts`.
//! Aplikácia beží aj so zavretým oknom, kým ju človek neukončí.

mod aktualizacia;
mod budiky;
mod listky;
mod oznamenia;
mod podpis2;
mod stahovanie;
mod subory;
mod system;
mod uschova;

use std::sync::atomic::{AtomicBool, Ordering::Relaxed};
use std::sync::{Condvar, Mutex};
use std::time::{Duration, SystemTime, UNIX_EPOCH};

use base64::prelude::{Engine, BASE64_STANDARD};
use serde::{Deserialize, Serialize};
use tauri::ipc::Channel;
use tauri::menu::{Menu, MenuItem};
use tauri::plugin::{Builder, TauriPlugin};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::webview::{Color, NewWindowResponse, PageLoadEvent};
use tauri::{
    AppHandle, Manager, RunEvent, State, Theme, WebviewWindow, WebviewWindowBuilder, WindowEvent,
    Wry,
};
use windows::core::HSTRING;
use windows::Win32::UI::Shell::SetCurrentProcessExplicitAppUserModelID;

use aktualizacia::Aktualizacia;
use budiky::{Plan, Rozvrh, Udalost};
use listky::Novy;
use oznamenia::{Odozva, Oznamenia, Oznamenie};
use subory::{Prijate, Subory};
use system::{Pocuvac, Skratka};
use uschova::Uschova;

/// `identifier` a `productName` z tauri.conf.json; zhodu stráži scripts/test/nemenne.test.mjs.
const ID: &str = "app.poznamkovnik";
const MENO: &str = "Poznámkovník";
const OKNO: &str = "main";
const POVOD: &str = "https://tauri.localhost";
/// S týmto slovom aplikáciu spúšťa Windows po prihlásení: okno sa neukáže.
const NA_POZADI: &str = "--na-pozadi";

/// Koľko má aplikácia na uloženie, keď ju človek ukončí.
const NA_ULOZENIE: Duration = Duration::from_secs(8);
/// Najdlhšie čakanie hodinára. Počítač medzitým mohol spať alebo sa mohli zmeniť hodiny.
const OTOCKA: i64 = 30_000;
/// Kým aplikácia ukáže vlastný pruh. Keby sa jadro o zazvonení dozvedelo hneď, v otvorenom okne by ho už neukázalo.
const OHLAS_PO: i64 = 4_000;

/// Kód chyby pre webovú časť; nikdy neobsahuje údaje človeka.
#[derive(Debug, Serialize)]
struct Chyba {
    code: &'static str,
}
type Vysledok<T> = Result<T, Chyba>;
fn chyba(code: &'static str) -> Chyba {
    Chyba { code }
}

struct Hodinar {
    rozvrh: Rozvrh,
    /// Kedy povedať aplikácii, že niečo zaznelo.
    ohlas: Option<i64>,
}

struct Obal {
    /// Kam ide, čo sa stalo v obale. Prázdne, kým v okne nie je otvorený účet; vtedy zavretie okna aplikáciu ukončí.
    kanal: Mutex<Option<Channel<&'static str>>>,
    /// Zápis si človek vyžiadal skôr, než sa aplikácia načítala.
    caka_zapis: AtomicBool,
    konci: AtomicBool,
    /// Vie stránka, že na ňu vidno?
    vidno: AtomicBool,
    /// Ponuka pri hodinách; „Ukázať lístky“ je v nej, len kým nejaké sú.
    menu: Menu<Wry>,
    ponuka: [MenuItem<Wry>; 4],
    listkov: AtomicBool,
    hodinar: Mutex<Hodinar>,
    zmena: Condvar,
    oznamenia: Oznamenia,
    uschova: Uschova,
    subory: Subory,
    pocuvac: Pocuvac,
    aktualizacia: Aktualizacia,
}

fn teraz() -> i64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_or(0, |d| d.as_millis() as i64)
}

pub fn run() {
    let Some(signaly) = system::jedine_spustenie() else {
        return;
    };
    // Bez konzoly by pád pri štarte nebolo vidieť.
    std::panic::set_hook(Box::new(|pad| {
        if std::thread::current().name() == Some("main") {
            system::povedz_ze_sa_nespustila(&pad.to_string());
        }
    }));
    // Bez toho by okno a odkaz v ponuke Štart mali na paneli úloh každý vlastnú ikonu.
    // SAFETY: text žije počas volania.
    let _ = unsafe { SetCurrentProcessExplicitAppUserModelID(&HSTRING::from(ID)) };
    tauri::Builder::default()
        .plugin(doplnok())
        .plugin(listky::doplnok())
        .register_uri_scheme_protocol(listky::ADRESA, |ctx, ziadost| {
            listky::subor(ctx.app_handle(), ctx.webview_label(), &ziadost)
        })
        .setup(move |app| {
            let app = app.handle();
            let ponuka = [
                MenuItem::with_id(app, "otvorit", "Otvoriť", true, None::<&str>)?,
                MenuItem::with_id(app, "zapisat", "Zapísať", true, None::<&str>)?,
                MenuItem::with_id(app, "listky", "Ukázať lístky", true, None::<&str>)?,
                MenuItem::with_id(app, "ukoncit", "Ukončiť", true, None::<&str>)?,
            ];
            let [otvorit, zapisat, _, ukoncit] = &ponuka;
            let menu = Menu::with_items(app, &[otvorit, zapisat, ukoncit])?;
            let udaje = app.path().app_local_data_dir()?;
            app.manage(Obal {
                kanal: Mutex::default(),
                caka_zapis: AtomicBool::new(false),
                konci: AtomicBool::new(false),
                vidno: AtomicBool::new(true),
                menu: menu.clone(),
                ponuka,
                listkov: AtomicBool::new(false),
                hodinar: Mutex::new(Hodinar {
                    rozvrh: Rozvrh::default(),
                    ohlas: None,
                }),
                zmena: Condvar::new(),
                oznamenia: Oznamenia::default(),
                uschova: Uschova::nova(udaje.join("uschova")),
                subory: Subory::nove(udaje.join("subory")),
                pocuvac: Pocuvac::spusti(app, signaly)?,
                aktualizacia: Aktualizacia::nova(udaje.join("aktualizacia")),
            });
            // Po páde mohli ostať oznámenia, na ktoré už nemá kto odpovedať.
            app.state::<Obal>().oznamenia.zhasni_vsetky();
            vytvor_okno(app)?;
            vytvor_ikonu(app, &menu)?;
            let app = app.clone();
            std::thread::spawn(move || strazca(&app));
            Ok(())
        })
        .on_window_event(|okno, udalost| {
            let app = okno.app_handle();
            if let Some(cislo) = listky::cislo(okno.label()) {
                return listky::udalost(app, cislo, udalost);
            }
            match udalost {
                WindowEvent::CloseRequested { api, .. } if ohlas(app, "zavrete") => {
                    api.prevent_close();
                    skry_okno(app);
                }
                // Do minimalizovaného okna nikto nevidí; stránka sa to inak nedozvie.
                WindowEvent::Resized(_) => {
                    let ano =
                        okno.is_visible().unwrap_or(true) && !okno.is_minimized().unwrap_or(false);
                    vidno(app, ano);
                }
                _ => {}
            }
        })
        .build(tauri::generate_context!())
        .expect("aplikácia sa nespustila")
        .run(|app, udalost| {
            if matches!(udalost, RunEvent::Exit) {
                app.state::<Obal>().oznamenia.zhasni_vsetky();
            }
        });
}

// ── okno ──

fn vytvor_okno(app: &AppHandle) -> tauri::Result<()> {
    let nastavenie = app.config().app.windows.iter().find(|o| o.label == OKNO);
    let nastavenie = nastavenie.ok_or(tauri::Error::WindowNotFound)?;
    let na_pozadi = std::env::args().any(|a| a == NA_POZADI);
    let okno = WebviewWindowBuilder::from_config(app, nastavenie)?
        // Aj skryté okno by si klávesnicu vzalo programu, v ktorom človek po prihlásení už píše.
        .focused(!na_pozadi)
        .on_navigation(|adresa| {
            let nase = adresa.as_str().trim_start_matches("blob:");
            let nase = nase == POVOD || nase.starts_with(&format!("{POVOD}/"));
            if !nase {
                let _ = system::otvor_odkaz(adresa);
            }
            nase
        })
        .on_new_window(|adresa, _| {
            let _ = system::otvor_odkaz(&adresa);
            NewWindowResponse::Deny
        })
        .on_page_load(|okno, stranka| {
            // Stará stránka už nepočúva; nová sa prihlási sama a lístky otvorí znova.
            if stranka.event() == PageLoadEvent::Started {
                odpoj_kanal(okno.app_handle());
                listky::zavri_vsetky(okno.app_handle());
            }
        })
        .build()?;
    // Farba prázdneho okna, kým sa stránka nenačíta: pozadie predvoleného vzhľadu vo dne a v noci (tokeny.css, --stol).
    let noc = matches!(okno.theme(), Ok(Theme::Dark));
    let farba = if noc {
        Color(31, 38, 33, 255)
    } else {
        Color(241, 244, 241, 255)
    };
    let _ = okno.set_background_color(Some(farba));
    if na_pozadi {
        vidno(app, false);
    } else {
        ukaz_okno(app);
    }
    Ok(())
}

fn okno(app: &AppHandle) -> Option<WebviewWindow> {
    app.get_webview_window(OKNO)
}

/// Povie stránke, či na ňu niekto vidí (`document.visibilityState`). Skrytá nič nekreslí a šetrí batériu.
fn vidno(app: &AppHandle, ano: bool) {
    if app.state::<Obal>().vidno.swap(ano, Relaxed) == ano {
        return;
    }
    if let Some(o) = okno(app) {
        let pohlad: &tauri::Webview = o.as_ref();
        let _ = if ano { pohlad.show() } else { pohlad.hide() };
    }
}

fn ukaz_okno(app: &AppHandle) {
    if let Some(o) = okno(app) {
        let _ = o.unminimize();
        let _ = o.show();
        vidno(app, true);
        let _ = o.set_focus();
        let pohlad: &tauri::Webview = o.as_ref();
        let _ = pohlad.set_focus();
    }
}

fn skry_okno(app: &AppHandle) {
    if let Some(o) = okno(app) {
        vidno(app, false);
        let _ = o.hide();
    }
}

fn zapis(app: &AppHandle) {
    ukaz_okno(app);
    if !ohlas(app, "zapis") {
        app.state::<Obal>().caka_zapis.store(true, Relaxed);
    }
}

/// Aplikácia najprv uloží a odošle, čo má, a potom sa ukončí sama; keby sa neozvala, skončí aj tak.
fn skonci(app: &AppHandle) {
    if app.state::<Obal>().konci.swap(true, Relaxed) {
        return;
    }
    if !ohlas(app, "koniec") {
        return app.exit(0);
    }
    skry_okno(app);
    let app = app.clone();
    std::thread::spawn(move || {
        std::thread::sleep(NA_ULOZENIE);
        app.exit(0);
    });
}

/// Pošle stránke, čo sa stalo. `false`: nikto nepočúva.
fn ohlas(app: &AppHandle, co: &'static str) -> bool {
    let kanal = app
        .state::<Obal>()
        .kanal
        .lock()
        .ok()
        .and_then(|k| k.clone());
    kanal.is_some_and(|k| k.send(co).is_ok())
}

fn odpoj_kanal(app: &AppHandle) {
    if let Ok(mut k) = app.state::<Obal>().kanal.lock() {
        *k = None;
    }
}

// ── ikona pri hodinách ──

fn vytvor_ikonu(app: &AppHandle, menu: &Menu<Wry>) -> tauri::Result<()> {
    let mut ikona = TrayIconBuilder::with_id("hodiny")
        .tooltip(MENO)
        .menu(menu)
        .show_menu_on_left_click(false)
        .on_menu_event(|app, e| match e.id().as_ref() {
            "otvorit" => ukaz_okno(app),
            "zapisat" => zapis(app),
            "listky" => listky::dopredu(),
            "ukoncit" => skonci(app),
            _ => {}
        })
        .on_tray_icon_event(|ikona, e| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = e
            {
                ukaz_okno(ikona.app_handle());
            }
        });
    if let Some(obrazok) = app.default_window_icon() {
        ikona = ikona.icon(obrazok.clone());
    }
    ikona.build(app)?;
    Ok(())
}

/// „Ukázať lístky“ je v ponuke, len kým je na ploche aspoň jeden.
fn listky_v_ponuke(app: &AppHandle, ano: bool) {
    let obal = app.state::<Obal>();
    if obal.listkov.swap(ano, Relaxed) == ano {
        return;
    }
    let _ = if ano {
        obal.menu.insert(&obal.ponuka[2], 2)
    } else {
        obal.menu.remove(&obal.ponuka[2])
    };
}

// ── upozornenia ──

/// Vlákno, ktoré zvoní. Hodiny vo webovej časti sú v skrytom okne nepresné, preto to nerobí ona.
fn strazca(app: &AppHandle) {
    let obal = app.state::<Obal>();
    let Ok(mut h) = obal.hodinar.lock() else {
        return;
    };
    loop {
        zazvon(app, &obal, &mut h);
        let t = teraz();
        if h.ohlas.is_some_and(|k| k <= t) || h.rozvrh.su_zmeskane(t) {
            h.ohlas = None;
            ohlas(app, "upozornenie");
        }
        let dalsi = [h.rozvrh.dalsi(t), h.ohlas].into_iter().flatten().min();
        let cakaj = dalsi.map_or(OTOCKA, |k| (k - t).clamp(1, OTOCKA));
        match obal
            .zmena
            .wait_timeout(h, Duration::from_millis(cakaj as u64))
        {
            Ok((dalej, _)) => h = dalej,
            Err(_) => return,
        }
    }
}

/// Ukáže, čo je na rade. Čo človek nemohol vidieť, lebo oznámenia zakázal, nezaznelo; povie to pruh v aplikácii.
fn zazvon(app: &AppHandle, obal: &Obal, h: &mut Hodinar) {
    let t = teraz();
    if !h.rozvrh.je_na_rade(t) || !Oznamenia::povolene() {
        return;
    }
    let ukaz = h.rozvrh.zazvon(t);
    h.ohlas = Some(t + OHLAS_PO);
    // Viac vecí v tej istej chvíli zazvoní raz, pamätný deň vôbec.
    let zvoni = ukaz.iter().position(|b| !b.ticho);
    for (i, b) in ukaz.iter().enumerate() {
        let odlozit = h.rozvrh.slovo_odlozit(b, t);
        let (app, kluc) = (app.clone(), b.kluc.clone());
        let _ = obal.oznamenia.ukaz(
            Oznamenie {
                kluc: &b.kluc,
                nadpis: &b.nadpis,
                text: &b.text,
                odlozit: odlozit.as_deref(),
                ticho: zvoni != Some(i),
            },
            move |o| odpovedal(&app, &kluc, o),
        );
    }
}

/// Človek na oznámenie ťukol, odložil ho alebo zavrel. Volá to Windows z vlastného vlákna.
fn odpovedal(app: &AppHandle, kluc: &str, odozva: Odozva) {
    let obal = app.state::<Obal>();
    if let Ok(mut h) = obal.hodinar.lock() {
        match odozva {
            Odozva::Otvor => h.rozvrh.otvor(kluc, teraz()),
            Odozva::Odloz => h.rozvrh.odloz(kluc, teraz()),
            Odozva::Zavri => h.rozvrh.zavri(kluc, teraz()),
        }
    }
    if odozva == Odozva::Otvor {
        ukaz_okno(app);
    }
    obal.oznamenia.zhasni(kluc);
    ohlas(app, "upozornenie");
}

// ── príkazy ──

/// Spolu s nimi treba zmeniť zoznam v build.rs; čo v ňom nie je, stránka zavolať nemôže.
fn doplnok() -> TauriPlugin<Wry> {
    Builder::new("obal")
        .invoke_handler(tauri::generate_handler![
            uschova_uloz,
            uschova_nacitaj,
            uschova_zmaz,
            informacie,
            vzhlad,
            budiky_stav,
            budiky_povolenie,
            budiky_nastavenia,
            budiky_naplanuj,
            budiky_zaznelo,
            budiky_zmaz,
            pocuvaj,
            odpoj,
            povedz,
            zvuk,
            skratka,
            spustanie,
            ukonci,
            ukaz,
            listky_pocuvaj,
            listok_otvor,
            listok_posli,
            listok_ukaz,
            listok_vzhlad,
            listok_zavri,
            subory_vyber,
            subor_otvor,
            subory_ponechaj,
            odkaz_otvor,
            televizor,
            aktualizacia_zisti,
            aktualizacia_stiahni,
            aktualizacia_zrus,
            aktualizacia_nainstaluj,
            aktualizacia_vysledok,
        ])
        .build()
}

#[tauri::command(async)]
fn uschova_uloz(obal: State<Obal>, nazov: String, bajty: String) -> Vysledok<()> {
    let bajty = BASE64_STANDARD
        .decode(bajty)
        .map_err(|_| chyba("neplatne"))?;
    obal.uschova.uloz(&nazov, &bajty)
}

#[derive(Serialize)]
struct Nacitane {
    #[serde(skip_serializing_if = "Option::is_none")]
    bajty: Option<String>,
}

#[tauri::command(async)]
fn uschova_nacitaj(obal: State<Obal>, nazov: String) -> Vysledok<Nacitane> {
    let bajty = obal.uschova.nacitaj(&nazov)?;
    Ok(Nacitane {
        bajty: bajty.map(|b| BASE64_STANDARD.encode(b)),
    })
}

#[tauri::command(async)]
fn uschova_zmaz(obal: State<Obal>, nazov: String) -> Vysledok<()> {
    obal.uschova.zmaz(&nazov)
}

#[derive(Serialize)]
struct Informacie {
    zariadenie: String,
    verzia: String,
    /// Vie sa táto zostava aktualizovať sama?
    aktualizuje_sa: bool,
}

#[tauri::command(async)]
fn informacie(app: AppHandle) -> Informacie {
    Informacie {
        zariadenie: std::env::var("COMPUTERNAME").unwrap_or_default(),
        verzia: app.package_info().version.to_string(),
        aktualizuje_sa: aktualizacia::vie(),
    }
}

/// `farba` je `#rrggbb`.
#[tauri::command(async)]
fn vzhlad(okno: WebviewWindow, tmavy: bool, farba: String) -> Vysledok<()> {
    let hwnd = okno.hwnd().map_err(|_| chyba("nejde"))?;
    system::ofarbi(hwnd, tmavy, rgb(&farba)?);
    Ok(())
}

fn rgb(farba: &str) -> Vysledok<[u8; 3]> {
    let cislo = farba
        .strip_prefix('#')
        .filter(|f| f.len() == 6)
        .and_then(|f| u32::from_str_radix(f, 16).ok())
        .ok_or(chyba("neplatne"))?;
    let [_, r, g, b] = cislo.to_be_bytes();
    Ok([r, g, b])
}

#[derive(Serialize)]
struct StavBudikov {
    povolenie: &'static str,
    presne: bool,
    obmedzene: bool,
    vyrobca: &'static str,
}

/// Tvar je `StavTelefonu` v jadre. Windows sa na povolenie nepýta, oznámenia sú dovolené, kým ich človek nevypne.
#[tauri::command(async)]
fn budiky_stav() -> StavBudikov {
    StavBudikov {
        povolenie: if Oznamenia::povolene() {
            "povolene"
        } else {
            "odmietnute"
        },
        presne: true,
        obmedzene: false,
        vyrobca: "",
    }
}

#[tauri::command(async)]
fn budiky_povolenie() {}

#[tauri::command(async)]
fn budiky_nastavenia() -> Vysledok<()> {
    system::otvor_nastavenia_oznameni()
        .then_some(())
        .ok_or(chyba("nejde"))
}

#[tauri::command(async)]
fn budiky_naplanuj(
    app: AppHandle,
    obal: State<Obal>,
    plan: String,
    potvrdene: i64,
    zhasni: Vec<String>,
) -> Vysledok<()> {
    let plan: Plan = serde_json::from_str(&plan).map_err(|_| chyba("neplatne"))?;
    let mut h = obal.hodinar.lock().map_err(|_| chyba("nejde"))?;
    // Čo je práve na rade, zaznie podľa starého plánu; nový ho už mať nemusí, lebo ho ukázal pruh v aplikácii.
    zazvon(&app, &obal, &mut h);
    h.rozvrh.nahrad(plan, potvrdene, &zhasni);
    drop(h);
    obal.zmena.notify_all();
    for kluc in &zhasni {
        obal.oznamenia.zhasni(kluc);
    }
    Ok(())
}

#[derive(Serialize)]
struct Zaznelo {
    udalosti: Vec<Udalost>,
    ukazane: Vec<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    otvorit: Option<String>,
}

#[tauri::command(async)]
fn budiky_zaznelo(obal: State<Obal>) -> Vysledok<Zaznelo> {
    let mut h = obal.hodinar.lock().map_err(|_| chyba("nejde"))?;
    Ok(Zaznelo {
        udalosti: h.rozvrh.udalosti(),
        ukazane: h.rozvrh.ukazane(),
        otvorit: h.rozvrh.vezmi_otvorit(),
    })
}

#[tauri::command(async)]
fn budiky_zmaz(obal: State<Obal>) -> Vysledok<()> {
    let mut h = obal.hodinar.lock().map_err(|_| chyba("nejde"))?;
    h.rozvrh.zmaz();
    h.ohlas = None;
    drop(h);
    obal.oznamenia.zhasni_vsetky();
    Ok(())
}

/// Slová ponuky pri hodinách v jazyku aplikácie.
#[derive(Deserialize)]
struct Slova {
    otvorit: String,
    zapisat: String,
    listky: String,
    ukoncit: String,
}

/// Účet je otvorený a stránka chce vedieť, čo sa v obale deje. Opakované volanie vymení slová aj kanál.
#[tauri::command(async)]
fn pocuvaj(obal: State<Obal>, kanal: Channel<&'static str>, slova: Slova) -> Vysledok<()> {
    for (polozka, slovo) in
        obal.ponuka
            .iter()
            .zip([slova.otvorit, slova.zapisat, slova.listky, slova.ukoncit])
    {
        // V ponuke Windows znak & podčiarkuje ďalšie písmeno.
        let _ = polozka.set_text(slovo.replace('&', "&&"));
    }
    if obal.caka_zapis.swap(false, Relaxed) {
        let _ = kanal.send("zapis");
    }
    *obal.kanal.lock().map_err(|_| chyba("nejde"))? = Some(kanal);
    Ok(())
}

/// V okne už nie je otvorený účet.
#[tauri::command(async)]
fn odpoj(app: AppHandle) {
    odpoj_kanal(&app);
    listky::zavri_vsetky(&app);
}

/// Oznámenia odteraz so zvukom, alebo zase bez neho. Pamätá si to stránka a povie to po každom otvorení účtu.
#[tauri::command(async)]
fn zvuk(ano: bool) {
    oznamenia::ZVUK.store(ano, std::sync::atomic::Ordering::Relaxed);
}

/// Jedna veta od aplikácie, keď na ňu človek nevidí. Ťuknutie otvorí okno.
#[tauri::command(async)]
fn povedz(
    app: AppHandle,
    obal: State<Obal>,
    nadpis: String,
    text: String,
    zvuk: bool,
) -> Vysledok<()> {
    if !Oznamenia::povolene() {
        return Err(chyba("odmietnute"));
    }
    let oznamenie = Oznamenie {
        kluc: "veta",
        nadpis: &nadpis,
        text: &text,
        odlozit: None,
        ticho: !zvuk,
    };
    let odpoved = move |o| {
        if o == Odozva::Otvor {
            ukaz_okno(&app);
        }
    };
    obal.oznamenia
        .ukaz(oznamenie, odpoved)
        .map_err(|_| chyba("nejde"))
}

/// Skratka, ktorou sa odkiaľkoľvek otvorí rýchly zápis; bez nej sa vypne.
#[tauri::command(async)]
fn skratka(obal: State<Obal>, skratka: Option<Skratka>) -> Vysledok<()> {
    match obal.pocuvac.nastav(skratka) {
        Some(true) => Ok(()),
        Some(false) => Err(chyba("obsadena")),
        None => Err(chyba("neplatne")),
    }
}

/// Bez hodnoty len povie, či sa aplikácia spúšťa s Windows.
#[tauri::command(async)]
fn spustanie(zapnut: Option<bool>) -> Vysledok<bool> {
    match zapnut {
        Some(z) if !system::nastav_spustanie(z) => Err(chyba("nejde")),
        _ => Ok(system::spusta_sa()),
    }
}

/// Stránka po žiadosti o koniec všetko uložila.
#[tauri::command(async)]
fn ukonci(app: AppHandle, obal: State<Obal>) {
    if obal.konci.load(Relaxed) {
        app.exit(0);
    }
}

#[tauri::command(async)]
fn ukaz(app: AppHandle) {
    ukaz_okno(&app);
}

// ── lístky na ploche ──

/// Kam idú správy z lístkov. Kým stránka nepočúva, lístky nie sú.
#[tauri::command(async)]
fn listky_pocuvaj(kanal: Channel<listky::Udalost>) {
    listky::pocuvaj(kanal);
}

/// Otvorí okno lístka, ešte skryté. Mimo hlavného vlákna, inak by sa WebView2 zasekol.
#[tauri::command]
async fn listok_otvor(app: AppHandle, novy: Novy, tmavy: bool, farba: String) -> Vysledok<()> {
    let farba = rgb(&farba)?;
    tauri::async_runtime::spawn_blocking(move || listky::otvor(&app, novy, tmavy, farba))
        .await
        .map_err(|_| chyba("nejde"))?
}

#[tauri::command(async)]
fn listok_posli(cislo: u8, text: String) -> Vysledok<()> {
    listky::posli(cislo, text)
}

#[tauri::command(async)]
fn listok_ukaz(app: AppHandle, cislo: u8, dopredu: bool) -> Vysledok<()> {
    listky::ukaz(&app, cislo, dopredu)?;
    listky_v_ponuke(&app, true);
    Ok(())
}

#[tauri::command(async)]
fn listok_vzhlad(app: AppHandle, cislo: u8, tmavy: bool, farba: String) -> Vysledok<()> {
    listky::vzhlad(&app, cislo, tmavy, rgb(&farba)?)
}

#[tauri::command(async)]
fn listok_zavri(app: AppHandle, cislo: u8) -> Vysledok<()> {
    let v = listky::zavri(&app, cislo);
    listky_v_ponuke(&app, listky::su());
    v
}

// ── súbory a odkazy na lístkoch ──

/// Mimo hlavného vlákna: okno na výber môže byť otvorené aj minúty.
#[tauri::command]
async fn subory_vyber(app: AppHandle, cislo: u8) -> Vysledok<Prijate> {
    tauri::async_runtime::spawn_blocking(move || {
        let vybrane = subory::vyber(listky::hwnd_listka(cislo).ok_or(chyba("nejde"))?)?;
        app.state::<Obal>().subory.prijmi(&vybrane)
    })
    .await
    .map_err(|_| chyba("nejde"))?
}

#[tauri::command(async)]
fn subor_otvor(obal: State<Obal>, id: String) -> Vysledok<()> {
    obal.subory.otvor(&id)
}

#[tauri::command(async)]
fn subory_ponechaj(obal: State<Obal>, ids: Vec<String>) -> Vysledok<()> {
    obal.subory.ponechaj(&ids)
}

/// Zoznam bezdrôtových obrazoviek vo Windows (to isté ako Windows + K); obraz posiela systém (0033).
#[tauri::command(async)]
fn televizor() -> Vysledok<()> {
    system::otvor_vyber_televizora()
        .then_some(())
        .ok_or(chyba("nejde"))
}

#[tauri::command(async)]
fn odkaz_otvor(adresa: String) -> Vysledok<()> {
    let adresa = adresa.parse().map_err(|_| chyba("neplatne"))?;
    system::otvor_odkaz(&adresa)
        .then_some(())
        .ok_or(chyba("nejde"))
}

// ── nová verzia ──

/// Sieť a disk vedia trvať aj minúty; medzitým nesmie stáť nič iné.
async fn popri<T: Send + 'static>(
    app: AppHandle,
    praca: impl FnOnce(&AppHandle, &Aktualizacia) -> Vysledok<T> + Send + 'static,
) -> Vysledok<T> {
    tauri::async_runtime::spawn_blocking(move || praca(&app, &app.state::<Obal>().aktualizacia))
        .await
        .map_err(|_| chyba("nejde"))?
}

/// Tvar je `Zistene` v android-most.ts. Bez verzie nie je nič nové.
#[derive(Default, Serialize)]
struct Zistene {
    #[serde(skip_serializing_if = "Option::is_none")]
    verzia: Option<String>,
    sucet: String,
    velkost: u64,
    mame: u64,
    stiahnute: bool,
    merane: bool,
}

#[tauri::command]
async fn aktualizacia_zisti(app: AppHandle) -> Vysledok<Zistene> {
    popri(app, |app, a| {
        let Some(p) = a.zisti(&app.package_info().version.to_string())? else {
            return Ok(Zistene::default());
        };
        let (mame, stiahnute) = a.mame(&p);
        Ok(Zistene {
            verzia: Some(p.verzia),
            sucet: p.sha256,
            velkost: p.velkost,
            mame,
            stiahnute,
            merane: aktualizacia::merane_pripojenie(),
        })
    })
    .await
}

#[derive(Serialize)]
struct Stiahnute {
    /// Windows sa na povolenie inštalovať nepýta.
    povolenie: bool,
}

#[tauri::command]
async fn aktualizacia_stiahni(app: AppHandle, postup: Channel<f64>) -> Vysledok<Stiahnute> {
    // Zapamätá sa už tu: keď človek zruší sťahovanie, ktoré ešte len čaká, nezačne sa.
    let pred = app.state::<Obal>().aktualizacia.zruseni();
    popri(app, move |_, a| {
        a.stiahni(pred, |p| {
            let _ = postup.send(p);
        })?;
        Ok(Stiahnute { povolenie: true })
    })
    .await
}

#[tauri::command(async)]
fn aktualizacia_zrus(obal: State<Obal>) {
    obal.aktualizacia.zrus();
}

#[tauri::command]
async fn aktualizacia_nainstaluj(app: AppHandle) -> Vysledok<()> {
    popri(app, |app, a| {
        a.nainstaluj(app.state::<Obal>().vidno.load(Relaxed))
    })
    .await
}

#[tauri::command]
async fn aktualizacia_vysledok(app: AppHandle) -> Vysledok<()> {
    popri(app, |_, a| a.vysledok()).await
}
