// SPDX-License-Identifier: MPL-2.0
//
// Koľko veci treba kúpiť: čo napísal človek a čo pridali recepty (0012, časť Dáta). Čisté funkcie, používajú ich aj obrazovky.
//
//  - `z_receptov`: mapa Id receptu → množstvo. Každý recept má vlastný kľúč, preto sa odoslania z dvoch telefónov bez
//    spojenia sčítajú a to isté odoslané dvakrát sa ráta raz.
//  - `mnozstvo` { pocet, jednotka, rucne }: `rucne` je časť od človeka. Súčet sa ráta pri čítaní; `pocet` je jeho odpis pre
//    verziu 0.1.2, ktorá o receptoch nevie.
//  - Bez `rucne` množstvo naposledy zapísala 0.1.2 (alebo recept ešte nič neposlal): jej číslo je celé množstvo.

import { objekt, textAleboNic } from '../dokumenty/hodnoty'
import type { Id, Jednotka, Polozka, ZReceptov } from '../rozhranie'

const MIERY: Readonly<Record<string, readonly [string, number]>> = { ks: ['ks', 1], g: ['g', 1], kg: ['g', 1000], ml: ['ml', 1], l: ['ml', 1000], bal: ['bal', 1] }
/** Základná miera a koľko jej je v jednotke; číslo bez jednotky sú kusy. */
const miera = (jednotka: string | undefined): readonly [string, number] => MIERY[jednotka ?? 'ks'] ?? [jednotka!, 1]
const cislo = (x: unknown): number => Number(x) || 0
const naText = (n: number): string => String(Math.round(n * 1000) / 1000)
/** Menej než tisícina je nula. */
const nic = (n: number): boolean => n < 0.001

/** Koľko poslal jeden recept. */
export interface Prispevok {
  readonly pocet: string
  readonly jednotka: string
}
/** Množstvo rozobrané na časti. */
export interface Kolko {
  /** V čom sa množstvo ukazuje. */
  readonly jednotka: string | undefined
  /** Od človeka, v základnej miere; záporné, keď z receptov ubral. `undefined`: vec je bez množstva. */
  readonly rucne: number | undefined
  readonly recepty: ReadonlyMap<Id, Prispevok>
}

const vZakladnej = (p: Prispevok): number => cislo(p.pocet) * miera(p.jednotka)[1]
/** Príspevky v miere `m`; gramy s kusmi sa sčítať nedajú. */
const vMiere = (recepty: Kolko['recepty'], m: string) => [...recepty].filter(([, p]) => miera(p.jednotka)[0] === m)
/** Koľko spolu treba pre recepty. Pol cibule sa kúpiť nedá, dve polky sú jedna. */
function preRecepty({ jednotka, recepty }: Pick<Kolko, 'jednotka' | 'recepty'>): number {
  const [m] = miera(jednotka)
  const n = vMiere(recepty, m).reduce((s, [, p]) => s + vZakladnej(p), 0)
  return m === 'ks' ? Math.ceil(n - 1e-6) : n
}

/** Z polí `mnozstvo` a `z_receptov` tak, ako sú v dokumente. */
export function rozoberMnozstvo(mnozstvo: unknown, prispevky: unknown): Kolko {
  const m = objekt(mnozstvo)
  const recepty = new Map<Id, Prispevok>()
  for (const [id, x] of Object.entries(objekt(prispevky)).sort(([a], [b]) => (a < b ? -1 : 1))) {
    const { pocet, jednotka } = objekt(x)
    if (typeof pocet === 'string' && typeof jednotka === 'string') recepty.set(id, { pocet, jednotka })
  }
  const [pocet, rucne] = [textAleboNic(m['pocet']), textAleboNic(m['rucne'])]
  let jednotka = textAleboNic(m['jednotka'])
  if (rucne !== undefined) {
    // Človek množstvo zmazal a recept z iného telefónu ho v tej istej chvíli poslal.
    if (pocet === undefined && jednotka === undefined) jednotka = [...recepty.values()].map((p) => p.jednotka).find((j) => j !== 'ks')
    return { jednotka, rucne: cislo(rucne) * miera(jednotka)[1], recepty }
  }
  return { jednotka, rucne: pocet === undefined ? undefined : cislo(pocet) * miera(jednotka)[1] - preRecepty({ jednotka, recepty }), recepty }
}

type Mnozstvo = Pick<Polozka, 'mnozstvo' | 'jednotka' | 'z_receptov'>

