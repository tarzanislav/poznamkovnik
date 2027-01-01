// SPDX-License-Identifier: MPL-2.0
// Metronóm na stláčanie hrudníka: beží aj na ďalších krokoch, kým ho človek nezastaví alebo neodíde.

import { zavibruj } from '../pohyb'
import { zahraj } from '../zvuky.svelte'
import { type Rezim, uder, type Uder } from './logika'

export class Rytmus {
  rezim = $state<Rezim>('vdychy')
  bezi = $state(false)
  teraz = $state.raw<Uder>(uder(0, 'vdychy'))
  #od = 0
  #snimka = 0

  spusti(): void {
    this.zastav()
    this.bezi = true
    this.#od = performance.now()
    this.teraz = uder(0, this.rezim)
    this.#tik()
    this.#snimka = requestAnimationFrame(this.#dalej)
  }
  zastav(): void {
    cancelAnimationFrame(this.#snimka)
    this.bezi = false
  }
  prepni(r: Rezim): void {
    if (r === this.rezim) return
    this.rezim = r
    if (this.bezi) this.spusti()
  }
  #dalej = (): void => {
    const u = uder(performance.now() - this.#od, this.rezim)
    const novy = u.poradie !== this.teraz.poradie
    this.teraz = u
    if (novy) this.#tik()
    this.#snimka = requestAnimationFrame(this.#dalej)
  }
  #tik(): void {
    const { faza, cislo } = this.teraz
    if (faza === 'vdych') return zahraj('pomoc')
    zahraj(cislo % 10 === 0 ? 'poloz' : 'vyber')
    zavibruj(18)
  }
}
