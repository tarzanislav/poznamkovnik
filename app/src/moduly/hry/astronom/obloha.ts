// SPDX-License-Identifier: MPL-2.0
// Kde je čo na oblohe: čas, miesto, Slnko, Mesiac a planéty. Presnosť asi desatina stupňa, na hľadanie očami bohato stačí.
// Dráhy planét podľa približných prvkov JPL (1800 až 2050), Mesiac podľa hlavných členov Meeusovho radu.

const RAD = Math.PI / 180
export const sin = (x: number): number => Math.sin(x * RAD)
export const cos = (x: number): number => Math.cos(x * RAD)
export const kruh = (x: number): number => ((x % 360) + 360) % 360
/** Najkratší rozdiel uhlov, −180 až 180. */
export const rozdiel = (a: number, b: number): number => kruh(a - b + 180) - 180

/** Dni od 1. 1. 2000 12:00 svetového času. */
export const dniOd2000 = (ms: number): number => ms / 86_400_000 - 10957.5

export const PLANETY = ['merkur', 'venusa', 'zem', 'mars', 'jupiter', 'saturn', 'uran', 'neptun'] as const
export type Planeta = (typeof PLANETY)[number]

/** Polos [au], výstrednosť, sklon, stredná dĺžka, dĺžka perihélia, dĺžka uzla; druhý riadok je zmena za storočie. */
type Prvky = readonly [number, number, number, number, number, number]
const PRVKY: Readonly<Record<Planeta, readonly [Prvky, Prvky]>> = {
  merkur: [[0.38709927, 0.20563593, 7.00497902, 252.2503235, 77.45779628, 48.33076593], [0.00000037, 0.00001906, -0.00594749, 149472.67411175, 0.16047689, -0.12534081]],
  venusa: [[0.72333566, 0.00677672, 3.39467605, 181.9790995, 131.60246718, 76.67984255], [0.0000039, -0.00004107, -0.0007889, 58517.81538729, 0.00268329, -0.27769418]],
  zem: [[1.00000261, 0.01671123, -0.00001531, 100.46457166, 102.93768193, 0], [0.00000562, -0.00004392, -0.01294668, 35999.37244981, 0.32327364, 0]],
  mars: [[1.52371034, 0.0933941, 1.84969142, -4.55343205, -23.94362959, 49.55953891], [0.00001847, 0.00007882, -0.00813131, 19140.30268499, 0.44441088, -0.29257343]],
  jupiter: [[5.202887, 0.04838624, 1.30439695, 34.39644051, 14.72847983, 100.47390909], [-0.00011607, -0.00013253, -0.00183714, 3034.74612775, 0.21252668, 0.20469106]],
  saturn: [[9.53667594, 0.05386179, 2.48599187, 49.95424423, 92.59887831, 113.66242448], [-0.0012506, -0.00050991, 0.00193609, 1222.49362201, -0.41897216, -0.28867794]],
  uran: [[19.18916464, 0.04725744, 0.77263783, 313.23810451, 170.9542763, 74.01692503], [-0.00196176, -0.00004397, -0.00242939, 428.48202785, 0.40805281, 0.04240589]],
  neptun: [[30.06992276, 0.00859048, 1.77004347, -55.12002969, 44.96476227, 131.78422574], [0.00026291, 0.00005105, 0.00035372, 218.45945325, -0.32241464, -0.00508664]],
}

type Bod = readonly [number, number, number]
/** Poloha okolo Slnka v rovine obehu Zeme [au]. */
export function okoloSlnka(p: Planeta, d: number): Bod {
  const [a, e, i, L, w, N] = PRVKY[p][0].map((x, k) => x + (PRVKY[p][1][k]! * d) / 36525) as unknown as Prvky
  const M = kruh(L - w)
  let E = M + (e / RAD) * sin(M)
  for (let k = 0; k < 6; k++) E -= (E - (e / RAD) * sin(E) - M) / (1 - e * cos(E))
  const [x, y, o] = [a * (cos(E) - e), a * Math.sqrt(1 - e * e) * sin(E), w - N]
  return [
    (cos(o) * cos(N) - sin(o) * sin(N) * cos(i)) * x + (-sin(o) * cos(N) - cos(o) * sin(N) * cos(i)) * y,
    (cos(o) * sin(N) + sin(o) * cos(N) * cos(i)) * x + (-sin(o) * sin(N) + cos(o) * cos(N) * cos(i)) * y,
    sin(o) * sin(i) * x + cos(o) * sin(i) * y,
  ]
}

