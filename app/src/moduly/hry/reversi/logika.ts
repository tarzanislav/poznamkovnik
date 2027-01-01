// SPDX-License-Identifier: MPL-2.0
// Pravidlá Reversi a súper. Čierny je 1 a začína, biely 2. Kto nemá ťah, čaká; keď nemá nikto, hra sa končí.

import type { Hladanie } from '../hladanie'
import { cele, type Nahoda } from '../nahoda'

export type Farba = 1 | 2
export type DoskaR = Uint8Array
export type Uroven = 'lahka' | 'stredna' | 'tazka'
/** Najviac ms premýšľania. */
export const CAS: Readonly<Record<Uroven, number>> = { lahka: 200, stredna: 500, tazka: 1600 }
export const ina = (f: Farba): Farba => (3 - f) as Farba

export const zaciatok = (): DoskaR => new Uint8Array(64).with(27, 2).with(36, 2).with(28, 1).with(35, 1)

/** Lúče z každého políčka po okraj dosky: osem smerov. */
const LUCE: readonly (readonly (readonly number[])[])[] = Array.from({ length: 64 }, (_, p) =>
  [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]].map(([dx, dy]) => {
    const luc: number[] = []
    for (let x = (p & 7) + dx!, y = (p >> 3) + dy!; x >= 0 && y >= 0 && x < 8 && y < 8; x += dx!, y += dy!) luc.push(y * 8 + x)
    return luc
  }).filter((l) => l.length > 1),
)

/** Ktoré kamene by sa otočili, od najbližších; prázdne = ťah neplatí. */
export function otocene(d: DoskaR, p: number, f: number): number[] {
  const v: number[] = []
  if (d[p] !== 0) return v
  for (const luc of LUCE[p]!) {
    let i = 0
    while (i < luc.length && d[luc[i]!] === 3 - f) i++
    if (i > 0 && i < luc.length && d[luc[i]!] === f) for (let j = 0; j < i; j++) v.push(luc[j]!)
  }
  return v
}
const smie = (d: DoskaR, p: number, f: number): boolean => {
  if (d[p] !== 0) return false
  for (const luc of LUCE[p]!) {
    let i = 0
    while (i < luc.length && d[luc[i]!] === 3 - f) i++
    if (i > 0 && i < luc.length && d[luc[i]!] === f) return true
  }
  return false
}
export const mozne = (d: DoskaR, f: number): number[] => {
  const v: number[] = []
  for (let p = 0; p < 64; p++) if (smie(d, p, f)) v.push(p)
  return v
}
export const pocet = (d: DoskaR, f: Farba): number => d.reduce((n, x) => n + (x === f ? 1 : 0), 0)

export interface PartiaR {
  readonly doska: DoskaR
  readonly tahy: readonly number[]
  readonly naTahu: Farba
  readonly mozne: readonly number[]
  /** Súper po tomto ťahu nemal kam ísť, preto ide znova ten istý. */
  readonly caka: boolean
  readonly koniec: boolean
}
export const novaPartia = (): PartiaR => ({ doska: zaciatok(), tahy: [], naTahu: 1, mozne: mozne(zaciatok(), 1), caka: false, koniec: false })

export function tahaj(h: PartiaR, p: number): PartiaR | undefined {
  const o = otocene(h.doska, p, h.naTahu)
  if (o.length === 0) return undefined
  const doska = h.doska.slice()
  for (const q of [p, ...o]) doska[q] = h.naTahu
  const tahy = [...h.tahy, p]
  const jeho = mozne(doska, ina(h.naTahu))
  if (jeho.length > 0) return { doska, tahy, naTahu: ina(h.naTahu), mozne: jeho, caka: false, koniec: false }
  const moje = mozne(doska, h.naTahu)
  return { doska, tahy, naTahu: h.naTahu, mozne: moje, caka: moje.length > 0, koniec: moje.length === 0 }
}
export function prehraj(tahy: readonly number[]): PartiaR | undefined {
  let h: PartiaR | undefined = novaPartia()
  for (const p of tahy) if (!(h = tahaj(h, p))) return undefined
  return h
}

/** Rohy sa už nikdy neotočia, políčka vedľa prázdneho rohu ho darujú súperovi. */
const VAHY = [
  100, -22, 9, 6, 6, 9, -22, 100, -22, -42, -3, -2, -2, -3, -42, -22, 9, -3, 3, 1, 1, 3, -3, 9, 6, -2, 1, 1, 1, 1, -2, 6,
  6, -2, 1, 1, 1, 1, -2, 6, 9, -3, 3, 1, 1, 3, -3, 9, -22, -42, -3, -2, -2, -3, -42, -22, 100, -22, 9, 6, 6, 9, -22, 100,
]
const PRI_ROHU: readonly (readonly [number, readonly number[]])[] = [[0, [1, 8, 9]], [7, [6, 15, 14]], [56, [57, 48, 49]], [63, [62, 55, 54]]]
/** Poradie skúšania: najprv rohy a kraje, aby sa zvyšok rýchlo vylúčil. */
const PORADIE = [...VAHY.keys()].sort((a, b) => VAHY[b]! - VAHY[a]!)

