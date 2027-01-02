// SPDX-License-Identifier: MPL-2.0
// Súper v Go: strom ťahov, ktorý sa učí z náhodne dohraných partií (Monte Carlo s RAVE). Ťah, ktorý pomohol kdekoľvek
// v dohrávke, sa ráta aj tu, preto stačí pár tisíc partií. Beží po kúskoch ako ostatní súperi (../hladanie.ts).

import type { Hladanie } from '../hladanie'
import type { Nahoda } from '../nahoda'
import { ina, KOMI, PAS, type PartiaGo, precoNie, zrataj } from './logika'
import { Plocha } from './plocha'

export type UrovenGo = 'lahka' | 'stredna' | 'tazka'
/** Koľko partií si smie dohrať a koľko ms premýšľať. */
export const SILA: Readonly<Record<UrovenGo, { readonly partii: number; readonly limit: number }>> = {
  lahka: { partii: 90, limit: 500 },
  stredna: { partii: 200, limit: 1100 },
  tazka: { partii: 24000, limit: 3000 },
}
/** Súper sa vzdá, keď už vyhrá menej ako jednu partiu z tohto počtu. */
const VZDAT = 30

export interface Navrh {
  readonly tah: number
  /** Odhad výhry toho, kto je na ťahu, 0 až 1. */
  readonly sanca: number
  readonly vzdava?: true
}

/** Čo sa vie o jednom ťahu: váha a výhry aj so začiatočným odhadom, to isté z dohrávok a skutočné návštevy. */
const [N, V, RN, RV, M, KUS] = [0, 1, 2, 3, 4, 5]
/** Po koľkých návštevách sa ťah v strome rozvetví. */
const ROZVETVI = 4

class Uzol {
  tahy = new Int16Array(0)
  h = new Float32Array(0)
  deti: (Uzol | undefined)[] = []
  readonly c: number
  constructor(c: number) {
    this.c = c
  }
  najlepsi(): number {
    const { h } = this
    let naj = -1
    let kde = 0
    for (let i = 0, j = 0; j < h.length; i++, j += KUS) {
      const n = h[j]!
      const rn = h[j + RN]!
      let x = h[j + V]! / n
      if (rn > 0) {
        const b = rn / (rn + n + (rn * n) / 3000)
        x = b * (h[j + RV]! / rn) + (1 - b) * x
      }
      if (x > naj) {
        naj = x
        kde = i
      }
    }
    return kde
  }
}

const BLIZKO = [0, 20, 18, 8] as const
const tahyPrac = new Int16Array(400)
const hPrac = new Float32Array(400 * KUS)
/** Je okolo priesečníka do dvoch krokov prázdno? */
function pusto(b: Plocha, x: number, y: number): boolean {
  for (let ay = Math.max(1, y - 2); ay <= Math.min(b.n, y + 2); ay++) for (let ax = Math.max(1, x - 2); ax <= Math.min(b.n, x + 2); ax++) if (b.farba[ay * b.w + ax] !== 0) return false
  return true
}

/** Rozvinie uzol: dovolené ťahy s odhadom, čo býva dobré. */
function rozvin(u: Uzol, b: Plocha, posl: number, zakazane?: ReadonlySet<number>): void {
  const { c } = u
  const { n, w } = b
  const px = posl % w
  const py = Math.floor(posl / w)
  let k = 0
  for (let i = 0; i < b.pocetVolnych; i++) {
    const q = b.volne[i]!
    if (b.oko(q, c) || !b.smie(q, c) || zakazane?.has(q)) continue
    let s = 10
    let v = 5
    const berie = b.zoberie(q, c)
    const drzi = berie > 0 ? 0 : b.zachrani(q, c)
    const pomoc = berie > 1 || drzi > 1 ? 30 : berie > 0 || drzi > 0 ? 15 : 0
    s += pomoc
    v += pomoc
    if (b.tvar(q, c)) {
      s += 10
      v += 10
    }
    if (berie === 0 && b.volnostiPo(q, c) < 2) s += 12
    const x = q % w
    const y = (q / w) | 0
    if (posl > 0) {
      const d = Math.abs(x - px) + Math.abs(y - py)
      if (d <= 3) {
        s += BLIZKO[d]!
        v += BLIZKO[d]!
      }
    }
    // Na prázdnom mieste sa nezačína od kraja.
    const riadok = Math.min(x, y, n + 1 - x, n + 1 - y)
    if (riadok <= 3 && pusto(b, x, y)) {
      s += 10
      if (riadok === 3) v += 10
    }
    tahyPrac[k] = q
    hPrac[k * KUS] = s
    hPrac[k * KUS + V] = v
    hPrac[k * KUS + RN] = hPrac[k * KUS + RV] = hPrac[k * KUS + M] = 0
    k++
  }
  u.tahy = tahyPrac.slice(0, k)
  u.h = hPrac.slice(0, k * KUS)
}

