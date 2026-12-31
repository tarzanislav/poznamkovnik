// SPDX-License-Identifier: MPL-2.0
//
// Záhradka (0030): jeden dokument s rastlinkami a ozdobami a dokument kvapiek pre každý štvrťrok, v rodine v okruhu, ktorý
// vidia všetci. Kvapky obratých rastliniek už nikto nepotrebuje, preto sa staré štvrťroky neotvárajú.

import type { LoroDoc, LoroMap } from 'loro-crdt'
import { Chyba } from '../chyby'
import { nastavPole } from '../dokumenty/polia'
import type { Dok } from '../dokumenty/spravca'
import { datumZoDna, naMiestny, pasmoZariadenia } from '../pripomienky/cas'
import type { Datum, IdClena, MiestoOzdoby, StavZahrady, VyliataKvapka, Zahrada, ZasadenaRastlina } from '../rozhranie'
import { Hodnota } from '../sledovane'
import { kvapkyZDat, naPrenos, overOzdobu, overZasadenie, ozdobyZDat, potrebneStvrtroky, PRAZDNA_ZAHRADA, rastlinyZDat, rozlozKluc, zapisCiel, zapisRastlinu } from '../zahrada/zaznamy'
import { jedinyDokument, type KontextPriestoru, overPisanie } from './kontext'

export const DOKUMENT_ZAHRADY = 'zahrada'
export const DOKUMENT_KVAPIEK = 'zahrada-kvapky'

const koren = (doc: LoroDoc, meno: string, clen: IdClena): LoroMap => doc.getMap(meno).ensureMergeableMap(clen)

export class ZahradaJadra implements Zahrada {
  readonly #stav = new Hodnota<StavZahrady>(PRAZDNA_ZAHRADA, false, () => void this.#prepocitaj().catch(() => {}))
  /** Štvrťrok → otvorený dokument; ostávajú otvorené ako pri kolekcii. */
  readonly #kvapky = new Map<string, Dok>()
  #hlavny: Dok | undefined
  #planovane = false

  constructor(readonly k: KontextPriestoru) {}

