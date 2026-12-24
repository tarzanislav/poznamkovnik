// SPDX-License-Identifier: MPL-2.0
//
// Plán upozornení tohto zariadenia a čo na ňom už zaznelo. Zaznelo sa nesynchronizuje (0001 §6): telefón a počítač
// upozornia každý raz, vybavené a odložené sa medzi nimi prenesie v samotnom zázname.

import type { Cas, Dorucovanie, Id, IdClena, LimitRozpoctu, Napad, NastaveniaUctu, PravidelnaPlatba, Pripomienka, Sledovane, Termin, Upozornenia, Upozornenie, Vratitelne, Zaznelo, ZaznamyPlanu, Zrus } from '../rozhranie'
import { dniRoka, type ZaznamyDni } from '../dni/dni'
import { pripomenutiaNapadov } from '../napady/napady'
import { Hodnota } from '../sledovane'
import { DEN } from './cas'
import { DorucovanieZariadenia, type OkolieDorucovania } from './dorucovanie'
import { planUpozorneni, SPAT } from './plan'
import { DorucovanieTelefonu, type OkolieTelefonu } from './telefon'

/** Moduly, ktorých vypnutie vypne aj ich upozornenia. */
const [PRIPOMIENKY, DNI, ROZPOCET, NAPADY] = ['pripomienky', 'dni', 'rozpocet', 'napady'] as const

export type UlozeneZaznelo = Readonly<Record<string, Zaznelo>>

interface PriestorUpozorneni {
  readonly pripomienky: { readonly vsetky: Sledovane<readonly Pripomienka[]>; odloz(id: Id, dokedy: Cas): Promise<Vratitelne> }
  readonly terminy: { readonly vsetky: Sledovane<readonly Termin[]> }
  /** Len môj priestor. */
  readonly mojiLudia?: { readonly [K in keyof ZaznamyDni]: { readonly vsetky: Sledovane<ZaznamyDni[K]> } } | undefined
  readonly mojeNapady?: { readonly vsetky: Sledovane<readonly Napad[]> } | undefined
  readonly rozpocty: { readonly platby: Sledovane<readonly PravidelnaPlatba[]>; readonly limity: Sledovane<readonly LimitRozpoctu[]> }
}
/** Bez týchto by bol plán neúplný. */
const potrebne = ({ pripomienky, terminy, mojiLudia: l, mojeNapady: n, rozpocty }: PriestorUpozorneni): readonly Sledovane<readonly unknown[]>[] => [
  ...[pripomienky, terminy, ...(l === undefined ? [] : [l.osoby, l.prilezitosti, l.darceky]), ...(n === undefined ? [] : [n])].map((k: { readonly vsetky: Sledovane<readonly unknown[]> }) => k.vsetky),
  rozpocty.platby,
]
/** Na súčet limitov treba prečítať výdavky; pripomienky naň nečakajú. */
const sledovane = (p: PriestorUpozorneni): readonly Sledovane<readonly unknown[]>[] => [...potrebne(p), p.rozpocty.limity]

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
      for (const p of priestory) if (!this.#odbery.has(p)) this.#odbery.set(p, sledovane(p).map((s) => s.subscribe(() => this.prepocitaj())))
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
      if (this.#zaznelo === undefined || priestory.some((p) => potrebne(p).some((s) => !s.nacitane()))) return
      const nastavenia = this.z.nastavenia.hodnota()
      const { moduly, tiche_hodiny } = nastavenia
      const vZapnutom = (modul: string) => (moduly[modul] === false ? [] : priestory)
      const ulohy = vZapnutom(PRIPOMIENKY)
      const rozpocty = vZapnutom(ROZPOCET)
      const zaznamy: ZaznamyPlanu = {
        pripomienky: ulohy.flatMap((p) => p.pripomienky.vsetky.hodnota()),
        terminy: ulohy.flatMap((p) => p.terminy.vsetky.hodnota()),
        dni: vZapnutom(DNI).flatMap(({ mojiLudia: l }) => (l === undefined ? [] : dniRoka({ osoby: l.osoby.vsetky.hodnota(), prilezitosti: l.prilezitosti.vsetky.hodnota(), darceky: l.darceky.vsetky.hodnota() }, nastavenia))),
        platby: rozpocty.flatMap((p) => p.rozpocty.platby.hodnota()),
        napady: vZapnutom(NAPADY).flatMap((p) => pripomenutiaNapadov(p.mojeNapady?.vsetky.hodnota() ?? [])),
      }
      this.server.zmenaZaznamov(zaznamy)
      this.#telefon?.zmenaZaznamov(zaznamy, this.#zaznelo)
      // Limit sa ohlási len v otvorenej aplikácii: na server ani do telefónu o peniazoch nejde nič navyše.
      this.plan.nastav(planUpozorneni(this.z.teraz(), { ...zaznamy, limity: rozpocty.flatMap((p) => p.rozpocty.limity.hodnota()) }, { ja: this.z.ja(), tiche_hodiny, zaznelo: this.#zaznelo }))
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
