// SPDX-License-Identifier: MPL-2.0
//
// Náhrada: recepty a jedálniček v pamäti.

import { Chyba, esteNieJe } from '../chyby'
import { datumZoDna, denVTyzdni, denZDatumu, naMiestny, pasmoZariadenia } from '../pripomienky/cas'
import { noveId } from '../pomocky'
import type { Cas, CielPresunu, Datum, Id, IdClena, IdPriestoru, JedloDna, JedloVPlane, NoveJedlo, NovyRecept, Recept, Recepty, Sledovane, Vratitelne } from '../rozhranie'
import { Hodnota } from '../sledovane'
import { type Prostredie, type PriestorKolekcie, Sklad } from './zaklad'

const pondelok = (datum: Datum): Datum => {
  const den = denZDatumu(datum)!
  return datumZoDna(den - denVTyzdni(den) + 1)
}
const PORADIE: readonly JedloDna[] = ['ranajky', 'desiata', 'obed', 'olovrant', 'vecera', 'ine']

export class ReceptyNahrady implements Recepty {
  readonly sklad: Sklad<Recept>
  readonly #tyzdne = new Map<Datum, Hodnota<readonly JedloVPlane[]>>()

  constructor(
    readonly p: Prostredie,
    readonly priestor: PriestorKolekcie,
    readonly inde: (priestor: IdPriestoru) => ReceptyNahrady,
  ) {
    this.sklad = new Sklad(p)
  }

  get vlastne() {
    return this.sklad.vsetky
  }
  get kos() {
    return this.sklad.kos
  }
  jeden(id: Id) {
    return this.sklad.jeden(id)
  }

  #sId(r: Partial<NovyRecept>): Partial<Recept> {
    const id = <T extends { readonly id?: Id }>(x: T): T & { readonly id: Id } => ({ ...x, id: x.id ?? noveId(this.p.teraz()) })
    return { ...r, ...(r.suroviny === undefined ? {} : { suroviny: r.suroviny.map(id) }), ...(r.kroky === undefined ? {} : { kroky: r.kroky.map(id) }) } as Partial<Recept>
  }
  vloz(r: NovyRecept, cas = this.p.teraz()): Recept {
    const z = { prilohy: [], ...this.#sId(r), id: noveId(cas).replaceAll('-', ''), vytvorene: cas, upravene: cas, vytvoril: this.priestor.ja, priestor: this.priestor.id, okruh: 'vsetci' } as Recept
    this.sklad.uloz(z)
    return z
  }
  vytvor(novy: NovyRecept): Promise<Recept> {
    return this.p.zapis(() => this.vloz(novy))
  }
  uprav(id: Id, zmena: Partial<NovyRecept>): Promise<void> {
    return this.p.zapis(() => this.sklad.zmen(id, this.#sId(zmena)))
  }
  presun(id: Id, ciel: CielPresunu): Promise<Id> {
    return this.p.zapis(() => {
      const nove = this.inde(ciel.priestor).vloz(this.sklad.najdi(id))
      this.sklad.zmen(id, { zmazane: this.p.teraz() })
      return nove.id
    })
  }
  zmaz(id: Id): Promise<Vratitelne> {
    return this.p.zapis(() => {
      this.sklad.zmen(id, { zmazane: this.p.teraz() })
      return this.p.vratitelne(() => this.sklad.zmen(id, { zmazane: undefined }))
    })
  }
  obnov(id: Id): Promise<void> {
    return this.p.zapis(() => this.sklad.zmen(id, { zmazane: undefined }))
  }

  get kuchyna(): never {
    throw esteNieJe('Hodnotenie receptov')
  }
  async ohodnot(): Promise<void> {
    throw esteNieJe('Hodnotenie receptov')
  }
  async uvarene(): Promise<Vratitelne> {
    throw esteNieJe('História varenia')
  }

  #tyzden(den: Datum): Hodnota<readonly JedloVPlane[]> {
    const p = pondelok(den)
    let h = this.#tyzdne.get(p)
    if (h === undefined) this.#tyzdne.set(p, (h = new Hodnota<readonly JedloVPlane[]>([], true)))
    return h
  }
  tyzden(den: Datum): Sledovane<readonly JedloVPlane[]> {
    return this.#tyzden(den)
  }
  /** Dá na dané miesto jedlo alebo nič; vráti, čo tam bolo. */
  poloz(datum: Datum, jedlo: JedloDna, nove: (bolo: JedloVPlane | undefined) => JedloVPlane | undefined): JedloVPlane | undefined {
    const h = this.#tyzden(datum)
    const bolo = h.nahliadni().find((x) => x.datum === datum && x.jedlo === jedlo)
    const bude = nove(bolo)
    h.nastav([...h.nahliadni().filter((x) => x !== bolo), ...(bude === undefined ? [] : [bude])].sort((a, b) => (a.datum === b.datum ? PORADIE.indexOf(a.jedlo) - PORADIE.indexOf(b.jedlo) : a.datum < b.datum ? -1 : 1)))
    return bolo
  }
  nastavJedlo(datum: Datum, jedlo: JedloDna, hodnota: NoveJedlo | null): Promise<Vratitelne> {
    return this.p.zapis(() => {
      if (hodnota !== null && hodnota.recept === undefined && !hodnota.poznamka) throw new Chyba('neplatne')
      const pred = this.poloz(datum, jedlo, (bolo) => (hodnota === null ? undefined : { ...hodnota, datum, jedlo, ...(bolo?.komu === undefined ? {} : { komu: bolo.komu, pridelil: bolo.pridelil!, pridelene: bolo.pridelene! }) }))
      return this.p.vratitelne(() => void this.poloz(datum, jedlo, () => pred))
    })
  }
  #zmen(datum: Datum, jedlo: JedloDna, zmena: Partial<JedloVPlane>): Promise<void> {
    return this.p.zapis(() => {
      this.poloz(datum, jedlo, (bolo) => {
        if (bolo === undefined) throw new Chyba('nenajdene')
        return { ...bolo, ...zmena }
      })
    })
  }
  pridelJedlo(datum: Datum, jedlo: JedloDna, komu: IdClena | undefined): Promise<void> {
    return this.#zmen(datum, jedlo, { komu, pridelil: komu && this.priestor.ja, pridelene: komu && this.p.teraz() } as Partial<JedloVPlane>)
  }
  hotovoJedlo(datum: Datum, jedlo: JedloDna, hotovo: boolean): Promise<void> {
    return this.#zmen(datum, jedlo, { hotovo_kto: hotovo ? this.priestor.ja : undefined, hotovo_kedy: hotovo ? this.p.teraz() : undefined } as Partial<JedloVPlane>)
  }
}

