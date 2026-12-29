// SPDX-License-Identifier: MPL-2.0
import { type ContainerID, type LoroDoc, LoroMap, type LoroMovableList } from 'loro-crdt'
import { Chyba } from '../chyby'
import {
  bezPrazdnych,
  cislo,
  cisloAleboNic,
  idDokumentuZModulu,
  kopirujMapu,
  nastavPole,
  objekt,
  overVelkost,
  text,
  textAleboNic,
  zoznamTextov,
} from '../dokumenty/polia'
import type { Dok, Kam } from '../dokumenty/spravca'
import { noveId } from '../pomocky'
import type {
  CielPresunu,
  Id,
  IdClena,
  Jednotka,
  KamUlozit,
  Kategoria,
  NovaPolozka,
  Novy,
  Obchod,
  PamatPolozky,
  Polozka,
  Pridelenie,
  PridelitelnaKolekcia,
  Sledovane,
  Triedenie,
  Vratitelne,
  Zaznam,
  Zmena,
  ZmenaPolozky,
  Zoznam,
  Zoznamy,
  ZReceptov,
  Zrus,
} from '../rozhranie'
import { nahodneIdDokumentu } from '../sifrovanie/kluce'
import { Hodnota } from '../sledovane'
import { CeleDokumenty, type Surovy } from './cele-dokumenty'
import { KolekciaLoro, type PopisKolekcie } from './kolekcia'
import { cisloOkruhu, jedinyDokument, type KontextPriestoru, najdiDokument, overPisanie, vratitelne } from './kontext'
import { type Kolko, napisMnozstvo, naPrispevky, poleMnozstva, pridajPrispevky, rozoberMnozstvo, spojKolko, spojPoznamky, ukazMnozstvo } from './mnozstvo'

export const POPIS_KATEGORII: PopisKolekcie<Kategoria> = {
  dokument: 'nakup',
  koren: 'kategorie',
  polia: ['nazov', 'ikona', 'poradie'],
  zoSurovych: (s) => bezPrazdnych({ nazov: text(s['nazov']), ikona: textAleboNic(s['ikona']), poradie: text(s['poradie'], 'V') }),
}

export const POPIS_OBCHODOV: PopisKolekcie<Obchod> = {
  dokument: 'nakup',
  koren: 'obchody',
  polia: ['nazov', 'retazec', 'mesto', 'poradie_kategorii'],
  zoSurovych: (s) =>
    bezPrazdnych({
      nazov: text(s['nazov']),
      retazec: textAleboNic(s['retazec']),
      mesto: textAleboNic(s['mesto']),
      poradie_kategorii: zoznamTextov(s['poradie_kategorii']),
    }),
}

/** Množstvo s jednotkou je jedna nedeliteľná hodnota (0001 §3 zásada 7.6). */
const mnozstvo = (x: { readonly mnozstvo?: string | null | undefined; readonly jednotka?: string | null | undefined }): object | undefined =>
  x.mnozstvo == null && x.jednotka == null ? undefined : bezPrazdnych({ pocet: x.mnozstvo ?? undefined, jednotka: x.jednotka ?? undefined })

const surovePrispevky = (m: LoroMap): unknown => (m.get('z_receptov') as LoroMap | undefined)?.toJSON()
const kolko = (m: LoroMap): Kolko => rozoberMnozstvo(m.get('mnozstvo'), surovePrispevky(m))

/** Príspevky sa zapisujú po receptoch a len rozdiel, aby sa odoslania z dvoch zariadení spojili (moduly/mnozstvo.ts). */
function zapisKolko(m: LoroMap, k: Kolko): void {
  m.set('mnozstvo', poleMnozstva(k) as never)
  if (k.recepty.size === 0 && m.get('z_receptov') === undefined) return
  const v = m.ensureMergeableMap('z_receptov')
  for (const id of v.keys()) if (!k.recepty.has(id)) v.delete(id)
  for (const [id, p] of k.recepty) {
    const uz = objekt(v.get(id))
    if (uz['pocet'] !== p.pocet || uz['jednotka'] !== p.jednotka) v.set(id, { ...p })
  }
}

