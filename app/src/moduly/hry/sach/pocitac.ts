// SPDX-License-Identifier: MPL-2.0
// Súper v šachu: alfa-beta s postupným prehlbovaním, pamäťou pozícií a dopočítaním braní. Ľahký vidí len jeden ťah
// dopredu a často sa pomýli, aby ho porazilo aj dieťa; stredný vidí výmeny; ťažký premýšľa do vypršania času.

import type { Hladanie } from '../hladanie'
import { cele, type Nahoda } from '../nahoda'
import { CENA, kam, KRAL, odkial, premena, Sach, type Tah } from './pravidla'

const MAT = 30000
/** Hĺbka, od ktorej sa počíta naraz; vyššie sa hľadanie vzdáva slova. */
const NARAZ = 2
const VELKOST = 1 << 17

class Hladac {
  /** Najlepší ťah posledného dokončeného hľadania z koreňa. */
  najTah: Tah = 0
  private readonly kluce = new Int32Array(VELKOST)
  private readonly tahy = new Int32Array(VELKOST)
  /** hodnota (16 bitov) | hĺbka (8) | druh (2) */
  private readonly udaje = new Int32Array(VELKOST)
  private readonly dobre = new Int32Array(64 * 2)
  private readonly historia = new Int32Array(128 * 128)
  private readonly zasobnik: Tah[][] = Array.from({ length: 64 }, () => [])
  private readonly body: number[][] = Array.from({ length: 64 }, () => [])
  /** Odtlačky pozícií od začiatku partie, aby sa vedel vyhnúť opakovaniu alebo ho využiť. */
  private readonly cesta: number[]

  constructor(private readonly s: Sach, predtym: readonly number[]) {
    this.cesta = [...predtym]
  }

  private zorad(t: Tah[], ply: number, prvy: Tah): number[] {
    const [b, d] = [this.body[ply]!, this.s.d]
    b.length = 0
    for (let i = 0; i < t.length; i++) {
      const m = t[i]!
      const [z, na] = [odkial(m), kam(m)]
      const obet = Math.abs(d[na]!)
      b.push(m === prvy ? 1e9 : obet ? 1e6 + obet * 100 - Math.abs(d[z]!) : premena(m) ? 9e5 + premena(m) : m === this.dobre[ply * 2] ? 8e5 : m === this.dobre[ply * 2 + 1] ? 7e5 : this.historia[z * 128 + na]!)
    }
    return b
  }
  /** Ďalší najsľubnejší ťah príde na miesto i. */
  private vyber(t: Tah[], b: number[], i: number): Tah {
    let n = i
    for (let j = i + 1; j < t.length; j++) if (b[j]! > b[n]!) n = j
    ;[t[i], t[n]] = [t[n]!, t[i]!]
    ;[b[i], b[n]] = [b[n]!, b[i]!]
    return t[i]!
  }

  private tiche(alfa: number, beta: number, ply: number): number {
    const s = this.s
    const stoji = s.hodnota()
    if (stoji >= beta || ply > 60) return stoji
    if (stoji > alfa) alfa = stoji
    const t = s.generuj(this.zasobnik[ply]!, true)
    const b = this.zorad(t, ply, 0)
    for (let i = 0; i < t.length; i++) {
      const m = this.vyber(t, b, i)
      // Branie, ktoré ani s rezervou nedobehne, netreba skúšať.
      if (stoji + CENA[Math.abs(s.d[kam(m)]!)]! + (premena(m) ? 800 : 0) + 180 < alfa) continue
      if (!s.urob(m)) continue
      const v = -this.tiche(-beta, -alfa, ply + 1)
      s.vrat()
      if (v >= beta) return v
      if (v > alfa) alfa = v
    }
    return alfa
  }

