// SPDX-License-Identifier: MPL-2.0
//
// Zloženie jadra: úložisko, dokumenty, priestory, synchronizácia a účet za rozhraním `Jadro`.

import { type Bajty, type CisloOkruhu, type IdHex, maPravoNaOkruh, naB64, type Ochrana, prijemcaOdkazov, rovnakeBajty, type UkonClenstva } from '@poznamkovnik/protokol'
import { LoroDoc } from 'loro-crdt'
import { Chyba } from './chyby'
import { objekt, overVelkost, zoznamTextov } from './dokumenty/polia'
import { chybaVytah, VERZIA_PROJEKCIE } from './dokumenty/projekcie'
import { type Dok, type Kam, SpravcaDokumentov } from './dokumenty/spravca'
import { HladanieJadra } from './moduly/hladanie'
import { DOKUMENT_LUDI } from './moduly/ludia'
import { DOKUMENT_NAPADOV } from './moduly/napady'
import { DOKUMENT_ROZPOCTU } from './moduly/rozpocty'
import { DEN, type KontextPriestoru, OKRUHY } from './moduly/kontext'
import { NastaveniaZariadenia } from './moduly/nastavenia-zariadenia'
import { NovePridelenia } from './moduly/nove-pridelenia'
import { PriestorJadra } from './moduly/priestor'
import { PrilohyJadra } from './moduly/prilohy'
import { ZalohaJadra } from './moduly/zaloha'
import { odkazyJadra, type OdkazyVJadre } from './odkazy'
import { pamatVDatabaze } from './odkazy/moje'
import { jeUcetAutora } from './odkazy/obsah'
import { type UlozeneZaznelo, UpozorneniaZariadenia } from './pripomienky/upozornenia'
import { ZvoncekZariadenia } from './pripomienky/zvoncek'
import { ZvoncekPridelenychZariadenia } from './pripomienky/zvoncek-pridelenych'
import type { OkolieZvonceka } from './pripomienky/zvoncek-servera'
import type { Prostredie } from './prostredie'
import type {
  Cerstvost,
  Predzvest,
  Clen,
  Id,
  IdClena,
  IdPriestoru,
  InfoPriestoru,
  Jadro,
  Nastavenia,
  NastaveniaUctu,
  Priestor,
  Profil,
  Rodina,
  StavOchrany,
  Rola,
  StavSynchronizacie,
  Synchronizacia,
  Ucet,
  UdalostJadra,
  VolbaNakupu,
  Zaciatok,
  Zariadenie,
} from './rozhranie'
import { NASTAVENIE_NAKUPU, NASTAVENIE_PRIDELENYCH, PRIPNUTY_JEDALNICEK } from './rozhranie'
import { overLubovolnuKartu, type Podpisujuci, zakladatelZKarty } from './sifrovanie/karta'
import { idDokumentu, type KluceUctu, nahodneIdDokumentu } from './sifrovanie/kluce'
import { hkdf, nahodne } from './sifrovanie/primitiva'
import { Retaz } from './sifrovanie/retaz'
import { vyrokZablokuj, vyrokZmazPriestor } from './sifrovanie/vyroky'
import { kluceZachrany, kodNaText, novyKod } from './sifrovanie/zachrana'
import { KOD } from './siet/ohlasovanie'
import { trieda } from './siet/planovac'
import { PrijatePredzvesti, spojPredzvesti } from './siet/predzvesti'
import { SynchronizaciaPriestoru } from './siet/priestor'
import { Prijimac } from './siet/prijimac'
import { Hodnota, odvodene } from './sledovane'
import { ClenoviaRodiny } from './ucet/clenovia'
import { UdajeUctu, UlozenieMiestne, UlozenieVDokumente } from './ucet/dokument'
import type { ZaznamKlucenky } from './ucet/klucenka'
import type { ParovanieUctu } from './ucet/pripojenie'
import { StavRodiny } from './ucet/stav-rodiny'
import { Ochrana2 } from './ucet/ochrana'
import { korenZKodu, nahrajZalohu, stavZalohy, zmazZalohu } from './ucet/zachrana'
import { nacitajRodinu, type NoveZariadenie, type TotoZariadenie, ulozRodinu, upracStaryUcet, vyprazdniUschovu } from './ucet/zariadenie'
import type { Databaza, RiadokDokumentu, RiadokPriestoru } from './ulozisko/databaza'
import { USCHOVA } from './ulozisko/uschova'

const SPOJENI_ZA_HODINU = 30
const SPOJENI_ZA_DEN = 200
/** Skrytá stránka na počítači drží spojenie ešte chvíľu; telefón ho zavrie hneď (0006). */
const ZAVRI_PO = 300_000
/** Ako často sa skúša uložiť text, ktorý sa do zariadenia nezmestil. */
const ULOZ_ZNOVA_PO = 30_000
const HODINA = 3_600_000
const OVER_ZALOHU_PO = 7 * DEN
/** Kľúč v `miestne`: upozornenia, ktoré na tomto zariadení už zazneli (0001 §6). */
const ZAZNELO = 'zaznelo'
/** Kľúč v `miestne`: čo o upozorneniach do zavretej aplikácie potvrdil server (0009 B1). */
const DORUCOVANIE = 'dorucovanie'
/** Kľúč v `miestne`: čo je v nákupe nové a čo zo zvonenia ešte treba dokončiť (0019). */
const ZVONCEK_NAKUPU = 'zvoncek'
/** Kľúč v `miestne`: komu som niečo pridelil a ešte mu treba zazvoniť (0022). */
const ZVONCEK_PRIDELENYCH = 'zvoncek-pripomienky'
/** Kľúč v `miestne`: vypol človek na tomto telefóne upozornenia do zavretej aplikácie? */
const TELEFON_VYPNUTY = 'telefon-vypnuty'
/** Dokumenty, z ktorých sa rátajú upozornenia. */
const UPOZORNUJU: readonly string[] = ['pripomienky', 'terminy', DOKUMENT_LUDI, DOKUMENT_NAPADOV, DOKUMENT_ROZPOCTU]

/** Priestor, jeho synchronizácia a pri rodine aj členovia. */
interface Zlozka {
  readonly priestor: PriestorJadra
  readonly sync: SynchronizaciaPriestoru
  readonly prijimac: Prijimac
  readonly stav?: StavRodiny
  readonly clenovia?: ClenoviaRodiny
  readonly cerstvost: Hodnota<Cerstvost>
  readonly predzvesti: PrijatePredzvesti
}

export interface VstupJadra {
  readonly p: Prostredie
  readonly db: Databaza
  readonly z: TotoZariadenie | NoveZariadenie
  /** Uvoľní zámok zariadenia. */
  readonly uvolni: () => void
  readonly parovanie: ParovanieUctu
  /** Nastavenia zariadenia, ak s nimi už niekto pracuje (rozbeh bez knižnice dokumentov). */
  readonly nastavenia?: NastaveniaZariadenia
}

export class JadroImpl implements Jadro {
  readonly verziaRozhrania = 2
  readonly spravca: SpravcaDokumentov
  readonly prilohy: PrilohyJadra
  readonly hladanie: HladanieJadra
  readonly zaloha: ZalohaJadra
  readonly ucet: Ucet
  readonly rodina: Rodina
  readonly nastavenia: Nastavenia
  readonly synchronizacia: Synchronizacia
  readonly odkazy: OdkazyVJadre
  readonly upozornenia: UpozorneniaZariadenia
  readonly nakup: ZvoncekZariadenia
  readonly pridelene: ZvoncekPridelenychZariadenia
  readonly priestory = new Hodnota<readonly PriestorJadra[]>([], true)

  readonly #v: VstupJadra
  readonly #zlozky = new Map<IdHex, Zlozka>()
  #udaje!: UdajeUctu
  #sukromny: Zlozka | undefined
  #rodina: Zlozka | undefined
  #zatvorene = false

  readonly #profil = new Hodnota<Profil>({ meno: '', farba: 0 }, true)
  readonly #zariadenia = new Hodnota<readonly Zariadenie[]>([], true)
  readonly #nastaveniaUctu: Hodnota<NastaveniaUctu>
  readonly #kodOdlozeny = new Hodnota(false, true)
  readonly #clenovia = new Hodnota<readonly Clen[]>([], true)
  readonly #priestorRodiny = new Hodnota<PriestorJadra | undefined>(undefined, true)
  readonly #stavSync: Hodnota<StavSynchronizacie>
  readonly #nastaveniaZariadenia: NastaveniaZariadenia
  readonly #prijemcovia = new Set<(u: UdalostJadra) => void>()
  /** Udalosti, ktoré prišli skôr, než sa ich rozhranie začalo pýtať. */
  #cakajuceUdalosti: UdalostJadra[] = []
  /** Prebiehajúce mazanie zariadenia. */
  #mazanie: Promise<void> | undefined
  readonly #zServera = new Map<IdHex, { naposledy: number; zablokovane?: number }>()
  /** Zariadenia, ktoré už boli ohlásené; `undefined` do prvého spojenia (vtedy sa nehlási nič). */
  #zname: Set<IdHex> | undefined
  readonly #novePridelenia = new NovePridelenia(() => this.#z.ucet.idClena, (u) => this.#udalost(u))
  readonly #spojenia = new Map<IdHex, number[]>()
  #nepripajatDo = 0