/** Nová položka; tú ešte nikto iný nemá, preto pri nej na ručnej časti nezáleží, kým ju neposlal recept. */
function zapisNove(m: LoroMap, p: Pick<Polozka, 'mnozstvo' | 'jednotka' | 'z_receptov'>): void {
  const recepty = naPrispevky(p.z_receptov)
  if (recepty.size === 0) nastavPole(m, 'mnozstvo', mnozstvo(p))
  else zapisKolko(m, napisMnozstvo(recepty, p.mnozstvo, p.jednotka))
}

const POLOZKY = 'polozky'
const JEDNODUCHE = ['nazov', 'poznamka', 'kategoria', 'recept', 'priloha'] as const

function zPolozky(s: Surovy): Polozka {
  return bezPrazdnych({
    id: text(s['id']),
    nazov: text(s['nazov']),
    ...ukazMnozstvo(s['mnozstvo'], s['z_receptov']),
    poznamka: textAleboNic(s['poznamka']),
    kategoria: textAleboNic(s['kategoria']),
    odskrtnute: s['odskrtnute'] === true,
    odskrtol: textAleboNic(s['odskrtol']),
    odskrtnute_kedy: cisloAleboNic(s['odskrtnute_kedy']),
    beriem: textAleboNic(s['beriem']),
    pridal: text(s['pridal']),
    recept: textAleboNic(s['recept']),
    priloha: textAleboNic(s['priloha']),
  })
}

const zoznamPoloziek = (doc: LoroDoc): LoroMovableList => doc.getMovableList(POLOZKY)

export function polozkyDokumentu(doc: LoroDoc): Polozka[] {
  const videne = new Set<string>()
  // Rovnaké `id` dvakrát by vzniklo len dvojitým vrátením tej istej položky; ukáže sa raz.
  return (zoznamPoloziek(doc).toJSON() as Surovy[]).map(zPolozky).filter((p) => p.id !== '' && !videne.has(p.id) && videne.add(p.id))
}

function indexPolozky(l: LoroMovableList, id: Id): number {
  for (let i = 0; i < l.length; i++) if ((l.get(i) as LoroMap).get('id') === id) return i
  return -1
}

export class HlavickyZoznamov extends CeleDokumenty<Zoznam> implements PridelitelnaKolekcia<Zoznam> {
  constructor(
    k: KontextPriestoru,
    readonly predvolenyKam: Kam,
    readonly vCieli: (priestor: string) => HlavickyZoznamov | undefined,
  ) {
    super(k, 'zoznam')
  }

  get vsetky(): Sledovane<readonly Zoznam[]> {
    return this.hlavickyVsetky
  }
  get kos(): Sledovane<readonly Zoznam[]> {
    return this.hlavickyKos
  }
  jeden(id: Id): Sledovane<Zoznam | undefined> {
    return this.jedenZaznam(id)
  }
  protected override vzdy(): readonly Kam[] {
    return [this.predvolenyKam]
  }
  /** Pre položky: prístup k dokumentu zoznamu. */
  kamZoznamu(id: Id): Kam {
    return this.kam(id)
  }

  protected zHlavicky(h: Surovy): Omit<Zoznam, keyof Zaznam> {
    return bezPrazdnych({
      nazov: text(h['nazov']),
      triedenie: text(h['triedenie'], 'kategoria') as Triedenie,
      obchod: textAleboNic(h['obchod']),
      pocetPoloziek: cislo(h['pocetPoloziek']),
      pocetOdskrtnutych: cislo(h['pocetOdskrtnutych']),
      ...zPridelenia(h),
    })
  }

  async pridaj(novy: Novy<Zoznam>, kam?: KamUlozit): Promise<Zoznam> {
    const okruh = cisloOkruhu(kam?.okruh ?? 'vsetci')
    overPisanie(this.k, okruh)
    overVelkost(novy)
    const dok = novy.id === undefined ? nahodneIdDokumentu() : idDokumentuZModulu(novy.id)
    if (this.k.spravca.riadok(this.k.id, dok) !== undefined) throw new Chyba('neplatne', 'Zoznam s týmto Id už je')
    return this.k.spravca.pouzi({ priestor: this.k.id, dok, okruh, druh: this.druh }, async (d) => {
      await this.k.spravca.zmen(d, 'novy', (doc) => {
        const h = doc.getMap('hlavicka')
        this.zalozHlavicku(h)
        h.set('upravene', this.k.teraz())
        h.set('nazov', novy.nazov)
        h.set('triedenie', novy.triedenie)
        nastavPole(h, 'obchod', novy.obchod)
      })
      return this.zaznamTeraz(d)
    })
  }

