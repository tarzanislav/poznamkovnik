// SPDX-License-Identifier: MPL-2.0
// Ako sa z kvetov poskladá kytica a veniec. Len čísla: kde čo leží, aké je veľké a v akom poradí sa kladie.
// Všetko je v štvorci −100 až 100. Ten istý zárodok dá vždy tú istú skladbu, preto sa ukladá len on.

import { nahodaZo } from '../nahoda'
import { druhKvetu, KVETY, type Kvet, type Vetvicka } from './kvety'

export interface Kus {
  readonly druh: Kvet | Vetvicka
  readonly x: number
  readonly y: number
  /** Polovica veľkosti: kvet má tento polomer, vetvička je dvakrát taká dlhá. */
  readonly r: number
  /** Otočenie v stupňoch. */
  readonly u: number
  readonly zrkadlo: boolean
  /** Ktorá z farieb ladenia. */
  readonly f: number
}
/** Polomer stredu venca, ktorý ostáva voľný pre text. */
export const STRED = 56
export const HUSTOTY = [0, 1, 2] as const
export type Hustota = (typeof HUSTOTY)[number]
export type Rastlina = Kvet | Vetvicka

/** Všetko sa vysádza po kruhu, uhol 0 je hore a rastie doprava. */
const na = (u: number, d: number): readonly [number, number] => [Math.sin((u * Math.PI) / 180) * d, -Math.cos((u * Math.PI) / 180) * d]
const jeKvet = (d: Rastlina): d is Kvet => d in KVETY
const vyber = <T,>(zo: readonly T[], i: number): T => zo[((i % zo.length) + zo.length) % zo.length]!
const DROBNE: readonly Rastlina[] = ['margareta', 'nevadza', 'ceresna', 'narcis', 'tulipan']
/** Vetvičky, ktoré sú samy kyticou (bobule, cezmína), stoja pri kvetoch, nie medzi listami. */
const OZDOBNE: readonly Rastlina[] = ['cezmina', 'bobule', 'levandula', 'zavoj', 'bahniatka']
function rozdel(druhy: readonly Rastlina[]) {
  const kvety = druhy.filter(jeKvet)
  const velke = kvety.filter((k) => !DROBNE.includes(k))
  const male = kvety.filter((k) => DROBNE.includes(k))
  const listy = druhy.filter((d) => !jeKvet(d) && !OZDOBNE.includes(d))
  return { velke: velke.length > 0 ? velke : male, male: male.length > 0 ? male : velke, listy, ozdoby: druhy.filter((d) => OZDOBNE.includes(d)) }
}
const velkost = (d: Rastlina, r: number) => r * druhKvetu(d).v

/** Najbližší bod kusa k stredu venca. Vetvička je úzka, preto sa meria po jej osi a bokoch. */
export function odStredu(k: Kus): number {
  if (jeKvet(k.druh)) return Math.hypot(k.x, k.y) - k.r
  const [ax, ay] = na(k.u, k.r)
  const [bx, by] = na(k.u + 90, k.r * 0.5)
  const body = [[1, 0], [0.6, 0.6], [0.6, -0.6], [0, 1], [0, -1], [-0.6, 0.85], [-0.6, -0.85], [-1, 0]] as const
  return Math.min(...body.map(([a, b]) => Math.hypot(k.x + ax * a + bx * b, k.y + ay * a + by * b)))
}

const STYLY = ['plny', 'polmesiac', 'dva', 'tri', 'polmesiac', 'plny'] as const

