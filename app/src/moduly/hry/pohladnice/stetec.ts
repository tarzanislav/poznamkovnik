// SPDX-License-Identifier: MPL-2.0
// Štetec na nálepky a kvety. Kreslí sa v štvorci −50 až 50 a každý tvar dostane mäkký objem so svetlom zľava hore,
// preto stačí povedať obrys a farbu. Cesty sú vždy absolútne (M, L, C, Z), aby sa z nich dal vypočítať obal.

import { nahodaZo } from '../nahoda'

type Lch = readonly [l: number, c: number, h: number]
const naLch = (hex: string): Lch => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  }) as [number, number, number]
  const [x, y, z] = [Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)]
  const [L, A, B] = [0.2104542553 * x + 0.793617785 * y - 0.0040720468 * z, 1.9779984951 * x - 2.428592205 * y + 0.4505937099 * z, 0.0259040371 * x + 0.7827717662 * y - 0.808675766 * z]
  return [L, Math.hypot(A, B), ((Math.atan2(B, A) * 180) / Math.PI + 360) % 360]
}
const zLch = ([l, c, h]: Lch): string => {
  for (let s = c; ; s -= 0.006) {
    const [a, b] = [s * Math.cos((h * Math.PI) / 180), s * Math.sin((h * Math.PI) / 180)]
    const [x, y, z] = [(l + 0.3963377774 * a + 0.2158037573 * b) ** 3, (l - 0.1055613458 * a - 0.0638541728 * b) ** 3, (l - 0.0894841775 * a - 1.291485548 * b) ** 3]
    const rgb = [4.0767416621 * x - 3.3077115913 * y + 0.2309699292 * z, -1.2684380046 * x + 2.6097574011 * y - 0.3413193965 * z, -0.0041960863 * x - 0.7034186147 * y + 1.707614701 * z]
    if (s <= 0 || rgb.every((v) => v > -0.002 && v < 1.002))
      return `#${rgb.map((v) => Math.round(Math.min(1, Math.max(0, v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055)) * 255).toString(16).padStart(2, '0')).join('')}`
  }
}
const tony = new Map<string, string>()
/** Svetlejší (d > 0) alebo tmavší odtieň. Svetlo ťahá k žltej, tieň k fialovej, ako pri maľovaní; sivá ostane sivá. */
export function ton(hex: string, d: number): string {
  const kluc = hex + d
  let v = tony.get(kluc)
  if (!v) {
    const [l, c, h] = naLch(hex)
    const k = d > 0 ? 95 : 320
    const rozdiel = ((k - h + 540) % 360) - 180
    v = zLch([Math.min(0.995, Math.max(0.08, l + d)), c * (d > 0 ? 1 - Math.min(0.75, d * 2) : 1 + d * 0.3), h + Math.sign(rozdiel) * Math.min(Math.abs(rozdiel), Math.abs(d) * (d > 0 ? 60 : 70))])
    tony.set(kluc, v)
  }
  return v
}
/** Farba s priehľadnosťou. */
export const pr = (hex: string, a: number): string => hex + Math.round(Math.min(1, Math.max(0, a)) * 255).toString(16).padStart(2, '0')
/** Jas podľa WCAG, na kontrast písma s podkladom. */
export function jas(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  }) as [number, number, number]
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
export const kontrast = (a: string, b: string): number => {
  const [x, y] = [jas(a), jas(b)]
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)
}