  private constructor(v: VstupJadra, jeAutor: boolean) {
    this.#v = v
    this.#ochrana2 = new Ochrana2(v.z)
    this.#nastaveniaZariadenia = v.nastavenia ?? new NastaveniaZariadenia(v.db)
    this.spravca = new SpravcaDokumentov(v.db, {
      zmena: (d) => this.#zmena(d),
      riadok: (r) => this.#riadok(r),
      spinavy: (r, ucely) => {
        const triedy = [...ucely].map((ucel) => trieda(r.druh, ucel))
        this.#zlozky.get(r.priestor)?.sync.spinavy(r.dok, triedy.includes('hned') ? 'hned' : triedy.includes('nakup') ? 'nakup' : 'pokojne')
        if (UPOZORNUJU.includes(r.druh) || (r.druh === 'ucet' && ['nastavenia', 'moduly', 'upozornenia'].some((ucel) => ucely.has(ucel)))) this.upozornenia.server.mojaZmena()
        this.#prepocitajStav()
      },
      chybaObsah: (r) => this.#zlozky.get(r.priestor)?.sync.precitajZnova(r.okruh),
      smieZacatZnova: (r) => {
        const z = this.#zlozky.get(r.priestor)
        return z?.sync.precitaneZnova(r.okruh) === true && (r.druh === DOKUMENT_ROZPOCTU || r.dok === z.priestor.zoznamy.hlavicky.predvolenyKam.dok)
      },
      neulozene: (r) => {
        // Text je len v pamäti a človek už možno nič neurobí; uloženie sa skúša samo, kým sa nepodarí.
        this.#uloz ??= setTimeout(() => {
          this.#uloz = undefined
          if (!this.#zatvorene) void this.spravca.ulozVsetko().catch(() => {})
        }, ULOZ_ZNOVA_PO)
        this.#zlozky.get(r.priestor)?.sync.prehodnot()
        this.#prepocitajStav()
      },
    }, v.p.teraz)
    this.prilohy = new PrilohyJadra({
      spravca: this.spravca,
      kontext: (id) => this.#najdiPriestor(id)?.kontext,
      mojeZariadenie: v.z.kluce.id,
      kvota: (id) => this.#zlozky.get(id)?.sync.riadok.kvota,
      bezMiesta: (id, dok) => this.#zlozky.get(id)?.sync.bezMiesta(dok) === true,
      cakaju: (id, dok) => (this.#zlozky.get(id)?.prijimac.cakajuce(dok).hodnota() ?? 0) > 0,
    })
    this.hladanie = new HladanieJadra(this.spravca, (priestor, id) => this.#zlozky.get(priestor)?.priestor.poznamky.jedna(id).hodnota(), (r) => this.#zlozky.get(r.priestor)?.priestor.vidim(r) === true)
    this.zaloha = new ZalohaJadra(this)
    this.#nastaveniaUctu = new Hodnota<NastaveniaUctu>(new UdajeUctu({ citaj: () => ({}), zmen: async () => {} }, v.p.teraz).nastavenia(), true)
    this.#stavSync = new Hodnota<StavSynchronizacie>(this.#vypocitajStav(), true)
    this.ucet = this.#vytvorUcet()
    this.rodina = this.#vytvorRodinu()
    this.nastavenia = this.#vytvorNastavenia()
    this.synchronizacia = this.#vytvorSynchronizaciu()
    this.upozornenia = new UpozorneniaZariadenia({
      teraz: v.p.teraz,
      ja: () => this.#z.ucet.idClena,
      priestory: this.priestory,
      nastavenia: this.#nastaveniaUctu,
      nacitaj: async () => objekt(await v.db.citaj(['miestne'], (t) => t.daj('miestne', ZAZNELO))) as UlozeneZaznelo,
      uloz: (zaznelo) => v.db.zapis(['miestne'], (t) => t.uloz('miestne', zaznelo, ZAZNELO)),
      dorucovanie: {
        teraz: () => v.p.teraz() + (this.#sukromny?.sync.posunHodin ?? 0),
        toto: v.z.kluce.id,
        spolocne: v.z.spolocne,
        kluc: hkdf(v.z.ucet.koren, 'pn1-budik'),
        zariadenia: () => ({ vsetky: this.#udaje.zariadenia(), odpojene: new Set([...this.#zServera].flatMap(([id, z]) => (z.zablokovane === undefined ? [] : [id]))) }),
        zapis: (zmena) => this.#udaje.zapisUpozornenia(v.z.kluce.id, zmena),
        posli: (s) => this.#sukromny?.sync.posliBudiky(s) === true,
        nacitaj: () => v.db.citaj(['miestne'], (t) => t.daj('miestne', DORUCOVANIE)),
        uloz: (stav) => v.db.zapis(['miestne'], (t) => t.uloz('miestne', stav, DORUCOVANIE)),
      },
      ...(v.p.telefon === undefined ? {} : {
        telefon: {
          telefon: v.p.telefon,
          nacitajVypnute: async () => (await v.db.citaj(['miestne'], (t) => t.daj('miestne', TELEFON_VYPNUTY))) === true,
          ulozVypnute: (vypnute) => v.db.zapis(['miestne'], (t) => t.uloz('miestne', vypnute, TELEFON_VYPNUTY)),
        },
      }),
    })
    const okolie = (volba: string, ulozene: string): OkolieZvonceka => ({
      teraz: () => v.p.teraz() + (this.#rodina?.sync.posunHodin ?? 0),
      spolocne: v.z.spolocne,
      kluc: hkdf(v.z.ucet.koren, 'pn1-zvoncek'),
      ja: () => this.#z.ucet.idClena,
      odber: () => this.upozornenia.server.odberZvonceka(),
      odberNeplati: (adresa) => this.upozornenia.server.odberNeplati(adresa),
      texty: (jazyk) => this.upozornenia.server.texty(jazyk),
      volba: this.#nastaveniaZariadenia.zariadenie<VolbaNakupu>(volba, 'raz'),
      nastavenia: () => this.#nastaveniaUctu.hodnota(),
      docitana: () => this.#rodina?.sync.cerstvost.aktualne === true,
      odoslany: (dok) => this.#rodina !== undefined && this.#riadokRodiny(dok)?.spinavy !== true,
      posli: (s) => this.#rodina?.sync.posliZvoncek(s) === true,
      nacitaj: () => v.db.citaj(['miestne'], (t) => t.daj('miestne', ulozene)),
      uloz: (stav) => v.db.zapis(['miestne'], (t) => t.uloz('miestne', stav, ulozene)),
    })
    this.nakup = new ZvoncekZariadenia({ ...okolie(NASTAVENIE_NAKUPU, ZVONCEK_NAKUPU), rodina: this.#priestorRodiny })
    this.pridelene = new ZvoncekPridelenychZariadenia({ ...okolie(NASTAVENIE_PRIDELENYCH, ZVONCEK_PRIDELENYCH), prijemcovia: (dok, veci) => this.#pridelilSom(dok, veci) })
    this.upozornenia.server.stav.subscribe(() => this.#zvonceky.forEach((z) => z.prehodnot()))
    this.odkazy = odkazyJadra(v.p, pamatVDatabaze(v.db), v.z.spolocne ? undefined : { koren: v.z.ucet.koren, id: v.z.ucet.idClena, jeAutor })
  }

  get #zvonceky(): readonly [ZvoncekZariadenia, ZvoncekPridelenychZariadenia] {
    return [this.nakup, this.pridelene]
  }
  #riadokRodiny(dok: Id): RiadokDokumentu | undefined {
    return this.#rodina && this.spravca.riadok(this.#rodina.priestor.kontext.id, dok)
  }
  /** Komu patria veci, ktoré som pridelil ja a ešte ich nikto nevidel. Kto na okruh nemá právo, tomu by zvonilo naprázdno. */
  #pridelilSom(dok: Id, veci: readonly Id[]): readonly IdClena[] {
    const r = this.#riadokRodiny(dok)
    const ja = this.#z.ucet.idClena
    return veci.flatMap((vec) => {
      const x = r?.pridelene?.[vec]
      const rola = x && this.#rodina?.stav?.retaz.clen(x.komu)?.rola
      return x && r && rola !== undefined && x.pridelil === ja && x.komu !== ja && !x.videne && maPravoNaOkruh(rola, r.okruh) ? [x.komu] : []
    })
  }

  static async otvor(v: VstupJadra): Promise<JadroImpl> {
    const j = new JadroImpl(v, !v.z.spolocne && (await jeUcetAutora(v.z.ucet.koren, prijemcaOdkazov(v.p.autor))))
    await j.#nacitaj()
    return j
  }

  get #z(): TotoZariadenie {
    return this.#v.z
  }
  get #db(): Databaza {
    return this.#v.db
  }
  get teraz(): () => number {
    return this.#v.p.teraz
  }
  get toto(): TotoZariadenie {
    return this.#z
  }
  get prostredie(): Prostredie {
    return this.#v.p
  }
  get udaje(): UdajeUctu {
    return this.#udaje
  }
  /** Zložka rodiny pre párovanie: priestor, synchronizácia, stav. */
  get zlozkaRodiny(): Zlozka | undefined {
    return this.#rodina
  }
  get zlozkaSukromneho(): Zlozka | undefined {
    return this.#sukromny
  }

  // ───────── Štart ─────────

  async #nacitaj(): Promise<void> {
    await this.spravca.nacitajRiadky()
    for (const m of this.spravca.riadky.values()) for (const r of m.values()) this.#novePridelenia.zaciatok(r)
    await this.prilohy.nacitaj()
    const miestne = await this.#db.citaj(['miestne'], async (t) => ({
      zname: await t.daj('miestne', 'zname-zariadenia'),
      ucet: await t.daj('miestne', 'ucet'),
      odlozene: await t.daj('miestne', 'nepripajat-do'),
      spojenia: await t.daj('miestne', 'spojenia'),
    }))
    this.#zname = Array.isArray(miestne.zname) ? new Set(miestne.zname.map(String)) : undefined
    this.#nepripajatDo = typeof miestne.odlozene === 'number' ? miestne.odlozene : 0
    for (const [id, casy] of (Array.isArray(miestne.spojenia) ? miestne.spojenia : []) as [IdHex, number[]][]) this.#spojenia.set(id, casy)

    let kod = (this.#z as NoveZariadenie).kod
    if (this.#z.spolocne) {
      const doc = new LoroDoc()
      if (miestne.ucet instanceof Uint8Array) doc.import(miestne.ucet)
      const u = new UlozenieMiestne(
        doc,
        (snimka) => this.#db.zapis(['miestne'], (t) => t.uloz('miestne', snimka, 'ucet')),
        () => this.#zmenaUctu(),
      )
      this.#udaje = new UdajeUctu(u, this.teraz)
    } else {
      const { sukromny } = this.#z.ucet
      const riadok = await this.#riadokPriestoru(sukromny.id, 'sukromny')
      if (this.#z.ochrana === 2) riadok.ochrana = 2
      const kontext = this.#kontext(sukromny.id, 'sukromny', () => undefined)
      const kam: Kam = { priestor: sukromny.id, dok: idDokumentu(sukromny.semienko, 'ucet'), okruh: 0, druh: 'ucet' }
      // Účet vzniká skôr než jeho prvý dokument. Keby sa dokument po páde zabudol, účet by fungoval, ale záchranný kód by
      // na serveri nemal zálohu a nič by to neohlásilo. Kód v úschove môže patriť aj inému účtu, preto sa porovná; keď
      // nesedí, rozhodne sa po prvom spojení (`#doplnKod`).
      if (kod === undefined && this.#z.novyKod !== undefined && this.spravca.riadok(kam.priestor, kam.dok) === undefined) {
        const ulozeny = await this.#v.p.uschova.nacitaj(USCHOVA.zachrannyKod)
        if (ulozeny !== undefined && kluceZachrany(ulozeny).id === this.#z.novyKod) kod = Uint8Array.from(ulozeny)
      }
      this.#udaje = new UdajeUctu(await UlozenieVDokumente.otvor(this.spravca, kam), this.teraz)
      this.#sukromny = await this.#pridajZlozku(kontext, riadok, undefined, undefined)
    }

    if (kod !== undefined) await this.#udaje.ulozZachranu(kluceZachrany(kod).id, kod, this.#z.ucet.koren)
    const moje = this.#udaje.zariadenia().find((x) => x.id === this.#z.kluce.id)
    if (moje === undefined) {
      await this.#udaje.zapisZariadenie({
        id: this.#z.kluce.id,
        nazov: this.#v.p.nazovZariadenia,
        platforma: this.#v.p.platforma,
        pridane: this.#z.pridane,
        aplikacia: this.#v.p.aplikacia,
      })
    } else if (moje.aplikacia !== this.#v.p.aplikacia) await this.#udaje.zapisVerziu(moje.id, this.#v.p.aplikacia)
    let miestna = await nacitajRodinu(this.#v.p.uschova)
    if (miestna !== undefined && !this.#z.spolocne) {
      // Kľúče z párovania čakajú v úschove, kým nie sú trvalo v kľúčenke; pád medzitým ich nestratí.
      await this.#udaje.ulozKluce(miestna)
      await this.#v.p.uschova.zmaz(USCHOVA.rodina)
      miestna = undefined
    }
    await this.#zosuladRodinu(miestna)
    this.#zmenaUctu()
    void this.#opravProjekcie().catch(() => {})
    // Odložený účet je iný než tento; keby sa sem niekto vrátil, jeho priestor je práve tento a nemaže sa.
    void upracStaryUcet(this.#v.p.uschova, this.teraz(), async (id) => (this.#zlozky.has(id) ? undefined : this.zahodPriestor(id))).catch(() => {})
    if (typeof navigator !== 'undefined') void navigator.storage?.persist?.().catch(() => {})
    if (typeof window !== 'undefined') window.addEventListener('online', this.#online)
  }

  readonly #online = (): void => this.synchronizacia.teraz()

  /** Zapne synchronizáciu; volá sa až po tom, čo volajúci jadro dostal. */
  zapniSiet(): void {
    for (const x of this.#zlozky.values()) x.sync.zapni()
  }

  /** Po zmene tvaru projekcie sa staré výťahy postavia znova z dokumentov (0001 §7 bod 7). */
  async #opravProjekcie(): Promise<void> {
    for (const m of this.spravca.riadky.values()) {
      for (const r of [...m.values()]) {
        if (r.zmazaneTrvalo || r.druh === '' || (r.verziaProjekcie === VERZIA_PROJEKCIE && !chybaVytah(r)) || this.#zatvorene) continue
        await this.spravca.pouzi({ priestor: r.priestor, dok: r.dok, okruh: r.okruh, druh: r.druh }, async (d) => {
          // Z chýbajúceho obsahu by vyšiel prázdny výťah a poznámka by prišla aj o názov v zozname.
          if (d.neuplny) return
          this.spravca.prepocitaj(d, false)
          await this.#db.zapis(['dokumenty'], (t) => t.uloz('dokumenty', r))
        })
      }
    }
  }

  async #riadokPriestoru(priestor: IdHex, druh: 'sukromny' | 'rodina'): Promise<RiadokPriestoru> {
    const r = await this.#db.citaj(['priestory'], (t) => t.daj('priestory', priestor))
    return r ?? { priestor, druh, generacia: null, okruhy: {} }
  }

  #kontext(id: IdHex, druh: 'sukromny' | 'rodina', stav: () => StavRodiny | undefined): KontextPriestoru {
    const { ucet } = this.#z
    const rola = (): Rola => {
      if (druh === 'sukromny') return 'hlavny'
      const s = stav()
      // Nové zariadenie účtu reťaz ešte nemá; kým príde, rolu naznačujú kľúče, ktoré dostalo.
      return s?.mojaRola() ?? (s?.okruh(1) === undefined ? 'dieta' : 'dospely')
    }
    const odobraty = (): boolean => {
      const s = stav()
      return s !== undefined && s.uplna && s.retaz.n >= 0 && s.mojaRola() === undefined
    }
    const pravo = (okruh: 0 | 1): boolean => {
      const r = rola()
      return r !== 'host' && maPravoNaOkruh(r, okruh)
    }
    return {
      id,
      druh,
      ja: ucet.idClena,
      spravca: this.spravca,
      teraz: this.teraz,
      mojaRola: rola,
      semienko: (okruh) => (druh === 'sukromny' ? (okruh === 0 ? ucet.sukromny.semienko : undefined) : stav()?.okruh(okruh)?.semienko),
      vidim: (okruh) => (druh === 'sukromny' ? okruh === 0 : pravo(okruh)),
      smiemPisat: (okruh) => (druh === 'sukromny' ? okruh === 0 : !odobraty() && pravo(okruh) && stav()?.okruh(okruh) !== undefined),
      presunPrilohy: (dok, cielPriestor, cielDok) => this.prilohy.presunDo(id, dok, cielPriestor, cielDok),
      odosli: () => this.#zlozky.get(id)?.sync.hned(),
      pridane: (zoznam, okruh) => void (druh === 'rodina' && this.nakup.pridane(zoznam, okruh)),
      pridelene: (dok, vec) => void (druh === 'rodina' && this.pridelene.pridelene(dok, vec)),
      pridelenaVidena: () => void (druh === 'rodina' && this.pridelene.zbadane()),
      vratZMiestnehoKosa: async (dok) => {
        const z = this.#zlozky.get(id)
        if (z === undefined) throw new Chyba('nenajdene')
        z.sync.hned(await z.prijimac.vratZMiestnehoKosa(dok))
      },
      stratenyDoKosa: async (dok) => {
        const z = this.#zlozky.get(id)
        const r = this.spravca.riadok(id, dok)
        if (z === undefined || r === undefined || !z.sync.precitaneZnova(r.okruh)) return false
        const v = await z.prijimac.stratenyDoKosa(dok)
        if (v) this.#prepocitajStav()
        return v
      },
      iny: (p) => this.#najdiPriestor(p),
    }
  }

  #najdiPriestor(id: IdHex): PriestorJadra | undefined {
    return this.#zlozky.get(id)?.priestor ?? (this.#docasny?.kontext.id === id ? this.#docasny : undefined)
  }

  #info(k: KontextPriestoru, stav: StavRodiny | undefined, nazov: string): InfoPriestoru {
    const okruhy = ([0, 1] as const).filter((o) => k.vidim(o) && (stav === undefined || stav.okruh(o) !== undefined)).map((o) => OKRUHY[o]!)
    return { id: k.id, druh: k.druh, nazov, mojaRola: k.mojaRola(), okruhy }
  }

  async #pridajZlozku(kontext: KontextPriestoru, riadok: RiadokPriestoru, stav: StavRodiny | undefined, clenovia: ClenoviaRodiny | undefined): Promise<Zlozka> {
    const { id } = kontext
    const priestor: PriestorJadra = new PriestorJadra(kontext, this.#info(kontext, stav, clenovia?.nazov() ?? ''), (p) => this.#najdiPriestor(p), {
      pocet: (_, dok) => prijimac.cakajuce(dok),
      // Prestávka v písaní pustí do editora cudzie zmeny; moje kvôli nej neodchádzajú (0006).
      pouzi: (_, dok) => prijimac.skusOdlozene('pisanie', { dok }),
    })
    const prijimac: Prijimac = new Prijimac({
      priestor: id,
      spravca: this.spravca,
      riadok,
      teraz: this.teraz,
      kluc: (okruh, epocha) => (stav === undefined ? (okruh === 0 && epocha === 0 ? this.#z.ucet.sukromny.kluc : undefined) : stav.kluc(okruh, epocha)),
      presunPrilohy: (dok, novy) => kontext.presunPrilohy(dok, id, novy),
      moznaEpocha: (okruh) => stav?.moznaEpocha(okruh) ?? 0,
      zachranKopiu: async (r) => {
        const zoznam = r.druh === 'poznamka' ? priestor.poznamky : r.druh === 'zoznam' ? priestor.zoznamy.hlavicky : r.druh === 'recept' ? priestor.recepty.dokumenty : undefined
        return zoznam?.kopiruj(r.dok, kontext, r.okruh, true)
      },
      poZachrane: (novaKopia) => this.#udalost({ druh: 'obnovene_po_zmazani', novaKopia }),
      podozrenie: (dovod) => this.#udalost({ druh: 'podozrivy_server', dovod }),
      zmenaOdlozenych: () => this.#prepocitajStav(),
    })
    prijimac.nacitajOdlozene((await this.#db.citaj(['odlozene'], (t) => t.vsetky('odlozene'))).filter((x) => x.priestor === id))
    // Predošlý beh mohol skončiť medzi zmenou kľúčov a tým, čo z nej vyplýva; dokončí sa to teraz.
    const vyhodene = stav?.uprac() ?? []
    await prijimac.zosuladEpochy(vyhodene)
    // Čo čakalo na prestávku v písaní, po štarte nečaká; obálky z novšej verzie už možno poznáme.
    await prijimac.skusOdlozene('pisanie')
    await prijimac.skusOdlozene('verzia')
    await prijimac.skusOdlozene('kluc')
    const predzvesti = new PrijatePredzvesti(this.teraz, (p) => {
      const mojId = this.#z.ucet.idClena
      if (p.clen !== mojId) return stav?.retaz.clen(p.clen) === undefined ? undefined : { moje: false }
      const zariadenie = this.#udaje.zariadenia().find((z) => z.id === p.zariadenie)
      return { moje: true, ...(zariadenie === undefined || zariadenie.nazov === '' ? {} : { nazov: zariadenie.nazov }) }
    }, () => this.#prepocitajPredzvesti())
    const sync: SynchronizaciaPriestoru = new SynchronizaciaPriestoru(
      {
        server: this.#v.p.server,
        aplikacia: this.#v.p.aplikacia,
        otvorSoket: this.#v.p.otvorSoket,
        spravca: this.spravca,
        ucet: this.#z.ucet,
        zariadenie: this.#z.kluce,
        karta: this.#z.karta,
        osvedcenie: this.#z.osvedcenie,
        ochrana2: this.#ochrana2,
        ochranaUctu: () => this.#ochranaUctu(),
        zmenaOchrany: () => void this.#udaje.zapisOchranu(this.#ochrana2.ucet).catch(() => {}),
        teraz: this.teraz,
        jeSiet: () => this.#v.p.jeSiet(),
        smieSpojenie: () => this.#smieSpojenie(id),
        spojenieDoslo: () => this.#spojenieDoslo(id),
        odlozSpojenia: (cas) => this.#odlozSpojenia(cas),
        zmenaStavu: () => {
          this.#prepocitajStav()
          // Až po dočítaní: inak by zariadenie so starým kódom vrátilo zálohu, ktorú iné práve zrušilo.
          if (stav === undefined && sync.stav === 'synchronizovane') void this.#overZalohu().catch(() => {})
          for (const [x, z] of this.#zlozky) if (z.sync.cerstvost.aktualne) void this.prilohy.zosulad(x).catch(() => {})
        },
        podozrenie: (dovod) => this.#udalost({ druh: 'podozrivy_server', dovod }),
        neulozenych: (okruh) => this.spravca.neulozenych(id, okruh),
        budikyMam: (m) => this.upozornenia.server.budikyMam(m),
        zvoncekMam: (druh, m) => (druh === 'nakup' ? this.nakup : this.pridelene).mam(m),
        chybaZvonceka: (druh, kod, skusPo) => (druh === 'nakup' ? this.nakup : this.pridelene).chyba(kod, skusPo),
        chybaBudikov: (kod, skusPo) => this.upozornenia.server.chyba(kod, skusPo),
        predzvesti: (p) => predzvesti.prijmi(p),
        ulozKluce: (r) => this.#ulozKluce(r),
        zmenaClenstva: (r, nove) => this.#zmenaClenstva(r, nove),
        zariadenia: (z) => void this.#zariadeniaZoServera(z).catch(() => {}),
        noveZariadenie: (x) => void this.#zariadeniaZoServera([{ zariadenie: x, naposledy: this.teraz() }]).catch(() => {}),
        zablokovane: () => this.#zmazZariadenie({ druh: 'zablokovane' }),
        priestorZmazany: () => this.#udalost({ druh: 'priestor_zmazany', priestor: id }),
      },
      riadok,
      prijimac,
      stav,
    )
    if (vyhodene.length > 0) await sync.kluceZmenene(vyhodene)
    const zlozka: Zlozka = { priestor, sync, prijimac, predzvesti, cerstvost: new Hodnota<Cerstvost>({ aktualne: false, caka: [], ...(riadok.docitaneK === undefined ? {} : { k: riadok.docitaneK }) }, true), ...(stav === undefined ? {} : { stav }), ...(clenovia === undefined ? {} : { clenovia }) }
    this.#zlozky.set(id, zlozka)
    this.priestory.nastav([...this.#zlozky.values()].map((x) => x.priestor))
    return zlozka
  }

  // ───────── Zmeny z dokumentov ─────────

  #zmena(d: Dok): void {
    const z = this.#zlozky.get(d.kam.priestor)
    this.hladanie.zmena(d.kam.priestor, d.kam.dok)
    if (z === undefined && this.#docasny?.kontext.id === d.kam.priestor) this.#docasny.zmena(d)
    z?.priestor.zmena(d)
    if (d.druh === 'ucet') this.#naplanuj('ucet', () => this.#zmenaUctu())
    if (d === z?.clenovia?.d) this.#naplanuj('clenovia', () => this.#zmenaClenov())
  }

  #riadok(r: RiadokDokumentu): void {
    this.#zlozky.get(r.priestor)?.priestor.zmenaRiadku(r)
    this.prilohy.zmenaRiadku(r)
    this.hladanie.zmena(r.priestor, r.dok)
    this.#novePridelenia.zmena(r)
  }

  readonly #planovane = new Set<string>()
  #naplanuj(co: string, f: () => void): void {
    if (this.#planovane.has(co)) return
    this.#planovane.add(co)
    queueMicrotask(() => {
      this.#planovane.delete(co)
      if (!this.#zatvorene) f()
    })
  }

  #zmenaUctu(): void {
    const u = this.#udaje
    const profil = u.profil()
    const stary = this.#profil.nahliadni()
    if (profil.meno !== stary.meno || profil.farba !== stary.farba) this.#profil.nastav(profil)
    if (JSON.stringify(u.nastavenia()) !== JSON.stringify(this.#nastaveniaUctu.nahliadni())) this.#nastaveniaUctu.nastav(u.nastavenia())
    const { id, odlozene } = u.zachrana()
    this.#kodOdlozeny.nastav(id !== undefined && id === odlozene)
    this.#prepocitajZariadenia()
    // Že účet prešiel, vie aj z vlastného dokumentu, nielen od servera; cudziemu odtlačku neverí (0026 §4.1).
    const { odtlacok } = u.ochrana()
    if (odtlacok !== undefined && this.#ochranaUctu() === 1 && odtlacok === naB64(this.#ochrana2.ucet.odtlacok)) void this.#sukromny?.sync.maOchranu2().catch(() => {})
    if (!this.#z.spolocne) void this.#zosuladRodinu(undefined).catch(() => {})
  }

  #prepocitajZariadenia(): void {
    this.upozornenia.server.prehodnot()
    for (const z of this.#zvonceky) z.prehodnot()
    this.#zariadenia.nastav(
      this.#udaje.zariadenia().map((z): Zariadenie => {
        const s = this.#zServera.get(z.id)
        return {
          id: z.id,
          nazov: z.nazov,
          platforma: z.platforma,
          pridane: z.pridane,
          totoZariadenie: z.id === this.#z.kluce.id,
          poznaOchranu2: z.aplikacia !== undefined,
          ...(s === undefined ? {} : { naposledyVidene: s.naposledy }),
          ...(s?.zablokovane === undefined ? {} : { zablokovane: s.zablokovane }),
        }
      }),
    )
  }

  /** Zariadenia účtu podľa servera; nové sa ohlási raz, aj keď sa pripojilo, kým som bol offline. */
  async #zariadeniaZoServera(zoznam: readonly { readonly zariadenie: IdHex; readonly naposledy: number; readonly zablokovane?: number | undefined }[]): Promise<void> {
    const nove: IdHex[] = []
    const prvyRaz = this.#zname === undefined
    const zname = (this.#zname ??= new Set())
    for (const z of zoznam) {
      this.#zServera.set(z.zariadenie, { naposledy: z.naposledy, ...(z.zablokovane === undefined ? {} : { zablokovane: z.zablokovane }) })
      if (!zname.has(z.zariadenie)) nove.push(z.zariadenie)
      zname.add(z.zariadenie)
    }
    this.#prepocitajZariadenia()
    if (nove.length === 0) return
    const ulozit = [...zname]
    await this.#db.zapis(['miestne'], (t) => t.uloz('miestne', ulozit, 'zname-zariadenia'))
    if (prvyRaz) return
    // Názov si zariadenie zapíše samo do dokumentu účtu; chvíľu počkáme, kým príde.
    for (const id of nove) {
      if (id === this.#z.kluce.id) continue
      const najdi = (): Zariadenie | undefined => this.#zariadenia.nahliadni().find((x) => x.id === id)
      for (let i = 0; i < 20 && najdi() === undefined && !this.#zatvorene; i++) await new Promise((s) => setTimeout(s, 500))
      const zariadenie = najdi() ?? { id, nazov: '', platforma: 'web', pridane: this.teraz(), totoZariadenie: false, poznaOchranu2: true }
      if (!this.#zatvorene) this.#udalost({ druh: 'nove_zariadenie', zariadenie })
    }
  }

  #udalost(u: UdalostJadra): void {
    if (this.#prijemcovia.size === 0) {
      this.#cakajuceUdalosti.push(u)
      if (this.#cakajuceUdalosti.length > 50) this.#cakajuceUdalosti.shift()
      return
    }
    for (const p of [...this.#prijemcovia]) {
      try {
        p(u)
      } catch {
        // Chyba v rozhraní nesmie zastaviť synchronizáciu.
      }
    }
  }

  // ───────── Rodina ─────────

  #zosuladuje: Promise<void> = Promise.resolve()

  /** Otvorí alebo zatvorí rodinu podľa kľúčenky; volá sa po štarte a po každej zmene účtu. */
  #zosuladRodinu(miestna: ZaznamKlucenky | undefined): Promise<void> {
    const v = this.#zosuladuje.then(async () => {
      if (this.#zatvorene) return
      const zaznam = this.#z.spolocne ? miestna : this.#udaje.klucenka()[0]
      const teraz = this.#rodina
      if (zaznam === undefined) {
        if (teraz !== undefined && !this.#z.spolocne) await this.#zavriRodinu(teraz)
        return
      }
      if (teraz !== undefined && teraz.priestor.kontext.id === zaznam.priestor) {
        const { zmena, nahradene } = teraz.stav!.prevezmi(zaznam)
        if (zmena) {
          this.#zmenaRoly(teraz)
          await teraz.sync.kluceZmenene(nahradene)
        }
        return
      }
      if (teraz !== undefined) await this.#zavriRodinu(teraz)
      await this.#otvorRodinu(zaznam)
    })
    this.#zosuladuje = v.catch(() => {})
    return v
  }

  async #otvorRodinu(zaznam: ZaznamKlucenky): Promise<void> {
    const stav = await StavRodiny.nacitaj(this.#db, this.#z.ucet, zaznam)
    const riadok = await this.#riadokPriestoru(zaznam.priestor, 'rodina')
    const kontext = this.#kontext(zaznam.priestor, 'rodina', () => stav)
    const vsetci = zaznam.okruhy[0]
    if (vsetci === undefined) throw new Error('rodina bez okruhu vsetci')
    const d = await this.spravca.otvor({ priestor: zaznam.priestor, dok: idDokumentu(vsetci.semienko, 'clenovia'), okruh: 0, druh: 'clenovia' })
    const clenovia = new ClenoviaRodiny(this.spravca, d, stav, this.#z.ucet.idClena)
    this.#rodina = await this.#pridajZlozku(kontext, riadok, stav, clenovia)
    this.#priestorRodiny.nastav(this.#rodina.priestor)
    this.#zmenaClenov()
    if (this.#sietZapnuta) this.#rodina.sync.zapni()
  }

  #sietZapnuta = false

  /** Priestor zmizne z rozhrania; jeho údaje v zariadení ostanú, kým ich niekto výslovne nezmaže. */
  async #zavriRodinu(z: Zlozka): Promise<void> {
    z.predzvesti.zatvor()
    await z.sync.vypni()
    this.#zlozky.delete(z.priestor.kontext.id)
    if (this.#rodina === z) this.#rodina = undefined
    this.#priestorRodiny.nastav(undefined)
    this.#clenovia.nastav([])
    this.priestory.nastav([...this.#zlozky.values()].map((x) => x.priestor))
    this.#prepocitajStav()
  }

  #zmenaClenov(): void {
    const r = this.#rodina
    if (r?.clenovia === undefined) return
    this.#clenovia.nastav(r.clenovia.zoznam())
    this.#zmenaRoly(r)
  }

  #zmenaRoly(z: Zlozka): void {
    const nove = this.#info(z.priestor.kontext, z.stav, z.clenovia?.nazov() ?? '')
    if (JSON.stringify(nove) === JSON.stringify(z.priestor.info.nahliadni())) return
    z.priestor.info.nastav(nove)
    z.priestor.obnovZoznamy()
  }

  async #ulozKluce(r: StavRodiny): Promise<void> {
    if (this.#z.spolocne) await ulozRodinu(this.#v.p.uschova, r.kluce)
    else await this.#udaje.ulozKluce(r.kluce)
    if (this.#rodina !== undefined) this.#zmenaRoly(this.#rodina)
  }

  #zmenaClenstva(r: StavRodiny, nove: Parameters<ConstructorParameters<typeof SynchronizaciaPriestoru>[0]['zmenaClenstva']>[1]): void {
    this.#zmenaClenov()
    const ja = this.#z.ucet.idClena
    // Kým si nové zariadenie číta starú reťaz, nie sú to novinky.
    if (!r.uplna) return
    const clenovia = this.#clenovia.nahliadni()
    for (const { zaznam } of nove) {
      if (zaznam.n <= r.kluce.hlava.n && zaznam.clen !== ja) continue
      const clen = clenovia.find((c) => c.id === zaznam.clen)
      if (zaznam.ukon === 'odober' && zaznam.clen === ja) this.#udalost({ druh: 'odobrali_ma' })
      else if (clen === undefined || zaznam.clen === ja) continue
      else if (this.#vlastneZmeny.has(zaznam.n)) continue
      else if (zaznam.ukon === 'pridaj') void this.#ohlasClena(zaznam.clen)
      else if (zaznam.ukon === 'odober') this.#udalost({ druh: 'clen_odobrany', clen })
    }
  }

  /** Meno nového člena príde dokumentom chvíľu po zázname reťaze; oznam naň krátko počká. */
  async #ohlasClena(id: IdHex): Promise<void> {
    const najdi = (): Clen | undefined => this.#clenovia.nahliadni().find((c) => c.id === id)
    for (let i = 0; i < 20 && (najdi()?.meno ?? '') === '' && !this.#zatvorene; i++) await new Promise((s) => setTimeout(s, 500))
    const clen = najdi()
    if (clen !== undefined && !this.#zatvorene) this.#udalost({ druh: 'novy_clen', clen })
  }

  /** Čísla záznamov, ktoré poslalo toto zariadenie; sebe ich neoznamuje. */
  readonly #vlastneZmeny = new Set<number>()

  #meniClenstvo: Promise<void> = Promise.resolve()

  /**
   * Podpíše a pošle zmenu členstva. Ak ma predbehol iný hlavný účet, rozhodne sa znova nad novou reťazou. Zmeny idú po
   * jednej: prechod na ochranu 2 sa posiela sám a človek práve vtedy môže dokončovať párovanie.
   */
  async zmenClenstvo(navrh: (stav: StavRodiny) => Parameters<Retaz['vyrob']>[0] | undefined): Promise<void> {
    const z = this.#rodina
    if (z?.stav === undefined) throw new Chyba('nenajdene', 'Účet nie je v rodine')
    // Najprv, či je čo a či sa smie: odmietnutie nemá čakať na server. Po čakaní sa rozhoduje znova.
    if (navrh(z.stav) === undefined) return
    const v = this.#meniClenstvo.then(() => this.#posliClenstvo({ sync: z.sync, stav: z.stav! }, navrh))
    this.#meniClenstvo = v.catch(() => {})
    return v
  }

  async #posliClenstvo(z: { readonly sync: SynchronizaciaPriestoru; readonly stav: StavRodiny }, navrh: Parameters<JadroImpl['zmenClenstvo']>[0]): Promise<void> {
    for (let pokus = 0; pokus < 5; pokus++) {
      // Aj pri ďalšom pokuse: prechod na ochranu 2 od iného hlavného účtu zavrie všetky spojenia.
      await z.sync.spojenie()
      const ukon = navrh(z.stav)
      if (ukon === undefined) return
      const zaznam = z.stav.retaz.vyrob(ukon, this.#podpisujeRodine(z.stav, ukon.ukon))
      const v = z.stav.retaz.over(zaznam)
      if ('chyba' in v) throw new Chyba(v.chyba === 'plno' ? 'plne' : 'bez_prava', `členstvo: ${v.chyba}`)
      this.#vlastneZmeny.add(v.zaznam.n)
      const vysledok = await z.sync.posliZaznam(zaznam).catch((e: unknown) => {
        // Spojenie sa skončilo skôr, než prišla odpoveď; či záznam prešiel, povie reťaz po novom spojení.
        if (e instanceof Chyba && e.kod === 'offline') return 'nevedno' as const
        throw e
      })
      if (vysledok === 'prijaty') {
        // Výmena alebo odovzdanie kľúčov beží hneď za tým; ak ju niečo preruší, dokončí sa pri spojení.
        await Promise.race([z.sync.pokoj(), new Promise((s) => setTimeout(s, 5000))])
        return
      }
      this.#vlastneZmeny.delete(v.zaznam.n)
      if (vysledok === 'iny') await z.sync.pokoj()
    }
    throw new Chyba('ine', 'členstvo sa práve mení')
  }

  #vytvorRodinu(): Rodina {
    const zlozka = (): Zlozka & { readonly stav: StavRodiny; readonly clenovia: ClenoviaRodiny } => {
      const z = this.#rodina
      if (z?.stav === undefined || z.clenovia === undefined) throw new Chyba('nenajdene', 'Účet nie je v rodine')
      return z as Zlozka & { stav: StavRodiny; clenovia: ClenoviaRodiny }
    }
    const lenHlavny = (z: { readonly stav: StavRodiny }): void => {
      if (z.stav.mojaRola() !== 'hlavny') throw new Chyba('bez_prava')
    }
    const jediny = (z: { readonly stav: StavRodiny }): boolean => z.stav.retaz.stav.clenovia.size === 1
    return {
      priestor: this.#priestorRodiny,
      clenovia: this.#clenovia,
      ja: odvodene(this.#clenovia, (c) => c.find((x) => x.somToJa)),
      zaloz: async (nazov) => {
        overVelkost(nazov)
        if (this.#z.spolocne) throw new Chyba('bez_prava')
        await this.#zosuladuje
        if (this.#rodina !== undefined) throw new Chyba('neplatne', 'Účet už v rodine je')
        const priestor = nahodneIdDokumentu()
        const { ucet } = this.#z
        // Rodina vzniká s ochranou toho, kto ju zakladá.
        const karta = this.#ochranaUctu() === 2 ? this.#ochrana2.karta.bajty : this.#z.karta
        const retaz = new Retaz(priestor, zakladatelZKarty(karta))
        const zaznam = retaz.vyrob({ ukon: 'pridaj', karta: overLubovolnuKartu(karta), rola: 'hlavny' }, this.#podpisujuci())
        if (retaz.pridaj(zaznam) !== undefined) throw new Chyba('ine')
        await this.#db.zapis(['clenstvo'], (t) => t.uloz('clenstvo', { priestor, n: 0, zaznam, prijate: this.teraz() }))
        const okruh = (): { semienko: Bajty; kluce: { epocha: number; kluc: Bajty; n: number }[] } => ({ semienko: nahodne(32), kluce: [{ epocha: 0, kluc: nahodne(32), n: 0 }] })
        await this.#udaje.ulozKluce({ priestor, kartaZakladatela: karta, hlava: { n: 0, odtlacok: retaz.hlava }, okruhy: { 0: okruh(), 1: okruh() } })
        await this.#zosuladRodinu(undefined)
        const z = zlozka()
        await z.clenovia.zapis(ucet.idClena, this.#profil.nahliadni(), nazov)
        this.#zmenaClenov()
        return z.priestor
      },
      premenuj: async (nazov) => {
        overVelkost(nazov)
        await zlozka().clenovia.premenuj(nazov)
      },
      upravClena: async (id, zmena) => {
        overVelkost(zmena)
        const z = zlozka()
        if (z.stav.retaz.clen(id) === undefined) throw new Chyba('nenajdene')
        await z.clenovia.zapis(id, zmena)
        if (id === this.#z.ucet.idClena) await this.#udaje.upravProfil(zmena)
      },
      zmenRolu: async (id, rola) => {
        lenHlavny(zlozka())
        await this.zmenClenstvo((s) => {
          const c = s.retaz.clen(id)
          if (c === undefined) throw new Chyba('nenajdene')
          return c.rola === rola ? undefined : { ukon: 'zmen_rolu', clen: id, rola }
        })
      },
      odober: async (id) => {
        lenHlavny(zlozka())
        if (id === this.#z.ucet.idClena) throw new Chyba('neplatne', 'Na odchod z rodiny je opusti()')
        await this.zmenClenstvo((s) => (s.retaz.clen(id) === undefined ? undefined : { ukon: 'odober', clen: id }))
      },
      opusti: async ({ kopia }) => {
        const z = zlozka()
        if (jediny(z) && z.stav.mojaRola() === 'hlavny') {
          if (kopia) await this.kopirujRodinuKSebe(z.priestor)
          return this.#zmazRodinu(z)
        }
        const ja = this.#z.ucet.idClena
        // Pravidlo sa overí skôr, než sa čokoľvek skopíruje, a znova, keď je spojenie.
        const smiemOdist = (): boolean => {
          if (z.stav.mojaRola() === undefined) return false
          const skuska = z.stav.retaz.over(z.stav.retaz.vyrob({ ukon: 'odober', clen: ja }, this.#podpisujeRodine(z.stav, 'odober')))
          if ('chyba' in skuska) throw new Chyba('bez_prava', 'Posledný hlavný účet musí najprv odovzdať rolu')
          return true
        }
        if (smiemOdist()) await z.sync.spojenie()
        const somClen = smiemOdist()
        if (kopia) await this.kopirujRodinuKSebe(z.priestor)
        if (somClen) await this.zmenClenstvo((s) => (s.retaz.clen(ja) === undefined ? undefined : { ukon: 'odober', clen: ja }))
        await this.#zabudniRodinu(z)
      },
      zmazRodinu: () => this.#zmazRodinu(zlozka()),
    }
  }

  async #zmazRodinu(z: Zlozka): Promise<void> {
    const stav = z.stav!
    await this.#zmazNaServeri(z, () => {
      if (stav.retaz.stav.clenovia.size !== 1 || stav.mojaRola() !== 'hlavny') throw new Chyba('bez_prava', 'V rodine sú ešte iní členovia')
    })
    await this.#zabudniRodinu(z)
  }

  /**
   * Zmaže priestor na serveri. Ak to už skôr prešlo a stratila sa len odpoveď, nerobí nič. `over` rozhodne, či sa
   * smie; volá sa aj po čakaní na spojenie.
   */
  async #zmazNaServeri(z: Zlozka, over: () => void = () => {}): Promise<void> {
    over()
    if (z.sync.riadok.zmazany !== undefined) return
    await z.sync.spojenie()
    if (z.sync.riadok.zmazany !== undefined) return
    over()
    await z.sync.posliVyrok('zmaz_priestor', vyrokZmazPriestor(z.sync.ochrana === 2 ? this.#ochrana2.ucet : this.#z.ucet.identita, z.priestor.kontext.id, this.teraz()))
  }

  /** Po odchode alebo zmazaní rodiny: kľúče aj miestne údaje rodiny preč. */
  async #zabudniRodinu(z: Zlozka): Promise<void> {
    const { id } = z.priestor.kontext
    if (this.#z.spolocne) await this.#v.p.uschova.zmaz(USCHOVA.rodina)
    else await this.#udaje.zmazKluce(id)
    await this.#zosuladuje
    if (this.#rodina === z) await this.#zavriRodinu(z)
    await this.zahodPriestor(id)
  }

  /** Skopíruje spoločné dáta okruhu `vsetci` do súkromného priestoru (0003 §7.2). */
  async kopirujRodinuKSebe(zdroj: PriestorJadra): Promise<void> {
    const ciel = this.#sukromny?.priestor
    if (ciel === undefined) throw new Chyba('neplatne', 'Spoločné zariadenie nemá súkromný priestor')
    await kopirujPriestor(zdroj, ciel, 0)
  }

  /** Zmaže zo zariadenia všetko, čo patrí priestoru. */
  async zahodPriestor(id: IdHex): Promise<void> {
    const riadky = [...(this.spravca.riadky.get(id)?.values() ?? [])]
    for (const r of riadky) this.spravca.zabudni(id, r.dok)
    this.spravca.riadky.delete(id)
    this.prilohy.zabudniPriestor(id)
    await this.#db.zapis(['dokumenty', 'snimky', 'zmeny', 'odlozene', 'prilohy', 'priestory', 'clenstvo', 'miestne'], async (t) => {
      for (const r of riadky) {
        await t.zmazObsah(id, r.dok)
        t.zmaz('dokumenty', [id, r.dok])
      }
      for (const o of ['odlozene', 'clenstvo'] as const) {
        for (const k of await t.kluce(o)) if ((k as IDBValidKey[])[0] === id) t.zmaz(o, k)
      }
      t.zmaz('priestory', id)
    })
  }

  // ───────── Účet ─────────

  #vytvorUcet(): Ucet {
    return {
      profil: this.#profil,
      upravProfil: async (zmena) => {
        await this.#udaje.upravProfil(zmena)
        const r = this.#rodina
        if (r?.clenovia !== undefined && r.priestor.kontext.smiemPisat(0)) await r.clenovia.zapis(this.#z.ucet.idClena, zmena)
      },
      zariadenia: this.#zariadenia,
      ochrana: this.#stavOchrany,
      prejdiNaOchranu2: () => this.prejdiNaOchranu2(),
      premenujZariadenie: (id, nazov) => this.#udaje.premenujZariadenie(id, nazov),
      zablokujZariadenie: async (id) => {
        if (id === this.#z.kluce.id) throw new Chyba('neplatne', 'Toto zariadenie sa samo nezablokuje')
        if (!this.#udaje.zariadenia().some((z) => z.id === id) && !this.#zServera.has(id)) throw new Chyba('nenajdene')
        // Rodina, z ktorej ma odobrali, sa už nepripojí a výrok nepotrebuje.
        const zijuce = (): Zlozka[] => [...this.#zlozky.values()].filter((x) => !x.sync.ukoncena)
        await Promise.all(zijuce().map((x) => x.sync.spojenie()))
        const zlozky = zijuce()
        const cas = this.teraz()
        // Rozhoduje ochrana účtu; rodina s ochranou 2 starý výrok neprijme, ani keď účet práve len prechádza.
        for (const x of zlozky) await x.sync.posliVyrok('zablokuj', vyrokZablokuj(x.sync.ochrana === 2 ? this.#ochrana2.ucet : this.#podpisujuci(), id, cas))
        this.#zServera.set(id, { naposledy: this.#zServera.get(id)?.naposledy ?? cas, zablokovane: cas })
        this.#prepocitajZariadenia()
      },
      ukazQr: (ucel) => this.#v.parovanie.ukaz(this, ucel),
      prijmiQr: (text, ucel) => this.#v.parovanie.nasnimaj(this, text, ucel),
      pripojInam: (): Zaciatok => {
        if (this.#rodina !== undefined) throw new Chyba('bez_prava', 'Najprv treba odísť z rodiny')
        if (this.#z.spolocne) throw new Chyba('bez_prava')
        return this.#v.parovanie.pripojInam(this)
      },
      zachrannyKod: async () => {
        if (this.#z.spolocne) throw new Chyba('bez_prava', 'Spoločné zariadenie záchranný kód nemá')
        const { id } = this.#udaje.zachrana()
        // Účet vznikol tu a kód v úschove k nemu nepatrí, inak by už v dokumente bol. Kým nie je overený, neukáže sa.
        if (id === undefined && this.#z.novyKod !== undefined) throw new Chyba('offline', 'záchranný kód sa overí po spojení')
        const ulozeny = await this.#v.p.uschova.nacitaj(USCHOVA.zachrannyKod)
        if (ulozeny !== undefined && (id === undefined || kluceZachrany(ulozeny).id === id)) return kodNaText(ulozeny)
        // Kód vymenilo iné zariadenie účtu.
        const novy = this.#udaje.rozbalKod(this.#z.ucet.koren)
        if (novy === undefined) throw new Chyba('nenajdene')
        await this.#v.p.uschova.uloz(USCHOVA.zachrannyKod, novy)
        return kodNaText(novy)
      },
      kodJeOdlozeny: this.#kodOdlozeny,
      potvrdOdlozenieKodu: async () => {
        const { id } = this.#udaje.zachrana()
        if (id !== undefined) await this.#udaje.potvrdOdlozenie(id)
      },
      novyZachrannyKod: async () => {
        if (this.#z.spolocne) throw new Chyba('bez_prava')
        return this.#vymenKod()
      },
      zmazUcet: () => this.#zmazUcet(),
    }
  }

  async #siet<T>(f: () => Promise<T>): Promise<T> {
    try {
      return await f()
    } catch (e) {
      throw e instanceof Chyba ? e : new Chyba('offline', 'server neodpovedá', { cause: e })
    }
  }

  /** Kľúče ochrany 2 tohto zariadenia; vypočítajú sa, až keď ich niečo potrebuje. */
  readonly #ochrana2: Ochrana2
  /** Spoločné zariadenie súkromný priestor nemá, jeho ochranu určuje rodina. */
  #ochranaUctu(): Ochrana {
    return (this.#sukromny ?? this.#rodina)?.sync.ochrana ?? 1
  }
  #podpisujuci(): Podpisujuci {
    return this.#ochranaUctu() === 2 ? this.#ochrana2.ucet : this.#z.ucet.identita
  }

  /**
   * Prejde so súkromným priestorom na ochranu 2 (0026 §4.1). Nevratné; moje zariadenia so staršou verziou sa potom
   * pripoja až po aktualizácii. Potrebuje server.
   */
  async prejdiNaOchranu2(): Promise<void> {
    const s = this.#sukromny
    if (s === undefined) throw new Chyba('bez_prava')
    await s.sync.spojenie()
    if (s.sync.ochrana === 1) {
      await s.sync.posliVyrok('povys', this.#ochrana2.karta.bajty).catch(async (e: unknown) => {
        // Server po prechode zavrie všetky spojenia: možno ma predbehlo iné moje zariadenie, alebo sa stratila len odpoveď.
        await s.sync.spojenie()
        if (s.sync.ochrana === 1) throw e
      })
    }
    this.#prepocitajStav()
    // Zálohu prepíše `#overZalohu` po najbližšom dočítaní; keby sa to nestihlo, zopakuje sa.
  }

  /** Čím podpisujem záznamy členstva: podľa ochrany rodiny, prechod už po novom. */
  #podpisujeRodine(stav: StavRodiny, ukon: UkonClenstva): Podpisujuci {
    return ukon === 'povys' || stav.retaz.stav.ochrana === 2 ? this.#ochrana2.ucet : this.#z.ucet.identita
  }

  readonly #stavOchrany = new Hodnota<StavOchrany>({ ucet: 1 }, true)
  #prepocitajOchranu(): void {
    const r = this.#rodina
    const ochrana = r?.stav?.retaz.stav.ochrana
    const nova: StavOchrany = {
      ucet: this.#ochranaUctu(),
      ...(r?.stav === undefined || r.clenovia === undefined || ochrana === undefined
        ? {}
        : { rodina: { ochrana, cakaNa: ochrana === 2 ? [] : [...r.stav.retaz.stav.clenovia.keys()].filter((id) => !r.clenovia!.karty().has(id)) } }),
    }
    if (JSON.stringify(nova) !== JSON.stringify(this.#stavOchrany.nahliadni())) this.#stavOchrany.nastav(nova)
  }

  #dokoncujeOchranu = false
  #ochranuSkusOd = 0
  /**
   * Čo po prechode účtu treba urobiť v rodine (0026 §4.2): ukázať ostatným svoju kartu, a keď ju majú všetci, pridá
   * hlavný účet prechod do reťaze. Volá sa po každej zmene stavu; čo je už urobené, neurobí znova.
   */
  async #dokonciOchranu(): Promise<void> {
    const r = this.#rodina
    if (this.#dokoncujeOchranu || this.#zatvorene || this.teraz() < this.#ochranuSkusOd) return
    if (r?.stav === undefined || r.clenovia === undefined || r.sync.stav !== 'synchronizovane' || r.stav.mojaRola() === undefined) return
    const { stav, clenovia } = r
    this.#dokoncujeOchranu = true
    try {
      if (stav.retaz.stav.ochrana === 2) {
        // Do rodiny, ktorá už prešla, vstúpil účet, ktorý ešte nie.
        if (this.#ochranaUctu() === 1) await this.prejdiNaOchranu2()
        return
      }
      if (!this.#z.spolocne && this.#ochranaUctu() === 1) return
      const moja = this.#ochrana2.karta
      const zapisana = clenovia.karty().get(moja.id)
      if (zapisana === undefined || !rovnakeBajty(zapisana.odtlacok, moja.odtlacok)) {
        // Pod mojím menom je platná karta s cudzím druhým kľúčom: kým sa neprepíše, rodina by prešla bezo mňa.
        if (zapisana !== undefined) this.#udalost({ druh: 'podozrivy_server', dovod: 'cudzia karta pod mojím menom' })
        return await clenovia.zapisKartu(moja)
      }
      await this.zmenClenstvo((s) => {
        const karty = clenovia.karty()
        const treba = s.retaz.stav.ochrana === 1 && s.mojaRola() === 'hlavny' && karty.size === s.retaz.stav.clenovia.size
        return treba ? { ukon: 'povys', clen: moja.id, karty: [...karty.values()] } : undefined
      })
    } catch {
      // Bez spojenia alebo pri súbehu s iným hlavným účtom; skúsi sa to znova, ale nie dookola.
      this.#ochranuSkusOd = this.teraz() + 60_000
    } finally {
      this.#dokoncujeOchranu = false
    }
  }

  async #vymenKod(): Promise<string> {
    const stary = this.#udaje.zachrana().id
    const kod = novyKod()
    const { koren } = this.#z.ucet
    // Najprv nová záloha, až potom sa zruší stará: v každej chvíli platí aspoň jeden kód.
    await this.#siet(() => nahrajZalohu(this.#v.p, kod, this.#podpisujuci(), koren))
    await this.#v.p.uschova.uloz(USCHOVA.zachrannyKod, kod)
    // Starý kód mohol niekto odpísať. Že ho treba zrušiť, si zariadenie pamätá, kým sa to nepodarí.
    if (stary !== undefined) await this.#db.zapis(['miestne'], async (t) => t.uloz('miestne', [...new Set([...zoznamTextov(await t.daj('miestne', this.#zrusit)), stary])], this.#zrusit))
    await this.#udaje.ulozZachranu(kluceZachrany(kod).id, kod, koren)
    await this.#zrusStareZalohy().catch(() => {})
    return kodNaText(kod)
  }

  /** Zálohy, ktoré treba na serveri zrušiť; zvlášť pre každý účet, ktorý v zariadení bol. */
  get #zrusit(): string {
    return `zrusit_zalohy:${this.#z.ucet.idClena}`
  }
  async #zrusStareZalohy(): Promise<void> {
    const ids = zoznamTextov(await this.#db.citaj(['miestne'], (t) => t.daj('miestne', this.#zrusit)))
    for (const id of ids) {
      // Pád pred zápisom nového kódu: ten v zozname je stále platný a ruší sa až po výmene.
      if (id === this.#udaje.zachrana().id) continue
      await zmazZalohu(this.#v.p, id, this.#podpisujuci())
      await this.#db.zapis(['miestne'], async (t) => t.uloz('miestne', zoznamTextov(await t.daj('miestne', this.#zrusit)).filter((x) => x !== id), this.#zrusit))
    }
  }

  /** Účet je celý dočítaný a záchranný kód v ňom nie je (chyba úložiska alebo pád pri zakladaní). */
  async #doplnKod(): Promise<void> {
    const { koren } = this.#z.ucet
    const kod = await this.#v.p.uschova.nacitaj(USCHOVA.zachrannyKod)
    const stav = kod === undefined ? 'zrusena' : await stavZalohy(this.#v.p, kluceZachrany(kod).id)
    if (kod !== undefined && stav !== 'zrusena') {
      // Zálohu ešte nemá: staršia verzia ho človeku mohla ukázať a on si ho odpísal, preto začne platiť práve ten.
      if (stav === 'chyba') await nahrajZalohu(this.#v.p, kod, this.#podpisujuci(), koren)
      // V úschove mohol ostať aj kód iného účtu; ten tento účet nevráti.
      const zaloha = await korenZKodu(this.#v.p, kodNaText(kod))
      if (rovnakeBajty(zaloha.koren, koren)) return this.#udaje.ulozZachranu(kluceZachrany(kod).id, kod, koren)
    }
    // Nový vydá len zariadenie, v ktorom účet vznikol; iné by ho mohlo predbehnúť s kódom, ktorý ešte neodoslalo.
    if (this.#z.novyKod !== undefined) await this.#vymenKod()
  }

  #overujeZalohu = false
  /** Je záchranná záloha na serveri? Overí sa raz týždenne; ak chýba, nahrá sa (0003 §5.1). */
  async #overZalohu(): Promise<void> {
    if (this.#overujeZalohu || this.#z.spolocne) return
    this.#overujeZalohu = true
    try {
      await this.#zrusStareZalohy().catch(() => {})
      const { id } = this.#udaje.zachrana()
      if (id === undefined) return await this.#doplnKod()
      if (this.#ochranaUctu() === 2 && this.#udaje.ochrana().zaloha !== id) {
        // Záloha z času pred prechodom: kým ju server spája len so starým kľúčom, dala by sa ním aj zmazať.
        const kod = this.#udaje.rozbalKod(this.#z.ucet.koren)
        if (kod !== undefined && kluceZachrany(kod).id === id && (await stavZalohy(this.#v.p, id)) !== 'zrusena') {
          await nahrajZalohu(this.#v.p, kod, this.#podpisujuci(), this.#z.ucet.koren)
          await this.#udaje.zapisOchranu({ odtlacok: this.#ochrana2.ucet.odtlacok, zaloha: id })
        }
      }
      const posledne = objekt(await this.#db.citaj(['miestne'], (t) => t.daj('miestne', 'zaloha')))
      if (posledne['id'] === id && this.teraz() - Number(posledne['cas']) < OVER_ZALOHU_PO) return
      const stav = await stavZalohy(this.#v.p, id)
      if (stav === 'zrusena') {
        // Kód práve vymenilo iné zariadenie účtu a nový ešte neprišiel; o minútu to už budem vedieť.
        await new Promise((s) => setTimeout(s, 60_000))
        if (this.#zatvorene || this.#sukromny?.sync.stav !== 'synchronizovane' || this.#udaje.zachrana().id !== id) return
        // Neprišiel: zariadenie, ktoré kód menilo, výmenu nedokončilo. Zrušený kód sa neoživí, účet dostane nový.
        await this.#vymenKod()
        return
      }
      if (stav === 'chyba') {
        const kod = this.#udaje.rozbalKod(this.#z.ucet.koren)
        if (kod === undefined || kluceZachrany(kod).id !== id) return
        await nahrajZalohu(this.#v.p, kod, this.#podpisujuci(), this.#z.ucet.koren)
      }
      await this.#db.zapis(['miestne'], (t) => t.uloz('miestne', { id, cas: this.teraz() }, 'zaloha'))
    } finally {
      this.#overujeZalohu = false
    }
  }

  async #zmazUcet(): Promise<void> {
    const r = this.#rodina
    if (r?.stav !== undefined) {
      if (r.stav.retaz.stav.clenovia.size === 1 && r.stav.mojaRola() === 'hlavny') await this.#zmazRodinu(r)
      else await this.rodina.opusti({ kopia: false })
    }
    const s = this.#sukromny
    if (s !== undefined) {
      // Záloha až po účte: keby sa zmazanie účtu nepodarilo, záchranný kód musí ďalej platiť.
      await this.#zmazNaServeri(s)
      const { id } = this.#udaje.zachrana()
      if (id !== undefined) await this.#siet(() => zmazZalohu(this.#v.p, id, this.#podpisujuci()))
    }
    await this.#zmazZariadenie(undefined)
  }

  /**
   * Zmaže zo zariadenia všetko. Len po overenom výroku o zablokovaní alebo na pokyn používateľa. Výrok príde vo vlastnom
   * priestore aj v rodine, preto sa druhé volanie pridá k prvému; po neúspechu sa dá skúsiť znova.
   */
  #zmazZariadenie(u: UdalostJadra | undefined): Promise<void> {
    return (this.#mazanie ??= this.#zmazVsetko(u).catch((e: unknown) => {
      this.#mazanie = undefined
      throw e
    }))
  }

  async #zmazVsetko(u: UdalostJadra | undefined): Promise<void> {
    this.odkazy.vypni()
    for (const z of this.#zvonceky) z.odhlas()
    await this.upozornenia.odhlas()
    for (const x of this.#zlozky.values()) await x.sync.vypni()
    await this.spravca.vyprazdni().catch(() => {})
    for (const m of this.spravca.riadky.values()) for (const r of m.values()) this.spravca.zabudni(r.priestor, r.dok)
    // Najprv kľúče: aj keby mazanie databázy prerušil pád, k účtu sa už nikto nedostane.
    await vyprazdniUschovu(this.#v.p.uschova)
    await this.#db.zmazVsetko()
    // Až po uvoľnení zámku: obal po udalosti otvára jadro znova a nesmie dostať `uz_otvorene`.
    await this.zatvor()
    if (u !== undefined) this.#udalost(u)
  }

  // ───────── Nastavenia ─────────

  #vytvorNastavenia(): Nastavenia {
    return {
      ucet: this.#nastaveniaUctu,
      upravUcet: (zmena) => this.#udaje.upravNastavenia(zmena),
      nastavModul: (modul, zapnuty) => this.#udaje.nastavPriznak('moduly', modul, zapnuty),
      oznacUvod: (modul) => this.#udaje.nastavPriznak('uvody', modul, true),
      zariadenie: (kluc, predvolene) => this.#nastaveniaZariadenia.zariadenie(kluc, predvolene),
      nacitajZariadenie: (kluc, predvolene) => this.#nastaveniaZariadenia.nacitajZariadenie(kluc, predvolene),
      nastavZariadenie: (kluc, hodnota) => this.#nastaveniaZariadenia.nastavZariadenie(kluc, hodnota),
    }
  }

  // ───────── Synchronizácia ─────────

  #vytvorSynchronizaciu(): Synchronizacia {
    return {
      stav: this.#stavSync,
      teraz: () => {
        clearTimeout(this.#uspatie)
        this.#navraty++
        for (const x of this.#zlozky.values()) x.sync.teraz()
        this.odkazy.teraz()
        this.upozornenia.server.over()
      },
      odosli: () => {
        for (const x of this.#zlozky.values()) x.sync.hned()
      },
      cerstvost: (priestor) => {
        const z = this.#zlozky.get(priestor)
        if (z === undefined) throw new Chyba('nenajdene')
        return z.cerstvost
      },
      predzvesti: this.#predzvesti,
      dotiahni: async (priestor, najviac = 2000) => {
        const z = this.#zlozky.get(priestor)
        if (z === undefined) throw new Chyba('nenajdene')
        z.sync.teraz()
        this.#prepocitajCerstvost(z)
        const { cerstvost } = z
        if (cerstvost.nahliadni().aktualne) return true
        return new Promise((s) => {
          let zrus = (): void => {}
          const koniec = (v: boolean): void => {
            clearTimeout(casovac)
            zrus()
            s(v)
          }
          const casovac = setTimeout(() => koniec(false), najviac)
          zrus = cerstvost.subscribe((c) => void (c.aktualne && queueMicrotask(() => koniec(true))))
        })
      },
      predPozadim: async (moznosti) => {
        const zavriPo = moznosti?.zavriPo ?? (this.#v.p.platforma === 'web' || this.#v.p.platforma === 'windows' ? ZAVRI_PO : 0)
        const navraty = this.#navraty
        for (const x of this.#zlozky.values()) x.sync.odisielDoPozadia()

        // Aj keď sa niečo nepodarilo uložiť, zvyšok má odísť; chyba sa vráti až na konci.
        const ulozene = this.spravca.ulozVsetko()
        await ulozene.catch(() => {})
        const vsetky = [...this.#zlozky.values()].map((x) => {
          x.sync.hned()
          return x.sync.pokoj()
        })
        await Promise.race([Promise.all([...vsetky, this.upozornenia.predPozadim()]).then(() => Promise.all(this.#zvonceky.map((z) => z.predPozadim()))), new Promise((s) => setTimeout(s, 3000))])
        // Človek sa mohol vrátiť, kým sa odosielalo; vtedy sa už nezaspáva. Neskorší návrat uspatie zruší.
        if (navraty === this.#navraty) {
          clearTimeout(this.#uspatie)
          this.#uspatie = setTimeout(() => {
            for (const x of this.#zlozky.values()) x.sync.uspi()
          }, zavriPo)
        }
        await ulozene
      },
      udalosti: (prijemca) => {
        this.#prijemcovia.add(prijemca)
        const cakajuce = this.#cakajuceUdalosti
        this.#cakajuceUdalosti = []
        for (const u of cakajuce) prijemca(u)
        return () => this.#prijemcovia.delete(prijemca)
      },
    }
  }

  #vypocitajStav(): StavSynchronizacie {
    const vsetky = [...this.#zlozky.values()]
    // Rodina, z ktorej ma odobrali alebo ktorú zmazali, sa do stavu neráta: niet čo a kam poslať.
    const zlozky = vsetky.filter((x) => !x.sync.ukoncena)
    // Zmazaný účet alebo spoločné zariadenie bez rodiny však nesmú tvrdiť, že je všetko odoslané.
    const niktoNeposiela = this.#sukromny?.sync.ukoncena === true || (vsetky.length > 0 && zlozky.length === 0)
    const stavy = new Set(zlozky.map((x) => x.sync.stav))
    const poradie = ['chyba', 'stara_verzia', 'pozastavene', 'offline', 'synchronizuje'] as const
    let [caka, fotkyBezMiesta] = [0, 0]
    for (const x of zlozky) {
      for (const r of this.spravca.riadky.get(x.priestor.kontext.id)?.values() ?? []) {
        if (!(r.spinavy || r.overNahrobok || r.hned_caka)) continue
        if (x.sync.bezMiesta(r.dok)) fotkyBezMiesta++
        else caka++
      }
    }
    const naposledy = zlozky.map((x) => x.sync.naposledy).filter((x) => x !== undefined)
    const plne = zlozky.some((x) => x.sync.plne)
    const cakaNaKluc = zlozky.some((x) => x.sync.cakaNaKluc)
    const kod = zlozky.some((x) => ([0, 1] as const).some((o) => this.spravca.neulozenych(x.priestor.kontext.id, o) > 0))
      ? KOD.plneZariadenie
      : caka === 0
        ? undefined
        : stavy.has('stara_verzia')
          ? KOD.staraVerzia
          : plne || stavy.has('chyba')
            ? KOD.odmietnute
            : cakaNaKluc
              ? KOD.cakaNaKluc
              : stavy.has('pozastavene')
                ? KOD.plnyServer
                : zlozky.some((x) => x.sync.pomala)
                  ? KOD.pomale
                  : undefined
    return {
      ...(kod === undefined ? {} : { kod }),
      stav: niktoNeposiela ? 'chyba' : zlozky.length === 0 ? 'offline' : (poradie.find((s) => stavy.has(s)) ?? 'synchronizovane'),
      caka,
      cakajucePrilohy: 0,
      ...(naposledy.length === zlozky.length && naposledy.length > 0 ? { naposledy: Math.min(...naposledy) } : {}),
      nezobrazitelneZmeny: zlozky.some((x) => x.prijimac.odlozenych('verzia') > 0),
      plne,
      fotkyBezMiesta,
      prilohyNaServeri: false,
      cakaNaKluc,
    }
  }

  #uspatie: ReturnType<typeof setTimeout> | undefined
  #uloz: ReturnType<typeof setTimeout> | undefined
  /** Koľkokrát sa človek vrátil do aplikácie. */
  #navraty = 0

  #prepocitajCerstvost(z: Zlozka): void {
    const { aktualne, k } = z.sync.cerstvost
    const caka: string[] = []
    for (const r of this.spravca.riadky.get(z.priestor.kontext.id)?.values() ?? []) if (r.spinavy || r.overNahrobok || r.hned_caka) caka.push(r.dok)
    // Kým je stav aktuálny, čas by sa menil stále; ukazuje sa až vtedy, keď aktuálny nie je.
    const nova: Cerstvost = { aktualne, ...(aktualne || k === undefined ? {} : { k }), caka }
    if (JSON.stringify(nova) !== JSON.stringify(z.cerstvost.nahliadni())) z.cerstvost.nastav(nova)
  }

  readonly #predzvesti = new Hodnota<readonly Predzvest[]>([], true)
  #prepocitajPredzvesti(): void {
    const nove = spojPredzvesti([...this.#zlozky.values()].flatMap((z) => z.predzvesti.ukazane))
    if (JSON.stringify(nove) !== JSON.stringify(this.#predzvesti.nahliadni())) this.#predzvesti.nastav(nove)
  }

  #prepocitajStav(): void {
    this.#naplanuj('stav', () => {
      for (const z of this.#zlozky.values()) {
        this.#prepocitajCerstvost(z)
        z.predzvesti.prepocitaj()
      }
      this.#prepocitajPredzvesti()
      this.#ohlasSpojenieDorucovaniu()
      const novy = this.#vypocitajStav()
      const stary = this.#stavSync.nahliadni()
      if (JSON.stringify(novy) !== JSON.stringify(stary)) this.#stavSync.nastav(novy)
      if (novy.fotkyBezMiesta !== stary.fotkyBezMiesta) this.prilohy.obnovVsetky()
      this.#prepocitajOchranu()
      void this.#dokonciOchranu()
    })
  }

  #ohlasSpojenieDorucovaniu(): void {
    const s = this.#sukromny?.sync
    const zive = [...this.#zlozky.values()].filter((x) => !x.sync.ukoncena)
    this.upozornenia.server.spojenie({ pripojene: s?.pripojena === true, sukromny: s?.cerstvost.aktualne === true, vsetky: zive.every((x) => x.sync.cerstvost.aktualne) })
    for (const z of this.#zvonceky) z.spojenie(this.#rodina?.sync.pripojena === true)
  }

  /** Strop nových spojení jedného zariadenia s jedným priestorom (0002 §9). */
  #smieSpojenie(id: IdHex): number | undefined {
    const cas = this.teraz()
    if (this.#nepripajatDo > cas) return this.#nepripajatDo
    const casy = (this.#spojenia.get(id) ?? []).filter((c) => c > cas - DEN && c <= cas)
    const zaHodinu = casy.filter((c) => c > cas - HODINA)
    if (casy.length >= SPOJENI_ZA_DEN) return casy[0]! + DEN
    if (zaHodinu.length >= SPOJENI_ZA_HODINU) return zaHodinu[0]! + HODINA
    return undefined
  }

  #spojenieDoslo(id: IdHex): void {
    const cas = this.teraz()
    this.#spojenia.set(id, [...(this.#spojenia.get(id) ?? []).filter((c) => c > cas - DEN && c <= cas), cas])
    // Počítadlo prežije reštart; zlyhanie zápisu spojeniu nebráni.
    const ulozit = [...this.#spojenia]
    void this.#db.zapis(['miestne'], (t) => t.uloz('miestne', ulozit, 'spojenia')).catch(() => {})
  }

  #odlozSpojenia(cas: number): void {
    this.#nepripajatDo = Math.max(this.#nepripajatDo, cas)
    const hodnota = this.#nepripajatDo
    void this.#db.zapis(['miestne'], (t) => t.uloz('miestne', hodnota, 'nepripajat-do')).catch(() => {})
  }

  // ───────── Rozhranie ─────────

  get sukromny(): PriestorJadra | undefined {
    return this.#sukromny?.priestor
  }
  priestor(id: IdPriestoru): Priestor | undefined {
    return this.#zlozky.get(id)?.priestor
  }
  ja(_priestor: IdPriestoru): IdClena {
    return this.#z.ucet.idClena
  }

  async zmazMiestne(priestor: IdPriestoru): Promise<void> {
    const z = this.#zlozky.get(priestor)
    if (z === undefined) throw new Chyba('nenajdene')
    if (z.sync.riadok.zmazany === undefined) throw new Chyba('neplatne', 'Priestor nie je zmazaný')
    if (z === this.#rodina) await this.#zabudniRodinu(z)
    else await this.#zmazZariadenie(undefined)
  }

  async zatvor(): Promise<void> {
    if (this.#zatvorene) return
    if (typeof window !== 'undefined') window.removeEventListener('online', this.#online)
    this.odkazy.vypni()
    this.upozornenia.zatvor()
    for (const z of this.#zvonceky) z.zatvor()
    clearTimeout(this.#uloz)
    try {
      await this.#v.parovanie.zrusVsetko()
      for (const x of this.#zlozky.values()) {
        x.predzvesti.zatvor()
        await x.sync.vypni()
      }
      this.#zatvorene = true
      await this.spravca.zatvorVsetko()
    } finally {
      this.#zatvorene = true
      this.#db.zatvor()
      this.#v.uvolni()
    }
  }

  /** Priestor iného účtu, do ktorého sa pred prechodom naň skopírujú poznámky; nesynchronizuje sa. */
  docasnyPriestor(ucet: KluceUctu): PriestorJadra {
    const k: KontextPriestoru = {
      ...this.#kontext(ucet.sukromny.id, 'sukromny', () => undefined),
      ja: ucet.idClena,
      semienko: (okruh) => (okruh === 0 ? ucet.sukromny.semienko : undefined),
    }
    const priestor: PriestorJadra = new PriestorJadra(k, this.#info(k, undefined, ''), (): PriestorJadra => priestor, { pocet: () => new Hodnota(0, true), pouzi: async () => {} })
    this.#docasny = priestor
    return priestor
  }
  #docasny: PriestorJadra | undefined

  /** Vstup do rodiny s účtom, ktorý už v zariadení je. */
  async vstupDoRodiny(rodina: ZaznamKlucenky, meno: string): Promise<void> {
    if (this.#rodina !== undefined) throw new Chyba('bez_prava', 'Účet už v rodine je')
    await this.#udaje.ulozKluce(rodina)
    await this.#zosuladRodinu(undefined)
    if (this.#profil.nahliadni().meno === '') await this.nastavMeno(meno)
  }

  /** Meno, ktoré nový člen zadal pri párovaní. */
  nastavMeno(meno: string): Promise<void> {
    return this.#udaje.upravProfil({ meno })
  }

  /** Po pripojení k inému účtu: toto jadro končí, obal otvorí nové. */
  async ukonciPoZmeneUctu(): Promise<void> {
    for (const z of this.#zvonceky) z.odhlas()
    await this.upozornenia.odhlas()
    await this.zatvor()
    this.#udalost({ druh: 'ucet_zmeneny' })
  }

  spusti(): this {
    this.#sietZapnuta = true
    this.zapniSiet()
    this.odkazy.teraz()
    for (const [priestor, x] of this.#zlozky) if (x.sync.riadok.zmazany !== undefined) this.#udalost({ druh: 'priestor_zmazany', priestor })
    return this
  }
}

/**
 * Skopíruje obsah jedného okruhu do iného priestoru: dokumenty s náhodným Id ako nové, záznamy
 * dokumentov s odvodeným Id do dokumentov rovnakého druhu v cieli (0001 §3 zásada 5, P6).
 */
export async function kopirujPriestor(zdroj: PriestorJadra, ciel: PriestorJadra, okruh: CisloOkruhu): Promise<readonly Id[]> {
  await zdroj.poznamky.zosity.kopirujDo(ciel.poznamky.zosity)
  await zdroj.poznamky.stitky.kopirujDo(ciel.poznamky.stitky)
  await zdroj.zoznamy.kopirujNakupDo(ciel.zoznamy)
  await zdroj.pripomienky.kopirujDo(ciel.pripomienky)
  await zdroj.terminy.kopirujDo(ciel.terminy)
  if (ciel.mojiLudia !== undefined) await zdroj.mojiLudia?.kopirujDo(ciel.mojiLudia)
  // Rozpočet dospelých sa z rodiny neodnáša, ako ani ich poznámky.
  const rozpocet = zdroj.rozpocty.rozpocet
  if (rozpocet?.okruh === okruh && ciel.rozpocty.rozpocet !== undefined) await rozpocet.kopirujDo(ciel.rozpocty.rozpocet)
  const { spravca, id } = zdroj.kontext
  const nove: Id[] = []
  const [recepty, poznamky, zoznamy] = [new Map<Id, Id>(), new Map<Id, Id>(), new Map<Id, Id>()]
  const predvoleny = zdroj.zoznamy.hlavicky.predvolenyKam.dok
  const cielovyPredvoleny = ciel.zoznamy.hlavicky.predvolenyKam.dok
  for (const r of [...(spravca.riadky.get(id)?.values() ?? [])]) {
    if (r.okruh !== okruh || r.zmazaneTrvalo || r.hlavicka === undefined || objekt(r.hlavicka)['zmazane'] !== undefined) continue
    if (r.dok === predvoleny) await zdroj.zoznamy.hlavicky.vlozPolozkyDo(predvoleny, ciel.zoznamy.hlavicky, cielovyPredvoleny)
    else if (r.druh === 'poznamka') poznamky.set(r.dok, await zdroj.poznamky.kopiruj(r.dok, ciel.kontext, 0))
    else if (r.druh === 'zoznam') zoznamy.set(r.dok, await zdroj.zoznamy.hlavicky.kopiruj(r.dok, ciel.kontext, 0))
    else if (r.druh === 'recept') recepty.set(r.dok, await zdroj.recepty.dokumenty.kopiruj(r.dok, ciel.kontext, 0))
  }
  // Skopírovaný recept má nové Id a jedálniček sa naň odvoláva.
  await zdroj.recepty.kopirujJedalnicekDo(ciel.recepty, recepty)
  // Aj poznámka, ktorá vznikla z nápadu.
  const napady = zdroj.mojeNapady
  if (napady !== undefined && ciel.mojeNapady !== undefined && spravca.riadok(id, napady.kam.dok) !== undefined)
    await napady.kopirujDo(ciel.mojeNapady, undefined, (m) => {
      const nova = poznamky.get(String(m.get('poznamka_id')))
      if (nova !== undefined) m.set('poznamka_id', nova)
    })
  // Kartičky ukazujú na skopírované veci.
  const kopie = new Map([[predvoleny, cielovyPredvoleny], [PRIPNUTY_JEDALNICEK, PRIPNUTY_JEDALNICEK], ...recepty, ...poznamky, ...zoznamy])
  await ciel.nastenky.prepojZRodiny(kopie)
  await zdroj.nastenky.kopirujDo(ciel.nastenky, kopie)
  await zdroj.zahrada.kopirujDo(ciel.zahrada)
  nove.push(...zoznamy.values(), ...poznamky.values(), ...recepty.values())
  return nove
}

