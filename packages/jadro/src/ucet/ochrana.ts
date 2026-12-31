// SPDX-License-Identifier: MPL-2.0
//
// Ochrana 2 tohto zariadenia (0026): kľúče, karta a osvedčenie, ktorými sa preukazuje po prechode. Všetko sa dá
// vypočítať z koreňa účtu a z kľúča zariadenia, preto sa nič neukladá; počíta sa raz, keď to prvý raz treba.

import { type Bajty, dekodujOsvedcenie } from '@poznamkovnik/protokol'
import { overKartu2, type OverenaKarta2, vyrobKartu2, vyrobOsvedcenie2 } from '../sifrovanie/karta'
import { type KluceUctu, type KluceUctu2, kluceUctu2, type KluceZariadenia } from '../sifrovanie/kluce'
import { hkdf, type ParKlucov, parPodpisuPq, podpis2 } from '../sifrovanie/primitiva'

export class Ochrana2 {
  readonly #z: { readonly ucet: KluceUctu; readonly kluce: KluceZariadenia; readonly osvedcenie: Bajty }
  #ucet: KluceUctu2 | undefined
  #pq: ParKlucov | undefined
  #karta: OverenaKarta2 | undefined
  #osvedcenie: Bajty | undefined

  constructor(z: { readonly ucet: KluceUctu; readonly kluce: KluceZariadenia; readonly osvedcenie: Bajty }) {
    this.#z = z
  }

  get ucet(): KluceUctu2 {
    return (this.#ucet ??= kluceUctu2(this.#z.ucet))
  }
  get #zariadenie(): ParKlucov {
    return (this.#pq ??= parPodpisuPq(hkdf(this.#z.kluce.podpis.tajny, 'pn2-zariadenie')))
  }
  /** Čas je z osvedčenia 1, aby zariadenie po každom štarte nevydalo inak datovanú kartu. */
  get karta(): OverenaKarta2 {
    return (this.#karta ??= overKartu2(vyrobKartu2(this.ucet, dekodujOsvedcenie(this.#z.osvedcenie).vydane)))
  }
  get osvedcenie(): Bajty {
    const { platforma, vydane } = dekodujOsvedcenie(this.#z.osvedcenie)
    const { podpis, kx } = this.#z.kluce
    return (this.#osvedcenie ??= vyrobOsvedcenie2(this.ucet, { podpisPk: podpis.verejny, podpisPqPk: this.#zariadenie.verejny, kxPk: kx.verejny }, platforma, vydane))
  }
  /** Podpis zariadenia pri prihlásení a založení priestoru. */
  podpis(text: Uint8Array): Bajty {
    return podpis2({ krivka: this.#z.kluce.podpis, pq: this.#zariadenie }, text)
  }
}
