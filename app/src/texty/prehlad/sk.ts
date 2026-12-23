// SPDX-License-Identifier: MPL-2.0
// Texty Prehľadu. Sú zvlášť, aby sa načítali až s ním; pravidlá sú rovnaké ako v ../sk.ts.

import type { IdSviatku, Krajina } from '@poznamkovnik/jadro'

export const sk = {
  /** Podľa hodiny v zariadení (0–23). */
  pozdrav: (hodina: number) => (hodina >= 5 && hodina < 9 ? 'Dobré ráno' : hodina >= 9 && hodina < 18 ? 'Dobrý deň' : 'Dobrý večer'),
  meniny: (mena: string) => `Meniny: ${mena}`,
  meninyZajtra: (mena: string) => `Zajtra: ${mena}`,
  statny: 'štátny sviatok',
  volno: 'voľno',
  bezVolna: 'bez voľna',
  vybratKrajinu: 'Vybrať krajinu pre sviatky a meniny',

  panely: {
    dnes: 'Dnes',
    po_termine: 'Zmeškané a po termíne',
    moje: 'Pre mňa',
    agenda: 'Najbližších 7 dní',
    nakupy: 'Nákupy',
    pripnute: 'Pripnuté poznámky',
  },
  prazdnaAgenda: 'Na najbližších 7 dní nič nemáš.',
  este: (n: number) => `Ukázať ešte ${n}`,

  zaciatok: {
    nadpis: 'Tu uvidíš, čo je dnes dôležité',
    text: 'Začni tým, čo práve potrebuješ.',
    nakupy: 'Napíš, čo treba kúpiť',
    pripomienky: 'Napíš, čo nechceš zabudnúť',
    poznamky: 'Dôležitú poznámku si pripni a uvidíš ju tu',
    rodina: 'Nakupujte a pripomínajte si spolu',
  },

  uprava: {
    text: 'Platí len pre toto zariadenie.',
    poradie: 'Poradie',
    ukazat: 'Čo ukázať',
    start: 'Otvárať aplikáciu Prehľadom',
    startPopis: 'Uvidíš ho hneď po otvorení.',
    krajina: 'Sviatky a meniny',
    ziadna: 'Neukazovať',
    krajinaPopis: 'Meniny máme pre Slovensko a Česko. Pri Nemecku sú len dni voľna, ktoré platia v celej krajine.',
  },
  krajiny: { SK: 'Slovensko', CZ: 'Česko', DE: 'Nemecko', AT: 'Rakúsko' } satisfies Record<Krajina, string>,

  sviatky: {
    novy_rok: 'Nový rok',
    vznik_sr: 'Nový rok a Deň vzniku Slovenskej republiky',
    obnova_ceskeho_statu: 'Nový rok a Deň obnovy samostatného českého štátu',
    traja_krali: 'Zjavenie Pána (Traja králi)',
    velky_piatok: 'Veľký piatok',
    velkonocny_pondelok: 'Veľkonočný pondelok',
    sviatok_prace: 'Sviatok práce',
    vitazstvo_nad_fasizmom: 'Deň víťazstva nad fašizmom',
    den_vitazstva: 'Deň víťazstva',
    nanebovstupenie: 'Nanebovstúpenie Pána',
    svatodusny_pondelok: 'Svätodušný pondelok',
    bozie_telo: 'Božie telo',
    cyril_a_metod: 'Sviatok svätého Cyrila a Metoda',
    jan_hus: 'Deň upálenia majstra Jana Husa',
    nanebovzatie: 'Nanebovzatie Panny Márie',
    snp: 'Výročie Slovenského národného povstania',
    ustava: 'Deň Ústavy Slovenskej republiky',
    sedembolestna: 'Sedembolestná Panna Mária',
    ceska_statnost: 'Deň českej štátnosti',
    nemecka_jednota: 'Deň nemeckej jednoty',
    rakusky_narodny: 'Rakúsky národný sviatok',
    vznik_csr: 'Deň vzniku samostatného česko-slovenského štátu',
    vsetkych_svatych: 'Sviatok všetkých svätých',
    sloboda_a_demokracia: 'Deň boja za slobodu a demokraciu',
    neposkvrnene_pocatie: 'Nepoškvrnené počatie Panny Márie',
    stedry_den: 'Štedrý deň',
    prvy_vianocny: 'Prvý sviatok vianočný',
    druhy_vianocny: 'Druhý sviatok vianočný',
  } satisfies Record<IdSviatku, string>,
}

type Tvar<T> = T extends (...a: infer A) => string ? (...a: A) => string : T extends string ? string : { readonly [K in keyof T]: Tvar<T[K]> }
export type TextyPrehladu = Tvar<typeof sk>
