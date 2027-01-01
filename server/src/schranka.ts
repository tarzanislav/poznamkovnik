// SPDX-License-Identifier: AGPL-3.0-only
//
// Jedna trieda, štyri druhy objektov podľa mena (docs/nemenne-hodnoty.md):
//   <32 hex>     párovacia schránka (0003 §5.2)
//   z:<32 hex>   záchranná záloha (0003 §6)
//   brana        počítadlá a stropy celej služby (0002 §9)
//   odkazy       odkazy autorovi a jeho odpovede (0005, odkazy.ts)
import { DurableObject } from 'cloudflare:workers'
import {
  type Bajty, CASY, dekodujPrepisZachrany, type DruhPriestoruNaSieti, type IdHex, LIMITY, LIMITY_ODKAZOV, naHex, type OdkazNaSieti, PING, PONG,
  type PoziadavkaAutora, PREDPONA_ZACHRANY, rovnakeBajty, SCHRANKA_RAMEC, SCHRANKA_ZATVORENIE, spoj, type StavOdpovede, textNaBajty, textZachranaPrepis, vstupOdtlackuIdentity,
  ZATVORENIE,
} from '@poznamkovnik/protokol'
import { denUtc, najblizsiaPolnoc, teraz } from './hodiny'
import { UlozisteOdkazov, type VysledokOdkazov } from './odkazy'
import { overPodpis, overPodpis2, sha256 } from './overenie'
import { nastavenie, objektBrana, type Prostredie } from './prostredie'

/** Príloha spojenia párovacej schránky. */
interface Strana {
  readonly vznik: number
  /** Už boli dve; ďalšia sa nepripojí, ani keď niektorá odišla. */
  readonly obaja: boolean
}

export type OdpovedBrany = { readonly ok: true } | { readonly ok: false; readonly kod: 'plny' } | { readonly ok: false; readonly kod: 'pomalsie'; readonly skus_po: number }
export interface StavRozpoctov {
  /** Koľko riadkov smie tento priestor dnes zapísať a prečítať podľa toho, koľko z rozpočtu ostalo; 0 = už nič. */
  readonly zapis: number
  readonly citanie: number
  /** Polnoc UTC, do ktorej to platí. */
  readonly do: number
}
/** Stropy priestoru platia bez zmeny. */
export const BEZ_OBMEDZENIA = Number.MAX_SAFE_INTEGER
export type OdpovedZalohy = 'hotovo' | 'nespravne' | 'bez_prava' | 'stare' | 'plny' | 'pomalsie'

/**
 * Čím viac z denného rozpočtu celej služby je preč, tým menej dostane jeden priestor: [od akej časti, najviac riadkov].
 * Kto píše veľa, zastaví sa skôr než ten, kto píše málo, takže rozpočet neminie zopár účtov všetkým.
 */
type Kroky = readonly (readonly [cast: number, najviac: number])[]
const KROKY: Readonly<Record<'riadky' | 'citanie', { readonly vsetky: Kroky; readonly cerstve: Kroky }>> = {
  riadky: { vsetky: [[0.75, 500], [0.5, 1_500]], cerstve: [[0.5, 300]] },
  citanie: { vsetky: [[0.75, 50_000], [0.5, 150_000]], cerstve: [[0.5, 10_000]] },
}
/**
 * Čerstvé priestory spolu smú minúť len túto časť rozpočtu. Založiť ich môže ktokoľvek koľko chce, preto zvyšok
 * patrí tým, ktoré už chvíľu existujú.
 */
const PODIEL_CERSTVYCH = 0.25
/**
 * Do stropu účtov sa ráta priestor, z ktorého sa za posledných 90 dní písalo; čerstvo založený len dnes a
 * zajtra. Prázdne ani opustené priestory tak nikomu miesto natrvalo nezaberú. Nič sa pritom nemaže.
 */
const ZIVY_DNI = 90
const NOVY_DNI = 2
/** Ako často sa pri živom priestore obnoví deň; častejší zápis by míňal riadky. */
const OBNOV_PO_DNOCH = 30
const ZALOHY_ADRESA_MAX = 20

