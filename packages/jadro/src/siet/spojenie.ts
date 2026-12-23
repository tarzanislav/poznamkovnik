// SPDX-License-Identifier: MPL-2.0
import { CASY, dekodujSpravuServera, kodujSpravuKlienta, PING, PONG, type SpravaKlienta, type SpravaServera } from '@poznamkovnik/protokol'

/** Časť WebSocketu, ktorú jadro používa; testy ju nahrádzajú vlastnou sieťou. */
export interface Soket {
  binaryType: string
  onopen: ((e: never) => void) | null
  onmessage: ((e: { readonly data: unknown }) => void) | null
  onclose: ((e: { readonly code: number }) => void) | null
  onerror: ((e: never) => void) | null
  send(data: Uint8Array<ArrayBuffer> | string): void
  close(kod?: number): void
}
export type OtvorSoket = (url: string) => Soket

export const otvorWebSocket: OtvorSoket = (url) => new WebSocket(url) as unknown as Soket

/** Pong posiela Cloudflare sám, bez prebudenia objektu; aj s odstupom prvého pokusu je nové spojenie do 10 s. */
const ODPOVED_NA_PING = CASY.odpoved - 1500

/** Najpomalšie spojenie, s ktorým počítame pri čakaní na potvrdenie: 20 kB za sekundu. */
export const BAJTOV_ZA_MS = 20
/** Čo je menšie, prejde do bežných 10 s aj na sieti s 500 bajtmi za sekundu; keď odpoveď nepríde, spojenie je mŕtve. */
export const VACSIA_DAVKA = 5000
/** Na pomalej sieti sa na prenos jednej dávky čaká najviac toľko. */
const NAJVIAC_NA_PRENOS = 80_000

export interface UdalostiSpojenia {
  sprava(s: SpravaServera): void
  /** `miestne`: spojenie zavrelo toto zariadenie. Inak pred koncom ešte mohli prísť správy, ktoré treba spracovať. */
  koniec(miestne: boolean): void
}

/** Jedno spojenie s objektom priestoru: kódovanie správ, `ping` a čas na odpoveď. */
export class Spojenie {
  readonly #soket: Soket
  #skoncene = false
  #ping: ReturnType<typeof setTimeout> | undefined
  #odpoved: ReturnType<typeof setTimeout> | undefined

  constructor(
    otvor: OtvorSoket,
    url: string,
    readonly u: UdalostiSpojenia,
  ) {
    this.#soket = otvor(url)
    this.#soket.binaryType = 'arraybuffer'
    this.#cakajOdpoved(CASY.odpoved * 2)
    this.#soket.onmessage = (e) => this.#prisla(e.data)
    this.#soket.onclose = () => this.#koniec(false)
    this.#soket.onerror = () => {}
  }

  get skoncene(): boolean {
    return this.#skoncene
  }

  /** S akou rýchlosťou (bajty za ms) sa počíta pri čakaní na odpoveď. */
  rychlost = BAJTOV_ZA_MS
  /** Spojenie sa zavrelo, lebo odpoveď neprišla včas. */
  vyprsalo = false

  /**
   * Pošle správu. Ak na ňu server odpovedá, treba po odpovedi zavolať `odpovedala`. Na odpoveď sa čaká 10 s a k tomu
   * len toľko, koľko trvá prenos `prenos` bajtov: malá správa na mŕtvom spojení sa tak spozná vždy rovnako rýchlo.
   */
  posli(s: SpravaKlienta, cakaOdpoved = true, prenos = 0): void {
    if (this.#skoncene) return
    const ramec = kodujSpravuKlienta(s)
    if (cakaOdpoved) {
      const bajtov = ramec.length + prenos
      const navyse = bajtov < VACSIA_DAVKA ? 0 : Math.min(bajtov / this.rychlost, NAJVIAC_NA_PRENOS)
      this.#cakajOdpoved(CASY.odpoved + Math.max(bajtov / BAJTOV_ZA_MS, navyse))
    }
    try {
      this.#soket.send(ramec)
    } catch {
      this.zavri()
    }
  }

  /** Nič ďalšie sa nečaká; spojenie sa odteraz stráži len cez `ping`. */
  odpovedala(): void {
    clearTimeout(this.#odpoved)
    this.#odpoved = undefined
    this.#naplanujPing()
  }

  zavri(): void {
    if (this.#skoncene) return
    try {
      this.#soket.close(1000)
    } catch {
      // už zatvorené
    }
    this.#koniec(true)
  }

  #prisla(data: unknown): void {
    if (this.#skoncene) return
    if (typeof data === 'string') {
      if (data === PONG) {
        clearTimeout(this.#odpoved)
        this.#odpoved = undefined
      }
      return
    }
    let s: SpravaServera
    try {
      s = dekodujSpravuServera(data instanceof Uint8Array ? data : new Uint8Array(data as ArrayBuffer))
    } catch {
      // Neznámu alebo poškodenú správu klient ignoruje (0002 §7); čo na nej čakalo, skončí časom.
      return
    }
    this.u.sprava(s)
  }

  #cakajOdpoved(ms: number): void {
    clearTimeout(this.#odpoved)
    clearTimeout(this.#ping)
    this.#odpoved = setTimeout(() => {
      this.vyprsalo = true
      this.zavri()
    }, ms)
  }

  #naplanujPing(): void {
    clearTimeout(this.#ping)
    if (this.#skoncene) return
    this.#ping = setTimeout(() => {
      try {
        this.#soket.send(PING)
      } catch {
        this.zavri()
        return
      }
      if (this.#odpoved === undefined) this.#odpoved = setTimeout(() => this.zavri(), ODPOVED_NA_PING)
      this.#naplanujPing()
    }, CASY.ping)
  }

  #koniec(miestne: boolean): void {
    if (this.#skoncene) return
    this.#skoncene = true
    clearTimeout(this.#ping)
    clearTimeout(this.#odpoved)
    this.u.koniec(miestne)
  }
}
