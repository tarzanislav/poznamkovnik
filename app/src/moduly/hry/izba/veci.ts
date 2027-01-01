// SPDX-License-Identifier: MPL-2.0
// Zoznam nábytku: rozmery v centimetroch, kam patrí, čo zaberá a čo sa dá naň postaviť. Ako vyzerá, kreslí tvary.ts.
// Mená vecí, dvojpísmenové kódy aj písmená farieb sú v uložených izbách, po vydaní sa nemenia; vec smie len pribudnúť.

import type { RGB } from './siet'

export const FARBY = {
  dub: { k: 'd', f: [212, 166, 112] },
  orech: { k: 'o', f: [138, 88, 58] },
  biela: { k: 'b', f: [244, 241, 234] },
  cierna: { k: 'c', f: [62, 62, 70] },
  siva: { k: 's', f: [156, 160, 166] },
  krem: { k: 'k', f: [236, 222, 198] },
  horcica: { k: 'h', f: [228, 174, 74] },
  tehla: { k: 't', f: [206, 112, 84] },
  ruzova: { k: 'r', f: [234, 168, 172] },
  modra: { k: 'm', f: [98, 138, 180] },
  tyrkys: { k: 'y', f: [98, 174, 170] },
  zelena: { k: 'z', f: [126, 160, 126] },
  fialova: { k: 'f', f: [158, 138, 190] },
  nocna: { k: 'n', f: [58, 78, 118] },
  hneda: { k: 'e', f: [158, 108, 70] },
} as const satisfies Record<string, { readonly k: string; readonly f: RGB }>
export type Farba = keyof typeof FARBY

export const SKUPINY = ['sedenie', 'spanie', 'stoly', 'skrine', 'kuchyna', 'kupelna', 'svetla', 'rastliny', 'koberce', 'stena', 'drobnosti', 'zvierata'] as const
export type Skupina = (typeof SKUPINY)[number]

const DREVO = ['dub', 'orech', 'biela', 'cierna', 'zelena', 'modra'] as const
const LATKA = ['horcica', 'zelena', 'modra', 'tehla', 'ruzova', 'siva'] as const
const LAK = ['biela', 'krem', 'zelena', 'modra', 'tehla', 'cierna'] as const
const PESTRE = ['tehla', 'horcica', 'zelena', 'modra', 'ruzova', 'fialova'] as const
const SRST = ['tehla', 'siva', 'cierna', 'krem', 'hneda'] as const

/** Kváder, ktorý vec zaberá: x od–do, y od–do, z od–do. */
export type Teleso = readonly [number, number, number, number, number, number]
/** Plocha, na ktorú sa dá niečo postaviť: x od–do, y od–do a výška. */
export type Plocha = readonly [number, number, number, number, number]
export interface Vec {
  /** Dve písmená v uloženej izbe. */
  readonly k: string
  readonly s: Skupina
  /** Šírka, hĺbka a výška. */
  readonly r: readonly [number, number, number]
  /** Na zemi medzi ostatnými, naplocho na zemi, na stene, alebo malá vec, ktorá smie stáť aj na nábytku. */
  readonly kde?: 'koberec' | 'stena' | 'male'
  /** Prvá farba je predvolená. */
  readonly f: readonly Farba[]
  readonly t?: readonly Teleso[]
  readonly p?: readonly Plocha[]
  /** Vec na stene: v akej výške visí, keď sa zavesí ťuknutím; dvere stoja na zemi. */
  readonly z?: number
  /** Lampa: miesta svetla [x, y, z], sila, dosah, koľko svetla ide do strán. */
  readonly svetlo?: readonly (readonly [x: number, y: number, z: number, sila: number, dosah: number, bok: number])[]
  /** Okno: sklo [x od, x do, z od, z do]. */
  readonly sklo?: readonly [number, number, number, number]
}

