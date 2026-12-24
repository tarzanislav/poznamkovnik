// SPDX-License-Identifier: MPL-2.0
//! Plán upozornení, ktorý obal dostáva od jadra (0009 B3, 0015). Na rozdiel od Androidu jadro celý čas beží, preto si
//! súhrn zmeškaných, slová aj ďalší deň odloženia počíta ono; tu je len to, čo treba na presné zazvonenie.
//! Plán je iba v pamäti: po ukončení aplikácie nezvoní nič a na disku neostane žiadny názov.
//!
//! Zámerne bez Windows, aby sa dal vyskúšať kdekoľvek.

use serde::{Deserialize, Serialize};

/// Rovnako ako v jadre (pripomienky/plan.ts): až potom je upozornenie zmeškané.
const MESKA: i64 = 10 * 60_000;
const HODINA: i64 = 60 * 60_000;
const NAJVIAC_UKAZANYCH: usize = 50;

/// Jedno upozornenie z plánu. Kľúče patria jadru, obal ich len vracia.
#[derive(Clone, Debug, PartialEq, Deserialize)]
pub struct Budik {
    pub kluc: String,
    pub kedy: i64,
    pub nadpis: String,
    pub text: String,
    /// Čo otvorí ťuknutie; rozumie mu len aplikácia, prázdne otvorí zoznam pripomienok.
    pub zaznam: String,
    /// Čo sa ukázaním ohlási jadru.
    pub kluce: Vec<String>,
    /// Neskoršie opakovania, ktoré po odozve na toto upozornenie netreba.
    pub rusi: Vec<String>,
    pub odlozit: bool,
    /// Pamätný deň: bez zvuku.
    #[serde(default)]
    pub ticho: bool,
}

/// Tiché hodiny `[od, do)`.
#[derive(Clone, Debug, PartialEq, Deserialize)]
pub struct Okno {
    pub od: i64,
    #[serde(rename = "do")]
    pub koniec: i64,
}

#[derive(Clone, Debug, Default, PartialEq, Deserialize)]
pub struct Slova {
    pub odlozit: String,
}

/// Tvar určuje `PlanTelefonu` v jadre; čo Windows nepotrebuje, sa preskočí.
#[derive(Clone, Debug, Default, PartialEq, Deserialize)]
pub struct Plan {
    pub budiky: Vec<Budik>,
    pub ticho: Vec<Okno>,
    pub slova: Slova,
}

/// Čo sa s upozorneniami stalo a jadro to ešte nepotvrdilo.
#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct Udalost {
    pub cislo: i64,
    pub druh: &'static str,
    pub kedy: i64,
    pub kluce: Vec<String>,
    pub zaznam: String,
    pub dokedy: i64,
    #[serde(skip)]
    rusi: Vec<String>,
}

#[derive(Default)]
pub struct Rozvrh {
    plan: Plan,
    /// Čo je v oznámeniach a človek na to ešte nereagoval.
    ukazane: Vec<Budik>,
    udalosti: Vec<Udalost>,
    poradie: i64,
    /// Na čo človek ťukol; prečíta sa raz.
    otvorit: Option<String>,
}

impl Rozvrh {
    /// Nový plán nahradí starý celý. Čo sa stalo po udalosti `potvrdene`, jadro ešte nevedelo, preto to platí aj preň:
    /// nič nezaznie druhý raz.
    pub fn nahrad(&mut self, plan: Plan, potvrdene: i64, zhasni: &[String]) {
        self.udalosti.retain(|u| u.cislo > potvrdene);
        self.ukazane.retain(|b| !zhasni.contains(&b.kluc));
        self.plan = plan;
        for u in &self.udalosti {
            po(&mut self.plan.budiky, u);
        }
    }

    /// Kedy zaznie najbližšie, ktoré ešte len bude.
    pub fn dalsi(&self, teraz: i64) -> Option<i64> {
        self.plan
            .budiky
            .iter()
            .map(|b| b.kedy)
            .filter(|k| *k > teraz)
            .min()
    }

