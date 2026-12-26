// SPDX-License-Identifier: MPL-2.0
//
// Spoločný základ náhrady jadra: čas, oneskorenie, chyby zápisu a kolekcia záznamov v pamäti.

import { Chyba } from '../chyby'
import { noveId } from '../pomocky'
import {
  type Cas,
  type CielPresunu,
  type Id,
  type IdClena,
  type IdPriestoru,
  type KamUlozit,
  type Kolekcia,
  type MoznostiJadra,
  type Novy,
  type Okruh,
  type Platforma,
  type Pridelenie,
  type PridelitelnaKolekcia,
  type UdalostJadra,
  VRATIT_DO_MS,
  type Vratitelne,
  type Zaznam,
  type Zmena,
} from '../rozhranie'
import { Hodnota } from '../sledovane'

export interface MoznostiProstredia extends Partial<Pick<MoznostiJadra, 'platforma' | 'nazovZariadenia' | 'teraz'>> {
  /** Umelé oneskorenie načítania a zápisu v ms. Predvolene 120. */
  readonly oneskorenie?: number
  /** Ako dlho sa akože sťahuje knižnica dokumentov, v ms. Predvolene nič. */
  readonly kniznica?: number
}

/** Čo kolekcia potrebuje od svojho priestoru. */
export interface PriestorKolekcie {
  readonly id: IdPriestoru
  readonly ja: IdClena
  overOkruh(okruh: Okruh): void
}

export class Prostredie {
  readonly teraz: () => Cas
  readonly oneskorenie: number
  readonly kniznica: number
  readonly platforma: Platforma
  readonly nazovZariadenia: string
  chybaZapisu: 'plne' | 'len_na_citanie' | undefined
  readonly udalosti = new Set<(u: UdalostJadra) => void>()

  constructor(m: MoznostiProstredia) {
    this.teraz = m.teraz ?? (() => Date.now())
    this.oneskorenie = m.oneskorenie ?? 120
    this.kniznica = m.kniznica ?? 0
    this.platforma = m.platforma ?? 'web'
    this.nazovZariadenia = m.nazovZariadenia ?? 'Tento prehliadač'
  }

  pockaj(ms = this.oneskorenie): Promise<void> {
    return ms <= 0 ? Promise.resolve() : new Promise((s) => setTimeout(s, ms))
  }

  /** Zápis je v rozhraní vidieť hneď; `Promise` sa splní až po „uložení“. */
  async zapis<T>(urob: () => T): Promise<T> {
    if (this.chybaZapisu !== undefined) {
      await this.pockaj()
      throw new Chyba(this.chybaZapisu)
    }
    const v = urob()
    await this.pockaj()
    return v
  }

  oznam(u: UdalostJadra): void {
    for (const p of [...this.udalosti]) p(u)
  }

  vratitelne(vrat: () => void): Vratitelne {
    const do_ = this.teraz() + VRATIT_DO_MS
    let hotovo = false
    return {
      vrat: async () => {
        if (hotovo) return
        if (this.teraz() > do_) throw new Chyba('neskoro')
        hotovo = true
        await this.zapis(vrat)
      },
    }
  }
}

export type Menitelne<T> = { -readonly [K in keyof T]: T[K] }

/** Záznamy jedného druhu; po každej zmene prepočíta sledované hodnoty. */
export class Sklad<T extends Zaznam> {
  readonly mapa = new Map<Id, T>()
  readonly vsetky: Hodnota<readonly T[]>
  readonly kos: Hodnota<readonly T[]>
  readonly #jednotlive = new Map<Id, Hodnota<T | undefined>>()
  #nacitane = false

  constructor(readonly p: Prostredie) {
    const start = (): void => this.#nacitaj()
    this.vsetky = new Hodnota<readonly T[]>([], false, start)
    this.kos = new Hodnota<readonly T[]>([], false, start)
  }

