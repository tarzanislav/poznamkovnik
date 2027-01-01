// SPDX-License-Identifier: MPL-2.0
//
// Náhrada jadra v pamäti: spĺňa rozhranie pre rozsah prvej verzie, aby obrazovky mali proti čomu
// bežať skôr, než je hotové skutočné jadro. Nič neukladá, nešifruje ani neposiela.
// Dováža sa z '@poznamkovnik/jadro/nahrada' a NIKDY nesmie byť vo vydanej aplikácii.

import { LoroDoc } from 'loro-crdt'
import { Chyba, esteNieJe } from './chyby'
import { KolekciaNahrady, type Menitelne, type MoznostiProstredia, polia, PridelitelnaNahrada, Prostredie, Sklad } from './nahrada/zaklad'
import { naplnRecepty, ReceptyNahrady } from './nahrada/recepty'
import { LudiaNahrady, naplnLudi } from './dni/nahrada'
import { NapadyNahrady, naplnNapady } from './napady/nahrada'
import { NastenkyNahrady } from './nastenka/nahrada'
import { jeMenoSymbolu, overOdkaz } from './nastenka/zaznamy'
import { ZahradaNahrady } from './zahrada/nahrada'
import { naplnRozpocet, RozpoctyNahrady } from './rozpocet/nahrada'
import { odkazyNahrady, type OvladanieOdkazov } from './odkazy/nahrada'
import { kolkoPolozky, mnozstvoPolozky, pridajPrispevky, spojMnozstva, spojPoznamky } from './moduly/mnozstvo'
import { noveId, normalizujNazov, poradieMedzi } from './pomocky'
import { naplnPripomienky, naplnPripomienkyRodiny, ovladaniePripomienok, type OvladaniePripomienok, PripomienkyNahrady, TerminyNahrady } from './pripomienky/nahrada'
import { UpozorneniaZariadenia } from './pripomienky/upozornenia'
import { Hodnota, odvodene } from './sledovane'
import {
  type Jednotka,
  PREDVOLENE_ZOSITY,
  type Cas,
  type CielPresunu,
  type Clen,
  type DruhVysledku,
  type FilterHladania,
  type Id,
  type IdClena,
  type IdPriestoru,
  type InfoPriestoru,
  type Jadro,
  type KamDoplnit,
  type KamUlozit,
  type Kategoria,
  type NastaveniaUctu,
  type NoveVNakupe,
  type NovaPolozka,
  type Obchod,
  type Odkaz,
  type Okruh,
  type OtvorenaPoznamka,
  type PamatPolozky,
  type Parovanie,
  type Polozka,
  type Poznamka,
  type Poznamky,
  type Predzvest,
  type Priestor,
  type Priloha,
  type Profil,
  type Recept,
  type Rozbeh,
  type StavParovania,
  type StavSynchronizacie,
  type StavZariadenia,
  type Stitok,
  type UdalostJadra,
  type UcelParovania,
  type Vratitelne,
  type VysledokHladania,
  type Zaciatok,
  type StavOchrany,
  type Zariadenie,
  type Zmena,
  type ZmenaPolozky,
  type Zosit,
  type Zoznam,
  type Zoznamy,
  type ZReceptov,
} from './rozhranie'
import { holyText, presnaZhoda, slovaTextu, uryvokOkolo, zhodaKorena } from './hladany-text'
import { blokyTela, blokyZMarkdownu, doplnTelo, KOREN_TELA, nastavZnacky, odstranDoplnene, textBlokov, uryvokBlokov, zalozTelo } from './telo'

/** Kód, ktorý náhrada pri párovaní ukazuje a zároveň prijíma. */
export const KOD_NAHRADY = '123456'
/** Záchranný kód, ktorý náhrada prijme pri obnove. */
export const ZACHRANNY_KOD_NAHRADY = '7K3M-9QTX-2B4D-8WNA-5HRC-1VEP-6JZS-0GYF'

export interface MoznostiNahrady extends MoznostiProstredia {
  /** `ukazka` (predvolené): účet s dátami a rodinou; `prazdne`: čisté zariadenie; `uz_otvorene`: druhé okno; `spolocne`: tablet v kuchyni; `autor`: ukážka, v ktorej účet patrí autorovi aplikácie. */
  readonly zaciatok?: 'ukazka' | 'prazdne' | 'uz_otvorene' | 'spolocne' | 'autor'
}

/** Ovládanie náhrady z testov a z vývojárskeho panela: veci, ktoré inak robí server alebo druhý človek. */
export interface OvladanieNahrady {
  nastavStav(zmena: Partial<StavSynchronizacie>): void
  /** Iné zariadenia majú zmeny, ktoré sem ešte neprišli (0008). */
  nastavPredzvesti(predzvesti: readonly Predzvest[]): void
  oznam(udalost: UdalostJadra): void
  /** Druhý člen rodiny pridá do spoločného zoznamu položku. */
  polozkaOdDruhehoClena(nazov: string): void
  /** Do otvorenej alebo zavretej poznámky príde zmena z iného zariadenia (text sa pridá na koniec). */
  zmenaPoznamkyZInehoZariadenia(id: Id, text: string): void
  /** Každý ďalší zápis zlyhá s týmto kódom; `undefined` to zruší. */
  pokazZapis(kod: 'plne' | 'len_na_citanie' | undefined): void
  readonly odkazy: OvladanieOdkazov
  readonly pripomienky: OvladaniePripomienok
}

const OVLADANIA = new WeakMap<object, OvladanieNahrady>()

export function ovladanieNahrady(jadro: Jadro): OvladanieNahrady {
  const o = OVLADANIA.get(jadro)
  if (o === undefined) throw new Error('Toto nie je náhrada jadra')
  return o
}

/** Rovnaký tvar ako `OtvorJadro`; všetky možnosti sú voliteľné. */
export async function otvorNahradu(moznosti: MoznostiNahrady = {}): Promise<StavZariadenia> {
  const p = new Prostredie(moznosti)
  await p.pockaj()
  if (moznosti.zaciatok === 'uz_otvorene') return { stav: 'uz_otvorene' }
  if (moznosti.zaciatok === 'prazdne') return { stav: 'prazdne', zaciatok: zaciatokNahrady(p), zavri: () => {} }
  return { stav: 'pripravene', jadro: vytvorJadro(p, { ukazka: true, rodina: true, spolocne: moznosti.zaciatok === 'spolocne', autor: moznosti.zaciatok === 'autor' }) }
}

// ───────────────────────── Poznámky ─────────────────────────

class PoznamkyNahrady implements Poznamky {
  readonly sklad: Sklad<Poznamka>
  readonly zosity: KolekciaNahrady<Zosit>
  readonly stitky: KolekciaNahrady<Stitok>
  readonly tela = new Map<Id, LoroDoc>()
  readonly #cakajuce = new Map<Id, { pocet: Hodnota<number>; zmeny: Uint8Array[]; pisane: Cas }>()

  constructor(readonly priestor: PriestorNahrady) {
    const p = priestor.p
    this.sklad = new Sklad(p)
    this.zosity = new KolekciaNahrady<Zosit>(new Sklad(p), priestor, (id) => priestor.jadro.priestorNahrady(id).poznamky.zosity)
    this.stitky = new KolekciaNahrady<Stitok>(new Sklad(p), priestor, (id) => priestor.jadro.priestorNahrady(id).poznamky.stitky)
    let poradie: string | undefined
    for (const id of PREDVOLENE_ZOSITY) {
      poradie = poradieMedzi(poradie)
      this.zosity.sklad.uloz(this.zosity.novy({ id, nazov: '', poradie }))
    }
  }