  async uprav(id: Id, zmena: Zmena<Zoznam>): Promise<void> {
    overVelkost(zmena)
    await this.zmenDokument(id, 'uprav', (_, h) => {
      for (const p of ['nazov', 'triedenie', 'obchod'] as const) if (zmena[p] !== undefined) nastavPole(h, p, zmena[p])
    })
  }

  /** Dieťa zoznamy nemaže (0001 §2.2); vynucuje to len aplikácia. Predvolený zoznam musí byť vždy. */
  override async zmaz(id: Id): Promise<Vratitelne> {
    if (this.k.mojaRola() === 'dieta') throw new Chyba('bez_prava')
    if (id === this.predvolenyKam.dok) throw new Chyba('neplatne', 'Predvolený zoznam sa nemaže; zmazať sa dajú jeho položky')
    return super.zmaz(id)
  }

  override async presun(id: Id, ciel: CielPresunu): Promise<Id> {
    if (this.k.mojaRola() === 'dieta') throw new Chyba('bez_prava')
    if (id !== this.predvolenyKam.dok) return super.presun(id, ciel)
    // Dokument s odvodeným Id sa nekopíruje: položky prejdú do predvoleného zoznamu cieľa (0001 §3 zásada 5).
    const kam = this.vCieli(ciel.priestor)
    if (kam === undefined) throw new Chyba('nenajdene')
    if (ciel.okruh === 'dospeli') throw new Chyba('neplatne', 'Predvolený zoznam je len v okruhu vsetci')
    const cielovy = kam.predvolenyKam.dok
    if (kam === this) return cielovy
    overPisanie(this.k, 0)
    await this.vlozPolozkyDo(id, kam, cielovy)
    await this.zmenPolozky(id, 'presun', (l) => l.clear())
    return cielovy
  }

  /** Vloží položky zoznamu do iného, už existujúceho zoznamu. */
  async vlozPolozkyDo(id: Id, kam: HlavickyZoznamov, cielovy: Id): Promise<void> {
    await this.k.spravca.pouzi(this.kam(id), async (z) => {
      if (zoznamPoloziek(z.doc).length > 0) await kam.zmenPolozky(cielovy, 'presun', (_, doc) => this.vlozPolozky(z.doc, doc))
    })
  }

  async pridel(id: Id, komu: IdClena | undefined): Promise<void> {
    await this.zmenDokument(id, 'pridel', (_, h) => {
      nastavPole(h, 'komu', komu)
      nastavPole(h, 'pridelil', komu === undefined ? undefined : this.k.ja)
      nastavPole(h, 'pridelene', komu === undefined ? undefined : this.k.teraz())
      nastavPole(h, 'videne', undefined)
    })
  }

  async oznacVidene(id: Id): Promise<void> {
    const h = objekt(this.k.spravca.riadok(this.k.id, id)?.hlavicka)
    if (h['komu'] !== this.k.ja || h['videne'] !== undefined) return
    await this.zmenDokument(id, 'videne', (_, m) => m.set('videne', this.k.teraz()))
  }

  async hotovo(id: Id): Promise<Vratitelne> {
    await this.zmenDokument(id, 'hotovo', (_, h) => {
      h.set('hotovo_kto', this.k.ja)
      h.set('hotovo_kedy', this.k.teraz())
    })
    return vratitelne(this.k, () => this.zrusHotovo(id))
  }

  async zrusHotovo(id: Id): Promise<void> {
    await this.zmenDokument(id, 'hotovo', (_, h) => {
      nastavPole(h, 'hotovo_kto', undefined)
      nastavPole(h, 'hotovo_kedy', undefined)
    })
  }

  zmenPolozky<R>(id: Id, ucel: string, f: (l: LoroMovableList, doc: LoroDoc) => R): Promise<R> {
    return this.zmenDokument(id, ucel, (doc) => f(zoznamPoloziek(doc), doc))
  }

  protected kopirujObsah(zdroj: LoroDoc, ciel: LoroDoc): void {
    this.vlozPolozky(zdroj, ciel)
    kopirujMapu(zdroj.getMap('prilohy_info'), ciel.getMap('prilohy_info'))
  }