    /// Prešlo ich čas skôr, než mohli zaznieť (počítač spal). Čo s nimi, povie jadro novým plánom.
    pub fn su_zmeskane(&self, teraz: i64) -> bool {
        self.plan
            .budiky
            .iter()
            .any(|b| b.kedy <= teraz && teraz - b.kedy > MESKA)
    }

    fn na_rade(&self, teraz: i64) -> impl Iterator<Item = &Budik> {
        self.plan
            .budiky
            .iter()
            .filter(move |b| b.kedy <= teraz && teraz - b.kedy <= MESKA)
    }

    pub fn je_na_rade(&self, teraz: i64) -> bool {
        self.na_rade(teraz).next().is_some()
    }

    /// Upozornenia, ktoré majú teraz zaznieť.
    pub fn zazvon(&mut self, teraz: i64) -> Vec<Budik> {
        let ukaz: Vec<Budik> = self.na_rade(teraz).cloned().collect();
        if ukaz.is_empty() {
            return ukaz;
        }
        let kluce = ukaz.iter().flat_map(|b| b.kluce.clone()).collect();
        self.zapis("zaznelo", teraz, kluce, Vec::new(), String::new(), 0);
        self.ukazane
            .retain(|b| !ukaz.iter().any(|x| x.kluc == b.kluc));
        self.ukazane.extend(ukaz.iter().cloned());
        let navyse = self.ukazane.len().saturating_sub(NAJVIAC_UKAZANYCH);
        self.ukazane.drain(..navyse);
        ukaz
    }

    /// Človek na upozornenie ťukol; aplikácia sa potom spýta, čo otvoriť.
    pub fn otvor(&mut self, kluc: &str, teraz: i64) {
        if let Some(b) = self.vezmi(kluc) {
            self.otvorit = Some(b.zaznam);
            self.zapis("odozva", teraz, b.kluce, b.rusi, String::new(), 0);
        }
    }

    /// Človek upozornenie zavrel krížikom.
    pub fn zavri(&mut self, kluc: &str, teraz: i64) {
        if let Some(b) = self.vezmi(kluc) {
            self.zapis("odozva", teraz, b.kluce, b.rusi, String::new(), 0);
        }
    }

    /// O hodinu znova, v tichých hodinách až po nich. Nové upozornenie naplánuje jadro.
    pub fn odloz(&mut self, kluc: &str, teraz: i64) {
        if let Some(b) = self.vezmi(kluc) {
            let dokedy = za_hodinu(teraz);
            let dokedy = self.ticho_do(dokedy).unwrap_or(dokedy);
            self.zapis("odlozene", teraz, b.kluce, b.rusi, b.zaznam, dokedy);
        }
    }

    /// Text tlačidla „Odložiť o hodinu“. V tichých hodinách chýba, upozornenie by prišlo až ráno.
    pub fn slovo_odlozit(&self, b: &Budik, teraz: i64) -> Option<String> {
        (b.odlozit && self.ticho_do(za_hodinu(teraz)).is_none())
            .then(|| self.plan.slova.odlozit.clone())
    }

    pub fn udalosti(&self) -> Vec<Udalost> {
        self.udalosti.clone()
    }

    pub fn ukazane(&self) -> Vec<String> {
        self.ukazane.iter().map(|b| b.kluc.clone()).collect()
    }

    pub fn vezmi_otvorit(&mut self) -> Option<String> {
        self.otvorit.take()
    }

    /// Účet zo zariadenia odchádza. Číslovanie pokračuje: jadro si pamätá, čo už potvrdilo.
    pub fn zmaz(&mut self) {
        *self = Rozvrh {
            poradie: self.poradie,
            ..Rozvrh::default()
        };
    }