  get hlavicky() {
    return this.sklad.vsetky
  }
  get kos() {
    return this.sklad.kos
  }
  jedna(id: Id) {
    return this.sklad.jeden(id)
  }

  telo(id: Id): LoroDoc {
    const d = this.tela.get(id)
    if (d === undefined) throw new Chyba('nenajdene')
    return d
  }

  textTela(id: Id): string {
    return textBlokov(blokyTela(this.telo(id)))
  }

  zalozDokument(id: Id, zaloz: (d: LoroDoc) => void): LoroDoc {
    const d = new LoroDoc()
    nastavZnacky(d)
    zaloz(d)
    d.commit({ origin: 'jadro:nove' })
    d.subscribe(() => this.sklad.zmen(id, { uryvok: uryvokBlokov(blokyTela(d)) }))
    this.tela.set(id, d)
    return d
  }

  vloz(nova: Parameters<Poznamky['vytvor']>[0], okruh: Okruh = 'vsetci', cas = this.priestor.p.teraz()): Poznamka {
    this.priestor.overOkruh(okruh)
    const z: Poznamka = {
      id: noveId(cas),
      vytvorene: cas,
      upravene: cas,
      vytvoril: this.priestor.ja,
      priestor: this.priestor.id,
      okruh,
      nazov: nova.nazov ?? '',
      uryvok: '',
      stitky: nova.stitky ?? [],
      prilohy: [],
      zdroj: nova.zdroj ?? 'rucne',
      ...(nova.zosit !== undefined ? { zosit: nova.zosit } : {}),
      ...(nova.farba !== undefined ? { farba: nova.farba } : {}),
    }
    // Ukážkové dáta majú značky Markdownu; skutočné jadro berie `text` ako čisté odseky.
    const d = this.zalozDokument(z.id, (x) => zalozTelo(x, blokyZMarkdownu(nova.text ?? '')))
    const hotova = { ...z, uryvok: uryvokBlokov(blokyTela(d)) }
    this.sklad.uloz(hotova)
    return hotova
  }

  vytvor(nova: Parameters<Poznamky['vytvor']>[0], kam?: KamUlozit): Promise<Poznamka> {
    return this.priestor.p.zapis(() => this.vloz(nova, kam?.okruh))
  }

  uprav(id: Id, zmena: Zmena<Poznamka>): Promise<void> {
    return this.priestor.p.zapis(() => {
      const c = polia<Menitelne<Poznamka>>(zmena)
      if ('nazov' in c) c.nazov ??= ''
      if ('stitky' in c) c.stitky ??= []
      if ('prilohy' in c) c.prilohy ??= []
      this.sklad.zmen(id, c)
    })
  }

  zmenOdkazy(id: Id, zmena: Readonly<Record<Id, Omit<Odkaz, 'id'> | null>>): Promise<Vratitelne> {
    return this.priestor.p.zapis(() => {
      for (const o of Object.values(zmena)) if (o !== null) overOdkaz(o)
      const predtym = this.sklad.najdi(id).odkazy ?? []
      const odkazy = [...predtym.filter((o) => !(o.id in zmena)), ...Object.entries(zmena).flatMap(([k, o]) => (o === null ? [] : [{ ...o, id: k }]))]
      this.sklad.zmen(id, { odkazy: odkazy.sort((a, b) => (a.poradie < b.poradie ? -1 : 1)) })
      return this.priestor.p.vratitelne(() => this.sklad.zmen(id, { odkazy: predtym }))
    })
  }

  /** Zmena vznikne v kópii dokumentu a príde ako import, rovnako ako zo skutočnej synchronizácie. */
  zInehoZariadenia(id: Id, zmena: (d: LoroDoc) => void): void {
    const tu = this.telo(id)
    const inde = tu.fork()
    nastavZnacky(inde)
    const od = inde.version()
    zmena(inde)
    inde.commit()
    const bajty = inde.export({ mode: 'update', from: od })
    const c = this.#cakajuce.get(id)
    if (c !== undefined && this.priestor.p.teraz() - c.pisane < 3000) {
      c.zmeny.push(bajty)
      c.pocet.nastav(c.zmeny.length)
      return
    }
    tu.import(bajty)
  }

  async otvor(id: Id): Promise<OtvorenaPoznamka> {
    await this.priestor.p.pockaj()
    const d = this.telo(id)
    const p = this.priestor.p
    const c = { pocet: new Hodnota(0, true), zmeny: [] as Uint8Array[], pisane: 0 }
    this.#cakajuce.set(id, c)
    let casovac: ReturnType<typeof setTimeout> | undefined
    const pouzi = (): void => {
      for (const b of c.zmeny.splice(0)) d.import(b)
      c.pocet.nastav(0)
    }
    return {
      id,
      dokument: d,
      kontajner: d.getMap(KOREN_TELA),
      lenNaCitanie: false,
      cakajuceZmeny: c.pocet,
      pouziCakajuce: async () => pouzi(),
      oznamPisanie: () => {
        c.pisane = p.teraz()
        clearTimeout(casovac)
        casovac = setTimeout(pouzi, 3000)
      },
      prijmi: async (zmeny) => void d.import(zmeny),
      zatvor: async () => {
        clearTimeout(casovac)
        d.commit()
        pouzi()
        this.#cakajuce.delete(id)
        await p.pockaj()
      },
    }
  }

  dopln(id: Id, text: string, kam: KamDoplnit): Promise<Vratitelne> {
    return this.priestor.p.zapis(() => {
      const d = this.telo(id)
      const doplnene = doplnTelo(d, text, kam)
      d.commit({ origin: 'jadro:dopln' })
      return this.priestor.p.vratitelne(() => {
        odstranDoplnene(d, doplnene)
        d.commit({ origin: 'jadro:dopln' })
      })
    })
  }

  async text(id: Id): Promise<string> {
    await this.priestor.p.pockaj()
    return this.textTela(id)
  }

  presun(id: Id, ciel: CielPresunu): Promise<Id> {
    return this.priestor.p.zapis(() => {
      const stara = this.sklad.najdi(id)
      const kam = this.priestor.jadro.priestorNahrady(ciel.priestor)
      const nova = kam.poznamky.vloz(
        { nazov: stara.nazov, text: this.textTela(id), ...(stara.farba !== undefined ? { farba: stara.farba } : {}) },
        ciel.okruh,
      )
      this.sklad.zmen(id, { zmazane: this.priestor.p.teraz() })
      return nova.id
    })
  }

  zmaz(id: Id): Promise<Vratitelne> {
    return this.priestor.p.zapis(() => {
      this.sklad.zmen(id, { zmazane: this.priestor.p.teraz() })
      return this.priestor.p.vratitelne(() => this.sklad.zmen(id, { zmazane: undefined }))
    })
  }
  obnov(id: Id): Promise<void> {
    return this.priestor.p.zapis(() => this.sklad.zmen(id, { zmazane: undefined }))
  }
}

// ───────────────────────── Zoznamy ─────────────────────────

class HlavickyNahrady extends PridelitelnaNahrada<Zoznam> {
  constructor(readonly zoznamy: ZoznamyNahrady, p: Prostredie, priestor: PriestorNahrady) {
    super(new Sklad(p), priestor, (id) => priestor.jadro.priestorNahrady(id).zoznamy.hlavicky, { pocetPoloziek: 0, pocetOdskrtnutych: 0 })
  }
  override zmaz(id: Id): Promise<Vratitelne> {
    if (id === this.zoznamy.predvoleny.nahliadni()) return Promise.reject(new Chyba('neplatne', 'Predvolený zoznam sa nemaže; zmazať sa dajú jeho položky'))
    return super.zmaz(id)
  }
  protected override priPresune(id: Id, nove: Id, kam: HlavickyNahrady): void {
    kam.zoznamy.polozkyZoznamu(nove).nastav(this.zoznamy.polozkyZoznamu(id).nahliadni())
  }
}

