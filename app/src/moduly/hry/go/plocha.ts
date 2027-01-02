// SPDX-License-Identifier: MPL-2.0
// Rýchla doska pre počítač: dohrá tisíce partií za sekundu. Skupina si pamätá len počet a súčty svojich voľností (každú
// toľkokrát, koľko kameňov sa jej dotýka), takže netreba nič prehľadávať. Pravidlá pre človeka sú v logika.ts.

import type { DoskaGo } from './logika'

const KRAJ = 3
/** Tvary 3 × 3, po ktorých sa oplatí ťahať (stred je ťah): obchádzanie, prerezanie, spojenie a hry na kraji dosky.
 *  A a B sú farby, malé písmeno „hocičo okrem“, # kraj dosky, ? čokoľvek. */
const TVARY = ['ABA...???', 'AB....?.?', 'AB?A..a.?', '.B.A.....', 'AB?B.b?b?', 'AB?B.A???', '?A?B.Bbbb', 'BA?b.B???', 'A.?B.?###', 'BA?A.B###', '?A?a.B###', '?ABa.a###', '?BAA.B###']
const OKOLO = [0, 1, 2, 3, 5, 6, 7, 8]
let tvary: Uint8Array | undefined
function tabulka(): Uint8Array {
  if (tvary) return tvary
  const t = new Uint8Array(65536)
  const smie: Readonly<Record<string, readonly number[]>> = { A: [1], B: [2], a: [0, 2, 3], b: [0, 1, 3], '.': [0], '#': [3], '?': [0, 1, 2, 3] }
  const zamen = (c: string) => ({ A: 'B', B: 'A', a: 'b', b: 'a' })[c] ?? c
  const otoc = (v: readonly string[]) => [6, 3, 0, 7, 4, 1, 8, 5, 2].map((i) => v[i]!)
  const zrkadlo = (v: readonly string[]) => [2, 1, 0, 5, 4, 3, 8, 7, 6].map((i) => v[i]!)
  for (const tvar of TVARY) {
    let v: readonly string[] = [...tvar]
    for (let i = 0; i < 8; i++) {
      v = i === 4 ? zrkadlo(v) : otoc(v)
      for (const x of [v, v.map(zamen)]) {
        let kody = [0]
        OKOLO.forEach((m, j) => (kody = kody.flatMap((k) => smie[x[m]!]!.map((h) => k | (h << (2 * j))))))
        for (const k of kody) t[k] = 1
      }
    }
  }
  return (tvary = t)
}

export class Plocha {
  readonly n: number
  readonly w: number
  readonly farba: Uint8Array
  readonly volne: Int16Array
  pocetVolnych = 0
  ko = 0
  private readonly kde: Int16Array
  readonly hlava: Int16Array
  private readonly dalsi: Int16Array
  private readonly kolko: Int16Array
  private readonly vol: Int32Array
  private readonly suma: Int32Array
  private readonly stv: Int32Array
  private readonly smery: readonly [number, number, number, number]
  private readonly rohy: readonly [number, number, number, number]
  private readonly tvary = tabulka()
  private nah: number

  constructor(n: number, zarodok = 1) {
    const w = n + 1
    const celkom = (n + 2) * w + 1
    this.n = n
    this.w = w
    this.farba = new Uint8Array(celkom).fill(KRAJ)
    this.volne = new Int16Array(n * n)
    this.kde = new Int16Array(celkom)
    this.hlava = new Int16Array(celkom)
    this.dalsi = new Int16Array(celkom)
    this.kolko = new Int16Array(celkom)
    this.vol = new Int32Array(celkom)
    this.suma = new Int32Array(celkom)
    this.stv = new Int32Array(celkom)
    this.smery = [-w, -1, 1, w]
    this.rohy = [-w - 1, -w + 1, w - 1, w + 1]
    this.nah = zarodok | 1
    for (let p = 0; p < n * n; p++) this.uvolni(this.dnu(p))
  }
  /** Číslo priesečníka z logika.ts → miesto tu, a späť. */
  dnu = (p: number): number => (Math.floor(p / this.n) + 1) * this.w + (p % this.n) + 1
  von = (q: number): number => (Math.floor(q / this.w) - 1) * this.n + (q % this.w) - 1

