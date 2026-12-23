// SPDX-License-Identifier: MPL-2.0

import type { Texty } from '../texty/sk'
import { vzhlad } from './vzhlad.svelte'

const DEN = 86_400_000

function zaciatokDna(cas: number): number {
  const d = new Date(cas)
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
}

/** O koľko dní dozadu je `cas` (0 = dnes). Počíta kalendárne dni, nie 24-hodinové úseky. */
export function dniDozadu(cas: number, teraz: number): number {
  return Math.round((zaciatokDna(teraz) - zaciatokDna(cas)) / DEN)
}

type Jazyk = Pick<Texty, 'kod'>

/** „5:00 PM“ sa píše vo všetkých jazykoch rovnako. */
const DVANAST = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', hourCycle: 'h12' })

/** Príprava formátu trvá na slabom telefóne okolo milisekundy a zoznam ho potrebuje v každom riadku, preto sa robí raz. */
const formaty = new Map<string, Intl.DateTimeFormat>()
function format(kod: string, druh: 'hodina' | 'den' | 'denRok'): Intl.DateTimeFormat {
  if (druh === 'hodina' && vzhlad.teraz.hodiny === '12') return DVANAST
  const kluc = `${kod}|${druh}`
  let f = formaty.get(kluc)
  if (!f) {
    // Deň a mesiac v poradí, na aké je človek zvyknutý. V angličtine slovom: 3/12 je pre jedného marec, pre iného december.
    const den = { day: 'numeric', month: kod.startsWith('en') ? 'short' : 'numeric' } as const
    f = new Intl.DateTimeFormat(kod, druh === 'hodina' ? { hour: 'numeric', minute: '2-digit', hourCycle: 'h23' } : druh === 'den' ? den : { ...den, year: 'numeric' })
    formaty.set(kluc, f)
  }
  return f
}

export function hodina(cas: number, t: Jazyk): string {
  return format(t.kod, 'hodina').format(cas)
}

/** Krátky údaj na okraj zošita: dnes čas, inak dátum „22. 12.“, starší rok „2025“. */
export function naOkraj(cas: number, teraz: number, t: Jazyk): string {
  if (dniDozadu(cas, teraz) <= 0) return hodina(cas, t)
  const d = new Date(cas)
  if (d.getFullYear() !== new Date(teraz).getFullYear() && dniDozadu(cas, teraz) > 180) return String(d.getFullYear())
  return format(t.kod, 'den').format(cas)
}

/** Do vety: „práve teraz“, „dnes o 14:05“, „včera o 9:30“, „3. 12. 2026“. */
export function kedy(cas: number, teraz: number, t: Texty): string {
  if (Math.abs(teraz - cas) < 60_000) return t.cas.pravTeraz
  const dni = dniDozadu(cas, teraz)
  if (dni <= 0) return t.cas.dnesO(hodina(cas, t))
  if (dni === 1) return t.cas.vceraO(hodina(cas, t))
  return datum(cas, t)
}

/**
 * Kedy bolo zariadenie naposledy aktívne. Server to zapisuje najviac raz za týždeň (0002 §4.1), preto presnejší údaj
 * neexistuje a netvárime sa, že áno.
 */
export function videneZariadenie(cas: number, teraz: number, t: Texty): string {
  return teraz - cas < 7 * DEN ? t.rodina.videneTyzden : t.rodina.videne(datum(cas, t))
}

export function datum(cas: number, t: Jazyk): string {
  return format(t.kod, 'denRok').format(cas)
}

const dlhe = new Map<string, Intl.DateTimeFormat>()
/** „12. marca“, s rokom „12. marca 1985“; `datum` je `RRRR-MM-DD`. Mesiac slovom sa číta ľahšie a v žiadnom jazyku nemýli. */
export function denSlovne(datum: string, t: Jazyk, sRokom = false): string {
  const kluc = `${t.kod}|${sRokom}`
  let f = dlhe.get(kluc)
  if (!f) dlhe.set(kluc, (f = new Intl.DateTimeFormat(t.kod, { timeZone: 'UTC', day: 'numeric', month: 'long', ...(sRokom ? { year: 'numeric' } : {}) })))
  return f.format(new Date(`${datum}T00:00:00Z`)).replace(/(\d\.?) /g, '$1\u00a0')
}

/** Názov mesiaca samostatne, „marec“; `kratko` „mar“. Mesiac je 1 až 12. */
export function menoMesiaca(mesiac: number, t: Jazyk, kratko = false): string {
  const kluc = `${t.kod}|mesiac|${kratko}`
  let f = dlhe.get(kluc)
  if (!f) dlhe.set(kluc, (f = new Intl.DateTimeFormat(t.kod, { timeZone: 'UTC', month: kratko ? 'short' : 'long' })))
  return f.format(Date.UTC(2026, mesiac - 1, 15)).replace(/\.$/, '')
}

/** „december 2026“; `datum` je ľubovoľný deň toho mesiaca. */
export function mesiacSRokom(datum: string, t: Jazyk): string {
  const kluc = `${t.kod}|mesiac a rok`
  let f = dlhe.get(kluc)
  if (!f) dlhe.set(kluc, (f = new Intl.DateTimeFormat(t.kod, { timeZone: 'UTC', month: 'long', year: 'numeric' })))
  return f.format(new Date(`${datum}T00:00:00Z`))
}

/** Dnešný dátum do názvu súboru, „2026-12-23“; podľa hodín zariadenia, nie UTC. */
export function denSuboru(d: Date): string {
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-')
}

/** Najbližšia polnoc UTC v miestnom čase (vtedy sa obnoví denný limit servera), napr. „1:00“. */
export function obnovaServera(teraz: number, t: Jazyk): string {
  return hodina(Math.floor(teraz / DEN) * DEN + DEN, t)
}

/** „4:05“ do konca platnosti kódu. */
export function odpocet(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}