class ZoznamyNahrady implements Zoznamy {
  readonly hlavicky: HlavickyNahrady
  readonly predvoleny: Hodnota<Id>
  readonly kategorie: KolekciaNahrady<Kategoria>
  readonly obchody: KolekciaNahrady<Obchod>
  readonly pamat = new Hodnota<ReadonlyMap<string, PamatPolozky>>(new Map(), true)
  readonly #polozky = new Map<Id, Hodnota<readonly Polozka[]>>()

  constructor(readonly priestor: PriestorNahrady) {
    const p = priestor.p
    this.hlavicky = new HlavickyNahrady(this, p, priestor)
    this.kategorie = new KolekciaNahrady<Kategoria>(new Sklad(p), priestor, (id) => priestor.jadro.priestorNahrady(id).zoznamy.kategorie)
    this.obchody = new KolekciaNahrady<Obchod>(new Sklad(p), priestor, (id) => priestor.jadro.priestorNahrady(id).zoznamy.obchody)
    const nakup = this.hlavicky.novy({ nazov: '', triedenie: 'kategoria' })
    this.hlavicky.sklad.uloz(nakup)
    this.predvoleny = new Hodnota<Id>(nakup.id, true)
  }

  polozkyZoznamu(zoznam: Id): Hodnota<readonly Polozka[]> {
    let h = this.#polozky.get(zoznam)
    if (h === undefined) {
      h = new Hodnota<readonly Polozka[]>([], true)
      this.#polozky.set(zoznam, h)
    }
    return h
  }

  polozky(zoznam: Id) {
    return this.polozkyZoznamu(zoznam)
  }

  nastavPolozky(zoznam: Id, polozky: readonly Polozka[]): void {
    this.hlavicky.sklad.najdi(zoznam)
    this.polozkyZoznamu(zoznam).nastav(polozky)
    this.hlavicky.sklad.zmen(zoznam, {
      pocetPoloziek: polozky.length,
      pocetOdskrtnutych: polozky.filter((x) => x.odskrtnute).length,
    })
  }

  #zmen(zoznam: Id, f: (p: readonly Polozka[]) => readonly Polozka[]): void {
    this.nastavPolozky(zoznam, f(this.polozkyZoznamu(zoznam).nahliadni()))
  }

  #zmenJednu(zoznam: Id, id: Id, f: (p: Polozka) => Polozka): Promise<void> {
    return this.priestor.p.zapis(() => {
      if (!this.polozkyZoznamu(zoznam).nahliadni().some((x) => x.id === id)) throw new Chyba('nenajdene')
      this.#zmen(zoznam, (p) => p.map((x) => (x.id === id ? f(x) : x)))
    })
  }

  vloz(zoznam: Id, nove: readonly NovaPolozka[], kto = this.priestor.ja): readonly Id[] {
    const polozky = nove.map((n): Polozka => ({ ...n, id: noveId(this.priestor.p.teraz()), odskrtnute: false, pridal: kto }))
    this.#zmen(zoznam, (p) => [...p, ...polozky])
    return polozky.map((x) => x.id)
  }

  pridajPolozky(zoznam: Id, polozky: readonly NovaPolozka[], _zdroj?: string): Promise<Vratitelne> {
    return this.priestor.p.zapis(() => {
      const nove = new Set(this.vloz(zoznam, polozky))
      return this.priestor.p.vratitelne(() => this.#zmen(zoznam, (p) => p.filter((x) => !nove.has(x.id))))
    })
  }

  upravPolozku(zoznam: Id, polozka: Id, zmena: ZmenaPolozky): Promise<void> {
    return this.#zmenJednu(zoznam, polozka, (x) => ({ ...x, ...polia<Polozka>(zmena) }))
  }

  async prispejNaPolozku(zoznam: Id, polozka: Id, z: ZReceptov, jednotka?: Jednotka): Promise<Vratitelne> {
    const pred = this.polozkyZoznamu(zoznam).nahliadni().find((x) => x.id === polozka)
    const nastav = (m: Pick<Polozka, 'mnozstvo' | 'jednotka' | 'z_receptov'>) => this.#zmenJednu(zoznam, polozka, (x) => ({ ...x, mnozstvo: m.mnozstvo, jednotka: m.jednotka, z_receptov: m.z_receptov }))
    await nastav(pred ? mnozstvoPolozky(pridajPrispevky(kolkoPolozky(pred), z, jednotka)) : {})
    return this.priestor.p.vratitelne(() => nastav(pred!))
  }
  spojPolozky(zoznam: Id, polozka: Id, ostatne: readonly Id[]): Promise<void> {
    return this.priestor.p.zapis(() => {
      const rovnake = this.polozkyZoznamu(zoznam).nahliadni().filter((x) => x.id === polozka || ostatne.includes(x.id))
      const zReceptov = rovnake.filter((x) => x.z_receptov)
      this.#zmen(zoznam, (p) => p.filter((x) => x.id === polozka || !ostatne.includes(x.id)).map((x) => (x.id === polozka ? { ...x, ...(zReceptov.length > 1 ? spojMnozstva(zReceptov) : {}), poznamka: spojPoznamky(rovnake.map((y) => y.poznamka)) } : x)))
    })
  }

  vObchode(): () => void {
    return () => {}
  }
  odskrtni(zoznam: Id, polozka: Id, odskrtnute: boolean): Promise<void> {
    return this.#zmenJednu(zoznam, polozka, (x) => ({
      ...x,
      odskrtnute,
      odskrtol: odskrtnute ? this.priestor.ja : undefined,
      odskrtnute_kedy: odskrtnute ? this.priestor.p.teraz() : undefined,
    }))
  }

  beriem(zoznam: Id, polozka: Id, beriem: boolean): Promise<void> {
    return this.#zmenJednu(zoznam, polozka, (x) => ({ ...x, beriem: beriem ? this.priestor.ja : undefined }))
  }

  presunPolozku(zoznam: Id, polozka: Id, pred?: Id): Promise<void> {
    return this.priestor.p.zapis(() =>
      this.#zmen(zoznam, (p) => {
        const x = p.find((y) => y.id === polozka)
        if (x === undefined) throw new Chyba('nenajdene')
        if (pred === polozka) return p
        const ostatne = p.filter((y) => y.id !== polozka)
        const i = pred === undefined ? -1 : ostatne.findIndex((y) => y.id === pred)
        ostatne.splice(i < 0 ? ostatne.length : i, 0, x)
        return ostatne
      }),
    )
  }

  #odstran(zoznam: Id, ktore: (x: Polozka) => boolean): Promise<Vratitelne> {
    return this.priestor.p.zapis(() => {
      const pred = this.polozkyZoznamu(zoznam).nahliadni()
      const zmazane = pred.map((x, i) => ({ x, i })).filter(({ x }) => ktore(x))
      this.#zmen(zoznam, (p) => p.filter((x) => !ktore(x)))
      return this.priestor.p.vratitelne(() =>
        this.#zmen(zoznam, (p) => {
          const v = [...p]
          for (const { x, i } of zmazane) v.splice(Math.min(i, v.length), 0, x)
          return v
        }),
      )
    })
  }

  zmazPolozku(zoznam: Id, polozka: Id): Promise<Vratitelne> {
    return this.#odstran(zoznam, (x) => x.id === polozka)
  }
  zmazOdskrtnute(zoznam: Id): Promise<Vratitelne> {
    return this.#odstran(zoznam, (x) => x.odskrtnute)
  }
  zapamataj(nazov: string, pamat: PamatPolozky): Promise<void> {
    return this.priestor.p.zapis(() => this.pamat.nastav(new Map(this.pamat.nahliadni()).set(nazov, pamat)))
  }
}

