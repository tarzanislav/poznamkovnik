// SPDX-License-Identifier: MPL-2.0
// Tvary nábytku: kváder so zaoblenými hranami, vankúš, točené a skladané telesá, rúrka, list a mäkké telo zvieratka. Každý
// tvar pridá do siete trojuholníky s hladkými normálami; rozmery sú v centimetroch. Kreslí ich kresli.ts.

export type RGB = readonly [number, number, number]
/** Z čoho je povrch; kreslia ho materialy.ts. */
export type Druh = 'farba' | 'drevo' | 'latka' | 'kov' | 'lesk' | 'list' | 'srst' | 'svetlo' | 'huna' | 'koberec' | 'obraz' | 'vyhlad' | 'zrkadlo' | 'kosik' | 'stena' | 'podlaha' | 'obrazovka' | 'kniha' | 'pletenie'
export interface Latka {
  readonly d: Druh
  readonly f: RGB
  /** Druhá farba: vzor, brucho zvieratka, okraj listu. */
  readonly g?: RGB
  /** Číslo vzoru alebo obrázka. */
  readonly n?: number
  /** Vidno ho z oboch strán (plátno stanu). */
  readonly obe?: true
  /** Koberec: polovica šírky a hĺbky, či je okrúhly. */
  readonly roz?: readonly [number, number, boolean?]
}
type V3 = readonly [number, number, number]
/** Prstenec skladaného telesa: polovica šírky, polovica hĺbky, zaoblenie rohov (−1 je elipsa), výška a posun stredu. */
export type Prstenec = readonly [hx: number, hy: number, r: number, z: number, ox?: number, oy?: number]
/** Úsečka s hrúbkou na koncoch; `m` je podiel druhej farby. */
export type Kapsula = readonly [x1: number, y1: number, z1: number, x2: number, y2: number, z2: number, r1: number, r2: number, m?: number]

/** Čísel na vrchol: miesto, normála, súradnice kresby (pred natočením kusa) a dve čísla pre materiál. */
export const NA_VRCHOL = 11
const { PI, abs, cos, hypot, max, min, sin } = Math

