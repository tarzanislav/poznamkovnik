// SPDX-License-Identifier: MPL-2.0
// Predpoveď z Open-Meteo priamo zo zariadenia (docs/rozhodnutia/0010-prehlad.md). Kým si človek nevyberie obec, nikam sa
// nič nepošle. Služba dostane len napísaný názov pri hľadaní, potom súradnice obce zaokrúhlené asi na kilometer.

import type { Cas, Datum } from '@poznamkovnik/jadro'
import type { MenoIkony } from '../../prvky/ikony'
import type { TextyPrehladu } from '../../texty/prehlad/sk'

export const KLUC_OBCE = 'm15.obec'
export const KLUC_PREDPOVEDE = 'm15.predpoved'

export interface Obec {
  readonly nazov: string
  /** Okres, kraj a krajina, aby sa dali rozoznať obce s rovnakým názvom. */
  readonly kde: string
  readonly sirka: number
  readonly dlzka: number
}

export type Pocasie = keyof TextyPrehladu['pocasie']['druhy']

export interface DenPredpovede {
  readonly datum: Datum
  readonly kod: number
  readonly najviac: number
  readonly najmenej: number
  /** Pravdepodobnosť zrážok v percentách. */
  readonly zrazky: number
}

export interface Predpoved {
  readonly stiahnute: Cas
  readonly teraz: { readonly teplota: number; readonly kod: number; readonly noc: boolean }
  readonly dni: readonly DenPredpovede[]
}

/** Kódy WMO, ktoré Open-Meteo používa, zjednodušené na to, čo človek vidí z okna. */
export function druhPocasia(kod: number): Pocasie {
  if (kod === 0) return 'jasno'
  if (kod <= 2) return 'polojasno'
  if (kod === 3) return 'zamracene'
  if (kod <= 48) return 'hmla'
  // Na mrznúcom daždi sa ľudia šmýkajú, preto má vlastné slovo.
  if (kod === 56 || kod === 57 || kod === 66 || kod === 67) return 'mrznuci'
  if (kod <= 57) return 'mrholenie'
  if (kod <= 67) return 'dazd'
  if (kod <= 77) return 'sneh'
  if (kod <= 82) return 'prehanky'
  if (kod <= 86) return 'sneh'
  return 'burka'
}

const IKONY: Readonly<Record<Pocasie, MenoIkony>> = {
  jasno: 'slnko', polojasno: 'polojasno', zamracene: 'oblak', hmla: 'hmla', mrholenie: 'dazd', dazd: 'dazd', mrznuci: 'sneh', sneh: 'sneh', prehanky: 'dazd', burka: 'burka',
}
export const ikonaPocasia = (kod: number, noc = false): MenoIkony => (noc && kod === 0 ? 'mesiac' : noc && kod <= 2 ? 'oblak' : IKONY[druhPocasia(kod)])

/** Od ktorého kódu WMO platí ktorý obrázok (obrazky/pocasie-*.webp); „*“ sa vo dne a v noci líši. */
const OBRAZKY: readonly (readonly [number, string])[] = [
  [96, 'burka-s-krupobitim'], [95, 'burka'], [85, 'snehove-prehanky*'], [82, 'silne-prehanky'], [80, 'prehanky*'], [77, 'snehove-zrnka'],
  [75, 'silne-snezenie'], [71, 'sneh'], [66, 'mrznuci-dazd'], [65, 'silny-dazd'], [61, 'dazd'], [56, 'mrznuce-mrholenie'], [51, 'mrholenie'],
  [48, 'namraza-hmla'], [45, 'hmla'], [3, 'zamracene'], [2, 'polojasno*'], [1, 'takmer-jasno*'], [0, 'jasno*'],
]
export const obrazokPocasia = (kod: number, noc = false): string => (OBRAZKY.find(([od]) => kod >= od)?.[1] ?? 'zamracene').replace('*', noc ? '-noc' : '-den')

const HODINA = 3_600_000
const OBNOVA = 30 * 60_000
const PO_CHYBE = 10 * 60_000

/** Najviac raz za polhodinu, po neúspechu najskôr o desať minút. */
export const trebaStiahnut = (predpoved: Predpoved | null | undefined, chyba: Cas, teraz: Cas): boolean =>
  teraz - chyba >= PO_CHYBE && (!predpoved || teraz - predpoved.stiahnute >= OBNOVA || predpoved.stiahnute > teraz)

/** Čo z uloženej predpovede ešte platí: údaj „teraz“ dve hodiny, dni od dneška. */
export function platna(p: Predpoved, dnes: Datum, teraz: Cas): { readonly teraz: Predpoved['teraz'] | undefined; readonly dni: readonly DenPredpovede[] } {
  return { teraz: teraz - p.stiahnute < 2 * HODINA ? p.teraz : undefined, dni: p.dni.filter((d) => d.datum >= dnes) }
}

async function nacitaj(adresa: string, udaje: Readonly<Record<string, string>>): Promise<Record<string, unknown>> {
  const o = await fetch(`${adresa}?${new URLSearchParams(udaje)}`, { credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store', signal: AbortSignal.timeout(10_000) })
  if (!o.ok) throw new Error(`Open-Meteo ${o.status}`)
  return (await o.json()) as Record<string, unknown>
}

export async function najdiObce(nazov: string, jazyk: string): Promise<readonly Obec[]> {
  const { results } = await nacitaj('https://geocoding-api.open-meteo.com/v1/search', { name: nazov.trim(), count: '8', language: jazyk, format: 'json' })
  return ((results ?? []) as Record<string, unknown>[]).map((r) => ({
    nazov: String(r.name),
    kde: [...new Set([r.admin2, r.admin1, r.country])].filter((x) => typeof x === 'string' && x !== '').join(', '),
    sirka: Math.round(Number(r.latitude) * 100) / 100,
    dlzka: Math.round(Number(r.longitude) * 100) / 100,
  }))
}

export async function stiahni(obec: Obec, teraz: Cas): Promise<Predpoved> {
  const v = (await nacitaj('https://api.open-meteo.com/v1/forecast', {
    latitude: String(obec.sirka),
    longitude: String(obec.dlzka),
    current: 'temperature_2m,weather_code,is_day',
    daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max',
    timezone: 'auto',
    forecast_days: '5',
  })) as { current: Record<string, number>; daily: { time: string[] } & Record<string, number[]> }
  const { current: c, daily: d } = v
  return {
    stiahnute: teraz,
    teraz: { teplota: c.temperature_2m!, kod: c.weather_code!, noc: c.is_day === 0 },
    dni: d.time.map((datum, i) => ({ datum, kod: d.weather_code![i]!, najviac: d.temperature_2m_max![i]!, najmenej: d.temperature_2m_min![i]!, zrazky: d.precipitation_probability_max![i] ?? 0 })),
  }
}
