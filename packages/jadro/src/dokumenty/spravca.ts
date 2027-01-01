// SPDX-License-Identifier: MPL-2.0
//
// Otvorené dokumenty Loro a ich trvalé uloženie (0002 §4.4).
//
// Čo tu musí platiť vždy:
//  1. `Promise` zápisu sa splní až po trvalom uložení zmeny AJ značky `spinavy` v jednej transakcii.
//  2. Riadok zo `zmeny` sa zmaže len vtedy, keď ho snapshot v tej istej transakcii naozaj obsahuje.
//  3. PeerID volí Loro pri každom otvorení náhodne; jadro ho neukladá ani nenastavuje.
//  4. Riadky `dokumenty` sú celé v pamäti a pamäť je pri zápise vždy predlohou.

import { LoroDoc, type PeerID } from 'loro-crdt'
import type { IdHex } from '@poznamkovnik/protokol'
import { Chyba } from '../chyby'
import { NAJDLHSI_TEXT } from '../sifrovanie/obalky'
import { nastavZnacky } from '../telo'
import type { Databaza, RiadokDokumentu, Transakcia } from '../ulozisko/databaza'
import { Rad } from '../zamok'
import { jeCelyDokument, jeDokumentUloh, prideleneHlavicky, projekcia, VERZIA_PROJEKCIE, zmazaneOd } from './projekcie'
import { doBajtov, pokryva, type RozsahZmeny, rozsahZmeny, spojRozsah, type Verzia, verziaDokumentu, zBajtov } from './verzie'

/** Verzia schémy, ktorú píše táto verzia jadra, a najvyšší `citatel_min`, ktorý vie upravovať (0001 §7). */
export const SCHEMA = 1
const CITATEL = 1
/** Jeden zápis cez rozhranie; väčší skončí `plne` a dokument sa nezmení (0002 §3). */
export const NAJVACSI_ZAPIS = NAJDLHSI_TEXT - 4096
const SNIMKA_PO = 100
const SNIMKA_PRI_ZATVORENI = 10
const NAJVIAC_VOLNYCH = 40

export interface Kam {
  readonly priestor: IdHex
  readonly dok: IdHex
  readonly okruh: 0 | 1
  readonly druh: string
}

interface CakajuciZapis {
  readonly dok: Dok
  readonly bajty: Uint8Array
  /** Účel zápisu; pri zmene z editora `EDITOR`. */
  readonly ucel: string
  readonly splnene: () => void
  readonly zlyhalo: (e: unknown) => void
}

export class Dok {
  doc: LoroDoc
  drzane = 0
  /** Koľko editorov dokument drží; kým aspoň jeden, objekt `doc` sa nesmie vymeniť. */
  editorov = 0
  /** Kedy používateľ naposledy písal; 0 = nepíše. Podľa toho sa odkladajú cudzie zmeny. */
  pise = 0
  /** Riadky v `zmeny` od posledného snapshotu. */
  riadkov = 0
  poslednePouzitie = 0
  readonly rad = new Rad()
  /** Počas zápisu cez `zmen` sa zmeny najprv zachytia, aby sa dal priveľký zápis odmietnuť. */
  zachytene: Uint8Array[] | undefined
  /** Zmeny editora, ktoré sa nepodarilo uložiť (plné úložisko); skúsia sa s ďalšou zmenou. */
  neulozene: Uint8Array[] = []
  /** Neuložili sa preto, že v zariadení došlo miesto. */
  plne = false
  /** Verzia, ktorú má dokument mať, keď uložené zmeny stoja na niečom, čo v zariadení chýba. */
  chyba: Verzia | undefined
  /** V úložisku z dokumentu neostalo nič, hoci jeho riadok hovorí, že tu bol. */
  strateny = false
  /** Koľko miestnych zmien čaká na zápis alebo sa práve zapisuje. */
  zapisujeSa = 0
  /** Posledná miestna zmena, ktorá sa ešte ukladá. */
  poslednyZapis: Promise<void> | undefined
  /** Práve bežiace zhustenie; druhé popri ňom by len čakalo na to isté. */
  zhustuje: Promise<void> | undefined
  /** V pamäti je zmena, ktorá sa neuložila; pred ďalším použitím sa dokument načíta znova. */
  pokazeny = false
  zrusOdber: () => void = () => {}

  constructor(
    readonly kam: Kam,
    readonly riadok: RiadokDokumentu,
    doc: LoroDoc,
  ) {
    this.doc = doc
  }

