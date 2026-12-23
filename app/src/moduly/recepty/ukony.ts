// SPDX-License-Identifier: MPL-2.0
// Zápisy receptov a jedálnička, ktoré potrebuje viac obrazoviek.

import type { Datum, IdClena, JedloDna, JedloVPlane, NoveJedlo, Priestor, Vratitelne } from '@poznamkovnik/jadro'
import { denSuboru } from '../../lib/cas'
import { jadro } from '../../lib/app.svelte'
import { posun } from './tyzden'

/** Miesto v jedálničku: deň a jedlo dňa. */
export interface Miesto {
  readonly datum: Datum
  readonly jedlo: JedloDna
}

/** Uloží jedlo aj to, kto varí. `odkial` je pôvodné miesto, ak sa jedlo presúva; to sa uvoľní. */
export async function ulozJedlo(priestor: Priestor, kam: Miesto, co: Pick<NoveJedlo, 'recept' | 'nazov' | 'poznamka'>, komu: IdClena | undefined, bolo?: JedloVPlane): Promise<Vratitelne> {
  const { recepty } = priestor
  const spat: (() => Promise<unknown>)[] = []
  const presun = bolo !== undefined && (bolo.datum !== kam.datum || bolo.jedlo !== kam.jedlo)
  const { komu: predtym, ...ostatne } = bolo ?? { komu: undefined, pre: [] }
  const v = await recepty.nastavJedlo(kam.datum, kam.jedlo, { pre: ostatne.pre, ...co, ...kam })
  spat.push(() => v.vrat())
  if (komu !== (presun ? undefined : predtym)) await recepty.pridelJedlo(kam.datum, kam.jedlo, komu)
  // Najprv nové miesto, potom uvoľniť staré: pád medzi tým nechá jedlo dvakrát, nie ani raz.
  if (presun) {
    const stare = await recepty.nastavJedlo(bolo.datum, bolo.jedlo, null)
    spat.push(() => stare.vrat())
  }
  return {
    vrat: async () => {
      for (const krok of spat.reverse()) await krok()
    },
  }
}

const TYZDNOV_DOPREDU = 8

/** Recept po zdieľaní dostal nové Id; jedálničky na najbližšie týždne naň majú ukazovať ďalej. */
export async function prepisRecept(stare: string, nove: string): Promise<void> {
  const dnes = denSuboru(new Date())
  for (const p of jadro().priestory.hodnota()) {
    for (let t = -1; t <= TYZDNOV_DOPREDU; t++) {
      for (const j of await p.recepty.tyzden(posun(dnes, t * 7)).pripravene()) if (j.recept === stare) await p.recepty.nastavJedlo(j.datum, j.jedlo, { ...j, recept: nove })
    }
  }
}
