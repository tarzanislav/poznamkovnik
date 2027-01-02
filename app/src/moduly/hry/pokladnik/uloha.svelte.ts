// SPDX-License-Identifier: MPL-2.0
// Rozrobená úloha z čísla: jedna stanica, rad zákazníkov, alebo celá smena, v ktorej medzi zákazníkov príde iná práca.
import { type Odpoved, trvanieZaznamu, type Zadanie, type ZadaniePokladne } from '@poznamkovnik/predajna'
import { Pult } from './pult.svelte'
import type { Stanica } from './stanica.svelte'

/** Nebezpečenstvá sa hľadajú na obrázku; kým nie je, stanica sa neponúka a v celej smene sa preskočí. */
export const MA_OBRAZOVKU = (z: Zadanie['stanica']): boolean => z !== 'hygiena'

export class Uloha {
  /** Poradie zákazníka od nuly. */
  kolky = $state(0)
  /** Hotová práca; vtedy sa ukáže lístok. */
  odpoved = $state.raw<Odpoved>()
  /** Práca, ktorá v celej smene prišla medzi zákazníkov. */
  udalost = $state.raw<Zadanie>()
  readonly pokladna: ZadaniePokladne | undefined
  readonly s: Stanica | undefined
  #udalosti: (Odpoved | undefined)[] = []
  #zaciatok = performance.now()

  constructor(
    readonly z: Zadanie,
    nova: () => Stanica,
  ) {
    this.pokladna = z.stanica === 'pokladna' ? z : z.stanica === 'cela_smena' ? z.pokladna : undefined
    if (!this.pokladna) return
    this.s = nova()
    this.s.zacniUlohu(this.pokladna)
    this.#privitaj()
  }
  #privitaj(): void {
    this.s!.pult = new Pult(this.pokladna!.zakaznici[this.kolky]!, this.s!)
  }

  /** Zákazník odišiel. */
  dalsi(): void {
    if (this.z.stanica === 'cela_smena') {
      const i = this.z.udalosti.findIndex((u) => u.po === this.kolky + 1)
      const u = this.z.udalosti[i]
      if (u && MA_OBRAZOVKU(u.zadanie.stanica)) return void (this.udalost = u.zadanie)
    }
    this.#pokracuj()
  }
  #pokracuj(): void {
    if (this.kolky + 1 >= this.pokladna!.zakaznici.length) return this.#skonci()
    this.kolky++
    this.#privitaj()
  }
  #skonci(): void {
    const zaznam = this.s!.zaznam
    const pokladna = { stanica: 'pokladna', pokladnica: this.s!.p, zaznam } as const
    const trvanie = trvanieZaznamu(zaznam)
    this.odpoved = this.z.stanica === 'cela_smena' ? { stanica: 'cela_smena', pokladna, udalosti: this.#udalosti, trvanie } : { ...pokladna, trvanie }
  }
  /** Žiak odovzdal prácu stanice. */
  odovzdaj(a: Odpoved): void {
    if (this.z.stanica === 'cela_smena') {
      this.#udalosti[this.z.udalosti.findIndex((u) => u.zadanie === this.udalost)] = a
      this.udalost = undefined
      return this.#pokracuj()
    }
    this.odpoved = { ...a, trvanie: Math.round((performance.now() - this.#zaciatok) / 1000) }
  }
}
