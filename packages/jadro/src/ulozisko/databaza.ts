// SPDX-License-Identifier: MPL-2.0
//
// Miestne úložisko v IndexedDB (0002 §4.4). Mená databázy a obchodov sú nemenné
// (docs/nemenne-hodnoty.md): iné meno znamená prázdnu aplikáciu.

import type { IdHex } from '@poznamkovnik/protokol'
import { Chyba } from '../chyby'
import type { PridelenaUloha } from '../dokumenty/projekcie'

export const MENO_DATABAZY = 'poznamkovnik'
export const MENO_ZAMKU = 'poznamkovnik-jadro'

/**
 * Kroky schémy úložiska; `KROKY[n]` urobí z verzie n verziu n + 1. Pravidlá (0001 §7, test S7):
 *  - vydaný krok sa už nikdy nemení, ďalšia verzia pridá nový na koniec;
 *  - krok smie len pridať obchod alebo index, nikdy nič nezmaže ani nepremenuje. Údaje sa prevádzajú až potom,
 *    po riadkoch a tak, že starý riadok ostane: obyčajný zápis, ktorý sa pri plnom mieste len neuskutoční;
 *  - všetky kroky bežia v jednej transakcii prehliadača: pri páde, vybitej batérii alebo plnom mieste
 *    ostane úložisko presne také, aké bolo;
 *  - keby staršia aplikácia nové úložisko nevedela bezpečne použiť, krok do `miestne` zapíše `CITATEL_MIN`.
 */
export type KrokSchemy = (db: IDBDatabase, t: IDBTransaction) => void
export const KROKY: readonly KrokSchemy[] = [vytvorObchody]
/** Najstaršia verzia schémy, ktorá smie toto úložisko otvoriť. Kým chýba, smie ho otvoriť každá. */
export const CITATEL_MIN = 'uloziste-citatel-min'

/** Kľúč holého textu dokumentu v `miestne` (moduly/ulozene-texty.ts). */
export const PREDPONA_TEXTU = 'text:'
export const klucTextu = (priestor: IdHex, dok: IdHex): string => `${PREDPONA_TEXTU}${priestor}|${dok}`

export const OBCHODY = ['dokumenty', 'snimky', 'zmeny', 'odlozene', 'priestory', 'clenstvo', 'prilohy', 'miestne', 'kluce'] as const
export type Obchod = (typeof OBCHODY)[number]

/** Posledný náhrobok (3) alebo jeho zrušenie (4), ktorý dokument v rade má. */
export interface StavNahrobku {
  readonly druh: 3 | 4
  readonly por: number
  readonly hned?: boolean
  /** Hodiny zariadenia, keď sa o zmazaní (alebo obnovení) dozvedelo prvý raz. */
  readonly cas?: number
  /** Čas `hlavicka.zmazane`, o ktorom náhrobok hovorí; je zašifrovaný v obálke, server ho nepozná ani nezmení. */
  readonly zmazane?: number
}

