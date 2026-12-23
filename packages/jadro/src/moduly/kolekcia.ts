// SPDX-License-Identifier: MPL-2.0
//
// Kolekcia záznamov v jednom dokumente: mapa Id → mergeable mapa polí (0001 §3 zásady 2 a 7).

import type { LoroDoc, LoroMap } from 'loro-crdt'
import { Chyba } from '../chyby'
import { cislo, cisloAleboNic, kopirujMapu, nastavPole, objekt, overVelkost, text } from '../dokumenty/polia'
import type { Dok, Kam } from '../dokumenty/spravca'
import { noveId } from '../pomocky'
import type { CielPresunu, Id, KamUlozit, Kolekcia, Novy, Sledovane, Vratitelne, Zaznam, Zmena } from '../rozhranie'
import { Hodnota } from '../sledovane'
import { cisloOkruhu, jeVKosi, type KontextPriestoru, overPisanie, vratitelne } from './kontext'

type Surovy = Readonly<Record<string, unknown>>

export interface PopisKolekcie<T extends Zaznam> {
  /** Druh dokumentu; kolekcie sú v okruhu `vsetci`. */
  readonly dokument: string
  /** Koreňová mapa v dokumente. */
  readonly koren: string
  /** Vlastné polia záznamu; pri novom založení pod starým Id sa zapíšu všetky. */
  readonly polia: readonly string[]
  /** Vlastné polia pre rozhranie, s predvolenými hodnotami. */
  readonly zoSurovych: (s: Surovy, id: Id) => Omit<T, keyof Zaznam>
  /** Záznamy, ktoré existujú vždy, aj keď ich v dokumente niet (predvolené zošity). */
  readonly vzdy?: readonly Id[]
  readonly over?: (zmena: Readonly<Record<string, unknown>>) => void
}

const SPOLOCNE = ['id', 'vytvorene', 'upravene', 'vytvoril', 'zmazane'] as const

export class KolekciaLoro<T extends Zaznam> implements Kolekcia<T> {
  readonly #vsetky = new Hodnota<readonly T[]>([], false, () => this.#zacni())
  readonly #kos = new Hodnota<readonly T[]>([], false, () => this.#zacni())
  readonly #jednotlive = new Map<Id, Hodnota<T | undefined>>()
  #mapa = new Map<Id, T>()
  #dok: Promise<Dok> | undefined
  #nacitane = false
  #planovane = false

  constructor(
    readonly k: KontextPriestoru,
    readonly popis: PopisKolekcie<T>,
    readonly kam: Kam,
    /** Tá istá kolekcia v inom priestore; pre `presun`. */
    readonly vCieli: (priestor: string) => KolekciaLoro<T> | undefined,
  ) {}

  get vsetky(): Sledovane<readonly T[]> {
    return this.#vsetky
  }
  get kos(): Sledovane<readonly T[]> {
    return this.#kos
  }