export function veniec(zarodok: number, druhy: readonly Rastlina[], hustota: Hustota): readonly Kus[] {
  const r = nahodaZo(zarodok)
  const styl = vyber(STYLY, Math.floor(r() * STYLY.length))
  const { velke, male, listy, ozdoby } = rozdel(druhy)
  const zaklad: Kus[] = []
  const hore: Kus[] = []
  const smer = r() < 0.5 ? 1 : -1
  const natoc = r() * 360
  /** Kde sú kvety nahustené a ako ďaleko od tých miest ešte rastú listy. */
  const ohniska = styl === 'polmesiac' ? [150 + r() * 120] : styl === 'dva' ? [natoc, natoc + 180] : styl === 'tri' ? [natoc, natoc + 120, natoc + 240] : []
  const dosah = styl === 'polmesiac' ? 128 : styl === 'dva' ? 84 : styl === 'tri' ? 62 : 360
  const hustotaV = (u: number) => (ohniska.length === 0 ? 1 : Math.max(0, 1 - Math.min(...ohniska.map((o) => Math.abs(((u - o + 540) % 360) - 180))) / dosah))

  // Dva rady listov: vonkajší sa rozbieha von, vnútorný sa pritúli k prútiku.
  const zelen = listy.length > 0 ? listy : []
  const rad = (n: number, d: number, v: number, naklon: number, posun: number) => {
    for (let i = 0; i < n; i++) {
      const u = natoc + ((i + posun) * 360) / n + r() * 6 - 3
      const h = hustotaV(u)
      if (h <= 0.04 || zelen.length === 0) continue
      const druh = vyber(zelen, i + Math.floor(r() * 1.4))
      const q = v * (0.72 + 0.28 * Math.min(1, h * 2)) * (0.92 + r() * 0.16) * (druhKvetu(druh).v < 0.9 ? 0.75 : 1)
      // V polmesiaci rastú listy od ohniska na obe strany, v plnom venci dookola jedným smerom.
      const o = ohniska.length > 0 ? ohniska.reduce((a, b) => (Math.abs(((u - a + 540) % 360) - 180) <= Math.abs(((u - b + 540) % 360) - 180) ? a : b)) : 0
      const s = ohniska.length > 0 ? (((u - o + 540) % 360) - 180 >= 0 ? 1 : -1) : smer
      const [x, y] = na(u, d + r() * 2)
      zaklad.push({ druh, x, y, r: q, u: u + s * (90 - naklon - r() * 8), zrkadlo: r() < 0.5, f: 0 })
    }
  }
  const n = [11, 15, 19][hustota]!
  rad(n, 77, 21, 30, 0)
  rad(n, 72, 17, -4, 0.5)
  if (hustota > 0) rad(Math.round(n * 0.8), 80, 15, 52, 0.25)

  const volne = (x: number, y: number, v: number, tesno: number) => hore.every((k) => Math.hypot(k.x - x, k.y - y) >= (k.r + v) * tesno)
  const daj = (druh: Rastlina, u: number, d: number, v: number, tesno = 0.78): boolean => {
    const q = velkost(druh, v)
    // Kvet sa oprie o vonkajší okraj alebo o voľný stred, nikdy doň nevojde.
    const dd = Math.min(99 - q, Math.max(STRED + 1.5 + q, d))
    const [x, y] = na(u, dd)
    if (!volne(x, y, q, tesno)) return false
    hore.push({ druh, x, y, r: Math.min(q, (99 - STRED - 1.5) / 2), u: druh === 'tulipan' ? u + (r() * 40 - 20) : r() * 60 - 30, zrkadlo: r() < 0.5, f: Math.floor(r() * 4) })
    return true
  }
  const ozdob = (u: number, d: number, v: number, s: number, naklon = 24) => {
    if (ozdoby.length === 0) return
    const druh = vyber(ozdoby, Math.floor(r() * ozdoby.length))
    const q = v * (druh === 'cezmina' ? 0.8 : 1)
    const [x, y] = na(u, d)
    zaklad.push({ druh, x, y, r: q, u: u + s * (90 - naklon), zrkadlo: r() < 0.5, f: 1 })
  }

  if (velke.length > 0) {
    if (ohniska.length === 0) {
      // Plný veniec: veľké kvety pravidelne, medzi ne menšie, trochu von a dnu.
      const p = [5, 7, 9][hustota]!
      for (let i = 0; i < p; i++) daj(vyber(velke, i), natoc + (i * 360) / p, 77 + r() * 3, [20.5, 19, 17][hustota]! * (i % 2 ? 0.86 : 1))
      for (let i = 0; i < p; i++) {
        const u = natoc + ((i + 0.5) * 360) / p
        daj(vyber(male, i), u - 5 + r() * 4, 70 + r() * 4, 11.5)
        daj(vyber(male, i + 1), u + 6 + r() * 4, 86 + r() * 4, 10)
        if (i % 2 === 0) ozdob(u + 12, 82, 17, smer)
      }
    } else
      ohniska.forEach((o, j) => {
        const v = (styl === 'polmesiac' ? 21.5 : styl === 'dva' ? 20 : 17.5) * (styl === 'dva' && j === 1 ? 0.84 : 1)
        daj(vyber(velke, j), o, 78, v)
        for (const s of [-1, 1]) {
          ozdob(o + s * (v * 2 + 6), 82, 20, s)
          ozdob(o + s * (v * 1.4 + 20), 75, 16, s, 4)
          daj(vyber(velke, j + 1 + (s > 0 ? 1 : 0)), o + s * v * 1.42, 78 + r() * 4, v * 0.84)
          daj(vyber(male, j + (s > 0 ? 1 : 0)), o + s * v * 0.84, 92, 10.5)
          daj(vyber(male, j + 2), o + s * v * 0.86, 64, 9)
          daj(vyber(male, j + (s > 0 ? 0 : 1)), o + s * v * 2.35, 76 + r() * 5, 12)
          if (hustota > 0) daj(vyber(male, j + 1), o + s * v * 2.95, 79 + r() * 4, 9.5)
          if (hustota > 1 && styl !== 'tri') (daj(vyber(velke, j + 2), o + s * v * 3.6, 78, v * 0.62), daj(vyber(male, j), o + s * v * 4.4, 77, 8.5))
        }
      })
  } else for (let i = 0; i < [5, 7, 9][hustota]!; i++) ozdob(natoc + (i * 360) / [5, 7, 9][hustota]!, 80, 19, smer)

  // Väčšie kvety ležia navrchu. Čo by zasiahlo do voľného stredu, sa odsunie von.
  const von = (k: Kus): Kus => {
    let q = k
    for (let i = 0; i < 40 && odStredu(q) < STRED; i++) {
      const d = Math.hypot(q.x, q.y) || 1
      q = { ...q, x: q.x * (1 + 1 / d), y: q.y * (1 + 1 / d), r: q.r * 0.985 }
    }
    return q
  }
  return [...zaklad, ...[...hore].sort((a, b) => a.r - b.r)].map(von)
}

