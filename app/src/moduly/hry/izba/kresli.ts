// SPDX-License-Identifier: MPL-2.0
// Kreslenie izby bod po bode. Každý kus nábytku sa raz premietne na obrázok, ktorý si pri každom bode pamätá farbu, normálu
// a hĺbku; izba sa z nich skladá podľa hĺbky, preto nikdy nezáleží na poradí. Svetlo sa počíta až na hotovej izbe: mäkký
// tieň od svetla miestnosti, slnko cez okno, lampy a zatienené kúty. Počíta sa v hrubšej mriežke a dohladí podľa hrán.

import { povrch } from './materialy'
import { CO, hlbka, naX, naY, OKO, type Otocenie, otoc, otocSmer, R2, SI, SLNKO, SVETLO } from './pohlad'
import { NA_VRCHOL, type Siet } from './siet'

const { abs, ceil, exp, floor, max, min, round, sqrt } = Math
const PRAZDNO = -1e9

// ─────────── normály ───────────

/** Normála ako 14-bitové číslo (osemsten rozložený do štvorca); 15. bit hovorí, že bod svieti sám. */
const SVIETI = 1 << 14
const NX = new Float32Array(SVIETI)
const NY = new Float32Array(SVIETI)
const NZ = new Float32Array(SVIETI)
for (let i = 0; i < SVIETI; i++) {
  let [x, y] = [((i & 127) / 127) * 2 - 1, ((i >> 7) / 127) * 2 - 1]
  const z = 1 - abs(x) - abs(y)
  if (z < 0) [x, y] = [(1 - abs(y)) * (x < 0 ? -1 : 1), (1 - abs(x)) * (y < 0 ? -1 : 1)]
  const h = Math.hypot(x, y, z)
  NX[i] = x / h
  NY[i] = y / h
  NZ[i] = z / h
}
function kodNormaly(x: number, y: number, z: number, sum: number): number {
  const s = abs(x) + abs(y) + abs(z)
  let [u, v] = [x / s, y / s]
  if (z < 0) [u, v] = [(1 - abs(v)) * (u < 0 ? -1 : 1), (1 - abs(u)) * (v < 0 ? -1 : 1)]
  return min(127, max(0, floor((u * 0.5 + 0.5) * 127 + sum))) | (min(127, max(0, floor((v * 0.5 + 0.5) * 127 + sum))) << 7)
}
const ROZPTYL = [0.1, 0.6, 0.22, 0.72, 0.85, 0.35, 0.97, 0.47, 0.28, 0.78, 0.16, 0.66, 0.9, 0.4, 0.91, 0.53]

// ─────────── obrázok kusu ───────────

export interface Sprajt {
  readonly w: number
  readonly h: number
  /** Ľavý horný roh oproti premietnutému rohu kusa. */
  readonly x: number
  readonly y: number
  readonly farba: Uint32Array
  readonly normala: Uint16Array
  readonly hlbka: Float32Array
}
/** Siete natočené na miesto; w a d sú rozmery pôdorysu pred otočením. */
export function natoc(s: Siet, r: Otocenie, w: number, d: number): { readonly b: Float32Array; readonly n: Float32Array } {
  const N = s.v.length / NA_VRCHOL
  const b = new Float32Array(N * 3)
  const n = new Float32Array(N * 3)
  for (let i = 0; i < N; i++) {
    const o = i * NA_VRCHOL
    const [p, q] = otoc(s.v[o]!, s.v[o + 1]!, r, w, d)
    const [u, v] = otocSmer(s.v[o + 3]!, s.v[o + 4]!, r)
    b[i * 3] = p
    b[i * 3 + 1] = q
    b[i * 3 + 2] = s.v[o + 2]!
    n[i * 3] = u
    n[i * 3 + 1] = v
    n[i * 3 + 2] = s.v[o + 5]!
  }
  return { b, n }
}
/** Vyplní trojuholníky podľa hĺbky. `kto` dostane číslo trojuholníka, ktorý bod naozaj vidno. */
export function vypln(X: Float32Array, Y: Float32Array, Z: Float32Array, t: readonly number[], vidno: Uint8Array | undefined, w: number, h: number, Zb: Float32Array, kto?: Int32Array) {
  for (let k = 0; k < t.length; k += 4) {
    if (vidno && !vidno[k >> 2]) continue
    const [a, b, c] = [t[k]!, t[k + 1]!, t[k + 2]!]
    const [x1, y1, x2, y2, x3, y3] = [X[a]!, Y[a]!, X[b]!, Y[b]!, X[c]!, Y[c]!]
    const pl = (x2 - x1) * (y3 - y1) - (x3 - x1) * (y2 - y1)
    if (abs(pl) < 1e-7) continue
    const [lx, hx, ly, hy] = [max(0, ceil(min(x1, x2, x3) - 0.5)), min(w - 1, floor(max(x1, x2, x3) - 0.5)), max(0, ceil(min(y1, y2, y3) - 0.5)), min(h - 1, floor(max(y1, y2, y3) - 0.5))]
    if (lx > hx || ly > hy) continue
    const q = 1 / pl
    const [z1, z2, z3] = [Z[a]!, Z[b]!, Z[c]!]
    // Podiely vrcholov sú v rovine priame, preto stačí pripočítavať.
    const [bx, cx, by, cy] = [(y3 - y1) * q, (y1 - y2) * q, (x1 - x3) * q, (x2 - x1) * q]
    const zx = bx * (z2 - z1) + cx * (z3 - z1)
    for (let y = ly; y <= hy; y++) {
      const [px, py] = [lx + 0.5 - x1, y + 0.5 - y1]
      let v2 = px * bx + py * by
      let v3 = px * cx + py * cy
      let z = z1 + v2 * (z2 - z1) + v3 * (z3 - z1)
      for (let o = y * w + lx, e = y * w + hx; o <= e; o++, v2 += bx, v3 += cx, z += zx) {
        if (v2 >= -1e-5 && v3 >= -1e-5 && v2 + v3 <= 1.00001 && z > Zb[o]!) {
          Zb[o] = z
          if (kto) kto[o] = k
        }
      }
    }
  }
}