/** Riadok dokumentu bez obsahu; všetky riadky sú po štarte v pamäti a slúžia na zoznamy. */
export interface RiadokDokumentu {
  readonly priestor: IdHex
  readonly dok: IdHex
  readonly okruh: 0 | 1
  /** `meta.druh`; prázdne, kým obsah neprišiel (napr. náhrobok bez obsahu). */
  druh: string
  /** Kópia údajov na zoznamy; odvodená z obsahu, dá sa kedykoľvek postaviť znova. */
  hlavicka?: unknown
  /** Pri pripomienkach a termínoch: komu ktorá patrí. Tiež len odpis z obsahu. */
  pridelene?: Readonly<Record<string, PridelenaUloha>>
  verziaProjekcie?: number
  /** Verzia Loro (kódovaný VersionVector), o ktorej viem, že je na serveri. */
  odoslane?: Uint8Array
  /** Obsah fotky už raz odchádzal. Potvrdenie sa mohlo stratiť, preto `odoslane` samo nedokazuje, že ju server nemá. */
  vyslane?: true
  /** Má zmeny, ktoré na serveri nie sú. */
  spinavy: boolean
  nahrobok?: StavNahrobku
  /** Treba porovnať `hlavicka.zmazane` s posledným náhrobkom a prípadne poslať druh 3 alebo 4. */
  overNahrobok?: boolean
  /** V rade som videl jeho vyprázdnené obálky. */
  vyprazdnene?: boolean
  /** Obsah je natrvalo zmazaný; ostáva len tento riadok, aby sa dokument neobnovil z oneskorenej obálky. */
  zmazaneTrvalo?: boolean
  /**
   * Miestny kôš: dokument natrvalo zmazali inde, kým toto zariadenie nebolo pripojené, a v ňom je stále živý.
   * Od tohto času (hodiny zariadenia) je v koši; ďalšie zariadenia o tom nevedia.
   */
  vKosiOd?: number
  /**
   * Hodiny tohto zariadenia, keď v obsahu prvý raz videlo zmazanie s časom `zmazane`. Obnovením zanikne a každé
   * ďalšie zmazanie ho začne znova.
   */
  videneZmazanie?: { readonly zmazane: number; readonly od: number }
  /** Nezrovnalosť tohto dokumentu už človek videl; druhý raz sa nehlási. */
  ohlasene?: boolean
  /** Okamžité zmazanie, ktoré server ešte nepotvrdil (0001 §10). */
  hned_caka?: boolean
}

export interface RiadokSnimky {
  readonly priestor: IdHex
  readonly dok: IdHex
  readonly data: Uint8Array
}

export interface RiadokZmeny {
  /** Prideľuje databáza. */
  readonly n?: number
  readonly priestor: IdHex
  readonly dok: IdHex
  readonly data: Uint8Array
}

export type DovodOdlozenia = 'kluc' | 'verzia' | 'pisanie' | 'zavislost' | 'poskodena'

export interface RiadokOdlozeny {
  readonly priestor: IdHex
  readonly okruh: 0 | 1
  readonly por: number
  dovod: DovodOdlozenia
  /** Celá obálka tak, ako prišla. */
  readonly obalka: Uint8Array
  /** Ak sa dala prečítať hlavička. */
  readonly dok?: IdHex
}

export interface StavOkruhuMiestny {
  kurzor: number
  stopa: string | null
  /**
   * Kde v rade sa začali epochy, ktoré som overene videl, vzostupne. Obálka za poradím `od` nesmie mať
   * nižšiu epochu než `epocha` (0002 §4.3). Pri čítaní radu odznova sa zachováva s `od = 0`.
   */
  epochy: readonly ZaciatokEpochy[]
}

export interface ZaciatokEpochy {
  readonly epocha: number
  readonly od: number
  /** Ktorým kľúčom sa to zistilo. Keď sa kľúč epochy zmení alebo vyhodí, záznam prestáva platiť. */
  readonly znacka: string
}

/** Kvóta zmien priestoru podľa servera, v bajtoch. */
export interface KvotaPriestoru {
  readonly zmeny: number
  readonly zmeny_max: number
}

export interface RiadokPriestoru {
  readonly priestor: IdHex
  readonly druh: 'sukromny' | 'rodina'
  generacia: IdHex | null
  readonly okruhy: Partial<Record<0 | 1, StavOkruhuMiestny>>
  /** Kedy bol rad naposledy overene celý prečítaný (hodiny zariadenia). */
  docitaneK?: number
  /** Overený výrok o zmazaní priestoru; synchronizácia je natrvalo zastavená. */
  zmazany?: number
  /** Súkromný priestor prešiel na ochranu 2 (0026); nikdy sa nevracia. Pri rodine to hovorí reťaz. */
  ochrana?: 2
  /** Koľko miesta má priestor na serveri a koľko je z neho obsadené; aj bez signálu treba vedieť, či sa fotka zmestí. */
  kvota?: KvotaPriestoru
}