// ── Tvary ──
const c2 = (n: number) => Math.round(n * 100) / 100
/** Hladká krivka cez body; zavretá, ak `z`. */
function krivka(b: readonly number[], z: boolean): string {
  const n = b.length / 2
  const X = (i: number) => b[(z ? (i + n) % n : Math.min(n - 1, Math.max(0, i))) * 2]!
  const Y = (i: number) => b[(z ? (i + n) % n : Math.min(n - 1, Math.max(0, i))) * 2 + 1]!
  let d = `M${c2(X(0))} ${c2(Y(0))}`
  for (let i = 0; i < (z ? n : n - 1); i++)
    d += `C${[X(i) + (X(i + 1) - X(i - 1)) / 6, Y(i) + (Y(i + 1) - Y(i - 1)) / 6, X(i + 1) - (X(i + 2) - X(i)) / 6, Y(i + 1) - (Y(i + 2) - Y(i)) / 6, X(i + 1), Y(i + 1)].map(c2).join(' ')}`
  return z ? d + 'Z' : d
}
/** Oblý tvar cez zadané body. */
export const h = (...b: number[]): string => krivka(b, true)
/** Oblá čiara cez zadané body. */
export const ci = (...b: number[]): string => krivka(b, false)
/** Mnohouholník. */
export const m = (...b: number[]): string => 'M' + b.map((x, i) => (i && i % 2 === 0 ? 'L' : ' ') + c2(x)).join('') + 'Z'
/** Elipsa, otočená v stupňoch. */
export function el(x: number, y: number, rx: number, ry = rx, u = 0): string {
  const [c, s, k] = [Math.cos((u * Math.PI) / 180), Math.sin((u * Math.PI) / 180), 0.5523]
  const t = (a: number, b: number) => `${c2(x + a * rx * c - b * ry * s)} ${c2(y + a * rx * s + b * ry * c)}`
  return `M${t(1, 0)}C${t(1, k)} ${t(k, 1)} ${t(0, 1)}C${t(-k, 1)} ${t(-1, k)} ${t(-1, 0)}C${t(-1, -k)} ${t(-k, -1)} ${t(0, -1)}C${t(k, -1)} ${t(1, -k)} ${t(1, 0)}Z`
}
/** Obdĺžnik so zaoblenými rohmi; x, y je ľavý horný roh. */
export function ob(x: number, y: number, w: number, v: number, r = 0): string {
  const [p, d, k] = [x + w, y + v, r * 0.45]
  return `M${x + r} ${y}L${p - r} ${y}C${p - k} ${y} ${p} ${y + k} ${p} ${y + r}L${p} ${d - r}C${p} ${d - k} ${p - k} ${d} ${p - r} ${d}L${x + r} ${d}C${x + k} ${d} ${x} ${d - k} ${x} ${d - r}L${x} ${y + r}C${x} ${y + k} ${x + k} ${y} ${x + r} ${y}Z`
}
/** Lupeň zo stredu smerom `u` (stupne, 0 je hore): od polomeru `a` po `b`, šírka `w`, `s` je špic 0 (oblý) až 1 (ostrý). */
export function lu(u: number, a: number, b: number, w: number, s = 0, w0 = w * 0.3, x = 0, y = 0): string {
  const r = ((u - 90) * Math.PI) / 180
  const [cx, cy] = [Math.cos(r), Math.sin(r)]
  const t = (d: number, k: number) => `${c2(x + d * cx - k * cy)} ${c2(y + d * cy + k * cx)}`
  const [L, k] = [b - a, w * (1.2 - s * 0.95)]
  return `M${t(a, w0)}C${t(a + L * 0.3, w * 1.25)} ${t(b - L * (0.02 + s * 0.28), k)} ${t(b, 0)}C${t(b - L * (0.02 + s * 0.28), -k)} ${t(a + L * 0.3, -w * 1.25)} ${t(a, -w0)}Z`
}
/** Hviezda alebo vlnka: `n` cípov medzi polomermi. */
export const hv = (x: number, y: number, n: number, r1: number, r2: number, u = 0, obla = false): string => {
  const b = Array.from({ length: n * 2 }, (_, i) => [x + Math.sin(((u + (i * 180) / n) * Math.PI) / 180) * (i % 2 ? r2 : r1), y - Math.cos(((u + (i * 180) / n) * Math.PI) / 180) * (i % 2 ? r2 : r1)]).flat()
  return obla ? h(...b) : m(...b)
}
/** Kúsok papiera s natrhaným okrajom, polovičné rozmery `w` a `v`, zúbky do `z`. */
export function nahodnyOkraj(w: number, v: number, z: number, zarodok: number): string {
  const r = nahodaZo(zarodok)
  const b: number[] = []
  const strana = (x0: number, y0: number, x1: number, y1: number, drsne: number) => {
    const n = Math.max(3, Math.round(Math.hypot(x1 - x0, y1 - y0) / (z * 0.55)))
    for (let i = 0; i < n; i++) b.push(x0 + ((x1 - x0) * i) / n + (y1 !== y0 ? (r() - 0.5) * z * drsne : 0), y0 + ((y1 - y0) * i) / n + (x1 !== x0 ? (r() - 0.5) * z * drsne : 0))
  }
  strana(-w, -v, w, -v, 0.16)
  strana(w, -v, w, v, 0.55)
  strana(w, v, -w, v, 0.16)
  strana(-w, v, -w, -v, 0.55)
  return m(...b)
}
export const SRDCE = 'M0 42C-14 30 -46 8 -46 -16C-46 -33 -33 -43 -20 -43C-10 -43 -3 -37 0 -29C3 -37 10 -43 20 -43C33 -43 46 -33 46 -16C46 8 14 30 0 42Z'

