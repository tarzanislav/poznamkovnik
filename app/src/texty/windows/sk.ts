// SPDX-License-Identifier: MPL-2.0
// Texty, ktoré má len aplikácia pre Windows (docs/rozhodnutia/0015); web ani Android ich nemajú. Pravidlá sú rovnaké ako v ../sk.ts.

export const sk = {
  /** Ponuka ikony pri hodinách; „Zapísať“ je to isté slovo ako na tlačidle v aplikácii. */
  ponuka: { otvorit: 'Otvoriť', listky: 'Ukázať lístky', ukoncit: 'Ukončiť (pripomienky sa neozvú)' },
  /** Raz, keď človek prvý raz zavrie okno. */
  zavrete: 'Beží ďalej pri hodinách, aby sa pripomienky ozvali. Ukončíš ho pravým tlačidlom na jeho ikone.',

  /** Lístok na ploche: poznámka alebo nákup v malom okne (docs/rozhodnutia/0023). */
  listok: {
    prilepit: 'Prilepiť na plochu',
    zlozit: 'Odlepiť z plochy',
    /** V ponuke lístka; poznámky a nákupy ostávajú, zmiznú len lístky. */
    zlozitVsetky: 'Odlepiť všetky lístky',
    plno: (n: number) => `Na plochu sa zmestí najviac ${n} lístkov. Najprv niektorý odlep.`,
    meno: 'Lístok na ploche',
    /** Držiak v rohu lístka; povie ho čítačka. */
    posunut: 'Posunúť lístok. Šípkami ho posunieš, so Shiftom zmeníš jeho veľkosť.',
    nastavenie: 'Farba a ďalšie možnosti',
    otvorit: 'Otvoriť v Poznámkovníku',
    /** Pole dole na lístku s poznámkou. */
    pridatRiadok: 'Pridať riadok alebo odkaz',
    kresba: 'Kresba',
    bezKresby: 'Bez kresby',
    pridatPripomienku: 'Pridať pripomienku',
    ziadnePripomienky: 'Najbližších sedem dní máš voľno.',
    ziadneDni: 'V najbližších 60 dňoch nič nie je.',
    /** Nadpis a veta v Nastaveniach. */
    nadpis: 'Lístky na ploche',
    akoPrilepit: 'Nájdeš to aj pod tromi bodkami pri poznámke, nákupe, recepte a nástenke.',
    /** Výber, čo dať na plochu (0033). */
    pridatNaPlochu: 'Pridať na plochu',
    pridatPopis: 'Nákup, poznámku, recept, jedálniček, hru alebo ktorúkoľvek časť aplikácie.',
    pridatDalsi: 'Pridať ďalšie',
    zalozky: { veci: 'Moje veci', casti: 'Oddych a časti' },
    kolko: (n: number, najviac: number) => `Na ploche je ${n} z ${najviac} lístkov.`,
    hladat: 'Hľadať nákup, poznámku alebo recept',
    castiPopis: 'Všetko, čo tu vyberieš, bude spolu na jednom lístku. Ťuknutím sa to otvorí.',
    casti: 'Rýchle otvorenie',
    odobrat: (nazov: string) => `Odobrať z lístka: ${nazov}`,
    /** Pri prvom lístku, keď je „Spúšťať s Windows“ vypnuté. */
    poZapnuti: 'Po zapnutí počítača budú lístky na ploche, len keď sa Poznámkovník spúšťa s Windows.',
    zapnut: 'Zapnúť',
    neulozene: 'Ešte sa to neuložilo. Nechaj lístok na ploche, skúša sa to znova.',
  },

  nastavenie: {
    nadpis: 'Na tomto počítači',
    spustanie: 'Spúšťať s Windows',
    spustaniePopis: 'Po prihlásení sa otvorí potichu pri hodinách a pripomienky sa ozvú.',
    spustanieNejde: 'Nastaviť sa to nepodarilo. Tento počítač to možno nedovolí.',
    zvuk: 'Zvuk upozornení',
    zvukPopis: 'Bez zvuku sa oznámenie len ukáže a nové na lístku jemne bliká, kým sa ho nedotkneš.',
    skratka: 'Zapísať odkiaľkoľvek',
    skratkaPopis: (skratka: string) => `${skratka} otvorí rýchly zápis, aj keď robíš v inom programe.`,
    zmenit: 'Zmeniť skratku',
    stlac: 'Stlač novú skratku: Shift, k nemu Ctrl alebo Alt a ešte písmeno, číslicu alebo medzerník. Esc to zruší.',
    obsadena: (skratka: string) => `Skratku ${skratka} už používa iný program. Zvoľ si inú.`,
    nehodiSa: 'Táto skratka nejde. Treba Shift, k nemu Ctrl alebo Alt a ešte písmeno, číslicu alebo medzerník.',
    priHodinach: 'Zavretím okna sa Poznámkovník neukončí. Ostane pri hodinách, niekedy pod malou šípkou. Ukončíš ho pravým tlačidlom na jeho ikone.',
    medzernik: 'Medzerník',
    zInehoProgramu: 'Rýchly zápis z iného programu',
  },

  verzia: {
    nadpis: 'Nová verzia',
    text: 'Vo Windows sa zatiaľ neobnovuje sama. Novšiu stiahneš na našej stránke a nainštaluješ cez túto. Poznámky ostanú.',
  },

  /** Nahradia rovnomenné texty z ../pripomienky: počítač zvoní, len kým aplikácia beží. */
  dorucenie: {
    prepinac: 'Upozorniť, aj keď je okno zavreté',
    prepinacPopis: 'Kým Poznámkovník beží pri hodinách. Keď ho ukončíš, neozve sa. Platí pre toto zariadenie.',
    ponuka: 'Poznámkovník ťa vie upozorniť, aj keď máš jeho okno zavreté. Stačí to tu zapnúť.',
    nepodariloSa: 'Upozornenia sa nepodarilo zapnúť. Skús to znova.',
    vTelefone: 'Ozve sa, kým Poznámkovník beží, aj so zavretým oknom. Keď ho ukončíš, neozve sa.',
    vTelefoneNepresne: 'Ozve sa, kým Poznámkovník beží, aj so zavretým oknom. Keď ho ukončíš, neozve sa.',
    neskor: 'Ozve sa, ak bude Poznámkovník vtedy bežať.',
    preco: { telefon_odmietnute: 'Upozornenia z Poznámkovníka sú vo Windows vypnuté. Zapneš ich v nastaveniach Windows medzi oznámeniami.' },
    nastaveniaTelefonu: 'Otvoriť nastavenia Windows',
    ineZariadenie: 'Pripomienka z iného zariadenia sem príde do štvrť hodiny, keď je internet.',
  },
}

export type TextyWindows = typeof sk
