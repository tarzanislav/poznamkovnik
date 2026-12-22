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

export function hodina(cas: number, t: Pick<Texty, 'kod'>): string {
  return new Date(cas).toLocaleTimeString(t.kod, { hour: 'numeric', minute: '2-digit' })
}

/** Krátky údaj na okraj zošita: dnes čas, inak dátum „22. 12.“, starší rok „2025“. */
export function naOkraj(cas: number, teraz: number, t: Pick<Texty, 'kod'>): string {
  if (dniDozadu(cas, teraz) <= 0) return hodina(cas, t)
  const d = new Date(cas)
  if (d.getFullYear() !== new Date(teraz).getFullYear() && dniDozadu(cas, teraz) > 180) return String(d.getFullYear())
  return `${d.getDate()}. ${d.getMonth() + 1}.`
}

/** Do vety: „práve teraz“, „dnes o 14:05“, „včera o 9:30“, „3. 12. 2026“. */
export function kedy(cas: number, teraz: number, t: Texty): string {
  if (Math.abs(teraz - cas) < 60_000) return t.cas.pravTeraz
  const dni = dniDozadu(cas, teraz)
  if (dni <= 0) return t.cas.dnesO(hodina(cas, t))
  if (dni === 1) return t.cas.vceraO(hodina(cas, t))
  return datum(cas)
}

export function datum(cas: number): string {
  const d = new Date(cas)
  return `${d.getDate()}. ${d.getMonth() + 1}. ${d.getFullYear()}`
}

/** Najbližšia polnoc UTC v miestnom čase (vtedy sa obnoví denný limit servera), napr. „1:00“. */
export function obnovaServera(teraz: number, t: Pick<Texty, 'kod'>): string {
  return hodina(Math.floor(teraz / DEN) * DEN + DEN, t)
}

/** „4:05“ do konca platnosti kódu. */
export function odpocet(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}
