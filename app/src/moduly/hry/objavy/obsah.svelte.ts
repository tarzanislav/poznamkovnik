// SPDX-License-Identifier: MPL-2.0
// Obsah náučných aktivít a rád: obsah/objavy/obj-<id>-<jazyk>.json. Stiahne sa až s aktivitou, len v zvolenom jazyku, a potom
// je v zariadení aj bez internetu. Fakty majú zdroj v obsah/objavy/obj-zdroje.json (docs/rozhodnutia/0031).

import { ulozNaNeskor } from '../../../lib/pismo'
import { pripojTexty, vzhlad } from '../../../lib/vzhlad.svelte'
import type { Jazyk } from '../../../texty/jazyky'
import { sNezlomitelnymi } from '../../../texty/medzery'

const SUBORY = import.meta.glob<string>('../../../../../obsah/objavy/obj-*.json', { eager: true, query: '?url', import: 'default' })

async function subor<T>(meno: string): Promise<T> {
  const adresa = SUBORY[`../../../../../obsah/objavy/obj-${meno}.json`]
  if (!adresa) throw new Error(`Obsah ${meno} chýba`)
  const odpoved = await fetch(adresa)
  if (!odpoved.ok) throw new Error(`Obsah ${meno}: ${odpoved.status}`)
  const obsah = (await odpoved.json()) as T
  ulozNaNeskor(adresa)
  return obsah
}

/** Jeden obsah vo všetkých jazykoch, ktoré človek v tomto otvorení použil. */
export class Obsah<T> {
  readonly #id: string
  readonly #nacitane = new Map<Jazyk, T>()
  #priprava: Promise<void> | undefined
  constructor(id: string) {
    this.#id = id
  }
  /** Pred prvým zobrazením; po neúspechu sa skúša znova. */
  priprav(): Promise<void> {
    return (this.#priprava ??= pripojTexty(async (jazyk) => {
      if (!this.#nacitane.has(jazyk)) this.#nacitane.set(jazyk, sNezlomitelnymi(await subor<T>(`${this.#id}-${jazyk}`), jazyk))
    }).catch((chyba) => {
      this.#priprava = undefined
      throw chyba
    }))
  }
  get teraz(): T {
    return this.#nacitane.get(vzhlad.teraz.jazyk) ?? this.#nacitane.values().next().value!
  }
}

export interface Zdroj {
  readonly nazov: string
  /** Kto ho vydal. */
  readonly kto: string
  /** Úplný bibliografický záznam odborného zdroja. */
  readonly citacia?: string
  /** Základ celej aktivity; prvá pomoc ho ukazuje aj na svojej prvej obrazovke. */
  readonly hlavny?: true
  readonly odkaz: string
  /** Deň overenia, RRRR-MM-DD; `neoverene` sa neukáže a pred vydaním sa musí doplniť. */
  readonly overene: string
}
let zdroje: Promise<Readonly<Record<string, readonly Zdroj[]>>> | undefined
export const nacitajZdroje = async (id: string): Promise<readonly Zdroj[]> =>
  ((await (zdroje ??= subor<Readonly<Record<string, readonly Zdroj[]>>>('zdroje').catch((chyba) => {
    zdroje = undefined
    throw chyba
  })))[id] ?? []).filter((z) => z.overene !== 'neoverene')