  nacitaj(d: DoskaGo): this {
    for (let p = 0; p < d.length; p++) if (d[p]) this.poloz(this.dnu(p), d[p]!)
    this.ko = 0
    return this
  }
  kopiruj(z: Plocha): void {
    this.farba.set(z.farba)
    this.volne.set(z.volne)
    this.kde.set(z.kde)
    this.hlava.set(z.hlava)
    this.dalsi.set(z.dalsi)
    this.kolko.set(z.kolko)
    this.vol.set(z.vol)
    this.suma.set(z.suma)
    this.stv.set(z.stv)
    this.pocetVolnych = z.pocetVolnych
    this.ko = z.ko
  }
  /** Náhodné celé číslo pod `m` (xorshift). */
  nahodne(m: number): number {
    let x = this.nah
    x ^= x << 13
    x ^= x >>> 17
    x ^= x << 5
    this.nah = x
    return ((x >>> 0) % m) | 0
  }

  private uvolni(q: number): void {
    this.farba[q] = 0
    this.kde[q] = this.pocetVolnych
    this.volne[this.pocetVolnych++] = q
  }
  private obsad(q: number): void {
    const [i, posledny] = [this.kde[q]!, this.volne[--this.pocetVolnych]!]
    this.volne[i] = posledny
    this.kde[posledny] = i
  }
  /** Jediná voľnosť skupiny, alebo 0. Súčty sedia s jedinou voľnosťou práve vtedy, keď je naozaj jediná. */
  poslednaVolnost(h: number): number {
    const [v, s] = [this.vol[h]!, this.suma[h]!]
    return v > 0 && v * this.stv[h]! === s * s ? s / v : 0
  }
  velkostSkupiny = (q: number): number => this.kolko[this.hlava[q]!]!

  smie(q: number, c: number): boolean {
    if (this.farba[q] !== 0 || q === this.ko) return false
    for (let i = 0; i < 4; i++) {
      const s = q + this.smery[i]!
      const f = this.farba[s]!
      if (f === 0) return true
      if (f === KRAJ) continue
      if ((this.poslednaVolnost(this.hlava[s]!) !== 0) !== (f === c)) return true
    }
    return false
  }
  /** Vlastné oko: zaplniť ho je vždy chyba. */
  oko(q: number, c: number): boolean {
    for (let i = 0; i < 4; i++) {
      const f = this.farba[q + this.smery[i]!]!
      if (f !== c && f !== KRAJ) return false
    }
    let [zle, kraj] = [0, 0]
    for (let i = 0; i < 4; i++) {
      const f = this.farba[q + this.rohy[i]!]
      if (f === KRAJ) kraj = 1
      else if (f === 3 - c) zle++
    }
    return zle + kraj < 2
  }
  /** Položí kameň (ťah musí byť dovolený) a vráti počet zobratých. */
  poloz(q: number, c: number): number {
    const { farba, hlava, vol, suma, stv, smery } = this
    this.obsad(q)
    farba[q] = c
    hlava[q] = this.dalsi[q] = q
    this.kolko[q] = 1
    let [v, su, st, zobrate, kde] = [0, 0, 0, 0, 0]
    for (let i = 0; i < 4; i++) {
      const s = q + smery[i]!
      const f = farba[s]!
      if (f === 0) v++, (su += s), (st += s * s)
      else if (f !== KRAJ) {
        const h = hlava[s]!
        vol[h]!--
        suma[h]! -= q
        stv[h]! -= q * q
      }
    }
    vol[q] = v
    suma[q] = su
    stv[q] = st
    for (let i = 0; i < 4; i++) {
      const s = q + smery[i]!
      if (farba[s] === c) this.spoj(hlava[s]!, hlava[q]!)
      else if (farba[s] === 3 - c && vol[hlava[s]!] === 0) {
        const k = this.kolko[hlava[s]!]!
        zobrate += k
        kde = s
        this.vezmi(s)
      }
    }
    this.ko = zobrate === 1 && this.kolko[hlava[q]!] === 1 && vol[q] === 1 ? kde : 0
    return zobrate
  }
  private spoj(a: number, b: number): void {
    if (a === b) return
    if (this.kolko[a]! < this.kolko[b]!) [a, b] = [b, a]
    let k = b
    do {
      this.hlava[k] = a
      k = this.dalsi[k]!
    } while (k !== b)
    const d = this.dalsi[a]!
    this.dalsi[a] = this.dalsi[b]!
    this.dalsi[b] = d
    this.kolko[a]! += this.kolko[b]!
    this.vol[a]! += this.vol[b]!
    this.suma[a]! += this.suma[b]!
    this.stv[a]! += this.stv[b]!
  }
  private vezmi(od: number): void {
    let k = od
    do {
      const d = this.dalsi[k]!
      this.uvolni(k)
      for (let i = 0; i < 4; i++) {
        const s = k + this.smery[i]!
        const f = this.farba[s]!
        if (f !== 0 && f !== KRAJ) {
          const h = this.hlava[s]!
          this.vol[h]!++
          this.suma[h]! += k
          this.stv[h]! += k * k
        }
      }
      k = d
    } while (k !== od)
  }
  tvar(q: number, c: number): boolean {
    let kod = 0
    let j = 0
    for (let y = -this.w; y <= this.w; y += this.w)
      for (let x = -1; x <= 1; x++) {
        if (x === 0 && y === 0) continue
        const f = this.farba[q + y + x] ?? KRAJ
        kod |= (c === 1 || f === 0 || f === KRAJ ? f : 3 - f) << (2 * j++)
      }
    return this.tvary[kod] === 1
  }
  /** Koľko voľností by mal kameň po položení (najviac 3, zhruba; zobraté kamene sa rátajú ako voľnosti). */
  volnostiPo(q: number, c: number): number {
    let naj = 0
    let prazdne = 0
    for (let i = 0; i < 4; i++) {
      const s = q + this.smery[i]!
      const f = this.farba[s]!
      if (f === 0) prazdne++
      else if (f === c) naj += this.poslednaVolnost(this.hlava[s]!) ? 0 : 1
      else if (f !== KRAJ && this.poslednaVolnost(this.hlava[s]!)) naj += 2
    }
    return Math.min(3, naj + prazdne)
  }
  /** Najväčšia skupina, ktorú by ťah na `q` zobral. */
  zoberie(q: number, c: number): number {
    let naj = 0
    for (let i = 0; i < 4; i++) {
      const s = q + this.smery[i]!
      if (this.farba[s] === 3 - c && this.poslednaVolnost(this.hlava[s]!)) naj = Math.max(naj, this.kolko[this.hlava[s]!]!)
    }
    return naj
  }
  /** Najväčšia vlastná skupina v ohrození, ktorú ťah na `q` vyvedie na dve a viac voľností. */
  zachrani(q: number, c: number): number {
    let naj = 0
    for (let i = 0; i < 4; i++) {
      const s = q + this.smery[i]!
      if (this.farba[s] === c && this.poslednaVolnost(this.hlava[s]!)) naj = Math.max(naj, this.kolko[this.hlava[s]!]!)
    }
    return naj > 0 && this.volnostiPo(q, c) >= 2 ? naj : 0
  }

