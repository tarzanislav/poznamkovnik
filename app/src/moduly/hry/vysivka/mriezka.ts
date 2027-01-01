// SPDX-License-Identifier: MPL-2.0
// Výšivka je mriežka farieb: 0 je prázdne, ostatné sú čísla pasteliek z tvorive/farby. Súmernosť a opakovanie platia pre každý steh.

import { DUHA, ODTIENOV_DUHY, POSLEDNA } from '../tvorive/farby'

export const STRANY = [24, 32, 48] as const
export type Strana = (typeof STRANY)[number]
export const SUMERNOSTI = ['ziadna', 'zrkadlo', 'styri', 'osem', 'opakuj'] as const
export type Sumernost = (typeof SUMERNOSTI)[number]
export const MATERIALY = ['krizik', 'pletenie', 'koralky', 'mozaika'] as const
export type Material = (typeof MATERIALY)[number]

export interface Praca {
  readonly n: Strana
  readonly bunky: Uint8Array
}
export const prazdna = (n: Strana): Praca => ({ n, bunky: new Uint8Array(n * n) })
export const jePrazdna = (p: Praca): boolean => p.bunky.every((b) => b === 0)

/** Všetky miesta, kam steh pri danej súmernosti patrí. */
export function miesta(n: number, x: number, y: number, s: Sumernost): readonly (readonly [number, number])[] {
  const z = n - 1
  let b: (readonly [number, number])[] = [[x, y]]
  if (s === 'zrkadlo') b = [[x, y], [z - x, y]]
  else if (s === 'styri') b = [[x, y], [z - x, y], [x, z - y], [z - x, z - y]]
  else if (s === 'osem') b = ([[x, y], [y, x]] as const).flatMap(([p, q]) => [[p, q], [z - p, q], [p, z - q], [z - p, z - q]] as const)
  else if (s === 'opakuj') {
    const k = n / 4
    b = []
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) b.push([(x % k) + i * k, (y % k) + j * k])
  }
  const videne = new Set<number>()
  return b.filter(([p, q]) => p >= 0 && q >= 0 && p < n && q < n && !videne.has(q * n + p) && videne.add(q * n + p))
}
/** Dúhová priadza mení odtieň po šikmých radoch. */
export const odtien = (f: number, x: number, y: number): number => (f === DUHA ? DUHA + ((x + y) % ODTIENOV_DUHY) : f)

/** Čiara po mriežke, aby rýchly prst nevynechal steh. */
export function ciara(x0: number, y0: number, x1: number, y1: number): readonly (readonly [number, number])[] {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))
  return Array.from({ length: n + 1 }, (_, i) => [Math.round(x0 + ((x1 - x0) * i) / (n || 1)), Math.round(y0 + ((y1 - y0) * i) / (n || 1))] as const)
}
export function vysi(p: Praca, body: readonly (readonly [number, number])[], f: number, s: Sumernost): Praca {
  const b = p.bunky.slice()
  for (const [x, y] of body) for (const [q, r] of miesta(p.n, x, y, s)) b[r * p.n + q] = f === 0 ? 0 : odtien(f, q, r)
  return { n: p.n, bunky: b }
}
/** Vyplní súvislú plochu rovnakej farby. */
export function vypln(p: Praca, x: number, y: number, f: number, s: Sumernost): Praca {
  const b = p.bunky.slice()
  for (const [q, r] of miesta(p.n, x, y, s)) {
    const od = b[r * p.n + q]!
    const kam = f === 0 ? 0 : odtien(f, q, r)
    if (od === kam) continue
    const rad = [r * p.n + q]
    const videne = new Set(rad)
    while (rad.length) {
      const i = rad.pop()!
      const [ix, iy] = [i % p.n, Math.floor(i / p.n)]
      b[i] = f === 0 ? 0 : odtien(f, ix, iy)
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const [nx, ny] = [ix + dx, iy + dy]
        const j = ny * p.n + nx
        if (nx >= 0 && ny >= 0 && nx < p.n && ny < p.n && !videne.has(j) && b[j] === od) (videne.add(j), rad.push(j))
      }
    }
  }
  return { n: p.n, bunky: b }
}
/** Iná veľkosť látky: dielo ostane v strede, čo sa nezmestí, odreže sa. */
export function zmenStranu(p: Praca, n: Strana): Praca {
  const v = prazdna(n)
  const o = (n - p.n) / 2
  for (let y = 0; y < p.n; y++) for (let x = 0; x < p.n; x++) {
    const [q, r] = [x + o, y + o]
    if (q >= 0 && r >= 0 && q < n && r < n) v.bunky[r * n + q] = p.bunky[y * p.n + x]!
  }
  return v
}