const V = {
  // ── sedenie ──
  stolicka: { k: 'sa', s: 'sedenie', r: [40, 40, 84], f: LATKA, t: [[0, 40, 0, 40, 0, 48], [0, 40, 0, 7, 48, 84]], p: [[0, 40, 7, 40, 50]] },
  kreslo: { k: 'sb', s: 'sedenie', r: [80, 80, 84], f: LATKA, t: [[0, 80, 0, 80, 0, 45], [0, 80, 0, 22, 45, 84], [0, 18, 0, 80, 45, 58], [62, 80, 0, 80, 45, 58]], p: [[18, 62, 24, 80, 45]] },
  pohovka: { k: 'sc', s: 'sedenie', r: [210, 90, 82], f: ['modra', 'zelena', 'horcica', 'tehla', 'ruzova', 'siva'], t: [[0, 210, 0, 90, 0, 45], [0, 210, 0, 22, 45, 82], [0, 18, 0, 90, 45, 58], [192, 210, 0, 90, 45, 58]], p: [[18, 192, 28, 88, 45]] },
  dvojka: { k: 'sd', s: 'sedenie', r: [150, 90, 82], f: ['zelena', 'modra', 'horcica', 'tehla', 'ruzova', 'siva'], t: [[0, 150, 0, 90, 0, 45], [0, 150, 0, 22, 45, 82], [0, 18, 0, 90, 45, 58], [132, 150, 0, 90, 45, 58]], p: [[18, 132, 28, 88, 45]] },
  puf: { k: 'se', s: 'sedenie', r: [50, 50, 38], f: ['krem', ...LATKA.slice(0, 5)], p: [[10, 40, 10, 40, 38]] },
  vak: { k: 'sf', s: 'sedenie', r: [80, 80, 68], f: ['tyrkys', 'horcica', 'fialova', 'tehla', 'modra', 'siva'], t: [[0, 80, 0, 80, 0, 34], [10, 70, 0, 30, 34, 68]], p: [[20, 60, 34, 70, 34]] },
  kancelarska: { k: 'sg', s: 'sedenie', r: [60, 60, 102], f: ['siva', 'modra', 'zelena', 'tehla', 'horcica', 'cierna'], t: [[0, 60, 0, 60, 0, 52], [0, 60, 0, 20, 52, 102]], p: [[10, 50, 22, 52, 52]] },
  barova: { k: 'sh', s: 'sedenie', r: [40, 40, 78], f: ['tehla', 'horcica', 'zelena', 'modra', 'krem', 'cierna'], p: [[10, 30, 10, 30, 78]] },
  hojdacie: { k: 'si', s: 'sedenie', r: [60, 90, 96], f: ['krem', 'zelena', 'tehla', 'horcica', 'modra', 'siva'], t: [[0, 60, 0, 90, 0, 47], [0, 60, 0, 26, 47, 96], [0, 12, 0, 76, 47, 62], [48, 60, 0, 76, 47, 62]], p: [[12, 48, 28, 66, 47]] },
  // ── spanie ──
  postel: { k: 'pa', s: 'spanie', r: [100, 200, 88], f: ['modra', 'ruzova', 'horcica', 'zelena', 'fialova', 'tyrkys'], t: [[0, 100, 0, 200, 0, 53], [0, 100, 0, 10, 53, 88]], p: [[0, 100, 50, 190, 53]] },
  manzelska: { k: 'pb', s: 'spanie', r: [170, 210, 104], f: ['zelena', 'nocna', 'tehla', 'ruzova', 'siva', 'horcica'], t: [[0, 170, 0, 210, 0, 55], [0, 170, 0, 10, 55, 104]], p: [[0, 170, 60, 200, 55]] },
  poschodova: { k: 'pc', s: 'spanie', r: [100, 200, 172], f: ['tyrkys', 'horcica', 'ruzova', 'modra', 'zelena', 'fialova'], t: [[0, 100, 0, 200, 0, 146], [0, 4, 0, 200, 146, 172], [96, 100, 0, 140, 146, 172], [0, 100, 0, 4, 146, 172], [0, 100, 196, 200, 146, 172]], p: [[6, 94, 40, 194, 146]] },
  postielka: { k: 'pd', s: 'spanie', r: [70, 130, 92], f: ['biela', 'dub', 'orech', 'zelena', 'modra', 'ruzova'], t: [[0, 70, 0, 130, 0, 46], [0, 5, 0, 130, 46, 92], [65, 70, 0, 130, 46, 92], [0, 70, 0, 5, 46, 92], [0, 70, 125, 130, 46, 92]], p: [[6, 64, 30, 124, 46]] },
  stan: { k: 'pe', s: 'spanie', r: [120, 120, 168], f: ['horcica', 'ruzova', 'modra', 'zelena', 'tehla', 'siva'], t: [[10, 110, 10, 110, 0, 60], [30, 90, 30, 90, 60, 168]] },
  // ── stoly ──
  stol: { k: 'ta', s: 'stoly', r: [120, 80, 75], f: DREVO, t: [[0, 120, 0, 80, 66, 75], [0, 10, 0, 10, 0, 66], [110, 120, 0, 10, 0, 66], [0, 10, 70, 80, 0, 66], [110, 120, 70, 80, 0, 66]], p: [[0, 120, 0, 80, 75]] },
  okruhly: { k: 'tb', s: 'stoly', r: [100, 100, 75], f: DREVO, t: [[0, 100, 0, 100, 68, 75], [30, 70, 30, 70, 0, 68]], p: [[10, 90, 10, 90, 75]] },
  pisaci: { k: 'tc', s: 'stoly', r: [120, 60, 75], f: DREVO, t: [[0, 120, 0, 60, 66, 75], [80, 120, 0, 60, 0, 66], [0, 6, 0, 60, 0, 66]], p: [[0, 120, 0, 60, 75]] },
  konferencny: { k: 'td', s: 'stoly', r: [100, 60, 42], f: DREVO, p: [[0, 100, 0, 60, 42]] },
  nocny: { k: 'te', s: 'stoly', r: [40, 40, 50], f: DREVO, p: [[0, 40, 0, 40, 50]] },
  prirucny: { k: 'tf', s: 'stoly', r: [40, 40, 54], f: ['dub', 'orech', 'biela', 'cierna', 'tehla', 'zelena'], p: [[0, 40, 0, 40, 54]] },
  // ── skrine a police ──
  skrina: { k: 'ra', s: 'skrine', r: [100, 60, 200], f: DREVO, p: [[0, 100, 0, 60, 200]] },
  komoda: { k: 'rb', s: 'skrine', r: [100, 50, 82], f: DREVO, p: [[0, 100, 0, 50, 82]] },
  kniznica: { k: 'rc', s: 'skrine', r: [80, 30, 200], f: DREVO, p: [[0, 80, 0, 30, 200]] },
  tvskrinka: { k: 'rd', s: 'skrine', r: [160, 40, 46], f: DREVO, p: [[0, 160, 0, 40, 46]] },
  regal: { k: 're', s: 'skrine', r: [80, 40, 80], f: ['biela', 'dub', 'orech', 'zelena', 'modra', 'ruzova'], p: [[0, 80, 0, 40, 80]] },
  truhlica: { k: 'rf', s: 'skrine', r: [80, 50, 46], f: ['horcica', 'ruzova', 'modra', 'zelena', 'biela', 'dub'], p: [[0, 80, 0, 50, 46]] },
  vesiak: { k: 'rg', s: 'skrine', r: [50, 50, 176], f: ['dub', 'orech', 'biela', 'cierna', 'horcica', 'tehla'] },
  // ── kuchyňa ──
  skrinka: { k: 'ka', s: 'kuchyna', r: [60, 60, 90], f: ['zelena', 'modra', 'biela', 'krem', 'nocna', 'dub'], p: [[0, 60, 0, 60, 90]] },
  zasuvky: { k: 'kb', s: 'kuchyna', r: [60, 60, 90], f: ['zelena', 'modra', 'biela', 'krem', 'nocna', 'dub'], p: [[0, 60, 0, 60, 90]] },
  drez: { k: 'kc', s: 'kuchyna', r: [80, 60, 90], f: ['zelena', 'modra', 'biela', 'krem', 'nocna', 'dub'], t: [[0, 80, 0, 60, 0, 90], [28, 50, 10, 32, 90, 124]], p: [[58, 80, 22, 60, 90]] },
  sporak: { k: 'kd', s: 'kuchyna', r: [60, 60, 90], f: ['biela', 'cierna', 'krem', 'tehla', 'zelena', 'modra'], p: [[0, 60, 10, 50, 92]] },
  chladnicka: { k: 'ke', s: 'kuchyna', r: [70, 70, 186], f: ['krem', 'tyrkys', 'tehla', 'biela', 'siva', 'ruzova'], p: [[10, 60, 10, 60, 186]] },
  ostrovcek: { k: 'kf', s: 'kuchyna', r: [140, 80, 90], f: ['zelena', 'modra', 'biela', 'krem', 'nocna', 'dub'], t: [[0, 140, 0, 80, 84, 90], [0, 140, 0, 50, 0, 84]], p: [[0, 140, 0, 80, 90]] },
  horna: { k: 'kg', s: 'kuchyna', kde: 'stena', z: 140, r: [60, 40, 70], f: ['zelena', 'modra', 'biela', 'krem', 'nocna', 'dub'], p: [[0, 60, 0, 40, 70]] },
  digestor: { k: 'kh', s: 'kuchyna', kde: 'stena', z: 160, r: [60, 50, 80], f: ['siva', 'biela', 'cierna', 'krem', 'tehla', 'zelena'] },
  // ── kúpeľňa ──
  vana: { k: 'ba', s: 'kupelna', r: [170, 80, 60], f: ['biela', 'zelena', 'modra', 'ruzova', 'nocna', 'tehla'] },
  sprcha: { k: 'bb', s: 'kupelna', r: [90, 90, 212], f: ['modra', 'zelena', 'ruzova', 'horcica', 'tyrkys', 'siva'] },
  umyvadlo: { k: 'bc', s: 'kupelna', r: [80, 50, 86], f: DREVO, t: [[0, 80, 0, 50, 0, 84], [20, 66, 6, 46, 84, 96], [34, 52, 0, 12, 84, 112]], p: [[0, 20, 0, 50, 84]] },
  wc: { k: 'bd', s: 'kupelna', r: [40, 70, 80], f: ['dub', 'biela', 'orech', 'cierna', 'zelena', 'modra'], t: [[0, 40, 0, 70, 0, 44], [0, 40, 0, 22, 44, 80]] },
  pracka: { k: 'be', s: 'kupelna', r: [60, 60, 86], f: ['biela', 'siva', 'cierna', 'zelena', 'modra', 'ruzova'], p: [[0, 60, 0, 60, 86]] },
  kos: { k: 'bf', s: 'kupelna', r: [40, 40, 58], f: ['dub', 'krem', 'siva', 'hneda', 'zelena', 'ruzova'], p: [[10, 30, 10, 30, 58]] },
  rebrik: { k: 'bg', s: 'kupelna', kde: 'stena', z: 60, r: [50, 10, 120], f: ['tehla', 'horcica', 'zelena', 'modra', 'ruzova', 'krem'] },
  zrkadlo: { k: 'bh', s: 'kupelna', kde: 'stena', z: 120, r: [60, 4, 80], f: ['dub', 'orech', 'cierna', 'biela', 'horcica', 'zelena'] },
  // ── svetlá ──
  stojaca: { k: 'la', s: 'svetla', r: [40, 40, 158], f: ['krem', 'horcica', 'tehla', 'zelena', 'modra', 'ruzova'], svetlo: [[20, 20, 136, 1.55, 440, 0.34]] },
  oblukova: { k: 'lb', s: 'svetla', r: [120, 30, 196], f: ['horcica', 'biela', 'cierna', 'tehla', 'zelena', 'modra'], t: [[80, 120, 0, 30, 0, 196], [0, 120, 0, 30, 150, 196]], svetlo: [[22, 15, 156, 1.7, 430, 0.12]] },
  stolova: { k: 'lc', s: 'svetla', kde: 'male', r: [20, 20, 40], f: ['horcica', 'krem', 'tehla', 'zelena', 'modra', 'ruzova'], svetlo: [[10, 10, 31, 1.15, 330, 0.42]] },
  mesiac: { k: 'ld', s: 'svetla', kde: 'male', r: [20, 20, 24], f: ['krem', 'horcica', 'ruzova', 'modra', 'zelena', 'fialova'], svetlo: [[10, 10, 14, 0.7, 260, 1]] },
  nastenna: { k: 'le', s: 'svetla', kde: 'stena', z: 150, r: [20, 20, 30], f: ['krem', 'horcica', 'tehla', 'zelena', 'cierna', 'biela'], svetlo: [[10, 11, 17, 1.25, 360, 0.22]] },
  retaz: { k: 'lf', s: 'svetla', kde: 'stena', z: 180, r: [160, 6, 40], f: ['krem', 'horcica', 'ruzova', 'modra', 'zelena', 'fialova'], svetlo: [[30, 14, 16, 0.42, 280, 1], [80, 14, 26, 0.3, 240, 1], [130, 14, 16, 0.42, 280, 1]] },
  // ── rastliny ──
  monstera: { k: 'ga', s: 'rastliny', r: [60, 60, 108], f: ['biela', 'tehla', 'horcica', 'modra', 'zelena', 'cierna'], t: [[10, 50, 10, 50, 0, 108]] },
  palma: { k: 'gb', s: 'rastliny', r: [60, 60, 176], f: ['krem', 'tehla', 'biela', 'siva', 'modra', 'cierna'], t: [[10, 50, 10, 50, 0, 176]] },
  fikus: { k: 'gc', s: 'rastliny', r: [60, 60, 158], f: ['tehla', 'biela', 'krem', 'zelena', 'modra', 'cierna'], t: [[10, 50, 10, 50, 0, 158]] },
  kaktus: { k: 'gd', s: 'rastliny', kde: 'male', r: [30, 30, 64], f: ['tehla', 'biela', 'horcica', 'modra', 'ruzova', 'cierna'] },
  sukulent: { k: 'ge', s: 'rastliny', kde: 'male', r: [20, 20, 18], f: ['biela', 'tehla', 'ruzova', 'modra', 'horcica', 'cierna'] },
  kvety: { k: 'gf', s: 'rastliny', kde: 'male', r: [20, 20, 46], f: ['ruzova', 'horcica', 'tehla', 'fialova', 'biela', 'modra'] },
  visiaca: { k: 'gg', s: 'rastliny', kde: 'stena', z: 110, r: [30, 30, 90], f: ['biela', 'tehla', 'horcica', 'modra', 'zelena', 'cierna'] },
  // ── koberce ──
  velky: { k: 'ca', s: 'koberce', kde: 'koberec', r: [200, 140, 2], f: ['tehla', 'modra', 'zelena', 'krem', 'siva', 'nocna'] },
  kruhovy: { k: 'cb', s: 'koberce', kde: 'koberec', r: [160, 160, 2], f: ['horcica', 'ruzova', 'modra', 'zelena', 'krem', 'siva'] },
  huna: { k: 'cc', s: 'koberce', kde: 'koberec', r: [140, 90, 4], f: ['krem', 'siva', 'biela', 'hneda', 'ruzova', 'modra'] },
  behun: { k: 'cd', s: 'koberce', kde: 'koberec', r: [80, 200, 2], f: ['modra', 'tehla', 'zelena', 'siva', 'horcica', 'nocna'] },
  predlozka: { k: 'ce', s: 'koberce', kde: 'koberec', r: [70, 50, 3], f: ['tyrkys', 'krem', 'ruzova', 'modra', 'horcica', 'siva'] },
  duha: { k: 'cf', s: 'koberce', kde: 'koberec', r: [180, 100, 2], f: ['krem', 'biela', 'modra', 'ruzova', 'siva', 'zelena'] },
  // ── na stenu ──
  okno: { k: 'na', s: 'stena', kde: 'stena', z: 90, r: [120, 10, 130], f: ['biela', 'dub', 'orech', 'cierna', 'zelena', 'modra'], sklo: [8, 112, 9, 123] },
  velkeokno: { k: 'nb', s: 'stena', kde: 'stena', z: 50, r: [180, 10, 180], f: ['biela', 'dub', 'orech', 'cierna', 'zelena', 'modra'], sklo: [8, 172, 9, 173] },
  zavesy: { k: 'nc', s: 'stena', kde: 'stena', z: 4, r: [200, 12, 236], f: ['krem', 'horcica', 'zelena', 'modra', 'ruzova', 'nocna'], t: [[0, 40, 0, 12, 0, 236], [160, 200, 0, 12, 0, 236], [40, 160, 0, 12, 226, 236]] },
  dvere: { k: 'nd', s: 'stena', kde: 'stena', z: 0, r: [90, 8, 206], f: ['biela', 'dub', 'orech', 'zelena', 'modra', 'horcica'] },
  obraz: { k: 'ne', s: 'stena', kde: 'stena', z: 140, r: [80, 4, 60], f: ['tehla', 'modra', 'nocna', 'zelena', 'krem', 'ruzova'] },
  plagat: { k: 'nf', s: 'stena', kde: 'stena', z: 130, r: [50, 3, 70], f: ['zelena', 'ruzova', 'krem', 'modra', 'nocna', 'tehla'] },
  trojica: { k: 'ng', s: 'stena', kde: 'stena', z: 140, r: [110, 4, 50], f: ['dub', 'orech', 'cierna', 'biela'] },
  hodiny: { k: 'nh', s: 'stena', kde: 'stena', z: 170, r: [40, 6, 40], f: ['dub', 'cierna', 'horcica', 'tehla', 'zelena', 'modra'] },
  polica: { k: 'ni', s: 'stena', kde: 'stena', z: 130, r: [80, 20, 12], f: DREVO, t: [[0, 80, 0, 20, 0, 12]], p: [[0, 80, 0, 20, 12]] },
  nastenka: { k: 'nj', s: 'stena', kde: 'stena', z: 130, r: [90, 4, 60], f: ['dub', 'orech', 'biela', 'cierna', 'zelena', 'modra'] },
  vlajocky: { k: 'nk', s: 'stena', kde: 'stena', z: 200, r: [160, 3, 30], f: ['horcica', 'ruzova', 'modra', 'zelena'] },
  // ── drobnosti ──
  knihy: { k: 'da', s: 'drobnosti', kde: 'male', r: [30, 20, 14], f: PESTRE, p: [[5, 25, 2, 18, 14]] },
  televizor: { k: 'db', s: 'drobnosti', kde: 'male', r: [110, 20, 70], f: ['cierna', 'biela', 'siva'] },
  pocitac: { k: 'dc', s: 'drobnosti', kde: 'male', r: [60, 30, 46], f: ['cierna', 'biela', 'siva', 'modra'] },
  notebook: { k: 'dd', s: 'drobnosti', kde: 'male', r: [30, 30, 24], f: ['siva', 'modra', 'ruzova', 'cierna'] },
  caj: { k: 'de', s: 'drobnosti', kde: 'male', r: [30, 20, 16], f: ['modra', 'biela', 'tehla', 'zelena', 'ruzova', 'horcica'] },
  ovocie: { k: 'df', s: 'drobnosti', kde: 'male', r: [30, 30, 16], f: ['biela', 'modra', 'zelena', 'dub', 'tehla', 'cierna'] },
  hrniec: { k: 'dg', s: 'drobnosti', kde: 'male', r: [30, 30, 20], f: ['tehla', 'modra', 'horcica', 'zelena', 'siva', 'cierna'] },
  fotka: { k: 'dh', s: 'drobnosti', kde: 'male', r: [20, 10, 24], f: ['dub', 'orech', 'biela', 'cierna', 'horcica', 'ruzova'] },
  vankus: { k: 'di', s: 'drobnosti', kde: 'male', r: [40, 20, 36], f: ['tehla', 'horcica', 'zelena', 'modra', 'ruzova', 'krem'] },
  medved: { k: 'dj', s: 'drobnosti', kde: 'male', r: [30, 30, 40], f: ['hneda', 'krem', 'siva', 'ruzova', 'horcica'] },
  kocky: { k: 'dk', s: 'drobnosti', kde: 'male', r: [30, 20, 20], f: PESTRE },
  lopta: { k: 'dl', s: 'drobnosti', kde: 'male', r: [30, 30, 28], f: PESTRE },
  vlacik: { k: 'dm', s: 'drobnosti', kde: 'male', r: [50, 20, 20], f: PESTRE },
  globus: { k: 'dn', s: 'drobnosti', kde: 'male', r: [20, 20, 34], f: ['dub', 'orech', 'cierna', 'biela'] },
  radio: { k: 'do', s: 'drobnosti', kde: 'male', r: [30, 20, 22], f: ['tehla', 'tyrkys', 'krem', 'horcica', 'zelena', 'modra'] },
  gitara: { k: 'dp', s: 'drobnosti', r: [40, 40, 104], f: ['dub', 'orech', 'tehla', 'cierna', 'modra'] },
  // ── zvieratká ──
  macka: { k: 'za', s: 'zvierata', kde: 'male', r: [20, 30, 36], f: SRST },
  spiaca: { k: 'zb', s: 'zvierata', kde: 'male', r: [40, 40, 16], f: ['siva', 'tehla', 'cierna', 'krem', 'hneda'] },
  pes: { k: 'zc', s: 'zvierata', kde: 'male', r: [30, 50, 54], f: ['hneda', 'krem', 'cierna', 'tehla', 'siva'] },
  zajac: { k: 'zd', s: 'zvierata', kde: 'male', r: [20, 30, 32], f: ['krem', 'siva', 'hneda', 'biela', 'cierna'] },
  akvarium: { k: 'ze', s: 'zvierata', kde: 'male', r: [60, 30, 40], f: ['cierna', 'dub', 'biela', 'orech'], svetlo: [[30, 15, 30, 0.45, 150, 1]] },
  pelech: { k: 'zf', s: 'zvierata', r: [70, 60, 18], f: ['modra', 'tehla', 'zelena', 'krem', 'siva', 'ruzova'], t: [[0, 70, 0, 60, 0, 9], [0, 8, 0, 60, 9, 17], [62, 70, 0, 60, 9, 17], [0, 70, 0, 8, 9, 17], [0, 70, 52, 60, 9, 17]], p: [[10, 60, 10, 50, 9]] },
} as const satisfies Record<string, Vec>

export type IdVeci = keyof typeof V
export const VECI: Readonly<Record<IdVeci, Vec>> = V
export const ID_VECI = Object.keys(V) as readonly IdVeci[]
export const vSkupine = (s: Skupina): readonly IdVeci[] => ID_VECI.filter((i) => VECI[i].s === s)
