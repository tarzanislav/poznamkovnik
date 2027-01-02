// SPDX-License-Identifier: MPL-2.0
// Údaje a pravidlá Historika bez kreslenia: zastávky Rieky času, udalosti na zoradenie a výjavy. Roky sú tu, slová v obsahu.
// Záporný rok je pred naším letopočtom. Id zastávok, vecí, udalostí a kôl sa po vydaní nemenia, sú v zbierke a v postupe.

import { nahodaZo, type Nahoda, zamiesaj } from '../nahoda'
import type { MenoVeci } from './predmety'

export type Obdobie = 'jar' | 'leto' | 'jesen' | 'zima'
export interface Umiestnenie {
  readonly vec: MenoVeci
  readonly x: number
  readonly y?: number
  readonly k?: number
  readonly otoc?: boolean
  /** O koľko je zlatá bodka vedľa stredu. */
  readonly bod?: number
  /** Dá sa naň ťuknúť; v obsahu má názov a vetu. */
  readonly id?: string
}
export interface Zastavka {
  readonly id: string
  readonly rok: number
  readonly obdobie: Obdobie
  /** Ťažké obdobie: bez iskier, bez radostného zvuku. */
  readonly ticha?: boolean
  readonly lod: MenoVeci
  readonly veci: readonly Umiestnenie[]
}
const t = (vec: MenoVeci, x: number, y = 0, k = 1): Umiestnenie => ({ vec, x, y, k, id: vec })
const o = (vec: MenoVeci, x: number, y = 0, k = 1, otoc = false): Umiestnenie => ({ vec, x, y, k, otoc })

