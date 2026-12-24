// SPDX-License-Identifier: MPL-2.0
// Školský rok bez obrazovky: prázdniny podľa kraja alebo okresu, koniec polroka, návrat do školy a kalendár na tlač.
// Údaje sú v obsah/skola/rok.json (pôvod a čo každý rok skontrolovať: docs/rozhodnutia/0016-ucitelsky-kut.md).

import { type Datum, sviatky } from '@poznamkovnik/jadro'
import udaje from '../../../../obsah/skola/rok.json'
import { posun } from '../recepty/tyzden'

export const KRAJINY_SKOLY = ['SK', 'CZ'] as const
export type KrajinaSkoly = (typeof KRAJINY_SKOLY)[number]
export type DruhPrazdnin = 'jesenne' | 'vianocne' | 'polrocne' | 'jarne' | 'velkonocne' | 'letne'
export type DruhDna = 'zaciatok' | 'polrok' | 'koniec'

export interface Obdobie {
  readonly druh: DruhPrazdnin | DruhDna
  readonly od: Datum
  readonly do: Datum
  /** Kraje (SK) alebo okresy (CZ); chýba = platí všade. */
  readonly oblasti?: readonly string[]
}
export type Prazdniny = Obdobie & { readonly druh: DruhPrazdnin }

export const ROK = { nazov: udaje.skolsky_rok, od: udaje.od, do: udaje.do, overene: udaje.overene, zdroj: udaje.zdroj } as const
const OBDOBIA = { SK: udaje.SK, CZ: udaje.CZ } as unknown as Readonly<Record<KrajinaSkoly, readonly Obdobie[]>>

/** Platia údaje v tento deň? Po skončení školského roka sa neukazujú ako platné. */
export const platiRok = (dnes: Datum): boolean => dnes >= ROK.od && dnes <= ROK.do

export const jePrazdninami = (o: Obdobie): o is Prazdniny => o.druh !== 'zaciatok' && o.druh !== 'polrok' && o.druh !== 'koniec'

// ─────────── kraj a okres ───────────

const KRAJE: Readonly<Record<string, string>> = {
  BA: 'Bratislavský kraj', TT: 'Trnavský kraj', TN: 'Trenčiansky kraj', NR: 'Nitriansky kraj', ZA: 'Žilinský kraj', BB: 'Banskobystrický kraj', PO: 'Prešovský kraj', KE: 'Košický kraj',
}
export const OBLASTI: Readonly<Record<KrajinaSkoly, readonly string[]>> = {
  SK: Object.keys(KRAJE),
  CZ: OBDOBIA.CZ.flatMap((o) => o.oblasti ?? []).sort((a, b) => a.localeCompare(b, 'cs')),
}

export interface Oblast {
  readonly krajina: KrajinaSkoly
  readonly oblast: string
}
/** V nastavení účtu je `SK/BA` alebo `CZ/Kladno`. Čomu táto verzia nerozumie, akoby zvolené nebolo. */
export function rozoberOblast(text: unknown): Oblast | undefined {
  if (typeof text !== 'string') return undefined
  const krajina = KRAJINY_SKOLY.find((k) => text.startsWith(`${k}/`))
  const oblast = text.slice(3)
  return krajina && OBLASTI[krajina].includes(oblast) ? { krajina, oblast } : undefined
}
export const zlozOblast = (o: Oblast): string => `${o.krajina}/${o.oblast}`
export const menoOblasti = (o: Oblast): string => (o.krajina === 'SK' ? KRAJE[o.oblast]! : o.oblast)

// ─────────── obdobia ───────────

/** Čo platí pre danú oblasť. Kým nie je zvolená, obdobia podľa kraja chýbajú: radšej nič než cudzie prázdniny. */
export const obdobia = (krajina: KrajinaSkoly, oblast?: string): readonly Obdobie[] => OBDOBIA[krajina].filter((o) => o.oblasti === undefined || (oblast !== undefined && o.oblasti.includes(oblast)))
/** Jarné prázdniny všetkých krajov alebo okresov. */
export const jarne = (krajina: KrajinaSkoly): readonly Prazdniny[] => OBDOBIA[krajina].filter((o): o is Prazdniny => o.druh === 'jarne')

