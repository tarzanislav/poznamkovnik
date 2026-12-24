// SPDX-License-Identifier: MPL-2.0
// Vyzerá výdavok ako darček? Rýchly zápis ho vtedy ponúkne len do môjho rozpočtu, aby ho obdarovaný nenašiel v spoločnom.
// Radšej častejšie než zriedka: čo sa zvolilo, svieti na štítku a ťuknutím sa zmení.

import { type Darcek, type Datum, type DenRoka, najblizsieDni, type Osoba } from '@poznamkovnik/jadro'
import type { Jazyk } from '../../texty/jazyky'
import { holyText } from '../pripomienky/rozpoznaj'

const SLOVA: Readonly<Record<Jazyk, string>> = {
  sk: String.raw`darce\p{L}*|dar(?:u|om|y|ov|mi)?|prekvapen\p{L}*`,
  cs: String.raw`darek|dark\p{L}*|dar(?:u|em|y)?|prekvapen\p{L}*`,
  en: 'gifts?|presents?|surprises?',
  de: String.raw`\p{L}*geschenk\p{L}*|mitbringsel|uberraschung\p{L}*`,
  ru: String.raw`подар\p{L}*|сюрприз\p{L}*`,
}
/** Koľko dní vopred sa meno pri výdavku berie ako darček. */
const BLIZKO = 31

const SAMOHLASKY = /[aeiouyаеёиоуыэюя]+$/u
/** Slovo v ktoromkoľvek páde: „Katka“ nájde „pre Katku“, „Peter“ aj „Petrovi“. Text aj slovo sú bez diakritiky. */
function jeV(holy: string, slovo: string): boolean {
  const kmen = slovo.replace(SAMOHLASKY, '')
  if (kmen.length < 2) return false
  // Pohyblivé e a o: Peter – Petra, Marek – Mareka aj Marka, Pavol – Pavla.
  const bezE = kmen.length > 3 ? kmen.replace(/[eo](\p{L})$/u, '$1') : kmen
  return new RegExp(String.raw`(?<![\p{L}\p{N}])(?:${kmen}|${bezE})\p{L}{0,3}(?![\p{L}\p{N}])`, 'u').test(holy)
}
const slova = (text: string | undefined): readonly string[] => holyText(text ?? '').holy.match(/\p{L}+/gu) ?? []

export interface OkolieDarceka {
  readonly jazyk: Jazyk
  readonly dnes: Datum
  readonly osoby: readonly Osoba[]
  readonly darceky: readonly Darcek[]
  readonly dni: readonly DenRoka[]
}

export function jeDarcek(text: string, { jazyk, dnes, osoby, darceky, dni }: OkolieDarceka): boolean {
  const { holy } = holyText(text)
  if (new RegExp(String.raw`(?<![\p{L}\p{N}])(?:${SLOVA[jazyk]})(?![\p{L}\p{N}])`, 'u').test(holy)) return true
  // Nápad na darček, ktorý som ešte nedal.
  if (darceky.some((d) => d.stav !== 'odovzdane' && slova(d.nazov).some((s) => s.length > 3 && jeV(holy, s)))) return true
  const blizki = new Set(najblizsieDni(dni, dnes, BLIZKO).filter((v) => v.den.druh !== 'pamiatka').map((v) => v.den.osoba))
  return osoby.some((o) => blizki.has(o.id) && [slova(o.meno)[0], slova(o.vztah)[0]].some((s) => s !== undefined && jeV(holy, s)))
}