export const ZASTAVKY: readonly Zastavka[] = [
  { id: 'kelti', rok: -100, obdobie: 'leto', lod: 'lod1', veci: [t('brana', -98, -8), o('keltdom', 122, -8), o('pec', 26, 2), o('kelt', -88, 24), t('biatec', -22, 30), t('hrnciar', 64, 28)] },
  { id: 'samo', rok: 623, obdobie: 'jesen', lod: 'lod1', veci: [o('zemnica', -206, -16, 0.8), t('zemnica', -116, -2), o('ohnisko', -52, 22), o('slovanka', -92, 28), t('samo', -8, 28), o('voz', 96, 14), t('slovan', 196, 26)] },
  { id: 'morava', rok: 863, obdobie: 'jar', lod: 'lod1', veci: [o('brana', 176, -14, 0.86), t('kostolik', -92, -4), t('solunski', -6, 28), t('svatopluk', 66, 24), t('gombik', 116, 32)] },
  { id: 'hrady', rok: 1241, obdobie: 'leto', lod: 'lod2', veci: [t('hrad', -84, -10), o('jazdec', -134, 30, 0.86), t('listina', -22, 32), o('panistredovek', 32, 28), t('mesto', 124, -4)] },
  { id: 'karol', rok: 1348, obdobie: 'leto', lod: 'lod2', veci: [o('mesto', 92, -26, 0.9), o('rotunda', -192, -18, 0.9), t('karol', -44, 9), t('ucenec', 62, 9), t('most', 20, 44), o('panistredovek', 206, 30)] },
  { id: 'husiti', rok: 1419, obdobie: 'jesen', ticha: true, lod: 'lod2', veci: [o('rotunda', -182, -14), t('kazatel', -98, 10), o('panistredovek', -152, 30), o('remeselnik', -46, 30, 1, true), t('kalich', 10, 10), t('husvoz', 98, 24), o('sedliakstary', 200, 26)] },
  { id: 'pevnosti', rok: 1563, obdobie: 'leto', lod: 'lod2', veci: [{ ...t('dommartin', -80, -8), bod: -51 }, o('panistredovek', -92, 30), o('delo', -22, 32), t('bastion', 116, 8, 0.84), t('vartovka', 234, -2)] },
  { id: 'bane', rok: 1627, obdobie: 'zima', lod: 'plt', veci: [t('gapel', -92, -4), o('zvonica', 182, -14, 0.9), t('banik', 22, 26), o('vozik', 68, 30), t('dukat', 122, 32)] },
  { id: 'terezia', rok: 1774, obdobie: 'jar', lod: 'plt', veci: [t('skola', -88, -6), o('ucitel', -138, 26), o('ziak', -100, 32), o('ziacka', -66, 34), t('cisarovna', -2, 28), t('zemiaky', 58, 32), o('koc', 176, 16)] },
  { id: 'obrodenie', rok: 1843, obdobie: 'leto', lod: 'plt', veci: [o('drevenica', 154, -8), o('lipa', -76, -6), o('panidedina', -112, 28), t('stur', -42, 26), t('slovnik', 24, 32), t('sedliak', 100, 26)] },
  { id: 'para', rok: 1872, obdobie: 'jesen', lod: 'parnik', veci: [o('tovaren', -122, -14), t('divadlo', 132, -10), t('vlak', -52, 26), t('vystahovalec', 118, 32), o('pani1900', 176, 30), o('pan1900', 212, 30)] },
  { id: 'republika', rok: 1918, obdobie: 'jesen', lod: 'parnik', veci: [o('radnica', -96, -10), t('vlajka1918', 20, 4), o('pan1918', -124, 28), o('robotnik', -78, 32), o('chlapec1918', -40, 34), t('dvojplosnik', 90, -176), t('urna', 76, 32), o('zena1918', 122, 30), o('elektricka', 214, 4)] },
  { id: 'vojna', rok: 1944, obdobie: 'zima', ticha: true, lod: 'lod1', veci: [t('zemlanka', -96, -4), o('partizan', -150, 26), t('kamen', -4, 28), o('zena1944', 62, 30), t('zvonica', 122, -6)] },
  { id: 'osmasedem', rok: 1968, obdobie: 'leto', ticha: true, lod: 'parnik', veci: [t('panelak', -90, -10), o('zena1968', -126, 30), o('muz1968', -86, 32), t('tank', 20, 26), t('plot', 186, 0)] },
  { id: 'november', rok: 1989, obdobie: 'jesen', lod: 'clnok', veci: [o('radnica', -92, -12), o('student89', -142, 28), t('kluce', -96, 32), o('dedo89', -50, 28), t('sviecky', 12, 32), t('zavora', 116, 4)] },
  { id: 'dvastaty', rok: 1993, obdobie: 'zima', lod: 'clnok', veci: [o('hrady', 0, -16), t('vlajkacz', -98, 12), o('cestovatelka', -58, 30), t('ustava', 0, 34), o('moderny', 60, 30), t('vlajkask', 92, 12)] },
  { id: 'europa', rok: 2004, obdobie: 'jar', lod: 'clnok', veci: [t('vlajkaeu', -128, 2), t('euro', -116, 34), o('cestovatel', -74, 30), t('mosteu', 78, 46), o('moderny', 244, 30), o('cestovatelka', 286, 32)] },
]
export const kluc = (z: Zastavka, u: Umiestnenie): string => `${z.id}-${u.id}`
export const OBJAVY: readonly string[] = ZASTAVKY.flatMap((z) => z.veci.filter((v) => v.id).map((v) => kluc(z, v)))

/** Rok na počítadle medzi zastávkami; pri zastávke chvíľu stojí. `p` je poloha, 0 je prvá zastávka. */
export function rokNaRieke(p: number): number {
  const i = Math.max(0, Math.min(ZASTAVKY.length - 1, Math.floor(p)))
  const a = ZASTAVKY[i]!.rok
  const b = ZASTAVKY[Math.min(ZASTAVKY.length - 1, i + 1)]!.rok
  const f = Math.max(0, Math.min(1, (p - i - 0.28) / 0.44))
  return Math.round(a + (b - a) * f)
}

