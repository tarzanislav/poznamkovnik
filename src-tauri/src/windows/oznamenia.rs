// SPDX-License-Identifier: MPL-2.0
//! Oznámenia systému Windows. Text sa do nich vkladá ako obyčajný text, nikdy ako časť XML.

use std::collections::HashMap;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Mutex;

use windows::core::{h, IInspectable, Interface, Ref, Result, HSTRING};
use windows::Data::Xml::Dom::{XmlDocument, XmlElement};
use windows::Foundation::TypedEventHandler;
use windows::UI::Notifications::{
    NotificationSetting, ToastActivatedEventArgs, ToastDismissalReason, ToastDismissedEventArgs,
    ToastNotification, ToastNotificationManager, ToastNotifier,
};

/// Podľa neho Windows spozná aplikáciu; to isté Id dáva inštalátor odkazu v ponuke Štart.
use super::ID;

/// `long`: oznámenie svieti asi 25 sekúnd, potom ostane v zozname oznámení.
const SABLONA: &str = r#"<toast launch="otvor" duration="long"><visual><binding template="ToastGeneric"><text/><text/></binding></visual></toast>"#;
const ODLOZIT: &str = "odlozit";
/// Človek si zvolil, že tento počítač má byť potichu; oznámenia sa ukážu, len nezaznejú.
pub static POTICHU: AtomicBool = AtomicBool::new(false);

#[derive(Clone, Copy, PartialEq)]
pub enum Odozva {
    Otvor,
    Odloz,
    Zavri,
}

pub struct Oznamenie<'a> {
    pub kluc: &'a str,
    pub nadpis: &'a str,
    pub text: &'a str,
    /// Text druhého tlačidla; bez neho tlačidlo nie je.
    pub odlozit: Option<&'a str>,
    pub ticho: bool,
}

#[derive(Default)]
pub struct Oznamenia {
    /// Kým sú objekty nažive, Windows hlási ťuknutia; po ukončení aplikácie by oznámenie nič neurobilo.
    visia: Mutex<HashMap<String, ToastNotification>>,
}

impl Oznamenia {
    /// Dovolí ich systém? `false` aj vtedy, keď ich zakázal správca počítača.
    pub fn povolene() -> bool {
        // Kým aplikácia neukázala nič, niektoré Windows nastavenie ešte nepoznajú; to nie je zákaz.
        oznamovatel().is_ok_and(|o| {
            o.Setting()
                .map_or(true, |s| s == NotificationSetting::Enabled)
        })
    }

    pub fn ukaz(
        &self,
        o: Oznamenie,
        odozva: impl Fn(Odozva) + Clone + Send + Sync + 'static,
    ) -> Result<()> {
        let oznamenie = ToastNotification::CreateToastNotification(&obsah(&o)?)?;
        let po_tuknuti = odozva.clone();
        oznamenie.Activated(&TypedEventHandler::new(move |_, a: Ref<IInspectable>| {
            let co = a
                .ok()?
                .cast::<ToastActivatedEventArgs>()
                .and_then(|a| a.Arguments())
                .unwrap_or_default();
            po_tuknuti(if co == *ODLOZIT {
                Odozva::Odloz
            } else {
                Odozva::Otvor
            });
            Ok(())
        }))?;
        oznamenie.Dismissed(&TypedEventHandler::new(
            move |_, a: Ref<ToastDismissedEventArgs>| {
                // Keď len vypršal čas, oznámenie ostalo v zozname a človek naň ešte reagovať môže.
                if a.ok()?.Reason()? == ToastDismissalReason::UserCanceled {
                    odozva(Odozva::Zavri);
                }
                Ok(())
            },
        ))?;
        oznamovatel()?.Show(&oznamenie)?;
        if let Ok(mut visia) = self.visia.lock() {
            visia.insert(o.kluc.into(), oznamenie);
        }
        Ok(())
    }

    pub fn zhasni(&self, kluc: &str) {
        let oznamenie = self.visia.lock().ok().and_then(|mut v| v.remove(kluc));
        if let (Some(o), Ok(n)) = (oznamenie, oznamovatel()) {
            let _ = n.Hide(&o);
        }
    }

    /// Všetky naraz, aj tie, ktoré ostali po páde aplikácie.
    pub fn zhasni_vsetky(&self) {
        if let Ok(mut visia) = self.visia.lock() {
            visia.clear();
        }
        let _ = ToastNotificationManager::History().and_then(|h| h.ClearWithId(&HSTRING::from(ID)));
    }
}

fn oznamovatel() -> Result<ToastNotifier> {
    ToastNotificationManager::CreateToastNotifierWithId(&HSTRING::from(ID))
}

fn obsah(o: &Oznamenie) -> Result<XmlDocument> {
    let xml = XmlDocument::new()?;
    xml.LoadXml(&HSTRING::from(SABLONA))?;
    let texty = xml.GetElementsByTagName(h!("text"))?;
    for (i, t) in [o.nadpis, o.text].into_iter().enumerate() {
        texty
            .Item(i as u32)?
            .AppendChild(&xml.CreateTextNode(&HSTRING::from(bez_riadiacich(t)))?)?;
    }
    let koren = xml.DocumentElement()?;
    if let Some(odlozit) = o.odlozit {
        let akcie = xml.CreateElement(h!("actions"))?;
        akcie.AppendChild(&prvok(
            &xml,
            "action",
            &[("content", odlozit), ("arguments", ODLOZIT)],
        )?)?;
        koren.AppendChild(&akcie)?;
    }
    if o.ticho || POTICHU.load(Ordering::Relaxed) {
        koren.AppendChild(&prvok(&xml, "audio", &[("silent", "true")])?)?;
    }
    Ok(xml)
}

fn prvok(xml: &XmlDocument, meno: &str, vlastnosti: &[(&str, &str)]) -> Result<XmlElement> {
    let p = xml.CreateElement(&HSTRING::from(meno))?;
    for (k, v) in vlastnosti {
        p.SetAttribute(&HSTRING::from(*k), &HSTRING::from(bez_riadiacich(v)))?;
    }
    Ok(p)
}

/// XML riadiace znaky nepozná a oznámenie s nimi by sa neukázalo vôbec.
fn bez_riadiacich(t: &str) -> String {
    t.chars()
        .map(|z| {
            if z.is_control() || matches!(z, '\u{FFFE}' | '\u{FFFF}') {
                ' '
            } else {
                z
            }
        })
        .collect()
}

#[cfg(test)]
mod skusky {
    use super::*;

    #[test]
    fn text_ostane_textom_aj_s_uvodzovkami_a_znackami() {
        let xml = obsah(&Oznamenie {
            kluc: "k",
            nadpis: "<b>Ryba & \"hranolky\"</b>\u{7}",
            text: "zajtra ľščťž",
            odlozit: Some("Odložiť \"o hodinu\""),
            ticho: true,
        })
        .unwrap();
        let texty = xml.GetElementsByTagName(h!("text")).unwrap();
        assert_eq!(texty.Length().unwrap(), 2);
        assert_eq!(
            texty.Item(0).unwrap().InnerText().unwrap().to_string(),
            "<b>Ryba & \"hranolky\"</b> "
        );
        assert_eq!(
            xml.GetElementsByTagName(h!("b")).unwrap().Length().unwrap(),
            0
        );
        assert_eq!(
            xml.GetElementsByTagName(h!("action"))
                .unwrap()
                .Length()
                .unwrap(),
            1
        );
    }
}