// ───────────────────────── Priestor ─────────────────────────

class PriestorNahrady implements Priestor {
  readonly info: Hodnota<InfoPriestoru>
  readonly poznamky: PoznamkyNahrady
  readonly zoznamy: ZoznamyNahrady
  readonly pripomienky: PripomienkyNahrady
  readonly terminy: TerminyNahrady
  readonly recepty: ReceptyNahrady
  readonly rozpocty: RozpoctyNahrady
  readonly nastenky: NastenkyNahrady
  readonly zahrada: ZahradaNahrady
  readonly mojiLudia: LudiaNahrady | undefined
  readonly mojeNapady: NapadyNahrady | undefined
  readonly id: IdPriestoru

  constructor(readonly jadro: JadroNahrady, readonly p: Prostredie, info: InfoPriestoru, readonly ja: IdClena) {
    this.id = info.id
    this.info = new Hodnota(info, true)
    this.poznamky = new PoznamkyNahrady(this)
    this.zoznamy = new ZoznamyNahrady(this)
    this.pripomienky = new PripomienkyNahrady(p, this, (x) => jadro.priestorNahrady(x).pripomienky)
    this.terminy = new TerminyNahrady(p, this, (x) => jadro.priestorNahrady(x).terminy)
    this.recepty = new ReceptyNahrady(p, this, (x) => jadro.priestorNahrady(x).recepty)
    const okruh = info.druh === 'sukromny' ? 'vsetci' : 'dospeli'
    this.rozpocty = new RozpoctyNahrady(p, this, okruh, () => this.info.nahliadni().okruhy.includes(okruh), (x) => jadro.priestorNahrady(x).rozpocty)
    this.nastenky = new NastenkyNahrady(p, this, (x) => jadro.priestorNahrady(x).nastenky)
    this.zahrada = new ZahradaNahrady(p, ja)
    this.mojiLudia = info.druh === 'sukromny' ? new LudiaNahrady(p, this) : undefined
    this.mojeNapady = info.druh === 'sukromny' ? new NapadyNahrady(p, this) : undefined
  }

  overOkruh(okruh: Okruh): void {
    if (!this.info.nahliadni().okruhy.includes(okruh)) throw new Chyba('bez_prava')
  }

  get ludia(): LudiaNahrady {
    if (this.mojiLudia === undefined) throw esteNieJe('Dôležité dni v rodine')
    return this.mojiLudia
  }
  get napady(): NapadyNahrady {
    if (this.mojeNapady === undefined) throw esteNieJe('Nápady v rodine')
    return this.mojeNapady
  }
  get zdravie(): never {
    throw esteNieJe('Zdravie')
  }
}

// ───────────────────────── Jadro ─────────────────────────

interface JadroNahrady extends Jadro {
  priestorNahrady(id: IdPriestoru): PriestorNahrady
}

const PREDVOLENE_NASTAVENIA: NastaveniaUctu = {
  mena: 'EUR',
  tiche_hodiny: [{ od: '22:00', do: '07:00', dni: [1, 2, 3, 4, 5, 6, 7] }],
  pamatas_si: true,
  rezim_fotiek: 'vyvazene',
  tyzdenny_prehlad: { den: 7, cas: '18:00' },
  skryt_text_upozorneni: false,
  kroky_narodenin: [14, 1, 0],
  kroky_menin: [0],
  moduly: {},
  uvody: {},
}

