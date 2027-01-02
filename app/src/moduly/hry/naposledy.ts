// SPDX-License-Identifier: MPL-2.0
// Čo si človek v Oddychu naposledy otvoril, aby to nemusel hľadať medzi všetkými. Leží len v tomto zariadení.

import { jadro } from '../../lib/app.svelte'
import type { Hra } from './rozhranie'
import { precitaj, zapis } from './ulozene'
import { najdiHru } from './zoznam'

const KLUC = 'm17.naposledy'
export const NAJVIAC = 8
const zoznam = (x: unknown): string[] => (Array.isArray(x) ? x.filter((i): i is string => typeof i === 'string') : [])

/** Najnovšie prvé, každé raz. */
export const doplnNaposledy = (x: unknown, id: string): readonly string[] => [id, ...zoznam(x).filter((i) => i !== id)].slice(0, NAJVIAC)
/** Aktivita, ktorú táto verzia nemá, sa vynechá. */
export const hryNaposledy = (x: unknown): readonly Hra[] => [...new Set(zoznam(x))].flatMap((i) => najdiHru(i) ?? [])

export const zdrojNaposledy = () => jadro().nastavenia.zariadenie<unknown>(KLUC, [])
export async function zapisOtvorenie(id: string): Promise<void> {
  try {
    await zapis(KLUC, doplnNaposledy(await precitaj(KLUC), id))
  } catch {
    // Zoznam, ktorý sa nedá prečítať, sa neprepíše jedinou aktivitou.
  }
}