  /** Prijímač otvára aj dokumenty, ktorých druh sa dozvie až z obsahu, preto platí riadok, nie `kam`. */
  get druh(): string {
    return this.riadok.druh || this.kam.druh
  }
  get editor(): boolean {
    return this.editorov > 0
  }
  /**
   * Základ sa neuložil (plné úložisko pri príjme), zmena na ňom postavená áno. Obsah sa preto nedá zobraziť ani
   * meniť, kým ho server nepošle znova; dokument by vyzeral prázdny. To isté platí, keď sa obsah z úložiska stratil.
   */
  get neuplny(): boolean {
    if (this.chyba === undefined && !this.strateny) return false
    const mam = this.verzia()
    if (this.chyba !== undefined && pokryva(mam, this.chyba)) this.chyba = undefined
    if (mam.size > 0) this.strateny = false
    return this.chyba !== undefined || this.strateny
  }
  /** Z obsahu v zariadení neostalo vôbec nič, ani zmena, ktorá by čakala na chýbajúci základ. */
  get bezObsahu(): boolean {
    return this.neuplny && this.strateny && this.riadkov === 0
  }
  /** Obsah už nikde nie je; píše sa do prázdneho. Čo by z pôvodného ešte niekto poslal, sa s novým spojí. */
  zacniZnova(): void {
    this.strateny = false
    this.chyba = undefined
    delete this.riadok.odoslane
  }
  get lenNaCitanie(): boolean {
    const min = this.doc.getMap('meta').get('citatel_min')
    return typeof min === 'number' && min > CITATEL
  }
  verzia(): Verzia {
    return verziaDokumentu(this.doc)
  }
}

export interface OdberatelZmien {
  /** Zmenil sa obsah otvoreného dokumentu (miestne alebo importom). Volá sa skôr než uloženie. */
  zmena(dok: Dok): void
  /** Zmenil sa riadok dokumentu (projekcia, zmazanie). */
  riadok(riadok: RiadokDokumentu): void
  /** Sú tu zmeny, ktoré treba odoslať; `ucely` hovoria, čo sa v nich dialo. */
  spinavy(riadok: RiadokDokumentu, ucely: ReadonlySet<string>): void
  /** Rozpísaný text sa nepodarilo uložiť; ostáva v pamäti a skúsi sa znova. */
  neulozene(riadok: RiadokDokumentu): void
  /** Obsah dokumentu, ktorý tu už bol, v úložisku nie je; server ho má poslať znova. */
  chybaObsah(riadok: RiadokDokumentu): void
  /** Obsah nemá ani server a dokument sa nedá zmazať, lebo musí byť vždy (predvolený zoznam); smie sa začať prázdny. */
  smieZacatZnova(riadok: RiadokDokumentu): boolean
}

/** Účel zmeny, ktorú do dokumentu zapísal editor. */
export const EDITOR = 'editor'

const kluc = (priestor: IdHex, dok: IdHex): string => `${priestor}|${dok}`

export class SpravcaDokumentov {
  readonly riadky = new Map<IdHex, Map<IdHex, RiadokDokumentu>>()
  readonly #otvorene = new Map<string, Promise<Dok>>()
  readonly #hotove = new Map<string, Dok>()
  /** Dokumenty, ktoré sa práve mažú aj s riadkom. */
  readonly #zabuda = new Map<string, Promise<unknown>>()
  #cakajuce: CakajuciZapis[] = []
  #zapisuje: Promise<void> | undefined
  #hodiny = 0

  constructor(
    readonly db: Databaza,
    readonly odberatel: OdberatelZmien,
    readonly teraz: () => number,
  ) {}

  async nacitajRiadky(): Promise<void> {
    for (const r of await this.db.citaj(['dokumenty'], (t) => t.vsetky('dokumenty'))) this.#zaradRiadok(r)
  }