function vytvorJadro(p: Prostredie, s: { ukazka: boolean; rodina: boolean; spolocne?: boolean; autor?: boolean }): JadroNahrady {
  const odkazy = odkazyNahrady(p, { ukazka: s.ukazka, autor: s.autor === true })
  const JA = 'clen-mama'
  const DRUHY = 'clen-otec'
  const teraz = p.teraz()
  const HODINA = 3_600_000

  const profil = new Hodnota<Profil>({ meno: s.ukazka ? 'Mama' : '', farba: 2 }, true)
  const ochrana = new Hodnota<StavOchrany>({ ucet: 1 }, true)
  const zariadenia = new Hodnota<readonly Zariadenie[]>(
    [
      { id: 'zar-1', nazov: p.nazovZariadenia, platforma: p.platforma, pridane: teraz - 40 * 24 * HODINA, totoZariadenie: true, poznaOchranu2: true },
      ...(s.ukazka
        ? [{ id: 'zar-2', nazov: 'Telefón', platforma: 'android' as const, pridane: teraz - 12 * 24 * HODINA, totoZariadenie: false, poznaOchranu2: false, naposledyVidene: teraz - 2 * HODINA }]
        : []),
    ],
    true,
  )
  const clenovia = new Hodnota<readonly Clen[]>([], true)
  const kodOdlozeny = new Hodnota(false, true)
  let kod = ZACHRANNY_KOD_NAHRADY
  const nastavenia = new Hodnota<NastaveniaUctu>(PREDVOLENE_NASTAVENIA, true)
  const nastaveniaZariadenia = new Map<string, Hodnota<unknown>>()
  const synchronizacia = new Hodnota<StavSynchronizacie>(
    {
      stav: 'synchronizovane',
      caka: 0,
      cakajucePrilohy: 0,
      naposledy: teraz,
      nezobrazitelneZmeny: false,
      plne: false,
      fotkyBezMiesta: 0,
      prilohyNaServeri: false,
      cakaNaKluc: false,
    },
    true,
  )
  const predzvesti = new Hodnota<readonly Predzvest[]>([], true)
  const fotky = new Map<string, { info: Hodnota<Priloha | undefined>; obsah: Blob; nahlad: Blob }>()
  const priestory = new Hodnota<readonly PriestorNahrady[]>([], true)
  const rodinny = new Hodnota<PriestorNahrady | undefined>(undefined, true)

  const ja = (): Clen => {
    const c = clenovia.nahliadni().find((x) => x.somToJa)
    if (c === undefined) throw new Chyba('bez_prava', 'Účet nie je v rodine')
    return c
  }
  const hlavny = (): void => {
    if (ja().rola !== 'hlavny') throw new Chyba('bez_prava')
  }
  const zmenClena = (id: IdClena, zmena: Partial<Clen>): void => {
    if (!clenovia.nahliadni().some((c) => c.id === id)) throw new Chyba('nenajdene')
    clenovia.nastav(clenovia.nahliadni().map((c) => (c.id === id ? { ...c, ...zmena } : c)))
  }
  const poslednyHlavny = (id: IdClena): boolean =>
    clenovia.nahliadni().filter((c) => c.rola === 'hlavny' && c.odobrany === undefined).every((c) => c.id === id)

  const zalozRodinu = (nazov: string): PriestorNahrady => {
    if (rodinny.nahliadni() !== undefined) throw new Chyba('neplatne', 'Účet už v rodine je')
    const r = new PriestorNahrady(jadro, p, { id: 'priestor-rodina', druh: 'rodina', nazov, mojaRola: 'hlavny', okruhy: ['vsetci', 'dospeli'] }, JA)
    clenovia.nastav([{ id: JA, meno: profil.nahliadni().meno, farba: profil.nahliadni().farba, rola: 'hlavny', pridany: p.teraz(), somToJa: true }])
    priestory.nastav([...priestory.nahliadni(), r])
    rodinny.nastav(r)
    return r
  }
  const zrusRodinu = (): void => {
    const r = rodinny.nahliadni()
    if (r === undefined) throw new Chyba('nenajdene')
    rodinny.nastav(undefined)
    clenovia.nastav([])
    priestory.nastav(priestory.nahliadni().filter((x) => x !== r))
  }

  const jadro: JadroNahrady = {
    verziaRozhrania: 2,
    ucet: {
      profil,
      upravProfil: (zmena) =>
        p.zapis(() => {
          profil.nastav({ ...profil.nahliadni(), ...zmena })
          if (rodinny.nahliadni() !== undefined) zmenClena(JA, zmena)
        }),
      zariadenia,
      ochrana,
      prejdiNaOchranu2: () => p.zapis(() => ochrana.nastav({ ucet: 2, ...(rodinny.nahliadni() === undefined ? {} : { rodina: { ochrana: 1, cakaNa: ['clen-otec'] } }) })),
      premenujZariadenie: (id, nazov) =>
        p.zapis(() => zariadenia.nastav(zariadenia.nahliadni().map((z) => (z.id === id ? { ...z, nazov } : z)))),
      zablokujZariadenie: (id) =>
        p.zapis(() => zariadenia.nastav(zariadenia.nahliadni().map((z) => (z.id === id ? { ...z, zablokovane: p.teraz() } : z)))),
      ukazQr: async (ucel) => {
        await p.pockaj()
        return parovanieNahrady(p, { ukazuje: true, odovzdava: true, ucel, poHotovom: (rola) => poParovani(ucel, rola) })
      },
      prijmiQr: async (text, ucel) => {
        await p.pockaj()
        overQr(text, ucel)
        return parovanieNahrady(p, { ukazuje: false, odovzdava: true, ucel, poHotovom: (rola) => poParovani(ucel, rola) })
      },
      pripojInam: () => {
        if (rodinny.nahliadni() !== undefined) throw new Chyba('bez_prava', 'Najprv treba odísť z rodiny')
        return zaciatokNahrady(p, true)
      },
      zachrannyKod: async () => {
        await p.pockaj()
        return kod
      },
      kodJeOdlozeny: kodOdlozeny,
      potvrdOdlozenieKodu: () => p.zapis(() => kodOdlozeny.nastav(true)),
      novyZachrannyKod: () =>
        p.zapis(() => {
          kod = [...ZACHRANNY_KOD_NAHRADY.replaceAll('-', '')].reverse().join('').replace(/(.{4})(?=.)/gu, '$1-')
          kodOdlozeny.nastav(false)
          return kod
        }),
      zmazUcet: () =>
        p.zapis(() => {
          if (rodinny.nahliadni() !== undefined && poslednyHlavny(JA) && clenovia.nahliadni().filter((c) => !c.odobrany).length > 1) {
            throw new Chyba('bez_prava', 'Posledný hlavný účet musí najprv odovzdať rolu')
          }
        }),
    },
    sukromny: undefined,
    rodina: {
      priestor: rodinny,
      clenovia,
      ja: odvodene(clenovia, (c) => c.find((x) => x.somToJa)),
      zaloz: (nazov) => p.zapis(() => zalozRodinu(nazov)),
      premenuj: (nazov) =>
        p.zapis(() => {
          const r = rodinny.nahliadni()
          if (r === undefined) throw new Chyba('nenajdene')
          r.info.nastav({ ...r.info.nahliadni(), nazov })
        }),
      upravClena: (id, { zviera, ...zmena }) =>
        p.zapis(() => {
          if (typeof zviera === 'string' && !jeMenoSymbolu(zviera)) throw new Chyba('neplatne', 'zviera')
          zmenClena(id, zmena)
          if (zviera !== undefined) clenovia.nastav(clenovia.nahliadni().map(({ zviera: stare, ...c }) => (c.id === id ? (zviera === null ? c : { ...c, zviera }) : stare === undefined ? c : { ...c, zviera: stare })))
          if (id === JA) profil.nastav({ ...profil.nahliadni(), ...zmena })
        }),
      zmenRolu: (id, rola) =>
        p.zapis(() => {
          hlavny()
          if (rola !== 'hlavny' && poslednyHlavny(id)) throw new Chyba('bez_prava', 'Posledný hlavný účet sa znížiť nedá')
          zmenClena(id, { rola })
        }),
      odober: (id) =>
        p.zapis(() => {
          hlavny()
          if (poslednyHlavny(id)) throw new Chyba('bez_prava')
          zmenClena(id, { odobrany: p.teraz() })
        }),
      opusti: () =>
        p.zapis(() => {
          if (poslednyHlavny(JA) && clenovia.nahliadni().filter((c) => !c.odobrany).length > 1) throw new Chyba('bez_prava')
          zrusRodinu()
        }),
      zmazRodinu: () =>
        p.zapis(() => {
          if (clenovia.nahliadni().filter((c) => !c.odobrany).length > 1) throw new Chyba('bez_prava')
          zrusRodinu()
        }),
    },
    priestory,
    priestor: (id) => priestory.nahliadni().find((x) => x.id === id),
    priestorNahrady(id) {
      const x = priestory.nahliadni().find((y) => y.id === id)
      if (x === undefined) throw new Chyba('nenajdene')
      return x
    },
    ja: () => JA,
    prilohy: {
      uloz: (obsah, nahlad, vlastnik, rozmery) =>
        p.zapis(() => {
          if (obsah.size > 1_000_000) throw new Chyba('plne')
          if (vlastnik.druh !== 'poznamka' && vlastnik.druh !== 'recept') throw esteNieJe('Fotky mimo poznámok a receptov')
          const { poznamky, recepty } = jadro.priestorNahrady(vlastnik.priestor)
          const sklad: Sklad<Poznamka> | Sklad<Recept> = vlastnik.druh === 'recept' ? recepty.sklad : poznamky.sklad
          const { prilohy } = sklad.najdi(vlastnik.id)
          const info: Priloha = { id: noveId(), mime: obsah.type, bajty: obsah.size, nahrate: false, originalTu: true, zdielana: nahlad.size > 0, preVsetkych: nahlad.size > 0, zariadenie: 'zar-1', ...rozmery }
          fotky.set(info.id, { info: new Hodnota<Priloha | undefined>(info, true), obsah, nahlad })
          sklad.zmen(vlastnik.id, { prilohy: [...prilohy, info.id] })
          return info
        }),
      zdielaj: (id, nahlad) =>
        p.zapis(() => {
          const f = fotky.get(id)
          if (f === undefined) throw new Chyba('nenajdene')
          fotky.set(id, { ...f, nahlad })
          f.info.nastav({ ...f.info.nahliadni()!, zdielana: true, preVsetkych: true })
        }),
      miesto: () => {
        const pouzite = [...fotky.values()].reduce((n, f) => n + f.nahlad.size, 0)
        return { pocet: fotky.size, pouzite, najviac: 2_500_000, volne: Math.max(0, 2_500_000 - pouzite) }
      },
      otoc: (id) =>
        p.zapis(() => {
          const i = fotky.get(id)?.info
          const { otocenie = 0, ...stara } = i?.nahliadni() ?? {}
          const nove = (otocenie + 90) % 360
          i?.nastav({ ...(stara as Priloha), ...(nove === 0 ? {} : { otocenie: nove as 90 }) })
        }),
      info: (id) => fotky.get(id)?.info ?? new Hodnota<Priloha | undefined>(undefined, true),
      nahlad: async (id) => fotky.get(id)?.nahlad,
      obsah: async (id) => fotky.get(id)?.obsah,
      zmaz: (id) =>
        p.zapis(() => {
          fotky.get(id)?.info.nastav(undefined)
          fotky.delete(id)
          for (const x of priestory.nahliadni()) {
            for (const sklad of [x.poznamky.sklad, x.recepty.sklad] as (Sklad<Poznamka> | Sklad<Recept>)[]) {
              for (const z of [...sklad.mapa.values()]) if (z.prilohy.includes(id)) sklad.zmen(z.id, { prilohy: z.prilohy.filter((y) => y !== id) })
            }
          }
        }),
    },
    synchronizacia: {
      stav: synchronizacia,
      teraz: () => {
        const stav = synchronizacia.nahliadni()
        synchronizacia.nastav({ ...stav, stav: 'synchronizuje' })
        void p.pockaj(p.oneskorenie * 4).then(() => synchronizacia.nastav({ ...stav, stav: stav.stav === 'offline' ? 'offline' : 'synchronizovane', naposledy: p.teraz() }))
      },
      odosli: () => {},
      cerstvost: () => new Hodnota({ aktualne: true, caka: [] }, true),
      predzvesti,
      dotiahni: async () => true,
      predPozadim: () => p.pockaj(),
      udalosti: (prijemca) => {
        p.udalosti.add(prijemca)
        return () => p.udalosti.delete(prijemca)
      },
    },
    hladanie: {
      hladaj: async (dotaz, filter) => {
        await p.pockaj()
        return hladajVNahrade(priestory.nahliadni(), dotaz, filter)
      },
      priprav: async () => {},
      podobnePoznamky: async (text, najviac) => {
        await p.pockaj()
        const slova = new Set(normalizujNazov(text).split(/[^\p{L}\p{N}]+/u).filter((x) => x.length > 2))
        const skore = priestory.nahliadni().flatMap((x) =>
          [...x.poznamky.sklad.mapa.values()]
            .filter((z) => z.zmazane === undefined)
            .map((z) => {
              const celok = normalizujNazov(`${z.nazov} ${x.poznamky.textTela(z.id)}`)
              return { z, s: [...slova].filter((w) => celok.includes(w)).length }
            }),
        )
        return skore.filter((x) => x.s > 0).sort((a, b) => b.s - a.s).slice(0, najviac).map((x) => x.z)
      },
    },
    nastavenia: {
      ucet: nastavenia,
      upravUcet: (zmena) =>
        p.zapis(() => {
          const v: Record<string, unknown> = { ...nastavenia.nahliadni() }
          for (const [k, h] of Object.entries(zmena)) {
            if (h !== undefined) v[k] = h === null ? PREDVOLENE_NASTAVENIA[k as keyof NastaveniaUctu] : h
          }
          nastavenia.nastav(v as unknown as NastaveniaUctu)
        }),
      nastavModul: (modul, zapnuty) =>
        p.zapis(() => nastavenia.nastav({ ...nastavenia.nahliadni(), moduly: { ...nastavenia.nahliadni().moduly, [modul]: zapnuty } })),
      oznacUvod: (modul) =>
        p.zapis(() => nastavenia.nastav({ ...nastavenia.nahliadni(), uvody: { ...nastavenia.nahliadni().uvody, [modul]: true } })),
      zariadenie: <T>(kluc: string, predvolene: T) => {
        let h = nastaveniaZariadenia.get(kluc)
        if (h === undefined) {
          h = new Hodnota<unknown>(predvolene, true)
          nastaveniaZariadenia.set(kluc, h)
        }
        return h as Hodnota<T>
      },
      nacitajZariadenie: async <T>(kluc: string, predvolene: T) => (nastaveniaZariadenia.get(kluc)?.hodnota() ?? predvolene) as T,
      nastavZariadenie: (kluc, hodnota) =>
        p.zapis(() => {
          const h = nastaveniaZariadenia.get(kluc)
          if (h === undefined) nastaveniaZariadenia.set(kluc, new Hodnota<unknown>(hodnota, true))
          else h.nastav(hodnota)
        }),
    },
    upozornenia: new UpozorneniaZariadenia({ teraz: p.teraz, ja: () => JA, priestory, nastavenia, nacitaj: async () => ({}), uloz: () => p.pockaj(),
      // Náhrada nemá server, preto upozornenia do zavretej aplikácie nesľubuje.
      dorucovanie: { teraz: p.teraz, toto: '', spolocne: false, kluc: new Uint8Array(32), zariadenia: () => ({ vsetky: [], odpojene: new Set() }), zapis: async () => {}, posli: () => false, nacitaj: async () => ({}), uloz: async () => {} },
    }),
    nakup: { nove: new Hodnota<readonly NoveVNakupe[]>([], true), videne: () => p.pockaj(), zbadane: () => {} },
    pridelene: { zbadane: () => {} },
    zaloha: {
      exportuj: async () => {
        await p.pockaj(p.oneskorenie * 5)
        const data = priestory.nahliadni().map((x) => ({
          priestor: x.info.nahliadni(),
          poznamky: [...x.poznamky.sklad.mapa.values()].map((z) => ({ ...z, text: x.poznamky.textTela(z.id) })),
          zoznamy: [...x.zoznamy.hlavicky.sklad.mapa.values()].map((z) => ({ ...z, polozky: x.zoznamy.polozkyZoznamu(z.id).nahliadni() })),
        }))
        return new Blob([JSON.stringify(data, undefined, 2)], { type: 'application/zip' })
      },
      automatickaZaloha: () => jadro.zaloha.exportuj(),
      importuj: async () => {
        await p.pockaj(p.oneskorenie * 5)
        return { pridane: 0, preskocene: 0, chyby: ['Náhrada jadra súbor nečíta'] }
      },
    },
    odkazy,
    zmazMiestne: async (id) => {
      await p.pockaj()
      if (rodinny.nahliadni()?.id === id) zrusRodinu()
      else throw new Chyba('neplatne', 'Priestor nie je zmazaný')
    },
    zatvor: () => p.pockaj(),
  }

  const poParovani = (ucel: UcelParovania, rola: 'hlavny' | 'dospely' | 'dieta' | 'zariadenie'): void => {
    if (ucel === 'zariadenie') {
      const z: Zariadenie = { id: `zar-${zariadenia.nahliadni().length + 1}`, nazov: 'Nové zariadenie', platforma: 'android', pridane: p.teraz(), totoZariadenie: false, poznaOchranu2: true, naposledyVidene: p.teraz() }
      zariadenia.nastav([...zariadenia.nahliadni(), z])
      p.oznam({ druh: 'nove_zariadenie', zariadenie: z })
    } else {
      const c: Clen = { id: `clen-${clenovia.nahliadni().length + 1}`, meno: 'Nový člen', farba: clenovia.nahliadni().length % 8, rola, pridany: p.teraz(), somToJa: false }
      clenovia.nastav([...clenovia.nahliadni(), c])
      p.oznam({ druh: 'novy_clen', clen: c })
    }
  }

  const sukromny = new PriestorNahrady(jadro, p, { id: 'priestor-sukromny', druh: 'sukromny', nazov: '', mojaRola: 'hlavny', okruhy: ['vsetci'] }, JA)
  ;(jadro as { sukromny: Priestor | undefined }).sukromny = sukromny
  priestory.nastav([sukromny])

  if (s.rodina) {
    const r = zalozRodinu('Naša rodina')
    clenovia.nastav([
      { ...ja(), pridany: teraz - 30 * 24 * HODINA },
      { id: DRUHY, meno: 'Otec', farba: 5, rola: 'dospely', pridany: teraz - 29 * 24 * HODINA, somToJa: false },
      { id: 'clen-dieta', meno: 'Dieťa', farba: 7, rola: 'dieta', pridany: teraz - 20 * 24 * HODINA, somToJa: false },
    ])
    if (s.ukazka) {
      naplnRodinu(r, DRUHY, teraz)
      naplnPripomienkyRodiny(r, JA, DRUHY, teraz)
      naplnRecepty(r.recepty, DRUHY, teraz)
      naplnRozpocet(r.rozpocty.rozpocet, teraz, [JA, DRUHY])
    }
  }
  if (s.ukazka) {
    naplnSukromny(sukromny, teraz)
    naplnPripomienky(sukromny, teraz)
    naplnLudi(sukromny.ludia, teraz)
    naplnNapady(sukromny.napady, teraz)
  }
  if (s.spolocne === true) {
    // Tablet v kuchyni: žiadny vlastný priestor a z rodiny len to, čo je pre všetkých.
    ;(jadro as { sukromny: Priestor | undefined }).sukromny = undefined
    const r = rodinny.nahliadni()!
    r.info.nastav({ ...r.info.nahliadni(), mojaRola: 'zariadenie', okruhy: ['vsetci'] })
    for (const z of [...r.poznamky.sklad.mapa.values()]) if (z.okruh === 'dospeli') r.poznamky.sklad.zmen(z.id, { zmazane: teraz - 40 * 24 * HODINA })
    priestory.nastav([r])
    zmenClena(DRUHY, { rola: 'hlavny' })
    zmenClena(JA, { meno: 'Kuchyňa', rola: 'zariadenie', farba: 4 })
    profil.nastav({ meno: 'Kuchyňa', farba: 4 })
  }

  OVLADANIA.set(jadro, {
    nastavPredzvesti: (x) => predzvesti.nastav(x),
    nastavStav: (zmena) => synchronizacia.nastav({ ...synchronizacia.nahliadni(), ...zmena }),
    oznam: (u) => p.oznam(u),
    polozkaOdDruhehoClena: (nazov) => {
      const r = rodinny.nahliadni()
      if (r === undefined) throw new Chyba('nenajdene')
      r.zoznamy.vloz(r.zoznamy.predvoleny.nahliadni(), [{ nazov }], DRUHY)
    },
    zmenaPoznamkyZInehoZariadenia: (id, text) => {
      const x = priestory.nahliadni().find((y) => y.poznamky.sklad.mapa.has(id))
      if (x === undefined) throw new Chyba('nenajdene')
      x.poznamky.zInehoZariadenia(id, (d) => void doplnTelo(d, text, 'koniec'))
    },
    pokazZapis: (k) => {
      p.chybaZapisu = k
    },
    odkazy: odkazy.ovladanie,
    pripomienky: ovladaniePripomienok(() => rodinny.nahliadni()!, p, DRUHY),
  })
  return jadro
}

