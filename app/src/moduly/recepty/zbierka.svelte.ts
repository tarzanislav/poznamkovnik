// SPDX-License-Identifier: MPL-2.0
// Načítanie zbierky, až keď ju niekto otvorí, a jej texty. Texty sú tu, lebo zbierka je len v dvoch jazykoch.

import type { Priestor, Recept } from '@poznamkovnik/jadro'
import { jadro } from '../../lib/app.svelte'
import { vzhlad } from '../../lib/vzhlad.svelte'
import { sNezlomitelnymi } from '../../texty/medzery'
import { type TextyZbierky, zbierka as texty } from '../../texty/recepty/zbierka'
import { type JazykZbierky, maZbierku, novyZoZbierky, type ReceptZbierky, zlozZbierku } from './zbierka'

const T: Readonly<Record<JazykZbierky, TextyZbierky>> = { sk: sNezlomitelnymi(texty.sk, 'sk'), cs: sNezlomitelnymi(texty.cs, 'cs') }
/** Texty zbierky; v jazyku, v ktorom zbierka nie je, nič. */
export const ztxt = (): TextyZbierky | undefined => {
  const { jazyk } = vzhlad.teraz
  return maZbierku(jazyk) ? T[jazyk] : undefined
}

/** Hľadaný text; návrat z receptu ho nechá tak. Vybraná časť je v adrese (#/recepty/cast/…), aby ju tlačidlo Späť zrušilo. */
export const filter = $state({ hladane: '' })

/** Kde bol človek v ktorom zozname a koľko z neho už bolo vykreslené. Drží sa len, kým sú Recepty otvorené. */
export const miesta = new Map<string, { readonly posun: number; readonly kolko: number }>()

const nacitane = new Map<JazykZbierky, readonly ReceptZbierky[]>()
export async function nacitajZbierku(jazyk: JazykZbierky): Promise<readonly ReceptZbierky[]> {
  const hotova = nacitane.get(jazyk)
  if (hotova) return hotova
  const [udaje, znenia] = await Promise.all([import('../../../../obsah/recepty/zbierka.json'), jazyk === 'sk' ? import('../../../../obsah/recepty/sk.json') : import('../../../../obsah/recepty/cs.json')])
  const v = zlozZbierku(udaje.default as Parameters<typeof zlozZbierku>[0], znenia.default, texty[jazyk].zdroj)
  nacitane.set(jazyk, v)
  return v
}

/** Vlastná kópia v danom priestore. Kto ju tam už má, dostane tú, aby neboli dve. */
export async function pridajZoZbierky(r: ReceptZbierky, kam: Priestor): Promise<Recept> {
  const { id } = kam.info.hodnota()
  const uz = (await jadro().priestor(id)!.recepty.vlastne.pripravene()).find((x) => x.kopia_z === r.id)
  return uz ?? (await kam.recepty.vytvor(novyZoZbierky(r)))
}