/** Kde je kytica zviazaná. */
export const UZOL = { x: 0, y: 46 } as const

export function kytica(zarodok: number, druhy: readonly Rastlina[], hustota: Hustota): { readonly vzadu: readonly Kus[]; readonly kvety: readonly Kus[]; readonly vpredu: readonly Kus[] } {
  const r = nahodaZo(zarodok)
  const { velke, male, listy, ozdoby } = rozdel(druhy)
  const zelen: readonly Rastlina[] = listy.length + ozdoby.length > 0 ? [...listy, ...ozdoby] : []
  const vzadu: Kus[] = []
  const vpredu: Kus[] = []
  const kvety: Kus[] = []
  // Vejár vetvičiek za kvetmi; vyrastajú zo zviazaného miesta.
  const n = zelen.length > 0 ? [7, 9, 11][hustota]! : 0
  const poradie = Array.from({ length: n }, (_, i) => i).sort((a, b) => Math.abs(b - (n - 1) / 2) - Math.abs(a - (n - 1) / 2))
  for (const i of poradie) {
    const k = (i / (n - 1)) * 2 - 1
    const u = k * 64 + r() * 8 - 4
    const d = 142 - Math.abs(k) * 34 + r() * 8 - 4
    const druh = vyber(zelen, i + Math.floor(zarodok % 7))
    const dlzka = druhKvetu(druh).v < 0.9 ? 30 : 46
    const [x, y] = na(u, d - dlzka)
    vzadu.push({ druh, x: x + UZOL.x, y: y + UZOL.y, r: dlzka, u, zrkadlo: r() < 0.5, f: 1 })
  }
  // Kratšie vetvičky vyplnia vnútro, aby medzi kvetmi nebolo vidno papier.
  const vypln = listy.length > 0 ? listy : zelen
  if (vypln.length > 0)
    for (let i = 0; i < 9; i++) {
      const u = -72 + i * 18 + r() * 8 - 4
      const [x, y] = na(u, 58 + (i % 2) * 22)
      vzadu.push({ druh: vyber(vypln, i), x, y: y + UZOL.y, r: druhKvetu(vyber(vypln, i)).v < 0.9 ? 24 : 31, u, zrkadlo: r() < 0.5, f: 1 })
    }
  // Kvety v oblúku: každý si vyberie z niekoľkých miest to najvoľnejšie.
  const miesto = (v: number, k: number): readonly [number, number] => {
    let naj: readonly [number, number] = [0, -22]
    let skore = -Infinity
    for (let i = 0; i < 26; i++) {
      const [u, d] = [r() * 360, Math.sqrt(r()) * k]
      const [x, y] = [Math.sin((u * Math.PI) / 180) * d * 62, -24 - Math.cos((u * Math.PI) / 180) * d * 50]
      if (y + v * 0.7 > 34) continue
      const blizko = kvety.length > 0 ? Math.min(...kvety.map((q) => Math.hypot(q.x - x, q.y - y) - (q.r + v) * 0.8)) : 0
      // Prázdne miesta pri strede majú prednosť, aby v kytici nebola diera.
      const s = Math.min(blizko, 3) * 3 - Math.hypot(x, y + 24) * 0.12
      if (s > skore) ((skore = s), (naj = [x, y]))
    }
    return skore > -14 ? naj : [NaN, NaN]
  }
  const daj = (druh: Rastlina, v: number, k: number) => {
    const q = velkost(druh, v)
    const [x, y] = kvety.length === 0 ? [r() * 14 - 7, -20 + r() * 8] : miesto(q, k)
    if (Number.isNaN(x)) return
    const u = (Math.atan2(x, UZOL.y - y) * 180) / Math.PI
    kvety.push({ druh, x, y, r: q, u: druh === 'tulipan' ? u * 0.9 : u * 0.4 + r() * 30 - 15, zrkadlo: r() < 0.5, f: Math.floor(r() * 4) })
  }
  if (velke.length > 0) {
    const [a, b] = [[5, 7, 10][hustota]!, [5, 8, 11][hustota]!]
    for (let i = 0; i < a; i++) daj(vyber(velke, i), (i === 0 ? 26 : 22 - (i % 3) * 1.6) * [1.06, 1, 0.9][hustota]!, 0.86)
    for (let i = 0; i < b; i++) daj(vyber(male, i), 14.5 - (i % 3) * 1.2, 1.06)
  }
  else if (ozdoby.length > 0) for (let i = 0; i < [4, 6, 8][hustota]!; i++) daj(vyber(ozdoby, i), 28, 0.9)
  kvety.sort((p, q) => Math.hypot(q.x, (q.y + 20) * 1.1) - q.r * 0.6 - (Math.hypot(p.x, (p.y + 20) * 1.1) - p.r * 0.6))
  // Golier z listov pod kvetmi zakryje miesto, kde sa stonky zbiehajú.
  const golier = listy.length > 0 ? listy : []
  if (golier.length > 0)
    for (const [u, d, v] of [[-100, 34, 21], [100, 34, 21], [-74, 37, 22], [74, 37, 22], [-22, 30, 17], [22, 30, 17], [-50, 25, 15], [50, 25, 15]] as const) {
      const [x, y] = na(u, d)
      vpredu.push({ druh: vyber(golier, Math.round(Math.abs(u) / 9)), x: x * 0.9, y: y * 0.9 + 32, r: v * (0.94 + r() * 0.12), u: u * 1.06 + r() * 8 - 4, zrkadlo: r() < 0.5, f: 0 })
    }
  return { vzadu, kvety, vpredu }
}