// ── Zoraď dejiny ──
export interface Udalost {
  readonly id: string
  readonly rok: number
  /** Rok je len približný. */
  readonly asi?: boolean
  readonly ticha?: boolean
  readonly kresba: MenoVeci
  readonly farba: string
  readonly vynalez?: boolean
}
const u = (id: string, rok: number, kresba: MenoVeci, farba: string, navyse: Partial<Udalost> = {}): Udalost => ({ id, rok, kresba, farba, ...navyse })
const V = { vynalez: true } as const
export const UDALOSTI: readonly Udalost[] = [
  u('biatec', -60, 'biatec', '#d8c08a', { asi: true }),
  u('laugaricio', 179, 'rimskaskala', '#a8c48c'),
  u('samo', 623, 'samo', '#e0a86c', { asi: true }),
  u('morava', 833, 'brana', '#a8c48c', { asi: true }),
  u('solunski', 863, 'solunski', '#f0cf8a'),
  u('biskupstvo', 973, 'rotunda', '#b4cfe0'),
  u('stefan', 1000, 'korunka', '#d9a8b4', { asi: true }),
  u('zobor', 1111, 'listinastara', '#c4b48c'),
  u('bula', 1212, 'listina', '#e0bf6c'),
  u('trnava', 1238, 'mesto', '#b4cfe0'),
  u('tatari', 1241, 'hrad', '#a8c48c', { ticha: true }),
  u('kremnica', 1328, 'dukat', '#8fa8bc'),
  u('univerzita', 1348, 'ucenec', '#e0a88c'),
  u('most', 1357, 'most', '#9cc8d8'),
  u('tabor', 1420, 'husvoz', '#d8c08a'),
  u('tlac', 1455, 'lis', '#d0b49c', { ...V, asi: true }),
  u('istropolitana', 1467, 'kniznica', '#a8b8dc'),
  u('kolumbus', 1492, 'karavela', '#9cc8d8'),
  u('mohac', 1526, 'bastion', '#c4b48c', { ticha: true }),
  u('korunovacia', 1563, 'dommartin', '#b4cfe0'),
  u('defenestracia', 1618, 'oknohradu', '#c4a8a0', { ticha: true }),
  u('prach', 1627, 'banik', '#a8acb8'),
  u('trnavska', 1635, 'kostolik', '#b8d0a0'),
  u('orbis', 1658, 'orbis', '#e0c48c', V),
  u('terezia', 1740, 'cisarovna', '#e0b4bc'),
  u('akademia', 1762, 'vozik', '#b8b0a0'),
  u('skola', 1774, 'skola', '#a8c48c'),
  u('tolerancia', 1781, 'zvonica', '#b4cfe0'),
  u('bernolak', 1787, 'bernolak', '#d8c08a'),
  u('stur', 1843, 'stur', '#a8c48c'),
  u('poddanstvo', 1848, 'sedliak', '#e8cf8a'),
  u('matica', 1863, 'matica', '#b8d0a0'),
  u('kosicka', 1872, 'vlak', '#b4cfe0'),
  u('telefon', 1876, 'telefonstary', '#e0b48c', V),
  u('ziarovka', 1879, 'ziarovka', '#7c88a8', V),
  u('divadlo', 1883, 'divadlo', '#a8b8dc'),
  u('auto', 1886, 'auto1886', '#c4c8b0', V),
  u('lietadlo', 1903, 'dvojplosnik', '#9cc8e0', V),
  u('padak', 1914, 'padak', '#8fbcd8', V),
  u('republika', 1918, 'vlajka1918', '#a8c8e0'),
  u('volby', 1920, 'urna', '#d8b4a0'),
  u('rozhlas', 1923, 'mikrofon', '#d8a88c', V),
  u('snp', 1944, 'zemlanka', '#a8b4c8', { ticha: true }),
  u('mier', 1945, 'zvonica', '#b8c8d8', { ticha: true }),
  u('februar', 1948, 'noviny', '#b8b4b0', { ticha: true }),
  u('televizia', 1953, 'televizor', '#d8c4a0', V),
  u('gagarin', 1961, 'raketa', '#4f6294', V),
  u('august', 1968, 'tank', '#b0b4ac', { ticha: true }),
  u('mesiac', 1969, 'modul', '#3a4674', V),
  u('kozmonaut', 1978, 'druzica', '#3f5488'),
  u('november', 1989, 'kluceznak', '#a8b8dc'),
  u('vznik', 1993, 'ustava', '#a8c8e0'),
  u('unia', 2004, 'vlajkaeu', '#c4d8b0'),
  u('schengen', 2007, 'zavora', '#b8d0a0'),
  u('euro', 2009, 'euro', '#8fa8c8'),
]
export interface Kolo {
  readonly id: string
  readonly pocet: number
  /** Najmenej toľko rokov je medzi kartami. */
  readonly rozostup: number
  readonly patri: (x: Udalost) => boolean
}
const medzi = (a: number, b: number) => (x: Udalost) => x.rok >= a && x.rok <= b && !(x.vynalez && x.id !== 'orbis')
export const KOLA: readonly Kolo[] = [
  { id: 'kroky', pocet: 5, rozostup: 130, patri: (x) => !x.ticha },
  { id: 'kniezata', pocet: 6, rozostup: 25, patri: medzi(-100, 1357) },
  { id: 'mesta', pocet: 6, rozostup: 18, patri: (x) => medzi(1212, 1774)(x) || x.id === 'tlac' || x.id === 'kolumbus' },
  { id: 'reci', pocet: 7, rozostup: 6, patri: medzi(1635, 1920) },
  { id: 'veci', pocet: 7, rozostup: 3, patri: (x) => x.vynalez === true },
  { id: 'storocie', pocet: 7, rozostup: 3, patri: (x) => x.rok >= 1903 },
  { id: 'vsetko', pocet: 10, rozostup: 5, patri: () => true },
]
export const ZIVOTY = 3

