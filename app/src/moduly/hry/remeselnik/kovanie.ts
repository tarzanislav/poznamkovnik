// SPDX-License-Identifier: MPL-2.0
// Kováčska vyhňa: železo sa nahrieva, chladne a dá sa tvarovať, len kým žiari. Farba hovorí teplotu, ako v skutočnej dielni.

export const IZBA = 20
/** Tu sa železo páli: lietajú iskry a stráca sa. */
export const SPALI = 1300
export const MAKKE: readonly [number, number] = [850, 1250]

/** Farba rozžeraveného železa podľa teploty a ako veľmi svieti (0 až 1). */
export function farbaZeleza(t: number): { readonly rgb: readonly [number, number, number]; readonly ziar: number } {
  const S: readonly (readonly [number, number, number, number])[] = [[20, 92, 98, 108], [480, 84, 80, 84], [600, 110, 40, 34], [750, 176, 38, 22], [900, 226, 74, 22], [1050, 250, 138, 34], [1200, 255, 208, 96], [1320, 255, 246, 214]]
  const k = Math.max(1, S.findIndex((s) => s[0] >= t) === -1 ? S.length - 1 : S.findIndex((s) => s[0] >= t))
  const [a, b] = [S[k - 1]!, S[k]!]
  const q = Math.min(1, Math.max(0, (t - a[0]) / (b[0] - a[0])))
  return { rgb: [a[1] + (b[1] - a[1]) * q, a[2] + (b[2] - a[2]) * q, a[3] + (b[3] - a[3]) * q], ziar: Math.min(1, Math.max(0, (t - 520) / 620)) }
}
/** Teplota po čase `dt` sekúnd vo vyhni (`v` ohni s mechmi) alebo na nákove. */
export function poCase(t: number, dt: number, vOhni: boolean): number {
  const [kam, k] = vOhni ? [1420, 0.42] : [IZBA, 0.085]
  return t + (kam - t) * (1 - Math.exp(-k * dt))
}
export interface Uder {
  readonly posun: number
  readonly co: 'dobre' | 'studene' | 'spalene'
}
/** Čo urobí jeden úder: horúce železo sa poddá najviac, studené len zazvoní. */
export function uder(t: number): Uder {
  if (t >= SPALI) return { posun: 0.02, co: 'spalene' }
  if (t < MAKKE[0]) return { posun: t > 700 ? 0.018 : 0, co: 'studene' }
  return { posun: 0.05 + 0.035 * Math.min(1, (t - MAKKE[0]) / 250), co: 'dobre' }
}

type Bod = readonly [number, number]
/** Výrobky: stredová čiara a hrúbka pozdĺž nej; železná tyč sa na ne postupne premení. */
export interface Vyrobok {
  readonly body: readonly Bod[]
  readonly hrubka: readonly number[]
  readonly diery?: readonly Bod[]
}
const N = 40
const krivka = (f: (k: number) => Bod, h: (k: number) => number, diery?: readonly Bod[]): Vyrobok => ({ body: Array.from({ length: N }, (_, i) => f(i / (N - 1))), hrubka: Array.from({ length: N }, (_, i) => h(i / (N - 1))), ...(diery ? { diery } : {}) })
const hladko = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
export const TYC = krivka((k) => [-120 + k * 240, 0], () => 20)
const PODKOVA = (k: number): Bod => {
  const u = (232 - k * 284) * (Math.PI / 180)
  return [Math.cos(u) * 66 * (1 - 0.06 * Math.sin(u)), -Math.sin(u) * 74 - 6]
}
export const VYROBKY = {
  klinec: krivka((k) => [-96 + k * 192, 0], (k) => (k < 0.07 ? 34 : 15 * (1 - hladko(0.62, 1, k) * 0.86))),
  hacik: krivka((k) => (k < 0.55 ? [-18, 92 - k * 250] : [-18 + 34 - Math.cos(((k - 0.55) / 0.45) * Math.PI * 1.12) * 34, 92 - 137.5 - Math.sin(((k - 0.55) / 0.45) * Math.PI * 1.12) * 38]), (k) => 15 - hladko(0.8, 1, k) * 8),
  podkova: krivka(PODKOVA, (k) => 23 + Math.sin(k * Math.PI) * 5, [0.14, 0.24, 0.34, 0.66, 0.76, 0.86].map(PODKOVA)),
  listok: krivka((k) => [-110 + k * 220, Math.sin(k * Math.PI) * -16], (k) => (k < 0.36 ? 11 : 11 + Math.sin(((k - 0.36) / 0.64) * Math.PI) * 52 * (1 - 0.3 * ((k - 0.36) / 0.64)) * (1 - hladko(0.93, 1, k) * 0.7))),
} as const satisfies Record<string, Vyrobok>
export type MenoVyrobku = keyof typeof VYROBKY
export const MENA_VYROBKOV = Object.keys(VYROBKY) as readonly MenoVyrobku[]
/** Smer každého úseku (spojito, bez skoku o celú otáčku) a jeho dĺžka. */
function useky(v: Vyrobok): readonly (readonly [number, number])[] {
  let pred = 0
  return v.body.slice(1).map(([x, y], i) => {
    const [px, py] = v.body[i]!
    let u = Math.atan2(y - py, x - px)
    u += Math.round((pred - u) / (2 * Math.PI)) * 2 * Math.PI
    pred = u
    return [u, Math.hypot(x - px, y - py)] as const
  })
}
const stred = (b: readonly Bod[]): Bod => [b.reduce((s, q) => s + q[0], 0) / b.length, b.reduce((s, q) => s + q[1], 0) / b.length]
/** Tvar, keď je hotových `p` (0 až 1) práce. Tyč sa ohýba po úsekoch ako ozajstné železo, nie skokom. */
export function tvarPri(v: Vyrobok, p: number): Vyrobok {
  // Najprv sa kuje dĺžka a ohyb, hrúbka ide trochu za nimi.
  const [a, b] = [hladko(0, 0.92, p), hladko(0.15, 1, p)]
  const [od, kam] = [useky(TYC), useky(v)]
  const body: Bod[] = [[0, 0]]
  kam.forEach(([u, d], i) => {
    const [q, l] = [u * a, od[i]![1] + (d - od[i]![1]) * a]
    const [x, y] = body.at(-1)!
    body.push([x + Math.cos(q) * l, y + Math.sin(q) * l])
  })
  const [teraz, zac, ciel] = [stred(body), stred(TYC.body), stred(v.body)]
  const [dx, dy] = [zac[0] + (ciel[0] - zac[0]) * a - teraz[0], zac[1] + (ciel[1] - zac[1]) * a - teraz[1]]
  return { body: body.map(([x, y]) => [x + dx, y + dy] as const), hrubka: v.hrubka.map((h, i) => TYC.hrubka[i]! + (h - TYC.hrubka[i]!) * b), ...(v.diery && p >= 1 ? { diery: v.diery } : {}) }
}
/** Tri hviezdy: nič sa nespálilo a stačili najviac tri ohrievania. */
export const hviezdyKovaca = (ohrevov: number, spalenych: number): 1 | 2 | 3 => (spalenych > 3 ? 1 : spalenych > 0 || ohrevov > 3 ? 2 : 3)
