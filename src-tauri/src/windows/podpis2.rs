// SPDX-License-Identifier: MPL-2.0
//! Druhý, nezávislý podpis novej verzie (0015, Aktualizácie): SLH-DSA-SHA2-128s podľa FIPS 205. Podpisuje sa ten istý
//! text ako kľúčom RSA. Modul nepoužíva nič z Windows, takže sa jeho testy dajú spustiť na každom systéme.

use base64::prelude::{Engine, BASE64_STANDARD};
use fips205::slh_dsa_sha2_128s::{PublicKey, PK_LEN, SIG_LEN};
use fips205::traits::{SerDes, Verifier};

/// Účel podpisu (kontext SLH-DSA). Podpis urobený tým istým kľúčom na čokoľvek iné tu neplatí. Nemenná hodnota,
/// rovnaká ako v scripts/podpis2.mjs.
const UCEL: &[u8] = b"poznamkovnik-aktualizacia-windows-1";

/// Verejný kľúč z `podpis.json`: presne 64 malých šestnástkových číslic.
fn kluc(zapis: &str) -> Option<[u8; PK_LEN]> {
    let cislica = |b: u8| match b {
        b'0'..=b'9' => Some(b - b'0'),
        b'a'..=b'f' => Some(b - b'a' + 10),
        _ => None,
    };
    let zapis: &[u8; 2 * PK_LEN] = zapis.as_bytes().try_into().ok()?;
    let mut von = [0; PK_LEN];
    for (b, dvojica) in von.iter_mut().zip(zapis.chunks_exact(2)) {
        *b = cislica(dvojica[0])? << 4 | cislica(dvojica[1])?;
    }
    Some(von)
}

pub fn je_kluc(zapis: &str) -> bool {
    kluc(zapis).is_some()
}

/// Podpis je v base64 a musí mať presne 7 856 bajtov.
pub fn plati(verejny: &str, text: &[u8], podpis: &str) -> bool {
    let Some(verejny) = kluc(verejny).and_then(|k| PublicKey::try_from_bytes(k).ok()) else {
        return false;
    };
    let Ok(podpis) = BASE64_STANDARD.decode(podpis) else {
        return false;
    };
    <&[u8; SIG_LEN]>::try_from(podpis.as_slice()).is_ok_and(|p| verejny.verify(text, p, UCEL))
}

/// Kľúč na jeden test: vznikne v ňom a nikde sa neuloží.
#[cfg(test)]
pub mod skusobny {
    use super::*;
    use fips205::slh_dsa_sha2_128s::{PrivateKey, KG};
    use fips205::traits::{KeyGen, Signer};
    use fips205::{CryptoRng, RngCore, RngError};
    use std::hash::{BuildHasher, RandomState};

    pub struct Kluc(PrivateKey);

    /// Podpis bez prídavnej náhody si ju nepýta.
    struct Ziadna;
    impl CryptoRng for Ziadna {}
    impl RngCore for Ziadna {
        fn next_u32(&mut self) -> u32 {
            unreachable!()
        }
        fn next_u64(&mut self) -> u64 {
            unreachable!()
        }
        fn fill_bytes(&mut self, _: &mut [u8]) {
            unreachable!()
        }
        fn try_fill_bytes(&mut self, _: &mut [u8]) -> Result<(), RngError> {
            unreachable!()
        }
    }

    pub fn sestnastkovo(bajty: &[u8]) -> String {
        bajty.iter().map(|b| format!("{b:02x}")).collect()
    }

    impl Kluc {
        pub fn novy() -> Self {
            // Náhoda z hašovacích tabuliek Rustu na zahodený kľúč stačí.
            let nahoda = || {
                let mut n = [0; 16];
                n[..8].copy_from_slice(&RandomState::new().hash_one(1).to_le_bytes());
                n[8..].copy_from_slice(&RandomState::new().hash_one(2).to_le_bytes());
                n
            };
            Self(KG::keygen_from_seed(&nahoda(), &nahoda(), &nahoda()).1)
        }
        pub fn verejny(&self) -> String {
            sestnastkovo(&self.0.get_public_key().into_bytes())
        }
        pub fn podpis(&self, text: &[u8], ucel: &[u8]) -> String {
            let p = self.0.try_sign_with_rng(&mut Ziadna, text, ucel, false);
            BASE64_STANDARD.encode(p.unwrap())
        }
    }
}

#[cfg(test)]
mod skusky {
    use super::skusobny::*;
    use super::*;

    /// Knižnica proti úradným vzorkám NIST. Kontext je v nich iný než náš, preto sa volá priamo.
    #[test]
    fn kniznica_sedi_so_vzorkami_nist() {
        let subor: serde_json::Value =
            serde_json::from_str(include_str!("podpis2-acvp.json")).unwrap();
        let vzorky = subor["vzorky"].as_array().unwrap();
        let mut platnych = 0;
        for v in vzorky {
            let bajty = |k: &str| BASE64_STANDARD.decode(v[k].as_str().unwrap()).unwrap();
            let pk = PublicKey::try_from_bytes(kluc(v["pk"].as_str().unwrap()).unwrap()).unwrap();
            let podpis = bajty("podpis");
            let vysledok = <&[u8; SIG_LEN]>::try_from(podpis.as_slice())
                .is_ok_and(|p| pk.verify(&bajty("sprava"), p, &bajty("kontext")));
            assert_eq!(Some(vysledok), v["plati"].as_bool(), "{}", v["tcId"]);
            platnych += u32::from(vysledok);
        }
        assert_eq!((vzorky.len(), platnych), (8, 2));
    }

    #[test]
    fn plati_len_presny_podpis_na_tento_ucel() {
        let (nas, text) = (Kluc::novy(), b"poznamkovnik-windows-1\n1.2.3\n");
        let (verejny, podpis) = (nas.verejny(), nas.podpis(text, UCEL));
        assert!(plati(&verejny, text, &podpis));

        assert!(!plati(
            &verejny,
            b"poznamkovnik-windows-1\n1.2.4\n",
            &podpis
        ));
        assert!(!plati(&Kluc::novy().verejny(), text, &podpis));
        for iny_ucel in [b"".as_slice(), b"poznamkovnik-aktualizacia-windows-2"] {
            assert!(!plati(&verejny, text, &nas.podpis(text, iny_ucel)));
        }
        // Zmena na začiatku, uprostred aj na konci podpisu; kratší, dlhší a inak zapísaný.
        let bajty = BASE64_STANDARD.decode(&podpis).unwrap();
        assert_eq!(bajty.len(), 7856);
        for i in [0, 15, 16, 4000, 7855] {
            let mut zle = bajty.clone();
            zle[i] ^= 1;
            assert!(!plati(&verejny, text, &BASE64_STANDARD.encode(zle)), "{i}");
        }
        let dlhsi = [bajty.as_slice(), &[0]].concat();
        for zle in [&bajty[..7855], &dlhsi, &[]] {
            assert!(!plati(&verejny, text, &BASE64_STANDARD.encode(zle)));
        }
        for zle in [
            "",
            "nie je base64",
            &format!("{podpis}\n"),
            &sestnastkovo(&bajty),
        ] {
            assert!(!plati(&verejny, text, zle));
        }
        for zly in [
            "",
            &verejny[..63],
            &format!("{verejny}0"),
            &format!("{} ", &verejny[..63]),
            &format!("+{}", &verejny[1..]),
            &"A".repeat(64),
        ] {
            assert!(!je_kluc(zly) && !plati(zly, text, &podpis), "{zly}");
        }
    }
}
