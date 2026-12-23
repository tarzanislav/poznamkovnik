// SPDX-License-Identifier: MPL-2.0
// Poradie a výber panelov na tomto zariadení. Mení sa rovnako ako poradie lišty (lib/lista.svelte.ts).

import { jadro, skus } from '../../lib/app.svelte'
import { zoradModuly } from '../../lib/lista.svelte'
import { sleduj } from '../../lib/sleduj.svelte'
import { type Panel, PANELY } from './panely'

const KLUC = 'm15.rozlozenie'

interface Rozlozenie {
  readonly poradie: readonly string[]
  readonly vypnute: readonly string[]
  /** Panely, ktoré sú inak vypnuté; staršia verzia to nepísala. */
  readonly zapnute?: readonly string[]
}

/** Volať len pri vzniku komponentu. */
export function sledujRozlozenie() {
  const ulozene = sleduj(() => jadro().nastavenia.zariadenie<Rozlozenie>(KLUC, { poradie: [], vypnute: [] }))
  const panely = $derived<readonly Panel[]>(zoradModuly(PANELY, ulozene.hodnota?.poradie ?? []))
  const vypnute = $derived(ulozene.hodnota?.vypnute ?? [])
  const zapnute = $derived(ulozene.hodnota?.zapnute ?? [])
  const uloz = (zmena: Partial<Rozlozenie>) => void skus(() => jadro().nastavenia.nastavZariadenie<Rozlozenie>(KLUC, { poradie: panely.map((p) => p.id), vypnute, zapnute, ...zmena }))
  return {
    get nacitane() {
      return ulozene.nacitane
    },
    /** Všetky, aj vypnuté. */
    get panely() {
      return panely
    },
    zapnuty: (id: string) => (PANELY.find((p) => p.id === id)?.predvoleneVypnuty ? zapnute.includes(id) : !vypnute.includes(id)),
    zorad: (poradie: readonly string[]) => uloz({ poradie }),
    zapni: (id: string, ano: boolean) =>
      PANELY.find((p) => p.id === id)?.predvoleneVypnuty ? uloz({ zapnute: ano ? [...zapnute, id] : zapnute.filter((v) => v !== id) }) : uloz({ vypnute: ano ? vypnute.filter((v) => v !== id) : [...vypnute, id] }),
  }
}
