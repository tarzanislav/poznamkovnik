// SPDX-License-Identifier: MPL-2.0
// Poradie a výber panelov na tomto zariadení. Mení sa rovnako ako poradie lišty (lib/lista.svelte.ts).

import { jadro, jeSpolocne, skus } from '../../lib/app.svelte'
import { sledujListu, zoradModuly } from '../../lib/lista.svelte'
import { sleduj } from '../../lib/sleduj.svelte'
import { vzhlad } from '../../lib/vzhlad.svelte'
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
  const lista = sledujListu()
  const ulozene = sleduj(() => jadro().nastavenia.zariadenie<Rozlozenie>(KLUC, { poradie: [], vypnute: [] }))
  const panely = $derived<readonly Panel[]>(zoradModuly(PANELY, ulozene.hodnota?.poradie ?? []))
  const vypnute = $derived(ulozene.hodnota?.vypnute ?? [])
  const zapnute = $derived(ulozene.hodnota?.zapnute ?? [])
  const mozne = $derived(panely.filter((p) => (!p.modul || lista.zapnuty(p.modul)) && (!p.jazyky || p.jazyky.includes(vzhlad.teraz.jazyk)) && (!p.lenSukromne || !jeSpolocne())))
  const uloz = (zmena: Partial<Rozlozenie>) => void skus(() => jadro().nastavenia.nastavZariadenie<Rozlozenie>(KLUC, { poradie: panely.map((p) => p.id), vypnute, zapnute, ...zmena }))
  return {
    get nacitane() {
      return ulozene.nacitane
    },
    /** Všetky, aj vypnuté a tie, ktoré tento človek mať nemôže. */
    get panely() {
      return panely
    },
    /** Z ktorých si človek vyberá: panel vypnutého modulu by sa neukázal ani zapnutý. */
    get mozne() {
      return mozne
    },
    zapnuty: ({ id, predvoleneVypnuty, spoluS }: Panel): boolean => (predvoleneVypnuty && !(spoluS && lista.zapnuty(spoluS)) ? zapnute.includes(id) : !vypnute.includes(id)),
    zorad: (poradie: readonly string[]) => uloz({ poradie }),
    /** Zapíše sa do oboch zoznamov, aby voľba platila, aj keď sa predvolené zmení (`spoluS`). */
    zapni: ({ id }: Panel, ano: boolean) => {
      const s = (zoznam: readonly string[], je: boolean) => [...zoznam.filter((v) => v !== id), ...(je ? [id] : [])]
      uloz({ zapnute: s(zapnute, ano), vypnute: s(vypnute, !ano) })
    },
  }
}