export interface RiadokClenstva {
  readonly priestor: IdHex
  readonly n: number
  readonly zaznam: Uint8Array
  /** Kedy sa záznam dostal do tohto zariadenia (len na zobrazenie). */
  readonly prijate: number
}

export interface RiadokPrilohy {
  readonly id: string
  readonly priestor: IdHex
  dok: IdHex
  readonly mime: string
  /** Zašifrovaný originál (nonce | šifrotext) presne tak, ako sa raz pošle na server. */
  readonly obsah: Uint8Array
  readonly nahlad: Uint8Array
  readonly nahladMime: string
}

interface TypyObchodov {
  dokumenty: RiadokDokumentu
  snimky: RiadokSnimky
  zmeny: RiadokZmeny
  odlozene: RiadokOdlozeny
  priestory: RiadokPriestoru
  clenstvo: RiadokClenstva
  prilohy: RiadokPrilohy
  miestne: unknown
  kluce: unknown
}

const KODY_ULOZISKA: Readonly<Record<string, 'plne' | 'ulozisko_odpojene'>> = {
  QuotaExceededError: 'plne', UnknownError: 'ulozisko_odpojene', InvalidStateError: 'ulozisko_odpojene',
}

/** Prevedie chybu IndexedDB na chybu jadra; plné a odpojené úložisko majú vlastný kód. */
export function chybaUloziska(e: unknown): Chyba {
  if (e instanceof Chyba) return e
  const meno = (e as { name?: unknown } | null)?.name
  return new Chyba(KODY_ULOZISKA[String(meno)] ?? 'ine', `úložisko: ${String(meno ?? e)}`, { cause: e })
}

const slub = <T>(r: IDBRequest<T>): Promise<T> =>
  new Promise((s, z) => {
    r.onsuccess = () => s(r.result)
    r.onerror = () => z(r.error)
  })

/** Jedna transakcia. Vnútri sa smie čakať len na jej vlastné požiadavky, inak ju prehliadač ukončí. */
export class Transakcia {
  constructor(private readonly t: IDBTransaction) {}

