// SPDX-License-Identifier: AGPL-3.0-only
import { type IdentitaPk2, podpisAutora } from '@poznamkovnik/protokol'
import odkazy from '../../odkazy.json'

let zapis = odkazy.kluc

/** Kľúče, ktorými sa autor preukazuje (druhá polovica zápisu v odkazy.json); kým chýbajú, server odkazy odmieta (0005). */
export const autor = (): IdentitaPk2 | undefined => podpisAutora(zapis)

/** Len testy: iný kľúč. Vydaný Worker túto funkciu nikde nevolá. */
export function nastavAutora(kluc: string): void {
  zapis = kluc
}
