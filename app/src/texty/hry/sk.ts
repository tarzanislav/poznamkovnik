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
      obtaznosti: { k12: '12 kariet', k20: '20 kariet', k30: '30 kariet' },
      volby: { sada: { nazov: 'Obrázky', zvierata: 'Zvieratá', jedla: 'Jedlá', symboly: 'Všeličo', skola: 'Škola' } },
    },
    zahradka: { nazov: 'Záhradka', veta: 'Zasaď si rastlinku. Rastie, keď sa doma niečo podarí.', pravidla: ['Kvapku dostaneš za vybavenú pripomienku, nákup, krok výzvy alebo pochvalu.', 'Vylej ju na svoju alebo aj cudziu rastlinku. Nevyliata počká a nič neuschne.', 'Dorastenú rastlinku oberieš do albumu a zasadíš si novú. Z kvapiek všetkých pribúdajú ozdoby.'] },
  },
  had: {
    hore: 'Hore',
    dole: 'Dole',
    vlavo: 'Vľavo',
    vpravo: 'Vpravo',
    zacni: 'Potiahni prstom, kam má ísť',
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
    zakryta: 'zakrytá',
    najdena: 'nájdená',
  },  zahradka: {
    rastliny: { slnecnica: 'Slnečnica', rajciak: 'Rajčiak', jahoda: 'Jahoda', tulipan: 'Tulipány', tekvica: 'Tekvica', jablon: 'Jabloň', levandula: 'Levanduľa', mrkva: 'Mrkva', ruza: 'Ruža' },
    ozdoby: { motyle: 'Motýle', lampas: 'Lampáš', budka: 'Vtáčia búdka', jezko: 'Ježko', lavicka: 'Lavička', strasiak: 'Strašiak', jazierko: 'Jazierko', vcelin: 'Úľ', mostik: 'Mostík', hojdacka: 'Hojdačka', sklenik: 'Skleník' },
    neznama: 'Rastlinka',
    stadia: ['klíčok', 'mladá rastlinka', 'už sa chystá', 'dorastená'],
    zasadit: 'Zasadiť',
    coZasadis: 'Čo si zasadíš?',
    prazdny: 'Tvoj záhon čaká na semienko.',
    potiahni: 'Potiahni krhlu na rastlinku alebo na ňu ťukni.',
    bezKvapky: 'Ďalšia kvapka príde, keď niečo dokončíš.',
    dorastla: 'Dorástla! Môže ísť do albumu.',
    obrat: 'Obrať',
    poliat: 'Poliať',
    poliata: 'Poliate',
    krhla: (n: number) => `Krhla: ${sPoctom(n, 'kvapka', 'kvapky', 'kvapiek')}`,
    zahon: 'voľný záhon',
    slovami: 'Záhrada slovami',
    ako: 'Ako to funguje',
    naPrehlade: 'Riadok na Prehľade',
    album: 'Album',
    albumPrazdny: 'Sem prídu rastlinky, ktoré doma dorastú.',
    starsie: 'Staršie',
    ozdobyNazov: 'Ozdoby',
    ozdobyPrazdne: 'Prvá ozdoba príde po niekoľkých poliatiach.',
    ozdobyDalsie: 'Ďalšie prídu s polievaním.',
    novaOzdoba: (o: string) => `Nová ozdoba: ${o}`,
    postavit: 'Postaviť',
    presunut: 'Presunúť',
    odlozit: 'Odložiť',
    kamChces: 'Potiahni ozdobu, kam chceš.',
    mas: 'Máš kvapku pre záhradku',
    neukazovat: 'Už neukazovať',
  },

}

type Tvar<T> = T extends (...a: infer A) => string ? (...a: A) => string : T extends string ? string : { readonly [K in keyof T]: Tvar<T[K]> }
/** Texty na kartičku a do úvodu hry; čo hra nemá, to v nich nie je. */
export interface TextyHry {
  readonly nazov: string
  readonly veta: string
  readonly pravidla: readonly string[]
  readonly obtaznosti?: Readonly<Record<string, string>>
  readonly volby?: Readonly<Record<string, Readonly<Record<string, string>>>>
  /** Ako sa volá hra jedného hráča, napr. „Proti telefónu“. */
  readonly sam?: string
}
export type TextyHier = Omit<Tvar<typeof sk>, 'hry'> & { readonly hry: Readonly<Record<string, TextyHry>> }