function hodnota(d: DoskaR, f: number): number {
  let v = 0
  let moje = 0
  let jeho = 0
  for (let p = 0; p < 64; p++) {
    const x = d[p]!
    if (x === f) v += VAHY[p]!
    else if (x !== 0) v -= VAHY[p]!
    else {
      if (smie(d, p, f)) moje++
      if (smie(d, p, 3 - f)) jeho++
    }
  }
  // Keď je roh obsadený, políčka pri ňom už nie sú zlé.
  for (const [r, vedla] of PRI_ROHU) if (d[r] !== 0) for (const p of vedla) if (d[p] !== 0) v += (d[p] === f ? 1 : -1) * (Math.abs(VAHY[p]!) + 6)
  return v + 9 * (moje - jeho)
}
const naKonci = (d: DoskaR, f: number): number => {
  let v = 0
  for (const x of d) v += x === f ? 1 : x === 0 ? 0 : -1
  return v === 0 ? 0 : v * 10 + Math.sign(v) * 10000
}

/** Hľadanie do hĺbky `hl`; `caka` znamená, že súper pred chvíľou nemal ťah. */
function hladaj(d: DoskaR, f: number, hl: number, a: number, b: number, caka: boolean): number {
  if (hl === 0) return hodnota(d, f)
  let naj = -Infinity
  for (const p of PORADIE) {
    if (d[p] !== 0) continue
    const o = otocene(d, p, f)
    if (o.length === 0) continue
    d[p] = f
    for (const q of o) d[q] = f
    const v = -hladaj(d, 3 - f, hl - 1, -b, -a, false)
    d[p] = 0
    for (const q of o) d[q] = 3 - f
    if (v > naj) naj = v
    if (v > a) a = v
    if (a >= b) break
  }
  if (naj > -Infinity) return naj
  return caka ? naKonci(d, f) : -hladaj(d, 3 - f, hl, -b, -a, true)
}

export function* najdiTah(h: PartiaR, uroven: Uroven, r: Nahoda): Hladanie<number> {
  const { doska, naTahu: f } = h
  const nahodny = h.mozne[cele(h.mozne.length, r)]!
  if (uroven === 'lahka') {
    // Ľahký súper chce otočiť čo najviac naraz a o rohoch nevie; práve to sa v Reversi nevypláca.
    if (r() < 0.3) return nahodny
    return h.mozne.reduce((a, p) => (otocene(doska, p, f).length + r() > otocene(doska, a, f).length + 0.5 ? p : a), nahodny)
  }
  const volnych = 64 - h.tahy.length - 4
  const najviac = uroven === 'stredna' ? 2 : volnych <= 11 ? volnych : 9
  let poradie = [...h.mozne].sort((a, b) => VAHY[b]! - VAHY[a]! + (r() - 0.5) * 4)
  let tah = poradie[0]!
  for (let hl = 1; hl <= najviac; hl++) {
    const body = new Map<number, number>()
    let a = -Infinity
    for (const p of poradie) {
      const d = doska.slice()
      for (const q of [p, ...otocene(doska, p, f)]) d[q] = f
      // Odpovede súpera po jednej, aby sa medzi nimi dalo nadýchnuť.
      const odpovede = mozne(d, ina(f))
      let v: number
      if (odpovede.length === 0 || hl < 4) v = -hladaj(d, ina(f), hl - 1, -Infinity, -a, false)
      else {
        let naj = -Infinity
        for (const q of odpovede.sort((x, y) => VAHY[y]! - VAHY[x]!)) {
          const e = d.slice()
          for (const x of [q, ...otocene(d, q, ina(f))]) e[x] = ina(f)
          naj = Math.max(naj, -hladaj(e, f, hl - 2, a, -naj, false))
          yield hl > 1 ? tah : undefined
          if (naj >= -a) break
        }
        v = -naj
      }
      body.set(p, v + (uroven === 'stredna' ? r() * 14 : 0))
      if (v > a) a = v
      yield hl > 1 ? tah : undefined
    }
    poradie = [...poradie].sort((x, y) => body.get(y)! - body.get(x)!)
    tah = poradie[0]!
    yield tah
  }
  return tah
}
