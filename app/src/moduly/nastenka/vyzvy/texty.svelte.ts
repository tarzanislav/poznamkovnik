// SPDX-License-Identifier: MPL-2.0
// Texty výziev a znenie úloh. Úlohy sú samostatný súbor pre každý jazyk; stiahne si ho len ten, kto nejakú výzvu má alebo si
// ju vyberá (NA_VYZIADANIE v zostavenie/zasuvka.ts), a potom ho má aj bez internetu.

import { ulozNaNeskor } from '../../../lib/pismo'
import { type IdVyzvy, jeVyzva, riadkyUloh, VLASTNA } from '../../../lib/vyzvy'
import { pripojTexty, vzhlad } from '../../../lib/vzhlad.svelte'
import type { Jazyk } from '../../../texty/jazyky'
import { sNezlomitelnymi } from '../../../texty/medzery'
import type { TextyVyziev } from '../../../texty/vyzvy/sk'

export interface ObsahVyzvy {
  readonly nazov: string
  readonly veta: string
  readonly zaver: string
  readonly ulohy: Readonly<Record<string, string>>
}
type Obsah = Readonly<Record<IdVyzvy, ObsahVyzvy>>

const NACITANIE: Readonly<Record<Jazyk, () => Promise<TextyVyziev>>> = {
  sk: () => import('../../../texty/vyzvy/sk').then((m) => m.sk),
  cs: () => import('../../../texty/vyzvy/cs').then((m) => m.cs),
  en: () => import('../../../texty/vyzvy/en').then((m) => m.en),
  de: () => import('../../../texty/vyzvy/de').then((m) => m.de),
  ru: () => import('../../../texty/vyzvy/ru').then((m) => m.ru),
}
const SUBORY = import.meta.glob<string>('../../../../../obsah/vyzvy/vyzvy-*.json', { eager: true, query: '?url', import: 'default' })

async function nacitajObsah(jazyk: Jazyk): Promise<Obsah> {
  const subor = SUBORY[`../../../../../obsah/vyzvy/vyzvy-${jazyk}.json`]!
  const odpoved = await fetch(subor)
  if (!odpoved.ok) throw new Error(`Úlohy výziev: ${odpoved.status}`)
  const obsah = (await odpoved.json()) as Obsah
  ulozNaNeskor(subor)
  return obsah
}

const nacitane = new Map<Jazyk, { readonly texty: TextyVyziev; readonly obsah: Obsah }>()
let priprava: Promise<void> | undefined

/** Pred prvým zobrazením výzvy. Po neúspechu sa skúša znova. */
export const pripravVyzvy = (): Promise<void> =>
  (priprava ??= pripojTexty(async (jazyk) => {
    if (nacitane.has(jazyk)) return
    const [texty, obsah] = await Promise.all([NACITANIE[jazyk](), nacitajObsah(jazyk)])
    nacitane.set(jazyk, { texty: sNezlomitelnymi(texty, jazyk), obsah: sNezlomitelnymi(obsah, jazyk) })
  }).catch((chyba) => {
    priprava = undefined
    throw chyba
  }))

const teraz = () => nacitane.get(vzhlad.teraz.jazyk) ?? nacitane.values().next().value!
export const vtxt = (): TextyVyziev => teraz().texty
/** `undefined` pri vlastnej výzve a pri výzve z novšej verzie. */
export const obsahVyzvy = (id: string | undefined): ObsahVyzvy | undefined => (jeVyzva(id) ? teraz().obsah[id] : undefined)
export const znenieUlohy = (k: { readonly vyzva?: string; readonly text?: string }, uloha: string): string =>
  (k.vyzva === VLASTNA ? riadkyUloh(k.text)[Number(uloha) - 1] : obsahVyzvy(k.vyzva)?.ulohy[uloha]) ?? ''
/** Názov bez slova „Výzva“; to je v kartičke len pre verziu, ktorá výzvy nepozná. */
export const nazovVyzvy = (k: { readonly vyzva?: string; readonly nazov: string }): string => obsahVyzvy(k.vyzva)?.nazov ?? (k.nazov.replace(/^[^·]{1,20} · /u, '') || k.nazov)
