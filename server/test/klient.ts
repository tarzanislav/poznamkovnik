// SPDX-License-Identifier: AGPL-3.0-only
//
// Jednoduchý klient pre testy servera. Zámerne nepoužíva jadro: ak by obe strany mali spoločnú
// chybu, tento klient (kľúče cez WebCrypto v Node) ju ukáže.
import { createHash, createPrivateKey, createPublicKey, generateKeyPairSync, type KeyObject, randomBytes, sign } from 'node:crypto'
import {
  type BalikKluca, cestaPriestoru, dekodujSpravuServera, type HlavickaObalky, kodujBalik, kodujBezPodpisu, kodujKartu,
  kodujOsvedcenie, kodujSpravuKlienta, kodujZablokuj, kodujZaznam, kodujZmazPriestor, naHex, NULOVA_HLAVA, pripojPodpis, spoj,
  type SpravaKlienta, type SpravaServera, textAhoj, textBalika, textKarty, textObalky, textOsvedcenia, textZablokuj, textZaloz,
  textZaznamu, textZmazPriestor, vstupIdClena, vstupIdSukromneho, vstupIdZariadenia, type ZaznamClenstva, type RolaClena,
  type CisloOkruhu, type Bajty,
} from '@poznamkovnik/protokol'

export const b = (x: Uint8Array): Bajty => new Uint8Array(x)
export const sha = (x: Uint8Array): Bajty => b(createHash('sha256').update(x).digest())
const id16 = (x: Uint8Array): string => naHex(sha(x).subarray(0, 16))
export const nahodneId = (): string => naHex(b(randomBytes(16)))

export class Kluc {
  readonly pk: Bajty
  private readonly tajny: KeyObject
  constructor() {
    const { privateKey } = generateKeyPairSync('ed25519')
    this.tajny = createPrivateKey(privateKey.export({ type: 'pkcs8', format: 'pem' }))
    this.pk = b(createPublicKey(privateKey).export({ type: 'spki', format: 'der' }).subarray(-32))
  }
  podpis(text: Uint8Array): Bajty {
    return b(sign(null, text, this.tajny))
  }
}

export class Ucet {
  readonly identita = new Kluc()
  readonly clen = id16(vstupIdClena(this.identita.pk))
  readonly sukromny = id16(vstupIdSukromneho(this.identita.pk))
  readonly karta: Bajty
  constructor() {
    const karta = { identitaPk: this.identita.pk, ucetKxPk: b(randomBytes(32)), vydana: Date.now() }
    this.karta = kodujKartu(karta, this.identita.podpis(textKarty(karta)))
  }
  zariadenie(): Zariadenie {
    return new Zariadenie(this)
  }
  vyrokZablokuj(zariadenie: string, cas = Date.now()): Bajty {
    const v = { identitaPk: this.identita.pk, zariadenie, cas }
    return kodujZablokuj(v, this.identita.podpis(textZablokuj(v)))
  }
  vyrokZmaz(priestor: string, cas = Date.now()): Bajty {
    const v = { priestor, cas, identitaPk: this.identita.pk }
    return kodujZmazPriestor(v, this.identita.podpis(textZmazPriestor(v)))
  }
  balik(priestor: string, okruh: CisloOkruhu, epocha: number, retaz: readonly Uint8Array[], prijemca: string, zmena: Partial<BalikKluca> = {}): Bajty {
    const balik: BalikKluca = {
      okruh, epocha, n: retaz.length - 1, hlava: sha(retaz.at(-1)!), vznik: retaz.length - 1, odtlacokKluca: sha(randomBytes(32)), prijemca,
      podpisal: this.identita.pk, ...zmena,
    }
    return kodujBalik(balik, this.identita.podpis(textBalika(priestor, balik)), b(randomBytes(120)))
  }
}

