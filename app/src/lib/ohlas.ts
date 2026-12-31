// SPDX-License-Identifier: MPL-2.0
// Oznam o tom, čo práve urobil niekto z rodiny (0019 nákup, 0022 pridelená pripomienka), kým je aplikácia otvorená.

import { koniecTichychHodin, pasmoZariadenia, type TichyInterval } from '@poznamkovnik/jadro'
import { jeTu, smieUpozornit } from './pokoj'
import { pipni, pripravZvuk } from './zvuk'

let stlmene = false
/** Oznam sa ukáže, len nepípne; časovač, ktorý si človek sám pustil, zaznie ďalej. */
export const stlm = (ano: boolean): void => void (stlmene = ano)

/** Desať vecí po sebe je jeden oznam. */
const DAVKA = 2_500

/**
 * Chvíľu počká, či nepríde viac, potom na chvíľu, keď človek nepíše a pozerá sa, a zavolá `ukaz`. V tichých hodinách je to
 * bez zvuku. `zbadane` sa zavolá, len keď pri zariadení naozaj niekto je: počítač, pri ktorom nikto nie je, telefón umlčať
 * nesmie. Vracia zrušenie.
 */
export function ohlas(ukaz: () => void, zbadane: () => void, tiche: () => readonly TichyInterval[]): () => void {
  const skus = () => {
    // Rozpísaný text ani otvorené okno sa nikomu nepohne; skrytú stránku nikto nevidí.
    if (document.visibilityState !== 'visible' || !smieUpozornit()) return void (casovac = setTimeout(skus, 1_000))
    ukaz()
    if (jeTu()) zbadane()
    if (stlmene || koniecTichychHodin(Date.now(), tiche(), pasmoZariadenia()) !== undefined) return
    navigator.vibrate?.([60, 80, 60])
    void pipni(2, 0.15)
  }
  let casovac = setTimeout(skus, DAVKA)
  return () => clearTimeout(casovac)
}

/** Prehliadač zahrá len to, čo sa pripravilo pri ťuknutí. Vracia zrušenie. */
export function pripravOhlas(): () => void {
  const priprav = () => pripravZvuk(true)
  addEventListener('pointerup', priprav, { once: true })
  return () => removeEventListener('pointerup', priprav)
}