  /** Remíza v strome alebo pozícia, ktorú už pamäť pozná; inak `undefined` a do `o` príde odtlačok. */
  private zname(hlbka: number, alfa: number, beta: number, ply: number, h1: number, h2: number): number | undefined {
    const s = this.s
    if (s.polTahov >= 100 || (s.figuriek <= 1 && s.malofiguriek())) return 0
    for (let i = this.cesta.length - 4, n = s.polTahov; i >= 0 && n >= 4; i -= 4, n -= 2) if (this.cesta[i] === h1 && this.cesta[i + 1] === h2) return 0
    const m = h1 & (VELKOST - 1)
    if (this.kluce[m] !== h2) return undefined
    const u = this.udaje[m]!
    if (((u >> 2) & 255) < hlbka) return undefined
    let v = u >> 10
    if (v > MAT - 100) v -= ply
    else if (v < -MAT + 100) v += ply
    const typ = u & 3
    return typ === 0 || (typ === 1 && v >= beta) || (typ === 2 && v <= alfa) ? v : undefined
  }
  private uloz(hlbka: number, v: number, typ: number, t: Tah, ply: number, h1: number, h2: number): void {
    const m = h1 & (VELKOST - 1)
    this.kluce[m] = h2
    this.tahy[m] = t
    this.udaje[m] = ((v > MAT - 100 ? v + ply : v < -MAT + 100 ? v - ply : v) << 10) | (hlbka << 2) | typ
  }
  private zapametaj(m: Tah, hlbka: number, ply: number): void {
    if (this.s.d[kam(m)] || premena(m)) return
    if (this.dobre[ply * 2] !== m) {
      this.dobre[ply * 2 + 1] = this.dobre[ply * 2]!
      this.dobre[ply * 2] = m
    }
    this.historia[odkial(m) * 128 + kam(m)]! += hlbka * hlbka
  }

  /** To isté čo `hladaj`, ale bez prestávok; počíta spodok stromu, kde je pozícií najviac. */
  private naraz(hlbka: number, alfa: number, beta: number, ply: number): number {
    const s = this.s
    const sach = s.sach()
    if (sach) hlbka++
    if (hlbka <= 0) return this.tiche(alfa, beta, ply)
    const [h1, h2] = s.odtlacok()
    const zname = this.zname(hlbka, alfa, beta, ply, h1, h2)
    if (zname !== undefined) return zname
    const t = s.generuj(this.zasobnik[ply]!)
    const b = this.zorad(t, ply, this.kluce[h1 & (VELKOST - 1)] === h2 ? this.tahy[h1 & (VELKOST - 1)]! : 0)
    let [naj, najTah, typ, bolo] = [-MAT, 0, 2, false]
    this.cesta.push(h1, h2)
    for (let i = 0; i < t.length; i++) {
      const m = this.vyber(t, b, i)
      if (!s.urob(m)) continue
      const v = bolo ? this.okno(hlbka, alfa, beta, ply) : -this.naraz(hlbka - 1, -beta, -alfa, ply + 1)
      bolo = true
      s.vrat()
      if (v > naj) [naj, najTah] = [v, m]
      if (v > alfa) [alfa, typ] = [v, 0]
      if (alfa >= beta) {
        typ = 1
        this.zapametaj(m, hlbka, ply)
        break
      }
    }
    this.cesta.length -= 2
    if (!bolo) return sach ? -MAT + ply : 0
    this.uloz(hlbka, naj, typ, najTah, ply, h1, h2)
    return naj
  }
  private okno(hlbka: number, alfa: number, beta: number, ply: number): number {
    const v = -this.naraz(hlbka - 1, -alfa - 1, -alfa, ply + 1)
    return v > alfa && v < beta ? -this.naraz(hlbka - 1, -beta, -alfa, ply + 1) : v
  }

