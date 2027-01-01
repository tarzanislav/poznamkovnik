// SPDX-License-Identifier: AGPL-3.0-only
//
// Jeden priestor (0002 §8.1): rady obálok, reťaz členstva, balíky kľúčov, náhrobky a spojenia.
//
// Pravidlá, na ktorých stojí, že sa nič nestratí:
//  1. Správy sa spracúvajú po jednej (`vRade`), lebo overenie podpisu je asynchrónne a objekt by
//     medzitým začal ďalšiu. Poradie správ jedného spojenia aj medzi spojeniami tak ostáva.
//  2. Najprv sa overia podpisy, potom sa v jednom `transactionSync` skontroluje epocha, pridelí `por`
//     a zapíše. Medzi kontrolou a zápisom nie je žiadne `await`.
//  3. `prijate` sa posiela až po zápise; Cloudflare odchádzajúcu správu zdrží, kým zápis nie je trvalý.
//  4. Do záznamov (logov) sa nezapisuje nič.
import { DurableObject } from 'cloudflare:workers'
import {
  type Bajty, type BalikKluca, balikPlati, CASY, ChybaProtokolu, type CisloOkruhu, dekodujBalik, dekodujObalku, dekodujSpravuKlienta,
  dekodujOsvedcenie2, dekodujZablokuj, dekodujZaznam, dekodujZmazPriestor, type DruhPriestoruNaSieti, DEN, DLZKA_HLAVICKY, DLZKA_PODPISU, DLZKA_STOPY, HODINA, type IdHex, kodujSpravuServera,
  LIMITY, maPravoNaOkruh, naHex, NULOVA_HLAVA, type Ochrana, type PlnaObalka, podpisujeAko, PING, PONG, PRAZDNA_RETAZ, type PredzvestServera, rovnakeBajty, type RolaClena,
  type SpravaKlienta, type SpravaServera, type StavRetaze, type Stopa, textAhoj, textBalika, textPrijatejObalky, textZaloz,
  VERZIA_OCHRANY2, VERZIA_PROTOKOLU, type VysledokObalky, ZATVORENIE, zHex,
} from '@poznamkovnik/protokol'
import {
  bezStarych, bezZariadenia, type Dorucenie, maOdber, najblizsi, odtlacokAdresy, poDoruceni, prehlad, prijmi, splatne, type StavUctu, vysledok,
  type VysledokDorucenia,
} from './budiky'
import { denUtc, najblizsiaPolnoc, teraz } from './hodiny'
import {
  idClena, idSukromneho, idZariadenia, type Karta2Clena, overKartu, overKartu2, overOsvedcenie, overOsvedcenie2, overPodpis, overPodpis2, overZaznam, podpisalClen, podpisalZablokovanie, sha256,
} from './overenie'
import { nastavenie, objektBrana, type Prostredie } from './prostredie'
import { BEZ_OBMEDZENIA } from './schranka'
import {
  bezZvoncekov, dnesnyStav, type DruhZvonceka, druhZvonceka, klucZRiadku, type KlucZvonceka, klucZvonceka, konciNajskor, mamZvoncek, poVymene, poZvoneni, prazdnyStav, riadokZvonceka,
  skoncene, splatneZvonenia, type StavZvonceka, videne, zariadenieZvonceka, zazvon, type Zazvonenie, zoSpravy, type Zvoncek, type Zvonceky, zvoncekyDruhu, zvoniNajskor,
} from './zvoncek'

/** Príloha spojenia; prežije uspanie objektu (0002 §8.2). Zatvorené spojenie má prílohu `null`. */
type Spojenie =
  | { readonly stav: 'vyzva'; readonly nonce: Uint8Array; readonly od: number; readonly adresa: string }
  | Prihlasene
interface Prihlasene {
  readonly stav: 'prihlasene'
  readonly zariadenie: IdHex
  readonly clen: IdHex
  readonly identitaPk: Bajty
  /** Odtlačok identity, ak sa prihlásilo protokolom 2; karta je v reťazi alebo v `meta`, sem by sa nezmestila. */
  readonly odtlacok?: Bajty
  readonly rola: RolaClena
  readonly zarPodpisPk: Bajty
  /** Riadky prečítané cez toto spojenie, ktoré ešte nie sú v `meta`. Uspatie prežijú a nestoja zápis (0002 §9). */
  readonly citane?: number
  /** Predzvesti zariadenia, najviac jedna na okruh. Zapíšu sa, až keď sa spojenie zavrie skôr, než zmeny odišli (0008). */
  readonly caka?: readonly Cakajuce[]
}
/** Čo o prihlasujúcom sa dokázalo osvedčenie a podpis výzvy; rolu určí až priestor. */
type Totoznost = Pick<Prihlasene, 'zariadenie' | 'clen' | 'identitaPk' | 'odtlacok' | 'zarPodpisPk'>
type Cakajuce = Omit<PredzvestServera, 'zariadenie' | 'clen'>
/** Predzvesť zariadenia, ktoré odišlo; riadok `caka:<zariadenie>:<okruh>` v `meta`. */
interface Zanechana extends Cakajuce {
  readonly clen: IdHex
}
const ZANECHANA = 'caka:'
/** Zariadenie sa odpojilo skôr, než odoslalo všetko. */
const KOD_ODPOJENE = 2
/** Od tohto kódu je príčinou niečo, čo zapnutie zariadenia nevyrieši. */
const KOD_PREKAZKA = 5

type Sprava<T extends SpravaKlienta['typ']> = Extract<SpravaKlienta, { typ: T }>
type Chyba = Omit<Extract<SpravaServera, { typ: 'chyba' }>, 'typ'>
interface PrijataObalka {
  readonly obalka: PlnaObalka
  readonly bajty: Bajty
  readonly stopa: Bajty
}
type Posudena = PrijataObalka | { readonly dok: IdHex | null; readonly kod: 'nespravne' | 'plny' }

/** Bajty sa do SQL zapisujú ako `Uint8Array`, čítajú sa ako `ArrayBuffer`. */
type Hodnota = SqlStorageValue | Bajty

const MB = 1_000_000
const KVOTA_ZMIEN = { sukromny: 5 * MB, rodinaNaUcet: 10 * MB }
const KVOTA_PRILOH = { sukromny: 10 * MB, rodinaNaUcet: 20 * MB }
/** Po toľkých zapísaných riadkoch sa počet ohlási bráne (0002 §9). */
const RIADKOV_NA_HLASENIE = 200
/**
 * Najviac riadkov, ktoré jeden priestor zapíše za deň. Bežne je ich do sto; strop nedovolí, aby jeden účet
 * minul denný rozpočet všetkým. Kto má naraz viac, pokračuje po polnoci.
 */
const RIADKOV_ZA_DEN = { sukromny: 5_000, rodina: 10_000 }
/**
 * Nový priestor má prvé dni (`CERSTVE_DNI`) menší podiel zápisov, čítania aj rezervy. Účet si založí ktokoľvek a koľko
 * chce; bežnému človeku to stačí aj na prvé stovky poznámok, zvyšok odíde po polnoci.
 */
const CERSTVY = { riadkov: 1_000, citani: 30_000, rezerva: 100 }
/**
 * Rezerva nad denným stropom: mazanie a správa rodiny musia prejsť, aj keď sa už písať nedá. Riadenie má
 * dvojnásobok, aby odobratie člena nezablokoval ten, kto rezervu minul náhrobkami.
 */
const REZERVA_RIADKOV = 200
/**
 * Koľko bajtov náhrobkov prejde pri plnej kvóte; pri bežnej veľkosti sú to tisíce zmazaných vecí. Každý deň sa časť
 * vyčerpanej rezervy vráti, aby sa plný priestor dal upratovať aj potom, keď ju raz minie.
 */
const REZERVA_BAJTOV = 500_000
const REZERVA_BAJTOV_DENNE = 50_000
/** Reťaz a balíky sa nesmú zastaviť pre plnú kvótu: po odobratí člena kvóta klesne a práve vtedy treba nový kľúč. */
const RIADENIE_NAJVIAC = KVOTA_ZMIEN.rodinaNaUcet * LIMITY.clenovRodiny + MB
const NASOBOK_REZERVY = { zmena: 0, nahrobok: 1, riadenie: 2 } as const
type Zapis = keyof typeof NASOBOK_REZERVY
/**
 * Najviac prečítaných riadkov jedného priestoru za deň. Plný rad má najviac asi 21 000 riadkov na 5 MB kvóty,
 * teda 21 000 v súkromnom priestore a 250 000 v rodine šiestich ľudí. Podiel je niekoľko úplných stiahnutí
 * v jeden deň; zastaví zariadenie, ktoré rad sťahuje dookola.
 */
const CITANI_ZA_DEN = { sukromny: 300_000, rodina: 1_000_000 }
/**
 * Nad podielom sa ešte dočíta krátky koniec radu, členstvo a kľúče: kto má skoro všetko, nech ho slučka iného
 * zariadenia v rodine nezastaví.
 */
const REZERVA_CITANI = 20_000
const KONIEC_RADU = 500
/** Po toľkých prečítaných riadkoch sa počet uloží (jeden zapísaný riadok), pri zatvorení spojenia už skôr. */
const CITANI_NA_ULOZENIE = 2_000
const CITANI_PRI_ODCHODE = 200
/** Po toľkých uložených sa ohlási bráne; k hláseniu zápisov sa pridá už od desatiny. */
const CITANI_NA_HLASENIE = 10_000
/** Prihlásené spojenia jedného priestoru. */
const SPOJENI_NAJVIAC = 100
/** Neprihlásené majú vlastný strop: nech ich je koľkokoľvek, členovi miesto nevezmú. Celá rodina sa doň zmestí naraz. */
const NEPRIHLASENYCH_NAJVIAC = 32
const ZARIADENI_NA_UCET = 100
const SPOJENI_ZA_HODINU = 30
const SPOJENI_ZA_DEN = 200
/** Ochrana 2 (0026) v `meta`: jej číslo a pri súkromnom priestore karta vlastníka. */
const OCHRANA = 'ochrana'
const KARTA2 = 'karta2'
/** Koľko dokumentov natrvalo zmaže jeden budík; zvyšok hneď ďalší. */
const ZMAZANI_NARAZ = 1_000
/** Zmestí sa doň aj obnova rodiny s tisícmi zmien členstva; veľké rámce neznámeho sa ani nerozoberajú. */
const RAMEC_PRED_PRIHLASENIM = 1_100_000
/** Ako často sa pri zariadení obnoví, kedy bolo naposledy videné. Denný zápis za každé by bol tretinou všetkých. */
const VIDENE_PO = 7 * DEN
/** Ako dlho smie spojenie mlčať medzi výzvou a prihlásením. */
const CAKANIE_NA_AHOJ = 60_000
/** Stav budíkov účtu (0009 B2) v `meta`. */
const BUDIKY_UCTU = 'budiky'
/** Uloženie zvončeka a zazvonenie jedného zariadenia za minútu, pre každý druh zvlášť; bežne je to jedno. */
const ZVONCEKOV_ZA_MINUTU = 12
/** Kedy sa má komu v rodine zvoniť (0019, 0022), v `meta`; zvončeky zariadení majú vlastné riadky (`riadokZvonceka`). */
const ZVONENIA = 'zvonenia'
/** Služba, ktorá dovtedy neodpovie, sa berie ako nedostupná. */
const CAKANIE_NA_SLUZBU = 10_000
/** Keď po odovzdávanom upozornení žiadne ďalšie nečaká, budík zazvoní o toľko: keby objekt medzitým skončil, doručí ho. */
const POISTKA_DORUCENIA = 60_000
/** Obsluha budíka po chybe. */
const PO_CHYBE_BUDIKA = 900_000
/** Po takom čase bez pripojenia server zabudne aj adresy odberov. */
const ODBERY_BEZ_PRIPOJENIA = 60 * DEN

/**
 * Tabuľky prvej verzie. Po vydaní sa nemenia; ďalšia verzia smie len pridať tabuľku alebo stĺpec, ktorý smie byť
 * prázdny. Zápisy preto vždy menujú stĺpce: po návrate na predošlú verziu servera tabuľky ostanú novšie.
 */
const TABULKY = [
  'CREATE TABLE meta(k TEXT PRIMARY KEY, v) WITHOUT ROWID',
  'CREATE TABLE zmeny_0(por INTEGER PRIMARY KEY, dok BLOB NOT NULL, druh INTEGER NOT NULL, stopa BLOB NOT NULL, data BLOB NOT NULL)',
  'CREATE TABLE zmeny_1(por INTEGER PRIMARY KEY, dok BLOB NOT NULL, druh INTEGER NOT NULL, stopa BLOB NOT NULL, data BLOB NOT NULL)',
  'CREATE TABLE clenstvo(n INTEGER PRIMARY KEY, data BLOB NOT NULL)',
  'CREATE TABLE kluce(okruh INTEGER, epocha INTEGER, pre TEXT, data BLOB NOT NULL, PRIMARY KEY(okruh, epocha, pre)) WITHOUT ROWID',
  'CREATE TABLE nahrobky(okruh INTEGER, dok BLOB, zmazat_po INTEGER NOT NULL, hotovo INTEGER NOT NULL, prilohy TEXT NOT NULL, PRIMARY KEY(okruh, dok)) WITHOUT ROWID',
  'CREATE TABLE zablokovane(clen TEXT, zariadenie TEXT, vyrok BLOB NOT NULL, PRIMARY KEY(clen, zariadenie)) WITHOUT ROWID',
  'CREATE TABLE zariadenia(clen TEXT, zariadenie TEXT, naposledy INTEGER NOT NULL, PRIMARY KEY(clen, zariadenie)) WITHOUT ROWID',
] as const

export class Priestor extends DurableObject<Prostredie> {
  /** Nastavenia priestoru z tabuľky `meta`; prázdne, kým priestor neexistuje. */
  private meta = new Map<string, Hodnota>()
  private rada: Promise<unknown> = Promise.resolve()
  private retaz: StavRetaze | undefined
  /** Zapísané riadky, ktoré nie sú obálkami; obálky sa počítajú z `por` (0002 §9). */
  private ineRiadky = 0
  /** Prečítané riadky, ktoré ešte nie sú ani v prílohe spojenia, ani v `meta`. */
  private precitane = 0
  private readonly minuta = new Map<string, { od: number; pocet: number }>()
  private readonly spojenia = new Map<IdHex, number[]>()
  /** Predzvesti spojení, ktoré sa už zavreli, ale ich posledné správy sa ešte spracúvajú. */
  private readonly odchadzajuce = new Map<WebSocket, readonly Cakajuce[]>()

