// SPDX-License-Identifier: MPL-2.0
/** Predvídateľná náhoda (mulberry32); semienko sa vypíše v názve testu alebo pri zlyhaní. */
export class Nahoda {
  #s: number
  constructor(readonly semienko: number) {
    this.#s = semienko >>> 0
  }
  dalsie(): number {
    this.#s = (this.#s + 0x6d2b79f5) >>> 0
    let t = this.#s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  /** Celé číslo 0 až n − 1. */
  cele(n: number): number {
    return Math.floor(this.dalsie() * n)
  }
  ano(pravdepodobnost = 0.5): boolean {
    return this.dalsie() < pravdepodobnost
  }
  bajty(n: number): Uint8Array<ArrayBuffer> {
    const b = new Uint8Array(n)
    for (let i = 0; i < n; i++) b[i] = this.cele(256)
    return b
  }
  vyber<T>(z: readonly T[]): T {
    return z[this.cele(z.length)]!
  }
  zamiesaj<T>(z: readonly T[]): T[] {
    const v = [...z]
    for (let i = v.length - 1; i > 0; i--) {
      const j = this.cele(i + 1)
      ;[v[i], v[j]] = [v[j]!, v[i]!]
    }
    return v
  }
}
