// SPDX-License-Identifier: MPL-2.0
// Maľované diely jednej hry. Na obrazovku prídu, až keď sú načítané všetky, aby sa nemiešali s kreslenými v kóde.

import { nacitajObrazok, obrazokHry } from './obrazky'

export class Maliar<M extends string> {
  readonly adresa: Readonly<Record<M, string | undefined>>
  /** Všetky sú načítané. */
  je = $state(false)
  #nacitava = false
  /** Meno dielu a meno súboru `hra-<meno>.webp`. */
  constructor(subory: Readonly<Record<M, string>>) {
    this.adresa = Object.fromEntries(Object.entries<string>(subory).map(([m, s]) => [m, obrazokHry(s)])) as Record<M, string | undefined>
  }
  priprav(): void {
    if (this.#nacitava) return
    this.#nacitava = true
    void Promise.all(Object.values<string | undefined>(this.adresa).map(nacitajObrazok)).then((o) => (this.je = o.every(Boolean)))
  }
}
