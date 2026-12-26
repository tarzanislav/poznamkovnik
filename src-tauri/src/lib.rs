// SPDX-License-Identifier: MPL-2.0
//! Obal webovej aplikácie. Pre Android je Rust zámerne tenký: len zaregistruje doplnok „obal“. Systémové veci (úschova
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

#[cfg(not(windows))]
fn obal() -> TauriPlugin<Wry> {
    Builder::new("obal")
        .setup(|_aplikacia, _api| {
            #[cfg(target_os = "android")]
            _api.register_android_plugin("app.poznamkovnik", "ObalPlugin")?;
            Ok(())
        })
        .build()
}

#[cfg(not(windows))]
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(obal())
        .run(tauri::generate_context!())
        .expect("aplikácia sa nespustila");
}