const obaly = new Map<string, readonly [number, number, number, number]>()
/** Obal cesty: ľavý, horný, pravý, dolný okraj (aj s riadiacimi bodmi, na svetlo to stačí). */
export function obal(d: string): readonly [number, number, number, number] {
  let o = obaly.get(d)
  if (!o) {
    const n = (d.match(/-?\d*\.?\d+/g) ?? ['0', '0']).map(Number)
    const [x, y] = [n.filter((_, i) => i % 2 === 0), n.filter((_, i) => i % 2 === 1)]
    o = [Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)]
    if (obaly.size > 4000) obaly.clear()
    obaly.set(d, o)
  }
  return o
}

/** Vyplň: jedna farba alebo prechod `[od, …, do]` zhora doľava nadol doprava. */
type Vypln = string | readonly string[]

export class Pero {
  constructor(readonly c: CanvasRenderingContext2D, /** Koľko bodov obrázka má jedna jednotka. */ public k: number) {}

  private vypln(f: Vypln, o: readonly [number, number, number, number]): string | CanvasGradient {
    if (typeof f === 'string') return f
    const g = this.c.createLinearGradient(o[0] + (o[2] - o[0]) * 0.18, o[1], o[2] - (o[2] - o[0]) * 0.18, o[3])
    f.forEach((x, i) => g.addColorStop(i / (f.length - 1), x))
    return g
  }
  /** Mäkký objem: tieň na to, čo je pod tvarom, prechod, tmavý vnútorný okraj vpravo dole a svetlý vľavo hore. */
  t(d: string, f: Vypln, sila = 1, tien = 1): this {
    const { c, k } = this
    const p = new Path2D(d)
    const o = obal(d)
    const mensi = Math.min(o[2] - o[0], o[3] - o[1], 40)
    const zaklad = typeof f === 'string' ? f : f[Math.floor(f.length / 2)]!
    if (tien > 0) {
      c.save()
      c.globalCompositeOperation = 'source-atop'
      c.shadowColor = `rgba(50,24,60,${0.34 * tien})`
      c.shadowBlur = 3.4 * k
      c.shadowOffsetX = 0.7 * k
      c.shadowOffsetY = 1.3 * k
      c.fillStyle = ton(zaklad, -0.12)
      c.fill(p)
      c.restore()
    }
    c.fillStyle = this.vypln(typeof f === 'string' ? [ton(f, 0.07 * sila), f, ton(f, -0.07 * sila)] : f, o)
    c.fill(p)
    // Na pár bodoch by vnútorné svetlo nebolo vidno, len by zdržovalo.
    if (sila <= 0 || mensi * k < 5) return this
    c.save()
    c.clip(p)
    const von = new Path2D()
    // Okraj stačí po dosah rozmazania. Väčší by pri veľkej nálepke siahal cez celý posun a jej vnútro by sčernelo.
    const m = mensi * 0.9 + 2
    von.rect(o[0] - m, o[1] - m, o[2] - o[0] + 2 * m, o[3] - o[1] + 2 * m)
    von.addPath(p)
    // Za okrajom musí byť celý obdĺžnik aj pri veľkom obrázku na uloženie a pootočený, inak vnútri ostane čierna.
    const daleko = 860 * k + c.canvas.width
    const vnutro = (farba: string, mat: number, posun: number) => {
      c.save()
      c.shadowColor = farba
      c.shadowBlur = mat * mensi * k
      c.shadowOffsetX = daleko + posun * mensi * k * 0.7
      c.shadowOffsetY = posun * mensi * k
      // Samotný tvar leží ďaleko za okrajom, dnu padne len jeho tieň.
      const t = c.getTransform()
      c.setTransform(t.a, t.b, t.c, t.d, t.e - daleko, t.f)
      c.fillStyle = '#000'
      c.fill(von, 'evenodd')
      c.restore()
    }
    vnutro(pr(ton(zaklad, -0.24), 0.62 * Math.min(1, sila)), 0.34, -0.13)
    vnutro(`rgba(255,252,240,${0.62 * Math.min(1, sila)})`, 0.2, 0.07)
    c.restore()
    return this
  }
  /** Plochá výplň bez svetla. */
  f(d: string, f: Vypln, a = 1): this {
    const { c } = this
    c.save()
    c.globalAlpha *= a
    c.fillStyle = this.vypln(f, obal(d))
    c.fill(new Path2D(d))
    c.restore()
    return this
  }
  /** Čiara s oblými koncami. */
  s(d: string, f: string, w: number, a = 1): this {
    const { c } = this
    c.save()
    c.globalAlpha *= a
    c.strokeStyle = f
    c.lineWidth = w
    c.lineCap = c.lineJoin = 'round'
    c.stroke(new Path2D(d))
    c.restore()
    return this
  }
  /** Čiara s objemom (stonka, mašľa): tmavý podklad, farba a svetlý pásik. */
  st(d: string, f: string, w: number): this {
    return this.s(d, ton(f, -0.13), w).s(d, f, w * 0.72).u(-w * 0.1, -w * 0.12, 0, 1, () => void this.s(d, ton(f, 0.12), w * 0.26, 0.8))
  }
  /** Odlesk. */
  l(x: number, y: number, rx: number, ry = rx, u = 0, a = 0.75): this {
    return this.f(el(x, y, rx, ry, u), '#ffffff', a)
  }
  /** Mäkká škvrna (rumenec, žiara). */
  m(x: number, y: number, r: number, f: string, a = 0.5): this {
    const { c } = this
    const g = c.createRadialGradient(x, y, 0, x, y, r)
    g.addColorStop(0, pr(f, a))
    g.addColorStop(1, pr(f, 0))
    c.fillStyle = g
    c.fillRect(x - r, y - r, r * 2, r * 2)
    return this
  }
  /** To isté, ale len tam, kde už je niečo nakreslené. */
  ma(x: number, y: number, r: number, f: string, a = 0.5): this {
    this.c.save()
    this.c.globalCompositeOperation = 'source-atop'
    this.m(x, y, r, f, a)
    this.c.restore()
    return this
  }
  /** Oko so svetielkom. */
  o(x: number, y: number, r = 2.6): this {
    return this.f(el(x, y, r, r * 1.12), ['#4a3550', '#1d1428']).l(x - r * 0.32, y - r * 0.42, r * 0.36, r * 0.36, 0, 0.95).l(x + r * 0.3, y + r * 0.42, r * 0.17, r * 0.17, 0, 0.7)
  }
  /** Posunuté, otočené a zväčšené. */
  u(x: number, y: number, u: number, z: number, co: () => void): this {
    const { c } = this
    c.save()
    c.translate(x, y)
    c.rotate((u * Math.PI) / 180)
    c.scale(z, z)
    this.k *= Math.abs(z)
    co()
    this.k /= Math.abs(z)
    c.restore()
    return this
  }
  /** Zrkadlovo podľa zvislej osi: raz tak, ako je, raz naopak. */
  z(co: (strana: number) => void): this {
    co(1)
    this.c.save()
    this.c.scale(-1, 1)
    co(-1)
    this.c.restore()
    return this
  }
  /** Len vnútri tvaru. */
  v(d: string, co: () => void): this {
    this.c.save()
    this.c.clip(new Path2D(d))
    co()
    this.c.restore()
    return this
  }
}