/** Kus nábytku v mierke `m` bodov na centimeter; `vyrez` je časť obrázka, ktorú treba (priblížená izba). */
export function* premietniPo(s: Siet, r: Otocenie, w: number, d: number, m: number, noc: boolean, vyrez: Obdlznik = [-1e6, -1e6, 1e6, 1e6]): Generator<undefined, Sprajt> {
  const { b, n } = natoc(s, r, w, d)
  const N = b.length / 3
  const [X, Y, Z] = [new Float32Array(N), new Float32Array(N), new Float32Array(N)]
  let [x0, x1, y0, y1] = [1e9, -1e9, 1e9, -1e9]
  for (let i = 0; i < N; i++) {
    const [p, q, z] = [b[i * 3]!, b[i * 3 + 1]!, b[i * 3 + 2]!]
    const [x, y] = [naX(p, q) * m, naY(p, q, z) * m]
    X[i] = x
    Y[i] = y
    Z[i] = hlbka(p, q, z)
    x0 = min(x0, x)
    x1 = max(x1, x)
    y0 = min(y0, y)
    y1 = max(y1, y)
  }
  const [ox, oy] = [max(vyrez[0], floor(x0) - 1), max(vyrez[1], floor(y0) - 1)]
  const [W, H] = [max(1, min(vyrez[2], ceil(x1)) - ox + 1), max(1, min(vyrez[3], ceil(y1)) - oy + 1)]
  for (let i = 0; i < N; i++) {
    X[i] = X[i]! - ox
    Y[i] = Y[i]! - oy
  }
  const T = s.t
  const vidno = new Uint8Array(T.length / 4)
  for (let k = 0; k < T.length; k += 4) {
    let c = 0
    for (let j = 0; j < 3; j++) {
      const o = T[k + j]! * 3
      c += n[o]! * OKO[0] + n[o + 1]! * OKO[1] + n[o + 2]! * OKO[2]
    }
    const l = s.latky[T[k + 3]!]!
    vidno[k >> 2] = c > -0.25 || l.d === 'list' || l.obe ? 1 : 0
  }
  const Zb = new Float32Array(W * H).fill(PRAZDNO)
  const kto = new Int32Array(W * H)
  vypln(X, Y, Z, T, vidno, W, H, Zb, kto)
  const farba = new Uint32Array(W * H)
  const normala = new Uint16Array(W * H)
  const V = s.v
  for (let y = 0, o = 0; y < H; y++) {
    if (y % 24 === 23) yield
    for (let x = 0; x < W; x++, o++) {
      if (Zb[o] === PRAZDNO) continue
      const k = kto[o]!
      const [i1, i2, i3] = [T[k]!, T[k + 1]!, T[k + 2]!]
      const [xa, ya, xb, yb, xc, yc] = [X[i1]!, Y[i1]!, X[i2]!, Y[i2]!, X[i3]!, Y[i3]!]
      const q = 1 / ((xb - xa) * (yc - ya) - (xc - xa) * (yb - ya))
      const [px, py] = [x + 0.5 - xa, y + 0.5 - ya]
      const v2 = (px * (yc - ya) - py * (xc - xa)) * q
      const v3 = (py * (xb - xa) - px * (yb - ya)) * q
      const v1 = 1 - v2 - v3
      let nx = n[i1 * 3]! * v1 + n[i2 * 3]! * v2 + n[i3 * 3]! * v3
      let ny = n[i1 * 3 + 1]! * v1 + n[i2 * 3 + 1]! * v2 + n[i3 * 3 + 1]! * v3
      let nz = n[i1 * 3 + 2]! * v1 + n[i2 * 3 + 2]! * v2 + n[i3 * 3 + 2]! * v3
      let g = 1 / (sqrt(nx * nx + ny * ny + nz * nz) || 1)
      // List vidno z oboch strán.
      if (nx * OKO[0] + ny * OKO[1] + nz * OKO[2] < 0) g = -g
      nx *= g
      ny *= g
      nz *= g
      const [a, b2, c] = [i1 * NA_VRCHOL + 6, i2 * NA_VRCHOL + 6, i3 * NA_VRCHOL + 6]
      const l = s.latky[T[k + 3]!]!
      const u = V[a + 3]! * v1 + V[b2 + 3]! * v2 + V[c + 3]! * v3
      const w4 = V[a + 4]! * v1 + V[b2 + 4]! * v2 + V[c + 4]! * v3
      farba[o] = povrch(l, V[a]! * v1 + V[b2]! * v2 + V[c]! * v3, V[a + 1]! * v1 + V[b2 + 1]! * v2 + V[c + 1]! * v3, V[a + 2]! * v1 + V[b2 + 2]! * v2 + V[c + 2]! * v3, nx, ny, nz, u, w4, m, noc)
      normala[o] = kodNormaly(nx, ny, nz, ROZPTYL[((y & 3) << 2) | (x & 3)]!) | (l.d === 'svetlo' || l.d === 'vyhlad' || (l.d === 'obrazovka' && l.n) ? SVIETI : 0)
    }
  }
  return { w: W, h: H, x: ox, y: oy, farba, normala, hlbka: Zb }
}

