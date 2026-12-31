// SPDX-License-Identifier: MPL-2.0
//
// Nastavenia len tohto zariadenia (0001 §6). Dokumenty na ne netreba, preto idú aj skôr, než sa stiahne knižnica Loro.

import { Chyba } from '../chyby'
import type { Nastavenia } from '../rozhranie'
import { Hodnota } from '../sledovane'
import type { Databaza } from '../ulozisko/databaza'

export class NastaveniaZariadenia implements Pick<Nastavenia, 'zariadenie' | 'nacitajZariadenie' | 'nastavZariadenie'> {
  readonly #hodnoty = new Map<string, Hodnota<unknown>>()
  /** Čo sa prečítať nepodarilo; namiesto toho platí predvolená hodnota. */
  readonly #neprecitane = new Set<string>()

  constructor(readonly db: Databaza) {}

  zariadenie<T>(kluc: string, predvolene: T): Hodnota<T> {
    let h = this.#hodnoty.get(kluc)
    if (h === undefined) {
      const nova: Hodnota<unknown> = new Hodnota<unknown>(predvolene, false, () => {
        void this.#citaj(kluc, predvolene).then(
          (v) => {
            if (!nova.nacitane()) nova.nastav(v)
          },
          () => {
            if (nova.nacitane()) return
            this.#neprecitane.add(kluc)
            nova.nastav(predvolene)
          },
        )
      })
      h = nova
      this.#hodnoty.set(kluc, h)
    }
    return h as Hodnota<T>
  }

  async #citaj<T>(kluc: string, predvolene: T): Promise<T> {
    const v = await this.db.citaj(['miestne'], (t) => t.daj('miestne', `n:${kluc}`))
    return v === undefined ? predvolene : (JSON.parse(String(v)) as T)
  }

  async nacitajZariadenie<T>(kluc: string, predvolene: T): Promise<T> {
    const h = this.zariadenie(kluc, predvolene)
    await h.pripravene()
    if (this.#neprecitane.has(kluc)) {
      const v = await this.#citaj(kluc, predvolene)
      // Kým sa čítalo, mohol niekto zapísať novú.
      if (this.#neprecitane.delete(kluc)) h.nastav(v)
    }
    return h.hodnota()
  }

  /**
   * Nová hodnota platí hneď, zápis dobehne za ňou. Kto rýchlo ťuká na „vyššie“, by inak druhé ťuknutie počítal ešte zo
   * starého poradia a prvé by sa stratilo. Keď sa zápis nepodarí, vráti sa predošlá hodnota.
   */
  async nastavZariadenie<T>(kluc: string, hodnota: T): Promise<void> {
    const text = JSON.stringify(hodnota)
    if (text === undefined) throw new Chyba('neplatne', 'Hodnota sa nedá zapísať do JSON')
    const h = this.#hodnoty.get(kluc)
    const predosla = h?.hodnota()
    const nova: unknown = JSON.parse(text)
    h?.nastav(nova)
    try {
      await this.db.zapis(['miestne'], (t) => t.uloz('miestne', text, `n:${kluc}`))
      this.#neprecitane.delete(kluc)
    } catch (chyba) {
      if (h && Object.is(h.hodnota(), nova)) h.nastav(predosla)
      throw chyba
    }
  }
}