// ───────────────────────── Ukážkové dáta ─────────────────────────

const HODINA = 3_600_000

function naplnSukromny(x: PriestorNahrady, teraz: Cas): void {
  const p = x.poznamky
  const skola = p.stitky.novy({ nazov: 'dôležité', farba: 0 })
  p.stitky.sklad.uloz(skola)
  const a = p.vloz({ nazov: 'Zalievanie kvetov', text: 'fikus: raz za týždeň\nkaktus: raz za mesiac', zosit: 'zosit-domov' }, 'vsetci', teraz - 20 * 24 * HODINA)
  p.sklad.mapa.set(a.id, { ...a, pripnuta: true })
  p.vloz(
    {
      nazov: 'Triedna schôdzka',
      text: '# Program\n- výlet v máji\n- triedny fond\n\n# Zobrať\n- [ ] prezenčku\n- [x] pozvánky\n- [ ] kľúč od učebne',
      stitky: [skola.id],
      farba: 3,
    },
    'vsetci',
    teraz - 26 * HODINA,
  )
  p.vloz({ nazov: '', text: 'Opýtať sa v knižnici na nové detektívky', zdroj: 'hlas' }, 'vsetci', teraz - 3 * HODINA)
  p.vloz({ nazov: 'Dlhá poznámka na skúšku posúvania', text: Array.from({ length: 80 }, (_, i) => `${i + 1}. riadok s textom, na ktorom sa dá skúsiť posúvanie a hľadanie.`).join('\n') }, 'vsetci', teraz - 9 * 24 * HODINA)
  const stara = p.vloz({ nazov: 'Starý zoznam vecí na výlet', text: 'spacák\nbaterka\nplášť do dažďa' }, 'vsetci', teraz - 15 * 24 * HODINA)
  p.sklad.mapa.set(stara.id, { ...stara, zmazane: teraz - 2 * 24 * HODINA })
  const z = x.zoznamy
  z.vloz(z.predvoleny.nahliadni(), [{ nazov: 'Darčekový papier' }, { nazov: 'Známky', mnozstvo: '4', jednotka: 'ks' }])
}

