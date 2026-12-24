// SPDX-License-Identifier: MPL-2.0
// Rozpočet pre náhradu jadra: rovnaké pravidlá a súčty, údaje len v pamäti.

import { Chyba, esteNieJe } from '../chyby'
import { KolekciaNahrady, type PriestorKolekcie, type Prostredie, Sklad } from '../nahrada/zaklad'
import { datumZoDna, naMiestny, pasmoZariadenia } from '../pripomienky/cas'
import type {
  Cas, CielPresunu, Datum, Id, IdClena, IdPriestoru, KamUlozit, KategoriaRozpoctu, LimitRozpoctu, Mena, Novy, Okruh, OtvorenyRozpocet, PravidelnaPlatba, Rozpocet, Rozpocty, Sledovane, Transakcia, Vratitelne, Zaznam, Zmena,
} from '../rozhranie'
import { Hodnota, odvodene } from '../sledovane'
import { dalsiaSplatnost, opakovaniePlatby } from './platby'
import { dosiahnuteLimity, KATEGORIE_ROZPOCTU, mesiacRozpoctu, prehladMesiaca } from './pocty'
import { overKategoriu, overPlatbu, overRozpocet, overTransakciu, vydavokZPlatby } from './zaznamy'

type Over = (z: Readonly<Record<string, unknown>>, nova: boolean) => void

class KolekciaRozpoctu<T extends Zaznam> extends KolekciaNahrady<T> {
  constructor(p: Prostredie, priestor: PriestorKolekcie, readonly okruh: Okruh, readonly over: Over, readonly zmenene: () => void) {
    super(new Sklad(p), priestor, () => {
      throw esteNieJe('Presun časti rozpočtu')
    })
    this.vsetky.subscribe(zmenene)
  }
  override async pridaj(n: Novy<T>): Promise<T> {
    this.over(n, true)
    return super.pridaj(n, { okruh: this.okruh })
  }
  override async uprav(id: Id, zmena: Zmena<T>): Promise<void> {
    this.over(zmena, false)
    await super.uprav(id, zmena)
  }
}

export class RozpocetNahrady implements OtvorenyRozpocet {
  readonly hlavicka: Hodnota<Rozpocet | undefined>
  readonly kategorie: KolekciaRozpoctu<KategoriaRozpoctu>
  readonly pravidelne: KolekciaRozpoctu<PravidelnaPlatba>
  readonly transakcieKolekcia: KolekciaRozpoctu<Transakcia>
  readonly limity = new Hodnota<readonly LimitRozpoctu[]>([], true)

  constructor(readonly p: Prostredie, readonly priestor: PriestorKolekcie, readonly okruh: Okruh, readonly inde: (priestor: IdPriestoru) => RozpocetNahrady) {
    const zaklad = { priestor: priestor.id, okruh, vytvoril: priestor.ja, vytvorene: 0, upravene: 0 }
    this.hlavicka = new Hodnota<Rozpocet | undefined>({ ...zaklad, id: `${priestor.id}-rozpocet`, nazov: '', mena: 'EUR', zaciatok_mesiaca: 1 }, true)
    const zmena = (): void => this.#zmena()
    this.kategorie = new KolekciaRozpoctu(p, priestor, okruh, overKategoriu, zmena)
    this.pravidelne = new KolekciaRozpoctu(p, priestor, okruh, overPlatbu, zmena)
    this.transakcieKolekcia = new KolekciaRozpoctu(p, priestor, okruh, overTransakciu, zmena)
    for (const [id, druh] of Object.entries(KATEGORIE_ROZPOCTU)) this.kategorie.sklad.uloz({ ...zaklad, id, nazov: '', druh })
  }