// ── Hotový obrázok ──
export interface Odtlacok {
  readonly obraz: HTMLCanvasElement
  /** Rozmazaný tieň v tretinovom rozlíšení. */
  readonly tien: HTMLCanvasElement
  /** Polovica šírky a výšky obrázka v jednotkách kresby. */
  readonly w: number
  readonly h: number
}
export function platno(w: number, v: number): readonly [HTMLCanvasElement, CanvasRenderingContext2D] {
  const p = document.createElement('canvas')
  p.width = Math.max(1, Math.ceil(w))
  p.height = Math.max(1, Math.ceil(v))
  const c = p.getContext('2d')!
  c.imageSmoothingQuality = 'high'
  return [p, c]
}
/** Nájde miesta, kam sa od okraja obrázka nedá dostať, a vyplní ich bielou. */
function diery(c: CanvasRenderingContext2D, o: HTMLCanvasElement): void {
  const N = 180
  const [p, m2] = platno(N, N)
  m2.drawImage(o, 0, 0, N, N)
  const d = m2.getImageData(0, 0, N, N)
  const von = new Uint8Array(N * N)
  const rad = [0]
  von[0] = 1
  while (rad.length > 0) {
    const i = rad.pop()!
    for (const j of [i % N > 0 ? i - 1 : i, i % N < N - 1 ? i + 1 : i, i - N, i + N]) if (j >= 0 && j < N * N && !von[j] && d.data[j * 4 + 3]! < 110) ((von[j] = 1), rad.push(j))
  }
  for (let i = 0; i < N * N; i++) d.data.set([255, 255, 255, von[i] || d.data[i * 4 + 3]! >= 110 ? 0 : 255], i * 4)
  m2.putImageData(d, 0, 0)
  c.globalCompositeOperation = 'destination-over'
  // O kúsok väčšie, aby medzi výplňou a okrajom neostala medzierka.
  const k = o.width / N
  for (const [x, y] of [[0, 0], [k, 0], [-k, 0], [0, k], [0, -k]] as const) c.drawImage(p, x, y, o.width, o.height)
}
const TIEN = 3
/** Nakreslí vec; `okraj` je hrúbka bieleho okraja nálepky a `mat` rozmazanie tieňa, oboje v jednotkách.
 *  `plna` vyplní bielou aj miesta uzavreté kresbou, ako pri vystrihnutej nálepke. */
