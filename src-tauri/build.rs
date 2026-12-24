// SPDX-License-Identifier: MPL-2.0

/// Príkazy doplnku „obal“ (gen/android/app/src/main/java/app/poznamkovnik/ObalPlugin.kt).
/// Čo tu nie je, webová časť zavolať nemôže.
const PRIKAZY: &[&str] = &[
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

fn main() {
    let obal = tauri_build::InlinedPlugin::new()
        .commands(PRIKAZY)
        .default_permission(tauri_build::DefaultPermissionRule::AllowAllCommands);
    tauri_build::try_build(tauri_build::Attributes::new().plugin("obal", obal))
        .expect("nastavenie Tauri je chybné");
}