/** Vylosuje karty kola tak, aby medzi nimi bol rozostup; prvá už leží na osi. */
export function rozdaj(k: Kolo, r: Nahoda): readonly Udalost[] {
  const zasoba = UDALOSTI.filter(k.patri)
  for (let pokus = 0; pokus < 400; pokus++) {
    const ruka: Udalost[] = []
    for (const x of zamiesaj(zasoba, r)) if (ruka.length < k.pocet && ruka.every((y) => Math.abs(y.rok - x.rok) >= k.rozostup)) ruka.push(x)
    if (ruka.length === k.pocet) return ruka
  }
  return zamiesaj(zasoba, nahodaZo(1)).slice(0, k.pocet)
}
/** Balíček hry bez konca: najprv ľahké rozostupy, potom čokoľvek; dva rovnaké roky v ňom nie sú. */
export const rozdajVsetko = (r: Nahoda): readonly Udalost[] => zamiesaj(UDALOSTI, r)
export const jeSpravne = (os: readonly Udalost[], i: number, x: Udalost): boolean => (i === 0 || os[i - 1]!.rok <= x.rok) && (i === os.length || x.rok <= os[i]!.rok)
export const spravneMiesto = (os: readonly Udalost[], x: Udalost): number => {
  const i = os.findIndex((y) => y.rok > x.rok)
  return i < 0 ? os.length : i
}
export const vloz = (os: readonly Udalost[], x: Udalost): readonly Udalost[] => os.toSpliced(spravneMiesto(os, x), 0, x)
export const hviezdyZa = (chyb: number): 1 | 2 | 3 => (chyb === 0 ? 3 : chyb <= 2 ? 2 : 1)