const recept = (nazov: string, porcie: number, suroviny: NovyRecept['suroviny'], kroky: readonly string[]): NovyRecept => ({ nazov, porcie, jedla_dna: [], stitky: [], suroviny, kroky: kroky.map((text) => ({ text })) })
const s = (mnozstvo: string, jednotka: string, nazov: string, poznamka?: string): NovyRecept['suroviny'][number] => ({ nazov, ...(mnozstvo === '' ? {} : { mnozstvo }), ...(jednotka === '' ? {} : { jednotka }), ...(poznamka === undefined ? {} : { poznamka }) })

/** Ukážka: tri recepty rodiny, dnešný obed a večera a zajtrajšia pizza. */
export function naplnRecepty(r: ReceptyNahrady, druhy: IdClena, teraz: Cas): void {
  const DEN = 86_400_000
  r.vloz(
    recept(
      'Bábovka od babky',
      12,
      [s('4', '', 'vajcia'), s('200', 'g', 'kryštálového cukru'), s('300', 'g', 'polohrubej múky'), s('150', 'ml', 'oleja'), s('150', 'ml', 'mlieka'), s('1', 'bal', 'prášku do pečiva'), s('2', 'lyzica', 'kakaa'), s('', '', 'maslo a múka na vymastenie formy')],
      ['Vajcia vyšľahaj s cukrom do peny, trvá to asi 5 minút.', 'Pomaly prilej olej a mlieko a zľahka vmiešaj múku s práškom do pečiva.', 'Dve tretiny cesta vylej do vymastenej formy. Do zvyšku zamiešaj kakao a prilej ho navrch.', 'Peč pri 170 °C asi 45 minút. Špajdľa má vyjsť suchá.', 'Nechaj 10 minút vychladnúť vo forme a až potom vyklop.'],
    ),
    teraz - 12 * DEN,
  )
  const palacinky = r.vloz(
    recept('Palacinky', 4, [s('250', 'g', 'hladkej múky'), s('500', 'ml', 'mlieka'), s('2', '', 'vajcia'), s('1', 'stipka', 'soli'), s('1', 'lyzica', 'oleja'), s('', '', 'džem alebo nátierka', 'podľa chuti')], ['Múku, mlieko, vajcia a soľ vymiešaj na hladké cesto.', 'Nechaj cesto 20 minút odpočívať.', 'Na rozpálenej panvici s trochou oleja peč tenké palacinky, z každej strany asi 1 minútu.']),
    teraz - 5 * DEN,
  )
  const gulas = r.vloz(
    recept(
      'Hovädzí guláš',
      6,
      [s('800', 'g', 'hovädzieho mäsa', 'predné'), s('3', '', 'cibule'), s('3', 'lyzica', 'masti'), s('2', 'lyzica', 'mletej papriky'), { ...s('2', 'strucik', 'cesnaku'), mnozstvo_do: '3' }, s('1', 'lyzicka', 'rasce'), s('1', 'l', 'vody'), s('', '', 'soľ', 'podľa chuti')],
      ['Cibuľu nakrájaj nadrobno a na masti ju 15 minút pomaly restuj dozlatista.', 'Odstav, primiešaj papriku a hneď pridaj mäso nakrájané na kocky.', 'Osoľ, pridaj rascu a prilej trochu vody. Dus prikryté 1 a pol hodiny a občas premiešaj.', 'Pridaj cesnak a zvyšok vody a var ešte 20 minút.'],
    ),
    teraz - 2 * DEN,
  )
  const dnes = naMiestny(pasmoZariadenia(), teraz).den
  const poloz = (den: number, jedlo: JedloDna, x: Partial<JedloVPlane>): void => void r.poloz(datumZoDna(den), jedlo, () => ({ datum: datumZoDna(den), jedlo, pre: [], ...x }))
  poloz(dnes, 'obed', { recept: gulas.id, nazov: gulas.nazov, komu: druhy, pridelil: r.priestor.ja, pridelene: teraz - DEN })
  poloz(dnes, 'vecera', { recept: palacinky.id, nazov: palacinky.nazov })
  poloz(dnes + 1, 'obed', { poznamka: 'Pizza' })
}