  get id(): Id {
    return this.hlavicka.nahliadni()!.id
  }
  #zmena(): void {
    if ((this.transakcieKolekcia as unknown) === undefined) return
    const h = this.hlavicka.nahliadni()!
    if (h.vytvorene === 0 && this.transakcieKolekcia.vsetky.nahliadni().length + this.pravidelne.vsetky.nahliadni().length > 0) this.hlavicka.nastav({ ...h, vytvorene: this.p.teraz() })
    const mesiac = mesiacRozpoctu(datumZoDna(naMiestny(pasmoZariadenia(), this.p.teraz()).den), h.zaciatok_mesiaca)
    this.limity.nastav(dosiahnuteLimity(this.id, prehladMesiaca(this.transakcieKolekcia.vsetky.nahliadni(), this.kategorie.vsetky.nahliadni(), mesiac, h.mena), mesiac))
  }
  uprav(zmena: Zmena<Rozpocet>): Promise<void> {
    overRozpocet(zmena)
    return this.p.zapis(() => {
      const h = this.hlavicka.nahliadni()!
      this.hlavicka.nastav({ ...h, vytvorene: h.vytvorene || this.p.teraz(), ...Object.fromEntries(Object.entries(zmena).filter(([, x]) => x != null)) })
      this.#zmena()
    })
  }

  transakcie(od: Datum, po: Datum): Sledovane<readonly Transakcia[]> {
    return odvodene(this.transakcieKolekcia.vsetky, (t) => t.filter((x) => x.datum >= od && x.datum <= po))
  }
  get kosTransakcii() {
    return this.transakcieKolekcia.kos
  }
  pridajTransakciu(nova: Novy<Transakcia>): Promise<Transakcia> {
    return this.transakcieKolekcia.pridaj(nova)
  }
  upravTransakciu(id: Id, zmena: Zmena<Transakcia>): Promise<void> {
    return this.transakcieKolekcia.uprav(id, zmena)
  }
  zmazTransakciu(id: Id): Promise<Vratitelne> {
    return this.transakcieKolekcia.zmaz(id)
  }
  obnovTransakciu(id: Id): Promise<void> {
    return this.transakcieKolekcia.obnov(id)
  }
  presunTransakciu(id: Id, priestor: IdPriestoru): Promise<void> {
    return this.p.zapis(() => {
      const { sklad } = this.transakcieKolekcia
      const ciel = this.inde(priestor)
      ciel.transakcieKolekcia.sklad.uloz({ ...sklad.najdi(id), priestor, okruh: ciel.okruh })
      sklad.mapa.delete(id)
      sklad.oznam()
    })
  }
  zaplat(platba: Id): Promise<Vratitelne> {
    return this.p.zapis(() => {
      const p = this.pravidelne.sklad.najdi(platba)
      const dalsia = dalsiaSplatnost(p)
      if (dalsia === undefined) throw new Chyba('len_na_citanie')
      const zapisane = new Map(this.transakcieKolekcia.vsetky.nahliadni().map((t) => [t.id, t.datum]))
      const { vydavok, uzJe } = vydavokZPlatby(p, this.priestor.ja, zapisane)
      if (!uzJe) this.transakcieKolekcia.sklad.uloz(this.transakcieKolekcia.novy(vydavok, this.okruh))
      this.pravidelne.sklad.zmen(platba, { dalsia })
      return this.p.vratitelne(() => {
        if (!uzJe) this.transakcieKolekcia.sklad.zmen(vydavok.id, { zmazane: this.p.teraz() })
        this.pravidelne.sklad.zmen(platba, { dalsia: p.dalsia })
      })
    })
  }
}

export class RozpoctyNahrady implements Rozpocty {
  readonly rozpocet: RozpocetNahrady
  readonly vsetky: Sledovane<readonly Rozpocet[]>
  readonly platby: Sledovane<readonly PravidelnaPlatba[]>
  readonly limity: Sledovane<readonly LimitRozpoctu[]>

