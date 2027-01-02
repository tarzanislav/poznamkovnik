// SPDX-License-Identifier: MPL-2.0
import { jadro } from '../../../lib/app.svelte'
import { denSuboru } from '../../../lib/cas'
import { pripravTexty } from '../texty.svelte'
import { DORASTENA, kvapiek, mojeKvapky, naZahone } from './logika'
import Obsah from './RiadokNaPrehlade.svelte'
import { udalosti } from './veci'

/** Riadok na Prehľad, keď mám kvapku a je ju kam vyliať; inak `undefined`. */
export async function riadokNaPrehlad(): Promise<typeof Obsah | undefined> {
  const { rodina, sukromny } = jadro()
  const spolocny = await rodina.priestor.pripravene()
  const zahrada = (spolocny ?? sukromny)?.zahrada
  if (!sukromny || !zahrada) return undefined
  const [s, veci] = await Promise.all([zahrada.stav.pripravene(), udalosti(spolocny), pripravTexty()])
  const moja = naZahone(s, zahrada.ja)
  return moja && kvapiek(s, moja) < DORASTENA && mojeKvapky(veci, s, zahrada.ja, denSuboru(new Date())).length > 0 ? Obsah : undefined
}
