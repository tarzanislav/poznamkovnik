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
    dni: 'Dôležité dni',
    pocasie: 'Počasie',
    po_termine: 'Zmeškané a po termíne',
    moje: 'Pre mňa',
    agenda: 'Najbližších 7 dní',
    nakupy: 'Nákupy',
    varime: 'Dnes varíme',
    pripnute: 'Pripnuté poznámky',
    rozpocet: 'Rozpočet',
    napady: 'Nápady',
    skola: 'Prázdniny',
  },
  rozpocet: { ostava: 'Tento mesiac ostáva', minute: 'Tento mesiac minuté' },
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

  pocasie: {
    zapnut: 'Zapnúť počasie',
    /** Pred zapnutím; hovorí presne to, čo služba uvidí. */
    sukromie: 'Predpoveď dáva služba Open-Meteo. Uvidí, ktorú obec si zvolíš, a adresu tvojho internetového pripojenia. Nič iné jej aplikácia nepošle.',
    obec: 'Názov obce',
    hladat: 'Hľadať',
    nic: 'Takú obec sme nenašli. Skontroluj názov.',
    nejde: 'Teraz sa to nedá zistiť. Skontroluj internet a skús to znova.',
    zmenit: 'Zmeniť obec',
    vypnut: 'Vypnúť počasie',
    teraz: 'teraz',
    rozsah: (den: string, noc: string) => `Cez deň ${den}, v noci ${noc}`,
    zrazky: (percent: number) => `Zrážky ${percent} %`,
    stiahnute: (kedy: string) => `Predpoveď: ${kedy}`,
    caka: 'Predpoveď ešte nie je stiahnutá. Potrebuje internet.',
    zdroj: 'Počasie: Open-Meteo.com',
    druhy: {
      jasno: 'jasno', polojasno: 'polojasno', zamracene: 'zamračené', hmla: 'hmla', mrholenie: 'mrholenie', dazd: 'dážď', mrznuci: 'mrznúci dážď', sneh: 'sneženie', prehanky: 'prehánky', burka: 'búrka',
    },
  },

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
