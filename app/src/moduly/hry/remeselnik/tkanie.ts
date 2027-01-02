// SPDX-License-Identifier: MPL-2.0
// Tkanie: osnova ide zhora nadol, útok zľava doprava. Väzba hovorí, ktorá niť je v ktorom krížení navrchu; to, a farby nití,
// stačí na každý vzor.

/** Väzba 8 × 8: `true` znamená, že navrchu je osnova. */
export type Vazba = readonly (readonly boolean[])[]
const V = (f: (x: number, y: number) => boolean): Vazba => Array.from({ length: 8 }, (_, y) => Array.from({ length: 8 }, (_, x) => f(x, y)))
export const VAZBY = {
  platno: V((x, y) => (x + y) % 2 === 0),
  keper: V((x, y) => (x + 8 - y) % 4 < 2),
  atlas: V((x, y) => (x * 3 + y) % 8 === 0),
  panama: V((x, y) => ((x >> 1) + (y >> 1)) % 2 === 0),
  hroty: V((x, y) => (Math.abs(4 - (x % 8)) + y) % 4 < 2),
} as const
export type MenoVazby = keyof typeof VAZBY
export const MENA_VAZIEB = Object.keys(VAZBY) as readonly MenoVazby[]

export const NITE = ['#f4ecdc', '#2c3550', '#c33f38', '#e39a35', '#f0cf5c', '#4f9a5e', '#3b8fb8', '#7a5aa6'] as const
/** Ich mená v `tvorive.farby`, v tom istom poradí. */
export const MENA_NITI = ['f14', 'f15', 'f0', 'f1', 'f3', 'f5', 'f8', 'f9'] as const
/** Farby osnovy a útoku: štyri miesta, ktoré sa opakujú, každé po dve nite. */
export interface Latka {
  readonly vazba: Vazba
  readonly osnova: readonly number[]
  readonly utok: readonly number[]
}
export const osnovaNavrchu = (l: Latka, x: number, y: number): boolean => l.vazba[y % 8]![x % 8]!
/** Farba, ktorú na tomto mieste vidno. */
export const farbaNa = (l: Latka, x: number, y: number): number => (osnovaNavrchu(l, x, y) ? l.osnova[(x >> 1) % l.osnova.length]! : l.utok[(y >> 1) % l.utok.length]!)

/** Drží látka pokope? V každom riadku aj stĺpci sa musí niť aspoň raz vymeniť. */
export function drzi(v: Vazba): boolean {
  const meni = (r: readonly boolean[]) => r.some((x) => x !== r[0])
  return v.every(meni) && v[0]!.every((_, x) => meni(v.map((r) => r[x]!)))
}
export function rovnake(a: Latka, b: Latka): boolean {
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) if (farbaNa(a, x, y) !== farbaNa(b, x, y)) return false
  return true
}
const L = (vazba: MenoVazby, osnova: readonly number[], utok: readonly number[]): Latka => ({ vazba: VAZBY[vazba], osnova, utok })
/** Látky na utkanie podľa vzoru, od ľahkej. */
export const PREDLOHY = {
  platno: L('platno', [0, 0, 0, 0], [0, 0, 0, 0]),
  pasy: L('platno', [2, 2, 2, 2], [2, 2, 2, 2]),
  kocky: L('platno', [1, 1, 0, 0], [1, 1, 0, 0]),
  rifle: L('keper', [1, 1, 1, 1], [0, 0, 0, 0]),
  hroty: L('hroty', [0, 0, 0, 0], [6, 6, 6, 6]),
  skotska: L('keper', [2, 2, 1, 5], [2, 2, 1, 5]),
  atlas: L('atlas', [4, 4, 4, 4], [7, 7, 7, 7]),
  panama: L('panama', [3, 3, 3, 3], [0, 0, 0, 0]),
} as const
export type Predloha = keyof typeof PREDLOHY
export const MENA_PREDLOH = Object.keys(PREDLOHY) as readonly Predloha[]

const hex = (s: string): readonly number[] => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16))
/** Niť v krížení: oblá, na krajoch tmavšia, s jemným vláknom. `riadkov` je, koľko útkov je už utkaných (aj neúplný). */
export function kresliLatku(c: CanvasRenderingContext2D, l: Latka, x0: number, y0: number, stlpcov: number, riadkov: number, n: number): void {
  const nit = (f: number, s: number) => {
    const [r, g, b] = hex(NITE[f] ?? NITE[0])
    return `rgb(${Math.min(255, r! * s)} ${Math.min(255, g! * s)} ${Math.min(255, b! * s)})`
  }
  for (let y = 0; y < riadkov; y++)
    for (let x = 0; x < stlpcov; x++) {
      const o = osnovaNavrchu(l, x, y)
      const f = farbaNa(l, x, y)
      const [px, py] = [x0 + x * n, y0 + y * n]
      // Dĺžka, na ktorej tá istá niť beží navrchu: pri dlhom skoku sa lesk tiahne.
      const pred = o ? osnovaNavrchu(l, x, y + 7) : !osnovaNavrchu(l, x + 7, y)
      const po = o ? osnovaNavrchu(l, x, y + 1) : !osnovaNavrchu(l, x + 1, y)
      for (let i = 0; i < 3; i++) {
        const q = [0.72, 1.08, 0.84][i]!
        c.fillStyle = nit(f, q)
        if (o) c.fillRect(px + (i * n) / 3, py, n / 3 + 0.4, n + 0.4)
        else c.fillRect(px, py + (i * n) / 3, n + 0.4, n / 3 + 0.4)
      }
      c.fillStyle = 'rgb(0 0 0 / 0.3)'
      const k = Math.max(0.6, n * 0.13)
      if (o) {
        if (!pred) c.fillRect(px, py, n, k)
        if (!po) c.fillRect(px, py + n - k, n, k)
      } else {
        if (!pred) c.fillRect(px, py, k, n)
        if (!po) c.fillRect(px + n - k, py, k, n)
      }
    }
}