  constructor(ctx: DurableObjectState, env: Prostredie) {
    super(ctx, env)
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair(PING, PONG))
    this.nacitajMeta()
  }

  private nacitajMeta(): void {
    this.meta.clear()
    const je = this.sql("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'meta'").length > 0
    if (je) for (const r of this.sql<{ k: string; v: SqlStorageValue }>('SELECT k, v FROM meta')) this.meta.set(r.k, r.v)
  }

  // ───────────── Spojenie ─────────────

  override fetch(request: Request): Response {
    const [klient, server] = Object.values(new WebSocketPair()) as [WebSocket, WebSocket]
    const odpoved = new Response(null, { status: 101, webSocket: klient })
    const vyrok = this.vyrok()
    if (vyrok) {
      server.accept()
      this.odmietni(server, { kod: 'zmazany_priestor', vyrok }, ZATVORENIE.zmazanyPriestor)
      return odpoved
    }
    const cas = teraz()
    // Kto sa neprihlásil včas, a pri plnom počte najstarší z čakajúcich, uvoľní miesto novému spojeniu.
    // Člen sa prihlási hneď po výzve, takže ho nové cudzie spojenia nestihnú predbehnúť.
    const cakajuce = this.ctx.getWebSockets()
      .flatMap((ws) => {
        const s = priloha(ws)
        return s?.stav === 'vyzva' ? [{ ws, od: s.od }] : []
      })
      .sort((a, b) => a.od - b.od)
    const nadbytok = cakajuce.length - NEPRIHLASENYCH_NAJVIAC + 1
    cakajuce.forEach(({ ws, od }, i) => {
      if (i < nadbytok || od + CAKANIE_NA_AHOJ < cas) this.zavri(ws, ZATVORENIE.neprihlasene)
    })
    this.ctx.acceptWebSocket(server)
    const nonce = crypto.getRandomValues(new Uint8Array(32))
    const generacia = this.generacia()
    server.serializeAttachment({
      stav: 'vyzva', nonce, od: cas,
      // Adresu treba len na strop zakladania; pri existujúcom priestore sa nedrží.
      adresa: generacia === null ? (request.headers.get('x-adresa') ?? '') : '',
    } satisfies Spojenie)
    posliSpravu(server, {
      typ: 'vyzva', nonce, generacia, cas_servera: cas,
      // Najvyšší protokol je ochrana priestoru; nový sa dá založiť s ktoroukoľvek. Najnižší ostáva 1 aj po prechode: stará
      // aplikácia inak skončí už tu a odpojené zariadenie by sa o svojom odpojení nikdy nedozvedelo (0026 §4.1).
      protokol_min: VERZIA_PROTOKOLU, protokol_max: generacia === null ? VERZIA_OCHRANY2 : this.ochrana(),
      aplikacia_min: this.env.APLIKACIA_MIN,
    })
    return odpoved
  }

  override webSocketMessage(ws: WebSocket, data: string | ArrayBuffer): Promise<void> {
    return this.vRade(async () => {
      try {
        await this.spracuj(ws, data)
      } catch (e) {
        this.zlyhanie(ws, e)
      }
      this.odlozCitanie(ws)
      await this.ohlasRiadky(RIADKOV_NA_HLASENIE)
    })
  }

  override webSocketClose(ws: WebSocket): Promise<void> {
    return this.odisiel(ws)
  }
  override webSocketError(ws: WebSocket): Promise<void> {
    return this.odisiel(ws)
  }
  private odisiel(ws: WebSocket): Promise<void> {
    const s = priloha(ws)
    const clen = s?.stav === 'prihlasene' ? s : undefined
    if (clen?.caka) this.odchadzajuce.set(ws, clen.caka)
    // Bez vlastného `close` by spojenie ostalo napoly otvorené a klient by čakal na jeho koniec.
    this.zavri(ws, ZATVORENIE.odchod)
    return this.vRade(() => {
      // Cudzie spojenia nesmú vedieť vynútiť zápis každú chvíľu.
      if (clen) {
        this.odlozCitanie(undefined, CITANI_PRI_ODCHODE)
        this.ohlasPritomnych()
        this.zanechajPredzvest(clen, this.odchadzajuce.get(ws))
        this.odchadzajuce.delete(ws)
        this.obnovVidene(clen)
      }
      return this.poslednyOdisiel()
    })
  }
  private async poslednyOdisiel(): Promise<void> {
    if (this.prihlasene().length === 0) await this.ohlasRiadky(RIADKOV_NA_HLASENIE / 4)
  }

  private vRade(uloha: () => Promise<void>): Promise<void> {
    const beh = this.rada.then(uloha)
    this.rada = beh.catch(() => undefined)
    return beh
  }

  /** Nečakaná chyba. Klient bez `prijate` pošle dokument znova, preto sa nič nestratí. */
  private zlyhanie(ws: WebSocket, e: unknown): void {
    // Transakcia sa vrátila, stav v pamäti nemusí sedieť s úložiskom: načíta sa znova.
    this.odznova()
    if (jeVycerpanyLimit(e)) {
      posliSpravu(ws, { typ: 'chyba', kod: 'preplnene', skus_po: najblizsiaPolnoc(teraz()) })
      return
    }
    this.zavri(ws, ZATVORENIE.chyba)
  }

  private odznova(): void {
    this.retaz = undefined
    this.budik = undefined
    this.budikyUctu = undefined
    this.zvonenie = undefined
    this.zvoncekyRodiny = undefined
    this.nacitajMeta()
  }

  private async spracuj(ws: WebSocket, data: string | ArrayBuffer): Promise<void> {
    const spojenie = priloha(ws)
    if (!spojenie) return
    let sprava: SpravaKlienta
    try {
      if (typeof data === 'string') throw new ChybaProtokolu('poskodene', 'textový rámec')
      if (spojenie.stav === 'vyzva' && data.byteLength > RAMEC_PRED_PRIHLASENIM) throw new ChybaProtokolu('velke', 'správa')
      sprava = dekodujSpravuKlienta(new Uint8Array(data))
    } catch (e) {
      if (!(e instanceof ChybaProtokolu)) throw e
      // Neznámy typ môže poslať novšia aplikácia; spojenie ostáva (0002 §7).
      if (spojenie.stav === 'prihlasene') posliSpravu(ws, { typ: 'chyba', kod: 'nespravne' })
      else this.odmietni(ws, { kod: 'nespravne' }, ZATVORENIE.neprihlasene)
      return
    }
    try {
      if (spojenie.stav === 'vyzva') {
        if (sprava.typ === 'ahoj') await this.ahoj(ws, spojenie.nonce, sprava)
        else if (sprava.typ === 'zaloz') await this.zaloz(ws, spojenie.nonce, spojenie.adresa, sprava)
        else this.odmietni(ws, { kod: 'nespravne', na: sprava.typ }, ZATVORENIE.neprihlasene)
        return
      }
      const chyba = await this.riad(ws, spojenie, sprava)
      if (chyba) posliSpravu(ws, { typ: 'chyba', na: sprava.typ, ...chyba })
    } catch (e) {
      // Chybný záznam, balík alebo výrok vnútri inak správnej správy.
      if (!(e instanceof ChybaProtokolu)) throw e
      if (spojenie.stav === 'vyzva') this.odmietni(ws, { kod: 'nespravne', na: sprava.typ }, ZATVORENIE.neprihlasene)
      else posliSpravu(ws, { typ: 'chyba', kod: 'nespravne', na: sprava.typ })
    }
  }

  private riad(ws: WebSocket, ja: Prihlasene, s: SpravaKlienta): Promise<Chyba | undefined> | Chyba | undefined {
    switch (s.typ) {
      case 'posli': return this.posli(ws, ja, s)
      case 'daj': return this.daj(ws, ja, s)
      case 'clenstvo': return this.clenstvo(ja, s)
      case 'daj_clenstvo': return this.dajClenstvo(ws, s)
      case 'epocha': return this.epocha(ja, s)
      case 'odovzdaj_okruh': return this.odovzdajOkruh(ws, ja, s)
      case 'daj_kluce': return this.dajKluce(ws, ja, s)
      case 'zablokuj': return this.zablokuj(ws, ja, s)
      case 'zmaz_priestor': return this.zmazPriestor(ja, s)
      case 'povys': return this.povys(ws, ja, s)
      case 'caka': return this.caka(ws, ja, s)
      case 'budiky': return this.budiky(ws, ja, s)
      case 'zvoncek': return this.zvoncek(ws, ja, s, 'nakup')
      case 'zazvon': return this.smieOkruh(ja, s.okruh) ? this.zazvon(ja, 'nakup', (_, rola) => maPravoNaOkruh(rola, s.okruh)) : undefined
      case 'videne': return this.videne(ja, 'nakup')
      case 'zvoncek_pripomienky': return this.zvoncek(ws, ja, s, 'pripomienky')
      case 'pridelene': return this.zazvon(ja, 'pripomienky', (clen) => s.komu.includes(clen))
      case 'pridelene_videne': return this.videne(ja, 'pripomienky')
      // Prílohy server zatiaľ neprijíma (0002 §8.4).
      case 'zmaz_prilohu': return { kod: 'bez_prava' }
      case 'ahoj':
      case 'zaloz': return { kod: 'nespravne' }
    }
  }

  // ───────────── Prihlásenie a založenie ─────────────

  private async ahoj(ws: WebSocket, nonce: Uint8Array, s: Sprava<'ahoj'>): Promise<void> {
    if (s.protokol === 1 && this.ochrana() === 2) return this.staraAplikacia(ws, nonce, s)
    if (!this.podporovana(ws, s, [this.ochrana()])) return
    const text = textAhoj(this.id(), nonce, this.ochrana())
    const kto = this.ochrana() === 2 ? await this.prihlasenie2(s, text) : await this.prihlasenie1(s, text)
    if (!kto) {
      const dokaz = this.ochrana() === 2 ? await this.dokazOdobratemu2(s, text) : undefined
      if (dokaz) posliSpravu(ws, { typ: 'zaznamy', od: 0, zaznamy: dokaz })
      return this.odmietni(ws, { kod: 'neznamy_clen', na: 'ahoj' }, ZATVORENIE.neprihlasene)
    }
    const { clen } = kto
    let rola: RolaClena | undefined
    if (this.druh() === 'sukromny') rola = (await idSukromneho(kto.identitaPk)) === this.id() ? 'hlavny' : undefined
    else if (this.druh() === 'rodina') rola = (await this.nacitajRetaz()).clenovia.get(clen)?.rola
    if (!rola) {
      const dokaz = this.retazPoOdobratie(clen)
      if (dokaz) posliSpravu(ws, { typ: 'zaznamy', od: 0, zaznamy: dokaz })
      return this.odmietni(ws, { kod: 'neznamy_clen', na: 'ahoj' }, ZATVORENIE.neprihlasene)
    }
    this.prihlas(ws, { stav: 'prihlasene', ...kto, rola })
    await this.zabezpecDorucovanie()
  }

  /**
   * Po prechode sa starým protokolom už nikto neprihlási. Kto bol odpojený alebo odobratý ešte pred ním, dostane svoj
   * dôkaz, lebo je vo formáte 1; ostatné by stará aplikácia neprečítala, preto jej treba najprv aktualizáciu.
   */
  private async staraAplikacia(ws: WebSocket, nonce: Uint8Array, s: Sprava<'ahoj'>): Promise<void> {
    const kto = await this.prihlasenie1(s, textAhoj(this.id(), nonce))
    const vyrok = kto && this.vyrokZablokovania(kto)
    if (vyrok && dekodujZablokuj(vyrok).ochrana !== 2) return this.odmietni(ws, { kod: 'zablokovane', na: 'ahoj', vyrok }, ZATVORENIE.zablokovane)
    const dokaz = kto && this.retazPoOdobratie(kto.clen)
    if (dokaz?.every((z) => dekodujZaznam(z).ochrana !== 2)) {
      posliSpravu(ws, { typ: 'zaznamy', od: 0, zaznamy: dokaz })
      return this.odmietni(ws, { kod: 'neznamy_clen', na: 'ahoj' }, ZATVORENIE.neprihlasene)
    }
    this.odmietni(ws, { kod: 'stary_protokol' }, ZATVORENIE.neprihlasene)
  }

  /**
   * Odobratý člen už v reťazi kartu nemá, jeho totožnosť preto overí tá, ktorú mal tesne pred odobratím. Ak odišiel
   * ešte z rodiny s ochranou 1, je to karta 1 a overiť sa dá len prvá polovica podpisov, ako vtedy.
   */
  private async dokazOdobratemu2(s: Sprava<'ahoj'>, text: Bajty): Promise<Bajty[] | undefined> {
    const o = dekodujOsvedcenie2(s.osvedcenie)
    const clen = await idClena(o.identitaPk)
    const dokaz = this.retazPoOdobratie(clen)
    if (!dokaz) return undefined
    let stav: StavRetaze = PRAZDNA_RETAZ
    for (const z of dokaz.slice(0, -1)) {
      const v = await overZaznam(stav, this.id(), z, false)
      if ('chyba' in v) return undefined
      stav = v.stav
    }
    const c = stav.clenovia.get(clen)
    if (!c) return undefined
    if (c.odtlacok) return (await this.prihlasenie2(s, text, await overKartu2(c.karta, false))) && dokaz
    const prva = (podpis: Uint8Array): Bajty => new Uint8Array(podpis.slice(0, DLZKA_PODPISU))
    const sedi = (await overPodpis(c.identitaPk, o.text, prva(o.podpis))) && (await overPodpis(o.zarPodpisPk, text, prva(s.podpis)))
    return sedi ? dokaz : undefined
  }
  private vyrokZablokovania(kto: Pick<Prihlasene, 'clen' | 'zariadenie'>): Bajty | undefined {
    const r = this.sql<{ vyrok: ArrayBuffer }>('SELECT vyrok FROM zablokovane WHERE clen = ? AND zariadenie = ?', kto.clen, kto.zariadenie)[0]
    return r && new Uint8Array(r.vyrok)
  }

  /** Osvedčenie aj podpis výzvy vo formáte 1. */
  private async prihlasenie1(s: { osvedcenie: Uint8Array; podpis: Uint8Array }, text: Bajty): Promise<Totoznost | undefined> {
    const o = await overOsvedcenie(s.osvedcenie)
    if (!o || !(await overPodpis(o.zarPodpisPk, text, new Uint8Array(s.podpis)))) return undefined
    return { zariadenie: await idZariadenia(o.zarPodpisPk), clen: await idClena(o.identitaPk), identitaPk: o.identitaPk, zarPodpisPk: o.zarPodpisPk }
  }
  /**
   * To isté vo formáte 2. Osvedčenie nesie len odtlačok identity; platí jedine proti karte, ktorú priestor o tomto
   * človeku už má (`karta` len pri zakladaní). Kto v ňom nemá kartu, sa neprihlási, aj keby mal správne Id.
   */
  private async prihlasenie2(s: { osvedcenie: Uint8Array; podpis: Uint8Array }, text: Bajty, karta?: Karta2Clena): Promise<Totoznost | undefined> {
    const kto = karta ?? (await this.karta2(await idClena(dekodujOsvedcenie2(s.osvedcenie).identitaPk)))
    const o = kto && (await overOsvedcenie2(s.osvedcenie, kto))
    if (!o || !(await overPodpis2({ krivka: o.zarPodpisPk, pq: o.zarPodpisPqPk }, text, new Uint8Array(s.podpis)))) return undefined
    return { zariadenie: await idZariadenia(o.zarPodpisPk), clen: kto.id, identitaPk: o.identitaPk, odtlacok: kto.odtlacok, zarPodpisPk: o.zarPodpisPk }
  }

  private ochrana(): Ochrana {
    return this.meta.get(OCHRANA) === 2 ? 2 : 1
  }
  /** Karta 2 vlastníka súkromného priestoru alebo člena rodiny; jej podpis sa overil, keď sem prišla. */
  private async karta2(clen: IdHex): Promise<Karta2Clena | undefined> {
    const bajty = this.druh() === 'rodina'
      ? (await this.nacitajRetaz()).clenovia.get(clen)?.karta
      : (this.meta.get(KARTA2) as ArrayBuffer | Bajty | undefined)
    if (this.ochrana() !== 2 || bajty === undefined) return undefined
    const k = await overKartu2(new Uint8Array(bajty), false)
    return k?.id === clen ? k : undefined
  }

  /** Prechod súkromného priestoru na ochranu 2 (0026 §4.1). Rodina prechádza záznamom v reťazi. */
  private async povys(ws: WebSocket, ja: Prihlasene, s: Sprava<'povys'>): Promise<Chyba | undefined> {
    if (this.druh() !== 'sukromny') return { kod: 'bez_prava' }
    const nesmie = this.smieRiadit(ja)
    if (nesmie) return nesmie
    const karta = await overKartu2(s.zaznam)
    if (!karta || !rovnakeBajty(karta.identita.krivka, ja.identitaPk)) return { kod: 'bez_prava' }
    if (this.ochrana() === 2) {
      // Zopakovaná správa po prerušení. Druhý kľúč sa už zmeniť nedá, ani tým, kto pozná prvý.
      if (!ja.odtlacok || !rovnakeBajty(karta.odtlacok, ja.odtlacok)) return { kod: 'bez_prava' }
      posliSpravu(ws, { typ: 'hotovo', na: 'povys' })
      return undefined
    }
    this.ctx.storage.transactionSync(() => {
      this.zacniDen()
      this.nastav(OCHRANA, 2)
      this.nastav(KARTA2, karta.bajty)
      this.ulozIne()
    })
    posliSpravu(ws, { typ: 'hotovo', na: 'povys' })
    this.zavriPoPovyseni()
    return undefined
  }
  /** Kto je prihlásený po starom, nesmie po prechode poslať ani prečítať už nič; prihlási sa znova. */
  private zavriPoPovyseni(): void {
    for (const [ws] of this.prihlasene()) this.zavri(ws, ZATVORENIE.zmenaClenstva)
  }

  private async zaloz(ws: WebSocket, nonce: Uint8Array, adresa: string, s: Sprava<'zaloz'>): Promise<void> {
    if (!this.podporovana(ws, s, [1, 2])) return
    const ochrana: Ochrana = s.protokol === 2 ? 2 : 1
    const odmietni = (chyba: Chyba): void => this.odmietni(ws, { ...chyba, na: 'zaloz' }, ZATVORENIE.neprihlasene)
    // Id súkromného priestoru je odvodené z identity, takže rodina s rovnakým Id môže byť len podvrhnutá:
    // člen rodiny pozná identitu iného člena a mohol by mu priestor vopred obsadiť. Pravý vlastník má prednosť.
    const podvrh = s.druh === 'sukromny' && this.druh() === 'rodina'
    if (this.generacia() !== null && !podvrh) return odmietni({ kod: 'existuje' })
    const zaznamy = s.zaznamy.map((z) => new Uint8Array(z))
    let retaz: StavRetaze = PRAZDNA_RETAZ
    let rola: RolaClena | undefined
    let kto: Totoznost | undefined
    let karta2: Karta2Clena | undefined
    const over = async (): Promise<void> => {
      const text = textZaloz(this.id(), nonce, s.druh, s.karta, s.druh === 'sukromny' ? NULOVA_HLAVA : retaz.hlava, ochrana)
      kto = ochrana === 1 ? await this.prihlasenie1(s, text) : karta2 && (await this.prihlasenie2(s, text, karta2))
    }
    if (s.druh === 'sukromny') {
      const identitaPk = ochrana === 1 ? (await overKartu(s.karta))?.identitaPk : (karta2 = await overKartu2(s.karta))?.identita.krivka
      if (!identitaPk || zaznamy.length > 0) return odmietni({ kod: 'bez_prava' })
      await over()
      if (kto && rovnakeBajty(identitaPk, kto.identitaPk) && (await idSukromneho(identitaPk)) === this.id()) rola = 'hlavny'
    } else {
      for (const z of zaznamy) {
        const v = await overZaznam(retaz, this.id(), z)
        if ('chyba' in v) return odmietni({ kod: 'bez_prava' })
        retaz = v.stav
      }
      if (retaz.ochrana !== ochrana) return odmietni({ kod: 'bez_prava' })
      const moja = ochrana === 2 && retaz.clenovia.get(await idClena(dekodujOsvedcenie2(s.osvedcenie).identitaPk))?.karta
      if (moja) karta2 = await overKartu2(moja, false)
      await over()
      rola = kto && retaz.clenovia.get(kto.clen)?.rola
      // Karta v správe je karta zakladateľa, teda zo záznamu 0.
      if (!zaznamy[0] || !(await this.jeKartaZakladatela(zaznamy[0], s.karta))) rola = undefined
      // Dieťa a spoločné zariadenie priestor znova nezakladajú (0002 §11).
      if (rola === 'dieta' || rola === 'zariadenie') rola = undefined
    }
    if (!rola || !kto) return odmietni({ kod: 'bez_prava' })
    const totoznost = kto

    const smie = await objektBrana(this.env).novyPriestor(this.id(), s.druh, adresa)
    if (!smie.ok) return odmietni(smie.kod === 'plny' ? { kod: 'plny' } : { kod: 'pomalsie', skus_po: smie.skus_po })

    const epocha = s.druh === 'sukromny' || zaznamy.length === 1 ? 0 : null
    this.ctx.storage.transactionSync(() => {
      if (podvrh) this.zhodTabulky()
      for (const t of TABULKY) this.sql(t)
      this.nastav('druh', s.druh)
      this.nastav('generacia', naHex(crypto.getRandomValues(new Uint8Array(16))))
      this.nastav('zalozeny', denUtc(teraz()))
      if (ochrana === 2) this.nastav(OCHRANA, 2)
      if (ochrana === 2 && s.druh === 'sukromny' && karta2) this.nastav(KARTA2, karta2.bajty)
      // Reťaz s viacerými záznamami znamená obnovu po strate servera: epochu nastaví až hlavný účet (0002 §11).
      if (epocha !== null) for (const okruh of okruhyDruhu(s.druh)) this.nastav(`epocha_${okruh}`, epocha)
      zaznamy.forEach((z, n) => this.sql('INSERT INTO clenstvo(n, data) VALUES(?, ?)', n, z))
      this.zacniDen()
      this.ulozIne()
    })
    this.retaz = s.druh === 'rodina' ? retaz : undefined
    // Kto bol prihlásený do podvrhnutej rodiny, nesmie ostať prihlásený v súkromnom priestore obete.
    if (podvrh) for (const [cudzie] of this.prihlasene()) this.zavri(cudzie, ZATVORENIE.zmenaClenstva)
    this.prihlas(ws, { stav: 'prihlasene', ...totoznost, rola })
  }

  private async jeKartaZakladatela(zaznam0: Bajty, karta: Uint8Array): Promise<boolean> {
    const v = await overZaznam(PRAZDNA_RETAZ, this.id(), zaznam0)
    return 'stav' in v && [...v.stav.clenovia.values()].every((c) => rovnakeBajty(c.karta, karta))
  }

  /**
   * Odobratý člen dostane reťaz po záznam, ktorý ho odobral, a nič novšie. Bez tohto dôkazu by jeho
   * zariadenie nerozoznalo odobratie od klamúceho servera (0003 §1, §7.1).
   */
  private retazPoOdobratie(clen: IdHex): Bajty[] | undefined {
    if (this.druh() !== 'rodina') return undefined
    const zaznamy = this.sql<{ data: ArrayBuffer }>('SELECT data FROM clenstvo ORDER BY n LIMIT ?', LIMITY.zaznamovVSprave)
      .map((r) => new Uint8Array(r.data))
    const n = zaznamy.findLastIndex((z) => {
      const { ukon, clen: koho } = dekodujZaznam(z)
      return ukon === 'odober' && koho === clen
    })
    return n < 0 ? undefined : zaznamy.slice(0, n + 1)
  }

  private podporovana(ws: WebSocket, s: { protokol: number; aplikacia: string }, protokoly: readonly Ochrana[]): boolean {
    if (!protokoly.some((p) => p === s.protokol)) {
      this.odmietni(ws, { kod: 'stary_protokol' }, ZATVORENIE.neprihlasene)
      return false
    }
    if (jeStarsia(s.aplikacia, this.env.APLIKACIA_MIN)) {
      this.odmietni(ws, { kod: 'stara_aplikacia' }, ZATVORENIE.neprihlasene)
      return false
    }
    return true
  }

  /** Spoločný koniec `ahoj` a `zaloz`. Bez čakania, aby sa medzi kontrolou a odpoveďou nič nezmenilo. */
  private prihlas(ws: WebSocket, ja: Prihlasene): void {
    // Správy idú po jednej, takže prechod medzi výzvou a prihlásením zachytí už `ahoj`. Toto je poistka.
    const protokol = ja.odtlacok ? 2 : 1
    const vyrok = this.vyrokZablokovania(ja)
    // Výrok formátu 2 by stará aplikácia neprečítala. Po aktualizácii ho dostane v súkromnom priestore.
    if (protokol !== this.ochrana() || (vyrok && protokol === 1 && dekodujZablokuj(vyrok).ochrana === 2)) {
      return this.odmietni(ws, { kod: 'stary_protokol' }, ZATVORENIE.neprihlasene)
    }
    if (vyrok) return this.odmietni(ws, { kod: 'zablokovane', na: 'ahoj', vyrok }, ZATVORENIE.zablokovane)
    const skusPo = this.prihlasene().length >= SPOJENI_NAJVIAC ? teraz() + CAKANIE_NA_AHOJ : this.priCastoSpojenia(ja.zariadenie)
    if (skusPo) return this.odmietni(ws, { kod: 'pomalsie', na: 'ahoj', skus_po: skusPo }, ZATVORENIE.chyba)

    ws.serializeAttachment(ja satisfies Spojenie)
    this.zapisZariadenie(ws, ja)

    const rodina = this.druh() === 'rodina'
    const okruhy = okruhyDruhu(this.druh()).filter((o) => maPravoNaOkruh(ja.rola, o))
    posliSpravu(ws, {
      typ: 'vitaj',
      generacia: this.generacia() ?? '',
      rola: ja.rola,
      clenstvo_n: rodina ? (this.sql<{ n: number }>('SELECT max(n) AS n FROM clenstvo')[0]?.n ?? null) : null,
      okruhy: okruhy.map((okruh) => ({ okruh, por_max: this.porMax(okruh), epocha: this.epochaOkruhu(okruh) })),
      prilohy: false,
      kvoty: this.kvoty(),
      zariadenia: this.zariadeniaUctu(ja.clen),
      ...(rodina && ja.rola === 'hlavny' ? { chybaju_kluce: this.chybajuKluce() } : {}),
    })
    this.ohlasPritomnych()
    // Zariadenie, ktoré sa neozvalo mesiac, už nikomu nič nesľubuje.
    this.zabudniPredzvesti((z) => z.od + CASY.predzvest < teraz())
    posliSpravu(ws, { typ: 'predzvesti', zoznam: this.predzvestiPre(ja) })
    if (this.dorucuje()) {
      if (this.druh() === 'sukromny') this.ohlasBudiky(ws)
      else for (const druh of ['nakup', 'pripomienky'] as const) this.ohlasZvoncek(ws, klucZvonceka(druh, ja.zariadenie))
    }
    // Kto po sebe niečo nechal a vrátil sa, u ostatných už nie je odpojený.
    if (this.zanechane().some(([, z]) => z.zariadenie === ja.zariadenie)) this.ohlasPredzvesti(ws)
  }

  // ───────────── Predzvesti (0008) ─────────────

  private zanechane(): [string, Zanechana & { readonly zariadenie: IdHex }][] {
    return [...this.meta].flatMap(([k, v]) =>
      k.startsWith(ZANECHANA) ? [[k, { ...(JSON.parse(String(v)) as Zanechana), zariadenie: k.split(':')[1]! }] as [string, Zanechana & { readonly zariadenie: IdHex }]] : [])
  }

  /** Všetko, čo zariadenia povedali; o tom, kedy to ukázať, rozhoduje podľa `do` a kódu klient. */
  private predzvesti(): PredzvestServera[] {
    const von = new Map<string, PredzvestServera>()
    const pripojene = new Set<IdHex>()
    for (const [, s] of this.prihlasene()) {
      pripojene.add(s.zariadenie)
      for (const c of s.caka ?? []) von.set(`${s.zariadenie}:${c.okruh}`, { ...c, zariadenie: s.zariadenie, clen: s.clen })
    }
    for (const [, z] of this.zanechane()) {
      const k = `${z.zariadenie}:${z.okruh}`
      // Zariadenie je späť, ale zmeny ešte neposlalo; že je odpojené, už neplatí.
      if (!von.has(k)) von.set(k, pripojene.has(z.zariadenie) && z.kod === KOD_ODPOJENE ? { ...z, kod: 0 } : z)
    }
    return [...von.values()].sort((a, b) => b.od - a.od)
  }
  private predzvestiPre(ja: Prihlasene, vsetky = this.predzvesti()): PredzvestServera[] {
    return vsetky.filter((p) => this.smieOkruh(ja, p.okruh)).slice(0, LIMITY.predzvesti)
  }
  private ohlasPredzvesti(okrem?: WebSocket): void {
    const vsetky = this.predzvesti()
    for (const [ws, s] of this.prihlasene()) if (ws !== okrem) posliSpravu(ws, { typ: 'predzvesti', zoznam: this.predzvestiPre(s, vsetky) })
  }

  private caka(ws: WebSocket, ja: Prihlasene, s: Sprava<'caka'>): Chyba | undefined {
    if (!this.smieOkruh(ja, s.okruh)) return { kod: 'bez_prava', okruh: s.okruh }
    if (this.zaMinutu(`c|${ja.zariadenie}`, 1, LIMITY.predzvestiZaMinutu)) return undefined
    const { okruh, doky, pocet, vek, este, kod } = s
    const cas = teraz()
    this.nastavPredzvest(ws, ja, okruh, pocet === 0 ? undefined : { okruh, doky, pocet, od: Math.max(0, cas - vek), do: cas + este, kod })
    return undefined
  }

  /**
   * Predzvesť je v prílohe spojenia, kde prežije uspatie a nestojí zápis.
   */
  private nastavPredzvest(ws: WebSocket, ja: Prihlasene, okruh: CisloOkruhu, nova: Cakajuce | undefined): void {
    const s = priloha(ws)
    const pripojene = s?.stav === 'prihlasene' ? s : undefined
    const doteraz = pripojene?.caka ?? this.odchadzajuce.get(ws) ?? []
    const stara = doteraz.find((c) => c.okruh === okruh)
    const kluc = `${ZANECHANA}${ja.zariadenie}:${okruh}`
    const zanechana = this.meta.has(kluc)
    if (!stara && !nova && !zanechana) return
    const pred = this.zanechane().find(([k]) => k === kluc)?.[1]
    const caka = doteraz.filter((c) => c.okruh !== okruh)
    // Vek hovorí zariadenie samo; o tom, čo po sebe nechalo pred reštartom, už nemusí vedieť, preto starší čas z riadku.
    if (nova) caka.push({ ...nova, od: Math.min(nova.od, pred?.od ?? Infinity) })
    if (pripojene) {
      const { caka: _, ...ostatne } = pripojene
      ws.serializeAttachment((caka.length > 0 ? { ...ostatne, caka } : ostatne) satisfies Spojenie)
    } else this.odchadzajuce.set(ws, caka)
    if (!nova && zanechana) this.vymaz(kluc)
    this.ohlasPredzvesti(ws)
  }

  /** Spojenie sa zavrelo skôr, než zmeny odišli: jeden riadok, aby sa to dozvedel aj ten, kto príde neskôr. */
  private zanechajPredzvest(ja: Prihlasene, caka: readonly Cakajuce[] = []): void {
    if (!this.druh()) return
    const moje = this.zanechane().filter(([, z]) => z.zariadenie === ja.zariadenie)
    if (caka.length === 0 && moje.length === 0) return
    // To isté zariadenie sa medzitým pripojilo znova a o svojich zmenách povie samo.
    if (!this.prihlasene().some(([, s]) => s.zariadenie === ja.zariadenie)) {
      let zapisane = false
      for (const c of caka) {
        const riadok = JSON.stringify({ ...c, kod: c.kod >= KOD_PREKAZKA ? c.kod : KOD_ODPOJENE, clen: ja.clen } satisfies Zanechana)
        const kluc = `${ZANECHANA}${ja.zariadenie}:${c.okruh}`
        if (this.meta.get(kluc) === riadok || this.zostavaRiadkov('nahrobok') <= 0) continue
        if (!zapisane) this.zacniDen()
        this.nastav(kluc, riadok)
        zapisane = true
      }
      // Do denného podielu priestoru sa ráta ako každý zápis mimo radov.
      if (zapisane) this.ulozIne()
    }
    this.ohlasPredzvesti()
  }

  /** Zariadenie, ktoré už nič poslať nemôže, nesmie ostatných strašiť. */
  private zabudniPredzvesti(ktore: (z: Zanechana & { readonly zariadenie: IdHex }) => boolean): void {
    const stare = this.zanechane().filter(([, z]) => ktore(z))
    for (const [k] of stare) this.vymaz(k)
    if (stare.length > 0) this.ohlasPredzvesti()
  }

  /**
   * Klient podľa počtu pripojených volí, ako dlho zbierať zmeny (0006). Nič sa nečíta ani nezapisuje, objekt je
   * pri prihlásení a odchode hore tak či tak a odoslané správy sa nepočítajú. Zariadenie, ktorému ostalo aj
   * staré mŕtve spojenie, sa počíta raz.
   */
  private ohlasPritomnych(): void {
    const spojenia = this.prihlasene()
    const zariadenia = new Map(spojenia.map(([, s]) => [s.zariadenie, s.clen]))
    for (const [ws, s] of spojenia) {
      let moje = 0
      let ini = 0
      for (const [zariadenie, clen] of zariadenia) if (zariadenie !== s.zariadenie) clen === s.clen ? moje++ : ini++
      posliSpravu(ws, { typ: 'pritomni', moje, ini })
    }
  }

  /** Zapíše zariadenie najviac raz za týždeň; nové ohlási ostatným spojeniam účtu (0002 §4.1). */
  private zapisZariadenie(ws: WebSocket, ja: Prihlasene): void {
    const cas = teraz()
    const zname = this.sql<{ zariadenie: string; naposledy: number }>('SELECT zariadenie, naposledy FROM zariadenia WHERE clen = ?', ja.clen)
    const moje = zname.find((z) => z.zariadenie === ja.zariadenie)
    if (moje && moje.naposledy + VIDENE_PO > cas) return
    if (!moje && zname.length >= ZARIADENI_NA_UCET) {
      const najstarsie = zname.reduce((a, b) => (b.naposledy < a.naposledy ? b : a))
      this.sql('DELETE FROM zariadenia WHERE clen = ? AND zariadenie = ?', ja.clen, najstarsie.zariadenie)
    }
    this.sql('INSERT OR REPLACE INTO zariadenia(clen, zariadenie, naposledy) VALUES(?, ?, ?)', ja.clen, ja.zariadenie, cas)
    this.zabezpecZmazanie()
    if (!moje) {
      this.rozposli({ typ: 'nove_zariadenie', zariadenie: ja.zariadenie }, (s, w) => w !== ws && s.clen === ja.clen)
    }
  }

  /** Spojenie môže trvať dlhšie než týždeň; pri jeho konci sa čas doplní, ak zariadenie medzitým nezmazali. */
  private obnovVidene(ja: Prihlasene): void {
    if (!this.druh()) return
    const cas = teraz()
    const moje = this.sql<{ naposledy: number }>('SELECT naposledy FROM zariadenia WHERE clen = ? AND zariadenie = ?', ja.clen, ja.zariadenie)[0]
    if (moje && moje.naposledy + VIDENE_PO <= cas) this.sql('UPDATE zariadenia SET naposledy = ? WHERE clen = ? AND zariadenie = ?', cas, ja.clen, ja.zariadenie)
  }

  /** `naposledy` mešká najviac o týždeň; kto je práve pripojený, má čas presný. */
  private zariadeniaUctu(clen: IdHex) {
    const pripojene = new Set(this.prihlasene().flatMap(([, s]) => (s.clen === clen ? [s.zariadenie] : [])))
    const vyroky = new Map(
      this.sql<{ zariadenie: string; vyrok: ArrayBuffer }>('SELECT zariadenie, vyrok FROM zablokovane WHERE clen = ?', clen)
        .map((r) => [r.zariadenie, dekodujZablokuj(new Uint8Array(r.vyrok)).cas] as const),
    )
    return this.sql<{ zariadenie: string; naposledy: number }>('SELECT zariadenie, naposledy FROM zariadenia WHERE clen = ?', clen)
      .map((z) => {
        const zablokovane = vyroky.get(z.zariadenie)
        return { ...z, ...(pripojene.has(z.zariadenie) ? { naposledy: teraz() } : {}), ...(zablokovane === undefined ? {} : { zablokovane }) }
      })
  }

  /** Pokazené zariadenie, ktoré sa pripája dookola, nesmie minúť denný limit všetkým (0002 §9). */
  private priCastoSpojenia(zariadenie: IdHex): number | undefined {
    const cas = teraz()
    const casy = (this.spojenia.get(zariadenie) ?? []).filter((c) => c > cas - DEN)
    const zaHodinu = casy.filter((c) => c > cas - HODINA)
    if (casy.length >= SPOJENI_ZA_DEN) return casy[0]! + DEN
    if (zaHodinu.length >= SPOJENI_ZA_HODINU) return zaHodinu[0]! + HODINA
    this.spojenia.set(zariadenie, [...casy, cas])
    return undefined
  }

  // ───────────── Obálky ─────────────

  private async posli(ws: WebSocket, ja: Prihlasene, s: Sprava<'posli'>): Promise<Chyba | undefined> {
    const uvod = { cislo: s.cislo, okruh: s.okruh }
    if (!this.smieOkruh(ja, s.okruh)) return { kod: 'bez_prava', ...uvod }
    if (s.obalky.length === 0 || s.obalky.length > LIMITY.obalokVSprave) return { kod: 'nespravne', ...uvod }
    const skusPo = this.zaMinutu(ja.zariadenie, s.obalky.length)
    if (skusPo) return { kod: 'pomalsie', skus_po: skusPo, ...uvod }

    // Kvóta rodiny závisí od počtu ľudí; po uspaní objektu reťaz v pamäti nie je.
    if (this.druh() === 'rodina') await this.nacitajRetaz()
    const posudene = await Promise.all(s.obalky.map((b) => this.posudObalku(ja, s.okruh, new Uint8Array(b))))
    if (posudene.some((p) => 'obalka' in p && p.obalka.druh === 3 && !p.obalka.hned)) await this.zistiBudik()
    const prve = this.porMax(s.okruh) + 1
    const { vysledky, prijate } = this.ctx.storage.transactionSync(() => this.zapisObalky(s, posudene))

    const posledna = prijate.at(-1)
    const stopa = posledna ? naHex(posledna.stopa) : null
    posliSpravu(ws, { typ: 'prijate', ...uvod, vysledky, stopa })
    if (stopa) {
      this.rozposli(
        { typ: 'nove', okruh: s.okruh, od: prve, stopa, obalky: prijate.map((p) => p.bajty) },
        (kto, w) => w !== ws && maPravoNaOkruh(kto.rola, s.okruh),
      )
    }
    if (!s.zostava && prijate.length === vysledky.length) this.nastavPredzvest(ws, ja, s.okruh, undefined)
    const kody = new Set(vysledky.map((v) => ('kod' in v ? v.kod : undefined)))
    if (kody.has('epocha')) posliSpravu(ws, { typ: 'chyba', na: 'posli', kod: 'epocha', aktualna: this.epochaOkruhu(s.okruh), ...uvod })
    if (kody.has('preplnene')) posliSpravu(ws, { typ: 'chyba', na: 'posli', kod: 'preplnene', skus_po: najblizsiaPolnoc(teraz()), ...uvod })
    return undefined
  }

  /** Všetko, čo sa dá overiť bez stavu priestoru. */
  private async posudObalku(ja: Prihlasene, okruh: CisloOkruhu, bajty: Bajty): Promise<Posudena> {
    const dok = bajty.length >= DLZKA_HLAVICKY ? naHex(bajty.subarray(2, 18)) : null
    let obalka
    try {
      obalka = dekodujObalku(bajty)
    } catch (e) {
      if (!(e instanceof ChybaProtokolu)) throw e
      return { dok, kod: e.dovod === 'velke' ? 'plny' : 'nespravne' }
    }
    if (obalka.prazdna || obalka.okruh !== okruh || obalka.zariadenie !== ja.zariadenie) return { dok, kod: 'nespravne' }
    if (obalka.druh !== 1 && bajty.length > LIMITY.nahrobok) return { dok, kod: 'plny' }
    const [plati, odtlacok] = await Promise.all([
      overPodpis(ja.zarPodpisPk, textPrijatejObalky(this.id(), bajty), obalka.podpis), sha256(bajty),
    ])
    return plati ? { obalka, bajty, stopa: odtlacok.slice(0, DLZKA_STOPY) } : { dok, kod: 'nespravne' }
  }

  /** Beží v transakcii: kontrola epochy, náhrobkov a kvóty, pridelenie `por` a zápis. */
  private zapisObalky(s: Sprava<'posli'>, posudene: readonly Posudena[]) {
    const vysledky: VysledokObalky[] = []
    const prijate: PrijataObalka[] = []
    const epocha = this.epochaOkruhu(s.okruh)
    const zostava = { zmena: this.zostavaRiadkov('zmena'), nahrobok: this.zostavaRiadkov('nahrobok') }
    // Okamžité zmazanie prečíta celý rad.
    const smieHned = posudene.some((p) => 'obalka' in p && p.obalka.hned) && this.zostavaCitania() >= this.porMax(s.okruh)
    const kvota = this.kvoty().zmeny_max
    const nadKvotuPred = this.nadKvotu()
    let nadKvotu = nadKvotuPred
    let por = this.porMax(s.okruh)
    const vyprazdnit: IdHex[] = []
    for (const p of posudene) {
      if ('kod' in p) {
        vysledky.push(p)
        continue
      }
      const { druh, dok, hned } = p.obalka
      const dokBajty = zHex(dok)
      const plna = this.ctx.storage.sql.databaseSize + p.bajty.length > kvota
      const nahrobok = this.nahrobok(s.okruh, dokBajty)
      // Obnovenie z koša prejde pri plnej kvóte vždy, ale len ak je čo zrušiť: každé tak musí predísť jeden náhrobok.
      const doRezervy = !(druh === 4 && nahrobok)
      const kod = p.obalka.epocha !== epocha ? 'epocha'
        : nahrobok?.hotovo ? 'zmazany'
        // Náhrobky prejdú aj pri vyčerpanom rozpočte a plnej kvóte, ale len do malej rezervy (0002 §9).
        : zostava[druh === 1 ? 'zmena' : 'nahrobok'] <= prijate.length ? 'preplnene'
        : hned && !smieHned ? 'preplnene'
        : plna && (druh === 1 || (doRezervy && nadKvotu + p.bajty.length > REZERVA_BAJTOV)) ? 'plny'
        : undefined
      if (kod) {
        vysledky.push({ dok, kod })
        continue
      }
      if (prijate.length === 0) this.zacniDen()
      if (plna && doRezervy) nadKvotu += p.bajty.length
      por += 1
      this.sql(`INSERT INTO zmeny_${s.okruh}(por, dok, druh, stopa, data) VALUES(?, ?, ?, ?, ?)`, por, dokBajty, druh, p.stopa, p.bajty)
      if (druh === 3) this.zapisNahrobok(s.okruh, dokBajty, hned, s.prilohy?.[dok] ?? [])
      if (hned) vyprazdnit.push(dok)
      if (druh === 4) this.sql('DELETE FROM nahrobky WHERE okruh = ? AND dok = ?', s.okruh, dokBajty)
      vysledky.push({ dok, por })
      prijate.push(p)
    }
    this.vyprazdni(s.okruh, vyprazdnit)
    if (nadKvotu !== nadKvotuPred) this.nastav('nad_kvotu', `${denUtc(teraz())}:${nadKvotu}`)
    if (prijate.some((p) => p.obalka.druh !== 1)) this.ulozIne()
    return { vysledky, prijate }
  }

  private daj(ws: WebSocket, ja: Prihlasene, s: Sprava<'daj'>): Chyba | undefined {
    if (!this.smieOkruh(ja, s.okruh)) return { kod: 'bez_prava', okruh: s.okruh }
    const max = this.porMax(s.okruh)
    const mojaStopa = s.od === 0 ? null : s.od > max ? undefined : this.stopaRiadku(s.okruh, s.od)
    // Kurzor ukazuje na iné dáta, než server má: klient urobí obnovu zdola (0002 §11).
    if (mojaStopa !== s.stopa) return { kod: 'generacia', okruh: s.okruh }

    // Kto má všetko, dostane odpoveď vždy; stojí len pár riadkov.
    const zvysok = max - s.od
    if (zvysok > 0 && this.zostavaCitania(zvysok <= KONIEC_RADU) < Math.min(zvysok, LIMITY.obalokVDavke)) return { ...this.citaniaDost(), okruh: s.okruh }

    const obalky: Bajty[] = []
    const najviac = Math.min(s.najviac ?? LIMITY.davka, LIMITY.davka)
    let stopa: Stopa | null = s.stopa
    let bajtov = 0
    const prikaz = `SELECT stopa, data FROM zmeny_${s.okruh} WHERE por > ? ORDER BY por LIMIT ?`
    const riadky = this.ctx.storage.sql.exec<{ stopa: ArrayBuffer; data: ArrayBuffer }>(prikaz, s.od, LIMITY.obalokVDavke)
    for (const r of riadky) {
      if (obalky.length > 0 && bajtov + r.data.byteLength > najviac) break
      obalky.push(new Uint8Array(r.data))
      stopa = naHex(new Uint8Array(r.stopa))
      bajtov += r.data.byteLength
    }
    this.zapocitaj(prikaz, 0, riadky.rowsRead)
    const po = s.od + obalky.length
    posliSpravu(ws, { typ: 'zmeny', okruh: s.okruh, od: s.od + 1, do: po, koniec: po >= max, stopa, obalky })
    return undefined
  }

  private zaMinutu(kto: string, pocet: number, najviac: number = LIMITY.obalokZaMinutu): number | undefined {
    const cas = teraz()
    let okno = this.minuta.get(kto)
    if (!okno || okno.od + 60_000 <= cas) okno = { od: cas, pocet: 0 }
    if (okno.pocet + pocet > najviac) return okno.od + 60_000
    okno.pocet += pocet
    this.minuta.set(kto, okno)
    return undefined
  }

  // ───────────── Náhrobky a trvalé zmazanie (0001 §8) ─────────────

  private nahrobok(okruh: CisloOkruhu, dok: Bajty) {
    return this.sql<{ zmazat_po: number; hotovo: number; prilohy: string }>(
      'SELECT zmazat_po, hotovo, prilohy FROM nahrobky WHERE okruh = ? AND dok = ?', okruh, dok,
    )[0]
  }

  private zapisNahrobok(okruh: CisloOkruhu, dok: Bajty, hned: boolean, prilohy: readonly IdHex[]): void {
    const stary = this.nahrobok(okruh, dok)
    const spolu = new Set([...(stary ? (JSON.parse(stary.prilohy) as string[]) : []), ...prilohy])
    // Lehota beží od prvého prijatého náhrobku.
    const zmazatPo = hned ? teraz() : (stary?.zmazat_po ?? teraz() + CASY.trvaleZmazanie)
    this.sql('INSERT OR REPLACE INTO nahrobky(okruh, dok, zmazat_po, hotovo, prilohy) VALUES(?, ?, ?, ?, ?)', okruh, dok, zmazatPo, hned ? 1 : 0, JSON.stringify([...spolu]))
    if (!hned) this.naplanujZmazanie(zmazatPo)
  }

  /**
   * Z obálok dokumentov ostane len hlavička, aby `por`, `stopa` a dôkaz o zmazaní platili ďalej (0002 §8.2).
   * Index na `dok` by stál zapísaný riadok pri každej obálke, preto sa prečíta celý rad; vždy len raz pre všetky.
   */
  private vyprazdni(okruh: CisloOkruhu, doky: readonly IdHex[]): void {
    if (doky.length === 0) return
    this.sql(
      `UPDATE zmeny_${okruh} SET data = substr(data, 1, ${DLZKA_HLAVICKY}) WHERE druh = 1 AND length(data) > ${DLZKA_HLAVICKY}
        AND dok IN (SELECT unhex(value) FROM json_each(?))`,
      JSON.stringify(doky),
    )
  }

  private najblizsieZmazanie(): number | null {
    return this.sql<{ cas: number | null }>('SELECT min(zmazat_po) AS cas FROM nahrobky WHERE hotovo = 0')[0]?.cas ?? null
  }

  /** Jediný budík objektu: zvoní o najskoršej z vecí, ktoré čakajú, a pri zvonení sa nastaví ďalší. */
  private budik: number | undefined
  private nastavBudik(cas: number | null): void {
    if (cas === null || (this.budik !== undefined && this.budik <= cas)) return
    this.budik = cas
    this.ineRiadky += 1
    void this.ctx.storage.setAlarm(cas)
  }

  /**
   * Zápis budíka je v tom istom kroku ako zápis náhrobku, takže sa uložia spolu. Budík zvoní o polnoci UTC po
   * uplynutí lehoty: všetko, čo sa zmazalo v jeden deň, tak stojí jeden prechod radu, nie jeden na každú vec.
   */
  private naplanujZmazanie(zmazatPo: number | null): void {
    if (zmazatPo === null) return
    const cas = najblizsiaPolnoc(zmazatPo)
    this.nastavBudik(cas)
    const b = this.stavBudikov()
    if (b && (b.zmazat ?? Infinity) > cas) this.ulozBudiky({ ...b, zmazat: cas })
    const z = this.stavZvoneni()
    if (z && (z.zmazat ?? Infinity) > cas) this.ulozZvonenia({ ...z, zmazat: cas })
  }

  /** Budík, ktorý sa po opakovaných chybách stratil, sa nastaví znova pri prvom prihlásení zariadenia za deň. */
  private zabezpecZmazanie(): void {
    const cas = this.najblizsieZmazanie()
    if (cas !== null && najblizsiaPolnoc(cas) + HODINA < teraz()) {
      this.budik = undefined
      this.naplanujZmazanie(cas)
    }
  }

  /** Po uspaní objektu netreba kvôli budíku prechádzať všetky náhrobky; prejdú sa, len keď žiadny nie je. */
  private async zistiBudik(): Promise<void> {
    this.budik ??= (await this.ctx.storage.getAlarm()) ?? undefined
    if (this.budik === undefined) this.naplanujZmazanie(this.najblizsieZmazanie())
  }

  /**
   * Nikdy nevyhodí chybu: budík objektu sa po opakovanom zlyhaní nemusí zopakovať a s ním by sa stratili všetky
   * ďalšie. Na služby sa čaká mimo radu, aby pomalá služba nezdržala synchronizáciu.
   */
  override async alarm(): Promise<void> {
    try {
      let komu: Dorucenie[] = []
      let zvonit: readonly Zazvonenie[] = []
      await this.vRade(async () => {
        if (!this.druh()) return
        this.budik = undefined
        const { zmazat = 0 } = this.stavBudikov() ?? this.stavZvoneni() ?? {}
        const maze = zmazat !== null && zmazat <= teraz()
        if (maze) this.zmazNatrvalo()
        komu = this.pripravDorucenie()
        await this.upracZvonceky()
        zvonit = this.pripravZvonenie()
        // Budík bez práce mohol nastaviť náhrobok, o ktorom zápis zvonenia nevie: prijala ho staršia verzia servera.
        if (!maze && komu.length === 0 && zvonit.length === 0) this.naplanujZmazanie(this.najblizsieZmazanie())
        this.odlozCitanie()
        await this.ohlasRiadky(RIADKOV_NA_HLASENIE)
      })
      // Budíky má len súkromný priestor a zvončeky len rodina.
      if (komu.length > 0) {
        const vysledky = await Promise.all(komu.map(async (d) => ({ ...d, vysledok: await this.doruc(d) })))
        await this.vRade(async () => this.zapisDorucene(vysledky))
      }
      if (zvonit.length > 0) {
        const vysledky = await Promise.all(zvonit.map(async (d) => ({ ...d, vysledok: await this.doruc(d) })))
        await this.vRade(async () => this.zapisZvonenie(vysledky))
      }
    } catch (e) {
      this.odznova()
      this.dorucujem.clear()
      this.nastavBudik(jeVycerpanyLimit(e) ? najblizsiaPolnoc(teraz()) : teraz() + PO_CHYBE_BUDIKA)
    }
  }

  private zmazNatrvalo(): void {
    this.ctx.storage.transactionSync(() => {
      const splatne = this.sql<{ okruh: CisloOkruhu; dok: ArrayBuffer }>(
        'SELECT okruh, dok FROM nahrobky WHERE hotovo = 0 AND zmazat_po <= ? LIMIT ?', teraz(), ZMAZANI_NARAZ,
      )
      for (const okruh of okruhyDruhu(this.druh())) {
        this.vyprazdni(okruh, splatne.filter((x) => x.okruh === okruh).map((x) => naHex(new Uint8Array(x.dok))))
      }
      for (const { okruh, dok } of splatne) this.sql('UPDATE nahrobky SET hotovo = 1 WHERE okruh = ? AND dok = ?', okruh, dok)
    })
    const dalsie = this.najblizsieZmazanie()
    const b = this.stavBudikov()
    const zmazat = dalsie === null ? null : najblizsiaPolnoc(dalsie)
    if (b) this.ulozBudiky({ ...b, zmazat })
    const z = this.stavZvoneni()
    if (z) this.ulozZvonenia({ ...z, zmazat })
    this.naplanujZmazanie(dalsie)
  }

  // ───────────── Upozornenia do zavretej aplikácie (0009 B2) ─────────────

  /** Jediný vypínač: kým nie je zapnutý, server budíky neprijíma, nedoručuje a aplikácia o nich nevie. */
  private dorucuje(): boolean {
    return this.env.UPOZORNENIA === 'zapnute'
  }

  private budikyUctu: StavUctu | undefined
  private stavBudikov(): StavUctu | undefined {
    const ulozene = this.meta.get(BUDIKY_UCTU)
    return (this.budikyUctu ??= ulozene === undefined ? undefined : (JSON.parse(String(ulozene)) as StavUctu))
  }
  /** Zapíše stav aj s riadkami, ktoré stál; ďalší riadok s počtom tak netreba. */
  private ulozBudiky(b: StavUctu): void {
    const novy = { ...b, riadkov: b.riadkov + this.ineRiadky + 1 }
    this.nastav(BUDIKY_UCTU, JSON.stringify(novy))
    this.ineRiadky = 0
    this.budikyUctu = novy
  }
  private zahodBudiky(b: StavUctu): void {
    this.ineRiadky += b.riadkov
    this.vymaz(BUDIKY_UCTU)
    this.budikyUctu = undefined
    this.ulozIne()
  }

  private ohlasBudiky(komu?: WebSocket): void {
    const sprava = { typ: 'budiky_mam', ...prehlad(this.stavBudikov(), teraz()) } as const
    if (komu) posliSpravu(komu, sprava)
    else this.rozposli(sprava)
  }

  private async budiky(ws: WebSocket, ja: Prihlasene, s: Sprava<'budiky'>): Promise<Chyba | undefined> {
    if (this.druh() !== 'sukromny' || !this.dorucuje()) return { kod: 'bez_prava' }
    const odtlacky = await Promise.all(s.zoznamy.map((z) => odtlacokAdresy(z.adresa ?? '')))
    const cas = teraz()
    const doteraz = this.stavBudikov()
    const zname = new Set(this.zariadeniaUctu(ja.clen).flatMap((z) => ('zablokovane' in z ? [] : [z.zariadenie])))
    const v = prijmi(doteraz, s, odtlacky, (z) => zname.has(z), cas, () => {
      const zmazat = this.najblizsieZmazanie()
      return zmazat === null ? null : najblizsiaPolnoc(zmazat)
    })
    if (v === 'preplnene') return { kod: v, skus_po: najblizsiaPolnoc(cas) }
    if (typeof v === 'string') return { kod: v }
    if (v === doteraz || (!doteraz && Object.keys(v.zariadenia).length === 0)) {
      this.ohlasBudiky(ws)
      return undefined
    }
    if (this.zostavaRiadkov('zmena') <= 0) return { kod: 'preplnene', skus_po: najblizsiaPolnoc(cas) }
    this.ctx.storage.transactionSync(() => {
      this.zacniDen()
      this.nastavDalsi(v)
      this.ulozBudiky(v)
    })
    this.ohlasBudiky()
    return undefined
  }

  /** Budíky práve odovzdávané službe; druhé zvonenie ich neodovzdá znova. */
  private readonly dorucujem = new Set<string>()

  private pripravDorucenie(): Dorucenie[] {
    const ulozene = this.stavBudikov()
    if (!ulozene) return []
    const cas = teraz()
    // Vypnuté doručovanie po sebe nič nenechá; po zapnutí si zariadenia zoznam nahrajú znova.
    if (!this.dorucuje() || (najblizsi(ulozene) === null && (this.zabudnutieOdberov(ulozene) ?? Infinity) <= cas)) {
      this.nastavBudik(ulozene.zmazat)
      this.zahodBudiky(ulozene)
      return []
    }
    const b = bezStarych(ulozene, cas)
    if (b !== ulozene) this.ulozBudiky(b)
    const komu = splatne(b, cas).filter((d) => !this.dorucujem.has(d.id))
    for (const d of komu) this.dorucujem.add(d.id)
    // Ďalší budík skôr, než sa zavolá služba (U12): kým sa upozornenie neodpíše zo zoznamu, doručí ho aj ten nasledujúci.
    const zvysok = poDoruceni(b, komu.map((d) => ({ ...d, vysledok: 'dorucene' })), cas)
    if (komu.length > 0 && najblizsi(zvysok) === null) this.nastavBudik(cas + POISTKA_DORUCENIA)
    // Kto teraz nič neodovzdal, neodovzdá ani o chvíľu; bez odstupu by budík zvonil dookola.
    this.nastavDalsi(zvysok, komu.length > 0 ? 0 : cas + POISTKA_DORUCENIA)
    return komu
  }

  /** Budík objektu je jeden aj pre trvalé zmazanie, preto sa vždy nastavuje na skoršie z oboch. */
  private nastavDalsi(b: StavUctu, splatneNajskor = 0): void {
    const cas = najblizsi(b)
    this.nastavBudik(b.zmazat)
    this.nastavBudik(cas === null ? this.zabudnutieOdberov(b) : cas <= teraz() ? Math.max(cas, splatneNajskor) : cas)
  }

  /** Kedy zabudnúť adresy účtu, z ktorého sa nikto nepripája; kým je čo doručiť, je to skôr než tých 60 dní. */
  private zabudnutieOdberov(b: StavUctu): number | null {
    if (!maOdber(b)) return null
    return (this.sql<{ cas: number | null }>('SELECT max(naposledy) AS cas FROM zariadenia')[0]?.cas ?? 0) + ODBERY_BEZ_PRIPOJENIA
  }

  private async doruc(d: Pick<Dorucenie, 'adresa' | 'hlavicky' | 'balik'>): Promise<VysledokDorucenia> {
    const zrus = new AbortController()
    // Vlastný časovač, nie `AbortSignal.timeout`: ten by objektu nedovolil zaspať ešte desať sekúnd po odpovedi.
    const casovac = setTimeout(() => zrus.abort(), CAKANIE_NA_SLUZBU)
    try {
      const o = await this.odovzdaj(d.adresa, { method: 'POST', headers: d.hlavicky, body: d.balik, redirect: 'manual', signal: zrus.signal })
      // Čo služba píše v tele, sa nečíta ani nikomu neposiela.
      await o.body?.cancel()
      return vysledok(o.status)
    } catch {
      return 'znova'
    } finally {
      clearTimeout(casovac)
    }
  }
  /** Jediné miesto, odkiaľ server volá cudziu adresu. Testy ho nahrádzajú miestnou službou. */
  protected odovzdaj(adresa: URL, poziadavka: RequestInit): Promise<Response> {
    return fetch(adresa, poziadavka)
  }

  private zapisDorucene(vysledky: readonly (Dorucenie & { readonly vysledok: VysledokDorucenia })[]): void {
    for (const v of vysledky) this.dorucujem.delete(v.id)
    const b = this.stavBudikov()
    if (!b) return
    const po = poDoruceni(b, vysledky, teraz())
    this.ctx.storage.transactionSync(() => {
      this.zacniDen()
      // Ďalší je už nastavený; skôr môže byť len opakovaný pokus.
      this.nastavDalsi(po)
      this.ulozBudiky(po)
    })
    this.ohlasBudiky()
  }

  /** Reťaz budíkov sa mohla pretrhnúť (vyčerpaný denný limit, výpadok); prihlásenie ju obnoví. */
  private async zabezpecDorucovanie(): Promise<void> {
    const b = this.stavBudikov()
    const z = this.stavZvoneni()
    // Aj zabudnutie skončeného zvončeka: budík, ktorý ho mal na starosti, mohla spotrebovať staršia verzia servera.
    const cas = b ? najblizsi(b) : z && Math.min(zvoniNajskor(z) ?? Infinity, konciNajskor(this.zvonceky()) ?? Infinity)
    if (typeof cas !== 'number' || cas === Infinity || this.dorucujem.size > 0) return
    const nastaveny = await this.ctx.storage.getAlarm()
    if (nastaveny !== null && nastaveny <= cas + POISTKA_DORUCENIA) return
    this.budik = undefined
    if (b) this.nastavDalsi(b)
    else this.nastavZvonenie(z!)
  }

  // ───────────── Zvonček nákupu (0019) a pridelenej pripomienky (0022) ─────────────

  private zvonenie: StavZvonceka | undefined
  private stavZvoneni(): StavZvonceka | undefined {
    const ulozene = this.meta.get(ZVONENIA)
    return (this.zvonenie ??= ulozene === undefined ? undefined : (JSON.parse(String(ulozene)) as StavZvonceka))
  }
  private zvoncekyRodiny: Zvonceky | undefined
  private zvonceky(): Zvonceky {
    return (this.zvoncekyRodiny ??= new Map(
      [...this.meta].flatMap(([k, v]) => {
        const kluc = klucZRiadku(k)
        return kluc === undefined ? [] : [[kluc, JSON.parse(String(v)) as Zvoncek] as const]
      }),
    ))
  }
  private ulozZvonenia(s: StavZvonceka): void {
    // Súčet z minulých dní patrí medzi ostatné riadky priestoru. Keby rástol tu, po dočasnom návrate na verziu, ktorá
    // o zvončeku nevie, by sa celý započítal do jediného dňa a rodina by do polnoci nesmela zapisovať.
    if ((this.stavZvoneni()?.den ?? s.den) !== s.den) {
      this.ineRiadky += s.riadkov
      this.ulozIne()
      s = { ...s, riadkov: 0 }
    }
    const novy = { ...s, riadkov: s.riadkov + this.ineRiadky + 1 }
    this.nastav(ZVONENIA, JSON.stringify(novy))
    this.ineRiadky = 0
    this.zvonenie = novy
  }
  /** Uloží alebo zmaže zvončeky zariadení a s nimi stav, z ktorého zmazané zmiznú. */
  private zmenZvonceky(stav: StavZvonceka, zmazat: readonly KlucZvonceka[], novy?: readonly [KlucZvonceka, Zvoncek]): void {
    this.ctx.storage.transactionSync(() => {
      this.zacniDen()
      for (const riadok of zmazat.map(riadokZvonceka)) {
        if (!this.meta.has(riadok)) continue
        this.vymaz(riadok)
        this.ineRiadky += 1
      }
      if (novy) {
        this.nastav(riadokZvonceka(novy[0]), JSON.stringify(novy[1]))
        this.ineRiadky += 1
      }
      this.zvoncekyRodiny = undefined
      this.nastavZvonenie(stav)
      this.ulozZvonenia(stav)
    })
  }
  private zakladZvoneni(cas: number): StavZvonceka {
    const ulozeny = this.stavZvoneni()
    if (ulozeny) return ulozeny
    const zmazat = this.najblizsieZmazanie()
    return prazdnyStav(cas, zmazat === null ? null : najblizsiaPolnoc(zmazat))
  }

  private nastavZvonenie(s: StavZvonceka): void {
    this.nastavBudik(s.zmazat)
    this.nastavBudik(zvoniNajskor(s))
    this.nastavBudik(konciNajskor(this.zvonceky()))
  }

  private ohlasZvoncek(ws: WebSocket, kluc: KlucZvonceka): void {
    posliSpravu(ws, { typ: druhZvonceka(kluc) === 'nakup' ? 'zvoncek_mam' : 'zvoncek_pripomienky_mam', ...mamZvoncek(this.zvonceky().get(kluc), this.stavZvoneni()?.zariadenia[kluc]) })
  }

  /** Zariadenie si uloží, vymení alebo zruší vlastný zvonček; cudzieho sa správa nedotkne. */
  private zvoncek(ws: WebSocket, ja: Prihlasene, s: Sprava<'zvoncek' | 'zvoncek_pripomienky'>, druh: DruhZvonceka): Chyba | undefined {
    if (this.druh() !== 'rodina' || !this.dorucuje()) return { kod: 'bez_prava' }
    const kluc = klucZvonceka(druh, ja.zariadenie)
    const skusPo = this.zaMinutu(`z|${kluc}`, 1, ZVONCEKOV_ZA_MINUTU)
    if (skusPo) return { kod: 'pomalsie', skus_po: skusPo }
    const cas = teraz()
    const stav = this.zakladZvoneni(cas)
    const mam = this.zvonceky().get(kluc)
    if (s.adresa === null) {
      if (mam || stav.zariadenia[kluc]) this.zmenZvonceky(bezZvoncekov(stav, [kluc]), [kluc])
    } else if (mam?.podpis !== s.podpis && stav.zariadenia[kluc]?.zruseny !== s.podpis) {
      const novy = zoSpravy(s, ja.clen, kluc, zvoncekyDruhu(this.zvonceky(), druh), cas)
      if (typeof novy === 'string') return { kod: novy }
      if (this.zostavaRiadkov('zmena') <= 0) return { kod: 'preplnene', skus_po: najblizsiaPolnoc(cas) }
      this.zmenZvonceky({ ...stav, zariadenia: { ...stav.zariadenia, [kluc]: poVymene(stav.zariadenia[kluc], novy) } }, [], [kluc, novy])
    }
    this.ohlasZvoncek(ws, kluc)
    return undefined
  }

  /**
   * Zazvoní členom, ktorých vyberie `komu`; nikdy tomu, kto správu poslal, ani tomu, kto v rodine práve nie je. Kto zvonil,
   * sa nikam nezapíše. Bez odpovede: keď sa zvoniť nedá, vec v rodine je a človek ju uvidí, keď aplikáciu otvorí.
   */
  private async zazvon(ja: Prihlasene, druh: DruhZvonceka, komu: (clen: IdHex, rola: RolaClena) => boolean): Promise<undefined> {
    if (this.druh() !== 'rodina' || !this.dorucuje() || zvoncekyDruhu(this.zvonceky(), druh).size === 0) return
    if (this.zaMinutu(`z|${klucZvonceka(druh, ja.zariadenie)}`, 1, ZVONCEKOV_ZA_MINUTU) || this.zostavaRiadkov('zmena') <= 0) return
    const { clenovia } = await this.nacitajRetaz()
    await this.upracZvonceky()
    const doteraz = this.zakladZvoneni(teraz())
    const v = zazvon(doteraz, zvoncekyDruhu(this.zvonceky(), druh), (clen) => {
      const rola = clenovia.get(clen)?.rola
      return clen !== ja.clen && rola !== undefined && komu(clen, rola)
    }, teraz())
    if (v !== doteraz) this.zmenZvonceky(v, [])
  }

  private videne(ja: Prihlasene, druh: DruhZvonceka): undefined {
    const doteraz = this.stavZvoneni()
    if (!doteraz) return
    const v = videne(doteraz, zvoncekyDruhu(this.zvonceky(), druh), ja.clen)
    if (v !== doteraz) this.zmenZvonceky(v, [])
  }

  private pripravZvonenie(): readonly Zazvonenie[] {
    const ulozene = this.stavZvoneni()
    if (!ulozene) return []
    const cas = teraz()
    // Vypnuté doručovanie po sebe nič nenechá; po zapnutí si zariadenia zvončeky nahrajú znova.
    const stare = this.dorucuje() ? skoncene(this.zvonceky(), cas) : [...this.zvonceky().keys()]
    const { stav, komu } = splatneZvonenia(stare.length > 0 ? bezZvoncekov(ulozene, stare) : ulozene, this.zvonceky(), cas)
    if (stare.length > 0 || komu.length > 0 || zvoniNajskor(stav) !== zvoniNajskor(ulozene)) this.zmenZvonceky(stav, stare)
    else this.nastavZvonenie(dnesnyStav(ulozene, cas))
    return komu
  }

  private zapisZvonenie(vysledky: readonly (Zazvonenie & { readonly vysledok: VysledokDorucenia })[]): void {
    const doteraz = this.stavZvoneni()
    if (!doteraz) return
    const { stav, zrusene } = poZvoneni(doteraz, this.zvonceky(), vysledky, teraz())
    if (stav === doteraz) return
    this.zmenZvonceky(stav, zrusene)
    for (const [ws, kto] of this.prihlasene()) for (const kluc of zrusene) if (zariadenieZvonceka(kluc) === kto.zariadenie) this.ohlasZvoncek(ws, kluc)
  }

  /** Kým bežala staršia verzia servera, odobratie člena ani odpojenie zariadenia zvonček nezmazalo. */
  private async upracZvonceky(): Promise<void> {
    if (this.zvonceky().size === 0) return
    const { clenovia } = await this.nacitajRetaz()
    const odpojene = new Set(this.sql<{ kto: string }>("SELECT clen || '|' || zariadenie AS kto FROM zablokovane").map((x) => x.kto))
    this.zabudniZvonceky((zariadenie, clen) => !clenovia.has(clen) || odpojene.has(`${clen}|${zariadenie}`))
  }
  /** Zvončeky toho, kto už v rodine nie je, alebo zariadenia, ktoré jeho účet odpojil. */
  private zabudniZvonceky(ktore: (zariadenie: IdHex, clen: IdHex) => boolean): void {
    const stav = this.stavZvoneni()
    const kluce = [...this.zvonceky()].filter(([kluc, z]) => ktore(zariadenieZvonceka(kluc), z.clen)).map(([kluc]) => kluc)
    if (stav && kluce.length > 0) this.zmenZvonceky(bezZvoncekov(stav, kluce), kluce)
  }

  // ───────────── Členstvo a kľúče (0003 §4, §7) ─────────────

  /**
   * Tempo, denný strop a miesto pre správy, ktorými hlavný účet spravuje rodinu. Overuje sa pred podpismi,
   * lebo tie stoja najviac.
   */
  private smieRiadit(ja: Prihlasene): Chyba | undefined {
    const skusPo = this.zaMinutu(`r|${ja.zariadenie}`, 1, LIMITY.riadiacichZaMinutu)
    if (skusPo) return { kod: 'pomalsie', skus_po: skusPo }
    if (this.zostavaRiadkov('riadenie') <= 0) return { kod: 'preplnene', skus_po: najblizsiaPolnoc(teraz()) }
    return this.ctx.storage.sql.databaseSize < RIADENIE_NAJVIAC ? undefined : { kod: 'plny' }
  }

  private async clenstvo(ja: Prihlasene, s: Sprava<'clenstvo'>): Promise<Chyba | undefined> {
    if (this.druh() !== 'rodina') return { kod: 'bez_prava' }
    const nesmie = this.smieRiadit(ja)
    if (nesmie) return nesmie
    const stara = await this.nacitajRetaz()
    if (s.n !== stara.n + 1) return { kod: 'clenstvo', n: stara.n }
    const zaznam = new Uint8Array(s.zaznam)
    const v = await overZaznam(stara, this.id(), zaznam)
    if ('chyba' in v) {
      if (v.chyba === 'poradie') return { kod: 'clenstvo', n: stara.n }
      return { kod: v.chyba === 'plno' ? 'plny' : 'bez_prava' }
    }
    // Koho sa zmena týka: člen, ktorý zmizol alebo má inú rolu.
    const dotknuti = [...stara.clenovia].filter(([id, c]) => v.stav.clenovia.get(id)?.rola !== c.rola).map(([id]) => id)
    this.ctx.storage.transactionSync(() => {
      this.zacniDen()
      this.sql('INSERT INTO clenstvo(n, data) VALUES(?, ?)', v.stav.n, zaznam)
      // Staré balíky po prechode nikto neprijme. Každý nahradí nový, keď ho hlavný účet pošle (P7); dovtedy ostáva.
      if (v.stav.ochrana !== stara.ochrana) this.nastav(OCHRANA, v.stav.ochrana)
      for (const id of dotknuti) {
        const rola = v.stav.clenovia.get(id)?.rola
        for (const okruh of okruhyDruhu('rodina')) {
          if (!rola || !maPravoNaOkruh(rola, okruh)) this.sql('DELETE FROM kluce WHERE okruh = ? AND pre = ?', okruh, id)
        }
        if (!rola) this.sql('DELETE FROM zariadenia WHERE clen = ?', id)
      }
      this.ulozIne()
    })
    this.retaz = v.stav
    this.zabudniZvonceky((_, clen) => !v.stav.clenovia.has(clen))
    if (v.stav.ochrana !== stara.ochrana) {
      // Potvrdenie dostane len ten, kto prechod poslal; ostatní si záznam dočítajú po novom prihlásení.
      for (const [ws, kto] of this.prihlasene()) if (kto.zariadenie === ja.zariadenie) posliSpravu(ws, { typ: 'zaznamy', od: v.stav.n, zaznamy: [zaznam] })
      this.zavriPoPovyseni()
      return undefined
    }
    this.rozposli({ typ: 'zaznamy', od: v.stav.n, zaznamy: [zaznam] })
    this.zabudniPredzvesti((z) => {
      const rola = v.stav.clenovia.get(z.clen)?.rola
      return !rola || !maPravoNaOkruh(rola, z.okruh)
    })
    // Rola je v prílohe spojenia; stará nesmie prežiť ani o jednu správu dlhšie (P9).
    for (const [ws, kto] of this.prihlasene()) if (dotknuti.includes(kto.clen)) this.zavri(ws, ZATVORENIE.zmenaClenstva)
    return undefined
  }

  private dajClenstvo(ws: WebSocket, s: Sprava<'daj_clenstvo'>): Chyba | undefined {
    if (this.druh() !== 'rodina') return { kod: 'bez_prava' }
    if (this.zostavaCitania(true) <= 0) return this.citaniaDost()
    const zaznamy = this.sql<{ data: ArrayBuffer }>(
      'SELECT data FROM clenstvo WHERE n >= ? ORDER BY n LIMIT ?', s.od, LIMITY.zaznamovVSprave,
    ).map((r) => new Uint8Array(r.data))
    posliSpravu(ws, { typ: 'zaznamy', od: s.od, zaznamy })
    return undefined
  }

  private async epocha(ja: Prihlasene, s: Sprava<'epocha'>): Promise<Chyba | undefined> {
    if (this.druh() !== 'rodina' || ja.rola !== 'hlavny') return { kod: 'bez_prava' }
    const nesmie = this.smieRiadit(ja)
    if (nesmie) return { ...nesmie, okruh: s.okruh }
    const retaz = await this.nacitajRetaz()
    if (s.n !== retaz.n) return { kod: 'clenstvo', n: retaz.n }
    const aktualna = this.epochaOkruhu(s.okruh)
    // Po strate servera nie je s čím porovnať; epochu určí hlavný účet (0002 §11).
    if (aktualna !== null && s.nova !== aktualna + 1) return { kod: 'epocha', okruh: s.okruh, aktualna }
    // Každý člen dostane novú epochu raz.
    if (s.baliky.length > retaz.clenovia.size) return { kod: 'nespravne' }
    const baliky = await this.overBaliky(ja, retaz, s.okruh, s.baliky, (b) => b.epocha === s.nova)
    if (!baliky) return { kod: 'bez_prava' }
    this.ctx.storage.transactionSync(() => {
      this.zacniDen()
      for (const [b, bajty] of baliky) this.ulozBalik(b, bajty)
      this.nastav(`epocha_${s.okruh}`, s.nova)
      this.ulozIne()
    })
    this.rozposli({ typ: 'nova_epocha', okruh: s.okruh, epocha: s.nova }, (kto) => maPravoNaOkruh(kto.rola, s.okruh))
    return undefined
  }

  private async odovzdajOkruh(ws: WebSocket, ja: Prihlasene, s: Sprava<'odovzdaj_okruh'>): Promise<Chyba | undefined> {
    if (this.druh() !== 'rodina' || ja.rola !== 'hlavny') return { kod: 'bez_prava' }
    const nesmie = this.smieRiadit(ja)
    if (nesmie) return { ...nesmie, okruh: s.okruh }
    const retaz = await this.nacitajRetaz()
    const aktualna = this.epochaOkruhu(s.okruh)
    if (aktualna === null) return { kod: 'epocha', okruh: s.okruh, aktualna }
    // Najviac jeden balík na epochu; balíkov v priestore je tak najviac členovia × epochy.
    if (s.baliky.length > aktualna + 1) return { kod: 'nespravne' }
    const baliky = await this.overBaliky(ja, retaz, s.okruh, s.baliky, (b) => b.prijemca === s.pre && b.epocha <= aktualna)
    if (!baliky) return { kod: 'bez_prava' }
    // Čo člen už má a ešte tomu verí, sa znova nezapisuje.
    const chybaju = baliky.filter(([b]) => !this.maPlatnyBalik(retaz, b))
    if (chybaju.length > 0) {
      this.ctx.storage.transactionSync(() => {
        this.zacniDen()
        for (const [b, bajty] of chybaju) this.ulozBalik(b, bajty)
        this.ulozIne()
      })
    }
    posliSpravu(ws, { typ: 'hotovo', na: 'odovzdaj_okruh' })
    if (chybaju.length === 0) return undefined
    // Člen, ktorý na kľúč čaká, si ho hneď vyžiada.
    this.rozposli({ typ: 'nova_epocha', okruh: s.okruh, epocha: aktualna }, (kto) => kto.clen === s.pre)
    return undefined
  }

  /** Každý balík musí byť podpísaný odosielateľom, viazaný na hlavu reťaze a určený členovi s právom na okruh. */
  private async overBaliky(
    ja: Prihlasene, retaz: StavRetaze, okruh: CisloOkruhu, vstup: readonly Uint8Array[], navyse: (b: BalikKluca) => boolean,
  ): Promise<[BalikKluca, Bajty][] | undefined> {
    const von: [BalikKluca, Bajty][] = []
    const karta2 = await this.karta2(ja.clen)
    for (const v of vstup) {
      const bajty = new Uint8Array(v)
      const b = dekodujBalik(bajty)
      const prijemca = retaz.clenovia.get(b.prijemca)
      const sedi = b.okruh === okruh && b.n === retaz.n && rovnakeBajty(b.hlava, retaz.hlava) && navyse(b)
        && prijemca !== undefined && maPravoNaOkruh(prijemca.rola, okruh) && rovnakeBajty(b.podpisal, ja.odtlacok ?? ja.identitaPk)
      if (!sedi || !(await podpisalClen({ identitaPk: ja.identitaPk, karta2 }, { ...b, identitaPk: b.podpisal, text: textBalika(this.id(), b) }))) return undefined
      von.push([b, bajty])
    }
    return von
  }

  private maPlatnyBalik(retaz: StavRetaze, b: BalikKluca): boolean {
    const r = this.sql<{ data: ArrayBuffer }>('SELECT data FROM kluce WHERE okruh = ? AND epocha = ? AND pre = ?', b.okruh, b.epocha, b.prijemca)[0]
    return r !== undefined && balikPlati(retaz, dekodujBalik(new Uint8Array(r.data)))
  }
  private ulozBalik(b: BalikKluca, bajty: Bajty): void {
    this.sql('INSERT OR REPLACE INTO kluce(okruh, epocha, pre, data) VALUES(?, ?, ?, ?)', b.okruh, b.epocha, b.prijemca, bajty)
  }

  private dajKluce(ws: WebSocket, ja: Prihlasene, s: Sprava<'daj_kluce'>): Chyba | undefined {
    if (this.druh() !== 'rodina' || !this.smieOkruh(ja, s.okruh)) return { kod: 'bez_prava' }
    if (this.zostavaCitania(true) <= 0) return { ...this.citaniaDost(), okruh: s.okruh }
    const baliky = this.sql<{ data: ArrayBuffer }>(
      'SELECT data FROM kluce WHERE okruh = ? AND pre = ? ORDER BY epocha LIMIT ?', s.okruh, ja.clen, LIMITY.balikovVSprave,
    ).map((r) => new Uint8Array(r.data)).filter((x) => (dekodujBalik(x).ochrana ?? 1) === this.ochrana())
    posliSpravu(ws, { typ: 'kluce', okruh: s.okruh, epocha: this.epochaOkruhu(s.okruh), baliky })
    return undefined
  }

  /** Členovia s právom na okruh, ktorým na serveri chýba balík niektorej epochy, ktorý by prijali (0003 §7.1, P7). */
  private chybajuKluce(): { clen: IdHex; okruh: CisloOkruhu }[] {
    const von: { clen: IdHex; okruh: CisloOkruhu }[] = []
    const { retaz } = this
    if (!retaz) return von
    for (const okruh of okruhyDruhu('rodina')) {
      const epocha = this.epochaOkruhu(okruh)
      if (epocha === null) continue
      const pocty = new Map<IdHex, number>()
      for (const r of this.sql<{ data: ArrayBuffer }>('SELECT data FROM kluce WHERE okruh = ?', okruh)) {
        const b = dekodujBalik(new Uint8Array(r.data))
        if (balikPlati(retaz, b)) pocty.set(b.prijemca, (pocty.get(b.prijemca) ?? 0) + 1)
      }
      for (const [clen, c] of retaz.clenovia) {
        if (maPravoNaOkruh(c.rola, okruh) && (pocty.get(clen) ?? 0) < epocha + 1) von.push({ clen, okruh })
      }
    }
    return von
  }

  private async nacitajRetaz(): Promise<StavRetaze> {
    if (this.retaz) return this.retaz
    let stav = PRAZDNA_RETAZ
    for (const r of this.sql<{ data: ArrayBuffer }>('SELECT data FROM clenstvo ORDER BY n')) {
      // Podpisy sa overili pred uložením; tu by len brali čas procesora pri každom prebudení.
      const v = await overZaznam(stav, this.id(), new Uint8Array(r.data), false)
      if ('chyba' in v) throw new Error('uložená reťaz členstva neplatí')
      stav = v.stav
    }
    this.retaz = stav
    return stav
  }

  // ───────────── Blokovanie a zmazanie (0003 §7.3, §7.5) ─────────────

  private async zablokuj(ws: WebSocket, ja: Prihlasene, s: Sprava<'zablokuj'>): Promise<Chyba | undefined> {
    const bajty = new Uint8Array(s.vyrok)
    const v = dekodujZablokuj(bajty)
    // Blokovať sa dajú len zariadenia vlastného účtu.
    if (!(await podpisalZablokovanie({ identitaPk: ja.identitaPk, karta2: await this.karta2(ja.clen) }, v))) return { kod: 'bez_prava' }
    const pocet = this.sql<{ pocet: number }>('SELECT count(*) AS pocet FROM zablokovane WHERE clen = ?', ja.clen)[0]?.pocet ?? 0
    if (pocet >= ZARIADENI_NA_UCET) return { kod: 'plny' }
    this.sql('INSERT OR IGNORE INTO zablokovane(clen, zariadenie, vyrok) VALUES(?, ?, ?)', ja.clen, v.zariadenie, bajty)
    posliSpravu(ws, { typ: 'hotovo', na: 'zablokuj' })
    this.zabudniPredzvesti((z) => z.zariadenie === v.zariadenie)
    this.zabudniZvonceky((zariadenie, clen) => clen === ja.clen && zariadenie === v.zariadenie)
    const budiky = this.stavBudikov()
    const zvysok = budiky && bezZariadenia(budiky, v.zariadenie)
    if (zvysok) {
      this.ulozBudiky(zvysok)
      this.ohlasBudiky()
    }
    for (const [druhe, kto] of this.prihlasene()) {
      if (kto.clen === ja.clen && kto.zariadenie === v.zariadenie) this.odmietni(druhe, { kod: 'zablokovane', vyrok: bajty }, ZATVORENIE.zablokovane)
    }
    return undefined
  }

  private async zmazPriestor(ja: Prihlasene, s: Sprava<'zmaz_priestor'>): Promise<Chyba | undefined> {
    const bajty = new Uint8Array(s.vyrok)
    const v = dekodujZmazPriestor(bajty)
    if (v.priestor !== this.id()) return { kod: 'bez_prava' }
    const druh = this.druh()
    if (!druh) return { kod: 'nespravne' }
    let vlastnik = ja.clen
    if (druh === 'rodina') {
      const { clenovia } = await this.nacitajRetaz()
      // Posledný člen je podľa pravidiel reťaze vždy hlavný účet.
      const [posledny] = [...clenovia]
      if (clenovia.size !== 1 || !posledny || !rovnakeBajty(podpisujeAko(posledny[1]), v.identitaPk)) return { kod: 'bez_prava' }
      vlastnik = posledny[0]
    }
    if (vlastnik !== ja.clen || !(await podpisalClen({ identitaPk: ja.identitaPk, karta2: await this.karta2(ja.clen) }, v))) return { kod: 'bez_prava' }
    const velkost = this.cislo('nahlasene_mb')
    this.ctx.storage.transactionSync(() => {
      this.zhodTabulky()
      this.sql(TABULKY[0])
      this.nastav('vyrok', bajty)
    })
    this.retaz = undefined
    void this.ctx.storage.deleteAlarm()
    for (const [ws] of this.prihlasene()) this.odmietni(ws, { kod: 'zmazany_priestor', vyrok: bajty }, ZATVORENIE.zmazanyPriestor)
    await objektBrana(this.env).zmazanyPriestor(this.id(), velkost)
    return undefined
  }

  private zhodTabulky(): void {
    for (const r of this.sql<{ name: string }>("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE '\\_%' ESCAPE '\\' AND name NOT LIKE 'sqlite\\_%' ESCAPE '\\'")) {
      this.sql(`DROP TABLE "${r.name}"`)
    }
    this.meta.clear()
    this.budikyUctu = undefined
    this.zvonenie = undefined
    this.zvoncekyRodiny = undefined
  }

  // ───────────── Rozpočet riadkov a veľkosť (0002 §9) ─────────────

  /**
   * Riadky, ktoré ešte nie sú ohlásené. Obálky sa počítajú z `por`, nie v pamäti: objekt sa pri bežnom
   * používaní uspí medzi dvoma obálkami a počítadlo v pamäti by nikdy k hlásenie nedošlo.
   */
  private neohlasene(): number {
    if (!this.druh()) return 0
    return this.zapisane() - this.cislo('nahlasene') + this.ineRiadky
  }

  /**
   * Všetky riadky, ktoré priestor kedy zapísal a ktoré prežijú uspanie: obálky podľa `por`, budíky podľa ich vlastného
   * počtu a ostatné podľa `ine`. Čo je len v `ineRiadky` (prihlásenie zariadenia, hlásenia), sa pri uspaní stratí; je toho málo.
   */
  private zapisane(): number {
    return this.porMax(0) + this.porMax(1) + this.cislo('ine') + (this.stavBudikov()?.riadkov ?? 0) + (this.stavZvoneni()?.riadkov ?? 0)
  }

  /** Volá sa na konci zápisu, ktorý nie je len obálkami, v tej istej transakcii. */
  private ulozIne(): void {
    // Jeden riadok pribudne aj týmto zápisom.
    this.nastav('ine', this.cislo('ine') + this.ineRiadky + 1)
    this.ineRiadky = 0
  }

  /** Pred prvým zápisom dňa si zapamätá, koľko riadkov bolo dovtedy. */
  private zacniDen(): void {
    const den = denUtc(teraz())
    if (this.den()?.den !== den) this.nastav('den', `${den}:${this.zapisane()}`)
  }
  private den(): { den: number; od: number } | undefined {
    const [den, od] = String(this.meta.get('den') ?? '').split(':').map(Number)
    return den && od !== undefined ? { den, od } : undefined
  }

  private cerstvy(): boolean {
    const od = this.meta.get('zalozeny')
    return od !== undefined && denUtc(teraz()) - Number(od) < nastavenie(this.env.CERSTVE_DNI, 7)
  }

  /** Koľko riadkov smie priestor dnes ešte zapísať: vlastný denný podiel, obmedzenie od brány a rezerva. */
  private zostavaRiadkov(co: Zapis): number {
    const cerstvy = this.cerstvy()
    const podiel = Math.min(cerstvy ? CERSTVY.riadkov : RIADKOV_ZA_DEN[this.druh() ?? 'sukromny'], this.obmedzenie('stop')?.hranica ?? Infinity)
    return podiel + (cerstvy ? CERSTVY.rezerva : REZERVA_RIADKOV) * NASOBOK_REZERVY[co] - this.zapisaneDnes()
  }
  private zapisaneDnes(): number {
    const den = this.den()
    return den?.den === denUtc(teraz()) ? this.zapisane() - den.od : 0
  }

  /**
   * Obmedzenie od brány platí do polnoci a počas dňa sa len sprísňuje. `hranica` je, koľko smie byť za dnešok spolu;
   * keď je priestor v tej chvíli už nad ňou, ostáva mu rezerva od miesta, kde je.
   */
  private obmedzenie(kluc: 'stop' | 'stop_citania'): { najviac: number; hranica: number } | undefined {
    const [do_ = 0, najviac = 0, hranica = 0] = String(this.meta.get(kluc) ?? '').split(':').map(Number)
    return do_ > teraz() ? { najviac, hranica } : undefined
  }
  private obmedz(kluc: 'stop' | 'stop_citania', najviac: number, do_: number, dnes: number): void {
    if (najviac >= Math.min(BEZ_OBMEDZENIA, this.obmedzenie(kluc)?.najviac ?? BEZ_OBMEDZENIA)) return
    this.nastav(kluc, `${do_}:${najviac}:${Math.max(najviac, dnes)}`)
  }

  /** Bajty náhrobkov nad kvótou; každým dňom ich je menej. */
  private nadKvotu(): number {
    const [den = 0, bajtov = 0] = String(this.meta.get('nad_kvotu') ?? '').split(':').map(Number)
    return Math.max(0, bajtov - (denUtc(teraz()) - den) * REZERVA_BAJTOV_DENNE)
  }

  // ───────────── Rozpočet čítania (0002 §9) ─────────────

  /** `citane` v `meta`: deň, prečítané riadky a koľko z nich už pozná brána. */
  private citanie(): { pocet: number; nahlasene: number } {
    const [den, pocet = 0, nahlasene = 0] = String(this.meta.get('citane') ?? '').split(':').map(Number)
    return den === denUtc(teraz()) ? { pocet, nahlasene } : { pocet: 0, nahlasene: 0 }
  }
  private ulozCitanie(pocet: number, nahlasene: number): void {
    this.nastav('citane', `${denUtc(teraz())}:${pocet}:${nahlasene}`)
  }

  /**
   * Počet prečítaných riadkov po správe prejde do prílohy spojenia, kde prežije uspatie zadarmo. Do `meta` sa
   * zapíše až po tisícoch, takže stráženie čítania nemíňa zápisy.
   */
  private odlozCitanie(ws?: WebSocket, prah = CITANI_NA_ULOZENIE): void {
    const s = ws && priloha(ws)
    const prihlaseny = s?.stav === 'prihlasene' ? s : undefined
    const spolu = this.precitane + (prihlaseny?.citane ?? 0)
    if (this.druh() && spolu >= prah) {
      try {
        const { pocet, nahlasene } = this.citanie()
        this.ulozCitanie(pocet + spolu, nahlasene)
        this.precitane = 0
        if (ws && prihlaseny) ws.serializeAttachment({ ...prihlaseny, citane: 0 } satisfies Spojenie)
        return
      } catch {
        // Zapisovať sa dnes už nedá; počet ostane v prílohe spojenia.
      }
    }
    if (!ws || !prihlaseny || this.precitane === 0) return
    ws.serializeAttachment({ ...prihlaseny, citane: spolu } satisfies Spojenie)
    this.precitane = 0
  }

  /** Koľko riadkov smie priestor dnes ešte prečítať; `rezerva` je pre krátke čítania. */
  private zostavaCitania(rezerva = false): number {
    const dnes = this.prihlasene().reduce((a, [, s]) => a + (s.citane ?? 0), this.citanie().pocet + this.precitane)
    const podiel = Math.min(this.cerstvy() ? CERSTVY.citani : CITANI_ZA_DEN[this.druh() ?? 'sukromny'], this.obmedzenie('stop_citania')?.hranica ?? Infinity)
    return podiel + (rezerva ? REZERVA_CITANI : 0) - dnes
  }
  private citaniaDost(): Chyba {
    return { kod: 'preplnene', skus_po: najblizsiaPolnoc(teraz()) }
  }

  private async ohlasRiadky(prah: number): Promise<void> {
    if (!this.druh()) return
    try {
      const mb = Math.floor(this.ctx.storage.sql.databaseSize / MB)
      const rozdielMb = mb - this.cislo('nahlasene_mb')
      if (rozdielMb !== 0) {
        await objektBrana(this.env).zmenaVelkosti(rozdielMb)
        this.nastav('nahlasene_mb', mb)
      }
      const zapisane = this.neohlasene()
      const riadkov = zapisane < prah ? 0 : zapisane
      const citanie = this.citanie()
      const citani = citanie.pocet - citanie.nahlasene
      const ajCitanie = citani >= (riadkov > 0 ? CITANI_NA_HLASENIE / 10 : CITANI_NA_HLASENIE)
      if (riadkov === 0 && !ajCitanie) return
      const odpoved = await objektBrana(this.env).pripocitaj(this.id(), this.druh() ?? 'sukromny', riadkov, ajCitanie ? citani : 0, this.cerstvy())
      if (ajCitanie) this.ulozCitanie(citanie.pocet, citanie.pocet)
      this.obmedz('stop_citania', odpoved.citanie, odpoved.do, citanie.pocet)
      if (riadkov === 0) return
      this.nastav('nahlasene', this.zapisane())
      this.ineRiadky = 1
      this.obmedz('stop', odpoved.zapis, odpoved.do, this.zapisaneDnes())
    } catch {
      // Hlásenie je len ochrana rozpočtu; jeho zlyhanie nesmie pokaziť správu, ktorá už bola potvrdená.
    }
  }

  private cislo(k: string): number {
    return Number(this.meta.get(k) ?? 0)
  }

  private kvoty() {
    let ludi = 0
    for (const c of this.retaz?.clenovia.values() ?? []) if (c.rola !== 'zariadenie') ludi += 1
    const rodina = this.druh() === 'rodina'
    return {
      zmeny: this.ctx.storage.sql.databaseSize,
      zmeny_max: rodina ? KVOTA_ZMIEN.rodinaNaUcet * Math.max(1, ludi) : KVOTA_ZMIEN.sukromny,
      prilohy: 0,
      prilohy_max: rodina ? KVOTA_PRILOH.rodinaNaUcet * Math.max(1, ludi) : KVOTA_PRILOH.sukromny,
    }
  }

  // ───────────── Pomocné ─────────────

  /** Každý príkaz SQL ide tadiaľto, aby sa zapísané riadky mimo radov počítali na jednom mieste. */
  protected sql<R extends Record<string, SqlStorageValue>>(prikaz: string, ...hodnoty: Hodnota[]): R[] {
    const kurzor = this.ctx.storage.sql.exec<R>(prikaz, ...hodnoty)
    const riadky = kurzor.toArray()
    this.zapocitaj(prikaz, kurzor.rowsWritten, kurzor.rowsRead)
    return riadky
  }
  protected zapocitaj(prikaz: string, zapisanych: number, precitanych: number): void {
    if (!prikaz.startsWith('INSERT INTO zmeny_')) this.ineRiadky += zapisanych
    this.precitane += precitanych
  }
  private nastav(k: string, v: Hodnota): void {
    this.sql('INSERT OR REPLACE INTO meta(k, v) VALUES(?, ?)', k, v)
    this.meta.set(k, v)
  }
  private vymaz(k: string): void {
    this.sql('DELETE FROM meta WHERE k = ?', k)
    this.meta.delete(k)
  }

  private id(): IdHex {
    return this.ctx.id.name ?? ''
  }
  private druh(): DruhPriestoruNaSieti | undefined {
    return this.meta.get('druh') as DruhPriestoruNaSieti | undefined
  }
  private generacia(): IdHex | null {
    return (this.meta.get('generacia') as string | undefined) ?? null
  }
  private vyrok(): Bajty | undefined {
    const v = this.meta.get('vyrok') as ArrayBuffer | Bajty | undefined
    return v && new Uint8Array(v)
  }
  private epochaOkruhu(okruh: CisloOkruhu): number | null {
    return (this.meta.get(`epocha_${okruh}`) as number | undefined) ?? null
  }
  private porMax(okruh: CisloOkruhu): number {
    return this.sql<{ por: number | null }>(`SELECT max(por) AS por FROM zmeny_${okruh}`)[0]?.por ?? 0
  }
  private stopaRiadku(okruh: CisloOkruhu, por: number): Stopa | undefined {
    const r = this.sql<{ stopa: ArrayBuffer }>(`SELECT stopa FROM zmeny_${okruh} WHERE por = ?`, por)[0]
    return r && naHex(new Uint8Array(r.stopa))
  }
  private smieOkruh(ja: Prihlasene, okruh: CisloOkruhu): boolean {
    return okruhyDruhu(this.druh()).includes(okruh) && maPravoNaOkruh(ja.rola, okruh)
  }

  private prihlasene(): [WebSocket, Prihlasene][] {
    return this.ctx.getWebSockets().flatMap((ws) => {
      const s = priloha(ws)
      return s?.stav === 'prihlasene' ? [[ws, s] as [WebSocket, Prihlasene]] : []
    })
  }
  private rozposli(sprava: SpravaServera, komu: (s: Prihlasene, ws: WebSocket) => boolean = () => true): void {
    let ramec: Bajty | undefined
    for (const [ws, s] of this.prihlasene()) {
      if (!komu(s, ws)) continue
      ramec ??= kodujSpravuServera(sprava)
      posliRamec(ws, ramec)
    }
  }
  private odmietni(ws: WebSocket, chyba: Chyba, dovod: number): void {
    posliSpravu(ws, { typ: 'chyba', ...chyba })
    this.zavri(ws, dovod)
  }
  /** Príloha sa zmaže pred zatvorením: správy, ktoré sú ešte na ceste, už nikto nespracuje. */
  private zavri(ws: WebSocket, dovod: number): void {
    const s = priloha(ws)
    if (s?.stav === 'prihlasene') this.precitane += s.citane ?? 0
    ws.serializeAttachment(null)
    try {
      ws.close(dovod)
    } catch {
      // Už zatvorené.
    }
  }
}