export class Schranka extends DurableObject<Prostredie> {
  constructor(ctx: DurableObjectState, env: Prostredie) {
    super(ctx, env)
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair(PING, PONG))
  }

  // ───────────── Párovacia schránka ─────────────
  // Nič nezapisuje do úložiska: stav drží príloha spojení, takže párovanie nestojí denné riadky
  // a po odchode oboch strán po ňom nič neostane.

  override fetch(): Response {
    const [klient, server] = Object.values(new WebSocketPair()) as [WebSocket, WebSocket]
    const strany = this.strany()
    const prva = strany[0]
    // Prvú stranu tu nezatvárame: spojenie, ktoré ešte nič neposlalo, sa (aspoň v miestnom workerd) z obsluhy
    // iného spojenia zavrie až oveľa neskôr. Zavrie sa pri svojej správe a platnosť stráži aj sama (0003 §5.2).
    if (prva && this.vyprsala(prva[1])) return odmietni(klient, server, SCHRANKA_ZATVORENIE.vyprsala)
    if (strany.length >= 2 || prva?.[1].obaja) return odmietni(klient, server, SCHRANKA_ZATVORENIE.obsadena)

    this.ctx.acceptWebSocket(server)
    const strana: Strana = { vznik: prva ? prva[1].vznik : teraz(), obaja: prva !== undefined }
    server.serializeAttachment(strana)
    if (prva) {
      prva[0].serializeAttachment(strana)
      prva[0].send(SCHRANKA_RAMEC.pripojena)
      server.send(SCHRANKA_RAMEC.pripojena)
    }
    return new Response(null, { status: 101, webSocket: klient })
  }

  override webSocketMessage(ws: WebSocket, data: string | ArrayBuffer): void {
    const strana = ws.deserializeAttachment() as Strana | null
    if (!strana) return
    if (this.vyprsala(strana)) {
      for (const [s] of this.strany()) this.zavri(s, SCHRANKA_ZATVORENIE.vyprsala)
      return
    }
    const druha = this.strany().find(([s]) => s !== ws)?.[0]
    if (typeof data === 'string' || data.byteLength > LIMITY.spravaSchranky || !druha) {
      this.zavri(ws, SCHRANKA_ZATVORENIE.nespravne)
      this.oznamOdchod(ws)
      return
    }
    druha.send(data)
  }

  override webSocketClose(ws: WebSocket): void {
    this.oznamOdchod(ws)
    ws.close(ZATVORENIE.odchod)
  }
  override webSocketError(ws: WebSocket): void {
    this.oznamOdchod(ws)
  }

  private oznamOdchod(ws: WebSocket): void {
    ws.serializeAttachment(null)
    for (const [s] of this.strany()) if (s !== ws) s.send(SCHRANKA_RAMEC.odisla)
  }
  private zavri(ws: WebSocket, kod: number): void {
    ws.serializeAttachment(null)
    ws.close(kod)
  }
  private vyprsala(s: Strana): boolean {
    return teraz() >= s.vznik + CASY.schranka
  }
  private strany(): [WebSocket, Strana][] {
    return this.ctx.getWebSockets().flatMap((ws) => {
      const s = ws.deserializeAttachment() as Strana | null
      return s && ws.readyState === WebSocket.OPEN ? [[ws, s] as [WebSocket, Strana]] : []
    })
  }

  // ───────────── Záchranná záloha ─────────────

  citajZalohu(): Bajty | 'chyba' | 'zrusena' {
    const r = this.riadokZalohy()
    if (!r) return 'chyba'
    return r.data.byteLength > 0 ? new Uint8Array(r.data) : 'zrusena'
  }

  /** Prvý zápis zaregistruje identitu; každý ďalší musí podpísať tá istá a musí byť novší. */
  async zapisZalohu(telo: Uint8Array, adresa: string): Promise<OdpovedZalohy> {
    const meno = this.ctx.id.name ?? ''
    if (!meno.startsWith(PREDPONA_ZACHRANY)) return 'nespravne'
    const p = dekodujPrepisZachrany(telo)
    if (p.cas > teraz() + 24 * 3_600_000) return 'nespravne'
    const { identitaPq: pq } = p
    const text = textZachranaPrepis(meno.slice(PREDPONA_ZACHRANY.length), await sha256(p.zaloha), p.cas, pq ? 2 : 1)
    if (!(await (pq ? overPodpis2({ krivka: p.identitaPk, pq }, text, p.podpis) : overPodpis(p.identitaPk, text, p.podpis)))) return 'bez_prava'
    // Pri ochrane 2 sa pamätá odtlačok celej identity a pred ním značka; dĺžka ho odlíši od samotného kľúča.
    const identita = pq ? spoj(Uint8Array.of(2), await sha256(vstupOdtlackuIdentity({ krivka: p.identitaPk, pq }))) : p.identitaPk
    if (!this.riadokZalohy()) {
      if (p.zaloha.length === 0) return 'hotovo'
      const smie = await objektBrana(this.env).novaZaloha(adresa)
      if (!smie.ok) return smie.kod
    }
    // Medzi týmto čítaním a zápisom už nie je žiadne čakanie.
    const r = this.riadokZalohy()
    // Ten istý účet smie zálohu raz prepísať z ochrany 1 na 2; naspäť už nie.
    if (r && ![identita, p.identitaPk].some((x) => rovnakeBajty(new Uint8Array(r.identita), x))) return 'bez_prava'
    if (r && p.cas <= r.cas) return 'stare'
    this.ctx.storage.sql.exec(
      'CREATE TABLE IF NOT EXISTS zaloha(id INTEGER PRIMARY KEY, identita BLOB NOT NULL, cas INTEGER NOT NULL, data BLOB NOT NULL)',
    )
    this.ctx.storage.sql.exec('INSERT OR REPLACE INTO zaloha(id, identita, cas, data) VALUES(1, ?, ?, ?)', identita, p.cas, p.zaloha)
    return 'hotovo'
  }

  private riadokZalohy(): { identita: ArrayBuffer; cas: number; data: ArrayBuffer } | undefined {
    if (!this.jeTabulka('zaloha')) return undefined
    return this.ctx.storage.sql
      .exec<{ identita: ArrayBuffer; cas: number; data: ArrayBuffer }>('SELECT identita, cas, data FROM zaloha WHERE id = 1')
      .toArray()[0]
  }

  // ───────────── Odkazy autorovi (objekt `odkazy`) ─────────────

  private odkazy: UlozisteOdkazov | undefined
  private ulozisteOdkazov(): UlozisteOdkazov {
    return (this.odkazy ??= new UlozisteOdkazov(this.ctx.storage))
  }
  prijmiOdkaz(o: OdkazNaSieti, adresa: string): Promise<VysledokOdkazov> {
    this.tabulkyBrany()
    return this.ulozisteOdkazov().prijmi(o, async () => (await this.zAdresy(`o|${adresa}`, LIMITY_ODKAZOV.zAdresy)).ok)
  }
  odpovedeOdkazov(ids: readonly IdHex[]): StavOdpovede[] {
    return this.ulozisteOdkazov().odpovede(ids)
  }
  prevzateOdpovede(ids: readonly IdHex[]): void {
    this.ulozisteOdkazov().prevzate(ids)
  }
  vyzvaAutora(): Bajty {
    return this.ulozisteOdkazov().vyzva()
  }
  poziadavkaAutora(nonce: Bajty, p: PoziadavkaAutora): Promise<VysledokOdkazov> {
    return this.ulozisteOdkazov().poziadavka(nonce, p)
  }
  /** Budík si nastavuje len objekt `odkazy`. */
  override alarm(): Promise<void> {
    return this.ulozisteOdkazov().budik()
  }

  // ───────────── Brána: počítadlá celej služby ─────────────

  /** Založenie priestoru: strop účtov, celkový objem a počet z jednej adresy za deň. */
  async novyPriestor(priestor: IdHex, druh: DruhPriestoruNaSieti, adresa: string): Promise<OdpovedBrany> {
    this.tabulkyBrany()
    const plno = this.zivych(druh) >= nastavenie(this.env.UCTY_MAX, 300) || this.pocitadlo('velkost_mb') >= nastavenie(this.env.VELKOST_MAX_MB, 4_500)
    if (plno) return { ok: false, kod: 'plny' }
    const smie = await this.zAdresy(`p|${adresa}`, nastavenie(this.env.PRIESTORY_ADRESA_MAX, 5))
    if (!smie.ok) return smie
    this.zapisPriestor(priestor, druh, 0)
    return { ok: true }
  }

  /**
   * Počet živých priestorov. Celá tabuľka sa prejde raz za deň: vtedy vypadnú tie, ktorým lehota uplynula, a opraví
   * sa prípadná odchýlka. Počas dňa ho každá zmena len posunie, aj po uspaní objektu.
   */
  private zivych(druh: DruhPriestoruNaSieti): number {
    const den = denUtc(teraz())
    const znamy = this.riadok(`zivi_${druh}`)
    if (znamy?.den === den) return znamy.hodnota
    const { sql } = this.ctx.storage
    sql.exec('DELETE FROM priestory WHERE pisalo = 0 AND den <= ?', den - NOVY_DNI)
    const pocty = new Map(
      sql.exec<{ druh: string; pocet: number }>('SELECT druh, count(*) AS pocet FROM priestory WHERE pisalo = 0 OR den > ? GROUP BY druh', den - ZIVY_DNI)
        .toArray().map((r) => [r.druh, r.pocet]),
    )
    for (const d of ['sukromny', 'rodina'] as const) this.uloz(`zivi_${d}`, den, pocty.get(d) ?? 0)
    return pocty.get(druh) ?? 0
  }
  private posunZivych(druh: string, o: number): void {
    const den = denUtc(teraz())
    const znamy = this.riadok(`zivi_${druh}`)
    // Počet zo včera sa pred použitím aj tak zistí odznova.
    if (znamy?.den === den) this.uloz(`zivi_${druh}`, den, Math.max(0, znamy.hodnota + o))
  }

  private priestorBrany(id: IdHex): { druh: string; den: number; pisalo: number; zivy: boolean } | undefined {
    const r = this.ctx.storage.sql.exec<{ druh: string; den: number; pisalo: number }>('SELECT druh, den, pisalo FROM priestory WHERE id = ?', id).toArray()[0]
    return r && { ...r, zivy: r.den > denUtc(teraz()) - (r.pisalo ? ZIVY_DNI : NOVY_DNI) }
  }
  /** Založenie znova po strate servera nesmie z priestoru, z ktorého sa píše, urobiť nový. */
  private zapisPriestor(id: IdHex, druh: DruhPriestoruNaSieti, pisalo: 0 | 1, bol = this.priestorBrany(id)): void {
    this.ctx.storage.sql.exec('INSERT OR REPLACE INTO priestory(id, druh, den, pisalo) VALUES(?, ?, ?, ?)', id, druh, denUtc(teraz()), Math.max(pisalo, bol?.pisalo ?? 0))
    if (bol?.zivy && bol.druh === druh) return
    if (bol?.zivy) this.posunZivych(bol.druh, -1)
    this.posunZivych(druh, 1)
  }

  async novaZaloha(adresa: string): Promise<OdpovedBrany> {
    this.tabulkyBrany()
    return this.zAdresy(`z|${adresa}`, ZALOHY_ADRESA_MAX)
  }

  zmazanyPriestor(priestor: IdHex, velkostMb: number): void {
    this.tabulkyBrany()
    const bol = this.priestorBrany(priestor)
    this.ctx.storage.sql.exec('DELETE FROM priestory WHERE id = ?', priestor)
    if (bol?.zivy) this.posunZivych(bol.druh, -1)
    if (velkostMb !== 0) this.zvys('velkost_mb', -velkostMb)
  }

  zmenaVelkosti(oMb: number): void {
    this.tabulkyBrany()
    this.zvys('velkost_mb', oMb)
  }

  /**
   * Denné rozpočty zapísaných a prečítaných riadkov (0002 §9). Jedno hlásenie stojí jeden riadok na každý
   * nenulový počet, pri čerstvom priestore dva, a raz za mesiac o jeden viac.
   */
  pripocitaj(priestor: IdHex, druh: DruhPriestoruNaSieti, riadkov: number, citani: number, cerstvy: boolean): StavRozpoctov {
    this.tabulkyBrany()
    const cas = teraz()
    const den = denUtc(cas)
    // Priestor, z ktorého sa len číta, sa za živý neráta.
    if (riadkov > 0) {
      const bol = this.priestorBrany(priestor)
      if (!bol?.pisalo || bol.den <= den - OBNOV_PO_DNOCH) this.zapisPriestor(priestor, druh, 1, bol)
    }
    const pripis = (k: string, o: number): number => {
      const r = this.riadok(k)
      const sucet = (r?.den === den ? r.hodnota : 0) + o
      if (o > 0) this.uloz(k, den, sucet)
      return sucet
    }
    // Aj toto hlásenie sú zapísané riadky.
    const spolu = riadkov + ((riadkov > 0 ? 1 : 0) + (citani > 0 ? 1 : 0)) * (cerstvy ? 2 : 1)
    const strop = (co: 'riadky' | 'citanie', o: number, rozpocet: number): number => {
      const spolocny = najviac(pripis(co, o), rozpocet, KROKY[co].vsetky)
      return cerstvy ? Math.min(spolocny, najviac(pripis(`${co}_cerstve`, o), rozpocet * PODIEL_CERSTVYCH, KROKY[co].cerstve)) : spolocny
    }
    return {
      zapis: strop('riadky', spolu, nastavenie(this.env.RIADKY_MAX, 80_000)),
      citanie: strop('citanie', citani, nastavenie(this.env.CITANIE_MAX, 4_000_000)),
      do: najblizsiaPolnoc(cas),
    }
  }

  /**
   * Počet z jednej adresy za deň. Adresa sa neukladá: v tabuľke je len jej odtlačok s náhodnou soľou,
   * ktorá sa každý deň zmení a stará sa zmaže, takže sa adresa spätne nedá zistiť.
   */
  private async zAdresy(co: string, najviac: number): Promise<OdpovedBrany> {
    const cas = teraz()
    const den = denUtc(cas)
    const stara = this.ctx.storage.sql.exec<{ den: number; sol: string }>('SELECT den, sol FROM sol').toArray()[0]
    let sol = stara?.sol
    if (!sol || stara?.den !== den) {
      sol = naHex(crypto.getRandomValues(new Uint8Array(16)))
      this.ctx.storage.sql.exec('DELETE FROM adresy')
      this.ctx.storage.sql.exec('INSERT OR REPLACE INTO sol(id, den, sol) VALUES(1, ?, ?)', den, sol)
    }
    const odtlacok = (await sha256(textNaBajty(`${sol}|${co}`))).slice(0, 16)
    const pocet = this.ctx.storage.sql.exec<{ pocet: number }>('SELECT pocet FROM adresy WHERE odtlacok = ?', odtlacok).toArray()[0]?.pocet ?? 0
    if (pocet >= najviac) return { ok: false, kod: 'pomalsie', skus_po: najblizsiaPolnoc(cas) }
    this.ctx.storage.sql.exec('INSERT OR REPLACE INTO adresy(odtlacok, pocet) VALUES(?, ?)', odtlacok, pocet + 1)
    return { ok: true }
  }

  private tabulkyBrany(): void {
    if (this.jeTabulka('pocitadla')) return
    const sql = this.ctx.storage.sql
    sql.exec('CREATE TABLE pocitadla(k TEXT PRIMARY KEY, den INTEGER NOT NULL, hodnota INTEGER NOT NULL) WITHOUT ROWID')
    sql.exec('CREATE TABLE adresy(odtlacok BLOB PRIMARY KEY, pocet INTEGER NOT NULL) WITHOUT ROWID')
    sql.exec('CREATE TABLE sol(id INTEGER PRIMARY KEY, den INTEGER NOT NULL, sol TEXT NOT NULL)')
    // `den`: kedy sa priestor naposledy ohlásil; `pisalo`: či sa doň už niečo zapísalo.
    sql.exec('CREATE TABLE priestory(id TEXT PRIMARY KEY, druh TEXT NOT NULL, den INTEGER NOT NULL, pisalo INTEGER NOT NULL) WITHOUT ROWID')
  }
  private riadok(k: string): { den: number; hodnota: number } | undefined {
    return this.ctx.storage.sql.exec<{ den: number; hodnota: number }>('SELECT den, hodnota FROM pocitadla WHERE k = ?', k).toArray()[0]
  }
  private pocitadlo(k: string): number {
    return this.riadok(k)?.hodnota ?? 0
  }
  private uloz(k: string, den: number, hodnota: number): void {
    this.ctx.storage.sql.exec('INSERT OR REPLACE INTO pocitadla(k, den, hodnota) VALUES(?, ?, ?)', k, den, hodnota)
  }
  private zvys(k: string, o: number): void {
    this.uloz(k, 0, Math.max(0, this.pocitadlo(k) + o))
  }

  private tabulky = new Set<string>()
  private jeTabulka(meno: string): boolean {
    if (this.tabulky.has(meno)) return true
    const je = this.ctx.storage.sql.exec("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?", meno).toArray().length > 0
    if (je) this.tabulky.add(meno)
    return je
  }
}

/** Koľko smie mať jeden priestor za dnešok, keď je z rozpočtu `minute`. */
const najviac = (minute: number, rozpocet: number, kroky: Kroky): number =>
  minute >= rozpocet ? 0 : (kroky.find(([cast]) => minute >= cast * rozpocet)?.[1] ?? BEZ_OBMEDZENIA)

/** Spojenie prijme len preto, aby prehliadač dostal dôvod; stav HTTP by nevidel. */
function odmietni(klient: WebSocket, server: WebSocket, kod: number): Response {
  server.accept()
  server.close(kod)
  return new Response(null, { status: 101, webSocket: klient })
}
