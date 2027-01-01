// SPDX-License-Identifier: MPL-2.0
// Povrchy: drevo s letokruhmi, látka, vlna, kov, glazúra, listy, srsť, tapety, podlahy a obrazy. Každý bod si farbu spočíta
// z miesta na predmete, preto je kresba ostrá v každej veľkosti a nijaký obrázok sa nesťahuje.

import { jednotkovy, OKO, SVETLO } from './pohlad'
import type { Latka, RGB } from './siet'

const { abs, cos, floor, hypot, max, min, sin, sqrt } = Math
const TAB = new Float32Array(65536)
{
  let h = 20270101
  for (let i = 0; i < 65536; i++) {
    h = Math.imul(h ^ (h >>> 15), 1 | h)
    h = (h + Math.imul(h ^ (h >>> 7), 61 | h)) ^ h
    TAB[i] = ((h ^ (h >>> 14)) >>> 0) / 4294967296
    h = (h + 0x6d2b79f5) | 0
  }
}
/** Stále rovnaké náhodné číslo 0 až 1 pre celé čísla. */
export const zrno = (x: number, y: number): number => TAB[((y & 255) << 8) | (x & 255)]!
/** Hladký šum 0 až 1. */
function sum(x: number, y: number): number {
  const i = floor(x)
  const j = floor(y)
  let u = x - i
  let v = y - j
  u = u * u * (3 - 2 * u)
  v = v * v * (3 - 2 * v)
  const r0 = (j & 255) << 8
  const r1 = ((j + 1) & 255) << 8
  const a = TAB[r0 | (i & 255)]!
  const b = TAB[r0 | ((i + 1) & 255)]!
  const c = TAB[r1 | (i & 255)]!
  const d = TAB[r1 | ((i + 1) & 255)]!
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
}
const kl = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x)
const hl = (a: number, b: number, x: number): number => {
  const t = kl((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}
const mod = (x: number, n: number): number => x - floor(x / n) * n
const ak2 = (d: number, px: number): number => kl(d * px + 0.5)
const STRED = jednotkovy(OKO[0] + SVETLO[0], OKO[1] + SVETLO[1], OKO[2] + SVETLO[2])

let [R, G, B, S] = [0, 0, 0, 0]
const nastav = (f: RGB, k = 1) => ((R = f[0] * k), (G = f[1] * k), (B = f[2] * k))
/** Primieša farbu; `t` 0 až 1. */
const zmes = (f: RGB, t: number, k = 1) => ((R += (f[0] * k - R) * t), (G += (f[1] * k - G) * t), (B += (f[2] * k - B) * t))
const krat = (k: number) => ((R *= k), (G *= k), (B *= k))

const BIELA: RGB = [250, 247, 240]
const ZLATA: RGB = [226, 184, 96]

/** Drevo: pozdĺž osi `l` idú dlhé žilky, naprieč letokruhy. */
function drevo(f: RGB, l: number, c: number, kus: number, px: number) {
  const o = kus * 7.31
  const vlna = sum(l * 0.022 + o, c * 0.05 + o) * 9
  const kruh = sin((c + vlna) * 1.55 + o)
  const zilka = sum(l * 0.045 + o, c * 1.05 + o)
  const pas = sum(l * 0.012 + o * 1.7, c * 0.16 + o)
  const ostro = kl(px * 0.75)
  nastav(f, 0.9 + 0.07 * pas + 0.13 * (zrno(kus, 9) - 0.4) * 0.7)
  const t = kl(kruh * kruh * kruh) * 0.13 * ostro + zilka * 0.13 + pas * 0.06
  R *= 1.06 - t * 0.8
  G *= 1.06 - t * 1.05
  B *= 1.06 - t * 1.3
}

function kvet(x: number, y: number, r: number, lupenov: number): number {
  const u = Math.atan2(y, x)
  return r * (0.72 + 0.28 * cos(u * lupenov)) - hypot(x, y)
}

function stena(l: Latka, x: number, z: number, px: number) {
  const f = l.f
  const g = l.g ?? BIELA
  const w = 1 / px
  const ak = (d: number) => kl(d / w + 0.5)
  nastav(f)
  const n = l.n ?? 0
  if (n === 1) {
    const d = abs(mod(x, 20) - 10)
    zmes(g, ak(5 - d) * 0.75)
    zmes(g, ak(0.5 - abs(d - 7.4)) * 0.6)
  } else if (n === 2) {
    const r = floor(z / 26)
    const [u, v] = [mod(x + (r & 1) * 18, 36) - 18, mod(z, 26) - 13]
    const k = floor((x + (r & 1) * 18) / 36)
    const o = (zrno(k, r) - 0.5) * 5
    for (const [a, b, s] of [[-7, -6, 1], [7, -5, -1]] as const) {
      const [p, q] = [(u - o - a) * s, v - b]
      zmes([126, 158, 118], ak(3 - hypot(p * 0.62 + q * 0.5, (q * 0.9 - p * 0.5) * 2.1)) * 0.85)
    }
    const c = kvet(u - o, v - 1.5, 8, 5)
    zmes(g, ak(c))
    zmes(BIELA, ak(kvet(u - o, v - 1.5, 4.8, 5)) * 0.55)
    zmes([232, 184, 92], ak(1.9 - hypot(u - o, v - 1.5)))
  } else if (n === 3) {
    const [i, j] = [floor(x / 24), floor(z / 24)]
    const [a, b] = [mod(x, 24) - 12 - (zrno(i, j + 40) - 0.5) * 9, mod(z, 24) - 12 - (zrno(i + 50, j) - 0.5) * 9]
    const v = zrno(i + 9, j + 90)
    const u = Math.atan2(b, a)
    const r = v > 0.45 ? (2.1 + v * 2.4) * (0.62 + 0.38 * cos(u * 5 + v * 9)) : 0.9 + v
    zmes(g, ak(r - hypot(a, b)))
  } else if (n === 4) {
    const r = floor(z / 14)
    let d = 99
    for (const q of [r - 1, r]) {
      const [a, b] = [mod(x + (q & 1) * 14, 28) - 14, z - q * 14]
      if (b >= 0 && hypot(a, b) < 14) {
        d = hypot(a, b)
        break
      }
    }
    for (const c of [13.2, 9.2, 5.2]) zmes(g, ak(0.75 - abs(d - c)) * 0.9)
    zmes(g, ak(1.8 - d) * 0.9)
  } else if (n === 5) {
    const s = floor(x / 30)
    const a = mod(x, 30) - 15 + sin(z * 0.07 + s * 2) * 2.6
    zmes(g, ak(0.45 - abs(a)) * 0.9)
    const q = mod(z + (s & 1) * 8 + (a > 0 ? 8 : 0), 16) - 5
    const p = abs(a)
    const [e, h] = [p * 0.8 + q * 0.6 - 6.2, q * 0.8 - p * 0.6 + 2.2]
    const o = 1 - (e * e) / 30
    zmes(g, o > 0 ? ak(3 * o - abs(h)) * 0.9 : 0)
    zmes(f, o > 0 ? ak(0.3 - abs(h)) * 0.5 : 0)
  } else if (n === 6 || n === 8) {
    const do_ = n === 6 ? 104 : 138
    if (z < do_) {
      if (n === 6) {
        const a = mod(x, 15)
        drevo(g, z, x, floor(x / 15) + 3, px)
        krat(1 - 0.34 * ak(0.5 - a) - 0.1 * kl(1 - (a - 0.5) / 2) + 0.05 * kl(1 - (15 - a) / 2))
        if (z > 97) {
          drevo(g, x, z, 77, px)
          krat(z > 102.4 ? 1.1 : z < 98.4 ? 0.72 : 1.02)
        }
      } else {
        const r = floor(z / 10)
        const a = mod(x + (r & 1) * 10, 20)
        const b = mod(z, 10)
        const k = floor((x + (r & 1) * 10) / 20)
        nastav(g, 0.95 + zrno(k, r) * 0.07 + 0.03 * sum(x * 0.2, z * 0.3))
        const kraj = min(a, 20 - a, b, 10 - b)
        krat(1 + 0.06 * kl(1 - abs(b - 8.9)) - 0.05 * kl(1 - abs(b - 1.1)))
        zmes([206, 200, 190], ak(0.45 - kraj))
        S = 26 * kl(kraj) * (0.4 + 0.6 * hl(0.35, 0.75, sum(x * 0.03 + 5, z * 0.05)))
        if (z > 134) (nastav(g, z > 137.3 ? 1.04 : 0.86), (S = 20))
      }
      return
    }
  } else if (n === 7) {
    const a = mod(x, 9)
    drevo(g, z, x, floor(x / 9) + 11, px)
    krat(a < 1.6 ? 0.42 : 1 - 0.14 * kl(1 - (a - 1.6) / 1.5) + 0.07 * kl(1 - (9 - a) / 1.2))
    return
  } else if (n === 9) {
    const r = floor(z / 7.5)
    const a = mod(x + (r & 1) * 12, 24)
    const b = mod(z, 7.5)
    const k = floor((x + (r & 1) * 12) / 24)
    krat(0.9 + zrno(k, r) * 0.14 + 0.1 * (sum(x * 0.5, z * 0.5) - 0.5))
    const kraj = min(a, 24 - a, b, 7.5 - b)
    krat(1 + 0.08 * kl(1 - abs(b - 6.4)))
    zmes(g, ak(0.55 - kraj) * 0.85, 0.97)
    return
  }
  krat(0.985 + 0.03 * sum(x * 0.35, z * 0.35) + 0.014 * (sum(x * 1.9, z * 1.9) - 0.5))
}

function podlaha(l: Latka, x: number, y: number, px: number) {
  const f = l.f
  const g = l.g ?? BIELA
  const ak = (d: number) => kl(d * px + 0.5)
  const n = l.n ?? 0
  const doska = (dl: number, sr: number, i: number, j: number, W: number, L: number) => {
    drevo(f, dl, sr, (i * 31 + j * 17) & 255, px)
    krat(0.93 + zrno(i, j) * 0.14)
    const kraj = min(sr, W - sr, dl, L - dl)
    krat(1 - 0.36 * ak(0.3 - kraj) - 0.06 * kl(1 - kraj / 1.4))
    S = 16 + 12 * sum(dl * 0.02, j)
  }
  if (n === 0) {
    const j = floor(y / 16)
    const o = zrno(j, 3) * 150
    const i = floor((x + o) / 150)
    doska(mod(x + o, 150), mod(y, 16), i, j, 16, 150)
  } else if (n === 1) {
    const [p, q] = [(x + y) * 0.7071 + 500, (y - x) * 0.7071 + 500]
    const W = 11
    const [i, j] = [floor(p / W), floor(q / W)]
    const m = mod(i - j, 10)
    if (m < 5) doska(p - (i - m) * W, q - j * W, i - m, j, W, 5 * W)
    else doska(q - (j - 9 + m) * W, p - i * W, i, j - 9 + m + 99, W, 5 * W)
    if (m >= 5) krat(0.94)
  } else if (n === 2 || n === 3) {
    const V = n === 2 ? 40 : 33.3
    const [i, j] = [floor(x / V), floor(y / V)]
    const [a, b] = [mod(x, V), mod(y, V)]
    const c = n === 3 && (i + j) & 1 ? g : f
    const s = sum(x * 0.035 + zrno(i, j) * 40, y * 0.035 + zrno(j, i) * 40)
    nastav(c, 0.95 + zrno(i, j) * 0.05 + 0.05 * s)
    const zila = abs(sum(x * 0.03 + zrno(i, j) * 90, y * 0.05 + s * 2) - 0.5)
    krat(1 - 0.07 * kl(1 - zila * 22))
    const kraj = min(a, V - a, b, V - b)
    zmes([196, 189, 178], ak(0.4 - kraj) * 0.9)
    krat(1 + 0.05 * kl(1 - abs(kraj - 0.9) * 1.6))
    S = 34 + 20 * s
  } else if (n === 4) {
    const s = sum(x * 0.9, y * 0.9)
    nastav(f, 0.86 + 0.2 * s * kl(px) + 0.07 * sum(x * 0.05, y * 0.05) + 0.06 * sum(x * 2.3, y * 2.3))
  } else if (n === 5) {
    const V = 22
    const [sx, sy] = [V, V * 1.732]
    const [ax, ay] = [mod(x, sx) - sx / 2, mod(y, sy) - sy / 2]
    const [bx, by] = [mod(x - sx / 2, sx) - sx / 2, mod(y - sy / 2, sy) - sy / 2]
    const prve = ax * ax + ay * ay < bx * bx + by * by
    const [a, b] = prve ? [ax, ay] : [bx, by]
    const [i, j] = [Math.round((x - a) / (V / 2)), Math.round((y - b) / (sy / 2))]
    const kraj = V / 2 - max(abs(a), abs(a) * 0.5 + abs(b) * 0.866)
    const v = zrno(i, j)
    nastav(v > 0.62 ? g : f, 0.95 + 0.08 * zrno(j, i))
    zmes([236, 231, 222], ak(0.5 - kraj))
    S = 30
  } else {
    nastav(f, 0.98 + 0.04 * sum(x * 0.1, y * 0.1))
    for (let k = 0; k < 2; k++) {
      const V = k ? 5.3 : 8.7
      const [i, j] = [floor(x / V), floor(y / V)]
      const [a, b] = [mod(x, V) - V * (0.35 + 0.3 * zrno(i + k * 70, j)), mod(y, V) - V * (0.35 + 0.3 * zrno(i, j + k * 70))]
      const u = zrno(i + 30, j + k * 9)
      const t = ak(V * 0.26 * (0.4 + u) - max(abs(a + b * (u - 0.5)), abs(b * 1.3 - a * u * 0.6)))
      zmes(([[196, 128, 104], [120, 146, 140], [214, 178, 120], [150, 140, 132]] as const)[floor(u * 3.99)]!, t * 0.8)
    }
    S = 40
  }
}

/** Obrazy: krajina, tvary, kvet, more, vesmír, list, mesto, srdce. */
function obraz(l: Latka, u: number, v: number, px: number) {
  const ak = (d: number) => kl(d * px + 0.5)
  const n = l.n ?? 0
  const h = (s: number, k: number, o: number) => o + k * (sum(u * s + n * 3, s) - 0.5)
  if (n === 0) {
    nastav([252, 214, 164])
    zmes([244, 156, 122], hl(0.95, 0.35, v) * 0.9)
    zmes([255, 240, 200], ak(0.13 - hypot((u - 0.66) * 1.2, v - 0.64)))
    zmes([150, 118, 142], ak(h(5, 0.42, 0.46) - v))
    zmes([92, 96, 128], ak(h(7, 0.34, 0.3) - v))
    zmes([54, 78, 92], ak(h(4, 0.24, 0.17) - v))
  } else if (n === 1) {
    nastav([245, 237, 222])
    zmes([214, 122, 92], ak(0.22 - hypot(u - 0.36, v - 0.62)))
    zmes([236, 190, 110], ak(0.17 - hypot(u - 0.66, v - 0.44)))
    zmes([84, 118, 116], ak(min(0.3 - v, 0.33 - abs(u - 0.5))))
    zmes([60, 56, 66], ak(0.012 - abs(hypot(u - 0.52, v - 0.5) - 0.3)))
  } else if (n === 2) {
    nastav([238, 232, 216])
    zmes([110, 146, 108], ak(0.014 - abs(u - 0.5 + 0.08 * sin(v * 5))) * kl((0.62 - v) * 20))
    for (const [a, b] of [[0.38, 0.28], [0.64, 0.36]] as const) zmes([126, 164, 118], ak(0.12 - hypot((u - a) * 0.8 + (v - b) * (a < 0.5 ? 0.6 : -0.6), (v - b) * 2)))
    zmes([222, 110, 122], ak(kvet(u - 0.5, v - 0.68, 0.25, 7)))
    zmes([244, 168, 160], ak(kvet(u - 0.5, v - 0.68, 0.15, 7)))
    zmes([246, 200, 96], ak(0.055 - hypot(u - 0.5, v - 0.68)))
  } else if (n === 3) {
    nastav([188, 220, 232])
    zmes([250, 244, 226], hl(0.75, 0.4, v) * 0.7)
    if (v < 0.42) (nastav([72, 144, 168], 0.9 + 0.3 * kl(sin(v * 130 + sin(u * 14) * 2)) + (0.42 - v) * 0.3))
    zmes([250, 250, 246], ak(min((0.8 - v) * 0.42 - (u - 0.48), u - 0.48, v - 0.42)))
    zmes([226, 110, 92], ak(min((0.74 - v) * 0.4 - (0.46 - u), 0.46 - u, v - 0.44)))
    zmes([120, 74, 54], ak(min(0.42 - v, v - 0.34, 0.2 - abs(u - 0.47) - (0.42 - v) * 0.7)))
  } else if (n === 4) {
    nastav([44, 48, 96])
    zmes([92, 72, 142], hl(0.2, 1, sum(u * 3, v * 3)) * 0.8)
    const [i, j] = [floor(u * 9), floor(v * 9)]
    zmes([255, 244, 200], ak(0.014 + 0.014 * zrno(i, j + 5) - hypot(mod(u, 1 / 9) - 0.055, mod(v, 1 / 9) - 0.055)) * (zrno(i, j) > 0.45 ? 1 : 0))
    zmes([244, 178, 92], ak(0.17 - hypot(u - 0.62, v - 0.6)))
    zmes([250, 222, 160], ak(0.016 - abs(hypot((u - 0.62) * 0.66 + (v - 0.6) * 0.3, (v - 0.6) * 1.5 - (u - 0.62) * 0.7) - 0.2)))
  } else if (n === 5) {
    nastav([240, 236, 224])
    for (let i = 0; i < 7; i++) {
      const [y, s] = [0.2 + i * 0.1, i % 2 ? 1 : -1]
      const [a, b] = [(u - 0.5) * s - 0.13, v - y - 0.06]
      zmes([96, 138, 112], ak(0.055 - hypot((a * 0.86 + b * 0.5) * 0.36, b * 0.86 - a * 0.5)))
    }
    zmes([74, 110, 90], ak(0.01 - abs(u - 0.5)) * kl((0.9 - v) * 30) * kl((v - 0.1) * 30))
  } else {
    nastav([250, 226, 214])
    const [a, b] = [(u - 0.5) * 2.7, (v - 0.47) * 2.7]
    const q = a * a + b * b - 0.5
    zmes([222, 92, 104], ak((a * a * b * b * b - q * q * q) * 1.6))
  }
}

function vyhlad(u: number, v: number, noc: boolean, px: number) {
  const ak = (d: number) => kl(d * px + 0.5)
  const kopec = (s: number, k: number, o: number) => o + k * (sum(u * s + 7, s) - 0.5)
  if (noc) {
    nastav([30, 40, 92])
    zmes([74, 78, 140], hl(0.95, 0.15, v))
    const [i, j] = [floor(u * 8), floor(v * 9)]
    zmes([255, 250, 220], ak(0.004 + 0.006 * zrno(i, j) - hypot(mod(u, 1 / 8) - 0.02 - 0.08 * zrno(j, i), mod(v, 1 / 9) - 0.02 - 0.07 * zrno(j + 60, i))) * (zrno(i + 4, j) > 0.45 ? 1 : 0))
    zmes([255, 244, 206], ak(0.085 - hypot(u - 0.72, v - 0.76)))
    zmes([38, 46, 98], ak(0.075 - hypot(u - 0.765, v - 0.785)))
    zmes([28, 40, 76], ak(kopec(3, 0.3, 0.3) - v))
    zmes([18, 28, 54], ak(kopec(5, 0.22, 0.16) - v))
  } else {
    nastav([142, 204, 240])
    zmes([232, 244, 246], hl(0.95, 0.2, v))
    zmes([255, 255, 255], hl(0.5, 0.72, sum(u * 3.4 + 2, v * 7) + 0.14 * sin(v * 9)) * 0.85)
    zmes([150, 190, 160], ak(kopec(3, 0.3, 0.36) - v))
    zmes([118, 176, 98], ak(kopec(5, 0.24, 0.2) - v))
    zmes([86, 146, 84], ak(0.12 - hypot(u - 0.24, (v - 0.26) * 0.9)) * 0.9)
  }
  S = 26 * kl(1 - abs(mod(u * 1.4 - v, 1) - 0.4) * 9)
}

/** Farba bodu na povrchu ako 0xSLBBGGRR (lesk v najvyššom bajte). Normála je v súradniciach izby. */
export function povrch(l: Latka, x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, v: number, px: number, noc: boolean): number {
  S = 0
  const nh = max(0, nx * STRED[0] + ny * STRED[1] + nz * STRED[2])
  const no = max(0, nx * OKO[0] + ny * OKO[1] + nz * OKO[2])
  switch (l.d) {
    case 'farba':
      nastav(l.f, 0.985 + 0.03 * sum(x * 0.3 + z * 0.1, y * 0.3 + z * 0.2))
      S = 26 * nh ** 14
      break
    case 'drevo': {
      const os = v
      drevo(l.f, os === 0 ? x : os === 1 ? y : z, os === 0 ? y + z * 0.9 : os === 1 ? x + z * 0.9 : x + y * 0.9, u, px)
      S = 22 * nh ** 12
      break
    }
    case 'latka': {
      const [a, b] = abs(nz) > 0.6 ? [x, y] : [x + y, z]
      nastav(l.f, 0.95 + 0.05 * (1 - no) + (0.1 * (sum(a * 1.3, b * 1.3) - 0.5) + 0.06 * (sum(a * 3.1, b * 0.9) - 0.5)) * kl(px) + 0.06 * (sum(x * 0.07, y * 0.07 + z * 0.06) - 0.5))
      // Sedací vak: švy medzi dielmi sa zbiehajú hore v strede.
      const sev = l.n === 7 ? kl((0.75 - abs(mod(Math.atan2(y - 19, x - 40) + 0.26, 1.0472) - 0.5236) * hypot(x - 40, y - 19)) * px + 0.5) * 0.8 : 0
      if (l.g) zmes(l.g, sev || vzorLatky(l.n ?? 0, a, b, px))
      break
    }
    case 'pletenie': {
      const [a, b] = abs(nz) > 0.6 ? [x, y] : [x + y, z]
      const w = 2.6
      const c = abs(mod(a, w) - w / 2)
      const t = mod(b + c * 1.1, w) / w
      nastav(l.f, 1.06 - 0.24 * kl(px * 0.9) * (kl(1 - c * 2.4) * 0.6 + abs(t - 0.5) * 1.1))
      if (l.g) zmes(l.g, vzorLatky(l.n ?? 0, a, b, px) * 0.9)
      break
    }
    case 'kov': {
      const od = 2 * no * OKO[2] !== 0 ? 2 * no * nz - OKO[2] : 0
      nastav(l.f, 0.58 + 0.5 * hl(-0.5, 0.9, od) + 0.1 * sin(od * 9))
      S = 150 * nh ** 40
      break
    }
    case 'lesk': {
      nastav(l.f, 0.97 + 0.03 * (1 - no))
      if (l.g) zmes(l.g, vzorLatky(l.n ?? 0, x + y, z, px))
      S = 170 * nh ** 70 + 34 * nh ** 9 + 30 * (1 - no) ** 3
      break
    }
    case 'list': {
      const s = ((v + 1) % 4) - 1
      const k = Math.round((v - s) / 4)
      nastav(l.f, 0.86 + 0.26 * zrno(k, 5) + 0.12 * u)
      if (l.g) zmes(l.g, kl(abs(s) * 1.5 - 0.6) * 0.8)
      krat(1 - 0.1 * kl(sin(u * 34 + abs(s) * 5)) * kl(px))
      zmes([206, 226, 160], kl(1 - abs(s) * 9) * 0.45)
      S = 46 * nh ** 16
      break
    }
    case 'srst': {
      const s = sum(x * 1.9 + y * 0.6, z * 0.9 + y * 0.5)
      nastav(l.f)
      if (l.n === 2) {
        // Plážová lopta: šesť dielikov.
        const k = floor(((Math.atan2(y - 15, z - 13.4) / Math.PI + 1) * 3 + 0.25) % 6)
        nastav(k & 1 ? l.g! : k === 2 ? [98, 174, 170] : k === 4 ? [228, 174, 74] : l.f)
        if (abs(x - 15) > 12.2) nastav(l.g!)
        S = 120 * nh ** 50
        break
      }
      if (l.n === 3) {
        zmes(l.g!, ak2(sum(x * 0.21 + 3, z * 0.2 + y * 0.16) - 0.54, px * 4))
        zmes(BIELA, ak2(abs(z - 19.6) - 7.7, px) * 0.9)
        S = 130 * nh ** 50
        break
      }
      if (l.g) zmes(l.g, hl(0.42, 0.58, u + (s - 0.5) * 0.12))
      // Mramorovaná srsť: tmavšie pásy, na bruchu a labkách slabnú.
      if (l.n === 1) krat(1 - 0.26 * kl(sin((y + sum(x * 0.2, z * 0.2) * 5 + z * 0.3) * 1.15) * 2.4 - 0.9) * (1 - u))
      krat(0.9 + 0.17 * s + 0.1 * (1 - no) ** 2)
      break
    }
    case 'svetlo':
      nastav(l.f, 0.97 + 0.05 * sum(x * 1.4 + y * 1.4, z * 1.4))
      if (l.g) zmes(l.g, kl(1 - z / 34))
      break
    case 'huna': {
      const s = sum(x * 0.75, y * 0.75) * 0.55 + sum(x * 1.9 + 9, y * 1.9) * 0.45
      nastav(l.f, 0.76 + 0.36 * s)
      break
    }
    case 'koberec':
      koberec(l, x, y, px)
      break
    case 'obraz':
      obraz(l, u, v, px * 50)
      krat(0.97 + 0.05 * sum(u * 60, v * 60))
      break
    case 'vyhlad':
      vyhlad(u, v, noc, px * 110)
      break
    case 'zrkadlo': {
      const t = u + v * 0.8
      nastav([196, 214, 222], 0.84 + 0.2 * v + 0.1 * hl(0.5, 0.56, t) * hl(0.82, 0.76, t) + 0.08 * hl(0.9, 0.93, t) * hl(1.04, 1.01, t))
      S = 50
      break
    }
    case 'kosik': {
      const [a, b] = [abs(nz) > 0.7 ? x : x + y, abs(nz) > 0.7 ? y : z]
      const r = floor(b / 2.4)
      const k = sin((a * Math.PI) / 2.6 + (r & 1) * Math.PI)
      nastav(l.f, 0.8 + 0.2 * (0.5 + 0.5 * k) - 0.22 * kl(1 - min(mod(b, 2.4), 2.4 - mod(b, 2.4)) * 2.4) + 0.12 * (zrno(floor(a / 2.6), r) - 0.5))
      if (l.g) zmes(l.g, vzorLatky(l.n ?? 0, a, b, px))
      break
    }
    case 'kniha':
      nastav(l.f, 0.96 + 0.06 * sum(x * 2, z * 2))
      if (abs(mod(z + u * 3, 19) - 4) < 0.5 || abs(mod(z + u * 3, 19) - 15) < 0.5) zmes(ZLATA, 0.75)
      S = 16 * nh ** 10
      break
    case 'obrazovka': {
      const t = u * 1.2 + v * 0.7
      nastav([30, 34, 44], 0.9 + 0.7 * hl(0.62, 0.66, t) * hl(1.02, 0.98, t) + 0.4 * v)
      if (l.n) {
        nastav([86, 142, 196])
        zmes([246, 206, 150], hl(0.9, 0.25, v) * 0.8)
        zmes([66, 120, 96], kl((0.24 + 0.14 * sin(u * 7) - v) * 60))
        zmes([255, 246, 214], kl((0.09 - hypot((u - 0.7) * 1.7, v - 0.66)) * 60))
      }
      S = 44
      break
    }
    case 'stena':
      stena(l, x + y, z, px)
      break
    case 'podlaha':
      podlaha(l, x, y, px)
      break
  }
  const c = (q: number) => (q < 0 ? 0 : q > 255 ? 255 : q | 0)
  return ((c(S) << 24) | (c(B) << 16) | (c(G) << 8) | c(R)) >>> 0
}

/** Vzory látok a glazúr: 1 pásiky, 2 bodky, 3 káro, 4 hviezdičky, 5 široké pásy, 6 cikcak. */
function vzorLatky(n: number, a: number, b: number, px: number): number {
  const ak = (d: number) => kl(d * px + 0.5)
  if (n === 1) return ak(1.5 - abs(mod(a, 6) - 3))
  if (n === 2) {
    const r = floor(b / 6)
    return ak(1.35 - hypot(mod(a + (r & 1) * 4, 8) - 4, mod(b, 6) - 3))
  }
  if (n === 3) return 0.42 * ak(3 - abs(mod(a, 12) - 6)) + 0.42 * ak(3 - abs(mod(b, 12) - 6))
  if (n === 4) {
    const r = floor(b / 11)
    const [p, q] = [mod(a + (r & 1) * 7, 14) - 7, mod(b, 11) - 5.5]
    return ak(2.7 * (0.6 + 0.4 * cos(Math.atan2(q, p) * 5)) - hypot(p, q))
  }
  if (n === 5) return ak(7 - abs(mod(b, 28) - 14))
  if (n === 6) return ak(1.4 - abs(mod(b + abs(mod(a, 14) - 7), 9) - 4.5))
  return 0
}

/** Koberec so stredom v nule; n je vzor: 0 okraj, 1 kruhy, 2 káro z kosoštvorcov, 3 pásy, 4 dúha. */
function koberec(l: Latka, x: number, y: number, px: number) {
  const ak = (d: number) => kl(d * px + 0.5)
  const g = l.g ?? BIELA
  const r = hypot(x, y)
  nastav(l.f)
  const n = l.n ?? 0
  const [hx, hy, okruhly] = l.roz ?? [60, 60]
  const e = okruhly ? hx - r : min(hx - abs(x), hy - abs(y))
  if (n === 0) {
    zmes(g, ak(1.6 - abs(e - 9)))
    zmes(g, ak(0.6 - abs(e - 13)) * 0.8)
    if (e > 17) {
      const [a, b] = [mod(x, 24) - 12, mod(y, 24) - 12]
      const k = abs(a) + abs(b)
      zmes(g, max(ak(0.8 - abs(k - 9.5)), ak(3 - k)) * 0.85)
    }
  } else if (n === 1) {
    for (const c of [74, 56, 38]) zmes(g, ak(3.4 - abs(r - c)) * 0.9)
    zmes(g, ak(kvet(x, y, 26, 8)) * 0.9)
    zmes(l.f, ak(7 - r))
  } else if (n === 2) {
    const [a, b] = [mod(x + 14, 28) - 14, mod(y + 20, 40) - 20]
    zmes(g, ak(1.1 - abs(abs(a) * 1.43 + abs(b) - 20) * 0.57))
  } else if (n === 3) {
    const k = mod(abs(x), 34)
    zmes(g, ak(4 - abs(k - 9)) * 0.95)
    zmes(g, ak(1 - abs(k - 17)) * 0.8)
    zmes(g, ak(1 - abs(k - 21)) * 0.8)
  } else {
    // Dúha: oblúky okolo spodného okraja.
    const s = hypot(x, y - 42)
    ;([[222, 120, 104], [240, 176, 104], [246, 214, 140], [142, 178, 146], [124, 160, 190]] as const).forEach((c, i) => zmes(c, ak(5.5 - abs(s - 78 + i * 12))))
  }
  krat(0.86 + 0.16 * sum(x * 1.25, y * 1.25) * kl(px) + 0.1 * sum(x * 0.3, y * 2.6) + 0.02)
  krat(1 - 0.12 * kl(1 - e / 2.5))
}
