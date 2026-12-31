// SPDX-License-Identifier: MPL-2.0
// Nástenka pre náhradu jadra: rovnaké pravidlá (zaznamy.ts), údaje len v pamäti.

import { KolekciaNahrady, type PriestorKolekcie, type Prostredie, Sklad } from '../nahrada/zaklad'
import { HLAVNA_NASTENKA, type Id, type IdPriestoru, type KamUlozit, type Karticka, type Nastenka, type Nastenky, type Novy, type Zaznam, type Zmena } from '../rozhranie'
import { overKarticku, overNastenku } from './zaznamy'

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

  constructor(p: Prostredie, priestor: PriestorKolekcie, vCieli: (id: IdPriestoru) => NastenkyNahrady) {
    this.nastenky = new Overovana<Nastenka>(p, priestor, (x) => vCieli(x).nastenky, overNastenku)
    this.karticky = new Overovana<Karticka>(p, priestor, (x) => vCieli(x).karticky, overKarticku)
    this.nastenky.sklad.uloz({ ...this.nastenky.novy({ id: HLAVNA_NASTENKA, nazov: '', poradie: '' } as Novy<Nastenka>), vytvorene: 0, upravene: 0 })
  }
}