export class Siet {
  readonly v: number[] = []
  /** Trojuholníky po štyroch: tri vrcholy a materiál. */
  readonly t: number[] = []
  readonly latky: Latka[] = []
  private m: readonly number[] = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]
  private kus = 0
  private sklon = false

  private latka(l: Latka): number {
    const i = this.latky.indexOf(l)
    return i >= 0 ? i : this.latky.push(l) - 1
  }
  private vrchol(x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, v: number): number {
    const m = this.m
    return (
      this.v.push(
        m[0]! * x + m[1]! * y + m[2]! * z + m[3]!, m[4]! * x + m[5]! * y + m[6]! * z + m[7]!, m[8]! * x + m[9]! * y + m[10]! * z + m[11]!,
        m[0]! * nx + m[1]! * ny + m[2]! * nz, m[4]! * nx + m[5]! * ny + m[6]! * nz, m[8]! * nx + m[9]! * ny + m[10]! * nz,
        x, y, z, u, v,
      ) / NA_VRCHOL - 1
    )
  }
  private stvorec(a: number, b: number, c: number, d: number, l: number) {
    this.t.push(a, b, c, l, a, c, d, l)
  }

  /** Časť posunutá na [x, y, z] a natočená okolo osí x, y a z (v stupňoch). */
  tam(x: number, y: number, z: number, rx: number, ry: number, rz: number, f: () => void, k = 1): void {
    const [pred, sklon] = [this.m, this.sklon]
    const [a, b, c] = [rx, ry, rz].map((s) => (s * PI) / 180) as unknown as V3
    const [ca, sa, cb, sb, cc, sc] = [cos(a), sin(a), cos(b), sin(b), cos(c), sin(c)]
    const q = [cc * cb * k, (cc * sb * sa - sc * ca) * k, (cc * sb * ca + sc * sa) * k, x, sc * cb * k, (sc * sb * sa + cc * ca) * k, (sc * sb * ca - cc * sa) * k, y, -sb * k, cb * sa * k, cb * ca * k, z]
    this.m = [0, 1, 2].flatMap((r) => [0, 1, 2, 3].map((s) => pred[r * 4]! * q[s]! + pred[r * 4 + 1]! * q[4 + s]! + pred[r * 4 + 2]! * q[8 + s]! + (s === 3 ? pred[r * 4 + 3]! : 0)))
    this.sklon ||= rx !== 0 || ry !== 0
    f()
    this.m = pred
    this.sklon = sklon
  }

  /** Kváder so zaoblenými hranami. */
  kv(l: Latka, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, r = 0.7, k = 1): void {
    const mat = this.latka(l)
    const lo = [x0, y0, z0]
    const hi = [x1, y1, z1]
    const dl = [x1 - x0, y1 - y0, z1 - z0]
    const q = min(r, dl[0]! / 2.01, dl[1]! / 2.01, dl[2]! / 2.01)
    const u = ++this.kus
    const os = dl[0]! >= dl[1]! && dl[0]! >= dl[2]! ? 0 : dl[1]! >= dl[2]! ? 1 : 2
    const ciary = [0, 1, 2].map((i) => [...Array.from({ length: k + 1 }, (_, j) => lo[i]! + (q * j) / k), ...Array.from({ length: k + 1 }, (_, j) => hi[i]! - q + (q * j) / k)])
    for (let f = 0; f < 3; f++) {
      const [i, j] = [(f + 1) % 3, (f + 2) % 3] as const
      for (const s of [0, 1]) {
        if (f === 2 && s === 0 && !this.sklon) continue
        // Na čele dosky idú vlákna po dlhšej zo zvyšných strán.
        const vlakno = f !== os ? os : dl[i]! >= dl[j]! ? i : j
        const zac = this.v.length / NA_VRCHOL
        const n = ciary[i]!.length
        for (const b of ciary[j]!) {
          for (const a of ciary[i]!) {
            const p = [0, 0, 0]
            p[f] = s ? hi[f]! : lo[f]!
            p[i] = a
            p[j] = b
            const c = p.map((x, e) => max(lo[e]! + q, min(hi[e]! - q, x)))
            const d = p.map((x, e) => x - c[e]!)
            const h = hypot(d[0]!, d[1]!, d[2]!) || 1
            this.vrchol(c[0]! + (d[0]! / h) * q, c[1]! + (d[1]! / h) * q, c[2]! + (d[2]! / h) * q, d[0]! / h, d[1]! / h, d[2]! / h, u, vlakno)
          }
        }
        for (let b = 0; b < n - 1; b++) for (let a = 0; a < n - 1; a++) this.stvorec(zac + b * n + a, zac + b * n + a + 1, zac + (b + 1) * n + a + 1, zac + (b + 1) * n + a, mat)
      }
    }
  }

  /** Nafúknutý vankúš: `e` je hranatosť pôdorysu a `f` hranatosť boku (menej = hranatejší). */
  van(l: Latka, cx: number, cy: number, cz: number, hx: number, hy: number, hz: number, e = 0.35, f = 0.7, n = 20): void {
    const mat = this.latka(l)
    const u = ++this.kus
    const m = Math.round(n * 0.6)
    const mc = (x: number, w: number) => Math.sign(x) * abs(x) ** w
    const zac = this.v.length / NA_VRCHOL
    for (let j = 0; j <= m; j++) {
      const t = -PI / 2 + (PI * j) / m
      for (let i = 0; i <= n; i++) {
        // Body sa zhustia v rohoch, kde je najviac zaoblenia.
        const g = (i / n) * 2 * PI - PI + 0.16 * sin((i / n) * 8 * PI)
        const [ct, st, cg, sg] = [max(0, cos(t)), sin(t), cos(g), sin(g)]
        let [nx, ny, nz] = [(mc(ct, 2 - f) * mc(cg, 2 - e)) / hx, (mc(ct, 2 - f) * mc(sg, 2 - e)) / hy, mc(st, 2 - f) / hz]
        const h = hypot(nx, ny, nz) || 1
        ;[nx, ny, nz] = [nx / h, ny / h, nz / h]
        this.vrchol(cx + hx * mc(ct, f) * mc(cg, e), cy + hy * mc(ct, f) * mc(sg, e), cz + hz * mc(st, f), nx, ny, nz, u, 0)
      }
    }
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) this.stvorec(zac + j * (n + 1) + i, zac + j * (n + 1) + i + 1, zac + (j + 1) * (n + 1) + i + 1, zac + (j + 1) * (n + 1) + i, mat)
  }

  /** Teleso z prstencov odspodu; keď prstence idú dovnútra a dole, je to dutina (vaňa, miska). */
  lo(l: Latka, cx: number, cy: number, prst: readonly Prstenec[], n = 24, otvorene = false): void {
    const mat = this.latka(l)
    const u = ++this.kus
    const q = n / 4
    const kruh: V3[] = []
    for (let c = 0; c < 4; c++) for (let i = 0; i <= q; i++) kruh.push([cos(((c + i / q) * PI) / 2), sin(((c + i / q) * PI) / 2), c])
    const N = kruh.length
    const sklony = prst.slice(1).map((p, i) => {
      const o = prst[i]!
      const [dr, dz] = [(p[0] - o[0] + p[1] - o[1]) / 2, p[3] - o[3]]
      const h = hypot(dr, dz) || 1
      return [dz / h, -dr / h] as const
    })
    const rad = (p: Prstenec, s: readonly [number, number]): number => {
      const zac = this.v.length / NA_VRCHOL
      const [hx, hy, r0, z, ox = 0, oy = 0] = p
      const r = min(r0, hx, hy)
      for (const [c, k, roh] of kruh) {
        let [x, y, nx, ny] = [hx * c, hy * k, c, k]
        if (r0 >= 0) ((x = (roh === 0 || roh === 3 ? 1 : -1) * (hx - r) + r * c), (y = (roh < 2 ? 1 : -1) * (hy - r) + r * k))
        else ((nx = c * hy), (ny = k * hx))
        const h = hypot(nx, ny) || 1
        this.vrchol(cx + ox + x, cy + oy + y, z, (nx / h) * s[0], (ny / h) * s[0], s[1], u, 2)
      }
      return zac
    }
    const spoj = (a: readonly [number, number], b: readonly [number, number] | undefined): readonly [number, number] => {
      if (!b || a[0] * b[0] + a[1] * b[1] < 0.55) return a
      const h = hypot(a[0] + b[0], a[1] + b[1])
      return [(a[0] + b[0]) / h, (a[1] + b[1]) / h]
    }
    sklony.forEach((s, i) => {
      const a = rad(prst[i]!, spoj(s, sklony[i - 1]))
      const b = rad(prst[i + 1]!, spoj(s, sklony[i + 1]))
      for (let j = 0; j < N; j++) this.stvorec(a + j, a + ((j + 1) % N), b + ((j + 1) % N), b + j, mat)
    })
    const dno = (p: Prstenec, hore: number) => {
      if (p[0] <= 0.01) return
      const a = rad(p, [0, hore])
      for (let j = 1; j < N - 1; j++) this.t.push(a, a + j, a + j + 1, mat)
    }
    if (!otvorene) dno(prst.at(-1)!, 1)
    if (this.sklon && !otvorene) dno(prst[0]!, -1)
  }
  /** Točené teleso: profil [polomer, výška]. */
  rot(l: Latka, cx: number, cy: number, profil: readonly (readonly [number, number])[], n = 24, otvorene = false): void {
    this.lo(l, cx, cy, profil.map(([r, z]) => [r, r, r, z] as const), n, otvorene)
  }
  /** Obruč okolo zvislej osi: polomer, výška a hrúbka. */
  obruc(l: Latka, x: number, y: number, r: number, z: number, h: number, n = 30): void {
    this.rot(l, x, y, [0, 1, 2, 3, 4, 5, 0].map((i) => [r + cos((i * PI) / 3) * h, z + sin((i * PI) / 3) * h] as const), n, true)
  }
  /** Guľa alebo vajíčko. */
  gula(l: Latka, x: number, y: number, z: number, r: number, rz = r, n = 20): void {
    this.van(l, x, y, z, r, r, rz, 1, 1, n)
  }

  /** Rúrka po bodoch; `r` je hrúbka alebo hrúbka na začiatku a na konci. */
  tr(l: Latka, body: readonly V3[], r: number | readonly [number, number], n = 8): void {
    const mat = this.latka(l)
    const u = ++this.kus
    const [r0, r1] = typeof r === 'number' ? [r, r] : r
    const P: V3[] = []
    const H: number[] = []
    body.forEach((p, i) => {
      const t = i / (body.length - 1)
      const h = r0 + (r1 - r0) * t
      const smer = (a: V3, b: V3, o: number): V3 => {
        const d = hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1
        return [a[0] + ((b[0] - a[0]) / d) * o, a[1] + ((b[1] - a[1]) / d) * o, a[2] + ((b[2] - a[2]) / d) * o]
      }
      if (i === 0) (P.push(p, smer(p, body[1]!, h * 0.25), smer(p, body[1]!, h)), H.push(0.02, h * 0.72, h))
      else if (i === body.length - 1) (P.push(smer(p, body[i - 1]!, h), smer(p, body[i - 1]!, h * 0.25), p), H.push(h, h * 0.72, 0.02))
      else (P.push(p), H.push(h))
    })
    const zac = this.v.length / NA_VRCHOL
    let os: V3 = [0.31, 0.95, 0.05]
    P.forEach((p, i) => {
      const [a, b] = [P[max(0, i - 1)]!, P[min(P.length - 1, i + 1)]!]
      const d = hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1
      const t: V3 = [(b[0] - a[0]) / d, (b[1] - a[1]) / d, (b[2] - a[2]) / d]
      const s = os[0] * t[0] + os[1] * t[1] + os[2] * t[2]
      let e: V3 = [os[0] - s * t[0], os[1] - s * t[1], os[2] - s * t[2]]
      if (hypot(...e) < 0.1) e = [t[1], -t[0], 0.01]
      const he = hypot(...e)
      e = [e[0] / he, e[1] / he, e[2] / he]
      os = e
      const f: V3 = [t[1] * e[2] - t[2] * e[1], t[2] * e[0] - t[0] * e[2], t[0] * e[1] - t[1] * e[0]]
      const konce = i === 0 ? -0.9 : i === 1 ? -0.55 : i === P.length - 1 ? 0.9 : i === P.length - 2 ? 0.55 : 0
      for (let j = 0; j < n; j++) {
        const [c, k] = [cos((j / n) * 2 * PI), sin((j / n) * 2 * PI)]
        const o: V3 = [e[0] * c + f[0] * k, e[1] * c + f[1] * k, e[2] * c + f[2] * k]
        const w = Math.sqrt(1 - konce * konce)
        this.vrchol(p[0] + o[0] * H[i]!, p[1] + o[1] * H[i]!, p[2] + o[2] * H[i]!, o[0] * w + t[0] * konce, o[1] * w + t[1] * konce, o[2] * w + t[2] * konce, u, 2)
      }
    })
    for (let i = 0; i < P.length - 1; i++) for (let j = 0; j < n; j++) this.stvorec(zac + i * n + j, zac + i * n + ((j + 1) % n), zac + (i + 1) * n + ((j + 1) % n), zac + (i + 1) * n + j, mat)
  }

  /** List: z miesta do smeru `az` (stupne), so sklonom `el`, postupne sa ohne o `ohyb`. */
  list(l: Latka, x: number, y: number, z: number, az: number, el: number, dlzka: number, sirka: number, ohyb: number, tvar = 0.8, n = 7): void {
    const mat = this.latka(l)
    const a = (az * PI) / 180
    const bok: V3 = [-sin(a), cos(a), 0]
    const zac = this.v.length / NA_VRCHOL
    let [px, py, pz] = [x, y, z]
    const u = ++this.kus
    for (let i = 0; i <= n; i++) {
      const t = i / n
      const e = ((el - ohyb * t * t) * PI) / 180
      const smer: V3 = [cos(a) * cos(e), sin(a) * cos(e), sin(e)]
      const nor: V3 = [smer[1] * bok[2] - smer[2] * bok[1], smer[2] * bok[0] - smer[0] * bok[2], smer[0] * bok[1] - smer[1] * bok[0]]
      const w = (sirka / 2) * sin(PI * min(1, max(0.03, t) ** tvar)) + (i === n ? 0 : 0.15)
      for (const s of [-1, 0, 1]) {
        const d = abs(s) * w * 0.28
        const g = s * 0.38
        this.vrchol(px + bok[0] * w * s + nor[0] * d, py + bok[1] * w * s + nor[1] * d, pz + bok[2] * w * s + nor[2] * d, nor[0] - bok[0] * g, nor[1] - bok[1] * g, nor[2] - bok[2] * g, t, s + u * 4)
      }
      px += (smer[0] * dlzka) / n
      py += (smer[1] * dlzka) / n
      pz += (smer[2] * dlzka) / n
    }
    for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) this.stvorec(zac + i * 3 + j, zac + i * 3 + j + 1, zac + i * 3 + j + 4, zac + i * 3 + j + 3, mat)
  }

  /** Rovná plocha medzi štyrmi bodmi (prvé dva sú spodok) s kresbou 0 až 1 (obraz, výhľad z okna). */
  plocha(l: Latka, a: V3, b: V3, c: V3, d: V3): void {
    const [e, f] = [[b[0] - a[0], b[1] - a[1], b[2] - a[2]], [d[0] - a[0], d[1] - a[1], d[2] - a[2]]]
    const n = [f[1]! * e[2]! - f[2]! * e[1]!, f[2]! * e[0]! - f[0]! * e[2]!, f[0]! * e[1]! - f[1]! * e[0]!]
    const h = hypot(n[0]!, n[1]!, n[2]!) || 1
    const z = ([[a, 0, 0], [b, 1, 0], [c, 1, 1], [d, 0, 1]] as const).map(([p, u, v]) => this.vrchol(p[0], p[1], p[2], n[0]! / h, n[1]! / h, n[2]! / h, u, v))
    this.stvorec(z[0]!, z[1]!, z[2]!, z[3]!, this.latka(l))
  }

  /** Plocha, ktorá si kresbu počíta sama z miesta; `stred` posunie nulu súradníc kresby. */
  plochaUV(l: Latka, a: V3, b: V3, c: V3, d: V3, uv: (p: V3) => readonly [number, number], stred: readonly [number, number] = [0, 0]): void {
    const od = this.v.length
    this.plocha(l, a, b, c, d)
    ;[a, b, c, d].forEach((p, i) => {
      const o = od + i * NA_VRCHOL
      ;[this.v[o + 9], this.v[o + 10]] = uv(p)
      this.v[o + 6] = p[0] - stred[0]
      this.v[o + 7] = p[1] - stred[1]
    })
  }

  /** Jeden zvislý pásik závesu s hladkou normálou podľa vlny; body sú po dvojiciach odspodu, `t` je miesto v šírke. */
  hladka(l: Latka, b: readonly V3[], t: number, n: number): void {
    const mat = this.latka(l)
    const u = ++this.kus * 0
    const nor = (e: number): V3 => {
      const k = (cos((t + (e - 0.5) / n) * PI * 9) * 3.6 * PI * 9) / 36
      const h = hypot(k, 1)
      return [-k / h, 1 / h, 0]
    }
    const [l0, l1] = [nor(0), nor(1)]
    const v = ([[b[0]!, l0], [b[1]!, l1], [b[2]!, l1], [b[3]!, l0], [b[4]!, l1], [b[5]!, l0]] as const).map(([p, q]) => this.vrchol(p[0], p[1], p[2], q[0], q[1], q[2], u, 0))
    this.stvorec(v[0]!, v[1]!, v[2]!, v[3]!, mat)
    this.stvorec(v[3]!, v[2]!, v[4]!, v[5]!, mat)
  }

  /** Koberec s okrajom a vzorom. */
  koberec(f: RGB, g: RGB, n: number, hx: number, hy: number, okruhly = false): void {
    const l: Latka = { d: 'koberec', f, g, n, roz: [hx - 3.4 * (okruhly ? 0 : 1), hy, okruhly] }
    const k = okruhly ? 0 : 3.4
    this.tam(hx, hy, 0, 0, 0, 0, () => {
      if (okruhly) this.rot(l, 0, 0, [[hx - 0.6, 0], [hx, 0.7], [hx - 0.6, 1.5], [0, 1.6]], 52)
      else this.kv(l, -hx + k, hx - k, -hy + 0.4, hy - 0.4, 0, 1.6, 0.6)
    })
  }

  /** Mäkké telo zo zliatych kapsúl (zvieratko, plyšák): povrch sa nájde v mriežke s krokom `krok`. */
  telo(l: Latka, kapsuly: readonly Kapsula[], zliatie: number, krok: number): void {
    const mat = this.latka(l)
    const lo = [1e9, 1e9, 1e9]
    const hi = [-1e9, -1e9, -1e9]
    for (const k of kapsuly) {
      const r = max(k[6], k[7]) + krok * 2
      for (let i = 0; i < 3; i++) ((lo[i] = min(lo[i]!, k[i]! - r, k[i + 3]! - r)), (hi[i] = max(hi[i]!, k[i]! + r, k[i + 3]! + r)))
    }
    let farba = 0
    const pole = (x: number, y: number, z: number): number => {
      let s = 0
      let f = 0
      for (const [x1, y1, z1, x2, y2, z2, r1, r2, m = 0] of kapsuly) {
        const [dx, dy, dz] = [x2 - x1, y2 - y1, z2 - z1]
        const t = max(0, min(1, ((x - x1) * dx + (y - y1) * dy + (z - z1) * dz) / (dx * dx + dy * dy + dz * dz || 1)))
        const e = Math.exp(-(hypot(x - x1 - dx * t, y - y1 - dy * t, z - z1 - dz * t) - r1 - (r2 - r1) * t) / zliatie)
        s += e
        f += e * m
      }
      farba = f / (s || 1)
      return -zliatie * Math.log(s || 1e-30)
    }
    const [nx, ny, nz] = [0, 1, 2].map((i) => Math.ceil((hi[i]! - lo[i]!) / krok) + 1) as unknown as V3
    const h = new Float32Array(nx * ny * nz)
    for (let k = 0, o = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) h[o++] = pole(lo[0]! + i * krok, lo[1]! + j * krok, lo[2]! + k * krok)
    const cis = new Int32Array(nx * ny * nz).fill(-1)
    const [dj, dk] = [nx, nx * ny]
    const rohy = [0, 1, dj, dj + 1, dk, dk + 1, dk + dj, dk + dj + 1]
    const hrany = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]] as const
    for (let k = 0; k < nz - 1; k++) {
      for (let j = 0; j < ny - 1; j++) {
        for (let i = 0; i < nx - 1; i++) {
          const o = k * dk + j * dj + i
          const s = [0, 0, 0]
          let n = 0
          for (const [a, b] of hrany) {
            const [p, q] = [h[o + rohy[a]!]!, h[o + rohy[b]!]!]
            if (p < 0 === q < 0) continue
            const t = p / (p - q)
            for (let e = 0; e < 3; e++) s[e] = s[e]! + ((a >> e) & 1) + (((b >> e) & 1) - ((a >> e) & 1)) * t
            n++
          }
          if (!n) continue
          const [x, y, z] = [lo[0]! + (i + s[0]! / n) * krok, lo[1]! + (j + s[1]! / n) * krok, lo[2]! + (k + s[2]! / n) * krok]
          const g = [pole(x + 0.3, y, z) - pole(x - 0.3, y, z), pole(x, y + 0.3, z) - pole(x, y - 0.3, z), pole(x, y, z + 0.3) - pole(x, y, z - 0.3)]
          const d = hypot(g[0]!, g[1]!, g[2]!) || 1
          pole(x, y, z)
          cis[o] = this.vrchol(x, y, z, g[0]! / d, g[1]! / d, g[2]! / d, farba, 0)
        }
      }
    }
    for (let k = 1; k < nz - 1; k++) {
      for (let j = 1; j < ny - 1; j++) {
        for (let i = 1; i < nx - 1; i++) {
          const o = k * dk + j * dj + i
          const dnu = h[o]! < 0
          if (dnu !== h[o + 1]! < 0) this.stvorec(cis[o]!, cis[o - dj]!, cis[o - dj - dk]!, cis[o - dk]!, mat)
          if (dnu !== h[o + dj]! < 0) this.stvorec(cis[o]!, cis[o - 1]!, cis[o - 1 - dk]!, cis[o - dk]!, mat)
          if (dnu !== h[o + dk]! < 0) this.stvorec(cis[o]!, cis[o - 1]!, cis[o - 1 - dj]!, cis[o - dj]!, mat)
        }
      }
    }
  }
}