/** Dobehne celý výpočet po kúskoch naraz. */
export function naraz<T>(g: Generator<undefined, T>): T {
  for (;;) {
    const k = g.next()
    if (k.done) return k.value
  }
}
export const premietni = (...a: Parameters<typeof premietniPo>): Sprajt => naraz(premietniPo(...a))

// ─────────── tiene ───────────

/** Strana políčka tieňovej mapy v centimetroch. */
const TM = 2
export interface Tien {
  readonly w: number
  readonly h: number
  readonly x: number
  readonly y: number
  readonly vyska: Float32Array
}
export interface Tiene {
  readonly svetlo: Tien
  readonly slnko: Tien
  readonly zhora: Tien
}
type Smer = readonly [number, number, number]
const ZHORA: Smer = [0, 0, 1]
/** Kam na podlahu padne tieň bodu: [x, y] − výška × smer. */
function tien(b: Float32Array, t: readonly number[], s: Smer): Tien {
  const N = b.length / 3
  const [X, Y, Z] = [new Float32Array(N), new Float32Array(N), new Float32Array(N)]
  let [x0, x1, y0, y1] = [1e9, -1e9, 1e9, -1e9]
  for (let i = 0; i < N; i++) {
    const z = b[i * 3 + 2]!
    const [x, y] = [(b[i * 3]! - (z * s[0]) / s[2]) / TM, (b[i * 3 + 1]! - (z * s[1]) / s[2]) / TM]
    X[i] = x
    Y[i] = y
    Z[i] = z
    x0 = min(x0, x)
    x1 = max(x1, x)
    y0 = min(y0, y)
    y1 = max(y1, y)
  }
  const [ox, oy] = [floor(x0), floor(y0)]
  const [W, H] = [max(1, ceil(x1) - ox), max(1, ceil(y1) - oy)]
  for (let i = 0; i < N; i++) {
    X[i] = X[i]! - ox
    Y[i] = Y[i]! - oy
  }
  const vyska = new Float32Array(W * H).fill(PRAZDNO)
  vypln(X, Y, Z, t, undefined, W, H, vyska)
  return { w: W, h: H, x: ox, y: oy, vyska }
}
export function tiene(s: Siet, r: Otocenie, w: number, d: number): Tiene {
  const { b } = natoc(s, r, w, d)
  return { svetlo: tien(b, s.t, SVETLO), slnko: tien(b, s.t, SLNKO), zhora: tien(b, s.t, ZHORA) }
}

/** Mapa najvyšších bodov celej izby pre jeden smer svetla. */
class Mapa {
  readonly w: number
  readonly h: number
  readonly x: number
  readonly y: number
  readonly v: Float32Array
  /** O koľko sa tieň posunie na centimeter výšky. */
  readonly px: number
  readonly py: number
  constructor(
    readonly s: Smer,
    sirka: number,
    hlbkaIzby: number,
    vyska: number,
  ) {
    this.px = s[0] / s[2]
    this.py = s[1] / s[2]
    const [p, q] = [-vyska * this.px, -vyska * this.py]
    this.x = floor(min(0, p) / TM) - 4
    this.y = floor(min(0, q) / TM) - 4
    this.w = ceil((sirka + max(0, p)) / TM) + 4 - this.x
    this.h = ceil((hlbkaIzby + max(0, q)) / TM) + 4 - this.y
    this.v = new Float32Array(this.w * this.h)
  }
  pridaj(t: Tien, a: number, b: number, z: number) {
    const ox = round((a - (z * this.s[0]) / this.s[2]) / TM) + t.x - this.x
    const oy = round((b - (z * this.s[1]) / this.s[2]) / TM) + t.y - this.y
    for (let y = max(0, -oy); y < min(t.h, this.h - oy); y++) {
      for (let x = max(0, -ox), o = y * t.w + x, q = (oy + y) * this.w + ox + x; x < min(t.w, this.w - ox); x++, o++, q++) {
        const h = t.vyska[o]! + z
        if (h > this.v[q]!) this.v[q] = h
      }
    }
  }
  /** Najvyšší bod nad miestom v mape (v políčkach). */
  na(x: number, y: number): number {
    const i = floor(x) - this.x
    const j = floor(y) - this.y
    return i < 0 || j < 0 || i >= this.w || j >= this.h ? 0 : this.v[j * this.w + i]!
  }
}

/** Kotúč vzoriek na mäkký tieň v šestnástich natočeniach, aby susedné body nemali ten istý vzor. */
const VT = 10
const KX = new Float32Array(16 * VT)
const KY = new Float32Array(16 * VT)
for (let o = 0; o < 16 * VT; o++) {
  const i = o % VT
  const u = i * 2.4 + (floor(o / VT) * Math.PI) / 8
  KX[o] = Math.cos(u) * sqrt((i + 0.5) / VT)
  KY[o] = Math.sin(u) * sqrt((i + 0.5) / VT)
}
/** Koľko svetla sa dostane na miesto: 1 všetko, 0 nič. Čím ďalej je prekážka, tým mäkší okraj. */
function presvit(m: Mapa, a: number, b: number, z: number, mäkkost: number, otocka: number): number {
  const x = (a - z * m.px) / TM
  const y = (b - z * m.py) / TM
  let vzd = 0
  let n = 0
  for (let i = 0; i < VT; i += 2) {
    const h = m.na(x + KX[i]! * 4.5, y + KY[i]! * 4.5) - z
    if (h > 1.5) ((vzd += h), n++)
  }
  if (!n) return m.na(x, y) > z + 1.5 ? 0.4 : 1
  const r = min(7, 0.9 + (vzd / n) * mäkkost)
  let svetlo = 0
  for (let i = otocka * VT, e = i + VT; i < e; i++) if (m.na(x + KX[i]! * r, y + KY[i]! * r) <= z + 1.5) svetlo++
  return svetlo / VT
}

