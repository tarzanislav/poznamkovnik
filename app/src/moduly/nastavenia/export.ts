// SPDX-License-Identifier: MPL-2.0
import type { NazvyExportu } from '@poznamkovnik/jadro'
import type { Texty } from '../../texty/sk'

/** Priečinky a súbory v stiahnutom súbore sa volajú tak, ako sa veci volajú na obrazovke. */
export const nazvyExportu = (t: Texty): NazvyExportu => ({
  poznamky: t.moduly.poznamky,
  zoznamy: t.moduly.nakupy,
  moje: t.nastavenia.exportMoje,
  rodina: t.moduly.rodina,
  nakup: t.nakupy.predvolenyNazov,
  bezNazvu: t.poznamky.bezNazvu,
})
