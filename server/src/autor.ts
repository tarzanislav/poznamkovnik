// SPDX-License-Identifier: AGPL-3.0-only
import { type KlucAutora, klucAutora } from '@poznamkovnik/protokol'
import odkazy from '../../odkazy.json'

let zapis = odkazy.kluc

/** Verejný kľúč autora z odkazy.json; kým chýba, server odkazy odmieta (0005). */
export const autor = (): KlucAutora | undefined => klucAutora(zapis)

/** Len testy: iný kľúč. Vydaný Worker túto funkciu nikde nevolá. */
export function nastavAutora(kluc: string): void {
  zapis = kluc
}
