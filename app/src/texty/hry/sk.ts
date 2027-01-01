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
    sach: {
      nazov: 'Šach',
      veta: 'Kráľovská hra proti počítaču alebo vo dvojici.',
      pravidla: ['Ťukni na figúrku a potom na políčko, alebo ju tam potiahni; guľôčky ukážu, kam môže.', 'Kto súperovmu kráľovi nenechá únik, dal mat a vyhral.', 'Pešiak na konci dosky sa zmení na inú figúrku.', 'Pri rošáde potiahni kráľa o dve políčka k veži.', 'Pat, trikrát rovnaká pozícia alebo 50 ťahov bez brania a bez pešiaka je remíza.'],
      sam: 'Proti počítaču',
      obtaznosti: { lahka: 'Ľahká', stredna: 'Stredná', tazka: 'Ťažká' },
      volby: { farba: { nazov: 'Hráš s figúrkami', biela: 'Biele, začínaš', cierna: 'Hnedé' } },
    },
    pasians: {
      nazov: 'Pasians',
      veta: 'Pokojná hra s kartami. Každé rozdanie sa dá vyhrať.',
      pravidla: ['V stĺpcoch ukladaj karty od vyššej po nižšiu, striedavo červené a čierne.', 'Hore zbieraj každú farbu zvlášť, od esa po kráľa.', 'Na prázdny stĺpec patrí len kráľ.', 'Karta po ťuknutí skočí na najlepšie miesto, alebo ju potiahni sám.', 'Keď nič nejde, ťukni na zásobu vľavo hore.'],
      volby: { tahanie: { nazov: 'Zo zásoby', jedna: 'Po jednej karte', tri: 'Po troch' } },
    },
    pavuk: {
      nazov: 'Pavúk',
      veta: 'Desať stĺpcov, dva balíčky a osem radov od kráľa po eso.',
      pravidla: ['Kartu polož na kartu o jednu vyššiu, farba nerozhoduje.', 'Naraz sa dá presunúť len rad rovnakej farby.', 'Celý rad od kráľa po eso v jednej farbe sa odloží sám.', 'Ťuknutím na zásobu pridáš kartu na každý stĺpec; žiadny pritom nesmie byť prázdny.'],
      volby: { farby: { nazov: 'Koľko farieb', jedna: 'Jedna', dve: 'Dve', styri: 'Štyri' } },
    },
    volne: {
      nazov: 'Voľné polia',
      veta: 'Všetky karty vidíš od začiatku, rozhoduje len premýšľanie.',
      pravidla: ['V stĺpcoch ukladaj karty nadol, striedavo červené a čierne.', 'Na štyri voľné polia vľavo hore si môžeš odložiť po jednej karte.', 'Vpravo hore zbieraj každú farbu od esa po kráľa.', 'Čím viac voľných polí a prázdnych stĺpcov, tým dlhší rad presunieš naraz.'],
    },
    dama: {
      nazov: 'Dáma',
      veta: 'Skáč po uhlopriečkach a premeň kameň na dámu.',
      pravidla: ['Kameň ide po tmavých políčkach šikmo dopredu o jedno, súpera berie preskočením.', 'Keď sa dá brať, brať musíš; kto môže ďalej, skáče ďalej.', 'Kameň na konci dosky sa zmení na dámu a tá lieta po celej uhlopriečke.', 'Keď môže brať dáma aj kameň, berie dáma.', 'Kto nemá kameň alebo ťah, prehral.'],
      sam: 'Proti počítaču',
      obtaznosti: { lahka: 'Ľahká', stredna: 'Stredná', tazka: 'Ťažká' },
      volby: { farba: { nazov: 'Hráš s kameňmi', svetla: 'Svetlé, začínaš', tmava: 'Tmavé' } },
    },
    piskvorky: {
      nazov: 'Piškvorky',
      veta: 'Päť v rade na štvorčekovom papieri.',
      pravidla: ['Striedate sa: jeden kreslí krížiky, druhý krúžky.', 'Vyhráva, kto má prvý päť znakov za sebou vodorovne, zvislo alebo šikmo.', 'Prst najprv ukáže políčko, znak sa nakreslí, až keď ho zdvihneš.'],
      sam: 'Proti počítaču',
      obtaznosti: { lahka: 'Ľahká', stredna: 'Stredná', tazka: 'Ťažká' },
      volby: { zacina: { nazov: 'Kto začína', ja: 'Ja', pocitac: 'Počítač' }, velkost: { nazov: 'Papier', velka: 'Veľký 15 × 15', mala: 'Malý 10 × 10' } },
    },
    styri: {
      nazov: 'Štyri v rade',
      veta: 'Kotúčiky padajú do steny a hľadajú štvoricu.',
      pravidla: ['Ťukni na stĺpec a tvoj kotúčik doň spadne.', 'Vyhráva, kto má prvý štyri svoje za sebou vodorovne, zvislo alebo šikmo.', 'Mysli aj na súpera: každý kotúčik mu otvorí ďalšie miesto.'],
      sam: 'Proti počítaču',
      obtaznosti: { lahka: 'Ľahká', stredna: 'Stredná', tazka: 'Ťažká' },
      volby: { zacina: { nazov: 'Kto začína', ja: 'Ja', pocitac: 'Počítač' } },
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
  sach: {
    pocitac: 'Počítač',
    doska: 'Šachovnica. Šípkami sa hýbeš po políčkach, Enter vyberie.',
    biela: 'biely',
    cierna: 'hnedý',
    figury: { pesiak: 'pešiak', jazdec: 'jazdec', strelec: 'strelec', veza: 'veža', dama: 'dáma', kral: 'kráľ' },
    mozno: 'sem môžeš',
    otocit: 'Otočiť',
    premena: 'Na čo sa pešiak zmení?',
    mat: 'Šach mat!',
    vyhralSi: 'Kráľ nemá kam ujsť. Pekná partia!',
    vyhralPocitac: 'Tentoraz vyhral počítač. Skús to znova.',
    remizy: { pat: 'Pat: kráľ nie je v šachu, ale nemá kam ísť.', opakovanie: 'Trikrát tá istá pozícia.', patdesiat: '50 ťahov bez brania a bez pešiaka.', figury: 'Na mat už nie je dosť figúrok.' },
    zobrate: (n: number) => `Zobraté figúrky: ${n}`,
  },
  karty: {
    figury: { A: 'eso', J: 'dolník', Q: 'dáma', K: 'kráľ' },
    farby: { f0: 'srdcia', f1: 'káry', f2: 'kríže', f3: 'piky' },
    zasoba: (n: number) => `Zásoba, kariet: ${n}`,
    nietTahu: 'Žiadny ťah už nevidím. Vráť pár ťahov alebo začni novú hru.',
    prazdnyStlpec: 'Najprv polož kartu na každý prázdny stĺpec.',
    dolozit: 'Doložiť',
  },
  dama: {
    doska: 'Doska na dámu. Šípkami sa hýbeš po políčkach, Enter vyberie.',
    svetly: 'svetlý',
    tmavy: 'tmavý',
    kamen: 'kameň',
    dama: 'dáma',
    musiBrat: 'Musíš brať',
    bezTahu: 'Súper už nemá kam ťahať.',
    bezKamenov: 'Všetky kamene sú preč.',
    remizy: { opakovanie: 'Trikrát tá istá pozícia.', bezBrania: '20 ťahov bez brania a bez ťahu kameňom.' },
  },
  rady: {
    papier: 'Štvorčekový papier. Šípkami sa hýbeš, Enter nakreslí znak.',
    stena: 'Stena s kotúčikmi. Šípkami vyberieš stĺpec, Enter pustí kotúčik.',
    pole: (r: number, s: number) => `Riadok ${r}, stĺpec ${s}`,
    stlpec: (n: number) => `Stĺpec ${n}`,
    krizik: 'krížik',
    kruzok: 'krúžok',
    zlty: 'žltý',
    cerveny: 'červený',
    plno: 'Všetko je plné a nikto nevyhral.',
    pat: 'Päť v rade!',
    styri: 'Štyri v rade!',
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