// ── Čo sem nepatrí ──
export interface VecVyjavu extends Umiestnenie {
  /** Odkedy to existuje alebo odkedy to u nás poznáme. Mladšie ako výjav = nepatrí. */
  readonly rok?: number
  /** Poradie kreslenia, keď nestačí `y` (vec na lavici, televízor v stene). */
  readonly z?: number
}
export type Miestnost = 'hradisko' | 'trh' | 'trieda' | 'dedina' | 'ulica' | 'obyvacka'
export interface Vyjav {
  readonly id: Miestnost
  readonly rok: number
  readonly veci: readonly VecVyjavu[]
}
const q = (vec: MenoVeci, x: number, y: number, rok: number, k = 1, z = y): VecVyjavu => ({ vec, x, y, k, rok, id: vec, z })
export const SIRKA_VYJAVU = 640
export const VYSKA_VYJAVU = 440
export const VYJAVY: readonly Vyjav[] = [
  { id: 'hradisko', rok: 870, veci: [
    o('brana', 520, 262, 1.1), q('kostolik', 300, 262, 800, 1.16), o('zemnica', 90, 272, 1.1), o('ohnisko', 176, 322, 1.2), o('slovanka', 128, 336, 1.3), o('solunski', 384, 330, 1.25), o('slovan', 590, 338, 1.3),
    q('moriak', 236, 388, 1520, 1.15), q('sliepka', 70, 392, -500, 1.15), q('kniznica', 462, 408, 400, 0.72), q('delo', 560, 408, 1326, 1), q('slnecnica', 24, 330, 1550, 1.35), o('sud', 338, 414, 0.9), q('okuliare', 338, 367, 1290, 0.66, 415),
  ] },
  { id: 'trh', rok: 1400, veci: [
    o('mesto', 320, 222, 1.24), o('rotunda', 90, 226, 1.1), o('dommartin', 566, 228, 0.9, true),
    o('stanok', 128, 352, 1.16), o('trhovnik', 126, 330, 1.12), o('chlieb', 88, 297, 1.05), q('zemiaky', 166, 298, 1570, 0.95),
    o('stanok', 498, 356, 1.16), o('trhovnicka', 500, 334, 1.12), o('syr', 458, 300, 1), q('kukurica', 540, 302, 1493, 0.95),
    q('sud', 246, 352, -100, 1.15), q('dzbany', 404, 378, -3000, 1.2), o('panistredovek', 300, 372, 1.34), q('bicykel', 320, 420, 1885, 1.1), q('hus', 58, 412, -1000, 1.2), q('igelitka', 590, 416, 1965, 1.15),
  ] },
  { id: 'trieda', rok: 1777, veci: [
    q('fotografia', 62, 196, 1826, 1.1), q('tabula', 330, 268, 1770, 1.5), o('ucitel', 196, 312, 1.62), q('globus', 548, 268, 1492, 1.25),
    o('ziak', 130, 372, 1.5), o('ziacka', 300, 372, 1.5), o('ziak', 486, 372, 1.5, true),
    o('lavica', 130, 420, 1.55), o('lavica', 318, 420, 1.55), o('lavica', 506, 420, 1.55),
    q('pisacistroj', 92, 350, 1874, 0.92, 430), q('atrament', 346, 352, 700, 1, 430), q('kalkulacka', 290, 352, 1970, 0.9, 430), q('lampaziar', 548, 352, 1879, 0.95, 430),
  ] },
  { id: 'dedina', rok: 1848, veci: [
    q('vlak', 276, 206, 1825, 0.6), o('drevenica', 110, 280, 1.4), o('kostolik', 420, 266, 1.1), o('lipa', 566, 292, 1.2), q('studna', 268, 318, -1000, 1.1),
    q('lietadlo', 486, 74, 1903, 0.9), q('telefon', 60, 384, 1876, 0.95), o('panidedina', 190, 352, 1.3), o('sedliak', 352, 360, 1.3), q('koc', 120, 420, 1500, 1), q('auto', 462, 414, 1886, 1.2), q('radio', 604, 380, 1923, 0.9),
  ] },
  { id: 'ulica', rok: 1920, veci: [
    q('panelak', 560, 268, 1954, 1.24), o('radnica', 140, 276, 1.3), o('matica', 372, 276, 1.3), o('lampaplyn', 268, 330, 1.2), q('elektricka', 200, 340, 1891, 1.2), q('noviny2', 428, 348, 1900, 1.1),
    o('pan1900', 500, 372, 1.3), o('zena1918', 70, 392, 1.3), q('bicykel', 192, 412, 1885, 1.15), q('televizor', 352, 404, 1953, 0.95), q('skejtbord', 474, 420, 1950, 1.05), q('smartfon', 598, 412, 2007, 0.95),
  ] },
  { id: 'obyvacka', rok: 1975, veci: [
    o('stena', 156, 318, 1.5), q('televizor', 155, 251, 1953, 0.8, 319), q('cd', 82, 251, 1982, 0.8, 319), o('lampastoj', 590, 334, 1.4), o('kvetinac', 284, 336, 1.1), o('gauc', 446, 360, 1.4),
    o('babka', 446, 330, 1.34), q('vysavac', 232, 386, 2001, 1.15), q('gramofon', 64, 382, 1948, 1.05), q('telefon', 566, 412, 1930, 1.05), q('notebook', 372, 412, 1981, 1.05), q('euro', 474, 414, 1999, 0.56),
  ] },
]
export const nepatri = (v: Vyjav, x: VecVyjavu): boolean => x.rok !== undefined && x.rok > v.rok
export const votrelci = (v: Vyjav): readonly VecVyjavu[] => v.veci.filter((x) => nepatri(v, x))
