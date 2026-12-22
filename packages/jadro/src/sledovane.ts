// SPDX-License-Identifier: MPL-2.0
import type { Sledovane, Zrus } from './rozhranie'

/**
 * Reaktívna hodnota jadra. Príjemcov volá hneď a synchrónne, takže editor sa o vzdialenej
 * zmene dozvie skôr, než používateľ stihne stlačiť ďalší kláves.
 */
export class Hodnota<T> implements Sledovane<T> {
  #hodnota: T
  #nacitane: boolean
  readonly #prijemcovia = new Set<{ readonly p: (h: T) => void }>()
  #cakajuci: ((h: T) => void)[] = []
  #start: (() => void) | undefined

  /** `start` sa zavolá raz, pri prvom záujme o hodnotu (načítanie dokumentu až vtedy, keď ho treba). */
  constructor(pociatocna: T, nacitane: boolean, start?: () => void) {
    this.#hodnota = pociatocna
    this.#nacitane = nacitane
    this.#start = start
  }

  #zacni(): void {
    const s = this.#start
    if (s === undefined) return
    this.#start = undefined
    s()
  }

  hodnota(): T {
    this.#zacni()
    return this.#hodnota
  }

  nacitane(): boolean {
    return this.#nacitane
  }

  pripravene(): Promise<T> {
    this.#zacni()
    if (this.#nacitane) return Promise.resolve(this.#hodnota)
    return new Promise((splnene) => this.#cakajuci.push(splnene))
  }

  subscribe(prijemca: (hodnota: T) => void): Zrus {
    this.#zacni()
    const zaznam = { p: prijemca }
    this.#prijemcovia.add(zaznam)
    prijemca(this.#hodnota)
    return () => {
      this.#prijemcovia.delete(zaznam)
    }
  }

  /** Nastaví novú hodnotu a oznámi ju. Aj rovnaká (prázdna) hodnota sa pri prvom načítaní oznámi. */
  nastav(hodnota: T): void {
    if (this.#nacitane && Object.is(hodnota, this.#hodnota)) return
    this.#hodnota = hodnota
    this.#nacitane = true
    const cakajuci = this.#cakajuci
    this.#cakajuci = []
    for (const s of cakajuci) s(hodnota)
    for (const { p } of [...this.#prijemcovia]) {
      // Chyba v jednej obrazovke nesmie zastaviť zápis ani ostatné obrazovky.
      try {
        p(hodnota)
      } catch (e) {
        queueMicrotask(() => {
          throw e
        })
      }
    }
  }

  /** Hodnota bez spustenia načítania; len pre jadro. */
  nahliadni(): T {
    return this.#hodnota
  }
}

/** Hodnota vypočítaná z inej. */
export function odvodene<A, B>(zdroj: Sledovane<A>, vypocet: (a: A) => B): Sledovane<B> {
  let naposledyZ: { a: A; b: B } | undefined
  const zisti = (a: A): B => {
    if (naposledyZ === undefined || !Object.is(naposledyZ.a, a)) naposledyZ = { a, b: vypocet(a) }
    return naposledyZ.b
  }
  return {
    hodnota: () => zisti(zdroj.hodnota()),
    nacitane: () => zdroj.nacitane(),
    pripravene: () => zdroj.pripravene().then(zisti),
    subscribe(prijemca) {
      let prve = true
      let b: B
      let bolo = false
      return zdroj.subscribe((a) => {
        const nove = zisti(a)
        const je = zdroj.nacitane()
        if (prve || !Object.is(nove, b) || je !== bolo) {
          prve = false
          b = nove
          bolo = je
          prijemca(nove)
        }
      })
    },
  }
}