// ─────────── celá izba ───────────

export interface Kus {
  /** Číslo do `Platno.kto`; 0 je izba. */
  readonly cislo: number
  readonly sprajt: Sprajt
  readonly tiene?: Tiene | undefined
  readonly a: number
  readonly b: number
  readonly z: number
  /** Či svieti (lampa); výhľad z okna svieti vždy. */
  readonly svieti?: boolean
}
export interface Lampa {
  readonly a: number
  readonly b: number
  readonly z: number
  readonly sila: number
  /** Polomer svetla v cm. */
  readonly r: number
  /** Tienidlo: koľko svetla prejde do strán (1 = holá žiarovka). */
  readonly bok: number
  readonly farba: readonly [number, number, number]
}
export interface Okno {
  /** Stena: pravá má b = 0, ľavá a = 0. */
  readonly lava: boolean
  readonly u0: number
  readonly u1: number
  readonly z0: number
  readonly z1: number
}
export interface Scena {
  readonly sirka: number
  readonly dlzka: number
  readonly vyska: number
  readonly kusy: readonly Kus[]
  readonly lampy: readonly Lampa[]
  readonly okna: readonly Okno[]
  readonly noc: boolean
}
/** Mierka a miesto zadného rohu podlahy v bodoch plátna. */
export interface Pohlad {
  readonly m: number
  readonly x0: number
  readonly y0: number
}

/** Časť plátna [x od, y od, x do, y do], koniec už do nej nepatrí. */
export type Obdlznik = readonly [number, number, number, number]

/** Plátno izby s pamäťou na farby, normály a hĺbku. `K` bodov plátna pripadá na jeden bod svetla. */
export class Platno {
  readonly farba: Uint32Array
  readonly normala: Uint16Array
  readonly hlbka: Float32Array
  /** Číslo kusa pod bodom (1 je prvý), 0 je izba. */
  readonly kto: Uint8Array
  readonly obraz: ImageData
  private readonly sw: number
  private readonly sh: number
  /** Svetlo v hrubej mriežke: zatienenie, tieň a tri farby pridaného svetla. */
  private readonly sv: Float32Array
  private readonly hrube: Float32Array
  private readonly kuty: Float32Array
  private readonly tienS: Float32Array
  private readonly jasy: Uint8Array
  private readonly pred: Uint32Array
  private readonly out: Uint32Array
  private mapy!: readonly [Mapa, Mapa, Mapa]
  private vzorky: Vzorky | undefined
  constructor(
    readonly w: number,
    readonly h: number,
    readonly K: number,
  ) {
    const n = w * h
    this.farba = new Uint32Array(n)
    this.normala = new Uint16Array(n)
    this.hlbka = new Float32Array(n)
    this.kto = new Uint8Array(n)
    this.obraz = new ImageData(w, h)
    this.sw = ceil(w / K) + 1
    this.sh = ceil(h / K) + 1
    const m = this.sw * this.sh
    this.sv = new Float32Array(m * 5)
    this.hrube = new Float32Array(m)
    this.kuty = new Float32Array(m)
    this.tienS = new Float32Array(m)
    this.jasy = new Uint8Array(n)
    this.pred = new Uint32Array(n)
    this.out = new Uint32Array(this.obraz.data.buffer)
  }

  /** Namaľuje scénu po kúskoch, aby sa medzi nimi mohla stránka pohnúť. `oblast` je časť plátna, ktorej sa zmena týka. */
  *maluj(p: Pohlad, pozadie: Sprajt | undefined, s: Scena, oblast: Obdlznik = [0, 0, this.w, this.h]): Generator<undefined, void> {
    const { K, sw, sh } = this
    const [i0, j0, i1, j1] = [max(0, floor(oblast[0] / K)), max(0, floor(oblast[1] / K)), min(sw, ceil(oblast[2] / K)), min(sh, ceil(oblast[3] / K))]
    const o: Obdlznik = [i0 * K, j0 * K, min(this.w, i1 * K), min(this.h, j1 * K)]
    if (o[2] <= o[0] || o[3] <= o[1]) return
    this.poskladaj(p, pozadie, s.kusy, o)
    yield
    this.pripravSvetlo(p, s, [i0, j0, i1, j1])
    yield
    for (let j = j0; j < j1; j += 20) {
      this.osvetli(p, s, [i0, j, i1, min(j1, j + 20)])
      yield
    }
    this.zjemni([i0, j0, i1, j1])
    yield
    for (let y = o[1]; y < o[3]; y += 60) {
      this.zafarbi(s.noc, [o[0], y, o[2], min(o[3], y + 60)])
      yield
    }
    this.vyhlad(o)
  }

