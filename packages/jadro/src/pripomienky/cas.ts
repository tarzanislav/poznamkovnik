// SPDX-License-Identifier: MPL-2.0
//
// Miestny čas a pásma bez knižnice: posun pásma hovorí prehliadač (Intl), počíta sa v poradových číslach dní.
// Deň je celé číslo od 1. 1. 1970, takže sčítanie dní nikdy nenarazí na zmenu času.

import type { Cas, CasDna, Datum, MiestnyTermin } from '../rozhranie'

export const DEN = 86_400_000
const MINUTA = 60_000

// ───────── Dátumy ─────────

export const denZ = (rok: number, mesiac: number, den: number): number => Date.UTC(rok, mesiac - 1, den) / DEN
export const dniMesiaca = (rok: number, mesiac: number): number => new Date(Date.UTC(rok, mesiac, 0)).getUTCDate()
/** 1 = pondelok … 7 = nedeľa. */
export const denVTyzdni = (den: number): number => ((((den + 3) % 7) + 7) % 7) + 1

export function rozlozDen(den: number): { readonly rok: number; readonly mesiac: number; readonly den: number } {
  const d = new Date(den * DEN)
  return { rok: d.getUTCFullYear(), mesiac: d.getUTCMonth() + 1, den: d.getUTCDate() }
}

export const datumZoDna = (den: number): Datum => new Date(den * DEN).toISOString().slice(0, 10)

/** `undefined`, keď text nie je skutočný dátum rokov 1900 až 2199. */
export function denZDatumu(datum: unknown): number | undefined {
  const m = typeof datum === 'string' ? /^(19|20|21)(\d\d)-(\d\d)-(\d\d)$/u.exec(datum) : null
  if (m === null) return undefined
  const den = denZ(Number(m[1]! + m[2]!), Number(m[3]), Number(m[4]))
  return datumZoDna(den) === datum ? den : undefined
}

/** Minúty od polnoci; `undefined`, keď text nie je `HH:MM`. */
export function minutyZCasu(cas: unknown): number | undefined {
  const m = typeof cas === 'string' ? /^([01]\d|2[0-3]):([0-5]\d)$/u.exec(cas) : null
  return m === null ? undefined : Number(m[1]) * 60 + Number(m[2])
}

export const casZMinut = (minuty: number): CasDna => `${String(Math.floor(minuty / 60)).padStart(2, '0')}:${String(minuty % 60).padStart(2, '0')}`

export const jeTermin = (t: MiestnyTermin): boolean =>
  denZDatumu(t.datum) !== undefined && (t.cas === undefined || minutyZCasu(t.cas) !== undefined) && typeof t.pasmo === 'string' && t.pasmo !== ''

// ───────── Pásma ─────────

export const pasmoZariadenia = (): string => new Intl.DateTimeFormat('en-US').resolvedOptions().timeZone || 'UTC'

interface Pasmo {
  readonly format: Intl.DateTimeFormat
  /** Posun o polnoci UTC; medzi dvoma rovnakými polnocami sa nemení. */
  readonly polnoci: Map<number, number>
}
const pasma = new Map<string, Pasmo>()

function najdiPasmo(meno: string): Pasmo {
  let p = pasma.get(meno)
  if (p === undefined) {
    const vytvor = (timeZone: string): Intl.DateTimeFormat =>
      new Intl.DateTimeFormat('en-US', { timeZone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' })
    let format: Intl.DateTimeFormat
    try {
      format = vytvor(meno)
    } catch {
      // Pásmo, ktoré toto zariadenie nepozná (novšie meno, pokazený záznam): platí jeho vlastné.
      format = vytvor(pasmoZariadenia())
    }
    p = { format, polnoci: new Map() }
    pasma.set(meno, p)
  }
  return p
}

function zmerajPosun(p: Pasmo, cas: Cas): number {
  const c: Record<string, number> = {}
  for (const { type, value } of p.format.formatToParts(cas)) c[type] = Number(value)
  return Date.UTC(c['year']!, c['month']! - 1, c['day']!, c['hour']!, c['minute']!) - Math.floor(cas / MINUTA) * MINUTA
}

/** O koľko ms je miestny čas pred UTC. */
export function posunPasma(pasmo: string, cas: Cas): number {
  const p = najdiPasmo(pasmo)
  const polnoc = (den: number): number => {
    let v = p.polnoci.get(den)
    if (v === undefined) p.polnoci.set(den, (v = zmerajPosun(p, den * DEN)))
    return v
  }
  const den = Math.floor(cas / DEN)
  const v = polnoc(den)
  return v === polnoc(den + 1) ? v : zmerajPosun(p, cas)
}

/** Miestny deň a minúty od polnoci. */
export function naMiestny(pasmo: string, cas: Cas): { readonly den: number; readonly minuty: number } {
  const m = cas + posunPasma(pasmo, cas)
  const den = Math.floor(m / DEN)
  return { den, minuty: Math.floor((m - den * DEN) / MINUTA) }
}

/**
 * Okamih miestneho času. Čas, ktorý pri prechode na letný čas neexistuje, je okamih prechodu (2:30 je 3:00);
 * z času, ktorý je v noci na zimný čas dvakrát, platí prvý.
 */
export function zMiestneho(pasmo: string, den: number, minuty: number): Cas {
  const miestny = den * DEN + minuty * MINUTA
  const [pred, po] = [posunPasma(pasmo, miestny - DEN), posunPasma(pasmo, miestny + DEN)]
  const skorsi = miestny - pred
  if (pred === po || posunPasma(pasmo, skorsi) === pred) return skorsi
  if (posunPasma(pasmo, miestny - po) === po) return miestny - po
  let [od, do_] = [miestny - po, skorsi]
  while (do_ - od > MINUTA) {
    const stred = Math.floor((od + do_) / 2 / MINUTA) * MINUTA
    if (posunPasma(pasmo, stred) === pred) od = stred
    else do_ = stred
  }
  return do_
}

/** Koľko dní je od dneška do dátumu: 0 dnes, 1 zajtra, záporné už bolo. */
export const oKolkoDni = (datum: Datum, teraz: Cas, pasmo: string = pasmoZariadenia()): number => (denZDatumu(datum) ?? 0) - naMiestny(pasmo, teraz).den
