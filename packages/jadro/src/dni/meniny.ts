// SPDX-License-Identifier: MPL-2.0
//
// Kedy má človek meniny. Kalendár aj zdrobneniny (obsah/meniny) dodá volajúci, jadro ich v sebe nemá.

import { normalizujNazov } from '../pomocky'
import type { DenVRoku, KalendarMenin, Zdrobneniny } from '../rozhranie'

export interface NajdeneMeniny {
  /** Meno, ktoré je v kalendári; pri „Katka“ je to „Katarína“. */
  readonly meno: string
  /** Od začiatku roka; platí prvý, ostatné sú na výber. */
  readonly dni: readonly DenVRoku[]
}

const DEN = /^\d\d-\d\d$/
const mena = (zoznam: string): readonly string[] => zoznam.split(',').map((m) => m.trim()).filter((m) => m !== '')

/**
 * Meno sa hľadá také, ako je napísané, potom bez diakritiky a nakoniec medzi zdrobneninami. Z viacerých slov („teta Eva“)
 * platí prvé, ktoré meniny má. Keď zdrobnenina patrí viacerým menám, na výber sú dni všetkých.
 */
export function najdiMeniny(meno: string, kalendar: KalendarMenin, zdrobneniny: Zdrobneniny): NajdeneMeniny | undefined {
  const dni = (sedi: (m: string) => boolean): readonly (readonly [string, DenVRoku])[] =>
    Object.entries(kalendar).flatMap(([den, zoznam]) => (DEN.test(den) ? mena(zoznam).filter(sedi).map((m) => [m, den] as const) : []))
  for (const slovo of meno.split(/[\s\-–]+/u)) {
    const holy = normalizujNazov(slovo)
    if (holy === '') continue
    const presne = (m: string): boolean => m.toLowerCase() === slovo.toLowerCase()
    const zhruba = (m: string): boolean => normalizujNazov(m) === holy
    const zoZdrobnenin = (sedi: (m: string) => boolean) => Object.entries(zdrobneniny).flatMap(([zaklad, tvary]) => (!zaklad.startsWith('_') && mena(tvary).some(sedi) ? dni((m) => m === zaklad) : []))
    // „Věrunka“ je Věra a „Verunka“ Veronika, preto má aj pri zdrobneninách prednosť presný zápis.
    const najdene = [() => dni(presne), () => dni(zhruba), () => zoZdrobnenin(presne), () => zoZdrobnenin(zhruba)].map((f) => f()).find((x) => x.length > 0)
    if (najdene !== undefined) return { meno: najdene[0]![0], dni: [...new Set(najdene.map(([, den]) => den))] }
  }
  return undefined
}
