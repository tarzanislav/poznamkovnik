// SPDX-License-Identifier: MPL-2.0
//
// Kolekcia záznamov v jednom dokumente: mapa Id → mergeable mapa polí (0001 §3 zásady 2 a 7).

import { type LoroDoc, LoroMap } from 'loro-crdt'
import { Chyba } from '../chyby'
import { cislo, cisloAleboNic, kopirujMapu, nastavMnozinu, nastavPole, objekt, overVelkost, text, vyprazdniMapu, zmenZaznamy } from '../dokumenty/polia'
import type { Dok, Kam } from '../dokumenty/spravca'
import { noveId } from '../pomocky'
import type { Cas, CielPresunu, Id, IdClena, KamUlozit, Kolekcia, Novy, Okruh, Sledovane, Vratitelne, Zaznam, Zmena } from '../rozhranie'
import { Hodnota } from '../sledovane'
import { cisloOkruhu, jeVKosi, type KontextPriestoru, OKRUHY, overPisanie, vratitelne } from './kontext'

type Surovy = Readonly<Record<string, unknown>>

export interface PopisKolekcie<T extends Zaznam> {
  readonly dokument: string
  /** Koreňová mapa v dokumente. */
  readonly koren: string
  /** Vlastné polia záznamu; pri novom založení pod starým Id sa zapíšu všetky. */
  readonly polia: readonly string[]
  /** Polia, ktoré sú množinou (0001 §3 zásada 7.2); rozhranie ich berie aj vracia ako zoznam. */
  readonly mnoziny?: readonly string[]
  /** Polia, ktoré sú mapou záznamov s cudzím Id (zásada 7.4 a 7.5). Zapíšu sa pri založení, potom ich mení len vlastná metóda po kľúčoch. */
  readonly mapy?: readonly string[]
  /** Polia, ktoré sú v dátach jedna nedeliteľná hodnota, hoci ich modul posiela zvlášť; `s` je, čo tam práve je. */
  readonly doDat?: (zmena: Surovy, s: Surovy) => Surovy
  /** Polia, ktoré modul nemení priamo (pridelenie, vybavenia); pri novom založení sa vyprázdnia. */
  readonly lenMetodou?: readonly string[]
  /**
   * Mapa značiek, ktoré záznam držia: kým v nej nejaká je, zmazaný nie je. Kto maže, odstráni tie, o ktorých vie; značku, ktorú
   * súbežne pridal niekto iný, nevidel, a jeho záznam preto nezmizne. Patrí aj medzi `lenMetodou`.
   */
  readonly drzi?: string
  /** Vlastné polia pre rozhranie, s predvolenými hodnotami. */
  readonly zoSurovych: (s: Surovy, id: Id) => Omit<T, keyof Zaznam>
  /** Záznamy, ktoré existujú vždy, aj keď ich v dokumente niet (predvolené zošity). */
  readonly vzdy?: readonly Id[]
  /** `nova`: zakladá sa nový záznam, preto v ňom musí byť všetko povinné. */
  readonly over?: (zmena: Readonly<Record<string, unknown>>, nova: boolean) => void
  /** Čo sa má v zázname zmeniť spolu s úpravou; volá sa pred zápisom jej polí. */
  readonly priUprave?: (m: LoroMap, zmena: Surovy, ja: IdClena, teraz: Cas) => void
}

/** Polia s Id člena. Pri spojení účtov moje staré Id prestáva platiť. */
const CLENSKE = ['vytvoril', 'komu', 'pridelil', 'hotovo_kto'] as const
/**
 * Presunutý záznam v pôvodnom dokumente: „zmazaný“ v roku 1970, takže nie je ani v koši. Obsah v ňom ostáva, aby sa
 * pri súbežných presunoch tam a späť nestratil na oboch miestach.
 */
