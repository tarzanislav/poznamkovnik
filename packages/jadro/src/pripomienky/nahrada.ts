// SPDX-License-Identifier: MPL-2.0
// Pripomienky a termíny pre náhradu jadra: rovnaké pravidlá (zaznamy.ts), údaje len v pamäti.

import { KolekciaNahrady, polia, PridelitelnaNahrada, type Prostredie, type PriestorKolekcie, Sklad } from '../nahrada/zaklad'
import type { Cas, CielPresunu, Id, IdClena, IdPriestoru, KamUlozit, KolekciaUloh, Novy, Pridelenie, Pripomienka, Pripomienky, Termin, Vratitelne, Vybavenie, Zaznam, Zmena } from '../rozhranie'
import { DEN, datumZoDna, naMiestny, pasmoZariadenia } from './cas'
import { terminZCasu } from './opakovanie'
import { dopisPripomienku, odlozenie, overPripomienku, overTermin, pridelenie, prijatie, stavPripomienky, vybaveniePripomienky, vybavenieTerminu, type Zapis, zmenaDatumu, zobrazenie, zrusenieVybavenia } from './zaznamy'

abstract class UlohyNahrady<T extends Zaznam & Pridelenie> extends PridelitelnaNahrada<T> implements KolekciaUloh<T> {
  protected abstract over(z: Zapis, nova: boolean): void
  /** Doplní polia, ktoré sa počítajú z iných. */
  protected dopis(z: Zapis): Zapis {
    return z
  }
  protected zapis(id: Id, z: Zapis): void {
    const prijate = z['prijate'] as { readonly kedy: Cas } | undefined
    this.zmen(id, 'prijate' in z ? { ...z, prijate: prijate?.kedy } : z)
  }
  protected get teraz(): Cas {
    return this.sklad.p.teraz()
  }
  override async pridaj(n: Novy<T>, kam?: KamUlozit): Promise<T> {
    this.over(n as Zapis, true)
    return super.pridaj(polia(this.dopis(n as Zapis)) as Novy<T>, kam)
  }
  override async uprav(id: Id, zmena: Zmena<T>): Promise<void> {
    this.over(zmena as Zapis, false)
    await this.sklad.p.zapis(() => this.zapis(id, { ...polia(this.dopis(zmena as Zapis)), ...zmenaDatumu(this.sklad.najdi(id) as unknown as Zapis, zmena as Zapis, this.priestor.ja, this.teraz) }))
  }
  override pridel(id: Id, komu: IdClena | undefined): Promise<void> {
    return this.sklad.p.zapis(() => this.zapis(id, pridelenie(komu, this.priestor.ja, this.teraz)))
  }
  prijmi(id: Id): Promise<void> {
    return this.sklad.p.zapis(() => this.zapis(id, prijatie(this.sklad.najdi(id), this.priestor.ja, this.teraz)))
  }
  override async oznacVidene(id: Id): Promise<void> {
    const z = zobrazenie(this.sklad.najdi(id), this.priestor.ja, this.teraz)
    if (z !== undefined) await this.sklad.p.zapis(() => this.zapis(id, z))
  }
  /** V pôvodnom priestore nič neostane, ani v koši; `id` sa nemení. */
  override presun(id: Id, ciel: CielPresunu): Promise<Id> {
    return this.sklad.p.zapis(() => {
      const kam = this.ciel(ciel.priestor)
      const okruh = ciel.okruh ?? 'vsetci'
      kam.priestor.overOkruh(okruh)
      const z = this.sklad.najdi(id)
      this.sklad.mapa.delete(id)
      this.sklad.oznam()
      kam.sklad.uloz({ ...z, priestor: kam.priestor.id, okruh })
      return id
    })
  }
  /** Vybavenie členom `kto`; vráti záznam, aký bol predtým. */
  abstract vybav(id: Id, kto: IdClena): T
  override hotovo(id: Id): Promise<Vratitelne> {
    return this.sklad.p.zapis(() => {
      const pred = this.vybav(id, this.priestor.ja)
      return this.sklad.p.vratitelne(() => this.sklad.uloz(pred))
    })
  }
}