  #nacitaj(): void {
    void this.p.pockaj().then(() => {
      this.#nacitane = true
      this.oznam()
    })
  }

  jeden(id: Id): Hodnota<T | undefined> {
    let h = this.#jednotlive.get(id)
    if (h === undefined) {
      h = new Hodnota<T | undefined>(this.#nacitane ? this.mapa.get(id) : undefined, this.#nacitane, () => this.#nacitaj())
      this.#jednotlive.set(id, h)
    }
    return h
  }

  najdi(id: Id): T {
    const z = this.mapa.get(id)
    if (z === undefined) throw new Chyba('nenajdene')
    return z
  }

  uloz(z: T): void {
    this.mapa.set(z.id, z)
    this.oznam()
  }

  zmen(id: Id, zmena: Partial<Menitelne<T>>): void {
    this.uloz({ ...this.najdi(id), ...zmena, upravene: this.p.teraz() })
  }

  oznam(): void {
    if (!this.#nacitane) return
    const hranica = this.p.teraz() - 30 * 86_400_000
    const vsetky: T[] = []
    const kos: T[] = []
    for (const z of this.mapa.values()) {
      if (z.zmazane === undefined) vsetky.push(z)
      else if (z.zmazane > hranica) kos.push(z)
    }
    this.vsetky.nastav(vsetky)
    this.kos.nastav(kos)
    for (const [id, h] of this.#jednotlive) h.nastav(this.mapa.get(id))
  }
}

/** Zmena s `null` pole vyprázdni; `undefined` ho nechá tak. */
export function polia<T>(zmena: Readonly<Record<string, unknown>>): Partial<T> {
  const v: Record<string, unknown> = {}
  for (const [k, h] of Object.entries(zmena)) if (h !== undefined) v[k] = h === null ? undefined : h
  return v as Partial<T>
}

export class KolekciaNahrady<T extends Zaznam> implements Kolekcia<T> {
  constructor(
    readonly sklad: Sklad<T>,
    readonly priestor: PriestorKolekcie,
    /** Tá istá kolekcia v inom priestore. */
    readonly ciel: (priestor: IdPriestoru) => KolekciaNahrady<T>,
    readonly predvolene: Partial<T> = {},
  ) {}

  get vsetky() {
    return this.sklad.vsetky
  }
  get kos() {
    return this.sklad.kos
  }
  jeden(id: Id) {
    return this.sklad.jeden(id)
  }
  novy(n: Novy<T>, okruh: Okruh = 'vsetci'): T {
    const teraz = this.sklad.p.teraz()
    this.priestor.overOkruh(okruh)
    return {
      ...this.predvolene,
      ...n,
      id: n.id ?? noveId(teraz),
      vytvorene: teraz,
      upravene: teraz,
      vytvoril: this.priestor.ja,
      priestor: this.priestor.id,
      okruh,
    } as unknown as T
  }
  pridaj(n: Novy<T>, kam?: KamUlozit): Promise<T> {
    return this.sklad.p.zapis(() => {
      const z = this.novy(n, kam?.okruh)
      this.sklad.uloz(z)
      return z
    })
  }
  uprav(id: Id, zmena: Zmena<T>): Promise<void> {
    return this.sklad.p.zapis(() => this.sklad.zmen(id, polia(zmena)))
  }
  zmaz(id: Id): Promise<Vratitelne> {
    return this.sklad.p.zapis(() => {
      this.sklad.zmen(id, { zmazane: this.sklad.p.teraz() } as Partial<Menitelne<T>>)
      return this.sklad.p.vratitelne(() => this.sklad.zmen(id, { zmazane: undefined } as Partial<Menitelne<T>>))
    })
  }
  obnov(id: Id): Promise<void> {
    return this.sklad.p.zapis(() => this.sklad.zmen(id, { zmazane: undefined } as Partial<Menitelne<T>>))
  }
  presun(id: Id, ciel: CielPresunu): Promise<Id> {
    return this.sklad.p.zapis(() => {
      const povodny = this.sklad.najdi(id)
      const kam = this.ciel(ciel.priestor)
      const nove = noveId(this.sklad.p.teraz())
      kam.priestor.overOkruh(ciel.okruh ?? 'vsetci')
      this.priPresune(id, nove, kam)
      kam.sklad.uloz({ ...povodny, id: nove, priestor: kam.priestor.id, okruh: ciel.okruh ?? 'vsetci' })
      this.sklad.zmen(id, { zmazane: this.sklad.p.teraz() } as Partial<Menitelne<T>>)
      return nove
    })
  }
  protected priPresune(_id: Id, _nove: Id, _kam: KolekciaNahrady<T>): void {}
}

export class PridelitelnaNahrada<T extends Zaznam & Pridelenie> extends KolekciaNahrady<T> implements PridelitelnaKolekcia<T> {
  /** Zapíše polia, ktoré modul sám nemení. */
  protected zmen(id: Id, zmena: Readonly<Record<string, unknown>>): void {
    this.sklad.zmen(id, zmena as Partial<Menitelne<T>>)
  }
  pridel(id: Id, komu: IdClena | undefined): Promise<void> {
    return this.sklad.p.zapis(() =>
      this.zmen(id, {
        komu,
        pridelil: komu === undefined ? undefined : this.priestor.ja,
        pridelene: komu === undefined ? undefined : this.sklad.p.teraz(),
        videne: undefined,
        prijate: undefined,
      }),
    )
  }
  async oznacVidene(id: Id): Promise<void> {
    const z = this.sklad.najdi(id)
    if (z.komu !== this.priestor.ja || z.videne !== undefined) return
    await this.sklad.p.zapis(() => this.zmen(id, { videne: this.sklad.p.teraz() }))
  }
  hotovo(id: Id): Promise<Vratitelne> {
    return this.sklad.p.zapis(() => {
      this.zmen(id, { hotovo_kto: this.priestor.ja, hotovo_kedy: this.sklad.p.teraz() })
      return this.sklad.p.vratitelne(() => this.zrus(id))
    })
  }
  zrusHotovo(id: Id): Promise<void> {
    return this.sklad.p.zapis(() => this.zrus(id))
  }
  protected zrus(id: Id): void {
    this.zmen(id, { hotovo_kto: undefined, hotovo_kedy: undefined })
  }
}
