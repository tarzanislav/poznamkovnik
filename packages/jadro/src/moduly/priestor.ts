// SPDX-License-Identifier: MPL-2.0
import { esteNieJe } from '../chyby'
import { jeDokumentUloh } from '../dokumenty/projekcie'
import type { Dok } from '../dokumenty/spravca'
import type { InfoPriestoru, Napad, Priestor } from '../rozhranie'
import { Hodnota } from '../sledovane'
import type { RiadokDokumentu } from '../ulozisko/databaza'
import type { KontextPriestoru } from './kontext'
import type { KolekciaLoro } from './kolekcia'
import { LudiaJadra } from './ludia'
import { napadyJadra } from './napady'
import { NastenkyJadra } from './nastenky'
import { type OdlozenePriPisani, PoznamkyJadra } from './poznamky'
import { ReceptyJadra } from './recepty'
import { RozpoctyJadra } from './rozpocty'
import { PripomienkyJadra, TerminyJadra } from './ulohy'
import { ZahradaJadra } from './zahrada'
import { ZoznamyJadra } from './zoznamy'

/** Údaje jedného priestoru pre rozhranie. */
export class PriestorJadra implements Priestor {
  readonly info: Hodnota<InfoPriestoru>
  readonly poznamky: PoznamkyJadra
  readonly zoznamy: ZoznamyJadra
  readonly pripomienky: PripomienkyJadra
  readonly terminy: TerminyJadra
  readonly recepty: ReceptyJadra
  readonly rozpocty: RozpoctyJadra
  readonly nastenky: NastenkyJadra
  readonly zahrada: ZahradaJadra
  /** Osoby a darčeky; len v súkromnom priestore, rodina ich nemá odkiaľ vidieť. */
  readonly mojiLudia: LudiaJadra | undefined
  /** Nápady; tiež len v súkromnom priestore. */
  readonly mojeNapady: KolekciaLoro<Napad> | undefined

  constructor(
    readonly kontext: KontextPriestoru,
    info: InfoPriestoru,
    iny: (priestor: string) => PriestorJadra | undefined,
    odlozene: OdlozenePriPisani,
  ) {
    this.info = new Hodnota(info, true)
    this.poznamky = new PoznamkyJadra(kontext, (p) => iny(p)?.poznamky, odlozene)
    this.zoznamy = new ZoznamyJadra(kontext, (p) => iny(p)?.zoznamy)
    this.pripomienky = new PripomienkyJadra(kontext, (p) => iny(p)?.pripomienky)
    this.terminy = new TerminyJadra(kontext, (p) => iny(p)?.terminy)
    this.recepty = new ReceptyJadra(kontext)
    this.rozpocty = new RozpoctyJadra(kontext, (p) => iny(p)?.rozpocty)
    this.nastenky = new NastenkyJadra(kontext, (p) => iny(p)?.nastenky)
    this.zahrada = new ZahradaJadra(kontext)
    this.mojiLudia = kontext.druh === 'sukromny' ? new LudiaJadra(kontext, (p) => iny(p)?.mojiLudia) : undefined
    this.mojeNapady = kontext.druh === 'sukromny' ? napadyJadra(kontext, (p) => iny(p)?.mojeNapady) : undefined
  }

  /** Je dokument na niektorej obrazovke? Dokument úloh s cudzím Id nie je, aj keby ho niekto podstrčil. */
  vidim(r: RiadokDokumentu): boolean {
    if (!this.kontext.vidim(r.okruh)) return false
    return !jeDokumentUloh(r.druh) || (r.druh === 'terminy' ? this.terminy : this.pripomienky).cast(r.okruh)?.kam.dok === r.dok
  }

  zmena(d: Dok): void {
    if (d.kam.dok === this.poznamky.zosity.kam.dok) {
      this.poznamky.zosity.zmena(d)
      this.poznamky.stitky.zmena(d)
    }
    this.zoznamy.zmena(d)
    this.pripomienky.zmena(d)
    this.terminy.zmena(d)
    this.recepty.zmena(d)
    this.rozpocty.zmena(d)
    this.nastenky.zmena(d)
    this.zahrada.zmena(d)
    this.mojiLudia?.zmena(d)
    if (d.kam.dok === this.mojeNapady?.kam.dok) this.mojeNapady.zmena(d)
  }
  zmenaRiadku(r: RiadokDokumentu): void {
    this.poznamky.zmenaRiadku(r)
    this.zoznamy.hlavicky.zmenaRiadku(r)
    this.recepty.dokumenty.zmenaRiadku(r)
  }
  /** Zmenila sa rola alebo kľúče: iné okruhy, iné dokumenty na zoznamoch. */
  obnovZoznamy(): void {
    this.poznamky.obnovZoznam()
    this.zoznamy.hlavicky.obnovZoznam()
    this.pripomienky.obnovZoznam()
    this.terminy.obnovZoznam()
    this.recepty.dokumenty.obnovZoznam()
    this.rozpocty.obnovZoznam()
  }

  get ludia(): LudiaJadra {
    if (this.mojiLudia === undefined) throw esteNieJe('Dôležité dni v rodine')
    return this.mojiLudia
  }

  get napady(): KolekciaLoro<Napad> {
    if (this.mojeNapady === undefined) throw esteNieJe('Nápady v rodine')
    return this.mojeNapady
  }

  // Moduly, ktoré ešte nie sú; ich rozhranie ostáva (rozhranie.ts).
  get zdravie(): never {
    throw esteNieJe('Zdravie')
  }
}
