// SPDX-License-Identifier: MPL-2.0
// Skladanie papiera na plocho: papier je kôpka mnohouholníkov odspodu nahor a každý ohyb jeden pohyb cez priamku.
// Kresba sa nikde nekreslí rukou, každý krok je vypočítaný, preto sedí so skutočným papierom.

export type Bod = readonly [number, number]
export interface Vrstva {
  readonly p: readonly Bod[]
  /** Farebná strana papiera je hore. */
  readonly lic: boolean
  readonly znacka?: string
}
export type Papier = readonly Vrstva[]
/** Ktoré vrstvy sa ohýbajú: všetky, podľa čísla odspodu, so značkou alebo bez nej. */
export type Vyber = readonly number[] | { readonly so: string } | { readonly bez: string }

interface Spolocne {
  /** Kľúč vety v textoch. */
  readonly veta: string
}
export interface Ohyb extends Spolocne {
  readonly druh: 'ohni'
  readonly z: Bod
  readonly na: Bod
  readonly vrstvy?: Vyber
  readonly dozadu?: true
  readonly znacka?: string
}
export interface Otocenie extends Spolocne {
  readonly druh: 'otoc'
}
/** Otvorenie a sploštenie (loďka): obrys prejde z jedného tvaru do druhého. */
export interface Otvorenie extends Spolocne {
  readonly druh: 'otvor'
  readonly obrys: readonly Bod[]
  /** Kam ťahajú prsty: bočné rohy k sebe, alebo horné špičky od seba. */
  readonly tah: 'dnu' | 'von'
  readonly papier: Papier
}
export type Krok = Ohyb | Otocenie | Otvorenie

export const STVOREC = Math.SQRT1_2
/** Štvorec postavený na roh, strana má dĺžku 1. */
export const naRoh = (): Papier => [{ p: [[0, -STVOREC], [STVOREC, 0], [0, STVOREC], [-STVOREC, 0]], lic: false }]
/** List A4 na výšku, šírka 1. */
export const list = (): Papier => [{ p: [[-0.5, 0], [0.5, 0], [0.5, Math.SQRT2], [-0.5, Math.SQRT2]], lic: false }]

interface Priamka {
  readonly n: Bod
  readonly c: number
}
/** Os medzi dvoma bodmi; kladná strana je tá, kde je prvý. */
export function os([ax, ay]: Bod, [bx, by]: Bod): Priamka {
  const [dx, dy] = [ax - bx, ay - by]
  const d = Math.hypot(dx, dy) || 1
  const n: Bod = [dx / d, dy / d]
  return { n, c: (n[0] * (ax + bx) + n[1] * (ay + by)) / 2 }
}
const strana = ({ n, c }: Priamka, [x, y]: Bod): number => n[0] * x + n[1] * y - c
export const zrkadli = (o: Priamka, b: Bod): Bod => {
  const s = strana(o, b)
  return [b[0] - 2 * s * o.n[0], b[1] - 2 * s * o.n[1]]
}
const MALO = 1e-7
/** Časť mnohouholníka na jednej strane priamky. */
function odrez(p: readonly Bod[], o: Priamka, kladna: boolean): readonly Bod[] {
  const v: Bod[] = []
  const s = (b: Bod) => (kladna ? 1 : -1) * strana(o, b)
  for (let i = 0; i < p.length; i++) {
    const [a, b] = [p[i]!, p[(i + 1) % p.length]!]
    const [sa, sb] = [s(a), s(b)]
    if (sa >= -MALO) v.push(a)
    if ((sa > MALO && sb < -MALO) || (sa < -MALO && sb > MALO)) {
      const t = sa / (sa - sb)
      v.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t])
    }
  }
  return obsah(v) > 1e-6 ? v : []
}
export function obsah(p: readonly Bod[]): number {
  let s = 0
  for (let i = 0; i < p.length; i++) {
    const [a, b] = [p[i]!, p[(i + 1) % p.length]!]
    s += a[0] * b[1] - b[0] * a[1]
  }
  return Math.abs(s) / 2
}
export const vybrana = (v: Vyber | undefined, x: Vrstva, i: number): boolean => (!v ? true : 'so' in v ? x.znacka === v.so : 'bez' in v ? x.znacka !== v.bez : v.includes(i))

/** Ohyb dotiahnutý do časti `t`; pri 1 je hotový. */
export function ohni(papier: Papier, k: Ohyb, t = 1): { readonly papier: Papier; readonly pohyb: number; readonly os: Priamka } {
  const kam: Bod = [k.z[0] + (k.na[0] - k.z[0]) * t, k.z[1] + (k.na[1] - k.z[1]) * t]
  const o = os(k.z, kam)
  const ostane: Vrstva[] = []
  const ide: Vrstva[] = []
  papier.forEach((v, i) => {
    if (t <= 0 || !vybrana(k.vrstvy, v, i)) return void ostane.push(v)
    const [a, b] = [odrez(v.p, o, false), odrez(v.p, o, true)]
    if (a.length) ostane.push({ ...v, p: a })
    if (b.length) ide.unshift({ ...v, p: b.map((x) => zrkadli(o, x)).reverse(), lic: !v.lic, ...(k.znacka ? { znacka: k.znacka } : {}) })
  })
  return { papier: k.dozadu ? [...ide, ...ostane] : [...ostane, ...ide], pohyb: ide.length, os: o }
}
export const otoc = (papier: Papier): Papier => [...papier].reverse().map((v) => ({ ...v, p: v.p.map(([x, y]): Bod => [-x, y]).reverse(), lic: !v.lic }))
export const urob = (papier: Papier, k: Krok): Papier => (k.druh === 'ohni' ? ohni(papier, k).papier : k.druh === 'otoc' ? otoc(papier) : k.papier)
/** Papier pred každým krokom a na konci. */
export const priebeh = (zaciatok: Papier, kroky: readonly Krok[]): readonly Papier[] => kroky.reduce<Papier[]>((v, k) => [...v, urob(v.at(-1)!, k)], [zaciatok])

export type Ram = readonly [number, number, number, number]
export function ram(...papiere: readonly Papier[]): Ram {
  let r: [number, number, number, number] = [Infinity, Infinity, -Infinity, -Infinity]
  for (const p of papiere) for (const v of p) for (const [x, y] of v.p) r = [Math.min(r[0], x), Math.min(r[1], y), Math.max(r[2], x), Math.max(r[3], y)]
  return r
}
/** Vrstvy, ktoré v bode ležia, odspodu. */
export const podBodom = (papier: Papier, [x, y]: Bod): readonly number[] =>
  papier.flatMap((v, i) => {
    let dnu = false
    for (let a = 0, b = v.p.length - 1; a < v.p.length; b = a++) {
      const [p, q] = [v.p[a]!, v.p[b]!]
      if (p[1] > y !== q[1] > y && x < ((q[0] - p[0]) * (y - p[1])) / (q[1] - p[1]) + p[0]) dnu = !dnu
    }
    return dnu ? [i] : []
  })