/** Smer na hviezdnej oblohe v stupňoch. */
export interface Smer {
  readonly ra: number
  readonly dec: number
}
const SKLON = 23.43928
function zEkliptiky(x: number, y: number, z: number): Smer {
  const [y2, z2] = [y * cos(SKLON) - z * sin(SKLON), y * sin(SKLON) + z * cos(SKLON)]
  return { ra: kruh(Math.atan2(y2, x) / RAD), dec: Math.atan2(z2, Math.hypot(x, y2)) / RAD }
}
/** Dĺžka a šírka po ekliptike pri pohľade zo Zeme. */
export function dlzkaPlanety(p: Planeta | 'slnko', d: number): { readonly l: number; readonly b: number } {
  const z = okoloSlnka('zem', d)
  const q = p === 'slnko' ? ([0, 0, 0] as const) : okoloSlnka(p, d)
  const [x, y, h] = [q[0] - z[0], q[1] - z[1], q[2] - z[2]]
  // Prvky platia pre rovníkovú sústavu roku 2000, hviezdy tiež, preto sa posun jari neráta.
  return { l: kruh(Math.atan2(y, x) / RAD), b: Math.atan2(h, Math.hypot(x, y)) / RAD }
}
const naSmer = (l: number, b: number): Smer => zEkliptiky(cos(l) * cos(b), sin(l) * cos(b), sin(b))
export const smerPlanety = (p: Planeta | 'slnko', d: number): Smer => {
  const { l, b } = dlzkaPlanety(p, d)
  return naSmer(l, b)
}

export function mesiac(d: number): { readonly smer: Smer; readonly faza: number; readonly svieti: number } {
  const D = 297.8502 + 12.190749 * d
  const Ms = 357.5291 + 0.985600 * d
  const M = 134.9634 + 13.064993 * d
  const F = 93.2721 + 13.22935 * d
  const clen = 6.289 * sin(M) + 1.274 * sin(2 * D - M) + 0.658 * sin(2 * D) + 0.214 * sin(2 * M) - 0.185 * sin(Ms) - 0.114 * sin(2 * F) + 0.059 * sin(2 * D - 2 * M) + 0.057 * sin(2 * D - Ms - M) + 0.053 * sin(2 * D + M) + 0.046 * sin(2 * D - Ms) + 0.041 * sin(M - Ms) - 0.035 * sin(D) - 0.03 * sin(Ms + M)
  // Dĺžka od jarného bodu dneška; na sústavu roku 2000 sa odčíta posun 50,3″ za rok.
  const l = 218.3165 + 13.17639648 * d + clen - (50.29 / 3600) * (d / 365.25)
  const b = 5.128 * sin(F) + 0.281 * sin(M + F) + 0.278 * sin(M - F) + 0.173 * sin(2 * D - F)
  const faza = kruh(l - dlzkaPlanety('slnko', d).l)
  return { smer: naSmer(l, b), faza, svieti: (1 - cos(faza)) / 2 }
}

/** Uhol od 0 do 360: nov, prvá štvrť 90, spln 180, posledná štvrť 270. Mená sú v obsahu. */
export const FAZY = ['nov', 'dorasta', 'prva', 'dorastaViac', 'spln', 'cuva', 'posledna', 'cuvaViac'] as const
export type Faza = (typeof FAZY)[number]
export function menoFazy(uhol: number): Faza {
  const u = kruh(uhol)
  const blizko = [0, 90, 180, 270].findIndex((x) => Math.abs(rozdiel(u, x)) < 7)
  return blizko >= 0 ? FAZY[blizko * 2]! : FAZY[Math.floor(u / 90) * 2 + 1]!
}

export interface Miesto {
  readonly sirka: number
  readonly dlzka: number
}
/** Ako vysoko a na ktorej strane; strana sa ráta od severu cez východ. */
export interface NaNebi {
  readonly vyska: number
  readonly strana: number
}
export function naNebi(s: Smer, m: Miesto, d: number): NaNebi {
  const H = 280.46061837 + 360.98564736629 * d + m.dlzka - s.ra
  const vyska = Math.asin(sin(m.sirka) * sin(s.dec) + cos(m.sirka) * cos(s.dec) * cos(H)) / RAD
  return { vyska, strana: kruh(Math.atan2(-sin(H) * cos(s.dec), cos(m.sirka) * sin(s.dec) - sin(m.sirka) * cos(s.dec) * cos(H)) / RAD) }
}

/** Bod Mliečnej cesty: galaktická dĺžka na jej stredovej čiare. */
export function mliecna(l: number, b = 0): Smer {
  const [dp, rp, lp] = [27.12825, 192.85948, 122.93192]
  const dec = Math.asin(sin(dp) * sin(b) + cos(dp) * cos(b) * cos(lp - l)) / RAD
  return { ra: kruh(rp + Math.atan2(cos(b) * sin(lp - l), cos(dp) * sin(b) - sin(dp) * cos(b) * cos(lp - l)) / RAD), dec }
}

/** Kam na obrázku padne miesto oblohy, keď sa človek díva smerom `stred`; `undefined` je za chrbtom. Jednotka je polomer pri strede. */
export function premietni(x: NaNebi, stred: NaNebi): readonly [number, number] | undefined {
  const a = x.strana - stred.strana
  const c = sin(stred.vyska) * sin(x.vyska) + cos(stred.vyska) * cos(x.vyska) * cos(a)
  if (c < -0.35) return undefined
  const k = 2 / (1 + c)
  return [k * cos(x.vyska) * sin(a), -k * (cos(stred.vyska) * sin(x.vyska) - sin(stred.vyska) * cos(x.vyska) * cos(a))]
}