const DEN = 86_400_000
/** O koľko dní po `dnes` je `datum`. */
export const oDni = (dnes: Datum, datum: Datum): number => (Date.parse(datum) - Date.parse(dnes)) / DEN
const jeVikend = (d: Datum): boolean => [0, 6].includes(new Date(Date.parse(d)).getUTCDay())
const jeVolno = (krajina: KrajinaSkoly, d: Datum): boolean => sviatky(krajina, d, 1).some((s) => s.volno)

/** Prvý deň vyučovania po prázdninách: nie víkend, sviatok ani ďalšie prázdniny. */
export function doSkoly(o: Obdobie, krajina: KrajinaSkoly, vsetky: readonly Obdobie[]): Datum {
  let d = posun(o.do, 1)
  while (jeVikend(d) || jeVolno(krajina, d) || vsetky.some((x) => jePrazdninami(x) && x.od <= d && d <= x.do)) d = posun(d, 1)
  return d
}

export interface Teraz {
  /** Práve sú prázdniny, aj víkend na ich konci; `skola` je deň, keď sa ide znova do školy. */
  readonly prebiehaju?: Prazdniny & { readonly skola: Datum }
  readonly dalsie?: Prazdniny & { readonly skola: Datum }
}
/** Čo je s prázdninami dnes a ktoré prídu najbližšie; prázdne, keď údaje v ten deň neplatia. */
export function prazdninyTeraz(dnes: Datum, krajina: KrajinaSkoly, oblast?: string): Teraz {
  if (!platiRok(dnes)) return {}
  const vsetky = obdobia(krajina, oblast)
  const prazdniny = vsetky.filter(jePrazdninami).map((o) => ({ ...o, skola: doSkoly(o, krajina, vsetky) }))
  // České polročné a prvé jarné prázdniny delí len víkend; „do školy“ vtedy platí až po druhých, meno majú tie, ktoré sú na rade.
  return { prebiehaju: prazdniny.findLast((o) => o.od <= dnes && dnes < o.skola), dalsie: prazdniny.find((o) => o.od > dnes) }
}

// ─────────── celý rok ───────────

export interface DenRoku {
  readonly datum: Datum
  readonly den: number
  readonly prazdniny: boolean
  /** Sviatok, ktorý je dňom pracovného pokoja. */
  readonly volno: boolean
  /** Koniec polroka a vyučovania. */
  readonly vyznacny: boolean
}
/** Dvanásť mesiacov od septembra; týždeň sa začína pondelkom a dni iného mesiaca sú prázdne miesta. */
export function mesiaceRoka(krajina: KrajinaSkoly, oblast?: string): readonly { readonly prvy: Datum; readonly tyzdne: readonly (readonly (DenRoku | undefined)[])[] }[] {
  const vsetky = obdobia(krajina, oblast)
  const volna = new Set(sviatky(krajina, ROK.od, oDni(ROK.od, ROK.do) + 1).filter((s) => s.volno).map((s) => s.datum))
  const zaciatok = Number(ROK.od.slice(0, 4))
  return Array.from({ length: 12 }, (_, i) => {
    const prvy = `${zaciatok + (i > 3 ? 1 : 0)}-${String(((i + 8) % 12) + 1).padStart(2, '0')}-01`
    const dni: (DenRoku | undefined)[] = Array.from({ length: (new Date(Date.parse(prvy)).getUTCDay() + 6) % 7 }, () => undefined)
    for (let d = prvy; d.slice(0, 7) === prvy.slice(0, 7); d = posun(d, 1)) {
      const v = (o: Obdobie) => o.od <= d && d <= o.do
      dni.push({ datum: d, den: Number(d.slice(8)), prazdniny: vsetky.some((o) => jePrazdninami(o) && v(o)), volno: volna.has(d), vyznacny: vsetky.some((o) => (o.druh === 'polrok' || o.druh === 'koniec') && v(o)) })
    }
    while (dni.length % 7 > 0) dni.push(undefined)
    return { prvy, tyzdne: Array.from({ length: dni.length / 7 }, (_x, t) => dni.slice(t * 7, t * 7 + 7)) }
  })
}