  /** Dokument kolekcie ostáva po prvom použití otvorený. */
  #otvor(): Promise<Dok> {
    this.#dok ??= this.k.spravca.otvor(this.kam).catch((e: unknown) => {
      this.#dok = undefined
      throw e
    })
    return this.#dok
  }

  #zacni(): void {
    void this.#otvor().then(
      (d) => this.#prepocitaj(d),
      () => {},
    )
  }

  /** Obsah dokumentu sa zmenil; prepočíta sa raz za dávku zmien. */
  zmena(d: Dok): void {
    if (!this.#nacitane || this.#planovane) return
    this.#planovane = true
    queueMicrotask(() => {
      this.#planovane = false
      this.#prepocitaj(d)
    })
  }

  #prepocitaj(d: Dok): void {
    this.#nacitane = true
    const surove = d.doc.getMap(this.popis.koren).toJSON() as Record<string, unknown>
    const teraz = this.k.teraz()
    const vsetky: T[] = []
    const kos: T[] = []
    this.#mapa = new Map()
    const ids = new Set([...(this.popis.vzdy ?? []), ...Object.keys(surove)])
    for (const id of ids) {
      const z = this.#zaznam(id, objekt(surove[id]))
      if (z === undefined) continue
      this.#mapa.set(id, z)
      if (z.zmazane === undefined) vsetky.push(z)
      else if (jeVKosi(z.zmazane, teraz)) kos.push(z)
    }
    this.#vsetky.nastav(vsetky)
    this.#kos.nastav(kos)
    for (const [id, h] of this.#jednotlive) h.nastav(this.#mapa.get(id))
  }

  #zaznam(id: Id, s: Surovy): T | undefined {
    const zmazane = cisloAleboNic(s['zmazane'])
    return {
      ...this.popis.zoSurovych(s, id),
      id,
      vytvorene: cislo(s['vytvorene']),
      upravene: cislo(s['upravene']),
      vytvoril: text(s['vytvoril'], this.k.ja),
      ...(zmazane === undefined ? {} : { zmazane }),
      priestor: this.k.id,
      okruh: 'vsetci',
    } as unknown as T
  }

  jeden(id: Id): Sledovane<T | undefined> {
    let h = this.#jednotlive.get(id)
    if (h === undefined) {
      h = new Hodnota<T | undefined>(this.#mapa.get(id), this.#nacitane, () => this.#zacni())
      this.#jednotlive.set(id, h)
    }
    return h
  }

  async #zmen<R>(ucel: string, f: (koren: LoroMap, doc: LoroDoc) => R): Promise<R> {
    overPisanie(this.k, this.kam.okruh)
    const d = await this.#otvor()
    return this.k.spravca.zmen(d, ucel, (doc) => f(doc.getMap(this.popis.koren), doc))
  }

  async #overZaznam(id: Id): Promise<void> {
    if (this.popis.vzdy?.includes(id)) return
    const d = await this.#otvor()
    if (d.doc.getMap(this.popis.koren).get(id) === undefined) throw new Chyba('nenajdene')
  }

  /** Mapa záznamu pri zápise. Kým zápis čakal, mohlo sa zistiť, že sa vznik záznamu neuložil; prázdny z neho nesmie vzniknúť. */
  #existujuci(koren: LoroMap, id: Id): LoroMap {
    if (koren.get(id) === undefined && this.popis.vzdy?.includes(id) !== true) throw new Chyba('nenajdene')
    return koren.ensureMergeableMap(id)
  }

  #zapisZaznam(koren: LoroMap, id: Id, hodnoty: Surovy): void {
    const m = koren.ensureMergeableMap(id)
    const teraz = this.k.teraz()
    for (const p of this.popis.polia) nastavPole(m, p, hodnoty[p])
    m.set('vytvorene', teraz)
    m.set('upravene', teraz)
    m.set('vytvoril', this.k.ja)
    nastavPole(m, 'zmazane', undefined)
  }

  async pridaj(novy: Novy<T>, kam?: KamUlozit): Promise<T> {
    if (kam?.okruh === 'dospeli') throw new Chyba('neplatne', 'Táto kolekcia je len v okruhu vsetci')
    const hodnoty = novy as unknown as Surovy
    this.popis.over?.(hodnoty)
    overVelkost(novy)
    const id = novy.id ?? noveId(this.k.teraz())
    if (id === '' || id.length > 100) throw new Chyba('neplatne', 'Id')
    await this.#zmen('pridaj', (koren) => this.#zapisZaznam(koren, id, hodnoty))
    return this.#precitaj(id)
  }

  async #precitaj(id: Id): Promise<T> {
    const d = await this.#otvor()
    const m = d.doc.getMap(this.popis.koren).get(id) as LoroMap | undefined
    if (m === undefined) throw new Chyba('nenajdene')
    return this.#zaznam(id, m.toJSON() as Surovy)!
  }

  async uprav(id: Id, zmena: Zmena<T>): Promise<void> {
    this.popis.over?.(zmena)
    overVelkost(zmena)
    await this.#overZaznam(id)
    await this.#zmen('uprav', (koren) => {
      const m = this.#existujuci(koren, id)
      // Zapíšu sa len poslané polia, ktoré kolekcia pozná; ostatné v dátach ostávajú (0001 §7).
      for (const p of this.popis.polia) {
        const h = (zmena as Surovy)[p]
        if (h !== undefined) nastavPole(m, p, h)
      }
      m.set('upravene', this.k.teraz())
    })
  }

  async zmaz(id: Id): Promise<Vratitelne> {
    await this.#overZaznam(id)
    await this.#zmen('zmaz', (koren) => this.#existujuci(koren, id).set('zmazane', this.k.teraz()))
    return vratitelne(this.k, () => this.obnov(id))
  }

  async obnov(id: Id): Promise<void> {
    await this.#overZaznam(id)
    await this.#zmen('obnov', (koren) => nastavPole(this.#existujuci(koren, id), 'zmazane', undefined))
  }

  async presun(id: Id, ciel: CielPresunu): Promise<Id> {
    if (cisloOkruhu(ciel.okruh ?? 'vsetci') !== 0) throw new Chyba('neplatne', 'Táto kolekcia je len v okruhu vsetci')
    const kam = this.vCieli(ciel.priestor)
    if (kam === undefined) throw new Chyba('nenajdene')
    if (kam === this) return id
    overPisanie(kam.k, 0)
    await this.#overZaznam(id)
    await this.kopirujDo(kam, [id])
    await this.zmaz(id)
    return id
  }

  /** Vloží záznamy s pôvodnými Id do tej istej kolekcie iného priestoru; existujúce tam nemení. */
  async kopirujDo(kam: KolekciaLoro<T>, len?: readonly Id[]): Promise<void> {
    const zdroj = (await this.#otvor()).doc.getMap(this.popis.koren)
    await kam.#zmen('presun', (koren) => {
      for (const id of len ?? zdroj.keys()) {
        const m = zdroj.get(id) as LoroMap | undefined
        if (m === undefined) {
          if (koren.get(id) === undefined) kam.#zapisZaznam(koren, id, {})
          continue
        }
        const je = koren.get(id) as LoroMap | undefined
        // Rovnaké Id v cieli: predvolený zošit, alebo záznam už skopírovaný skôr. Cieľ má prednosť.
        if (je !== undefined && je.get('zmazane') === undefined && len === undefined) continue
        if (je !== undefined) kam.#zapisZaznam(koren, id, {})
        const novy = koren.ensureMergeableMap(id)
        kopirujMapu(m, novy)
        // Pri spojení účtov moje staré Id člena prestáva platiť.
        if (m.get('vytvoril') === this.k.ja) novy.set('vytvoril', kam.k.ja)
      }
    })
  }

  /** Je záznam v dokumente, hoci aj v koši? */
  async maVDokumente(id: Id): Promise<boolean> {
    return (await this.#otvor()).doc.getMap(this.popis.koren).get(id) !== undefined
  }

  /** Je v načítanej kolekcii nezmazaný záznam? */
  ma(id: Id): boolean {
    const z = this.#mapa.get(id)
    return z !== undefined && z.zmazane === undefined
  }
}
