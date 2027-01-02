// SPDX-License-Identifier: MPL-2.0
// Lístok s obrazovkami aplikácie (0033): hra, rada, kategória receptov či celá časť ako dlaždica, ktorá ju otvorí v hlavnom okne.

import type { Jadro } from '@poznamkovnik/jadro'
import type { DlazdicaNaListku, DoListka, OdListka } from '../../listok/spravy'
import { sleduj } from '../../lib/sleduj.svelte'
import { nacitajKatalog } from '../casti/nacitaj'
import { KLUC_CASTI, overCasti } from './listky'
import { prepniCast } from './listky.svelte'
import { wtxt } from './texty.svelte'

let katalog: Awaited<ReturnType<typeof nacitajKatalog>>
export const priprav = async (): Promise<void> => void (katalog = await nacitajKatalog())

/** Obrazovka ako dlaždica; to isté má aj nástenka na lístku. */
export function dlazdicaCasti(id: string, kam: string, nazov: string): DlazdicaNaListku {
  const obrazok = katalog.obrazokCasti(kam)
  return { id, druh: 'cast', nazov: katalog.nazovCasti(kam, nazov), popis: katalog.kdeJeCast(kam), ...katalog.vzhladCasti(kam), ...(obrazok ? { obrazok } : {}) }
}
export const poznaCast = (kam: string): boolean => katalog.poznaCast(kam)

export function casti(jadro: Jadro, zacate: () => boolean, posli: (s: DoListka) => void, otvor: (kam: string) => void): (s: OdListka) => void {
  const ulozene = sleduj(() => jadro.nastavenia.zariadenie<unknown>(KLUC_CASTI, []))
  const vybrane = $derived(overCasti(ulozene.hodnota))
  $effect(() => {
    const nazov = wtxt().listok.casti
    if (zacate()) posli({ co: 'hlavicka', druh: 'casti', nazov, meno: nazov })
  })
  $effect(() => {
    if (zacate() && ulozene.nacitane) posli({ co: 'dlazdice', dlazdice: vybrane.map((c) => dlazdicaCasti(c.kam, c.kam, c.nazov)) })
  })
  return (s) => {
    if (s.co === 'otvorDlazdicu' && vybrane.some((c) => c.kam === s.id)) {
      if (poznaCast(s.id)) otvor(s.id)
      else posli({ co: 'dlazdicaNejde', preco: 'nejde' })
    }
    if (s.co === 'zmazDlazdice') for (const c of vybrane) if (s.ids.includes(c.kam)) void prepniCast(c)
  }
}
