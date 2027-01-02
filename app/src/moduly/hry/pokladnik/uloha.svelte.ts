// SPDX-License-Identifier: MPL-2.0
// Úloha pri pokladni: rad zákazníkov z čísla úlohy, jeden po druhom.
import type { ZadaniePokladne } from '@poznamkovnik/predajna'
import { Pult } from './pult.svelte'
import type { Stanica } from './stanica.svelte'

export class Uloha {
  /** Poradie zákazníka od nuly. */
  kolky = $state(0)
  hotovo = $state(false)

  constructor(
    readonly z: ZadaniePokladne,
    readonly s: Stanica,
  ) {
    s.zacniUlohu(z)
    this.#privitaj()
  }
  #privitaj(): void {
    this.s.pult = new Pult(this.z.zakaznici[this.kolky]!, this.s)
  }
  dalsi(): void {
    if (this.kolky + 1 >= this.z.zakaznici.length) return void (this.hotovo = true)
    this.kolky++
    this.#privitaj()
  }
}
