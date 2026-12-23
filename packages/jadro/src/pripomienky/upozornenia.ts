// SPDX-License-Identifier: MPL-2.0
//
// Plán upozornení tohto zariadenia a čo na ňom už zaznelo. Zaznelo sa nesynchronizuje (0001 §6): telefón a počítač
// upozornia každý raz, vybavené a odložené sa medzi nimi prenesie v samotnom zázname.

import type { Cas, Dorucovanie, Id, IdClena, NastaveniaUctu, Pripomienka, Sledovane, Termin, Upozornenia, Upozornenie, Vratitelne, Zaznelo, Zrus } from '../rozhranie'
import { Hodnota } from '../sledovane'
import { DEN } from './cas'
import { DorucovanieZariadenia, type OkolieDorucovania } from './dorucovanie'
import { planUpozorneni, SPAT } from './plan'
import { DorucovanieTelefonu, type OkolieTelefonu } from './telefon'

/** Modul, ktorého vypnutie vypne aj upozornenia. */
const MODUL = 'pripomienky'

export type UlozeneZaznelo = Readonly<Record<string, Zaznelo>>

interface PriestorUpozorneni {
  readonly pripomienky: { readonly vsetky: Sledovane<readonly Pripomienka[]>; odloz(id: Id, dokedy: Cas): Promise<Vratitelne> }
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
  /** Budíky v telefóne; chýbajú tam, kde upozornenia nosí prehliadač. */
  readonly telefon?: Pick<OkolieTelefonu, 'telefon' | 'nacitajVypnute' | 'ulozVypnute'>
}

export class UpozorneniaZariadenia implements Upozornenia {
  readonly plan = new Hodnota<readonly Upozornenie[]>([], false, () => void this.#zacni())
  #zaznelo: Map<string, Zaznelo> | undefined
  #nacitanie: Promise<Map<string, Zaznelo>> | undefined
  readonly #odbery = new Map<PriestorUpozorneni, readonly Zrus[]>()
  #planovane = false

  /** Zoznamy na serveri pre zariadenia, ktorým upozornenia nosí prehliadač, aj pre cudzie z môjho účtu. */
  readonly server: DorucovanieZariadenia
  readonly #telefon: DorucovanieTelefonu | undefined

  constructor(readonly z: ZdrojUpozorneni) {
    this.server = new DorucovanieZariadenia({
      ...z.dorucovanie,
      zacni: () => void this.plan.hodnota(),
      ja: z.ja,
      nastavenia: () => z.nastavenia.hodnota(),
      zaznelo: (kluce) => this.zaznelo(kluce),
      odozva: (kluce) => this.odozva(kluce),
    })
    this.#telefon = z.telefon && new DorucovanieTelefonu({
      ...z.telefon,
      server: this.server,
      spolocne: z.dorucovanie.spolocne,
      teraz: z.teraz,
      ja: z.ja,
      nastavenia: () => z.nastavenia.hodnota(),
      zaznelo: (kluce, kedy) => this.zaznelo(kluce, kedy),
      odozva: (kluce, kedy) => this.odozva(kluce, kedy),
      odloz: (id, dokedy) => this.#odloz(id, dokedy),
    })
  }

  /** Ako je to s upozorneniami na tomto zariadení; v telefóne rozhodujú jeho budíky, inde server. */
  get dorucovanie(): Dorucovanie {
    return this.#telefon ?? this.server
  }

  async #odloz(id: Id, dokedy: Cas): Promise<void> {
    for (const { pripomienky } of this.z.priestory.hodnota()) if ((await pripomienky.vsetky.pripravene()).some((p) => p.id === id)) await pripomienky.odloz(id, dokedy)
  }

  async predPozadim(): Promise<void> {
    await Promise.all([this.server.predPozadim(), this.#telefon?.predPozadim()])
  }
  zatvor(): void {
    this.server.zatvor()
    this.#telefon?.zatvor()
  }
  /** Účet z tohto zariadenia odchádza. */
  async odhlas(): Promise<void> {
    await Promise.all([this.server.odhlasPrehliadac(), this.#telefon?.odhlas()])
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
      this.server.zmenaZaznamov(zaznamy)
      this.#telefon?.zmenaZaznamov(zaznamy, this.#zaznelo)
      this.plan.nastav(planUpozorneni(this.z.teraz(), zaznamy, { ja: this.z.ja(), tiche_hodiny, zaznelo: this.#zaznelo }))
    })
  }

  zaznelo(kluce: readonly string[], kedy = this.z.teraz()): Promise<void> {
    return this.#zapis(kluce, (z) => z ?? { kedy })
  }

  async odozva(kluce: readonly string[], kedy = this.z.teraz()): Promise<void> {
    await this.#zapis(kluce, (z) => ({ kedy: z?.kedy ?? kedy, odozva: z?.odozva ?? kedy }))
    await this.server.odozva(kluce)
  }

  async #zapis(kluce: readonly string[], f: (z: Zaznelo | undefined) => Zaznelo): Promise<void> {
    const zaznelo = await this.#nacitajZaznelo()
    const teraz = this.z.teraz()
    for (const k of kluce) zaznelo.set(k, f(zaznelo.get(k)))
    // Upozornenie staršie než SPAT plán už nikdy nevytvorí, netreba si ho ani pamätať.
    for (const [k, z] of zaznelo) if (z.kedy < teraz - SPAT - DEN) zaznelo.delete(k)
    this.prepocitaj()
    await this.z.uloz(Object.fromEntries(zaznelo))
  }
}