  /** Poskladá izbu podľa hĺbky. */
  private poskladaj(p: Pohlad, pozadie: Sprajt | undefined, kusy: readonly Kus[], o: Obdlznik) {
    for (let y = o[1]; y < o[3]; y++) {
      const [a, b] = [y * this.w + o[0], y * this.w + o[2]]
      this.farba.fill(0, a, b)
      this.normala.fill(0, a, b)
      this.hlbka.fill(PRAZDNO, a, b)
      this.kto.fill(0, a, b)
    }
    if (pozadie) this.poloz(p, { cislo: 0, sprajt: pozadie, a: 0, b: 0, z: 0 }, o)
    for (const k of kusy) this.poloz(p, k, o)
  }
  private poloz(p: Pohlad, k: Kus, obl: Obdlznik) {
    const s = k.sprajt
    const ox = round(p.x0 + naX(k.a, k.b) * p.m) + s.x
    const oy = round(p.y0 + naY(k.a, k.b, k.z) * p.m) + s.y
    // Miesto sa zaokrúhli na celý bod; o toľko je kus bližšie, aby z neho stena ani zem nevykukla.
    const dz = hlbka(k.a, k.b, k.z) + (k.cislo ? 0.7 / p.m : 0)
    const { farba, normala, hlbka: H, kto, w } = this
    const od = max(0, obl[0] - ox)
    const po = min(s.w, obl[2] - ox)
    for (let y = max(0, obl[1] - oy); y < min(s.h, obl[3] - oy); y++) {
      for (let x = od, o = y * s.w + x, q = (oy + y) * w + ox + x; x < po; x++, o++, q++) {
        const d = s.hlbka[o]! + dz
        if (d > H[q]! && s.hlbka[o] !== PRAZDNO) {
          H[q] = d
          farba[q] = s.farba[o]!
          const n = s.normala[o]!
          normala[q] = k.svieti === false ? n & (SVIETI - 1) : n
          kto[q] = k.cislo
        }
      }
    }
  }

  private pripravSvetlo(p: Pohlad, s: Scena, [i0, j0, i1, j1]: Obdlznik) {
    const { sw, K, w, h, hlbka: H, hrube } = this
    const [mapaSvetla, mapaSlnka, mapaZhora] = [SVETLO, SLNKO, ZHORA].map((x) => new Mapa(x, s.sirka, s.dlzka, s.vyska)) as [Mapa, Mapa, Mapa]
    for (const k of s.kusy) {
      if (!k.tiene) continue
      mapaSvetla.pridaj(k.tiene.svetlo, k.a, k.b, k.z)
      if (s.okna.length > 0) mapaSlnka.pridaj(k.tiene.slnko, k.a, k.b, k.z)
      // Lampa si sama netieni.
      if (k.svieti === undefined && s.lampy.length > 0) mapaZhora.pridaj(k.tiene.zhora, k.a, k.b, k.z)
    }
    this.mapy = [mapaSvetla, mapaSlnka, mapaZhora]
    const pol = K >> 1
    for (let j = j0; j < j1; j++) for (let i = i0, o = j * sw + i0, r = min(h - 1, j * K + pol) * w; i < i1; i++, o++) hrube[o] = H[r + min(w - 1, i * K + pol)]!
    if (this.vzorky?.m !== p.m / K) this.vzorky = new Vzorky(p.m / K)
  }