  get ja(): IdClena {
    return this.k.ja
  }
  get stav(): Hodnota<StavZahrady> {
    return this.#stav
  }
  #dnes(): Datum {
    return datumZoDna(naMiestny(pasmoZariadenia(), this.k.teraz()).den)
  }

  async #otvorHlavny(): Promise<Dok> {
    return (this.#hlavny ??= await this.k.spravca.otvor(jedinyDokument(this.k, 0, DOKUMENT_ZAHRADY)))
  }
  async #otvorKvapky(kedy: string): Promise<Dok> {
    let d = this.#kvapky.get(kedy)
    if (d === undefined) this.#kvapky.set(kedy, (d = await this.k.spravca.otvor(jedinyDokument(this.k, 0, DOKUMENT_KVAPIEK, kedy))))
    return d
  }

  async #prepocitaj(): Promise<void> {
    const { doc } = await this.#otvorHlavny()
    for (const q of potrebneStvrtroky(rastlinyZDat(doc.getMap('rastliny').toJSON()), this.#dnes())) await this.#otvorKvapky(q)
    // Znova: kým sa otvárali kvapky, mohlo niečo prísť.
    const rastliny = rastlinyZDat(doc.getMap('rastliny').toJSON())
    this.#stav.nastav({
      rastliny,
      kvapky: [...this.#kvapky].flatMap(([q, d]) => kvapkyZDat(q, d.doc.getMap('kvapky').toJSON(), rastliny)),
      ozdoby: ozdobyZDat(doc.getMap('ozdoby').toJSON()),
    })
  }

  /** Obsah otvoreného dokumentu sa zmenil; prepočíta sa raz za dávku zmien. */
  zmena(d: Dok): void {
    if (this.#planovane || !this.#stav.nacitane() || (d !== this.#hlavny && ![...this.#kvapky.values()].includes(d))) return
    this.#planovane = true
    queueMicrotask(() => {
      this.#planovane = false
      void this.#prepocitaj().catch(() => {})
    })
  }

  async #zmen<R>(d: Dok, f: (doc: LoroDoc) => R): Promise<R> {
    overPisanie(this.k, 0)
    const v = await this.k.spravca.zmen(d, 'zahrada', f)
    // Kto zapísal, hneď aj vidí: obrazovka po polievaní počíta ďalej z novej hodnoty.
    if (this.#stav.nacitane()) await this.#prepocitaj()
    return v
  }

  async zasad(druh: string): Promise<void> {
    await this.#zmen(await this.#otvorHlavny(), (doc) => {
      const n = overZasadenie(druh, rastlinyZDat({ [this.ja]: koren(doc, 'rastliny', this.ja).toJSON() }))
      koren(doc, 'rastliny', this.ja).set(String(n), zapisRastlinu({ druh, zasadene: this.#dnes() }))
    })
  }
  async ober(cislo: number): Promise<void> {
    await this.#zmen(await this.#otvorHlavny(), (doc) => {
      const m = koren(doc, 'rastliny', this.ja)
      const r = rastlinyZDat({ [this.ja]: m.toJSON() }).find((x) => x.cislo === cislo)
      if (r === undefined) throw new Chyba('nenajdene')
      if (r.obrate === undefined) m.set(String(cislo), zapisRastlinu({ ...r, obrate: this.#dnes() }))
    })
  }
  async vylej(kluc: string, r: Pick<ZasadenaRastlina, 'clen' | 'cislo'>): Promise<boolean> {
    const kam = rozlozKluc(kluc)
    return this.#zmen(await this.#otvorKvapky(kam.kedy), (doc) => {
      const m = koren(doc, 'kvapky', this.ja)
      // Kvapku z tejto veci už vyliali na inom mojom zariadení.
      if (m.get(kam.kluc) !== undefined) return false
      m.set(kam.kluc, zapisCiel(this.ja, r))
      return true
    })
  }
  async postav(ozdoba: string, miesto: MiestoOzdoby | null): Promise<void> {
    const h = overOzdobu(ozdoba, miesto)
    await this.#zmen(await this.#otvorHlavny(), (doc) => nastavPole(doc.getMap('ozdoby'), ozdoba, h))
  }

  /** Je tu dokument záhrady? Bez neho sa pri kópii a zálohe nič neotvára. */
  get je(): boolean {
    return this.k.semienko(0) !== undefined && this.k.spravca.riadok(this.k.id, jedinyDokument(this.k, 0, DOKUMENT_ZAHRADY).dok) !== undefined
  }

  /** Vloží moje rastlinky z iného priestoru alebo zo zálohy; `stareJa` je moje Id tam. Vráti, koľko ich pribudlo. */
  async vloz(z: StavZahrady, stareJa: IdClena): Promise<number> {
    const { rastliny, kvapky } = naPrenos(z, stareJa, await this.#stav.pripravene(), this.ja)
    if (rastliny.length + kvapky.length === 0) return 0
    const poStvrtrokoch = new Map<string, VyliataKvapka[]>()
    for (const k of kvapky) {
      const { kedy } = rozlozKluc(k.kluc)
      poStvrtrokoch.set(kedy, [...(poStvrtrokoch.get(kedy) ?? []), k])
    }
    // Najprv kvapky: keby zápis uprostred spadol, rastlinka v cieli nie je a prenos sa dá zopakovať.
    for (const [kedy, ich] of poStvrtrokoch)
      await this.#zmen(await this.#otvorKvapky(kedy), (doc) => {
        const m = koren(doc, 'kvapky', this.ja)
        for (const k of ich) m.set(rozlozKluc(k.kluc).kluc, zapisCiel(this.ja, k))
      })
    if (rastliny.length > 0) await this.#zmen(await this.#otvorHlavny(), (doc) => {
      for (const r of rastliny) koren(doc, 'rastliny', this.ja).set(String(r.cislo), zapisRastlinu(r))
    })
    return rastliny.length
  }
  async kopirujDo(ciel: ZahradaJadra): Promise<void> {
    if (this.je) await ciel.vloz(await this.#stav.pripravene(), this.ja)
  }
  prenesZo(zdroj: Zahrada): Promise<number> {
    return zdroj.stav.pripravene().then((z) => this.vloz(z, zdroj.ja))
  }
}
