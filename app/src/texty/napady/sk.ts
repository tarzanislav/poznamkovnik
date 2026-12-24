// SPDX-License-Identifier: MPL-2.0
// Texty Nápadov, rýchleho zápisu a diktovania. Sú zvlášť, aby sa načítali až s nimi; pravidlá sú rovnaké ako v ../sk.ts.

import { sPoctom } from '../mnozne'

export const sk = {
  /** Obrazovka to hovorí stále. */
  lenTy: 'Vidíš to len ty. Rodina tvoje nápady neuvidí.',
  stavy: { novy: 'Nové', rozpracovany: 'Rozpracované', hotovy: 'Hotové' },
  prazdne: {
    nadpis: 'Čo ti práve napadlo?',
    text: 'Napíš to jednou vetou. Názov ani zošit netreba.',
    novy: 'Nič nové tu nečaká.',
    rozpracovany: 'Keď sa do niektorého nápadu pustíš, nájdeš ho tu.',
    hotovy: 'Čo dokončíš, ostane tu na pamiatku.',
  },
  zapis: {
    pole: 'Nový nápad',
    priklad: 'Záhradka na balkóne',
    podobne: 'Niečo podobné už máš',
    pridany: 'Nápad je zapísaný',
  },

  okno: {
    nadpis: 'Nápad',
    text: 'Čo ti napadlo',
    chybaText: 'Napíš aspoň jedno slovo.',
    stav: 'Ako je na tom',
    pripomen: 'Pripomeniem ti',
    tyzden: 'O týždeň',
    mesiac: 'O mesiac',
    prazdniny: 'Na prázdniny',
    zapisany: (kedy: string) => `Zapísané ${kedy}`,
    rozpracovat: 'Rozpracovať v poznámke',
    poznamka: 'Otvoriť poznámku',
    zahodit: 'Zahodiť',
    zahodeny: 'Nápad je v koši',
    vPoznamke: 'Z nápadu je poznámka',
  },

  prezretie: {
    nadpis: 'Čo ti tento týždeň napadlo',
    caka: (n: number) => `${sPoctom(n, 'nový nápad', 'nové nápady', 'nových nápadov')} na prezretie`,
    ponechat: 'Ponechať',
    rozpracovat: 'Rozpracovať',
    zahodit: 'Zahodiť',
    /** Čítačka: ktorého nápadu sa tlačidlo týka. */
    pre: (co: string, text: string) => `${co}: ${text}`,
    neskor: 'Teraz nie',
    prezriet: 'Prezrieť',
  },

  spomienka: {
    nadpis: 'Pamätáš si?',
    zavriet: 'Dnes už neukazovať',
    prepinac: 'Pripomínať staršie nápady',
    prepinacPopis: 'Prehľad občas ukáže jeden starší nápad, najviac raz za deň.',
  },

  rychly: {
    kam: 'Kam to patrí',
    ciele: { poznamka: 'Poznámka', pripomienka: 'Pripomienka', nakup: 'Nákup', napad: 'Nápad', den: 'Dôležitý deň', vydavok: 'Výdavok' },
    veci: (n: number) => sPoctom(n, 'vec', 'veci', 'vecí'),
    doplnit: 'Doplniť do poznámky',
    doplnitKam: 'Text pribudne na konci poznámky, ktorú vyberieš.',
    doplnene: (nazov: string) => `Doplnené na koniec: ${nazov}`,
    ziadna: 'Takú poznámku sme nenašli. Skús iné slovo.',
  },

  diktovanie: {
    tlacidlo: 'Diktovať',
    iphone: 'Ťukni na mikrofón dole na klávesnici.',
    android: 'Ťukni na mikrofón na klávesnici telefónu.',
    windows: 'Stlač naraz klávesy Windows a H.',
    mac: 'V ponuke Úpravy zvoľ „Spustiť diktovanie“.',
    /** Vždy za návodom. Poznámkovník o ceste zvuku nerozhoduje, preto ju ani nesľubuje. */
    spracuje: 'Reč spracuje zariadenie podľa svojich nastavení, možno aj cez internet. Poznámkovník zvuk nedostane.',
    prepinac: 'Tlačidlo na diktovanie',
    prepinacPopis: 'Pri rýchlom zápise a nápadoch ukáže, kde je mikrofón. Platí pre toto zariadenie.',
  },
}

type Tvar<T> = T extends (...a: infer A) => string ? (...a: A) => string : T extends string ? string : { readonly [K in keyof T]: Tvar<T[K]> }
export type TextyNapadov = Tvar<typeof sk>