function naplnRodinu(x: PriestorNahrady, druhy: IdClena, teraz: Cas): void {
  const z = x.zoznamy
  const nakup = z.predvoleny.nahliadni()
  const ids = z.vloz(nakup, [
    { nazov: 'Chlieb', mnozstvo: '1', jednotka: 'ks' },
    { nazov: 'Mlieko', mnozstvo: '2', jednotka: 'l' },
    { nazov: 'Jablká', mnozstvo: '1.5', jednotka: 'kg', poznamka: 'radšej červené' },
    { nazov: 'Žiarovky', mnozstvo: '2', jednotka: 'ks', poznamka: 'závit E27' },
  ])
  z.vloz(nakup, [{ nazov: 'Maslo', mnozstvo: '250', jednotka: 'g' }, { nazov: 'Vianočné pečivo' }], druhy)
  z.nastavPolozky(
    nakup,
    z.polozkyZoznamu(nakup).nahliadni().map((y) =>
      y.id === ids[0] ? { ...y, odskrtnute: true, odskrtol: druhy, odskrtnute_kedy: teraz - HODINA } : y.id === ids[2] ? { ...y, beriem: druhy } : y,
    ),
  )
  const drogeria = z.hlavicky.novy({ nazov: 'Drogéria', triedenie: 'abeceda' })
  z.hlavicky.sklad.uloz({ ...drogeria, komu: x.ja, pridelil: druhy, pridelene: teraz - 5 * HODINA })
  z.vloz(drogeria.id, [{ nazov: 'Prací prášok' }, { nazov: 'Zubná pasta', mnozstvo: '2', jednotka: 'ks' }], druhy)
  z.kategorie.sklad.uloz(z.kategorie.novy({ nazov: 'Pre psa', ikona: 'labka', poradie: poradieMedzi() }))
  z.obchody.sklad.uloz(z.obchody.novy({ nazov: 'Potraviny na rohu', poradie_kategorii: [] }))

  const p = x.poznamky
  p.vloz({ nazov: 'Kto kedy odváža deti', text: 'pondelok: mama\nutorok: otec\nstreda: mama', zosit: 'zosit-domov' }, 'vsetci', teraz - 4 * 24 * HODINA)
  p.vloz({ nazov: 'Darčeky pre deti', text: 'Len pre dospelých – deti túto poznámku nevidia.', zosit: 'zosit-domov' }, 'dospeli', teraz - 6 * 24 * HODINA)
}

// ───────────────────────── Hľadanie ─────────────────────────

