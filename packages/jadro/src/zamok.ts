// SPDX-License-Identifier: MPL-2.0

/** Púšťa úlohy po jednej v poradí, v akom prišli. Chyba jednej nezastaví ďalšie. */
export class Rad {
  #koniec: Promise<unknown> = Promise.resolve()

  spusti<T>(uloha: () => Promise<T> | T): Promise<T> {
    const v = this.#koniec.then(uloha)
    this.#koniec = v.catch(() => {})
    return v
  }

  /** Splní sa, keď dobehne všetko, čo je v rade teraz. */
  pokoj(): Promise<void> {
    return this.#koniec.then(() => {})
  }
}