export class Zariadenie {
  readonly kluc = new Kluc()
  readonly id = id16(vstupIdZariadenia(this.kluc.pk))
  readonly osvedcenie: Bajty
  readonly ucet: Ucet
  constructor(ucet: Ucet) {
    this.ucet = ucet
    const o = { zarPodpisPk: this.kluc.pk, zarKxPk: b(randomBytes(32)), identitaPk: ucet.identita.pk, platforma: 'web' as const, vydane: Date.now() }
    this.osvedcenie = kodujOsvedcenie(o, ucet.identita.podpis(textOsvedcenia(o)))
  }
  obalka(priestor: string, h: Partial<HlavickaObalky> & { velkost?: number } = {}): Bajty {
    const { velkost = 200, ...zvysok } = h
    const hlavicka: HlavickaObalky = { druh: 1, dok: nahodneId(), okruh: 0, epocha: 0, zariadenie: this.id, hned: false, ...zvysok }
    const bez = kodujBezPodpisu(hlavicka, randomBytes(24), velkost > 100_000 ? new Uint8Array(velkost) : randomBytes(velkost))
    return pripojPodpis(bez, this.kluc.podpis(textObalky(priestor, bez)))
  }
}

export class Rodina {
  readonly id = nahodneId()
  readonly retaz: Bajty[] = []
  constructor(zakladatel: Ucet) {
    this.retaz.push(this.zaznam(zakladatel, { ukon: 'pridaj', clen: zakladatel.clen, rola: 'hlavny', karta: zakladatel.karta }))
  }
  zaznam(kto: Ucet, z: Pick<ZaznamClenstva, 'ukon' | 'clen' | 'rola' | 'karta'> & Partial<ZaznamClenstva>): Bajty {
    const cely: ZaznamClenstva = {
      priestor: this.id, n: this.retaz.length, pred: this.retaz.length ? sha(this.retaz.at(-1)!) : NULOVA_HLAVA, podpisal: kto.identita.pk, ...z,
    }
    return kodujZaznam(cely, kto.identita.podpis(textZaznamu(cely)))
  }
  pridaj(kto: Ucet, koho: Ucet, rola: RolaClena): Bajty {
    return this.zaznam(kto, { ukon: 'pridaj', clen: koho.clen, rola, karta: koho.karta })
  }
}

type S<T extends SpravaServera['typ']> = Extract<SpravaServera, { typ: T }>

export class Spojenie {
  readonly prijate: SpravaServera[] = []
  /** Kód zatvorenia; splní sa, keď server spojenie zavrie. */
  readonly zatvorene: Promise<number>
  private readonly cakaju: (() => void)[] = []
  readonly ws: WebSocket

  private constructor(ws: WebSocket) {
    this.ws = ws
    ws.binaryType = 'arraybuffer'
    ws.addEventListener('message', (e: MessageEvent) => {
      if (typeof e.data === 'string') return
      this.prijate.push(dekodujSpravuServera(new Uint8Array(e.data as ArrayBuffer)))
      this.cakaju.splice(0).forEach((f) => f())
    })
    this.zatvorene = new Promise((splnene) => {
      ws.addEventListener('close', (e) => {
        splnene(e.code)
        this.cakaju.splice(0).forEach((f) => f())
      })
    })
  }

  /** `adresa`: IP, ktorú uvidí server; inak má každé spojenie inú. */
  static async otvor(url: string, priestor: string, adresa?: string): Promise<Spojenie> {
    // Hlavičky vie WebSocket v Node, prehliadač nie; typ DOM ich preto nepozná.
    const volby = (adresa ? { headers: { 'x-skusobna-adresa': adresa } } : undefined) as unknown as string[] | undefined
    const s = new Spojenie(new WebSocket(url.replace('http', 'ws') + cestaPriestoru(priestor), volby))
    await new Promise<void>((ok, zle) => {
      s.ws.addEventListener('open', () => ok())
      s.ws.addEventListener('error', () => zle(new Error('spojenie sa neotvorilo')))
    })
    return s
  }

