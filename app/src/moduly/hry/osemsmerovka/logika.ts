// SPDX-License-Identifier: MPL-2.0
// Osemsmerovka: slová sa uložia do mriežky, zvyšok sa vyplní písmenami z nich. Výplň sa žrebuje znova, kým z nej niekde
// nevznikne hľadané slovo navyše alebo slovo, ktoré do rodiny nepatrí.

import type { Jazyk } from '../../../texty/jazyky'
import { cele, type Nahoda, zamiesaj } from '../nahoda'
import { NEVHODNE, SADY, type Tema } from './slova'

export type Velkost = 'mala' | 'stredna' | 'velka'
/** Mala má len tri smery, ktoré sa čítajú prirodzene: doprava, nadol a šikmo nadol. */
export const VELKOSTI: Readonly<Record<Velkost, { readonly n: number; readonly slov: number; readonly smerov: number }>> = {
  mala: { n: 7, slov: 6, smerov: 3 },
  stredna: { n: 9, slov: 9, smerov: 5 },
  velka: { n: 11, slov: 12, smerov: 8 },
}
const SMERY = [[1, 0], [0, 1], [1, 1], [1, -1], [-1, 0], [0, -1], [-1, -1], [-1, 1]] as const

export interface Ulozene {
  readonly slovo: string
  readonly od: number
  readonly do: number
}
export interface StavOsemsmerovky {
  readonly n: number
  /** Písmená po riadkoch. */
  readonly pismena: string
  readonly slova: readonly Ulozene[]
  /** Poradie, v akom sa slová našli. */
  readonly najdene: readonly number[]
  readonly pomoci: number
}

/** Políčka od jedného po druhé, ak ležia v rade, stĺpci alebo na uhlopriečke. */
export function ciara(n: number, od: number, kam: number): number[] | undefined {
  const [dx, dy] = [(kam % n) - (od % n), Math.floor(kam / n) - Math.floor(od / n)]
  const k = Math.max(Math.abs(dx), Math.abs(dy))
  if (dx !== 0 && dy !== 0 && Math.abs(dx) !== Math.abs(dy)) return undefined
  return Array.from({ length: k + 1 }, (_, i) => od + i * (Math.sign(dy) * n + Math.sign(dx)))
}
/** Kam ukazuje prst: najbližší z ôsmich smerov, skrátený po okraj mriežky. */
export function prichyt(n: number, od: number, x: number, y: number): number {
  const [x0, y0] = [od % n, Math.floor(od / n)]
  const [dx, dy] = [x - x0, y - y0]
  if (Math.hypot(dx, dy) < 0.5) return od
  const u = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * (Math.PI / 4)
  const [sx, sy] = [Math.round(Math.cos(u)), Math.round(Math.sin(u))]
  let k = Math.round((dx * sx + dy * sy) / (sx !== 0 && sy !== 0 ? 2 : 1))
  while (k > 0 && (x0 + k * sx < 0 || x0 + k * sx >= n || y0 + k * sy < 0 || y0 + k * sy >= n)) k--
  return od + Math.max(0, k) * (sy * n + sx)
}

const bezZnamienok = (s: string) => s.normalize('NFD').replace(/(?!\u0306)\p{M}/gu, '').normalize('NFC')

/** Všetky výskyty slova vo všetkých smeroch ako zoznamy políčok. */
export function vyskyty(pismena: readonly string[], n: number, slovo: string): number[][] {
  const z = [...slovo]
  const v: number[][] = []
  pismena.forEach((p, od) => {
    if (p !== z[0]) return
    for (const [dx, dy] of SMERY) {
      const [x, y] = [(od % n) + dx * (z.length - 1), Math.floor(od / n) + dy * (z.length - 1)]
      if (x < 0 || y < 0 || x >= n || y >= n) continue
      const kde = z.map((_, i) => od + i * (dy * n + dx))
      if (kde.every((q, i) => pismena[q] === z[i])) v.push(kde)
    }
  })
  return v
}

function uloz(slova: readonly string[], n: number, smerov: number, r: Nahoda): { readonly mriezka: string[]; readonly slova: Ulozene[] } | undefined {
  const mriezka = Array<string>(n * n).fill('')
  const von: Ulozene[] = []
  for (const slovo of slova) {
    const z = [...slovo]
    let miesto: number[] | undefined
    for (let i = 0; i < 120 && !miesto; i++) {
      const [dx, dy] = SMERY[cele(smerov, r)]!
      const [x, y] = [cele(n, r), cele(n, r)]
      const [kx, ky] = [x + dx * (z.length - 1), y + dy * (z.length - 1)]
      if (kx < 0 || ky < 0 || kx >= n || ky >= n) continue
      const kde = z.map((_, j) => (y + j * dy) * n + x + j * dx)
      if (kde.every((q, j) => mriezka[q] === '' || mriezka[q] === z[j]) && kde.some((q) => mriezka[q] === '')) miesto = kde
    }
    if (!miesto) return undefined
    miesto.forEach((q, j) => (mriezka[q] = z[j]!))
    von.push({ slovo, od: miesto[0]!, do: miesto.at(-1)! })
  }
  return { mriezka, slova: von }
}

export function vyrob(jazyk: Jazyk, tema: Tema, velkost: Velkost, r: Nahoda): StavOsemsmerovky {
  const { n, slov, smerov } = VELKOSTI[velkost]
  const vsetky = SADY[jazyk][tema].split(' ').map((s) => s.toLocaleUpperCase(jazyk)).filter((s) => [...s].length <= n - (velkost === 'mala' ? 1 : 0))
  const nevhodne = NEVHODNE[jazyk === 'ru' ? 'azbuka' : 'latinka']
  for (;;) {
    // Slovo, ktoré je časťou iného, by sa našlo na dvoch miestach.
    const vybrate: string[] = []
    for (const s of zamiesaj(vsetky, r)) if (vybrate.length < slov && !vybrate.some((v) => v.includes(s) || s.includes(v) || [...v].reverse().join('').includes(s))) vybrate.push(s)
    const u = uloz(vybrate.sort((a, b) => b.length - a.length), n, smerov, r)
    if (!u) continue
    const zasoba = [...vybrate.join('')]
    for (let pokus = 0; pokus < 40; pokus++) {
      const plna = u.mriezka.map((z) => z || zasoba[cele(zasoba.length, r)]!)
      if (vybrate.some((s) => vyskyty(plna, n, s).length !== 1)) continue
      const hola = plna.map(bezZnamienok)
      if (nevhodne.some((s) => vyskyty(hola, n, s).some((kde) => kde.some((q) => u.mriezka[q] === '')))) continue
      return { n, pismena: plna.join(''), slova: u.slova.sort((a, b) => a.slovo.localeCompare(b.slovo, jazyk)), najdene: [], pomoci: 0 }
    }
  }
}

/** Ktoré slovo leží medzi dvoma políčkami (aj odzadu); −1, keď žiadne. */
export const najdi = (u: StavOsemsmerovky, od: number, kam: number): number => u.slova.findIndex((s) => (s.od === od && s.do === kam) || (s.od === kam && s.do === od))

export function platny(x: unknown): x is StavOsemsmerovky {
  const u = x as StavOsemsmerovky | undefined
  return (
    typeof u === 'object' && u !== null && typeof u.pismena === 'string' && [...u.pismena].length === u.n * u.n && typeof u.pomoci === 'number' && Array.isArray(u.slova) && Array.isArray(u.najdene) &&
    u.slova.every((s) => ciara(u.n, s.od, s.do)?.map((q) => [...u.pismena][q]).join('') === s.slovo) && u.najdene.every((i) => i in u.slova)
  )
}
