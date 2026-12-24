// SPDX-License-Identifier: MPL-2.0
// Texty modulu Pre učiteľov. Je len po slovensky a po česky, lebo pre iné krajiny nemá údaje (0016); v ostatných
// jazykoch sa neponúka. Pravidlá sú rovnaké ako v ../sk.ts.

import { sPoctom } from '../mnozne'

export const sk = {
  /** Jedna veta pri vypínači v Nastaveniach. */
  vypinac: 'Prázdniny a termíny školského roka, porady, úlohy a odkazy pre učiteľa.',
  otvorit: 'Otvoriť',

  prazdniny: {
    nadpis: 'Prázdniny',
    druhy: { jesenne: 'Jesenné prázdniny', vianocne: 'Vianočné prázdniny', polrocne: 'Polročné prázdniny', jarne: 'Jarné prázdniny', velkonocne: 'Veľkonočné prázdniny', letne: 'Letné prázdniny' },
    dni: { zaciatok: 'Prvý deň vyučovania', polrok: 'Koniec 1. polroka', koniec: 'Posledný deň vyučovania' },
    /** „o 12 dní“, „zajtra“ */
    doSkoly: (kedy: string) => `do školy ${kedy}`,
    skolaOd: (den: string) => `Do školy: ${den}`,
    potom: 'Potom',
    celyRok: 'Celý školský rok',
  },

  oblast: {
    nadpis: 'Kraj alebo okres školy',
    preco: 'Podľa neho sa líšia jarné prázdniny.',
    vybrat: 'Vybrať',
    zmenit: 'Zmeniť',
    krajiny: { SK: 'Slovensko', CZ: 'Česko' },
  },

  rok: {
    nadpis: (rok: string) => `Školský rok ${rok}`,
    vytlacit: 'Vytlačiť na jednu stranu',
    jarneInde: 'Jarné prázdniny podľa krajov a okresov',
    bezOblasti: 'Vyber kraj alebo okres a pribudnú aj jarné prázdniny.',
    vysvetlivky: { prazdniny: 'prázdniny', volno: 'sviatok, deň voľna', vyznacne: 'koniec polroka a vyučovania' },
    dolezite: 'Dôležité termíny',
  },

  terminy: {
    nadpis: 'Dôležité termíny',
    /** Lehota, ktorá má len koniec. */
    dokedy: (den: string) => `do ${den}`,
    prebieha: (den: string) => `prebieha do ${den}`,
    pripomenut: (co: string) => `Pripomenúť: ${co}`,
    pripomenieSa: (co: string) => `Pripomenie sa: ${co}. Otvoriť pripomienku`,
    vsetky: (n: number) => `Ukázať všetky (${n})`,
    menej: 'Ukázať menej',
    /** Za ním nasleduje adresa. */
    zdroj: 'Zdroj:',
    ziadne: 'V tomto školskom roku už žiadny termín nie je.',
    /** Termíny skúšok máme len pre Slovensko. */
    cesko: 'Termíny maturity a prijímacích skúšok tu máme len pre Slovensko. České zverejňuje ministerstvo:',
  },

  udalosti: {
    nadpis: 'Porady a akcie',
    nova: 'Nová pripomienka:',
    /** Kratší názov na tlačidle, dlhší do pripomienky. */
    druhy: { porada: 'Porada', rada: 'Pedagogická rada', rodicia: 'Rodičovské združenie', akcia: 'Školská akcia', dozor: 'Dozor' },
    sukromie: 'Nepíš sem mená žiakov, známky ani dochádzku. Patria do systému školy.',
    vsetky: 'Všetky pripomienky',
  },

  navrhy: {
    nadpis: 'Čo teraz príde vhod',
    text: 'Návrhy podľa školského roka. Nič sa nevytvorí samo.',
    den: (den: string) => `Pripomenie sa: ${den}`,
    pridat: (co: string) => `Pridať medzi pripomienky: ${co}`,
    nechcem: (co: string) => `Neukazovať: ${co}`,
    skryte: 'Návrh sa už neukáže',
  },

  odkazy: {
    nadpis: 'Odkazy pre učiteľov',
    popis: (n: number) => `${sPoctom(n, 'overený zdroj', 'overené zdroje', 'overených zdrojov')} podľa oblasti`,
    hladat: 'Hľadať v odkazoch',
    vsetko: 'Všetko',
    nic: 'Taký odkaz tu nie je.',
    von: 'Odkazy vedú mimo Poznámkovníka. Sú tu len oficiálne stránky a stránky s otvorenou licenciou.',
    oblasti: { zakony: 'Zákony a pokyny', osnovy: 'Osnovy', hodina: 'Na hodinu', skusky: 'Testy a skúšky', podpora: 'Podpora žiakov', obcan: 'Médiá a etika', financie: 'Financie', digitalne: 'Digitálne', jazyky: 'Cudzie jazyky', rozvoj: 'Pre učiteľa' },
    jazyky: { sk: 'po slovensky', cs: 'po česky', en: 'po anglicky', de: 'po nemecky', fr: 'po francúzsky' },
  },

  /** Odkiaľ údaje sú a dokedy platia. */
  platnost: {
    plati: (rok: string) => `Údaje platia pre školský rok ${rok}.`,
    prazdniny: (den: string) => `Prázdniny sú overené ${den}.`,
    terminy: (den: string) => `Termíny sú overené ${den}.`,
    odkazy: (den: string) => `Odkazy sú overené ${den}.`,
    skontroluj: 'Ministerstvo ich môže zmeniť, pred dôležitým termínom sa pozri na zdroj.',
    skoncil: (rok: string) => `Školský rok ${rok} sa skončil`,
    skoncilText: 'Prázdniny a termíny na nový školský rok prídu s novou verziou aplikácie. Staré tu radšej neukazujeme.',
  },
}

type Tvar<T> = T extends (...a: infer A) => string ? (...a: A) => string : T extends string ? string : { readonly [K in keyof T]: Tvar<T[K]> }
export type TextyUcitela = Tvar<typeof sk>