  /** Najbližšia ešte neprečítaná správa daného typu; ostatné ostávajú v poradí. */
  cakaj<T extends SpravaServera['typ']>(typ: T, ms?: number): Promise<S<T>> {
    return this.jednaZ([typ], ms)
  }
  /** Prvá správa niektorého z typov; dve súbežné `cakaj` by si správy brali navzájom. */
  async jednaZ<T extends SpravaServera['typ']>(typy: readonly T[], ms = 5_000): Promise<S<T>> {
    const koniec = Date.now() + ms
    for (;;) {
      const i = this.prijate.findIndex((s) => (typy as readonly string[]).includes(s.typ))
      if (i >= 0) return this.prijate.splice(i, 1)[0] as S<T>
      const zostava = koniec - Date.now()
      if (zostava <= 0) throw new Error(`správa ${typy.join(', ')} neprišla; čakajú: ${this.prijate.map((s) => (s.typ === 'chyba' ? `chyba ${s.kod}` : s.typ)).join(', ')}`)
      await new Promise<void>((ok) => {
        const t = setTimeout(ok, zostava)
        this.cakaju.push(() => { clearTimeout(t); ok() })
      })
    }
  }
  posli(s: SpravaKlienta): void {
    this.ws.send(kodujSpravuKlienta(s))
  }
  posliBajty(x: Uint8Array | string): void {
    this.ws.send(x as Bajty)
  }
  zavri(): Promise<number> {
    this.ws.close()
    return this.zatvorene
  }

  async posliObalky(okruh: CisloOkruhu, ...obalky: Uint8Array[]): Promise<S<'prijate'>> {
    this.posli({ typ: 'posli', cislo: 1, okruh, obalky })
    return this.cakaj('prijate')
  }
  async daj(okruh: CisloOkruhu, od = 0, stopa: string | null = null): Promise<S<'zmeny'>> {
    this.posli({ typ: 'daj', okruh, od, stopa })
    return this.cakaj('zmeny')
  }
  async chyba(ms?: number): Promise<S<'chyba'>> {
    return this.cakaj('chyba', ms)
  }
}

export const ahoj = (z: Zariadenie, priestor: string, nonce: Uint8Array, zmena: Partial<Extract<SpravaKlienta, { typ: 'ahoj' }>> = {}): SpravaKlienta =>
  ({ typ: 'ahoj', protokol: 1, aplikacia: '1.0.0', osvedcenie: z.osvedcenie, podpis: z.kluc.podpis(textAhoj(priestor, nonce)), ...zmena })

/** Otvorí spojenie a prihlási zariadenie; `zaloz` priestor najprv založí. */
export async function prihlas(url: string, z: Zariadenie, priestor: string): Promise<{ s: Spojenie; vitaj: S<'vitaj'> }> {
  const s = await Spojenie.otvor(url, priestor)
  const vyzva = await s.cakaj('vyzva')
  s.posli(ahoj(z, priestor, vyzva.nonce))
  return { s, vitaj: await s.cakaj('vitaj') }
}

export function spravaZaloz(z: Zariadenie, priestor: string, nonce: Uint8Array, retaz: readonly Uint8Array[] = [], karta: Uint8Array = z.ucet.karta): SpravaKlienta {
  const druh = retaz.length ? 'rodina' : 'sukromny'
  const hlava = retaz.length ? sha(retaz.at(-1)!) : NULOVA_HLAVA
  return {
    typ: 'zaloz', protokol: 1, aplikacia: '1.0.0', druh, karta, osvedcenie: z.osvedcenie,
    podpis: z.kluc.podpis(textZaloz(priestor, nonce, druh, karta, hlava)), zaznamy: retaz,
  }
}
export async function zaloz(url: string, z: Zariadenie, priestor: string, retaz: readonly Uint8Array[] = [], karta?: Uint8Array) {
  const s = await Spojenie.otvor(url, priestor)
  const vyzva = await s.cakaj('vyzva')
  s.posli(spravaZaloz(z, priestor, vyzva.nonce, retaz, karta))
  return { s, vitaj: await s.cakaj('vitaj') }
}

export const stopa = (obalka: Uint8Array): string => naHex(sha(obalka).subarray(0, 8))
export const chvilu = (ms: number): Promise<void> => new Promise((ok) => setTimeout(ok, ms))
export { spoj }
