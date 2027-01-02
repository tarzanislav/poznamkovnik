// SPDX-License-Identifier: MPL-2.0
// Záhradka pre náhradu jadra: rovnaké pravidlá (zaznamy.ts), údaje len v pamäti.

import { Chyba } from '../chyby'
import type { Prostredie } from '../nahrada/zaklad'
import { datumZoDna, naMiestny, pasmoZariadenia } from '../pripomienky/cas'
import type { Datum, IdClena, MiestoOzdoby, StavZahrady, Zahrada, ZasadenaRastlina } from '../rozhranie'
import { Hodnota } from '../sledovane'
import { naPrenos, overOzdobu, overZasadenie, PRAZDNA_ZAHRADA, rozlozKluc } from './zaznamy'

export class ZahradaNahrady implements Zahrada {
  readonly stav = new Hodnota<StavZahrady>(PRAZDNA_ZAHRADA, true)
  constructor(readonly p: Prostredie, readonly ja: IdClena) {}

  #dnes(): Datum {
    return datumZoDna(naMiestny(pasmoZariadenia(), this.p.teraz()).den)
  }
  #zmen(f: (s: StavZahrady) => Partial<StavZahrady>): Promise<void> {
    return this.p.zapis(() => this.stav.nastav({ ...this.stav.hodnota(), ...f(this.stav.hodnota()) }))
  }
  zasad(druh: string): Promise<void> {
    return this.#zmen((s) => ({ rastliny: [...s.rastliny, { clen: this.ja, cislo: overZasadenie(druh, s.rastliny.filter((r) => r.clen === this.ja)), druh, zasadene: this.#dnes() }] }))
  }
  ober(cislo: number): Promise<void> {
    return this.#zmen((s) => {
      if (!s.rastliny.some((r) => r.clen === this.ja && r.cislo === cislo)) throw new Chyba('nenajdene')
      return { rastliny: s.rastliny.map((r) => (r.clen === this.ja && r.cislo === cislo && r.obrate === undefined ? { ...r, obrate: this.#dnes() } : r)) }
    })
  }
  async vylej(kluc: string, r: Pick<ZasadenaRastlina, 'clen' | 'cislo'>): Promise<boolean> {
    rozlozKluc(kluc)
    if (this.stav.hodnota().kvapky.some((k) => k.kto === this.ja && k.kluc === kluc)) return false
    await this.#zmen((s) => ({ kvapky: [...s.kvapky, { kto: this.ja, kluc, clen: r.clen, cislo: r.cislo }] }))
    return true
  }
  async postav(ozdoba: string, miesto: MiestoOzdoby | null): Promise<void> {
    overOzdobu(ozdoba, miesto)
    await this.#zmen(({ ozdoby: { [ozdoba]: _, ...ostatne } }) => ({ ozdoby: miesto === null ? ostatne : { ...ostatne, [ozdoba]: miesto } }))
  }
  async prenesZo(zdroj: Zahrada): Promise<number> {
    const { rastliny, kvapky } = naPrenos(await zdroj.stav.pripravene(), zdroj.ja, this.stav.hodnota(), this.ja)
    await this.#zmen((s) => ({ rastliny: [...s.rastliny.filter((r) => !rastliny.some((n) => n.clen === r.clen && n.cislo === r.cislo)), ...rastliny].sort((a, b) => a.cislo - b.cislo), kvapky: [...s.kvapky, ...kvapky] }))
    return rastliny.length
  }
}