  /** Spočíta svetlo v hrubej mriežke: zatienenie kútov, svetlo miestnosti, slnko a lampy. */
  private osvetli(p: Pohlad, s: Scena, [i0, j0, i1, j1]: Obdlznik) {
    const { sw, sh, sv, K, w, h, normala, hrube, kuty, tienS } = this
    const [mapaSvetla, mapaSlnka, mapaZhora] = this.mapy
    const vzorky = this.vzorky!
    const im = 1 / p.m
    const pol = K >> 1
    for (let j = j0; j < j1; j++) {
      const py = min(h - 1, j * K + pol)
      for (let i = i0, o = j * sw + i0; i < i1; i++, o++) {
        const d = hrube[o]!
        const q5 = o * 5
        kuty[o] = 1
        tienS[o] = 1
        sv[q5] = 1
        sv[q5 + 1] = 1
        sv[q5 + 2] = sv[q5 + 3] = sv[q5 + 4] = 0
        if (d === PRAZDNO) continue
        const px = min(w - 1, i * K + pol)
        const x = (px + 0.5 - p.x0) * im
        const y = (py + 0.5 - p.y0) * im
        const q = y * SI + d * CO
        const a = (q + x) * R2
        const b = (q - x) * R2
        const z = d * SI - y * CO
        const n = normala[py * w + px]! & (SVIETI - 1)
        const nx = NX[n]!
        const ny = NY[n]!
        const nz = NZ[n]!
        const rozp = ((i & 3) * 4 + (j & 3) * 7) & 15
        // Zatienenie kútov: koľko okolitých bodov v smere normály je za niečím bližším.
        const T = vzorky.pre(n, rozp)
        let kut = 0
        for (let e = 0; e < VZ * 3; e += 3) {
          const sx = i + T[e]!
          const sy = j + T[e + 1]!
          if (sx < 0 || sy < 0 || sx >= sw || sy >= sh) continue
          const roz = hrube[sy * sw + sx]! - d - T[e + 2]!
          if (roz > 0.8) kut += roz < 34 ? 1 : max(0, 1 - (roz - 34) / 30)
        }
        kuty[o] = 1 - kut / VZ
        // Svetlo miestnosti.
        const oa = a + nx * 2
        const ob = b + ny * 2
        const oz = z + nz * 2
        tienS[o] = nx * SVETLO[0] + ny * SVETLO[1] + nz * SVETLO[2] > 0.02 ? presvit(mapaSvetla, oa, ob, oz, 0.055, rozp) : 0
        let lr = 0
        let lg = 0
        let lb = 0
        // Slnko alebo mesiac cez okno.
        const ns = nx * SLNKO[0] + ny * SLNKO[1] + nz * SLNKO[2]
        if (ns > 0.05 && s.okna.length > 0) {
          const ta = -a / SLNKO[0]
          const tb = -b / SLNKO[1]
          const t = min(ta, tb)
          const u = ta < tb ? b + t * SLNKO[1] : a + t * SLNKO[0]
          const v = z + t * SLNKO[2]
          let pas = 0
          for (const k of s.okna) {
            if (k.lava !== ta < tb) continue
            const okraj = 1.2 + t * 0.012
            const vn = min(u - k.u0, k.u1 - u, v - k.z0, k.z1 - v)
            if (vn < -okraj) continue
            const prieca = min(abs(u - (k.u0 + k.u1) / 2) - 2.6, abs(v - (k.z0 + (k.z1 - k.z0) * 0.68)) - 2)
            pas = max(pas, min(1, max(0, min(vn, prieca) / okraj / 2 + 0.5)))
          }
          if (pas > 0) {
            const sila = pas * presvit(mapaSlnka, oa, ob, oz, 0.03, rozp) * ns
            if (s.noc) ((lr += sila * 0.12), (lg += sila * 0.17), (lb += sila * 0.34))
            else ((lr += sila * 2.1), (lg += sila * 1.62), (lb += sila * 0.96))
          }
        }
        for (const l of s.lampy) {
          const da = l.a - a
          const db = l.b - b
          const dz = l.z - z
          const v2 = da * da + db * db + dz * dz
          if (v2 > l.r * l.r) continue
          const v = sqrt(v2) || 1
          const nl = (nx * da + ny * db + nz * dz) / v
          const utlm = (1 - v / l.r) * (1 - v / l.r)
          // Odrazené svetlo vyplní aj to, kam lampa priamo nesvieti.
          let sila = 0.3 * utlm
          if (nl > 0) {
            const kuzel = l.bok + (1 - l.bok) * min(1, max(0, (abs(dz) / v - 0.5) / 0.22))
            sila += ((nl * 0.8 + 0.2) * utlm * kuzel * tienLampy(mapaZhora, a, b, z, nx, ny, nz, l)) / (0.3 + v2 / 36000)
          }
          // Tesne pri lampe ostane svetlo teplé, nezleje sa do bielej.
          sila *= l.sila * 1.25
          sila /= 1 + sila / 2
          lr += sila * l.farba[0]
          lg += sila * l.farba[1]
          lb += sila * l.farba[2]
        }
        sv[q5 + 2] = lr
        sv[q5 + 3] = lg
        sv[q5 + 4] = lb
      }
    }
  }

  /** Zrno zo vzoriek sa vyhladí v okolí štyri krát štyri, nie cez hrany predmetov. */
  private zjemni([i0, j0, i1, j1]: Obdlznik) {
    const { sw, sh, sv, hrube, kuty, tienS } = this
    for (let j = j0; j < j1; j++) {
      for (let i = i0, o = j * sw + i0; i < i1; i++, o++) {
        const d = hrube[o]!
        if (d === PRAZDNO) continue
        let s1 = 0
        let s2 = 0
        let n = 0
        for (let y = max(0, j - 2); y < min(sh, j + 2); y++) {
          for (let x = max(0, i - 2); x < min(sw, i + 2); x++) {
            const q = y * sw + x
            if (abs(hrube[q]! - d) > 9) continue
            s1 += kuty[q]!
            s2 += tienS[q]!
            n++
          }
        }
        sv[o * 5] = s1 / n
        sv[o * 5 + 1] = s2 / n
      }
    }
  }