const priloha = (ws: WebSocket): Spojenie | null => ws.deserializeAttachment() as Spojenie | null

const okruhyDruhu = (druh: DruhPriestoruNaSieti | undefined): readonly CisloOkruhu[] =>
  druh === 'rodina' ? [0, 1] : druh === 'sukromny' ? [0] : []

const posliSpravu = (ws: WebSocket, s: SpravaServera): void => posliRamec(ws, kodujSpravuServera(s))
function posliRamec(ws: WebSocket, ramec: Bajty): void {
  try {
    ws.send(ramec)
  } catch {
    // Spojenie medzitým zaniklo; klient si po novom spojení všetko vyžiada znova.
  }
}

/** `a` je staršia než `b`; porovnávajú sa len tri čísla verzie. */
function jeStarsia(a: string, b: string): boolean {
  const cisla = (v: string): number[] => v.split('-')[0]!.split('.').map(Number)
  const [x, y] = [cisla(a), cisla(b)]
  for (let i = 0; i < 3; i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) < (y[i] ?? 0)
  return false
}

/** Chyba bezplatného plánu po vyčerpaní denného limitu (0002 §10). */
export const jeVycerpanyLimit = (e: unknown): boolean =>
  e instanceof Error && /exceeded allowed|free tier|daily (?:request |usage )?limit/i.test(e.message)
