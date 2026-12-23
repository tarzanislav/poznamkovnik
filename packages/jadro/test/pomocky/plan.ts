// SPDX-License-Identifier: MPL-2.0
//
// Riadené plánovanie: celý beh testu na jednej časovej osi, ktorú určuje jediné semienko.
//
// Pri simulovanom čase (`cas.ts`) idú časovače po vlastnej osi, ale náhradná IndexedDB beží na
// skutočnom `setImmediate`. Koľko zápisov dobehne medzi dvoma časovačmi, závisí od toho, koľkokrát ich
// test nechal bežať, a rozdiel semienkom zopakovať nejde. Tu je aj úložisko na tej istej osi: každý jeho
// krok dostane oneskorenie zo semienka, niekedy aj niekoľko sekúnd (preťažený telefón, uspaná karta).
// Náhodné bajty (kľúče, Id, PeerID) idú z toho istého semienka, takže beh sa dá presne zopakovať.

import { Nahoda } from './nahoda'
import { dobehniPracu } from './skutocna-praca'

interface Uloha {
  readonly cas: number
  readonly poradie: number
  readonly f: () => void
  zrusena: boolean
}

type NahodneBajty = (b: Uint8Array) => Uint8Array
interface Globalne {
  setTimeout: unknown
  clearTimeout: unknown
  setImmediate: unknown
  crypto: { getRandomValues: NahodneBajty }
  process?: { getBuiltinModule(meno: string): Record<string, unknown> }
}
const g = globalThis as unknown as Globalne
const skutocnyImmediate = globalThis.setImmediate

/** Ako dlho trvá jeden krok úložiska; prvý riadok, do ktorého náhoda padne, platí. */
export type Oneskorenia = readonly { readonly cast: number; readonly najviac: number }[]
export const RYCHLOSTI = {
  /** Väčšinou hneď, občas desiatky ms, zriedka pol sekundy a výnimočne dlhšie než čas na odpoveď servera. */
  bezne: [
    { cast: 0.0001, najviac: 15_000 },
    { cast: 0.0004, najviac: 4000 },
    { cast: 0.003, najviac: 500 },
    { cast: 0.05, najviac: 20 },
  ],
  /** Vyťažené zariadenie: jedna transakcia trvá stovky ms. */
  pomale: [{ cast: 1, najviac: 40 }],
  /** Preťažené alebo práve prebudené zariadenie: transakcia trvá aj dlhšie než čas na odpoveď servera. */
  pretazene: [{ cast: 1, najviac: 400 }],
} as const satisfies Record<string, Oneskorenia>

export class Plan {
  teraz: number
  readonly nahoda: Nahoda
  #poradie = 0
  #halda: Uloha[] = []
  #krokov = 0

  constructor(
    semienko: number,
    zaciatok: number,
    /** Rýchlosť úložiska; test ju smie počas behu meniť. */
    public ulozisko: Oneskorenia = RYCHLOSTI.bezne,
  ) {
    this.teraz = zaciatok
    this.nahoda = new Nahoda(semienko)
  }

  /** Koľko úloh sa už vykonalo; rovnaké číslo pri dvoch behoch znamená rovnaký priebeh. */
  get krokov(): number {
    return this.#krokov
  }

  pridaj(f: () => void, za: number): Uloha {
    const u: Uloha = { cas: this.teraz + Math.max(0, za), poradie: this.#poradie++, f, zrusena: false }
    const h = this.#halda
    let i = h.push(u) - 1
    while (i > 0) {
      const r = (i - 1) >> 1
      if (!skor(u, h[r]!)) break
      h[i] = h[r]!
      i = r
    }
    h[i] = u
    return u
  }

  #vyber(): Uloha | undefined {
    const h = this.#halda
    const v = h[0]
    const posledna = h.pop()
    if (v === undefined || posledna === undefined || h.length === 0) return v
    let i = 0
    for (;;) {
      let d = 2 * i + 1
      if (d >= h.length) break
      if (d + 1 < h.length && skor(h[d + 1]!, h[d]!)) d++
      if (!skor(h[d]!, posledna)) break
      h[i] = h[d]!
      i = d
    }
    h[i] = posledna
    return v
  }

  /** Vykoná najbližšiu úlohu, ak nie je neskôr než `najneskor`. */
  async krok(najneskor: number): Promise<boolean> {
    while (this.#halda[0]?.zrusena === true) this.#vyber()
    const u = this.#halda[0]
    if (u === undefined || u.cas > najneskor) return false
    this.#vyber()
    this.teraz = u.cas
    this.#krokov++
    u.f()
    // Skutočný `setImmediate` príde až po všetkých mikroúlohách, ktoré úloha spustila.
    await new Promise<void>((s) => skutocnyImmediate(s))
    await dobehniPracu()
    return true
  }

  async posun(ms: number): Promise<void> {
    const koniec = this.teraz + ms
    // Volanie, ktoré test práve urobil, sa ešte len rozbieha; čas nesmie preskočiť, kým nič nezadalo.
    await new Promise<void>((s) => skutocnyImmediate(s))
    await dobehniPracu()
    while (await this.krok(koniec));
    this.teraz = koniec
  }

  krokUloziska(): number {
    let x = this.nahoda.dalsie()
    for (const { cast, najviac } of this.ulozisko) {
      if (x < cast) return this.nahoda.dalsie() * najviac
      x -= cast
    }
    return 0
  }

  /** Nasadí plán na globálne časovače, hodiny a náhodu; vráti funkciu, ktorá všetko vráti späť. */
  nasad(): () => void {
    const stare = { setTimeout: g.setTimeout, clearTimeout: g.clearTimeout, setImmediate: g.setImmediate, now: Date.now }
    const stareBajty = g.crypto.getRandomValues
    const nodeCrypto = g.process?.getBuiltinModule('node:crypto')
    const stareFill = nodeCrypto?.['randomFillSync']
    g.setTimeout = (f: (...a: unknown[]) => void, ms = 0, ...a: unknown[]) => this.pridaj(() => f(...a), ms)
    g.clearTimeout = (u: Uloha | undefined) => {
      if (u !== undefined && u !== null) u.zrusena = true
    }
    g.setImmediate = (f: () => void) => this.pridaj(f, this.krokUloziska())
    Date.now = () => Math.floor(this.teraz)
    const bajty = <T extends ArrayBufferView>(b: T): T => {
      const u = new Uint8Array(b.buffer, b.byteOffset, b.byteLength)
      for (let i = 0; i < u.length; i++) u[i] = this.nahoda.cele(256)
      return b
    }
    // Loro si PeerID berie podľa prostredia z jedného alebo druhého.
    Object.defineProperty(g.crypto, 'getRandomValues', { value: bajty, configurable: true, writable: true })
    if (nodeCrypto !== undefined) nodeCrypto['randomFillSync'] = bajty
    return () => {
      Object.assign(g, { setTimeout: stare.setTimeout, clearTimeout: stare.clearTimeout, setImmediate: stare.setImmediate })
      Date.now = stare.now
      Object.defineProperty(g.crypto, 'getRandomValues', { value: stareBajty, configurable: true, writable: true })
      if (nodeCrypto !== undefined) nodeCrypto['randomFillSync'] = stareFill
    }
  }
}

const skor = (a: Uloha, b: Uloha): boolean => a.cas < b.cas || (a.cas === b.cas && a.poradie < b.poradie)