// ── Vzory na položenie: `a` je vybraná farba, ostatné písmená majú svoju. ──
const PISMENA: Readonly<Record<string, number>> = { b: 6, c: 4, d: 11, h: 36, w: 16, m: 9 }
const zrkadlo4 = (stvrt: (x: number, y: number) => string, n = 13): readonly string[] => Array.from({ length: n }, (_, y) => Array.from({ length: n }, (_, x) => stvrt(Math.min(x, n - 1 - x), Math.min(y, n - 1 - y))).join(''))
export const VZORY = {
  srdce: ['.aa...aa.', 'aaaa.aaaa', 'aaaaaaaaa', 'aaaaaaaaa', '.aaaaaaa.', '..aaaaa..', '...aaa...', '....a....'],
  tulipan: ['a...a...a', 'aa.aaa.aa', 'aaaaaaaaa', 'aacaaacaa', 'aacaaacaa', '.aaaaaaa.', '..aaaaa..', '....b....', '.b..b..b.', '.bb.b.bb.', '..bbbbb..', '....b....'],
  kvet: ['...aaa...', '..aaaaa..', '.a.aaa.a.', 'aaa.c.aaa', 'aaacccaaa', 'aaa.c.aaa', '.a.aaa.a.', '..aaaaa..', '...aaa...'],
  // Osemcípa ruža z pletených svetrov.
  ruza: zrkadlo4((x, y) => { const p = (i: number, j: number) => i >= 3 && i <= 5 && j >= i - 3 && j <= i - 1; return p(x, y) || p(y, x) ? 'a' : x === 6 && y === 6 ? 'c' : '.' }),
  vlocka: zrkadlo4((x, y) => (x === 6 || y === 6 || x === y || (x === 5 && y === 2) || (x === 2 && y === 5) || (x === 5 && y === 0) || (x === 0 && y === 5) ? 'a' : '.')),
  pas: ['a......aa......a', '.a....a..a....a.', '..a..a.cc.a..a..', '...aa.cccc.aa...', '..a..a.cc.a..a..', '.a....a..a....a.', 'a......aa......a'],
  vtacik: ['....aa.......', '...aaaa......', '.ccamaa......', '...aaaaa....a', '...aaaaaa..aa', '...acccaaaaa.', '....acccaaa..', '.....aaaaa...', '......h.h....', '.....hh.hh...'],
  stromcek: ['.....c.....', '.....b.....', '....bbb....', '...bbabb...', '....bbb....', '...bbbbb...', '..babbbbb..', '...bbbbb...', '..bbbbabb..', '.bbbbbbbbb.', 'bbabbbabbbb', '.....h.....', '....hhh....'],
  domcek: ['.....a.....', '....aaa....', '...aaaaa...', '..aaaaaaa..', '.aaaaaaaaa.', '.wwwwwwwww.', '.wmmwwwhhw.', '.wmmwwwhhw.', '.wwwwwwhhw.', '.wwwwwwhhw.'],
  macka: ['a.......a', 'aa.....aa', 'aaaaaaaaa', 'aaaaaaaaa', 'aabaaabaa', 'aaaaaaaaa', 'aaaadaaaa', '.aaaaaaa.', '..aaaaa..'],
} as const satisfies Record<string, readonly string[]>
export type Vzor = keyof typeof VZORY
export const MENA_VZOROV = Object.keys(VZORY) as readonly Vzor[]
/** Vzor so stredom v danom mieste; pri opakovaní sa zopakuje, pri zrkadlení sa zrkadlí. */
export function bunkyVzoru(v: Vzor, x: number, y: number, f: number): readonly (readonly [number, number, number])[] {
  const r: readonly string[] = VZORY[v]
  const [ox, oy] = [x - Math.floor(r[0]!.length / 2), y - Math.floor(r.length / 2)]
  return r.flatMap((riadok, j) => [...riadok].flatMap((z, i) => (z === '.' ? [] : [[ox + i, oy + j, z === 'a' ? f || 1 : PISMENA[z]!] as const])))
}
export function polozVzor(p: Praca, v: Vzor, x: number, y: number, f: number, s: Sumernost): Praca {
  let w = p
  const b = p.bunky.slice()
  for (const [q, r, z] of bunkyVzoru(v, x, y, f)) if (q >= 0 && r >= 0 && q < p.n && r < p.n) for (const [i, j] of miesta(p.n, q, r, s)) b[j * p.n + i] = odtien(z, i, j)
  w = { n: p.n, bunky: b }
  return w
}