export class PripomienkyNahrady extends UlohyNahrady<Pripomienka> implements Pripomienky {
  constructor(p: Prostredie, priestor: PriestorKolekcie, ciel: (priestor: IdPriestoru) => PripomienkyNahrady) {
    super(new Sklad(p), priestor, ciel)
  }
  protected override over(z: Zapis, nova: boolean): void {
    overPripomienku(z, nova)
  }
  protected override dopis(z: Zapis): Zapis {
    return dopisPripomienku(z)
  }
  protected override zmen(id: Id, zmena: Zapis): void {
    super.zmen(id, zmena)
    const p = this.sklad.najdi(id)
    this.sklad.uloz({ ...p, odlozene_do: undefined, ...stavPripomienky(p) })
  }
  vybav(id: Id, kto: IdClena): Pripomienka {
    const pred = this.sklad.najdi(id)
    this.zapis(id, vybaveniePripomienky(pred, kto, this.teraz, pasmoZariadenia()))
    return pred
  }
  protected override zrus(id: Id): void {
    this.zapis(id, zrusenieVybavenia)
  }
  odloz(id: Id, dokedy: Cas | undefined): Promise<Vratitelne> {
    return this.sklad.p.zapis(() => {
      const pred = this.sklad.najdi(id)
      this.zapis(id, odlozenie(pred, dokedy, this.teraz))
      return this.sklad.p.vratitelne(() => this.zapis(id, { stav: pred.stav, odlozene_do: pred.odlozene_do }))
    })
  }
}

export class TerminyNahrady extends UlohyNahrady<Termin> {
  constructor(p: Prostredie, priestor: PriestorKolekcie, ciel: (priestor: IdPriestoru) => TerminyNahrady) {
    super(new Sklad(p), priestor, ciel, { vybavenia: [] })
  }
  protected override over(z: Zapis, nova: boolean): void {
    overTermin(z, nova)
  }
  vybav(id: Id, kto: IdClena): Termin {
    const pred = this.sklad.najdi(id)
    const vybavenia: readonly Vybavenie[] = [...pred.vybavenia, { kedy: this.teraz, kto }]
    this.zapis(id, { ...vybavenieTerminu(pred, kto, this.teraz, pasmoZariadenia()), vybavenia })
    return pred
  }
  protected override zrus(id: Id): void {
    const { hotovo_kedy, vybavenia } = this.sklad.najdi(id)
    this.zapis(id, { hotovo_kto: undefined, hotovo_kedy: undefined, vybavenia: vybavenia.filter((v) => v.kedy !== hotovo_kedy) })
  }
}

// ───────── Druhý človek ─────────

export interface OvladaniePripomienok {
  /** Druhý člen rodiny mi pridelí pripomienku na zajtra 7:00; príde aj udalosť `pridelene_mne`. Vráti jej Id. */
  pridelilMi(nazov: string): Id
  /** Ten, komu je vec pridelená (inak druhý člen), ju uvidel, prijal alebo vybavil na svojom zariadení. */
  videl(id: Id): void
  prijal(id: Id): void
  vybavil(id: Id): void
}

export function ovladaniePripomienok(rodina: () => { readonly pripomienky: PripomienkyNahrady; readonly terminy: TerminyNahrady }, p: Prostredie, druhy: IdClena): OvladaniePripomienok {
  const nad = (id: Id, f: (k: UlohyNahrady<Pripomienka> | UlohyNahrady<Termin>, kto: IdClena) => void): void => {
    const { pripomienky, terminy } = rodina()
    const k = pripomienky.sklad.mapa.has(id) ? pripomienky : terminy
    f(k, k.sklad.najdi(id).komu ?? druhy)
  }
  const zapis = (id: Id, f: (z: Pridelenie, kto: IdClena) => Zapis | undefined): void =>
    nad(id, (k, kto) => {
      const z = f(k.sklad.najdi(id), kto)
      if (z !== undefined) k['zapis'](id, z)
    })
  return {
    pridelilMi: (nazov) => {
      const { pripomienky } = rodina()
      const { ja } = pripomienky.priestor
      const z = pripomienky.novy(pripomienka(nazov, zajtra(p.teraz(), 7)))
      pripomienky.sklad.uloz({ ...z, vytvoril: druhy, komu: ja, pridelil: druhy, pridelene: p.teraz() })
      p.oznam({ druh: 'pridelene_mne', co: 'pripomienka', id: z.id, pridelil: druhy })
      return z.id
    },
    videl: (id) => zapis(id, (z, kto) => zobrazenie(z, kto, p.teraz())),
    prijal: (id) => zapis(id, (z, kto) => prijatie(z, kto, p.teraz())),
    vybavil: (id) => nad(id, (k, kto) => void k.vybav(id, kto)),
  }
}

// ───────── Ukážkové údaje ─────────