  /** Farba krát svetlo do obrázka. */
  private zafarbi(noc: boolean, obl: Obdlznik) {
    const { w, h, K, sw, sh, sv, farba, normala, hlbka: H, out } = this
    const [AR, AG, AB, KR, KG, KB] = tabulky(noc)
    const pol = K >> 1
    const k2 = pol + 0.5
    const [LT, LS] = noc ? [0.1, 0] : [0.65, 0.35]
    for (let y = obl[1]; y < obl[3]; y++) {
      const fy = max(0, (y + 0.5 - k2) / K)
      const j = min(sh - 2, floor(fy))
      const v = min(1, fy - j)
      const r0 = min(h - 1, j * K + pol) * w
      const r1 = min(h - 1, (j + 1) * K + pol) * w
      for (let x = obl[0], o = y * w + x; x < obl[2]; x++, o++) {
        const d = H[o]!
        if (d === PRAZDNO) {
          out[o] = 0
          continue
        }
        const c = farba[o]!
        const cr = c & 255
        const cg = (c >> 8) & 255
        const cb = (c >> 16) & 255
        const n0 = normala[o]!
        if (n0 & SVIETI) {
          out[o] = noc ? (0xff000000 | (jas(cb * 0.84) << 16) | (jas(cg * 1.0) << 8) | jas(cr * 1.1 + 14)) >>> 0 : (0xff000000 | (cb << 16) | (cg << 8) | cr) >>> 0
          continue
        }
        const fx = max(0, (x + 0.5 - k2) / K)
        const i = min(sw - 2, floor(fx))
        const u = min(1, fx - i)
        const x0 = min(w - 1, i * K + pol)
        const x1 = min(w - 1, (i + 1) * K + pol)
        // Štyri najbližšie body svetla; tie za hranou predmetu sa takmer nerátajú.
        const w0 = vaha(H[r0 + x0]! - d, normala[r0 + x0]!, n0) * ((1 - u) * (1 - v) + 0.002)
        const w1 = vaha(H[r0 + x1]! - d, normala[r0 + x1]!, n0) * (u * (1 - v) + 0.002)
        const w2 = vaha(H[r1 + x0]! - d, normala[r1 + x0]!, n0) * ((1 - u) * v + 0.002)
        const w3 = vaha(H[r1 + x1]! - d, normala[r1 + x1]!, n0) * (u * v + 0.002)
        const s = 1 / (w0 + w1 + w2 + w3)
        const q0 = (j * sw + i) * 5
        const q2 = q0 + sw * 5
        const ao = 0.28 + 0.72 * s * (sv[q0]! * w0 + sv[q0 + 5]! * w1 + sv[q2]! * w2 + sv[q2 + 5]! * w3)
        const ti = s * (sv[q0 + 1]! * w0 + sv[q0 + 6]! * w1 + sv[q2 + 1]! * w2 + sv[q2 + 6]! * w3)
        const lr = s * (sv[q0 + 2]! * w0 + sv[q0 + 7]! * w1 + sv[q2 + 2]! * w2 + sv[q2 + 7]! * w3)
        const lg = s * (sv[q0 + 3]! * w0 + sv[q0 + 8]! * w1 + sv[q2 + 3]! * w2 + sv[q2 + 8]! * w3)
        const lb = s * (sv[q0 + 4]! * w0 + sv[q0 + 9]! * w1 + sv[q2 + 4]! * w2 + sv[q2 + 9]! * w3)
        const tk = ti * (0.55 + 0.45 * ao)
        const lesk = (c >>> 24) * (LS + LT * ti + 0.3 * lr)
        const r = cr * sqrt(AR[n0]! * ao + KR[n0]! * tk + lr) + lesk
        const g = cg * sqrt(AG[n0]! * ao + KG[n0]! * tk + lg) + lesk * 0.97
        const b = cb * sqrt(AB[n0]! * ao + KB[n0]! * tk + lb) + lesk * 0.9
        out[o] = (0xff000000 | (jas(b) << 16) | (jas(g) << 8) | jas(r)) >>> 0
      }
    }
  }

  /** Vyhladenie schodíkov na hranách (obdoba FXAA): kde sa jas láme, bod sa zmieša so susedom naprieč hranou. */
  private vyhlad([x0, y0, x1, y1]: Obdlznik) {
    const { w, h, out: o, jasy: L, pred: zdroj } = this
    const n = w * h
    for (let y = max(0, y0 - 9); y < min(h, y1 + 9); y++) {
      for (let i = y * w + max(0, x0 - 9), e = y * w + min(w, x1 + 9); i < e; i++) {
        const c = o[i]!
        zdroj[i] = c
        L[i] = c === 0 ? 0 : 8 + ((((c & 255) * 77 + ((c >> 8) & 255) * 150 + ((c >> 16) & 255) * 29) >> 8) * 247) / 255
      }
    }
    for (let y = max(1, y0); y < min(h - 1, y1); y++) {
      for (let x = max(1, x0), i = y * w + x; x < min(w - 1, x1); x++, i++) {
        const m = L[i]!
        const a = L[i - w]!
        const b = L[i + w]!
        const c = L[i - 1]!
        const d = L[i + 1]!
        const hi = max(m, a, b, c, d)
        const roz = hi - min(m, a, b, c, d)
        if (roz < 14 || roz < hi * 0.11) continue
        const [e, f, g, j] = [L[i - w - 1]!, L[i - w + 1]!, L[i + w - 1]!, L[i + w + 1]!]
        const vod = abs(a + b - 2 * m) * 2 + abs(e + g - 2 * c) + abs(f + j - 2 * d) >= abs(c + d - 2 * m) * 2 + abs(e + f - 2 * a) + abs(g + j - 2 * b)
        const krok = vod ? w : 1
        const [g1, g2] = vod ? [abs(a - m), abs(b - m)] : [abs(c - m), abs(d - m)]
        const s = g1 >= g2 ? -krok : krok
        const grad = max(g1, g2) * 0.25
        const stred = (m + L[i + s]!) / 2
        // Po hrane na obe strany, kým neskončí: čím bližšie ku koncu, tým viac sa bod zmieša.
        const po = vod ? 1 : w
        let [p, q, lp, lq] = [0, 0, 0, 0]
        for (let t = 1; t < 9; t++) {
          const k = i - po * t
          if (k < w || k >= n - w) break
          p = t
          lp = (L[k]! + L[k + s]!) / 2 - stred
          if (abs(lp) >= grad) break
        }
        for (let t = 1; t < 9; t++) {
          const k = i + po * t
          if (k < w || k >= n - w) break
          q = t
          lq = (L[k]! + L[k + s]!) / 2 - stred
          if (abs(lq) >= grad) break
        }
        const blizsi = p < q ? lp : lq
        const hranou = blizsi < 0 === m - stred < 0 ? 0 : 0.5 - min(p, q) / (p + q || 1)
        const sub = min(1, abs((2 * (a + b + c + d) + e + f + g + j) / 12 - m) / roz)
        const t = max(hranou, sub * sub * (3 - 2 * sub) * (3 - 2 * sub) * sub * sub * 0.5)
        if (t < 0.02) continue
        const [v, z] = [zdroj[i]!, zdroj[i + s]!]
        if (v === 0) continue
        if (z === 0) {
          o[i] = ((v & 0xffffff) | (((1 - t) * 255) << 24)) >>> 0
          continue
        }
        const mix = (r: number) => (((v >>> r) & 255) * (1 - t) + ((z >>> r) & 255) * t) | 0
        o[i] = (0xff000000 | (mix(16) << 16) | (mix(8) << 8) | mix(0)) >>> 0
      }
    }
  }
}
/** Najjasnejšie miesta sa nezlejú do bielej. */
const JAS = new Uint8Array(1024)
for (let x = 0; x < 1024; x++) JAS[x] = x < 200 ? x : 255 - 55 * exp((200 - x) / 62)
const jas = (x: number): number => JAS[min(1023, x | 0)]!
function vaha(dh: number, n: number, n0: number): number {
  if (dh > 5 || dh < -5) return 0.0004 / (1 + min(1e6, abs(dh)))
  if (n === n0) return 1
  const m = n & (SVIETI - 1)
  const s = NX[m]! * NX[n0]! + NY[m]! * NY[n0]! + NZ[m]! * NZ[n0]!
  return s < 0.9 ? 0.02 + max(0, s) * 0.2 : 1
}