export function odtlac(kresli: (s: Pero) => void, k: number, w = 50, v = 50, okraj = 0, mat = 2.6, plna = false): Odtlacok {
  const [W, H] = [w + okraj + mat * 1.5, v + okraj + mat * 1.5]
  const [a, c] = platno(W * 2 * k, H * 2 * k)
  c.setTransform(k, 0, 0, k, W * k, H * k)
  kresli(new Pero(c, k))
  let obraz = a
  if (okraj > 0) {
    // Biela silueta nemá detaily, pri veľkej nálepke stačí menšia a natiahne sa.
    const z = Math.min(1, 620 / Math.max(a.width, a.height))
    const [b, cb] = platno(a.width * z, a.height * z)
    const [o, co] = platno(a.width, a.height)
    const [b3, cb3] = platno(b.width, b.height)
    cb.drawImage(a, 0, 0, b.width, b.height)
    cb.globalCompositeOperation = 'source-in'
    cb.fillStyle = '#fff'
    cb.fillRect(0, 0, b.width, b.height)
    // Silueta sa rozšíri v dvoch kolách, spolu je to hladký okraj aj okolo ostrých špičiek; veľkej treba viac smerov.
    const r = okraj * k * z
    const smerov = Math.min(30, Math.max(12, Math.ceil(r * 1.4)))
    const [b2, cb2] = platno(b.width, b.height)
    const kolom = (kam: CanvasRenderingContext2D, co2: HTMLCanvasElement, d: number, posun: number) => {
      kam.drawImage(co2, 0, 0)
      for (let i = 0; i < smerov; i++) kam.drawImage(co2, Math.cos(((i + posun) / smerov) * Math.PI * 2) * d, Math.sin(((i + posun) / smerov) * Math.PI * 2) * d)
    }
    kolom(cb2, b, r * 0.64, 0)
    kolom(cb3, b2, r * 0.36, 0.5)
    if (plna) diery(cb3, b3)
    co.drawImage(b3, 0, 0, o.width, o.height)
    co.globalCompositeOperation = 'source-atop'
    const g = co.createLinearGradient(0, 0, o.width, o.height)
    g.addColorStop(0, '#ffffff')
    g.addColorStop(0.6, '#fdfcfe')
    g.addColorStop(1, '#ebe7f0')
    co.fillStyle = g
    co.fillRect(0, 0, o.width, o.height)
    co.globalCompositeOperation = 'source-over'
    co.drawImage(a, 0, 0)
    obraz = o
  }
  // Tieň: silueta posunutá ďaleko, na plátne ostane len jej rozmazaný odtlačok.
  const [t, ct] = platno(obraz.width / TIEN, obraz.height / TIEN)
  ct.shadowColor = 'rgba(46,28,60,1)'
  ct.shadowBlur = Math.max(2.5, (k * mat * 1.6) / TIEN)
  ct.shadowOffsetX = t.width * 2
  ct.drawImage(obraz, -t.width * 2, 0, t.width, t.height)
  return { obraz, tien: t, w: W, h: H }
}
/** Položí odtlačok do stredu (x, y): najprv tieň, posunutý vždy rovnakým smerom na papieri, potom obrázok. */
export function poloz(c: CanvasRenderingContext2D, o: Odtlacok, x: number, y: number, mierka: number, uhol: number, zrkadlo = false, tien = 0.34, vyska = 1): void {
  const r = (uhol * Math.PI) / 180
  const kresli = (p: HTMLCanvasElement) => c.drawImage(p, -o.w * mierka, -o.h * mierka, o.w * 2 * mierka, o.h * 2 * mierka)
  if (tien > 0) {
    c.save()
    c.globalAlpha *= tien
    c.translate(x + 1.6 * vyska * mierka ** 0.5, y + 3 * vyska * mierka ** 0.5)
    c.rotate(r)
    if (zrkadlo) c.scale(-1, 1)
    kresli(o.tien)
    c.restore()
  }
  c.save()
  c.translate(x, y)
  c.rotate(r)
  if (zrkadlo) c.scale(-1, 1)
  kresli(o.obraz)
  c.restore()
}
