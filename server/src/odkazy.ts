// SPDX-License-Identifier: AGPL-3.0-only
//
// Odkazy autorovi (0005): prijatie, vyzdvihnutie odpovede a požiadavky autora. Obsah server nepozná.
// Majú vlastný objekt `odkazy` (trieda `Schranka`), aby ich zahltenie nezdržalo bránu, ktorú
// potrebuje synchronizácia. Nič sa nezaznamenáva.
import {
  type Bajty, ChybaProtokolu, DEN, dekodujOdkaz, dekodujPoziadavku, dekodujTajomstva, DLZKA_NONCE_VYZVY, type IdHex, kodujOdpovede,
  kodujVyber, LIMITY_ODKAZOV, NAJVACSI_ODKAZ, NAJVACSIA_POZIADAVKA, NAJVIAC_TAJOMSTIEV_BAJTOV, naHex, type OdkazNaSieti, type PoziadavkaAutora,
  type StavOdpovede, type UkonOdkazov, type UlozenyOdkaz, vstupIdOdkazu,
} from '@poznamkovnik/protokol'
import { autor } from './autor'
import { denUtc, najblizsiaPolnoc, teraz } from './hodiny'
import { overPodpis, sha256 } from './overenie'
import { objektOdkazov, type Prostredie } from './prostredie'

/** Prijatý odkaz: riadok odkazu, denné počítadlo, počítadlo adresy a jeho zajtrajšie zmazanie. */
const RIADKOV_NA_ODKAZ = 4

export interface VysledokOdkazov {
  readonly stav: number
  readonly telo?: Bajty
  /** Kedy to má zmysel skúsiť znova. */
  readonly skusPo?: number
}

export const NAJVIAC_BAJTOV: Readonly<Record<UkonOdkazov, number>> = {
  odkaz: NAJVACSI_ODKAZ, odpovede: NAJVIAC_TAJOMSTIEV_BAJTOV, prevzate: NAJVIAC_TAJOMSTIEV_BAJTOV, vyzva: 0, autor: NAJVACSIA_POZIADAVKA,
}

/** Časť Workera: čo sa dá odmietnuť bez objektu, odmietne sa tu. */
export async function vybavOdkazy(env: Prostredie, ukon: UkonOdkazov, telo: Bajty, adresa: string): Promise<VysledokOdkazov> {
  const kluc = autor()
  if (!kluc) return { stav: 404 }
  try {
    switch (ukon) {
      case 'odkaz':
        return await objektOdkazov(env).prijmiOdkaz(dekodujOdkaz(telo), adresa)
      case 'odpovede':
        return { stav: 200, telo: kodujOdpovede(await objektOdkazov(env).odpovedeOdkazov(await idecka(telo))) }
      case 'prevzate':
        await objektOdkazov(env).prevzateOdpovede(await idecka(telo))
        return { stav: 204 }
      case 'vyzva':
        return { stav: 200, telo: await objektOdkazov(env).vyzvaAutora() }
      case 'autor': {
        const { nonce, p, text, podpis } = dekodujPoziadavku(telo)
        if (!(await overPodpis(kluc.podpis, text, podpis))) return { stav: 403 }
        return await objektOdkazov(env).poziadavkaAutora(nonce, p)
      }
    }
  } catch (e) {
    if (e instanceof ChybaProtokolu) return { stav: 400 }
    throw e
  }
}

/** Objekt dostane len Id. Tajomstvo ani v pamäti objektu, ani v úložisku nikdy nie je. */
const idecka = (telo: Bajty): Promise<IdHex[]> =>
  Promise.all(dekodujTajomstva(telo).map(async (t) => naHex((await sha256(vstupIdOdkazu(t))).subarray(0, 16))))

interface Riadok extends Record<string, SqlStorageValue> {
  id: string
  prislo: number
  data: ArrayBuffer
  odpoved: ArrayBuffer | null
  odpovedane: number
}

/** Časť objektu: tabuľka `odkazy` a výzvy autora v pamäti. */
export class UlozisteOdkazov {
  private readonly ulozisko: DurableObjectStorage
  private readonly sql: SqlStorage
  /** Vydané výzvy a čas vydania. Strata pri uspaní objektu nevadí, autor si vypýta novú. */
  private readonly vyzvy = new Map<string, number>()
  private sucet: { pocet: number; bajtov: number } | undefined
  /** Je súčet aj v úložisku? */
  private zapisany = false
  private pripravene = false

  constructor(ulozisko: DurableObjectStorage) {
    this.ulozisko = ulozisko
    this.sql = ulozisko.sql
  }

