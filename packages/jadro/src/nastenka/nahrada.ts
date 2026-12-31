// SPDX-License-Identifier: MPL-2.0
// Nástenka pre náhradu jadra: rovnaké pravidlá (zaznamy.ts), údaje len v pamäti.

import { KolekciaNahrady, type PriestorKolekcie, type Prostredie, Sklad } from '../nahrada/zaklad'
import { HLAVNA_NASTENKA, type Id, type IdClena, type IdPriestoru, type KamUlozit, type Karticka, type Nastenka, type Nastenky, type Novy, type Zaznam, type Zmena } from '../rozhranie'
import { overKarticku, overNastenku, overPriebeh } from './zaznamy'

class Overovana<T extends Zaznam> extends KolekciaNahrady<T> {
  constructor(p: Prostredie, priestor: PriestorKolekcie, ciel: (id: IdPriestoru) => KolekciaNahrady<T>, readonly over: (z: Readonly<Record<string, unknown>>, nova: boolean) => void) {
    super(new Sklad(p), priestor, ciel)
  }
  override async pridaj(n: Novy<T>, kam?: KamUlozit): Promise<T> {
    this.over(n as never, true)
    return super.pridaj(n, kam)
  }
  override async uprav(id: Id, zmena: Zmena<T>): Promise<void> {
    this.over(zmena as never, false)
    await super.uprav(id, zmena)
  }
}

export class NastenkyNahrady implements Nastenky {
  readonly nastenky: KolekciaNahrady<Nastenka>
  readonly karticky: KolekciaNahrady<Karticka>
  readonly ja: IdClena

  constructor(p: Prostredie, priestor: PriestorKolekcie, vCieli: (id: IdPriestoru) => NastenkyNahrady) {
    this.ja = priestor.ja
    this.nastenky = new Overovana<Nastenka>(p, priestor, (x) => vCieli(x).nastenky, overNastenku)
    this.karticky = new Overovana<Karticka>(p, priestor, (x) => vCieli(x).karticky, overKarticku)
    this.nastenky.sklad.uloz({ ...this.nastenky.novy({ id: HLAVNA_NASTENKA, nazov: '', poradie: '' } as Novy<Nastenka>), vytvorene: 0, upravene: 0 })
  }

  nalep(karticka: Id, clen: IdClena, miesto: Id, nalepka: string | null): Promise<void> {
    return this.#priebeh('nalepky', karticka, clen, miesto, nalepka)
  }
  vymenUlohu(karticka: Id, clen: IdClena, miesto: Id, uloha: Id | null): Promise<void> {
    return this.#priebeh('vymenene', karticka, clen, miesto, uloha)
  }
  async #priebeh(pole: 'nalepky' | 'vymenene', id: Id, clen: IdClena, miesto: Id, hodnota: string | null): Promise<void> {
    overPriebeh(clen, miesto, hodnota)
    const { [miesto]: _, ...bez } = this.karticky.sklad.najdi(id)[pole]?.[clen] ?? {}
    await this.karticky.uprav(id, { [pole]: { ...this.karticky.sklad.najdi(id)[pole], [clen]: hodnota === null ? bez : { ...bez, [miesto]: hodnota } } })
  }
}
