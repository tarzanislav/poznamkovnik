// SPDX-License-Identifier: MPL-2.0
import type { TextyWindows } from './sk'

export const cs: TextyWindows = {
  ponuka: { otvorit: 'Otevřít', listky: 'Ukázat lístky', ukoncit: 'Ukončit (připomínky se neozvou)' },
  zavrete: 'Běží dál u hodin, aby se připomínky ozvaly. Ukončíš ho pravým tlačítkem na jeho ikoně.',

  listok: {
    prilepit: 'Přilepit na plochu',
    zlozit: 'Sundat z plochy',
    zlozitVsetky: 'Sundat všechny lístky',
    pridatRiadok: 'Přidat řádek',
    kresba: 'Kresba',
    bezKresby: 'Bez kresby',
    pridatPripomienku: 'Přidat připomínku',
    ziadnePripomienky: 'Příštích sedm dní máš volno.',
    ziadneDni: 'V příštích 60 dnech nic není.',
    nadpis: 'Lístky na ploše',
    akoPrilepit: 'Poznámku a nákup přilepíš přes tři tečky u nich.',
    plno: (n) => `Na plochu se vejde nejvýš ${n} lístků. Nejdřív některý sundej.`,
    meno: 'Lístek na ploše',
    posunut: 'Posunout lístek. Šipkami ho posuneš, se Shiftem změníš jeho velikost.',
    nastavenie: 'Barva a další možnosti',
    otvorit: 'Otevřít v Poznámkovníku',
    poZapnuti: 'Po zapnutí počítače budou lístky na ploše, jen když se Poznámkovník spouští s Windows.',
    zapnut: 'Zapnout',
    neulozene: 'Ještě se to neuložilo. Nech lístek na ploše, zkouší se to znovu.',
    fotky: (n) => (n === 1 ? 'Fotka je v Poznámkovníku' : `Fotky (${n}) jsou v Poznámkovníku`),
  },

  nastavenie: {
    nadpis: 'Na tomto počítači',
    spustanie: 'Spouštět s Windows',
    spustaniePopis: 'Po přihlášení se otevře potichu u hodin a připomínky se ozvou.',
    spustanieNejde: 'Nepodařilo se to nastavit. Tento počítač to možná nedovolí.',
    zvuk: 'Zvuk upozornění',
    zvukPopis: 'Bez zvuku se oznámení jen ukáže a nové na lístku jemně bliká, dokud se ho nedotkneš.',
    skratka: 'Zapsat odkudkoli',
    skratkaPopis: (skratka) => `${skratka} otevře rychlý zápis, i když pracuješ v jiném programu.`,
    zmenit: 'Změnit zkratku',
    stlac: 'Stiskni novou zkratku: Shift, k němu Ctrl nebo Alt a ještě písmeno, číslici nebo mezerník. Esc to zruší.',
    obsadena: (skratka) => `Zkratku ${skratka} už používá jiný program. Zvol si jinou.`,
    nehodiSa: 'Tato zkratka nejde. Je potřeba Shift, k němu Ctrl nebo Alt a ještě písmeno, číslice nebo mezerník.',
    priHodinach: 'Zavřením okna se Poznámkovník neukončí. Zůstane u hodin, někdy pod malou šipkou. Ukončíš ho pravým tlačítkem na jeho ikoně.',
    medzernik: 'Mezerník',
    zInehoProgramu: 'Rychlý zápis z jiného programu',
  },

  verzia: {
    nadpis: 'Nová verze',
    text: 'Ve Windows se zatím neobnovuje sama. Novější stáhneš na naší stránce a nainstaluješ přes tuto. Poznámky zůstanou.',
  },

  dorucenie: {
    prepinac: 'Upozornit, i když je okno zavřené',
    prepinacPopis: 'Dokud Poznámkovník běží u hodin. Když ho ukončíš, neozve se. Platí pro toto zařízení.',
    ponuka: 'Poznámkovník tě umí upozornit, i když máš jeho okno zavřené. Stačí to tady zapnout.',
    nepodariloSa: 'Upozornění se nepodařilo zapnout. Zkus to znovu.',
    vTelefone: 'Ozve se, dokud Poznámkovník běží, i se zavřeným oknem. Když ho ukončíš, neozve se.',
    vTelefoneNepresne: 'Ozve se, dokud Poznámkovník běží, i se zavřeným oknem. Když ho ukončíš, neozve se.',
    neskor: 'Ozve se, pokud bude Poznámkovník v tu chvíli běžet.',
    preco: { telefon_odmietnute: 'Upozornění z Poznámkovníku jsou ve Windows vypnutá. Zapneš je v nastavení Windows mezi oznámeními.' },
    nastaveniaTelefonu: 'Otevřít nastavení Windows',
    ineZariadenie: 'Připomínka z jiného zařízení sem dorazí do čtvrt hodiny, když je internet.',
  },
}