  /** Vrch stromu: po každom ťahu sa vzdá slova. */
  *hladaj(hlbka: number, alfa: number, beta: number, ply: number, bezNuly = false): Generator<undefined, number, void> {
    if (hlbka <= NARAZ) return this.naraz(hlbka, alfa, beta, ply)
    const s = this.s
    const sach = s.sach()
    if (sach) hlbka++
    const [h1, h2] = s.odtlacok()
    const zname = ply === 0 ? undefined : this.zname(hlbka, alfa, beta, ply, h1, h2)
    if (zname !== undefined) return zname
    // Keď je pozícia dobrá aj po vynechanom ťahu, súper sa do nej nepustí.
    if (!sach && !bezNuly && ply > 0 && s.figuriek > 3 && beta < MAT - 100 && s.hodnota() >= beta) {
      const mimo = s.mimochodom
      this.cesta.push(h1, h2)
      s.naTahu = -s.naTahu as 1 | -1
      s.mimochodom = -1
      const v: number = -(yield* this.hladaj(hlbka - 3, -beta, -beta + 1, ply + 1, true))
      s.naTahu = -s.naTahu as 1 | -1
      s.mimochodom = mimo
      this.cesta.length -= 2
      if (v >= beta) return beta
    }
    const t = s.generuj(this.zasobnik[ply]!)
    const b = this.zorad(t, ply, this.kluce[h1 & (VELKOST - 1)] === h2 ? this.tahy[h1 & (VELKOST - 1)]! : 0)
    let [naj, najTah, typ, bolo] = [-MAT, 0, 2, 0]
    this.cesta.push(h1, h2)
    for (let i = 0; i < t.length; i++) {
      const m = this.vyber(t, b, i)
      const tichy = !s.d[kam(m)] && !premena(m)
      if (!s.urob(m)) continue
      let v: number
      if (bolo === 0) v = -(yield* this.hladaj(hlbka - 1, -beta, -alfa, ply + 1))
      else {
        // Neskoré tiché ťahy najprv plytšie; keď prekvapia, prepočítajú sa celé.
        const menej = tichy && bolo > 5 && !sach ? 2 : 1
        v = -(yield* this.hladaj(hlbka - menej, -alfa - 1, -alfa, ply + 1))
        if (v > alfa && (menej > 1 || v < beta)) v = -(yield* this.hladaj(hlbka - 1, -beta, -alfa, ply + 1))
      }
      bolo++
      s.vrat()
      yield
      if (v > naj) [naj, najTah] = [v, m]
      if (v > alfa) [alfa, typ] = [v, 0]
      if (alfa >= beta) {
        typ = 1
        this.zapametaj(m, hlbka, ply)
        break
      }
    }
    this.cesta.length -= 2
    if (bolo === 0) return sach ? -MAT + ply : 0
    this.uloz(hlbka, naj, typ, najTah, ply, h1, h2)
    if (ply === 0) this.najTah = najTah
    return naj
  }
  /** Každý ťah z koreňa zvlášť, aby sa dalo vybrať aj o niečo horšie. */
  *vsetky(hlbka: number): Generator<undefined, { t: Tah; v: number }[], void> {
    const von: { t: Tah; v: number }[] = []
    for (const t of this.s.tahy()) {
      this.s.urob(t)
      von.push({ t, v: hlbka === 0 ? -this.s.hodnota() : -this.naraz(hlbka, -MAT, MAT, 1) })
      this.s.vrat()
      yield
    }
    return von
  }
}

export type Uroven = 'lahka' | 'stredna' | 'tazka'
/** Koľko ms smie premýšľať. */
export const CAS: Readonly<Record<Uroven, number>> = { lahka: 300, stredna: 700, tazka: 1800 }

export function* najdiTah(tahyDoteraz: readonly Tah[], uroven: Uroven, r: Nahoda): Hladanie<Tah> {
  const s = new Sach()
  const cesta: number[] = []
  for (const t of tahyDoteraz) {
    cesta.push(...s.odtlacok())
    s.urob(t)
  }
  const h = new Hladac(s, cesta)
  if (uroven !== 'tazka') {
    const lahky = uroven === 'lahka'
    const v = yield* h.vsetky(lahky ? 0 : 1)
    const mat = v.find((x) => x.v > MAT - 100)
    // Začiatočník občas ťahá, čo ho napadne, a ani ponúknutý mat si vždy nevšimne.
    if (mat && (!lahky || r() < 0.5)) return mat.t
    if (lahky && r() < 0.22) return v[cele(v.length, r)]!.t
    const sum = lahky ? 130 : 36
    return v.map((x) => ({ t: x.t, v: x.v + (r() - 0.5) * 2 * sum })).reduce((a, b) => (b.v > a.v ? b : a)).t
  }
  // Prvé ťahy nech nie sú stále rovnaké; na kraj dosky sa však nezačína.
  if (tahyDoteraz.length < 4) {
    const v = yield* h.vsetky(2)
    const naj = Math.max(...v.map((x) => x.v))
    const dobre = v.filter((x) => x.v >= naj - 18 && Math.abs(s.d[odkial(x.t)]!) !== KRAL && (kam(x.t) & 7) % 7 !== 0)
    if (dobre.length > 0) return dobre[cele(dobre.length, r)]!.t
  }
  let najlepsi: Tah = 0
  for (let hlbka = 1; hlbka <= 12; hlbka++) {
    const v = yield* h.hladaj(Math.max(hlbka, NARAZ + 1), -MAT, MAT, 0)
    najlepsi = h.najTah
    yield najlepsi
    if (Math.abs(v) > MAT - 100) break
  }
  return najlepsi
}