  /** Pridá položky zdroja na koniec cieľa; položku, ktorú cieľ už má, nezdvojí. */
  vlozPolozky(zdroj: LoroDoc, ciel: LoroDoc): void {
    const l = zoznamPoloziek(ciel)
    for (const p of zoznamPoloziek(zdroj).toArray()) {
      if (p instanceof LoroMap && indexPolozky(l, String(p.get('id'))) < 0) kopirujMapu(p, l.insertContainer(l.length, new LoroMap()))
    }
  }
}

export const zPridelenia = (h: Surovy): Pridelenie => ({
  komu: textAleboNic(h['komu']),
  pridelil: textAleboNic(h['pridelil']),
  pridelene: cisloAleboNic(h['pridelene']),
  videne: cisloAleboNic(h['videne']),
  hotovo_kto: textAleboNic(h['hotovo_kto']),
  hotovo_kedy: cisloAleboNic(h['hotovo_kedy']),
})

interface ZmazanaPolozka {
  readonly kontajner: ContainerID
  /** Id položiek, ktoré stáli za ňou; vráti sa pred prvú z nich, ktorá ešte existuje. */
  readonly za: readonly Id[]
}

export class ZoznamyJadra implements Zoznamy {
  readonly hlavicky: HlavickyZoznamov
  readonly predvoleny: Sledovane<Id>
  readonly kategorie: KolekciaLoro<Kategoria>
  readonly obchody: KolekciaLoro<Obchod>
  readonly #polozky = new Map<Id, Hodnota<readonly Polozka[]>>()
  readonly #kamNakup: Kam
  readonly #pamat = new Hodnota<ReadonlyMap<string, PamatPolozky>>(new Map(), false, () => {
    void this.k.spravca.otvor(this.#kamNakup).then(
      (d) => this.#prepocitajPamat(d),
      () => {},
    )
  })

  constructor(
    readonly k: KontextPriestoru,
    readonly vCieli: (priestor: string) => ZoznamyJadra | undefined,
  ) {
    const predvoleny = jedinyDokument(k, 0, 'zoznam', 'predvoleny')
    this.hlavicky = new HlavickyZoznamov(k, predvoleny, (p) => vCieli(p)?.hlavicky)
    this.predvoleny = new Hodnota<Id>(predvoleny.dok, true)
    this.#kamNakup = jedinyDokument(k, 0, 'nakup')
    this.kategorie = new KolekciaLoro(k, POPIS_KATEGORII, this.#kamNakup, (p) => vCieli(p)?.kategorie)
    this.obchody = new KolekciaLoro(k, POPIS_OBCHODOV, this.#kamNakup, (p) => vCieli(p)?.obchody)
  }

  get pamat(): Sledovane<ReadonlyMap<string, PamatPolozky>> {
    return this.#pamat
  }

  /** Obsah otvoreného dokumentu sa zmenil. */
  zmena(d: Dok): void {
    if (d.druh === 'zoznam') {
      const h = this.#polozky.get(d.kam.dok)
      if (h?.nacitane()) this.#naplanuj(`p${d.kam.dok}`, () => h.nastav(polozkyDokumentu(d.doc)))
    } else if (d.kam.dok === this.#kamNakup.dok) {
      this.kategorie.zmena(d)
      this.obchody.zmena(d)
      if (this.#pamat.nacitane()) this.#naplanuj('pamat', () => this.#prepocitajPamat(d))
    }
  }

  readonly #planovane = new Set<string>()
  #naplanuj(co: string, f: () => void): void {
    if (this.#planovane.has(co)) return
    this.#planovane.add(co)
    queueMicrotask(() => {
      this.#planovane.delete(co)
      f()
    })
  }

  polozky(zoznam: Id): Sledovane<readonly Polozka[]> {
    let h = this.#polozky.get(zoznam)
    if (h === undefined) {
      const nova: Hodnota<readonly Polozka[]> = new Hodnota<readonly Polozka[]>([], false, () => {
        void (async () => {
          // Dokument zoznamu, na ktorý sa niekto pozerá, ostáva otvorený.
          const d = await this.k.spravca.otvor(this.hlavicky.kamZoznamu(zoznam))
          nova.nastav(polozkyDokumentu(d.doc))
        })().catch(() => nova.nastav([]))
      })
      h = nova
      this.#polozky.set(zoznam, h)
    }
    return h
  }

  async pridajPolozky(zoznam: Id, polozky: readonly NovaPolozka[], zdroj?: string): Promise<Vratitelne> {
    overVelkost(polozky)
    const teraz = this.k.teraz()
    const kontajnery = await this.hlavicky.zmenPolozky(zoznam, 'pridaj', (l) =>
      polozky.map((p) => {
        const m = l.insertContainer(l.length, new LoroMap())
        m.set('id', noveId(teraz))
        for (const x of JEDNODUCHE) nastavPole(m, x, p[x])
        zapisNove(m, p)
        m.set('odskrtnute', false)
        m.set('pridal', this.k.ja)
        nastavPole(m, 'zdroj', zdroj)
        return m.id
      }),
    )
    if (kontajnery.length > 0) this.k.pridane(zoznam, najdiDokument(this.k, zoznam, 'zoznam').okruh)
    return vratitelne(this.k, () =>
      this.hlavicky.zmenPolozky(zoznam, 'pridaj', (l) => {
        for (let i = l.length - 1; i >= 0; i--) if (kontajnery.includes((l.get(i) as LoroMap).id)) l.delete(i, 1)
      }),
    )
  }

  /** Položky zo zálohy s pôvodnými Id; ktoré v zozname už sú, preskočí. Vráti počet pridaných. */
  async dovezPolozky(zoznam: Id, polozky: readonly Polozka[]): Promise<number> {
    overVelkost(polozky)
    // Opakovaný dovoz nesmie zoznam ani označiť za zmenený.
    const maju = new Set((await this.polozky(zoznam).pripravene()).map((p) => p.id))
    if (polozky.every((p) => maju.has(p.id))) return 0
    return this.hlavicky.zmenPolozky(zoznam, 'dovoz', (l) => {
      let pridane = 0
      for (const p of polozky) {
        if (typeof p.id !== 'string' || p.id === '' || indexPolozky(l, p.id) >= 0) continue
        const m = l.insertContainer(l.length, new LoroMap())
        m.set('id', p.id)
        for (const x of JEDNODUCHE) if (typeof p[x] === 'string') m.set(x, p[x])
        zapisNove(m, p)
        m.set('odskrtnute', p.odskrtnute === true)
        m.set('pridal', this.k.ja)
        pridane++
      }
      return pridane
    })
  }

  #zmenPolozku(zoznam: Id, polozka: Id, ucel: string, f: (m: LoroMap) => void): Promise<void> {
    return this.hlavicky.zmenPolozky(zoznam, ucel, (l) => {
      const i = indexPolozky(l, polozka)
      if (i < 0) throw new Chyba('nenajdene')
      f(l.get(i) as LoroMap)
    })
  }

  async upravPolozku(zoznam: Id, polozka: Id, zmena: ZmenaPolozky): Promise<void> {
    overVelkost(zmena)
    await this.#zmenPolozku(zoznam, polozka, 'polozka', (m) => {
      for (const x of ['nazov', 'poznamka', 'kategoria', 'priloha'] as const) if (zmena[x] !== undefined) nastavPole(m, x, zmena[x])
      const teraz = ukazMnozstvo(m.get('mnozstvo'), surovePrispevky(m))
      const [pocet, jednotka] = [zmena.mnozstvo === undefined ? teraz.mnozstvo : (zmena.mnozstvo ?? undefined), zmena.jednotka === undefined ? teraz.jednotka : (zmena.jednotka ?? undefined)]
      // Kto zmenil len poznámku, množstvo neprepisuje: niekto iný ho v tej chvíli mohol zmeniť.
      if (zmena.z_receptov === undefined && pocet === teraz.mnozstvo && jednotka === teraz.jednotka) return
      zapisKolko(m, napisMnozstvo(zmena.z_receptov === undefined ? kolko(m).recepty : naPrispevky(zmena.z_receptov), pocet, jednotka))
    })
  }

  async prispejNaPolozku(zoznam: Id, polozka: Id, z: ZReceptov, jednotka?: Jednotka): Promise<Vratitelne> {
    overVelkost(z)
    let pred: Kolko | undefined
    let po: Kolko | undefined
    await this.#zmenPolozku(zoznam, polozka, 'polozka', (m) => {
      pred = kolko(m)
      po = pridajPrispevky(pred, z, jednotka)
      zapisKolko(m, po)
    })
    return vratitelne(this.k, () =>
      this.#zmenPolozku(zoznam, polozka, 'polozka', (m) => {
        const teraz = kolko(m)
        const recepty = new Map(teraz.recepty)
        for (const id of Object.keys(z.kolko)) {
          const bolo = pred!.recepty.get(id)
          if (bolo === undefined) recepty.delete(id)
          else recepty.set(id, bolo)
        }
        // Čo medzitým zmenil niekto iný, ostane.
        const rucne = teraz.rucne === po!.rucne ? pred!.rucne : teraz.rucne
        zapisKolko(m, { jednotka: pred!.jednotka ?? teraz.jednotka, rucne, recepty })
        if (rucne === undefined && recepty.size === 0) m.delete('mnozstvo')
      }),
    )
  }

  async spojPolozky(zoznam: Id, polozka: Id, ostatne: readonly Id[]): Promise<void> {
    await this.hlavicky.zmenPolozky(zoznam, 'polozka', (l) => {
      const mapy = [polozka, ...ostatne.filter((id) => id !== polozka)].flatMap((id) => {
        const i = indexPolozky(l, id)
        return i < 0 ? [] : [l.get(i) as LoroMap]
      })
      const hlavna = mapy[0]
      if (hlavna === undefined || hlavna.get('id') !== polozka) throw new Chyba('nenajdene')
      const zReceptov = mapy.map(kolko).filter((k) => k.recepty.size > 0)
      if (zReceptov.length > 1) zapisKolko(hlavna, spojKolko(zReceptov))
      const poznamka = spojPoznamky(mapy.map((m) => textAleboNic(m.get('poznamka'))))
      if (poznamka !== hlavna.get('poznamka')) nastavPole(hlavna, 'poznamka', poznamka)
      for (const x of ['kategoria', 'beriem', 'priloha', 'recept']) if (hlavna.get(x) === undefined) nastavPole(hlavna, x, mapy.map((m) => m.get(x)).find((y) => y !== undefined))
      for (const m of mapy.slice(1)) l.delete(indexPolozky(l, String(m.get('id'))), 1)
    })
  }

  /** Zoznamy, s ktorými človek práve chodí po obchode, a koľko obrazoviek to hovorí. */
  readonly #vObchode = new Map<Id, number>()
  vObchode(zoznam: Id): Zrus {
    this.#vObchode.set(zoznam, (this.#vObchode.get(zoznam) ?? 0) + 1)
    let plati = true
    return () => {
      if (!plati) return
      plati = false
      const n = this.#vObchode.get(zoznam)! - 1
      if (n > 0) this.#vObchode.set(zoznam, n)
      else this.#vObchode.delete(zoznam)
      this.k.odosli()
    }
  }

  odskrtni(zoznam: Id, polozka: Id, odskrtnute: boolean): Promise<void> {
    return this.#zmenPolozku(zoznam, polozka, this.#vObchode.has(zoznam) ? 'odskrtni_v_obchode' : 'odskrtni', (m) => {
      m.set('odskrtnute', odskrtnute)
      nastavPole(m, 'odskrtol', odskrtnute ? this.k.ja : undefined)
      nastavPole(m, 'odskrtnute_kedy', odskrtnute ? this.k.teraz() : undefined)
    })
  }

  beriem(zoznam: Id, polozka: Id, beriem: boolean): Promise<void> {
    return this.#zmenPolozku(zoznam, polozka, 'beriem', (m) => nastavPole(m, 'beriem', beriem ? this.k.ja : undefined))
  }

  presunPolozku(zoznam: Id, polozka: Id, pred?: Id): Promise<void> {
    return this.hlavicky.zmenPolozky(zoznam, 'poradie', (l) => {
      const z = indexPolozky(l, polozka)
      if (z < 0) throw new Chyba('nenajdene')
      if (pred === polozka) return
      const ciel = pred === undefined ? -1 : indexPolozky(l, pred)
      // `move` počíta cieľ po vybratí položky z pôvodného miesta.
      const kam = ciel < 0 ? l.length - 1 : ciel > z ? ciel - 1 : ciel
      if (kam !== z) l.move(z, kam)
    })
  }

  zmazPolozku(zoznam: Id, polozka: Id): Promise<Vratitelne> {
    return this.#odstran(zoznam, (m) => m.get('id') === polozka, true)
  }
  zmazOdskrtnute(zoznam: Id): Promise<Vratitelne> {
    return this.#odstran(zoznam, (m) => m.get('odskrtnute') === true, false)
  }

  async #odstran(zoznam: Id, ktore: (m: LoroMap) => boolean, musiByt: boolean): Promise<Vratitelne> {
    const zmazane = await this.hlavicky.zmenPolozky(zoznam, 'zmaz', (l) => {
      const v: ZmazanaPolozka[] = []
      const za: Id[] = []
      for (let i = l.length - 1; i >= 0; i--) {
        const m = l.get(i) as LoroMap
        if (ktore(m)) {
          v.push({ kontajner: m.id, za: za.slice(-20).reverse() })
          l.delete(i, 1)
        }
        za.push(String(m.get('id')))
      }
      if (musiByt && v.length === 0) throw new Chyba('nenajdene')
      return v.reverse()
    })
    return vratitelne(this.k, () =>
      this.hlavicky.zmenPolozky(zoznam, 'vrat', (l, doc) => {
        // Od konca, aby položky, ktoré stáli vedľa seba, našli svoje susedy už vrátené.
        for (const z of [...zmazane].reverse()) {
          const stara = doc.getContainerById(z.kontajner)
          if (!(stara instanceof LoroMap) || !stara.isDeleted()) continue
          let kde = -1
          for (const id of z.za) if ((kde = indexPolozky(l, id)) >= 0) break
          // Zmazaný kontajner prijíma aj zmeny, ktoré medzitým urobil niekto iný (odškrtnutie).
          kopirujMapu(stara, l.insertContainer(kde < 0 ? l.length : kde, new LoroMap()))
        }
      }),
    )
  }

  #prepocitajPamat(d: Dok): void {
    const v = new Map<string, PamatPolozky>()
    for (const [k, h] of Object.entries(d.doc.getMap('pamat').toJSON() as Surovy)) {
      const s = objekt(h)
      if (s['zmazane'] !== undefined) continue
      const m = objekt(s['mnozstvo'])
      v.set(k, bezPrazdnych({ kategoria: textAleboNic(s['kategoria']), mnozstvo: textAleboNic(m['pocet']), jednotka: textAleboNic(m['jednotka']) as Jednotka | undefined }))
    }
    this.#pamat.nastav(v)
  }

  async zapamataj(normalizovanyNazov: string, pamat: PamatPolozky): Promise<void> {
    if (normalizovanyNazov === '' || normalizovanyNazov.length > 500) throw new Chyba('neplatne')
    overVelkost(pamat)
    overPisanie(this.k, 0)
    await this.k.spravca.pouzi(this.#kamNakup, (d) =>
      this.k.spravca.zmen(d, 'pamat', (doc) => {
        const m = doc.getMap('pamat').ensureMergeableMap(normalizovanyNazov)
        // Všetky známe polia naraz, aby sa nevrátil zvyšok staršieho záznamu (zásada 7.5).
        nastavPole(m, 'kategoria', pamat.kategoria)
        nastavPole(m, 'mnozstvo', mnozstvo(pamat))
        nastavPole(m, 'zmazane', undefined)
      }),
    )
  }

  /** Skopíruje kategórie, obchody a pamäť do iného priestoru (spojenie účtov, odchod z rodiny). */
  async kopirujNakupDo(ciel: ZoznamyJadra): Promise<void> {
    await this.kategorie.kopirujDo(ciel.kategorie)
    await this.obchody.kopirujDo(ciel.obchody)
    await this.k.spravca.pouzi(this.#kamNakup, (z) =>
      ciel.k.spravca.pouzi(ciel.#kamNakup, (c) =>
        ciel.k.spravca.zmen(c, 'presun', (doc) => {
          const zdroj = z.doc.getMap('pamat')
          const m = doc.getMap('pamat')
          for (const k of zdroj.keys()) if (m.get(k) === undefined) kopirujMapu(zdroj.get(k) as LoroMap, m.ensureMergeableMap(k))
        }),
      ),
    )
  }
}
