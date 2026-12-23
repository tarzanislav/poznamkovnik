// SPDX-License-Identifier: MPL-2.0
//
// Plán upozornení tohto zariadenia a čo na ňom už zaznelo. Zaznelo sa nesynchronizuje (0001 §6): telefón a počítač
// upozornia každý raz, vybavené a odložené sa medzi nimi prenesie v samotnom zázname.

import type { Cas, IdClena, NastaveniaUctu, Pripomienka, Sledovane, Termin, Upozornenia, Upozornenie, Zaznelo, Zrus } from '../rozhranie'
import { Hodnota } from '../sledovane'
import { DEN } from './cas'
import { DorucovanieZariadenia, type OkolieDorucovania } from './dorucovanie'
import { planUpozorneni, SPAT } from './plan'

/** Modul, ktorého vypnutie vypne aj upozornenia. */
const MODUL = 'pripomienky'

export type UlozeneZaznelo = Readonly<Record<string, Zaznelo>>

interface PriestorUpozorneni {
  readonly pripomienky: { readonly vsetky: Sledovane<readonly Pripomienka[]> }
  readonly terminy: { readonly vsetky: Sledovane<readonly Termin[]> }
}

export interface ZdrojUpozorneni {
  readonly teraz: () => Cas
  readonly ja: () => IdClena
  readonly priestory: Sledovane<readonly PriestorUpozorneni[]>
  readonly nastavenia: Sledovane<NastaveniaUctu>
  nacitaj(): Promise<UlozeneZaznelo>
  uloz(zaznelo: UlozeneZaznelo): Promise<void>
  /** Ostatné si doručovanie vypýta odtiaľto. */
  readonly dorucovanie: Omit<OkolieDorucovania, 'zacni' | 'ja' | 'nastavenia' | 'zaznelo' | 'odozva'>
}

export class UpozorneniaZariadenia implements Upozornenia {
  readonly plan = new Hodnota<readonly Upozornenie[]>([], false, () => void this.#zacni())
  #zaznelo: Map<string, Zaznelo> | undefined
  #nacitanie: Promise<Map<string, Zaznelo>> | undefined
  readonly #odbery = new Map<PriestorUpozorneni, readonly Zrus[]>()
  #planovane = false

  readonly dorucovanie: DorucovanieZariadenia

  constructor(readonly z: ZdrojUpozorneni) {
    this.dorucovanie = new DorucovanieZariadenia({
      ...z.dorucovanie,
      zacni: () => void this.plan.hodnota(),
      ja: z.ja,
      nastavenia: () => z.nastavenia.hodnota(),
      zaznelo: (kluce) => this.zaznelo(kluce),
      odozva: (kluce) => this.odozva(kluce),
    })
  }

  async #zacni(): Promise<void> {
    await this.#nacitajZaznelo()
    this.z.nastavenia.subscribe(() => this.prepocitaj())
    this.z.priestory.subscribe((priestory) => {
      for (const [p, zrus] of this.#odbery) {
        if (priestory.includes(p)) continue
        for (const z of zrus) z()
        this.#odbery.delete(p)
      }
      for (const p of priestory) if (!this.#odbery.has(p)) this.#odbery.set(p, [p.pripomienky.vsetky, p.terminy.vsetky].map((k: Sledovane<unknown>) => k.subscribe(() => this.prepocitaj())))
      this.prepocitaj()
    })
  }

  /** Nečitateľný záznam radšej zopakuje upozornenie, než by žiadne neprišlo. */
  #nacitajZaznelo(): Promise<Map<string, Zaznelo>> {
    return (this.#nacitanie ??= this.z
      .nacitaj()
      .catch(() => ({}))
      .then((u) => (this.#zaznelo = new Map(Object.entries(u)))))
  }

  /** Zmeny, ktoré prišli naraz, sa prepočítajú raz. Kým nie sú načítané všetky priestory, plán by bol neúplný. */
  prepocitaj(): void {
    if (this.#planovane) return
    this.#planovane = true
    queueMicrotask(() => {
      this.#planovane = false
      const priestory = this.z.priestory.hodnota()
      if (this.#zaznelo === undefined || priestory.some((p) => !p.pripomienky.vsetky.nacitane() || !p.terminy.vsetky.nacitane())) return
      const { moduly, tiche_hodiny } = this.z.nastavenia.hodnota()
      const vypnute = moduly[MODUL] === false
      const zaznamy = vypnute ? { pripomienky: [], terminy: [] } : { pripomienky: priestory.flatMap((p) => p.pripomienky.vsetky.hodnota()), terminy: priestory.flatMap((p) => p.terminy.vsetky.hodnota()) }
      this.dorucovanie.zmenaZaznamov(zaznamy)
      this.plan.nastav(planUpozorneni(this.z.teraz(), zaznamy, { ja: this.z.ja(), tiche_hodiny, zaznelo: this.#zaznelo }))
    })
  }

  zaznelo(kluce: readonly string[]): Promise<void> {
    return this.#zapis(kluce, (z, teraz) => z ?? { kedy: teraz })
  }

  async odozva(kluce: readonly string[]): Promise<void> {
    await this.#zapis(kluce, (z, teraz) => ({ kedy: z?.kedy ?? teraz, odozva: z?.odozva ?? teraz }))
    await this.dorucovanie.odozva(kluce)
  }

  async #zapis(kluce: readonly string[], f: (z: Zaznelo | undefined, teraz: Cas) => Zaznelo): Promise<void> {
    const zaznelo = await this.#nacitajZaznelo()
    const teraz = this.z.teraz()
    for (const k of kluce) zaznelo.set(k, f(zaznelo.get(k), teraz))
    // Upozornenie staršie než SPAT plán už nikdy nevytvorí, netreba si ho ani pamätať.
    for (const [k, z] of zaznelo) if (z.kedy < teraz - SPAT - DEN) zaznelo.delete(k)
    this.prepocitaj()
    await this.z.uloz(Object.fromEntries(zaznelo))
  }
}