/** Vzorky na zatienenie kútov: pre každú normálu posun v mriežke svetla a v hĺbke; spočítajú sa, až keď ich treba. */
const VZ = 11
class Vzorky {
  private readonly tab: (Float32Array | undefined)[] = []
  /** `m` je koľko políčok mriežky má centimeter. */
  constructor(readonly m: number) {}
  pre(n: number, rozp: number): Float32Array {
    const t = this.tab[n * 16 + rozp]
    if (t) return t
    const [nx, ny, nz] = [NX[n]!, NY[n]!, NZ[n]!]
    const o = new Float32Array(VZ * 3)
    for (let e = 0; e < VZ; e++) {
      const u = e * 2.39996 + rozp * 0.3927
      const c = 1 - (e + 0.5) / VZ
      const g = sqrt(1 - c * c)
      const r = 26 * (0.25 + 0.75 * (((e * 7) % VZ) / VZ))
      const [vx, vy, vz] = [Math.cos(u) * g, Math.sin(u) * g, c]
      // Smer, ktorý by šiel do povrchu, sa preklopí na jeho viditeľnú stranu.
      const s = min(0, vx * nx + vy * ny + vz * nz) * 2
      const [a, b, z] = [nx * 1.2 + (vx - s * nx) * r, ny * 1.2 + (vy - s * ny) * r, nz * 1.2 + (vz - s * nz) * r]
      o[e * 3] = round(naX(a, b) * this.m)
      o[e * 3 + 1] = round(naY(a, b, z) * this.m)
      o[e * 3 + 2] = hlbka(a, b, z)
    }
    return (this.tab[n * 16 + rozp] = o)
  }
}

/** Lúč k lampe ponad najvyššie body izby; tesný prechod popri hrane dá mäkký okraj. */
function tienLampy(m: Mapa, a: number, b: number, z: number, nx: number, ny: number, nz: number, l: Lampa): number {
  const od = abs(nz) < 0.6 ? 9 : 3
  const x = a + nx * od
  const y = b + ny * od
  const v = z + nz * 3 + 1
  const dx = l.a - x
  const dy = l.b - y
  const dv = l.z - v
  const vzd = sqrt(dx * dx + dy * dy) || 1
  let vidno = 1
  for (let i = 0; i < 12; i++) {
    const t = (i + 0.4) / 12.4
    const nad = v + dv * t - m.na((x + dx * t) / TM, (y + dy * t) / TM)
    if (nad < 0) {
      const mäkko = 1 + nad / (1.5 + vzd * t * 0.16)
      if (mäkko < vidno) vidno = mäkko
      if (vidno <= 0) return 0
    }
  }
  return vidno
}

type Tabulky = readonly [Float32Array, Float32Array, Float32Array, Float32Array, Float32Array, Float32Array]
const TABULKY: Tabulky[] = []
/** Rozptýlené svetlo a svetlo miestnosti pre každú normálu. */
function tabulky(noc: boolean): Tabulky {
  const i = Number(noc)
  if (!TABULKY[i]) {
    const t = Array.from({ length: 6 }, () => new Float32Array(SVIETI))
    // Cez deň teplé svetlo a chladnejšie tiene, v noci tlmená modrá.
    const [hore, dole, kluc] = noc ? [[0.17, 0.2, 0.38], [0.12, 0.12, 0.22], [0.06, 0.075, 0.14]] : [[0.56, 0.58, 0.62], [0.42, 0.39, 0.38], [0.84, 0.76, 0.64]]
    for (let n = 0; n < SVIETI; n++) {
      const z = NZ[n]! * 0.5 + 0.5
      const bok = 1 + 0.08 * NY[n]! + 0.02 * NX[n]!
      const k = max(0, NX[n]! * SVETLO[0] + NY[n]! * SVETLO[1] + NZ[n]! * SVETLO[2])
      for (let c = 0; c < 3; c++) {
        t[c]![n] = (dole[c]! + (hore[c]! - dole[c]!) * z) * bok
        t[c + 3]![n] = kluc[c]! * k
      }
    }
    TABULKY[i] = t as unknown as Tabulky
  }
  return TABULKY[i]!
}
