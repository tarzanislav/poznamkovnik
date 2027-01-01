// SPDX-License-Identifier: MPL-2.0
// Texty hier; stiahnu sa až s časťou Hry. Každá hra má v `hry` názov, vetu na kartičku, pravidlá v troch vetách a názvy volieb.

import { sPoctom } from '../mnozne'

export const sk = {
  kategorie: { klasika: 'Klasika', logika: 'Logika', karty: 'Karty', pamat: 'Pamäť a slová', dvaja: 'Pre dvoch', staram: 'Starám sa' },
  uvod: { rozohrate: 'Rozohraté' },
  obal: {
    hrat: 'Hrať',
    novaHra: 'Nová hra',
    pokracovat: 'Pokračovať',
    prestavka: 'Prestávka',
    pravidla: 'Pravidlá',
    obtaznost: 'Obťažnosť',
    zvuk: 'Zvuk',
    hraci: 'Koľkí hráte',
    sam: 'Jeden',
    hrac: (n: number) => `Hráč ${n}`,
    vyhra: 'Výborne!',
    prehra: 'Dobrá hra!',
    najlepsi: (v: string) => `Tvoj najlepší výsledok: ${v}`,
    novyNajlepsi: 'Tvoj nový najlepší výsledok',
    sPomocou: (n: number) => `S pomocou (${n}×), preto sa neporovnáva s najlepším.`,
    esteRaz: 'Ešte raz',
    zmenit: 'Zmeniť hru',
    bodov: (n: number) => sPoctom(n, 'bod', 'body', 'bodov'),
    tahov: (n: number) => sPoctom(n, 'ťah', 'ťahy', 'ťahov'),
    nestiahla: 'Hra sa nestiahla. Skontroluj internet a skús to znova. Raz otvorená hra ide aj bez neho.',
    spadla: 'Túto hru sa nepodarilo otvoriť. Začni novú.',
  },
  /** Slová, ktoré hry používajú spoločne. */
  stol: {
    cas: 'Čas',
    body: 'Body',
    tahy: 'Ťahy',
    vratit: 'Vrátiť',
    pomoc: 'Pomoc',
    zamiesat: 'Zamiešať',
    naTahu: (meno: string) => `Na ťahu: ${meno}`,
    vyhral: (meno: string) => `Víťaz: ${meno}`,
    remiza: 'Remíza',
  },
  hry: {
    had: {
      nazov: 'Had',
      veta: 'Zbieraj ovocie na lúke a rasť.',
      pravidla: ['Hada otáčaš ťahom prsta, šípkami alebo tlačidlami.', 'Za každé ovocie narastie a zrýchli; hviezda je vzácna a dáva najviac bodov.', 'Hra sa skončí, keď had narazí do seba alebo do živého plota.'],
      obtaznosti: { pokojna: 'Pokojná', stredna: 'Stredná', rychla: 'Rýchla' },
      volby: { okraj: { nazov: 'Okraj lúky', plot: 'Živý plot', volny: 'Cez steny' } },
    },
    mahjong: {
      nazov: 'Mahjong',
      veta: 'Hľadaj dvojice a rozober celú stavbu.',
      pravidla: ['Ťukni na dva kamene s rovnakým obrázkom a zmiznú.', 'Kameň sa dá vziať, keď na ňom nič neleží a má voľnú ľavú alebo pravú stranu.', 'Každá stavba sa dá rozobrať celá; keď uviazneš, pomôže Pomoc, Zamiešať alebo Vrátiť.'],
      volby: { stavba: { nazov: 'Stavba', kvet: 'Kvet', srdce: 'Srdce', hrad: 'Hrad', pyramida: 'Pyramída' } },
    },
    sudoku: {
      nazov: 'Sudoku',
      veta: 'Doplň čísla tak, aby sa žiadne neopakovalo.',
      pravidla: ['V každom riadku, stĺpci a ohraničenom poli je každé číslo práve raz.', 'Ťukni na políčko a potom na číslo; s ceruzkou si píšeš malé poznámky.', 'Každé sudoku má jediné riešenie, dá sa vylúštiť bez hádania.'],
      obtaznosti: { deti: 'Detské', lahka: 'Ľahké', stredna: 'Stredné', tazka: 'Ťažké', majster: 'Majster' },
    },
    pexeso: {
      nazov: 'Pexeso',
      veta: 'Otoč dve karty a nájdi rovnaké obrázky.',
      pravidla: ['V jednom ťahu otočíš dve karty.', 'Rovnaké ostanú odkryté a ideš ešte raz, rôzne sa otočia späť.', 'Vyhráva, kto má najviac dvojíc; keď hrá len jeden, rátajú sa ťahy.'],
      obtaznost: 'Koľko kariet',
      obtaznosti: { k12: '12 kariet', k20: '20 kariet', k30: '30 kariet' },
      volby: { sada: { nazov: 'Obrázky', zvierata: 'Zvieratá', jedla: 'Jedlá', symboly: 'Všeličo', skola: 'Škola' } },
    },
    dielna: {
      nazov: 'Dielňa',
      veta: 'Postav stroj a dostaň loptičku do košíka.',
      pravidla: ['Súčiastky z poličky potiahni na stenu, ťuknutím sa otočia.', 'Pustiť spustí stroj, Zastaviť vráti všetko na miesto. Skúšaj, koľko chceš.', 'Keď loptička dopadne do košíka, otvorí sa ďalší level.'],
    },
  },
  had: {
    hore: 'Hore',
    dole: 'Dole',
    vlavo: 'Vľavo',
    vpravo: 'Vpravo',
    zacni: 'Potiahni prstom, kam má ísť',
    zacniSipkami: 'Vyraz šípkami na klávesnici',
    dlzka: 'Dĺžka',
    plocha: 'Lúka s hadom. Ovláda sa šípkami.',
    prehra: 'Had si zdriemol',
  },
  mahjong: {
    ostava: 'Ostáva',
    ziadnaDvojica: 'Žiadna voľná dvojica už nie je. Zamiešaj kamene.',
    kamen: (obraz: string) => `Kameň ${obraz}`,
    zakryty: 'zakrytý',
    dvojic: (n: number) => sPoctom(n, 'dvojica', 'dvojice', 'dvojíc'),
  },
  sudoku: {
    ceruzka: 'Ceruzka',
    zmazat: 'Zmazať',
    kontrola: 'Kontrola',
    policko: (riadok: number, stlpec: number) => `Riadok ${riadok}, stĺpec ${stlpec}`,
    prazdne: 'prázdne',
    zadane: 'zadané',
    chyba: 'nesedí',
    cislice: 'Čísla',
  },
  pexeso: {
    dvojice: 'Dvojice',
    karta: (n: number) => `Karta ${n}`,
    obrazok: (n: number) => `obrázok ${n}`,
    zakryta: 'zakrytá',
    najdena: 'nájdená',
  },
  dielna: {
    levely: 'Levely',
    level: (n: number) => `Level ${n}`,
    hotovych: (n: number, z: number) => `Hotové ${n} z ${z}`,
    hotovy: 'hotový',
    zamknuty: 'zamknutý',
    volna: 'Voľná dielňa',
    volnaVeta: 'Všetky súčiastky a žiadna úloha',
    mapa: 'Späť na levely',
    pustit: 'Pustiť',
    zastavit: 'Zastaviť',
    pomoc: 'Pomoc',
    otocit: 'Otočiť',
    vyprazdnit: 'Zmazať',
    zacni: 'Potiahni súčiastku na stenu',
    skoro: 'Ešte nie. Posuň niečo a skús to znova.',
    sedi: 'Všetko je na mieste, pusti loptičku',
    nezmesti: 'Sem sa nezmestí',
    hotovo: 'Ide to!',
    menej: 'Stačilo ti menej súčiastok, než sme čakali. Paráda!',
    vsetky: 'Všetky stroje idú. Vo voľnej dielni si postav vlastný.',
    dalsi: 'Ďalší level',
    polozene: (nazov: string, uhol: number) => `${nazov}, otočenie ${uhol}°`,
    vratene: (nazov: string) => `${nazov} je späť v poličke`,
    ostava: (nazov: string, n: number) => `${nazov}, ostáva ${n}`,
    lopta: 'Loptička',
    kosik: 'Košík',
    plocha: 'Stena dielne. Súčiastky vyberá Tab, posúvajú šípky, otáča R, vracia Delete, spúšťa medzerník.',
    policka: 'Polička so súčiastkami',
    suciastky: { rampa: 'Rampa', pruzina: 'Pružina', trampolina: 'Trampolína', pas: 'Pás', vetrak: 'Vetrák', domino: 'Domino', hojdacka: 'Hojdačka', balonik: 'Balónik', tlacidlo: 'Tlačidlo' },
    rady: {
      rampa: 'Po rampe sa loptička skotúľa. Ťukni na ňu a otočí sa.',
      pruzina: 'Pružina vystrelí loptičku tam, kam je otočená.',
      trampolina: 'Trampolína loptičku odrazí skoro tak vysoko, odkiaľ spadla.',
      pas: 'Pás ju odvezie na svoj koniec. Ťuknutím zmení smer.',
      vetrak: 'Vetrák fúka pred seba. Cez stenu neprefúkne.',
      domino: 'Keď do domina niečo drgne, popadá a potlačí ďalej.',
      hojdacka: 'Na jeden koniec hojdačky loptička, na druhý závažie.',
      balonik: 'Balónik stúpa a stlačí, čo mu príde do cesty.',
      tlacidlo: 'Kábel od tlačidla ukazuje, čo zapne alebo otvorí.',
    },
  },
}

type Tvar<T> = T extends (...a: infer A) => string ? (...a: A) => string : T extends string ? string : { readonly [K in keyof T]: Tvar<T[K]> }
/** Texty na kartičku a do úvodu hry; čo hra nemá, to v nich nie je. */
export interface TextyHry {
  readonly nazov: string
  readonly veta: string
  readonly pravidla: readonly string[]
  /** Vlastný nadpis nad možnosťami obťažnosti. */
  readonly obtaznost?: string
  readonly obtaznosti?: Readonly<Record<string, string>>
  readonly volby?: Readonly<Record<string, Readonly<Record<string, string>>>>
  /** Ako sa volá hra jedného hráča, napr. „Proti telefónu“. */
  readonly sam?: string
}
export type TextyHier = Omit<Tvar<typeof sk>, 'hry'> & { readonly hry: Readonly<Record<string, TextyHry>> }