// ── Farby ──
export const LADENIA = ['prirodne', 'ruzove', 'broskynove', 'biele', 'fialove', 'modre', 'slnecne', 'vianocne'] as const
export type Ladenie = (typeof LADENIA)[number]
/** Hlavná, druhá, svetlá a výrazná farba kvetov, zeleň; prírodné ladenie nechá kvetom ich vlastné. */
const FARBY: Readonly<Record<Exclude<Ladenie, 'prirodne'>, readonly [string, string, string, string, string]>> = {
  ruzove: ['#ee7f9a', '#f7b4c6', '#fdeef0', '#cf4b72', '#93b18f'],
  broskynove: ['#f59b7c', '#fbc49e', '#fff0e2', '#e0694f', '#a3b489'],
  biele: ['#fffaf3', '#f7ecdd', '#ffffff', '#f3ddc2', '#9db89a'],
  fialove: ['#a383d8', '#cdb4ec', '#f5eefb', '#7b56b6', '#94b09d'],
  modre: ['#6f95dc', '#a9c6ee', '#f2f7fd', '#4563b8', '#8fb0a6'],
  slnecne: ['#f8c23e', '#fbdc7e', '#fffbea', '#ee8a3a', '#8fb36a'],
  vianocne: ['#c62f3c', '#e25a58', '#fff8ef', '#9c1f33', '#3f7d55'],
}
/** Kvety, ktoré spozná každý podľa farby, si ju nechajú. */
const STALE: Readonly<Partial<Record<Rastlina, number>>> = { margareta: 2, sasanka: 2 }
export function farbaKusa(druh: Rastlina, f: number, ladenie: Ladenie): string {
  const vlastna = druhKvetu(druh).farba
  if (ladenie === 'prirodne' || druh === 'slnecnica' || druh === 'zavoj' || druh === 'bahniatka') return vlastna
  const l = FARBY[ladenie]
  if (!jeKvet(druh)) return druh === 'levandula' ? (ladenie === 'fialove' || ladenie === 'modre' ? vlastna : l[1]) : druh === 'bobule' ? l[3] : ladenie === 'vianocne' || druh === 'cecina' || druh === 'cezmina' ? vlastna : l[4]
  const stala = STALE[druh]
  return stala !== undefined ? l[stala]! : l[([0, 1, 0, 3] as const)[f % 4]!]!
}
/** Farba stuhy, ktorá k ladeniu pristane. */
export const STUHA_LADENIA: Readonly<Record<Ladenie, string>> = { prirodne: '#e8637c', ruzove: '#e0607f', broskynove: '#ee8d72', biele: '#e8d3b8', fialove: '#8f6fd0', modre: '#5b7fd0', slnecne: '#f0a93a', vianocne: '#c62f3c' }
/** Tri bodky do výberu ladenia. */
export const vzorkaLadenia = (l: Ladenie): readonly string[] => (l === 'prirodne' ? ['#f8bd33', '#e2453c', '#4f74d9'] : [FARBY[l][0], FARBY[l][1], FARBY[l][3]])