  /** Ťah pri náhodnom dohrávaní: najprv odpoveď na posledný ťah (braním, záchranou, tvarom), inak hocikde. 0 = pas. */
  private dalsiTah(c: number, posl: number): number {
    if (posl > 0) {
      if (this.nahodne(10) < 9) {
        const l = this.farba[posl] === 3 - c ? this.poslednaVolnost(this.hlava[posl]!) : 0
        if (l && this.smie(l, c)) return l
        for (let i = 0; i < 4; i++) {
          const s = posl + this.smery[i]!
          if (this.farba[s] !== c) continue
          const u = this.poslednaVolnost(this.hlava[s]!)
          if (u && this.volnostiPo(u, c) >= 2 && this.smie(u, c)) return u
        }
      }
      if (this.nahodne(20) < 19) {
        const od = this.nahodne(8)
        for (let i = 0; i < 8; i++) {
          const k = (od + i) & 7
          const q = posl + (k < 4 ? this.smery[k]! : this.rohy[k - 4]!)
          if (this.farba[q] === 0 && this.tvar(q, c) && this.smie(q, c) && this.volnostiPo(q, c) >= 2) return q
        }
      }
    }
    const m = this.pocetVolnych
    if (m === 0) return 0
    for (let i = this.nahodne(m), k = 0; k < m; k++, i = i + 1 === m ? 0 : i + 1) {
      const q = this.volne[i]!
      if (!this.oko(q, c) && this.smie(q, c)) return q
    }
    return 0
  }
  /** Dohrá partiu do konca. `prve` si pamätá, kto na ktoré miesto ťahal prvý. */
  dohraj(c: number, posl: number, prve?: Uint8Array): void {
    let pasov = 0
    for (let i = this.n * this.n * 3; i > 0 && pasov < 2; i--) {
      const q = this.dalsiTah(c, posl)
      if (q === 0) pasov++, (this.ko = 0)
      else {
        pasov = 0
        this.poloz(q, c)
        if (prve && prve[q] === 0) prve[q] = c
      }
      posl = q
      c = 3 - c
    }
  }
  /** Čí je priesečník po dohraní: kameň, alebo oko jednej farby. */
  pan(q: number): number {
    const f = this.farba[q]!
    if (f !== 0) return f
    let okolo = 0
    for (let i = 0; i < 4; i++) {
      const s = this.farba[q + this.smery[i]!]!
      if (s !== KRAJ) okolo |= s
    }
    return okolo === KRAJ ? 0 : okolo
  }
}