  #o(o: Obchod): IDBObjectStore {
    return this.t.objectStore(o)
  }
  daj<O extends Obchod>(o: O, kluc: IDBValidKey): Promise<TypyObchodov[O] | undefined> {
    return slub(this.#o(o).get(kluc) as IDBRequest<TypyObchodov[O] | undefined>)
  }
  vsetky<O extends Obchod>(o: O, rozsah?: IDBKeyRange): Promise<TypyObchodov[O][]> {
    return slub(this.#o(o).getAll(rozsah) as IDBRequest<TypyObchodov[O][]>)
  }
  kluce(o: Obchod, rozsah?: IDBKeyRange): Promise<IDBValidKey[]> {
    return slub(this.#o(o).getAllKeys(rozsah))
  }
  zmenyDokumentu(priestor: IdHex, dok: IdHex): Promise<Required<RiadokZmeny>[]> {
    return slub(this.#o('zmeny').index('dokument').getAll([priestor, dok]) as IDBRequest<Required<RiadokZmeny>[]>)
  }
  odlozeneDokumentu(priestor: IdHex, dok: IdHex): Promise<RiadokOdlozeny[]> {
    return slub(this.#o('odlozene').index('dokument').getAll([priestor, dok]) as IDBRequest<RiadokOdlozeny[]>)
  }
  prilohyDokumentu(priestor: IdHex, dok: IdHex): Promise<RiadokPrilohy[]> {
    return slub(this.#o('prilohy').index('dokument').getAll([priestor, dok]) as IDBRequest<RiadokPrilohy[]>)
  }
  /** Uloží hodnotu; pri `miestne` a `kluce` treba `kluc`. */
  uloz<O extends Obchod>(o: O, hodnota: TypyObchodov[O], kluc?: IDBValidKey): void {
    this.#o(o).put(hodnota, kluc)
  }
  /** Pripojí riadok zmeny; poradové číslo pridelí databáza a dostane ho `n`. */
  pridajZmenu(r: RiadokZmeny, n?: (n: number) => void): void {
    const p = this.#o('zmeny').add(r)
    if (n !== undefined) p.onsuccess = () => n(p.result as number)
  }
  zmaz(o: Obchod, kluc: IDBValidKey | IDBKeyRange): void {
    this.#o(o).delete(kluc)
  }
  vyprazdni(o: Obchod): void {
    this.#o(o).clear()
  }
  /** Zmaže všetok miestny obsah dokumentu okrem jeho riadku v `dokumenty`. */
  async zmazObsah(priestor: IdHex, dok: IdHex): Promise<void> {
    this.zmaz('snimky', [priestor, dok])
    this.zmaz('miestne', klucTextu(priestor, dok))
    const mazanie = async (o: 'zmeny' | 'odlozene' | 'prilohy'): Promise<void> => {
      for (const k of await slub(this.#o(o).index('dokument').getAllKeys([priestor, dok]))) this.zmaz(o, k)
    }
    await Promise.all([mazanie('zmeny'), mazanie('odlozene'), mazanie('prilohy')])
  }
}

export class Databaza {
  readonly #db: IDBDatabase
  #zatvorena = false
  #vymazana = false
  readonly #aktivne = new Set<IDBTransaction>()

  private constructor(db: IDBDatabase) {
    this.#db = db
    // Novšia verzia aplikácie v inej záložke chce databázu zmeniť; nebrzdíme ju.
    db.onversionchange = () => this.zatvor()
  }

  /** Otvorí úložisko a prípadne ho posunie na svoju verziu. `kroky` menia len testy. */
  static async otvor(idb: IDBFactory, kroky: readonly KrokSchemy[] = KROKY): Promise<Databaza> {
    let db: IDBDatabase | undefined
    try {
      try {
        db = await otvorDatabazu(idb, kroky)
      } catch (e) {
        if ((e as { name?: unknown } | null)?.name !== 'VersionError') throw e
        // Úložisko už používala novšia verzia aplikácie a človek alebo vlastník sa vrátil na túto. Nová
        // verzia smie len pridávať, preto sa dá otvoriť tak, ako je; pridané obchody a polia ostanú.
        db = await otvorDatabazu(idb)
      }
      const d = new Databaza(db)
      const min = OBCHODY.every((o) => db!.objectStoreNames.contains(o)) ? await d.citaj(['miestne'], (t) => t.daj('miestne', CITATEL_MIN)) : Infinity
      if (typeof min === 'number' && min > kroky.length) throw new Chyba('novsie_ulozisko', 'úložisko vie čítať až novšia verzia aplikácie')
      return d
    } catch (e) {
      db?.close()
      throw chybaUloziska(e)
    }
  }

  get zatvorena(): boolean {
    return this.#zatvorena
  }

  /**
   * Zápis. Splní sa až po trvalom uložení celej transakcie; pri akejkoľvek chybe sa neuloží nič.
   * `durability: strict` = prehliadač potvrdí zápis až po uložení na disk.
   */
  async zapis<T>(obchody: readonly Obchod[], f: (t: Transakcia) => T | Promise<T>): Promise<T> {
    if (this.#zatvorena || this.#vymazana) throw new Chyba('zrusene', 'úložisko je zatvorené')
    let t: IDBTransaction
    try {
      t = this.#db.transaction([...obchody], 'readwrite', { durability: 'strict' })
    } catch (e) {
      throw chybaUloziska(e)
    }
    this.#aktivne.add(t)
    const koniec = new Promise<void>((s, z) => {
      t.oncomplete = () => {
        this.#aktivne.delete(t)
        s()
      }
      t.onabort = () => {
        this.#aktivne.delete(t)
        z(t.error ?? new Error('transakcia zrušená'))
      }
    })
    koniec.catch(() => {})
    let vysledok: T
    try {
      vysledok = await f(new Transakcia(t))
    } catch (e) {
      try {
        t.abort()
      } catch {
        // už bola zrušená (napr. plné úložisko)
      }
      throw chybaUloziska(t.error ?? e)
    }
    try {
      await koniec
    } catch (e) {
      throw chybaUloziska(e)
    }
    return vysledok
  }

  async citaj<T>(obchody: readonly Obchod[], f: (t: Transakcia) => Promise<T>): Promise<T> {
    if (this.#zatvorena) throw new Chyba('zrusene', 'úložisko je zatvorené')
    try {
      return await f(new Transakcia(this.#db.transaction([...obchody], 'readonly')))
    } catch (e) {
      throw chybaUloziska(e)
    }
  }

  /**
   * Zmaže všetko, čo aplikácia v zariadení má. Len po overenom dôkaze alebo na pokyn používateľa. Zápis, ktorý by
   * začal až potom (napr. príprava hľadania), sa odmietne: vrátil by do zariadenia zmazané texty.
   */
  async zmazVsetko(): Promise<void> {
    // Aj obchody, ktoré pridala novšia verzia: „zmazať všetko“ nesmie nechať nič.
    const vsetky = [...this.#db.objectStoreNames] as Obchod[]
    const mazanie = this.zapis(vsetky, async (t) => {
      const min = await t.daj('miestne', CITATEL_MIN)
      for (const o of vsetky) t.vyprazdni(o)
      if (min !== undefined) t.uloz('miestne', min, CITATEL_MIN)
    })
    this.#vymazana = true
    try {
      await mazanie
    } catch (e) {
      this.#vymazana = false
      throw e
    }
  }

  zatvor(): void {
    this.#zatvorena = true
    this.#db.close()
  }

  /** Len testy: pád aplikácie. Nedokončené transakcie sa stratia tak, ako by sa stratili naozaj. */
  prerus(): void {
    this.#zatvorena = true
    for (const t of this.#aktivne) {
      try {
        t.abort()
      } catch {
        // práve sa dokončila
      }
    }
    this.#db.close()
  }
}

/** Bez `kroky` otvorí databázu v tej verzii, v akej je. */
function otvorDatabazu(idb: IDBFactory, kroky?: readonly KrokSchemy[]): Promise<IDBDatabase> {
  return new Promise((s, z) => {
    const r = kroky === undefined ? idb.open(MENO_DATABAZY) : idb.open(MENO_DATABAZY, kroky.length)
    let vzdane = false
    r.onupgradeneeded = ({ oldVersion }) => {
      // Medzitým zmazaná databáza by tu vznikla prázdna a bez obchodov; to sa nesmie stať.
      if (kroky === undefined) return void r.transaction!.abort()
      for (const krok of kroky.slice(oldVersion)) krok(r.result, r.transaction!)
    }
    r.onsuccess = () => {
      if (vzdane) return void r.result.close()
      s(r.result)
    }
    r.onerror = () => z(r.error)
    r.onblocked = () => {
      vzdane = true
      z(new Error('databázu drží staršia verzia aplikácie'))
    }
  })
}

/** Prvá verzia. Po vydaní sa nemení. */
function vytvorObchody(db: IDBDatabase): void {
  db.createObjectStore('dokumenty', { keyPath: ['priestor', 'dok'] })
  db.createObjectStore('snimky', { keyPath: ['priestor', 'dok'] })
  db.createObjectStore('zmeny', { keyPath: 'n', autoIncrement: true }).createIndex('dokument', ['priestor', 'dok'])
  db.createObjectStore('odlozene', { keyPath: ['priestor', 'okruh', 'por'] }).createIndex('dokument', ['priestor', 'dok'])
  db.createObjectStore('priestory', { keyPath: 'priestor' })
  db.createObjectStore('clenstvo', { keyPath: ['priestor', 'n'] })
  db.createObjectStore('prilohy', { keyPath: 'id' }).createIndex('dokument', ['priestor', 'dok'])
  db.createObjectStore('miestne')
  db.createObjectStore('kluce')
}