/** Čo vidí človek. */
export function ukazMnozstvo(mnozstvo: unknown, prispevky: unknown): Mnozstvo {
  const k = rozoberMnozstvo(mnozstvo, prispevky)
  const jednotka = k.jednotka as Jednotka | undefined
  const [m, nasobok] = miera(jednotka)
  const moje = vMiere(k.recepty, m)
  // Bez receptov je množstvo presne to, čo niekto napísal.
  if (moje.length === 0) return { mnozstvo: textAleboNic(objekt(mnozstvo)['pocet']), jednotka }
  const z_receptov: ZReceptov = { jednotka: m as Jednotka, kolko: Object.fromEntries(moje.map(([id, p]) => [id, naText(vZakladnej(p))])) }
  const spolu = k.rucne === undefined ? 0 : k.rucne + preRecepty(k)
  return nic(spolu) ? { z_receptov } : { mnozstvo: naText(spolu / nasobok), jednotka, z_receptov }
}

/** Hodnota poľa `mnozstvo`. */
export function poleMnozstva(k: Kolko): object {
  const [, nasobok] = miera(k.jednotka)
  const rucne = k.rucne ?? 0
  const spolu = rucne + preRecepty(k)
  return { ...(nic(spolu) ? {} : { pocet: naText(spolu / nasobok) }), ...(k.jednotka === undefined ? {} : { jednotka: k.jednotka }), rucne: naText(rucne / nasobok) }
}

export const naPrispevky = (z: ZReceptov | null | undefined): ReadonlyMap<Id, Prispevok> =>
  new Map(z ? Object.entries(z.kolko).map(([id, pocet]) => [id, { pocet, jednotka: z.jednotka }]) : [])

/** Človek napísal celé množstvo: čo je v ňom nad recepty (alebo pod ne), je jeho. Keď ho zmaže, neplatia ani recepty. */
export function napisMnozstvo(recepty: Kolko['recepty'], pocet: string | null | undefined, jednotka: string | null | undefined): Kolko {
  if (pocet == null) return { jednotka: jednotka ?? undefined, rucne: 0, recepty: new Map() }
  const j = jednotka ?? undefined
  return { jednotka: j, rucne: cislo(pocet) * miera(j)[1] - preRecepty({ jednotka: j, recepty }), recepty }
}

/**
 * Recepty pošlú, koľko potrebujú: nahradí to, čo tie isté poslali minule, ostatné ostane. Čo človek z minulého množstva
 * ubral, sa tým doplní. `jednotka`: v čom sa ukáže vec, ktorá množstvo nemala.
 */
export function pridajPrispevky(k: Kolko, z: ZReceptov, jednotka: Jednotka | undefined): Kolko {
  if (k.rucne === undefined || nic(k.rucne + preRecepty(k))) return { jednotka, rucne: 0, recepty: naPrispevky(z) }
  return { jednotka: k.jednotka, rucne: Math.max(k.rucne, 0), recepty: new Map([...k.recepty, ...naPrispevky(z)]) }
}

/** Tú istú vec poslali recepty z dvoch telefónov: každý recept sa ráta raz (platí väčšie množstvo), čo pridal človek, sa sčíta. */
export function spojKolko(veci: readonly Kolko[]): Kolko {
  const recepty = new Map<Id, Prispevok>()
  for (const k of veci) {
    for (const [id, p] of k.recepty) {
      const uz = recepty.get(id)
      if (uz === undefined || vZakladnej(p) > vZakladnej(uz)) recepty.set(id, p)
    }
  }
  return { jednotka: veci[0]!.jednotka, rucne: veci.reduce((n, k) => n + (k.rucne ?? 0), 0), recepty }
}

// ───────── To isté nad hotovými položkami ─────────

export const kolkoPolozky = (p: Mnozstvo): Kolko => rozoberMnozstvo({ pocet: p.mnozstvo, jednotka: p.jednotka }, Object.fromEntries(naPrispevky(p.z_receptov)))
export const mnozstvoPolozky = (k: Kolko): Mnozstvo => ukazMnozstvo(poleMnozstva(k), Object.fromEntries(k.recepty))
export const spojMnozstva = (veci: readonly Mnozstvo[]): Mnozstvo => mnozstvoPolozky(spojKolko(veci.map(kolkoPolozky)))
/** Čo k rovnakej veci napísal ktokoľvek, má byť vidno. */
export const spojPoznamky = (poznamky: readonly (string | undefined)[]): string | undefined => [...new Set(poznamky.filter((x) => x))].join(', ') || undefined
