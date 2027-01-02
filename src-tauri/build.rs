// SPDX-License-Identifier: MPL-2.0

/// Príkazy doplnku „obal“ v Androide (gen/android/app/src/main/java/app/poznamkovnik/ObalPlugin.kt).
/// Čo tu nie je, webová časť zavolať nemôže.
const ANDROID: &[&str] = &[
    "register_listener",
    "remove_listener",
    "uschova_uloz",
    "uschova_nacitaj",
    "uschova_zmaz",
    "informacie",
    "vezmi_zdielane",
    "vezmi_schranku",
    "zdielaj",
    "uloz_subor",
    "vytlac",
    "skopiruj",
    "svietit",
    "televizor",
    "vzhlad",
    "hlas_citaj",
    "hlas_zastav",
    "hlas_nastavenia",
    "aktualizacia_zisti",
    "aktualizacia_stiahni",
    "aktualizacia_zrus",
    "aktualizacia_nainstaluj",
    "aktualizacia_vysledok",
    "aktualizacia_povolenie",
    "budiky_stav",
    "budiky_povolenie",
    "budiky_nastavenia",
    "budiky_naplanuj",
    "budiky_zaznelo",
    "budiky_zmaz",
    "budiky_ohlas",
    "plocha_stav",
    "plocha_pridaj",
    "plocha_ukaz",
    "plocha_prevezmi",
    "pozadie_hotovo",
];

/// To isté pre Windows (src/windows/mod.rs).
const WINDOWS: &[&str] = &[
    "uschova_uloz",
    "uschova_nacitaj",
    "uschova_zmaz",
    "informacie",
    "vzhlad",
    "budiky_stav",
    "budiky_povolenie",
    "budiky_nastavenia",
    "budiky_naplanuj",
    "budiky_zaznelo",
    "budiky_zmaz",
    "pocuvaj",
    "odpoj",
    "povedz",
    "zvuk",
    "skratka",
    "spustanie",
    "ukonci",
    "ukaz",
    "televizor",
    "listky_pocuvaj",
    "listok_otvor",
    "listok_posli",
    "listok_ukaz",
    "listok_vzhlad",
    "listok_zavri",
    "subory_vyber",
    "subor_otvor",
    "subory_ponechaj",
    "odkaz_otvor",
    "aktualizacia_zisti",
    "aktualizacia_stiahni",
    "aktualizacia_zrus",
    "aktualizacia_nainstaluj",
    "aktualizacia_vysledok",
];

/// Okno lístka na ploche (src/windows/listky.rs) má vlastný doplnok, aby sa k príkazom hlavného okna nedostalo ani omylom.
const LISTOK: &[&str] = &["pripoj", "povedz", "tahaj", "posun"];

fn main() {
    let windows = std::env::var_os("CARGO_CFG_WINDOWS").is_some();
    let obal = tauri_build::InlinedPlugin::new()
        .commands(if windows { WINDOWS } else { ANDROID })
        .default_permission(tauri_build::DefaultPermissionRule::AllowAllCommands);
    let mut vlastnosti = tauri_build::Attributes::new().plugin("obal", obal);
    if windows {
        let listok = tauri_build::InlinedPlugin::new()
            .commands(LISTOK)
            .default_permission(tauri_build::DefaultPermissionRule::AllowAllCommands);
        vlastnosti = vlastnosti.plugin("listok", listok);
    }
    tauri_build::try_build(vlastnosti).expect("nastavenie Tauri je chybné");
}
