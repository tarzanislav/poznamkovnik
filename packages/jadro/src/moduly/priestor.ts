// SPDX-License-Identifier: MPL-2.0
import { esteNieJe } from '../chyby'
import type { Dok } from '../dokumenty/spravca'
import type { InfoPriestoru, Priestor } from '../rozhranie'
import { Hodnota } from '../sledovane'
import type { RiadokDokumentu } from '../ulozisko/databaza'
import type { KontextPriestoru } from './kontext'
import { type OdlozenePriPisani, PoznamkyJadra } from './poznamky'
import { ZoznamyJadra } from './zoznamy'

/** Údaje jedného priestoru pre rozhranie. */
export class PriestorJadra implements Priestor {
  readonly info: Hodnota<InfoPriestoru>
  readonly poznamky: PoznamkyJadra
  readonly zoznamy: ZoznamyJadra

  constructor(
    readonly kontext: KontextPriestoru,
    info: InfoPriestoru,
    iny: (priestor: string) => PriestorJadra | undefined,
    odlozene: OdlozenePriPisani,
  ) {
    this.info = new Hodnota(info, true)
    this.poznamky = new PoznamkyJadra(kontext, (p) => iny(p)?.poznamky, odlozene)
    this.zoznamy = new ZoznamyJadra(kontext, (p) => iny(p)?.zoznamy)
  }

  zmena(d: Dok): void {
    if (d.kam.dok === this.poznamky.zosity.kam.dok) {
      this.poznamky.zosity.zmena(d)
      this.poznamky.stitky.zmena(d)
    }
    this.zoznamy.zmena(d)
  }
  zmenaRiadku(r: RiadokDokumentu): void {
    this.poznamky.zmenaRiadku(r)
    this.zoznamy.hlavicky.zmenaRiadku(r)
  }
  /** Zmenila sa rola alebo kľúče: iné okruhy, iné dokumenty na zoznamoch. */
  obnovZoznamy(): void {
    this.poznamky.obnovZoznam()
    this.zoznamy.hlavicky.obnovZoznam()
  }

  // Moduly mimo prvej verzie; ich rozhranie ostáva (rozhranie.ts).
  get pripomienky(): never {
    throw esteNieJe('Pripomienky')
  }
  get terminy(): never {
    throw esteNieJe('Termíny')
  }
  get ludia(): never {
    throw esteNieJe('Dôležité dni')
  }
  get napady(): never {
    throw esteNieJe('Nápady')
  }
  get recepty(): never {
    throw esteNieJe('Recepty')
  }
  get rozpocty(): never {
    throw esteNieJe('Rozpočet')
  }
  get zdravie(): never {
    throw esteNieJe('Zdravie')
  }
}
