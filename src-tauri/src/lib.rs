// SPDX-License-Identifier: MPL-2.0
//! Obal webovej aplikácie. Pre Android je Rust zámerne tenký: zaregistruje doplnok „obal“ a odkazy pošle von z aplikácie. Systémové veci (úschova
//! kľúčov, súbory, aktualizácie) sú v Kotline v `gen/android/app`, volá ich `app/src/platforma/android.ts`.
//! Vo Windows ich robí modul `windows`.

#[cfg(windows)]
mod windows;

#[cfg(windows)]
pub use self::windows::run;

#[cfg(not(windows))]
use tauri::plugin::{Builder, TauriPlugin};
#[cfg(not(windows))]
use tauri::Wry;

/// Odkazy z poznámok, nástenky a receptov patria do prehliadača, pošty alebo telefónu. V okne aplikácie by sa cudzia stránka
/// tvárila ako jej časť, lebo okno nemá riadok s adresou (docs/rozhodnutia/0024).
#[cfg(target_os = "android")]
mod odkazy {
    use std::collections::HashMap;

    use tauri::plugin::PluginHandle;
    use tauri::{Manager, Url, Webview, Wry};

    const POVOD: &str = "https://tauri.localhost";

    pub struct Doplnok(pub PluginHandle<Wry>);

    /// Smie sa stránka načítať v okne aplikácie? Cudzia sa otvorí mimo nej; ktoré adresy to smú byť, overí doplnok.
    pub fn smie_dnu(okno: &Webview<Wry>, adresa: &Url) -> bool {
        let text = adresa.as_str().trim_start_matches("blob:");
        if text == POVOD || text.starts_with(&format!("{POVOD}/")) {
            return true;
        }
        let (app, adresa) = (okno.app_handle().clone(), adresa.to_string());
        // Doplnok odpovedá z hlavného vlákna a toto ním je; čakať naň tu by aplikáciu zastavilo.
        std::thread::spawn(move || {
            if let Some(d) = app.try_state::<Doplnok>() {
                let _ = d.0.run_mobile_plugin::<HashMap<String, String>>(
                    "odkazOtvor",
                    HashMap::from([("adresa", adresa)]),
                );
            }
        });
        false
    }
}

#[cfg(not(windows))]
fn obal() -> TauriPlugin<Wry> {
    let doplnok = Builder::new("obal").setup(|_aplikacia, _api| {
        #[cfg(target_os = "android")]
        {
            use tauri::Manager;
            let d = _api.register_android_plugin("app.poznamkovnik", "ObalPlugin")?;
            _aplikacia.manage(odkazy::Doplnok(d));
        }
        Ok(())
    });
    #[cfg(target_os = "android")]
    let doplnok = doplnok.on_navigation(odkazy::smie_dnu);
    doplnok.build()
}

#[cfg(not(windows))]
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(obal())
        .run(tauri::generate_context!())
        .expect("aplikácia sa nespustila");
}