/** Spoločné pre hľadanie aj odhad: čo sa z dohrávok vie o každom priesečníku. */
class Strom {
  readonly zaklad: Plocha
  readonly koren: Uzol
  /** Ako často priesečník skončil čierny (+) alebo biely (−). */
  readonly pan: Int32Array
  partii = 0
  vyhry = 0
  private readonly b: Plocha
  private readonly prve: Uint8Array
  private readonly komi: number
  private readonly posl: number
  constructor(h: PartiaGo, zarodok: number) {
    this.komi = KOMI[h.n] ?? 6.5
    this.zaklad = new Plocha(h.n).nacitaj(h.doska)
    this.b = new Plocha(h.n, zarodok)
    this.prve = new Uint8Array(this.b.farba.length)
    this.pan = new Int32Array(h.n * h.n)
    const p = h.tahy.at(-1)
    this.posl = p === undefined || p === PAS ? 0 : this.zaklad.dnu(p)
    this.koren = new Uzol(h.naTahu)
    const zakazane = new Set<number>()
    for (let i = 0; i < h.doska.length; i++) if (h.doska[i] === 0 && precoNie(h, i)) zakazane.add(this.zaklad.dnu(i))
    rozvin(this.koren, this.zaklad, this.posl, zakazane)
  }
  partia(): void {
    const { b, prve } = this
    b.kopiruj(this.zaklad)
    prve.fill(0)
    const cesta: [Uzol, number][] = []
    let u: Uzol | undefined = this.koren
    let c = u.c
    let posl = this.posl
    while (u && u.tahy.length > 0) {
      const i: number = u.najlepsi()
      const q = u.tahy[i]!
      cesta.push([u, i])
      // V strome mohla skupina medzitým zmiznúť inak; nedovolený ťah končí zostup.
      if (!b.smie(q, c)) {
        u.h[i * KUS + N]! += 50
        break
      }
      b.poloz(q, c)
      if (prve[q] === 0) prve[q] = c
      posl = q
      c = 3 - c
      let dalsi: Uzol | undefined = u.deti[i]
      if (!dalsi && u.h[i * KUS + M]! >= ROZVETVI && cesta.length < 40) {
        dalsi = new Uzol(c)
        rozvin(dalsi, b, posl)
        u.deti[i] = dalsi
      }
      u = dalsi
    }
    b.dohraj(c, posl, prve)
    let rozdiel = -this.komi
    for (let i = 0; i < this.pan.length; i++) {
      const p = b.pan(b.dnu(i))
      const x = p === 1 ? 1 : p === 2 ? -1 : 0
      rozdiel += x
      this.pan[i]! += x
    }
    const vyhral = rozdiel > 0 ? 1 : 2
    this.partii++
    if (vyhral === this.koren.c) this.vyhry++
    // Trochu záleží aj na rozdiele, inak by víťaz nechal súperovi kamene, ktoré mohol vziať.
    const naskok = Math.max(-1, Math.min(1, rozdiel / this.pan.length))
    for (const [x, i] of cesta) {
      const { h, tahy } = x
      const v = (vyhral === x.c ? 0.85 : 0) + 0.075 * (1 + (x.c === 1 ? naskok : -naskok))
      h[i * KUS + N]!++
      h[i * KUS + M]!++
      h[i * KUS + V]! += v
      for (let j = 0; j < tahy.length; j++)
        if (prve[tahy[j]!] === x.c) {
          h[j * KUS + RN]!++
          h[j * KUS + RV]! += v
        }
    }
  }
}