// ── Uloženie ──
export interface Nastavenie {
  readonly farba: number
  readonly sada: 'ziarive' | 'jemne' | 'zemite'
  readonly material: Material
  readonly sumernost: Sumernost
  readonly noc: boolean
}
export const ZACIATOK: Nastavenie = { farba: 1, sada: 'ziarive', material: 'krizik', sumernost: 'ziadna', noc: false }
/** Rovnaké stehy za sebou sa zapíšu raz: `počet.farba`, v tridsaťšestkovej sústave. */
export function zbal(p: Praca, n: Nastavenie): unknown {
  let s = ''
  for (let i = 0; i < p.bunky.length; ) {
    let k = i
    while (k < p.bunky.length && p.bunky[k] === p.bunky[i]) k++
    s += `${(k - i).toString(36)}.${p.bunky[i]!.toString(36)} `
    i = k
  }
  return { v: 1, strana: p.n, stehy: s.trimEnd(), nastavenie: n }
}
export function rozbal(x: unknown): { readonly praca: Praca; readonly nastavenie: Nastavenie } {
  const o = (x ?? {}) as { strana?: unknown; stehy?: unknown; nastavenie?: Partial<Nastavenie> }
  const n = (STRANY as readonly unknown[]).includes(o.strana) ? (o.strana as Strana) : 32
  const praca = prazdna(n)
  if (typeof o.stehy === 'string' && o.stehy.length < 40_000) {
    let i = 0
    for (const kus of o.stehy.split(' ')) {
      const [k, f] = kus.split('.').map((q) => parseInt(q, 36)) as [number, number]
      if (!(k > 0) || !(f >= 0) || f > POSLEDNA) break
      praca.bunky.fill(f, i, Math.min(n * n, i + k))
      i += k
      if (i >= n * n) break
    }
  }
  const z = o.nastavenie ?? {}
  return {
    praca,
    nastavenie: {
      farba: typeof z.farba === 'number' && z.farba >= 1 && z.farba <= DUHA && Number.isInteger(z.farba) ? z.farba : ZACIATOK.farba,
      sada: z.sada === 'jemne' || z.sada === 'zemite' ? z.sada : 'ziarive',
      material: MATERIALY.includes(z.material as Material) ? (z.material as Material) : ZACIATOK.material,
      sumernost: SUMERNOSTI.includes(z.sumernost as Sumernost) ? (z.sumernost as Sumernost) : ZACIATOK.sumernost,
      noc: z.noc === true,
    },
  }
}
/** Koľko stehov ktorej farby; dúhové odtiene sú každý zvlášť, lebo na ne treba inú priadzu. */
export function supis(p: Praca): readonly (readonly [number, number])[] {
  const m = new Map<number, number>()
  for (const b of p.bunky) if (b) m.set(b, (m.get(b) ?? 0) + 1)
  return [...m].sort((a, b) => b[1] - a[1])
}