  #zaradRiadok(r: RiadokDokumentu): void {
    let m = this.riadky.get(r.priestor)
    if (m === undefined) this.riadky.set(r.priestor, (m = new Map()))
    m.set(r.dok, r)
  }

  riadok(priestor: IdHex, dok: IdHex): RiadokDokumentu | undefined {
    return this.riadky.get(priestor)?.get(dok)
  }

  /** Riadok pre dokument, ktorý ešte nepoznám. Uloží sa s prvým zápisom. */
  zalozRiadok(kam: Kam): RiadokDokumentu {
    const je = this.riadok(kam.priestor, kam.dok)
    if (je !== undefined) return je
    const r: RiadokDokumentu = { priestor: kam.priestor, dok: kam.dok, okruh: kam.okruh, druh: kam.druh, spinavy: false }
    this.#zaradRiadok(r)
    return r
  }

  otvoreny(priestor: IdHex, dok: IdHex): Dok | undefined {
    return this.#hotove.get(kluc(priestor, dok))
  }

  // ───────── Otvorenie a zatvorenie ─────────

  /** Otvorí dokument a podrží ho v pamäti; ku každému volaniu patrí `pusti`. */
  async otvor(kam: Kam): Promise<Dok> {
    const k = kluc(kam.priestor, kam.dok)
    // Otvoril by sa so starým riadkom, ktorý o chvíľu zanikne: čo by sa doň zapísalo, by sa už nikdy neposlalo.
    for (let z = this.#zabuda.get(k); z !== undefined; z = this.#zabuda.get(k)) await z
    let s = this.#otvorene.get(k)
    if (s === undefined) {
      s = this.#nacitaj(kam).then((d) => {
        this.#hotove.set(k, d)
        return d
      })
      this.#otvorene.set(k, s)
      s.catch(() => this.#otvorene.delete(k))
    }
    // Podržanie platí už počas čakania, aby dokument medzitým nikto nezatvoril.
    const d = await s
    if (this.#otvorene.get(k) !== s) return this.otvor(kam)
    if (d.riadok.druh === '') d.riadok.druh = kam.druh
    d.drzane++
    d.poslednePouzitie = ++this.#hodiny
    // Objekt `doc` sa ide vymeniť za uložený stav; čo by doň niekto zapísal teraz, nikde by neostalo.
    try {
      while (d.pokazeny) await d.rad.spusti(() => (d.pokazeny ? this.#nacitajZnova(d) : undefined))
    } catch (e) {
      this.pusti(d)
      throw e
    }
    return d
  }

  pusti(d: Dok): void {
    d.drzane--
    if (d.drzane === 0 && this.#hotove.size > NAJVIAC_VOLNYCH) void this.#upratVolne().catch(() => {})
  }

  async pouzi<T>(kam: Kam, f: (d: Dok) => T | Promise<T>): Promise<T> {
    let d = await this.otvor(kam)
    // Kým sa čakalo, zápis pred nami mohol zlyhať: v dokumente je potom zmena, ktorá neplatí. Čítať ju ani
    // poslať na server nesmie nikto.
    while (d.pokazeny) {
      this.pusti(d)
      d = await this.otvor(kam)
    }
    try {
      return await f(d)
    } finally {
      this.pusti(d)
    }
  }

  async #nacitaj(kam: Kam): Promise<Dok> {
    const riadok = this.zalozRiadok(kam)
    const { doc, riadkov, chyba } = await this.db.citaj(['snimky', 'zmeny'], (t) => nacitajObsah(t, kam))
    const d = new Dok({ ...kam, okruh: riadok.okruh, druh: riadok.druh || kam.druh }, riadok, doc)
    d.riadkov = riadkov
    d.chyba = chyba
    this.#hladajStratu(d)
    this.#pripoj(d)
    return d
  }

  /** Riadok a obsah sa ukladajú spolu. Keď riadok niečo opisuje a obsah je prázdny, stratil sa; prázdny dokument by ho prekryl. */
  #hladajStratu(d: Dok): void {
    const { riadok: r } = d
    if (r.zmazaneTrvalo || d.verzia().size > 0) return
    const odoslane = zBajtov(r.odoslane)
    const opisany = typeof (r.hlavicka as { vytvorene?: unknown } | undefined)?.vytvorene === 'number'
    if (!opisany && odoslane.size === 0) return
    // Ostatné dokumenty (pripomienky, zošity…) sú spoločné pre veľa vecí. Písať sa do nich dá ďalej, server zmeny spojí.
    if (jeCelyDokument(d.druh)) {
      d.strateny = true
      if (odoslane.size > 0) d.chyba = odoslane
    }
    // Čo je v miestnom koši, to už server celé poslal a text medzi tým nebol.
    if (r.vKosiOd === undefined) this.odberatel.chybaObsah(r)
  }

  #pripoj(d: Dok): void {
    d.zrusOdber()
    d.zrusOdber = d.doc.subscribeLocalUpdates((bajty) => {
      // Kópia: pamäť WASM sa pri raste presúva.
      const b = Uint8Array.from(bajty)
      if (d.zachytene !== undefined) d.zachytene.push(b)
      else void this.#zarad(d, b, EDITOR).catch(() => {})
    })
  }

  #upratuje = false
  /** Pýta si ho každé uvoľnenie dokumentu, beží však vždy len jedno: inak by pomalé úložisko zahltili stovky rovnakých zápisov. */
  async #upratVolne(): Promise<void> {
    if (this.#upratuje) return
    this.#upratuje = true
    try {
      await this.#zatvorVolne()
    } finally {
      this.#upratuje = false
    }
  }

  async #zatvorVolne(): Promise<void> {
    const volne = [...this.#hotove.values()].filter((d) => d.drzane === 0 && d.neulozene.length === 0).sort((a, b) => a.poslednePouzitie - b.poslednePouzitie)
    for (const d of volne.slice(0, Math.max(0, volne.length - NAJVIAC_VOLNYCH / 2))) await this.#zatvorDok(d)
  }

  async #zatvorDok(d: Dok): Promise<void> {
    await this.vyprazdni()
    if (d.riadkov >= SNIMKA_PRI_ZATVORENI && d.drzane === 0) await this.zhusti(d)
    // Text, ktorý sa editoru nepodarilo uložiť, je už len v pamäti.
    if (d.drzane > 0 || d.neulozene.length > 0) return
    const k = kluc(d.kam.priestor, d.kam.dok)
    if (this.#hotove.get(k) !== d) return
    this.#hotove.delete(k)
    this.#otvorene.delete(k)
    d.zrusOdber()
    d.doc.free()
  }

  /** Dopíše všetko a zatvorí dokumenty. Zatvorí ich vždy; skončí chybou, ak sa niečo nepodarilo uložiť. */
  async zatvorVsetko(): Promise<void> {
    try {
      await this.ulozVsetko()
    } finally {
      for (const d of [...this.#hotove.values()]) {
        if (d.riadkov >= SNIMKA_PRI_ZATVORENI) await this.zhusti(d).catch(() => {})
        d.zrusOdber()
      }
      this.#hotove.clear()
      this.#otvorene.clear()
    }
  }

  // ───────── Zápis ─────────

  /**
   * Zmena dokumentu. `f` smie len zapisovať do Loro (vstup má byť overený vopred). V rozhraní ju
   * vidieť hneď; `Promise` sa splní až po trvalom uložení. Keď sa niečo nepodarí, dokument sa
   * vráti do uloženého stavu.
   */
  async zmen<T>(d: Dok, ucel: string, f: (doc: LoroDoc) => T): Promise<T> {
    let ulozene: Promise<unknown> = Promise.resolve()
    const vysledok = await d.rad.spusti(async (): Promise<T> => {
      if (d.pokazeny) await this.#nacitajZnova(d)
      if (d.riadok.zmazaneTrvalo) throw new Chyba('nenajdene')
      if (d.lenNaCitanie) throw new Chyba('len_na_citanie')
      if (d.neuplny) {
        if (!d.bezObsahu || !this.odberatel.smieZacatZnova(d.riadok)) throw new Chyba('offline', 'časť dokumentu v zariadení chýba, treba ju stiahnuť znova')
        d.zacniZnova()
      }
      // Rozpracovaná transakcia editora patrí jemu, nie tomuto zápisu.
      d.doc.commit()
      const zachytene: Uint8Array[] = (d.zachytene = [])
      let v: T
      let chyba: { readonly e: unknown } | undefined
      try {
        if (d.doc.getMap('meta').get('druh') === undefined) zapisMeta(d.doc, d.druh)
        v = f(d.doc)
      } catch (e) {
        chyba = { e }
      }
      d.doc.commit({ origin: `jadro:${ucel}` })
      d.zachytene = undefined
      if (chyba === undefined && zachytene.reduce((s, b) => s + b.length, 0) > NAJVACSI_ZAPIS && !d.editor) {
        chyba = { e: new Chyba('plne', 'zmena je väčšia než 4 MB') }
      }
      if (chyba !== undefined && !d.editor) {
        if (zachytene.length > 0) {
          this.#pokaz(d)
          await this.vyprazdni().catch(() => {})
          await this.#nacitajZnova(d)
        }
        throw chyba.e
      }
      // Keď netreba nič zmeniť, lebo to isté práve ukladá zápis pred týmto, platí to až s ním; keď zlyhá, nie je uložené ani toto.
      // Pri otvorenej poznámke zmena, ktorá sa uložiť nedala, čaká v pamäti; `ulozZvysok` ju skúsi znova.
      ulozene = zachytene.length === 0 ? (d.poslednyZapis ?? (d.neulozene.length > 0 ? this.ulozZvysok(d) : Promise.resolve())) : Promise.all(zachytene.map((b) => this.#zarad(d, b, ucel)))
      // Chybu uloženia oznamuje `await` nižšie; tu len nesmie ostať neodchytená.
      ulozene.catch(() => {})
      if (chyba !== undefined) throw chyba.e
      return v!
    })
    // Na uloženie sa čaká mimo radu dokumentu, aby sa rýchle zápisy po sebe uložili naraz.
    await ulozene
    return vysledok
  }

  /** Zaradí miestnu zmenu na uloženie. */
  #zarad(d: Dok, bajty: Uint8Array, ucelZmeny: string): Promise<void> {
    const vloz = (b: Uint8Array, ucel: string): Promise<void> =>
      new Promise((splnene, zlyhalo) => {
        d.zapisujeSa++
        this.#cakajuce.push({ dok: d, bajty: b, ucel, splnene, zlyhalo })
      })
    for (const b of d.neulozene.splice(0)) vloz(b, EDITOR).catch(() => {})
    const v = vloz(bajty, ucelZmeny)
    // Rozpísaný text sa po zlyhaní nezahodí a skúša sa znova, preto naň nikto iný nečaká.
    if (ucelZmeny !== EDITOR) {
      d.poslednyZapis = v
      const hotovo = (): void => void (d.poslednyZapis === v && (d.poslednyZapis = undefined))
      v.then(hotovo, hotovo)
    }
    d.riadok.spinavy = true
    this.odberatel.zmena(d)
    this.#zapisuje ??= Promise.resolve().then(() => this.#zapisujDavky())
    return v
  }

  /**
   * Splní sa, len ak je v úložisku naozaj všetko, čo editor do dokumentu napísal. Zápis, ktorý práve
   * beží, môže ešte zlyhať a vrátiť zmeny do `neulozene`; preto sa najprv čaká a až potom pozerá.
   */
  async ulozZvysok(d: Dok): Promise<void> {
    for (;;) {
      if (this.#zapisuje !== undefined) {
        await this.#zapisuje
        continue
      }
      const b = d.neulozene.pop()
      if (b === undefined) return
      if (d.riadok.zmazaneTrvalo) throw new Chyba('nenajdene')
      // Ostatné neuložené zmeny pridá `#zarad` do tej istej transakcie.
      await this.#zarad(d, b, EDITOR)
    }
  }

  /** Ako `vyprazdni`, ale skončí chybou, keď niektorá rozpísaná poznámka v úložisku nie je. */
  async ulozVsetko(): Promise<void> {
    await this.vyprazdni()
    let chyba: { readonly e: unknown } | undefined
    for (const d of [...this.#hotove.values()]) {
      if (d.neulozene.length > 0) await this.ulozZvysok(d).catch((e: unknown) => (chyba ??= { e }))
    }
    if (chyba !== undefined) throw chyba.e
  }

  async #zapisujDavky(): Promise<void> {
    while (this.#cakajuce.length > 0) {
      const davka = this.#cakajuce
      this.#cakajuce = []
      const doky = new Set(davka.map((x) => x.dok))
      try {
        for (const d of doky) this.prepocitaj(d, true)
        await this.db.zapis(['zmeny', 'dokumenty'], (t) => {
          for (const x of davka) t.pridajZmenu({ priestor: x.dok.kam.priestor, dok: x.dok.kam.dok, data: x.bajty })
          for (const d of doky) t.uloz('dokumenty', d.riadok)
        })
      } catch (e) {
        this.#zlyhanyZapis(davka, doky, e)
        continue
      }
      for (const x of davka) {
        x.dok.zapisujeSa--
        x.dok.riadkov++
        x.splnene()
      }
      for (const d of doky) {
        this.odberatel.spinavy(d.riadok, new Set(davka.filter((x) => x.dok === d).map((x) => x.ucel)))
        if (d.riadkov >= SNIMKA_PO) void this.zhusti(d).catch(() => {})
      }
    }
    this.#zapisuje = undefined
  }

  #zlyhanyZapis(davka: readonly CakajuciZapis[], doky: ReadonlySet<Dok>, e: unknown): void {
    // Čo na zlyhanú zmenu medzitým nadviazalo, nemá na čom stáť, preto zlyhá tiež.
    const vsetky = [...davka, ...this.#cakajuce.filter((x) => doky.has(x.dok))]
    this.#cakajuce = this.#cakajuce.filter((x) => !doky.has(x.dok))
    for (const d of doky) {
      const zmeny = vsetky.filter((x) => x.dok === d)
      if (d.editor || zmeny.some((x) => x.ucel === EDITOR)) {
        // Rozpísanú poznámku nezahodíme ani po zatvorení editora: ostane v pamäti a uloženie sa skúsi znova.
        d.neulozene.push(...zmeny.map((x) => x.bajty))
        d.plne = e instanceof Chyba && e.kod === 'plne'
        this.odberatel.neulozene(d.riadok)
      } else {
        this.pokaz(d)
      }
    }
    for (const x of vsetky) {
      x.dok.zapisujeSa--
      x.zlyhalo(e)
    }
  }

  /** Pamäť dokumentu nesedí s úložiskom; načíta sa znova pred najbližším použitím. */
  pokaz(d: Dok): void {
    this.#pokaz(d)
    void d.rad.spusti(() => (d.pokazeny ? this.#nacitajZnova(d) : undefined)).catch(() => {})
  }

  #pokaz(d: Dok): void {
    d.pokazeny = true
    d.zrusOdber()
    d.zrusOdber = () => {}
  }

  async #nacitajZnova(d: Dok): Promise<void> {
    // Zápis, ktorý ešte čaká, by v úložisku pribudol až po načítaní a v pamäti by chýbal.
    await this.vyprazdni()
    const { obsah, riadok } = await this.db.citaj(['snimky', 'zmeny', 'dokumenty'], async (t) => {
      const [o, r] = await Promise.all([nacitajObsah(t, d.kam), t.daj('dokumenty', [d.kam.priestor, d.kam.dok])])
      return { obsah: o, riadok: r }
    })
    if (d.neulozene.length > 0) obsah.doc.importBatch(d.neulozene)
    d.doc = obsah.doc
    d.riadkov = obsah.riadkov
    d.chyba = obsah.chyba
    d.pokazeny = false
    // Riadok ostáva ten istý objekt; ukazujú naň zoznamy aj synchronizácia.
    const novy = riadok ?? { priestor: d.kam.priestor, dok: d.kam.dok, okruh: d.kam.okruh, druh: d.druh, spinavy: false }
    for (const k of Object.keys(d.riadok)) if (!(k in novy)) delete (d.riadok as unknown as Record<string, unknown>)[k]
    Object.assign(d.riadok, novy)
    d.strateny = false
    this.#hladajStratu(d)
    this.#pripoj(d)
    // Riadok mohol popri zlyhanom zápise uložiť niekto iný (príjem, potvrdenie) aj s hlavičkou zmeny, ktorá sa neuložila;
    // zoznam by potom ukazoval, čo v dokumente nie je. Platí obsah.
    if (d.verzia().size > 0 && !d.neuplny) {
      const ulozena = JSON.stringify(d.riadok.hlavicka)
      this.prepocitaj(d, false)
      if (JSON.stringify(d.riadok.hlavicka) !== ulozena) void this.db.zapis(['dokumenty'], (t) => t.uloz('dokumenty', d.riadok)).catch(() => {})
    }
    this.odberatel.zmena(d)
    this.odberatel.riadok(d.riadok)
  }

  /** Koľko dokumentov okruhu má text, ktorý je zatiaľ len v pamäti, lebo v zariadení došlo miesto. */
  neulozenych(priestor: IdHex, okruh: 0 | 1): number {
    let n = 0
    for (const d of this.#hotove.values()) if (d.plne && d.neulozene.length > 0 && d.kam.priestor === priestor && d.kam.okruh === okruh) n++
    return n
  }

  /**
   * Splní sa, keď žiadny zápis nebeží ani nečaká. Nehovorí, či sa podaril: o neúspechu vie ten, kto zápis
   * zadal, a zmeny editora ostanú v `neulozene`.
   */
  async vyprazdni(): Promise<void> {
    while (this.#zapisuje !== undefined) await this.#zapisuje
  }

  /**
   * Postaví znova projekciu dokumentu. Pri miestnej zmene si zapamätá, že treba poslať náhrobok
   * alebo jeho zrušenie; pri prijatej zmene to rozhodne až synchronizácia po dočítaní radu.
   */
  prepocitaj(d: Dok, miestna: boolean): void {
    const r = d.riadok
    if (r.zmazaneTrvalo) return
    const druh = d.doc.getMap('meta').get('druh')
    // Prázdny druh zapísala len pokazená aplikácia; čo o dokumente vieme, platí ďalej.
    if (typeof druh === 'string' && druh !== '') r.druh = druh
    const h = projekcia(r.druh, d.doc)
    if (h === undefined) delete r.hlavicka
    else r.hlavicka = r.vKosiOd === undefined ? h : { ...h, zmazane: r.vKosiOd }
    if (jeDokumentUloh(r.druh)) r.pridelene = prideleneHlavicky(d.doc.getMap(r.druh).toJSON() as Record<string, unknown>)
    r.verziaProjekcie = VERZIA_PROJEKCIE
    const zmazane = zmazaneOd(h)
    if (zmazane === undefined) delete r.videneZmazanie
    else if (r.videneZmazanie?.zmazane !== zmazane) r.videneZmazanie = { zmazane, od: this.teraz() }
    if (miestna && nahrobokNesedi(r)) r.overNahrobok = true
    this.odberatel.riadok(r)
  }

  // ───────── Prijaté zmeny ─────────

  /**
   * Použije zmeny v dokumente v pamäti; uloženie je na volajúcom (v jednej transakcii s kurzorom).
   * `zoServera`: zmeny prišli z radu, takže ich netreba posielať späť.
   */
  importuj(d: Dok, zmeny: readonly Uint8Array[], zoServera: boolean): VysledokImportu {
    const rozsahy = zmeny.map((b): RozsahZmeny | undefined => {
      try {
        return rozsahZmeny(b)
      } catch {
        return undefined
      }
    })
    const zdrave = zmeny.filter((_, i) => rozsahy[i] !== undefined)
    const zle = new Set<number>()
    zmeny.forEach((_, i) => rozsahy[i] === undefined && zle.add(i))
    try {
      if (zdrave.length > 0) d.doc.importBatch(zdrave)
    } catch {
      // Niektorú zmenu Loro odmietlo; po jednej sa zistí ktorú. Opakovaný import nič nepokazí.
      zmeny.forEach((b, i) => {
        if (zle.has(i)) return
        try {
          d.doc.import(b)
        } catch {
          zle.add(i)
        }
      })
    }
    const mam = d.verzia()
    const stavy = zmeny.map((_, i): StavImportu => (zle.has(i) ? 'poskodena' : pokryva(mam, rozsahy[i]!.po) ? 'prijata' : 'zavislost'))
    if (zoServera) {
      let odoslane = zBajtov(d.riadok.odoslane)
      stavy.forEach((s, i) => {
        if (s === 'prijata') odoslane = spojRozsah(odoslane, rozsahy[i]!)
      })
      d.riadok.odoslane = doBajtov(odoslane)
      d.riadok.spinavy = !pokryva(odoslane, mam)
    }
    if (stavy.includes('prijata')) {
      this.prepocitaj(d, false)
      this.odberatel.zmena(d)
    }
    return { stavy, mam }
  }

  /**
   * Zmena z druhej kópie dokumentu v tomto istom zariadení. Pre dokument v pamäti je cudzia, preto ju `subscribeLocalUpdates`
   * neohlási; uložiť a odoslať sa musí rovnako ako zmena editora.
   */
  async prijmiMiestnu(d: Dok, bajty: Uint8Array): Promise<void> {
    if (d.riadok.zmazaneTrvalo) throw new Chyba('nenajdene')
    if (d.lenNaCitanie) throw new Chyba('len_na_citanie')
    d.doc.commit()
    if (this.importuj(d, [bajty], false).stavy[0] !== 'prijata') throw new Chyba('neplatne')
    await this.#zarad(d, Uint8Array.from(bajty), EDITOR)
  }

  /** Volá sa po trvalom uložení prijatých zmien. */
  pribudloRiadkov(d: Dok, kolko: number): void {
    d.riadkov += kolko
    if (d.riadkov >= SNIMKA_PO) void this.zhusti(d).catch(() => {})
  }

  /**
   * Server potvrdil zmeny v rozsahu `r`. Riadok uloží volajúci. Vráti `false`, keď nie je isté, že ich
   * úložisko má: odišli z pamäte a ich zápis zlyhal alebo ešte beží. Zariadenie si ich potom prečíta z radu.
   */
  potvrdene(d: Dok, r: RozsahZmeny): boolean {
    const odoslane = spojRozsah(zBajtov(d.riadok.odoslane), r)
    const mam = d.verzia()
    d.riadok.odoslane = doBajtov(odoslane)
    d.riadok.spinavy = !pokryva(odoslane, mam)
    return d.zapisujeSa === 0 && d.neulozene.length === 0 && pokryva(mam, r.po)
  }

  // ───────── Snapshot a zmazanie ─────────

  /**
   * Miestny snapshot. V jednej transakcii sa zmažú len riadky, ktoré exportovaný dokument naozaj
   * obsahuje; zmena, ktorá pribudla medzitým alebo čaká na inú, ostáva.
   */
  zhusti(d: Dok): Promise<void> {
    return (d.zhustuje ??= this.#zhusti(d).finally(() => (d.zhustuje = undefined)))
  }

  async #zhusti(d: Dok): Promise<void> {
    if (d.pokazeny || d.riadok.zmazaneTrvalo) return
    await this.vyprazdni()
    if (d.pokazeny || d.riadok.zmazaneTrvalo) return
    const data = d.doc.export({ mode: 'snapshot' })
    const obsahuje = d.verzia()
    const ostalo = await this.db.zapis(['snimky', 'zmeny'], async (t) => {
      const riadky = await t.zmenyDokumentu(d.kam.priestor, d.kam.dok)
      const zbytocne = riadky.filter((x) => pokryva(obsahuje, rozsahZmeny(x.data).po))
      for (const x of zbytocne) t.zmaz('zmeny', x.n)
      t.uloz('snimky', { priestor: d.kam.priestor, dok: d.kam.dok, data })
      return riadky.length - zbytocne.length
    })
    d.riadkov = ostalo
  }

  /** Zahodí obsah dokumentu z pamäte; úložisko upraví volajúci. */
  zabudni(priestor: IdHex, dok: IdHex): void {
    const k = kluc(priestor, dok)
    const d = this.#hotove.get(k)
    this.#hotove.delete(k)
    this.#otvorene.delete(k)
    if (d === undefined) return
    this.#cakajuce = this.#cakajuce.filter((x) => {
      if (x.dok === d) {
        d.zapisujeSa--
        x.zlyhalo(new Chyba('nenajdene'))
      }
      return x.dok !== d
    })
    d.zrusOdber()
    d.zrusOdber = () => {}
  }

  /** Zahodí dokument aj s riadkom, akoby tu nikdy nebol: čo z neho ešte niekto pošle, založí ho znova. */
  async zabudniUplne(r: RiadokDokumentu): Promise<void> {
    const k = kluc(r.priestor, r.dok)
    this.zabudni(r.priestor, r.dok)
    const zmazane = this.db.zapis(['snimky', 'zmeny', 'odlozene', 'prilohy', 'dokumenty', 'miestne'], async (t) => {
      await t.zmazObsah(r.priestor, r.dok)
      t.zmaz('dokumenty', [r.priestor, r.dok])
    })
    const hotovo = zmazane.then(
      () => void this.riadky.get(r.priestor)?.delete(r.dok),
      () => {},
    )
    this.#zabuda.set(k, hotovo)
    await hotovo
    this.#zabuda.delete(k)
    await zmazane
    this.odberatel.riadok(r)
  }

  uloz(t: Transakcia, r: RiadokDokumentu): void {
    t.uloz('dokumenty', r)
  }
}

export type StavImportu = 'prijata' | 'zavislost' | 'poskodena'
export interface VysledokImportu {
  /** Stav každej zmeny v poradí vstupu. */
  readonly stavy: readonly StavImportu[]
  readonly mam: Verzia
}

/** Je dokument podľa obsahu zmazaný a posledný náhrobok hovorí opak (alebo naopak)? (0001 §8, P3) */
export function nahrobokNesedi(r: RiadokDokumentu): boolean {
  if (!jeCelyDokument(r.druh) || r.hlavicka === undefined || r.zmazaneTrvalo) return false
  const zmazany = zmazaneOd(r.hlavicka) !== undefined
  return zmazany !== (r.nahrobok?.druh === 3)
}

async function nacitajObsah(t: Transakcia, kam: Kam): Promise<{ doc: LoroDoc; riadkov: number; chyba: Verzia | undefined }> {
  const [snimka, zmeny] = await Promise.all([t.daj('snimky', [kam.priestor, kam.dok]), t.zmenyDokumentu(kam.priestor, kam.dok)])
  const doc = new LoroDoc()
  nastavZnacky(doc)
  const casti = zmeny.map((z) => z.data)
  if (snimka !== undefined) casti.unshift(snimka.data)
  const caka = casti.length > 0 && (doc.importBatch(casti).pending?.size ?? 0) > 0
  return { doc, riadkov: zmeny.length, chyba: caka ? poVsetkych(zmeny.map((z) => z.data)) : undefined }
}

/** Verzia, ktorú by mal dokument, keby sa použili všetky zmeny. */
function poVsetkych(zmeny: readonly Uint8Array[]): Verzia {
  const von = new Map<PeerID, number>()
  for (const z of zmeny) for (const [p, n] of rozsahZmeny(z).po) von.set(p, Math.max(n, von.get(p) ?? 0))
  return von
}

function zapisMeta(doc: LoroDoc, druh: string): void {
  const m = doc.getMap('meta')
  m.set('druh', druh)
  m.set('schema', SCHEMA)
}