/** Hľadanie ťahu a popri ňom otázka „čo keby teraz ťahal súper“: bez nej by počítač pasoval, kým ešte treba brániť. */
class Uvaha {
  readonly s: Strom
  readonly t: Strom
  private readonly h: PartiaGo
  constructor(h: PartiaGo, r: Nahoda) {
    this.h = h
    this.s = new Strom(h, Math.floor(r() * 2 ** 31))
    this.t = new Strom({ ...h, naTahu: ina(h.naTahu) }, Math.floor(r() * 2 ** 31))
  }
  /** −1 (istý biely) až 1 (istý čierny), 0 = závisí od toho, kto je na ťahu. */
  istota(p: number): number {
    const a = this.s.pan[p]! / this.s.partii
    const b = this.t.pan[p]! / this.t.partii
    return a * b <= 0 ? 0 : Math.sign(a) * Math.min(Math.abs(a), Math.abs(b))
  }
  /** Najlepší ťah; miesta, o ktorých je už rozhodnuté, sa nehrajú a keď iné nie sú, pasuje sa. */
  tah(): Navrh {
    const { s, h } = this
    const k = s.koren
    const sanca = s.vyhry / s.partii
    // Keď súper pasoval a na doske vyhrávam, hra sa môže skončiť.
    if (h.pasov > 0 && this.vyhrava()) return { tah: PAS, sanca }
    let naj = 0
    let tah = PAS
    for (let i = 0; i < k.tahy.length; i++) {
      const p = s.zaklad.von(k.tahy[i]!)
      if (k.h[i * KUS]! > naj && (Math.abs(this.istota(p)) < 0.9 || s.zaklad.zoberie(k.tahy[i]!, k.c) > 0)) {
        naj = k.h[i * KUS]!
        tah = p
      }
    }
    return { tah, sanca }
  }
  mrtve(): Set<number> {
    const m = new Set<number>()
    this.h.doska.forEach((f, p) => {
      const pan = this.s.pan[p]! / this.s.partii + this.t.pan[p]! / this.t.partii
      if (f !== 0 && (f === 1 ? -pan : pan) > 0.7) m.add(p)
    })
    return m
  }
  private vyhrava(): boolean {
    const r = zrataj(this.h.doska, this.h.n, this.mrtve(), KOMI[this.h.n] ?? 6.5)
    return (r.cierny > r.biely ? 1 : 2) === this.h.naTahu
  }
}

/** Kde sa začína na prázdnej doske, aby nebola každá partia rovnaká. */
function otvorenie(h: PartiaGo, r: Nahoda): number | undefined {
  if (h.tahy.length > 1) return undefined
  const o = h.n === 9 ? [2, 4, 6] : [3, 6, 9]
  const mozne = o.flatMap((y) => o.map((x) => y * h.n + x)).filter((p) => h.doska[p] === 0 && (h.n === 9 || p % h.n !== 6 || Math.floor(p / h.n) !== 6))
  return mozne[Math.floor(r() * mozne.length)]
}

/** Ľahký súper vidí len to, čo má rovno pred nosom, a aj to občas prehliadne; územie neráta. */
function lahky(h: PartiaGo, u: Uvaha, r: Nahoda): number {
  const b = u.s.zaklad
  const c = h.naTahu
  let naj = -1
  let tah = PAS
  for (const q of u.s.koren.tahy) {
    const p = b.von(q)
    const berie = b.zoberie(q, c)
    if (Math.abs(u.istota(p)) >= 0.88 && berie === 0) continue
    const [x, y] = [p % h.n, Math.floor(p / h.n)]
    const riadok = Math.min(x, y, h.n - 1 - x, h.n - 1 - y)
    const blizko = h.kamene.some((k) => k.prec === undefined && Math.abs((k.pole % h.n) - x) + Math.abs(Math.floor(k.pole / h.n) - y) <= 2)
    const body = r() * 10 + (riadok === 0 ? -6 : riadok > 1 ? 1.5 : 0) + (blizko ? 2 : 0) + (r() < 0.38 ? Math.min(3, berie) * 5 : 0) + (r() < 0.3 ? Math.min(3, b.zachrani(q, c)) * 4 : 0) - (berie === 0 && b.volnostiPo(q, c) < 2 ? 5 : 0)
    if (body > naj) (naj = body), (tah = p)
  }
  return tah
}

export function* najdiTah(h: PartiaGo, uroven: UrovenGo, r: Nahoda): Hladanie<Navrh> {
  const o = otvorenie(h, r)
  if (o !== undefined) return { tah: o, sanca: 0.5 }
  const u = new Uvaha(h, r)
  const { partii } = SILA[uroven]
  for (let i = 1; u.s.partii < partii; i++) {
    u.s.partia()
    if (i % 5 === 1) u.t.partia()
    if (i % 3 === 0) yield i % 96 === 0 ? u.tah() : undefined
  }
  const n = u.tah()
  // Stredný hrá dobre, len každý štvrtý ťah odbije tak ako ľahký.
  const odbije = uroven === 'lahka' || (uroven === 'stredna' && r() < 0.25)
  return odbije && n.tah !== PAS ? { tah: lahky(h, u, r), sanca: n.sanca } : n
}
export const vzdavaSa = (h: PartiaGo, n: Navrh): boolean => h.tahy.length > h.n * 5 && n.sanca < 1 / VZDAT

/** Ktoré kamene by v dohrávke neprežili; človek si to potom môže opraviť. */
export function* odhadniMrtve(h: PartiaGo, r: Nahoda, partii = 500): Hladanie<ReadonlySet<number>> {
  const u = new Uvaha(h, r)
  for (let i = 1; i <= partii / 2; i++) {
    u.s.partia()
    u.t.partia()
    if (i % 2 === 0) yield undefined
  }
  return u.mrtve()
}