  /** `smieAdresa` pripočíta odkaz adrese, ak ešte nejaký smie poslať. */
  async prijmi(o: OdkazNaSieti, smieAdresa: () => Promise<boolean>): Promise<VysledokOdkazov> {
    this.tabulka()
    // Ten istý odkaz druhý raz: potvrdenie sa cestou stratilo.
    if (this.je(o.id)) return { stav: 204 }
    const odmietnute = this.prekazka(o)
    if (odmietnute) return odmietnute
    if (!(await smieAdresa())) return { stav: 429, skusPo: najblizsiaPolnoc(teraz()) }
    // Počas čakania mohol prísť iný odkaz; odtiaľto po zápis sa už nečaká.
    if (this.je(o.id)) return { stav: 204 }
    const medzitym = this.prekazka(o)
    if (medzitym) return medzitym
    const cas = teraz()
    this.sql.exec('INSERT INTO odkazy(id, prislo, data, odpovedane, maze) VALUES(?, ?, ?, 0, ?)', o.id, cas, o.zapecatene, cas + LIMITY_ODKAZOV.drzi)
    this.sql.exec("INSERT OR REPLACE INTO pocitadla(k, den, hodnota) VALUES('odkazy', ?, ?)", denUtc(cas), this.dnes() + RIADKOV_NA_ODKAZ)
    this.zabudniSucet()
    await this.nastavBudik()
    return { stav: 204 }
  }

  odpovede(ids: readonly IdHex[]): StavOdpovede[] {
    this.tabulka()
    return ids.map((id) => {
      const r = this.sql.exec<Pick<Riadok, 'odpoved'>>('SELECT odpoved FROM odkazy WHERE id = ?', id).toArray()[0]
      return !r ? 'niet' : r.odpoved ? new Uint8Array(r.odpoved) : 'caka'
    })
  }

  /** Odpoveď sa maže až po potvrdení, že ju zariadenie má uloženú; inak by ju zahodil výpadok pri prenose. */
  prevzate(ids: readonly IdHex[]): void {
    this.tabulka()
    let zmien = 0
    for (const id of ids) {
      zmien += this.sql.exec('DELETE FROM odkazy WHERE id = ? AND odpoved IS NOT NULL AND length(data) = 0', id).rowsWritten
      zmien += this.sql.exec('UPDATE odkazy SET odpoved = NULL WHERE id = ? AND odpoved IS NOT NULL', id).rowsWritten
    }
    // Posielať vymyslené Id smie ktokoľvek; súčet sa preto počíta znova, len keď sa naozaj niečo zmenilo.
    if (zmien > 0) this.zabudniSucet()
  }

  vyzva(): Bajty {
    const cas = teraz()
    for (const [v, vydana] of this.vyzvy) {
      if (this.vyzvy.size < LIMITY_ODKAZOV.vyziev && cas < vydana + LIMITY_ODKAZOV.vyzvaPlati) break
      this.vyzvy.delete(v)
    }
    const nonce = crypto.getRandomValues(new Uint8Array(DLZKA_NONCE_VYZVY))
    this.vyzvy.set(naHex(nonce), cas)
    return nonce
  }

  /** Podpis už overil Worker. Výzva platí raz a krátko, takže zachytená požiadavka druhý raz neprejde. */
  async poziadavka(nonce: Bajty, p: PoziadavkaAutora): Promise<VysledokOdkazov> {
    const vydana = this.vyzvy.get(naHex(nonce))
    this.vyzvy.delete(naHex(nonce))
    if (vydana === undefined || teraz() >= vydana + LIMITY_ODKAZOV.vyzvaPlati) return { stav: 401 }
    this.tabulka()
    if (p.ukon === 'vyber') return { stav: 200, telo: kodujVyber(this.vyber(new Set(p.mam))) }
    this.zabudniSucet()
    if (p.ukon === 'zmaz') {
      for (const id of p.ids) {
        this.sql.exec('DELETE FROM odkazy WHERE id = ? AND odpoved IS NULL', id)
        this.sql.exec("UPDATE odkazy SET data = x'' WHERE id = ? AND length(data) > 0", id)
      }
      return { stav: 204 }
    }
    const r = this.sql.exec<Riadok>('SELECT * FROM odkazy WHERE id = ? AND length(data) > 0', p.id).toArray()[0]
    if (!r) return { stav: 404 }
    // Odpoveď, ktorú si človek už prevzal, sa nedá zmeniť: jeho aplikácia sa už nepýta.
    if (r.odpovedane && !r.odpoved) return { stav: 409 }
    this.sql.exec('UPDATE odkazy SET odpoved = ?, odpovedane = 1, maze = ? WHERE id = ?', p.zapecatene, teraz() + LIMITY_ODKAZOV.drzi, p.id)
    return { stav: 204 }
  }