    fn vezmi(&mut self, kluc: &str) -> Option<Budik> {
        let i = self.ukazane.iter().position(|b| b.kluc == kluc)?;
        Some(self.ukazane.remove(i))
    }

    fn zapis(
        &mut self,
        druh: &'static str,
        kedy: i64,
        kluce: Vec<String>,
        rusi: Vec<String>,
        zaznam: String,
        dokedy: i64,
    ) {
        self.poradie += 1;
        let u = Udalost {
            cislo: self.poradie,
            druh,
            kedy,
            kluce,
            zaznam,
            dokedy,
            rusi,
        };
        po(&mut self.plan.budiky, &u);
        self.udalosti.push(u);
    }

    fn ticho_do(&self, cas: i64) -> Option<i64> {
        self.plan
            .ticho
            .iter()
            .find(|o| cas >= o.od && cas < o.koniec)
            .map(|o| o.koniec)
    }
}

fn za_hodinu(teraz: i64) -> i64 {
    (teraz + HODINA + 59_999) / 60_000 * 60_000
}

/// Plán po udalosti: bez toho, čo zaznelo alebo netreba, a pri odložení aj bez skorších upozornení na tú istú vec.
fn po(plan: &mut Vec<Budik>, u: &Udalost) {
    plan.retain(|b| {
        let vybavene = b
            .kluce
            .iter()
            .all(|k| u.kluce.contains(k) || u.rusi.contains(k));
        let odlozene = !u.zaznam.is_empty() && b.zaznam == u.zaznam && b.kedy <= u.dokedy;
        !vybavene && !odlozene
    });
}

#[cfg(test)]
mod skusky {
    use super::*;

    const T: i64 = 1_800_000_000_000;
    const MINUTA: i64 = 60_000;

    fn budik(kluc: &str, kedy: i64) -> Budik {
        Budik {
            kluc: kluc.into(),
            kedy,
            nadpis: "nadpis".into(),
            text: String::new(),
            zaznam: kluc.split('|').next().unwrap().into(),
            kluce: vec![kluc.into()],
            rusi: vec![],
            odlozit: true,
            ticho: false,
        }
    }
    fn plan(budiky: Vec<Budik>) -> Plan {
        Plan {
            budiky,
            ticho: vec![],
            slova: Slova {
                odlozit: "Odložiť".into(),
            },
        }
    }
    fn rozvrh(budiky: Vec<Budik>) -> Rozvrh {
        let mut r = Rozvrh::default();
        r.nahrad(plan(budiky), 0, &[]);
        r
    }
    fn kluce(b: &[Budik]) -> Vec<&str> {
        b.iter().map(|b| b.kluc.as_str()).collect()
    }

