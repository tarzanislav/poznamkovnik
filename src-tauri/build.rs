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
    "zdielaj",
    "uloz_subor",
    "vytlac",
    "skopiruj",
    "svietit",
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
    "skratka",
    "spustanie",
    "ukonci",
    "ukaz",
    "listok_priprav",
    "listok_ukaz",
    "listok_vzhlad",
    "listok_tahaj",
    "listok_posun",
    "listok_zavri",
    "listky_zmeny",
    "prototyp_okno",
    "prototyp_pocuvaj",
    "prototyp_posli",
    "aktualizacia_zisti",
    "aktualizacia_stiahni",
    "aktualizacia_zrus",
    "aktualizacia_nainstaluj",
    "aktualizacia_vysledok",
];

fn main() {
    let windows = std::env::var_os("CARGO_CFG_WINDOWS").is_some();
    let obal = tauri_build::InlinedPlugin::new()
        .commands(if windows { WINDOWS } else { ANDROID })
        .default_permission(tauri_build::DefaultPermissionRule::AllowAllCommands);
    tauri_build::try_build(tauri_build::Attributes::new().plugin("obal", obal))
        .expect("nastavenie Tauri je chybné");
}