  /** Zmaže, čomu uplynul čas, a naplánuje sa na najbližší ďalší. */
  async budik(): Promise<void> {
    this.tabulka()
    this.sql.exec('DELETE FROM odkazy WHERE maze <= ?', teraz())
    this.zabudniSucet()
    await this.nastavBudik()
  }

  private vyber(mam: ReadonlySet<IdHex>): UlozenyOdkaz[] {
    let miesto: number = LIMITY_ODKAZOV.davka
    return this.sql.exec<Riadok>('SELECT * FROM odkazy WHERE length(data) > 0').toArray().map((r) => {
      const posli = !mam.has(r.id) && r.data.byteLength <= miesto
      if (posli) miesto -= r.data.byteLength
      return { id: r.id, prislo: r.prislo, odpovedane: r.odpovedane === 1, ...(posli ? { zapecatene: new Uint8Array(r.data) } : {}) }
    })
  }

  private prekazka(o: OdkazNaSieti): VysledokOdkazov | undefined {
    const { pocet, bajtov } = this.ulozene()
    const cas = teraz()
    if (pocet >= LIMITY_ODKAZOV.pocet || bajtov + o.zapecatene.length > LIMITY_ODKAZOV.bajtov) {
      this.zapisSucet()
      return { stav: 507, skusPo: cas + DEN }
    }
    if (this.dnes() + RIADKOV_NA_ODKAZ > LIMITY_ODKAZOV.riadkovZaDen) return { stav: 503, skusPo: najblizsiaPolnoc(cas) }
    return undefined
  }
  private je(id: IdHex): boolean {
    return this.sql.exec('SELECT 1 FROM odkazy WHERE id = ?', id).toArray().length > 0
  }
  /**
   * Súčet sa drží v pamäti a pri plnej schránke aj v úložisku (`den` = počet, `hodnota` = bajty).
   * Inak by jedna požiadavka po každom uspaní objektu prečítala celú tabuľku a minula limit čítania aj synchronizácii.
   */
  private ulozene(): { pocet: number; bajtov: number } {
    if (this.sucet) return this.sucet
    const r = this.sql.exec<{ den: number; hodnota: number }>("SELECT den, hodnota FROM pocitadla WHERE k = 'odkazy_plno'").toArray()[0]
    this.zapisany = r !== undefined
    return (this.sucet = r
      ? { pocet: r.den, bajtov: r.hodnota }
      : this.sql
          .exec<{ pocet: number; bajtov: number }>('SELECT count(*) AS pocet, coalesce(sum(length(data) + coalesce(length(odpoved), 0)), 0) AS bajtov FROM odkazy')
          .one())
  }
  private zapisSucet(): void {
    if (this.zapisany || !this.sucet) return
    this.sql.exec("INSERT OR REPLACE INTO pocitadla(k, den, hodnota) VALUES('odkazy_plno', ?, ?)", this.sucet.pocet, this.sucet.bajtov)
    this.zapisany = true
  }
  private zabudniSucet(): void {
    this.sucet = undefined
    this.sql.exec("DELETE FROM pocitadla WHERE k = 'odkazy_plno'")
    this.zapisany = false
  }
  private dnes(): number {
    const r = this.sql.exec<{ den: number; hodnota: number }>("SELECT den, hodnota FROM pocitadla WHERE k = 'odkazy'").toArray()[0]
    return r?.den === denUtc(teraz()) ? r.hodnota : 0
  }
  /** Nastavený budík je vždy skorší alebo rovnaký, ako treba; prestaviť ho by stálo zapísaný riadok. */
  private async nastavBudik(): Promise<void> {
    if ((await this.ulozisko.getAlarm()) !== null) return
    const { kedy } = this.sql.exec<{ kedy: number | null }>('SELECT min(maze) AS kedy FROM odkazy').one()
    if (kedy !== null) await this.ulozisko.setAlarm(kedy)
  }
  /** `maze`: kedy sa riadok zmaže. Prázdne `data` = autor odkaz vybavil a čaká už len odpoveď. */
  private tabulka(): void {
    if (this.pripravene) return
    this.sql.exec(
      'CREATE TABLE IF NOT EXISTS odkazy(id TEXT PRIMARY KEY, prislo INTEGER NOT NULL, data BLOB NOT NULL, odpoved BLOB, odpovedane INTEGER NOT NULL, maze INTEGER NOT NULL) WITHOUT ROWID',
    )
    this.pripravene = true
  }
}