  /** `smiem`: dieťa a spoločné zariadenie rodinný rozpočet nevidia. */
  constructor(p: Prostredie, priestor: PriestorKolekcie, okruh: Okruh, readonly smiem: () => boolean, inde: (priestor: IdPriestoru) => RozpoctyNahrady) {
    this.rozpocet = new RozpocetNahrady(p, priestor, okruh, (x) => inde(x).rozpocet)
    const ak = <T>(x: readonly T[]): readonly T[] => (smiem() ? x : [])
    this.vsetky = odvodene(this.rozpocet.hlavicka, (h) => ak([h!]))
    this.platby = odvodene(this.rozpocet.pravidelne.vsetky, ak)
    this.limity = odvodene(this.rozpocet.limity, ak)
  }
  otvor(id: Id): RozpocetNahrady {
    if (!this.smiem() || id !== this.rozpocet.id) throw new Chyba('nenajdene')
    return this.rozpocet
  }
  uprav(id: Id, zmena: Zmena<Rozpocet>): Promise<void> {
    return this.otvor(id).uprav(zmena)
  }
  async presun(id: Id, ciel: CielPresunu): Promise<Id> {
    const z = this.otvor(id)
    for (const t of z.transakcieKolekcia.vsetky.nahliadni()) await z.presunTransakciu(t.id, ciel.priestor)
    return z.inde(ciel.priestor).id
  }
  async vytvor(_novy: Novy<Rozpocet>, _kam?: KamUlozit): Promise<Rozpocet> {
    throw esteNieJe('Viac rozpočtov')
  }
  async zmaz(_id: Id): Promise<Vratitelne> {
    throw esteNieJe('Zmazanie rozpočtu')
  }
}

/** Ukážka: pol roka domácnosti. Sumy sú vymyslené a pri každom spustení rovnaké. */
export function naplnRozpocet(r: RozpocetNahrady, teraz: Cas, kto: readonly IdClena[], mena: Mena = 'EUR'): void {
  const dnes = naMiestny(pasmoZariadenia(), teraz).den
  const datum = (o: number): Datum => datumZoDna(dnes - o)
  const pridaj = (o: number, suma: number, kategoria: string, poznamka?: string, druh: Transakcia['druh'] = 'vydavok', platil = kto[0]!): void =>
    r.transakcieKolekcia.sklad.uloz(r.transakcieKolekcia.novy({ datum: datum(o), suma, druh, kategoria, ...(poznamka === undefined ? {} : { poznamka }), platil }, r.okruh))
  for (let m = 0; m < 6; m++) {
    const o = m * 30
    pridaj(o + 14, 132_000 + m * 1500, 'mzda', undefined, 'prijem')
    pridaj(o + 10, 55_000, 'byvanie', 'Nájom', 'vydavok', kto.at(-1)!)
    for (const [i, s] of [2340, 5615, 1890, 7420, 3305].entries()) pridaj(o + i * 3, s + m * 110, 'potraviny')
    pridaj(o + 6, 4500, 'doprava', 'Benzín')
    pridaj(o + 8, 2990 - m * 200, 'volny_cas', 'Kino')
  }
  pridaj(2, 1200, 'oblecenie', 'Rukavice')
  pridaj(1, 1200, 'oblecenie', 'Rukavice', 'vratka')
  r.kategorie.sklad.zmen('potraviny', { limit: 25_000 })
  const platba = (nazov: string, suma: number, kategoria: string, o: number, mesiacov: number): void => {
    const dalsia = datum(-o)
    r.pravidelne.sklad.uloz({ ...r.pravidelne.novy({ nazov, suma, kategoria, dalsia, opakovanie: opakovaniePlatby(mesiacov, dalsia) }, r.okruh), vytvorene: teraz - 90 * 86_400_000 })
  }
  platba('Nájom', 55_000, 'byvanie', 2, 1)
  platba('Elektrina', 7800, 'energie', 12, 1)
  platba('Poistka auta', 18_950, 'doprava', 74, 12)
  r.hlavicka.nastav({ ...r.hlavicka.nahliadni()!, mena, vytvorene: teraz - 180 * 86_400_000 })
}
