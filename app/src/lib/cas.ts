// SPDX-License-Identifier: MPL-2.0

import type { Texty } from '../texty/sk'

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

export function hodina(cas: number, t: Jazyk): string {
  return new Date(cas).toLocaleTimeString(t.kod, { hour: 'numeric', minute: '2-digit' })
}

/** Deň a mesiac v poradí, na aké je človek zvyknutý. V angličtine slovom: 3/12 je pre jedného marec, pre iného december. */
function vDatume(cas: number, t: Jazyk, rok: boolean): string {
  const mesiac = t.kod.startsWith('en') ? 'short' : 'numeric'
  return new Date(cas).toLocaleDateString(t.kod, { day: 'numeric', month: mesiac, ...(rok ? { year: 'numeric' } : {}) })
}

/** Krátky údaj na okraj zošita: dnes čas, inak dátum „22. 12.“, starší rok „2025“. */
export function naOkraj(cas: number, teraz: number, t: Jazyk): string {
  if (dniDozadu(cas, teraz) <= 0) return hodina(cas, t)
  const d = new Date(cas)
  if (d.getFullYear() !== new Date(teraz).getFullYear() && dniDozadu(cas, teraz) > 180) return String(d.getFullYear())
  return vDatume(cas, t, false)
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
  return vDatume(cas, t, true)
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