function hladajVNahrade(priestory: readonly PriestorNahrady[], dotaz: string, filter: FilterHladania = {}): readonly VysledokHladania[] {
  const slova = slovaTextu(dotaz)
  if (slova.length === 0) return []
  const vysledky: VysledokHladania[] = []
  const skus = (zaklad: Omit<VysledokHladania, 'uryvok' | 'zhody'>, celok: string): void => {
    const holy = holyText(celok)
    const miesta = slova.map((x) => presnaZhoda(holy, x) ?? zhodaKorena(holy, x)).filter((x) => x !== undefined)
    if (miesta.length === slova.length) vysledky.push({ ...zaklad, ...uryvokOkolo(celok, miesta) })
  }
  const chcem = (d: DruhVysledku): boolean => filter.druhy === undefined || filter.druhy.includes(d)
  for (const x of priestory) {
    if (filter.priestor !== undefined && x.id !== filter.priestor) continue
    if (chcem('poznamka')) {
      for (const z of x.poznamky.sklad.mapa.values()) {
        if (z.zmazane !== undefined || (filter.zosit !== undefined && z.zosit !== filter.zosit)) continue
        if (filter.stitok !== undefined && !z.stitky.includes(filter.stitok)) continue
        if (filter.od !== undefined && z.upravene < filter.od) continue
        if (filter.maPrilohu === true && z.prilohy.length === 0) continue
        skus({ druh: 'poznamka', id: z.id, priestor: x.id, nazov: z.nazov, upravene: z.upravene }, `${z.nazov}\n${x.poznamky.textTela(z.id)}`.trim())
      }
    }
    if (filter.zosit !== undefined || filter.stitok !== undefined || filter.maPrilohu === true) continue
    for (const z of x.zoznamy.hlavicky.sklad.mapa.values()) {
      if (z.zmazane !== undefined) continue
      if (chcem('zoznam')) skus({ druh: 'zoznam', id: z.id, priestor: x.id, nazov: z.nazov, upravene: z.upravene }, z.nazov)
      if (chcem('polozka')) {
        for (const y of x.zoznamy.polozkyZoznamu(z.id).nahliadni()) {
          skus({ druh: 'polozka', id: y.id, rodic: z.id, priestor: x.id, nazov: y.nazov, upravene: z.upravene }, y.nazov)
        }
      }
    }
    for (const [druh, k] of [['pripomienka', x.pripomienky], ['termin', x.terminy]] as const) {
      if (chcem(druh)) for (const z of k.sklad.mapa.values()) if (z.zmazane === undefined) skus({ druh, id: z.id, priestor: x.id, nazov: z.nazov, upravene: z.upravene }, z.nazov)
    }
  }
  return vysledky.sort((a, b) => b.upravene - a.upravene).slice(0, filter.najviac ?? 50)
}

// ───────────────────────── Párovanie a začiatok ─────────────────────────

function overQr(text: string, ucel: UcelParovania): void {
  if (!text.startsWith('PN1:')) throw new Chyba('neplatne', 'Toto nie je kód Poznámkovníka')
  if (text.startsWith('PN1:nahrada-') && !text.endsWith(ucel)) throw new Chyba('neplatne', 'Kód je na iný účel')
}

function parovanieNahrady(
  p: Prostredie,
  m: {
    ukazuje: boolean
    /** Táto strana odovzdáva kľúče (starý telefón, hlavný účet). */
    odovzdava: boolean
    ucel: UcelParovania
    zluci?: boolean
    poHotovom: (rola: 'hlavny' | 'dospely' | 'dieta' | 'zariadenie') => void
  },
): Parovanie {
  const stav = new Hodnota<StavParovania>({ krok: 'caka_na_druhu_stranu' }, true)
  let pokusy = 0
  const skoncene = (): boolean => ['hotovo', 'zlyhalo'].includes(stav.nahliadni().krok)
  const plati_do = p.teraz() + 5 * 60_000
  const vyprsanie = setTimeout(() => {
    if (!skoncene()) stav.nastav({ krok: 'zlyhalo', kod: 'vyprsane' })
  }, 5 * 60_000)
  ;(vyprsanie as { unref?: () => void }).unref?.()
  void p.pockaj(p.oneskorenie * 12).then(() => {
    if (skoncene()) return
    stav.nastav({
      krok: 'caka_na_potvrdenie',
      popis: m.odovzdava ? (m.ucel === 'clen' ? 'Nový člen' : 'Nové zariadenie') : m.ucel === 'clen' ? 'Naša rodina' : 'Mama',
      ...(m.odovzdava ? {} : { kontrolnyKod: KOD_NAHRADY }),
      ...(m.odovzdava ? { odovzdava: m.ucel === 'clen' ? ('rodinu' as const) : ('cely_ucet' as const) } : {}),
      ...(m.odovzdava && m.ucel === 'clen' ? { navrhovanaRola: 'dospely' as const } : {}),
      ...(m.zluci === true ? { zluciDoterajsiUcet: true } : {}),
    })
  })
  return {
    qr: m.ukazuje ? `PN1:nahrada-${m.ucel}` : undefined,
    plati_do,
    stav,
    potvrd: async (volby = {}) => {
      const s = stav.nahliadni()
      if (s.krok !== 'caka_na_potvrdenie') throw new Chyba('neplatne')
      if (volby.kod?.replace(/\D/gu, '') !== KOD_NAHRADY) {
        pokusy++
        if (pokusy >= 3) stav.nastav({ krok: 'zlyhalo', kod: 'neplatne' })
        throw new Chyba('neplatne', 'Kód nesedí')
      }
      if (m.odovzdava) {
        stav.nastav({ krok: 'caka_na_opisanie', popis: s.popis, kontrolnyKod: KOD_NAHRADY })
        await p.pockaj(p.oneskorenie * 12)
        if (stav.nahliadni().krok !== 'caka_na_opisanie') return
      }
      stav.nastav({ krok: 'prenasa_sa' })
      await p.pockaj(p.oneskorenie * 6)
      if (stav.nahliadni().krok !== 'prenasa_sa') return
      m.poHotovom(volby.rola ?? 'dospely')
      stav.nastav({ krok: 'hotovo' })
    },
    zrus: async () => {
      if (!skoncene()) stav.nastav({ krok: 'zlyhalo', kod: 'zrusene' })
    },
  }
}

function zaciatokNahrady(p: Prostredie, maUcet = false): Zaciatok {
  const pripoj = (ucel: UcelParovania, ukazuje: boolean, spolocne = false): { parovanie: Parovanie; dokoncene: Promise<Jadro> } => {
    let splnene: (j: Jadro) => void = () => {}
    let zlyhalo: (e: unknown) => void = () => {}
    const dokoncene = new Promise<Jadro>((s, z) => {
      splnene = s
      zlyhalo = z
    })
    dokoncene.catch(() => {})
    const parovanie = parovanieNahrady(p, {
      ukazuje,
      odovzdava: false,
      ucel,
      zluci: maUcet,
      poHotovom: () => {
        if (maUcet) p.oznam({ druh: 'ucet_zmeneny' })
        splnene(vytvorJadro(p, { ukazka: true, rodina: true, spolocne }))
      },
    })
    parovanie.stav.subscribe((s) => {
      if (s.krok === 'zlyhalo') zlyhalo(new Chyba(s.kod))
    })
    return { parovanie, dokoncene }
  }
  let rozbehnute: Rozbeh | undefined
  return {
    novyUcet: async () => {
      await p.pockaj()
      return vytvorJadro(p, { ukazka: false, rodina: false })
    },
    rozbehni: async () => {
      await p.pockaj()
      if (rozbehnute !== undefined) return rozbehnute
      const jadro = vytvorJadro(p, { ukazka: false, rodina: false })
      const { nastavenia } = jadro
      return (rozbehnute = { nastavenia, pripravZvysok: () => p.pockaj(p.kniznica), dokonci: async () => jadro })
    },
    ukazQr: async (kto) => {
      await p.pockaj()
      return pripoj(kto.kto === 'moje' ? 'zariadenie' : 'clen', true, kto.kto === 'spolocne')
    },
    prijmiQr: async (text, ucel, kto) => {
      await p.pockaj()
      overQr(text, ucel)
      return pripoj(ucel, false, kto.kto === 'spolocne')
    },
    obnovZKodu: async (kod) => {
      await p.pockaj(p.oneskorenie * 6)
      if (kod.toUpperCase().replace(/[\s-]/gu, '') !== ZACHRANNY_KOD_NAHRADY.replaceAll('-', '')) throw new Chyba('neplatne')
      return vytvorJadro(p, { ukazka: true, rodina: true })
    },
  }
}