    #[test]
    fn plan_z_jadra_sa_precita_aj_s_polami_navyse() {
        let p: Plan = serde_json::from_str(
            r#"{"budiky":[{"kluc":"a|1|0","kedy":5,"nadpis":"n","text":"t","zaznam":"a","kluce":["a|1|0"],"rusi":[],"odlozit":true}],
                "ticho":[{"od":1,"do":2}],"slova":{"kanal":"k","odlozit":"o","zmeskane":"z","zmeskaneNadpis":"zn","zmeskaneText":""}}"#,
        )
        .unwrap();
        assert_eq!((p.budiky[0].ticho, p.ticho[0].koniec), (false, 2));
        assert_eq!(p.slova.odlozit, "o");
    }

    #[test]
    fn zazvoni_raz_a_v_spravny_cas() {
        let mut r = rozvrh(vec![budik("a|1|0", T), budik("b|1|0", T + MINUTA)]);
        assert_eq!(r.dalsi(T - 1), Some(T));
        assert!(r.zazvon(T - 1).is_empty());
        assert_eq!(kluce(&r.zazvon(T)), ["a|1|0"]);
        assert!(r.zazvon(T).is_empty());
        assert_eq!(r.dalsi(T), Some(T + MINUTA));
        assert_eq!(r.ukazane(), ["a|1|0"]);
        // Jadro o tom ešte nevie a pošle ten istý plán: druhý raz nezaznie.
        r.nahrad(plan(vec![budik("a|1|0", T)]), 0, &[]);
        assert!(r.zazvon(T + 1).is_empty());
        assert_eq!(r.udalosti()[0].druh, "zaznelo");
        r.nahrad(plan(vec![]), 1, &["a|1|0".into()]);
        assert!(r.udalosti().is_empty() && r.ukazane().is_empty());
    }

    #[test]
    fn co_sa_zmeskalo_pocas_spanku_caka_na_jadro() {
        let mut r = rozvrh(vec![budik("a|1|0", T)]);
        assert!(!r.su_zmeskane(T + MESKA));
        assert!(r.su_zmeskane(T + MESKA + 1));
        assert!(r.zazvon(T + MESKA + 1).is_empty());
        assert_eq!(r.dalsi(T + MESKA + 1), None);
        // Jadro z toho urobilo súhrn s dnešným časom.
        let mut suhrn = budik("zmeskane|a|1|0", T + MESKA + 5);
        suhrn.kluce = vec!["a|1|0".into()];
        r.nahrad(plan(vec![suhrn]), 0, &[]);
        assert_eq!(kluce(&r.zazvon(T + MESKA + 9)), ["zmeskane|a|1|0"]);
        assert!(!r.su_zmeskane(T + HODINA));
    }

    #[test]
    fn otvorenie_zrusi_opakovania_a_povie_co_otvorit() {
        let mut prve = budik("a|1|0", T);
        prve.rusi = vec!["a|1|-15".into()];
        let mut r = rozvrh(vec![prve, budik("a|1|-15", T + 15 * MINUTA)]);
        r.zazvon(T);
        r.otvor("a|1|0", T + 5);
        assert_eq!(r.dalsi(T), None);
        assert_eq!(r.vezmi_otvorit().as_deref(), Some("a"));
        assert_eq!(r.vezmi_otvorit(), None);
        r.otvor("a|1|0", T + 6);
        assert_eq!(
            r.udalosti().len(),
            2,
            "druhé ťuknutie na to isté nič nezapíše"
        );
    }

    #[test]
    fn odlozenie_je_na_celu_minutu_a_mimo_tichych_hodin() {
        let mut r = rozvrh(vec![budik("a|1|0", T)]);
        let b = r.zazvon(T).remove(0);
        assert_eq!(r.slovo_odlozit(&b, T).as_deref(), Some("Odložiť"));
        r.odloz("a|1|0", T + 1);
        let u = r.udalosti().pop().unwrap();
        assert_eq!((u.druh, u.zaznam.as_str()), ("odlozene", "a"));
        assert_eq!(u.dokedy % MINUTA, 0);
        assert!(u.dokedy >= T + HODINA);

        let mut p = plan(vec![budik("b|1|0", T)]);
        p.ticho = vec![Okno {
            od: T + 30 * MINUTA,
            koniec: T + 8 * HODINA,
        }];
        r.nahrad(p, 0, &[]);
        let b = r.zazvon(T).remove(0);
        assert_eq!(r.slovo_odlozit(&b, T), None);
        r.odloz("b|1|0", T);
        assert_eq!(r.udalosti().pop().unwrap().dokedy, T + 8 * HODINA);
    }

    #[test]
    fn po_zmazani_nic_nezvoni_a_cislovanie_pokracuje() {
        let mut r = rozvrh(vec![budik("a|1|0", T), budik("b|1|0", T + 1)]);
        r.zazvon(T);
        r.zmaz();
        assert!(r.zazvon(T + 1).is_empty() && r.ukazane().is_empty() && r.udalosti().is_empty());
        r.nahrad(plan(vec![budik("c|1|0", T)]), 1, &[]);
        r.zazvon(T);
        assert_eq!(r.udalosti()[0].cislo, 2);
    }
}