const HODINA = 3_600_000
const pripomienka = (nazov: string, cas: Cas, zmena: Partial<Novy<Pripomienka>> = {}): Novy<Pripomienka> => ({
  nazov,
  termin: terminZCasu(cas, pasmoZariadenia()),
  cely_den: false,
  predstihy: [0],
  stupnovanie: 'vypnute',
  stav: 'aktivna',
  ...zmena,
})
/** Zajtra o celej hodine miestneho času. */
const zajtra = (teraz: Cas, hodina: number, oDni = 1): Cas => new Date(teraz + oDni * DEN).setHours(hodina, 0, 0, 0)
const datum = (teraz: Cas, oDni: number): string => datumZoDna(naMiestny(pasmoZariadenia(), teraz).den + oDni)

function vloz<T extends Zaznam>(k: KolekciaNahrady<T>, n: Novy<T>, vytvorene: Cas, navyse: Partial<T> = {}): void {
  k.sklad.uloz({ ...k.novy(n), vytvorene, upravene: vytvorene, ...navyse })
}

export function naplnPripomienky(x: { readonly pripomienky: PripomienkyNahrady; readonly terminy: TerminyNahrady }, teraz: Cas): void {
  const vcera = teraz - 3 * DEN
  vloz(x.pripomienky, pripomienka('Vitamíny', zajtra(teraz, 7), { opakovanie: 'FREQ=DAILY' }), vcera)
  vloz(x.pripomienky, pripomienka('Odovzdať triednu knihu', zajtra(teraz, 14, -1), { stupnovanie: 'bezne' }), vcera)
  vloz(x.pripomienky, pripomienka('Narodeniny kolegyne', zajtra(teraz, 9, 5), { termin: { datum: datum(teraz, 5), pasmo: pasmoZariadenia() }, cely_den: true, predstihy: [1440, 0] }), vcera)
  vloz(x.terminy, { kategoria: 'licencia', nazov: 'Predplatné hudby', do: datum(teraz, 9), preco: 'Zrušiť, ak sa nepoužíva' }, teraz - 40 * DEN)
}

export function naplnPripomienkyRodiny(x: { readonly pripomienky: PripomienkyNahrady; readonly terminy: TerminyNahrady }, ja: IdClena, druhy: IdClena, teraz: Cas): void {
  const davno = teraz - 3 * DEN
  const { pripomienky: p, terminy: t } = x
  vloz(p, pripomienka('Zavolať opravárovi práčky', teraz - 20 * HODINA), davno)
  vloz(p, pripomienka('Vyzdvihnúť balík', teraz + 2 * HODINA, { predstihy: [30, 0] }), davno)
  vloz(p, pripomienka('Zobrať kostým na karneval', zajtra(teraz, 7)), davno, { komu: ja, pridelil: druhy, pridelene: teraz - HODINA })
  vloz(p, pripomienka('Vyniesť triedený odpad', zajtra(teraz, 19, 2), { opakovanie: 'FREQ=WEEKLY;INTERVAL=2' }), davno, { komu: druhy, pridelil: ja, pridelene: davno, videne: davno + HODINA, prijate: davno + HODINA })
  vloz(p, pripomienka('Rodičovské združenie', zajtra(teraz, 17, 12), { opakovanie: 'FREQ=MONTHLY;BYDAY=1MO' }), davno)
  vloz(p, pripomienka('Polievať kvety u susedov', teraz - 5 * HODINA, { stav: 'odlozena', odlozene_do: teraz + HODINA }), davno, { odlozene_do: teraz + HODINA })
  vloz(p, pripomienka('Kúpiť lístky do divadla', teraz - 30 * HODINA, { stav: 'hotova' }), davno, { hotovo_kto: druhy, hotovo_kedy: teraz - 28 * HODINA })
  const rok = teraz - 370 * DEN
  vloz(t, { kategoria: 'stk', nazov: 'STK, rodinné auto', do: datum(teraz, 20), miesto: 'stanica pri diaľnici', vziat: 'techničák', opakovat_po_mesiacoch: 24 }, rok, { vybavenia: [{ kedy: rok, kto: druhy }] })
  vloz(t, { kategoria: 'doklad', nazov: 'Pas, dieťa', do: datum(teraz, 55), miesto: 'polícia', vziat: 'starý pas, občiansky' }, rok)
  vloz(t, { kategoria: 'poistka', nazov: 'Poistenie domácnosti', do: datum(teraz, 3) }, rok, { komu: druhy, pridelil: ja, pridelene: davno })
  vloz(t, { kategoria: 'zubar', nazov: 'Zubár, prehliadka', do: datum(teraz, -2), opakovat_po_mesiacoch: 6 }, rok, { vybavenia: [{ kedy: teraz - 180 * DEN, kto: ja }] })
}