const PRESUNUTE = { do_ineho_okruhu: 1, do_ineho_priestoru: 2 } as const
const jePresunuty = (zmazane: unknown): boolean => zmazane === PRESUNUTE.do_ineho_okruhu || zmazane === PRESUNUTE.do_ineho_priestoru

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

  /** Presunutý záznam je inde, toho značka nedrží. */
  #zmazane(s: Surovy): unknown {
    const { zmazane } = s
    const drzi = this.popis.drzi !== undefined && !jePresunuty(zmazane) && Object.keys(objekt(s[this.popis.drzi])).length > 0
    return drzi ? undefined : zmazane
  }

  #zaznam(id: Id, s: Surovy): T | undefined {
    const zmazane = cisloAleboNic(this.#zmazane(s))
    return {
      ...this.popis.zoSurovych(s, id),
      id,
      vytvorene: cislo(s['vytvorene']),
      upravene: cislo(s['upravene']),
      vytvoril: text(s['vytvoril'], this.k.ja),
      ...(zmazane === undefined ? {} : { zmazane }),
      priestor: this.k.id,
      okruh: OKRUHY[this.kam.okruh]!,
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

  /** Zmena jedného existujúceho záznamu; `f` dostane jeho mapu a to, čo práve platí. */
  async zmenZaznam<R>(id: Id, ucel: string, f: (m: LoroMap, zaznam: T) => R): Promise<R> {
    await this.#overZaznam(id)
    return this.#zmen(ucel, (koren) => {
      const m = this.#existujuci(koren, id)
      const v = f(m, this.#zaznam(id, m.toJSON() as Surovy)!)
      // Zobrazenie nie je úprava.
      if (ucel !== 'videne') m.set('upravene', this.k.teraz())
      return v
    })
  }

  /** Zapíše jedno pole tak, ako je uložené; `null` a `undefined` ho vyprázdnia. */
  #zapisPole(m: LoroMap, p: string, h: unknown): void {
    if (this.popis.mnoziny?.includes(p) === true) nastavMnozinu(m, p, (h ?? []) as readonly string[])
    else nastavPole(m, p, h)
  }

  #zapisZaznam(koren: LoroMap, id: Id, nove: Surovy): void {
    const m = koren.ensureMergeableMap(id)
    const teraz = this.k.teraz()
    const hodnoty = this.popis.doDat?.(nove, {}) ?? nove
    for (const p of this.popis.polia) this.#zapisPole(m, p, hodnoty[p])
    for (const p of this.popis.mapy ?? []) {
      const stare = Object.fromEntries(Object.keys(objekt((m.toJSON() as Surovy)[p])).map((k) => [k, null]))
      zmenZaznamy(m, p, { ...stare, ...(objekt(hodnoty[p]) as Record<string, string>) }, teraz)
    }
    for (const p of this.popis.lenMetodou ?? []) {
      const h = m.get(p)
      if (h instanceof LoroMap) vyprazdniMapu(h)
      else nastavPole(m, p, undefined)
    }
    m.set('vytvorene', teraz)
    m.set('upravene', teraz)
    m.set('vytvoril', this.k.ja)
    nastavPole(m, 'zmazane', undefined)
  }

  #overOkruh(okruh: Okruh | undefined): void {
    if (cisloOkruhu(okruh ?? 'vsetci') !== this.kam.okruh) throw new Chyba('neplatne', 'Táto kolekcia je len v jednom okruhu')
  }

  /** `navyse` dopíše v tej istej zmene to, čo modul v zázname nevidí. */
  async pridaj(novy: Novy<T>, kam?: KamUlozit, navyse?: (m: LoroMap) => void): Promise<T> {
    this.#overOkruh(kam?.okruh)
    const hodnoty = novy as unknown as Surovy
    this.popis.over?.(hodnoty, true)
    overVelkost(novy)
    const id = novy.id ?? noveId(this.k.teraz())
    if (id === '' || id.length > 100) throw new Chyba('neplatne', 'Id')
    await this.#zmen('pridaj', (koren) => {
      this.#zapisZaznam(koren, id, hodnoty)
      navyse?.(koren.ensureMergeableMap(id))
    })
    return this.#precitaj(id)
  }

  async #precitaj(id: Id): Promise<T> {
    const d = await this.#otvor()
    const m = d.doc.getMap(this.popis.koren).get(id) as LoroMap | undefined
    if (m === undefined) throw new Chyba('nenajdene')
    return this.#zaznam(id, m.toJSON() as Surovy)!
  }

  async uprav(id: Id, zmena: Zmena<T>): Promise<void> {
    this.popis.over?.(zmena, false)
    overVelkost(zmena)
    await this.#overZaznam(id)
    await this.#zmen('uprav', (koren) => {
      const m = this.#existujuci(koren, id)
      this.popis.priUprave?.(m, zmena as Surovy, this.k.ja, this.k.teraz())
      // Zapíšu sa len poslané polia, ktoré kolekcia pozná; ostatné v dátach ostávajú (0001 §7).
      const hodnoty = this.popis.doDat?.(zmena, m.toJSON() as Surovy) ?? (zmena as Surovy)
      for (const p of this.popis.polia) if (hodnoty[p] !== undefined) this.#zapisPole(m, p, hodnoty[p])
      m.set('upravene', this.k.teraz())
    })
  }

  async zmaz(id: Id): Promise<Vratitelne> {
    await this.#overZaznam(id)
    await this.#zmen('zmaz', (koren) => {
      const m = this.#existujuci(koren, id)
      const drzi = this.popis.drzi === undefined ? undefined : m.get(this.popis.drzi)
      if (drzi instanceof LoroMap) vyprazdniMapu(drzi)
      m.set('zmazane', this.k.teraz())
    })
    return vratitelne(this.k, () => this.obnov(id))
  }

  async obnov(id: Id): Promise<void> {
    await this.#overZaznam(id)
    await this.#zmen('obnov', (koren) => nastavPole(this.#existujuci(koren, id), 'zmazane', undefined))
  }

  async presun(id: Id, ciel: CielPresunu): Promise<Id> {
    this.#overOkruh(ciel.okruh)
    const kam = this.vCieli(ciel.priestor)
    if (kam === undefined) throw new Chyba('nenajdene')
    if (kam === this) return id
    overPisanie(kam.k, 0)
    await this.#overZaznam(id)
    await this.kopirujDo(kam, [id])
    await this.zmaz(id)
    return id
  }

  /**
   * Presun, po ktorom záznam v pôvodnom dokumente nevidno, ani v koši: vec pre dospelých tam nesmú vidieť deti.
   * Najprv sa uloží kópia, takže pád uprostred nechá záznam na oboch miestach, nie na žiadnom.
   */
  async presunDo(kam: KolekciaLoro<T>, id: Id, uprav?: (m: LoroMap) => void): Promise<void> {
    await this.#overZaznam(id)
    await this.kopirujDo(kam, [id], uprav)
    const kde = kam.k.id === this.k.id ? PRESUNUTE.do_ineho_okruhu : PRESUNUTE.do_ineho_priestoru
    await this.#zmen('presun', (koren) => this.#existujuci(koren, id).set('zmazane', kde))
  }

  /** To isté pre všetky záznamy naraz, aj z koša. Čo `ostane`, sa len skopíruje. */
  async presunVsetkyDo(kam: KolekciaLoro<T>, uprav?: (m: LoroMap) => void, ostane: (id: Id) => boolean = () => false): Promise<void> {
    await this.kopirujDo(kam, undefined, uprav)
    await this.#zmen('presun', (koren) => {
      for (const id of koren.keys()) {
        const m = koren.get(id)
        if (m instanceof LoroMap && !ostane(id) && !jePresunuty(m.get('zmazane'))) m.set('zmazane', PRESUNUTE.do_ineho_priestoru)
      }
    })
  }

  /** Vloží záznamy s pôvodnými Id do tej istej kolekcie iného priestoru; existujúce tam nemení. */
  async kopirujDo(kam: KolekciaLoro<T>, len?: readonly Id[], uprav?: (m: LoroMap) => void): Promise<void> {
    const zdroj = (await this.#otvor()).doc.getMap(this.popis.koren)
    await kam.#zmen('presun', (koren) => {
      for (const id of len ?? zdroj.keys()) {
        const m = zdroj.get(id) as LoroMap | undefined
        if (m === undefined) {
          if (koren.get(id) === undefined) kam.#zapisZaznam(koren, id, {})
          continue
        }
        // Pokazený záznam (upravená aplikácia) nesmie zastaviť kopírovanie ostatných.
        if (!(m instanceof LoroMap) || jePresunuty(m.get('zmazane'))) continue
        const je = koren.get(id) as LoroMap | undefined
        // Rovnaké Id v cieli: predvolený zošit, alebo záznam už skopírovaný skôr. Cieľ má prednosť.
        if (je !== undefined && kam.#zmazane(je.toJSON() as Surovy) === undefined && len === undefined) continue
        if (je !== undefined) kam.#zapisZaznam(koren, id, {})
        const novy = koren.ensureMergeableMap(id)
        kopirujMapu(m, novy)
        for (const p of CLENSKE) if (m.get(p) === this.k.ja) novy.set(p, kam.k.ja)
        uprav?.(novy)
      }
    })
  }

  /** Je záznam v dokumente, hoci aj v koši? */
  async maVDokumente(id: Id): Promise<boolean> {
    return (await this.#otvor()).doc.getMap(this.popis.koren).get(id) !== undefined
  }

  /** `presunuty` je v inom okruhu toho istého priestoru. `undefined`: v dokumente nie je, alebo odišiel do iného priestoru. */
  async stavZaznamu(id: Id): Promise<'zivy' | 'zmazany' | 'presunuty' | undefined> {
    const m = (await this.#otvor()).doc.getMap(this.popis.koren).get(id)
    if (!(m instanceof LoroMap)) return undefined
    const zmazane = this.#zmazane(m.toJSON() as Surovy)
    if (zmazane === undefined) return 'zivy'
    return jePresunuty(zmazane) ? (zmazane === PRESUNUTE.do_ineho_okruhu ? 'presunuty' : undefined) : 'zmazany'
  }

  /** Záznamy presunuté do iného okruhu, z načítanej kolekcie. */
  presunute(): readonly T[] {
    return [...this.#mapa.values()].filter((z) => z.zmazane === PRESUNUTE.do_ineho_okruhu)
  }

  /** Je v načítanej kolekcii nezmazaný záznam? */
  ma(id: Id): boolean {
    const z = this.#mapa.get(id)
    return z !== undefined && z.zmazane === undefined
  }
}
