// SPDX-License-Identifier: MPL-2.0
// Kvety, listy a vetvičky do kytíc, vencov aj medzi nálepky. Kvet je v strede a má polomer 50, vetvička rastie od (0, 50) hore.

import { nahodaZo } from '../nahoda'
import { ci, el, h, hv, lu, type Pero, ton } from './stetec'

const ZLTA = '#f6c445'
const ZELENA = '#6f9f5b'
const kolo = (n: number, co: (uhol: number, i: number) => void, posun = 0) => {
  for (let i = 0; i < n; i++) co(((i + posun) * 360) / n, i)
}
const os = (u: number, d: number): readonly [number, number] => [Math.sin((u * Math.PI) / 180) * d, -Math.cos((u * Math.PI) / 180) * d]
/** Žilky lupeňa: tenké čiary od stredu k špičke. */
function zilky(s: Pero, u: number, a: number, b: number, w: number, f: string, n = 3, sila = 0.3): void {
  for (let i = 0; i < n; i++) {
    const k = n === 1 ? 0 : (i / (n - 1)) * 2 - 1
    const [x0, y0] = os(u, a)
    const [x1, y1] = os(u + k * w * 0.55, a + (b - a) * 0.55)
    const [x2, y2] = os(u + k * w * 0.72, a + (b - a) * (0.86 - Math.abs(k) * 0.1))
    s.s(ci(x0, y0, x1, y1, x2, y2), f, 0.55, sila)
  }
}
/** Stred z drobných zrniek v špirále. */
function zrnka(s: Pero, r: number, f: string, n: number, velke = 1): void {
  for (let i = n; i > 0; i--) {
    const [x, y] = os(i * 137.5, r * Math.sqrt(i / n))
    s.f(el(x, y, velke * 1.15), ton(f, -0.16)).f(el(x - 0.15, y - 0.3, velke * 0.9), ton(f, 0.02 + 0.1 * (1 - (x + y + r) / (2 * r))))
  }
}

// ── Kvety ──
function ruza(s: Pero, f: string): void {
  const r = nahodaZo(7)
  const vrstva = (n: number, d: number, v: number, posun: number, t: number) =>
    kolo(n, (u) => {
      const [x, y] = os(u + r() * 8 - 4, d)
      const g = ton(f, t)
      s.t(el(x, y, v * (1 + r() * 0.08), v * 0.92, u), [ton(g, 0.1), g, ton(g, -0.05)], 0.9, 1.1)
      const okraj = [-46, -23, 0, 23, 46].flatMap((q) => [x + Math.sin(((u + q) * Math.PI) / 180) * v * 0.95, y - Math.cos(((u + q) * Math.PI) / 180) * v * 0.88])
      s.s(ci(...okraj), ton(f, 0.15), 0.9, 0.38)
    }, posun)
  vrstva(6, 25, 23, 0, 0.03)
  vrstva(5, 18, 20, 0.35, 0.01)
  s.ma(0, 0, 34, ton(f, -0.2), 0.35)
  vrstva(5, 10.5, 16, 0.1, -0.005)
  s.ma(0, 0, 24, ton(f, -0.22), 0.4)
  for (let i = 0; i < 7; i++) {
    const [x, y] = os(i * 141 + 20, 6.4 - i * 0.85)
    const v = 13.5 - i * 1.65
    s.t(el(x, y, v, v * 0.9, i * 50), [ton(f, 0.07 - i * 0.012), ton(f, -0.03 - i * 0.012), ton(f, -0.1)], 1, 1.3)
  }
  s.s(ci(-2.2, 0.8, -0.6, -1.9, 1.9, -1, 1.4, 1.2), ton(f, -0.22), 0.9, 0.7)
}
function pivonka(s: Pero, f: string): void {
  const r = nahodaZo(21)
  const lupen = (u: number, d: number, v: number, t: number) => {
    const [x, y] = os(u, d)
    const body: number[] = []
    const n = 11
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2
      // Okraj lupeňa je vlnitý len na vonkajšej strane.
      const von = Math.max(0, Math.cos(a - ((u - 90) * Math.PI) / 180))
      const q = v * (1 + (r() * 0.24 - 0.14) * von)
      body.push(x + Math.cos(a) * q, y + Math.sin(a) * q * 0.94)
    }
    const g = ton(f, t)
    s.t(h(...body), [ton(g, 0.12), g, ton(g, -0.07)], 0.9, 1)
    zilky(s, u, d * 0.5, d + v, 18, ton(f, -0.1), 3, 0.22)
  }
  kolo(8, (u) => lupen(u, 31, 18, 0.05))
  kolo(8, (u) => lupen(u, 24, 17, 0.02), 0.5)
  s.ma(0, 0, 34, ton(f, -0.18), 0.3)
  kolo(7, (u) => lupen(u, 17, 14, 0.005), 0.2)
  kolo(6, (u) => lupen(u, 10.5, 11.5, -0.02), 0.7)
  s.ma(0, 0, 20, ton(f, -0.2), 0.42)
  kolo(5, (u) => lupen(u, 5.6, 8, -0.01), 0.3)
  kolo(7, (u) => {
    const [x, y] = os(u, 3.6)
    s.f(el(x, y, 1.3), ton(ZLTA, -0.1)).f(el(x - 0.2, y - 0.3, 1), ZLTA)
  })
}
function margareta(s: Pero, f: string): void {
  const r = nahodaZo(3)
  for (const [n, posun, b, t] of [[15, 0.5, 47, -0.035], [15, 0, 49, 0]] as const)
    kolo(n, (u) => {
      const v = b - r() * 4
      const q = u + r() * 5 - 2.5
      s.t(lu(q, 7, v, 5.4, 0.12, 2), [ton(f, t + 0.04), ton(f, t), ton(f, t - 0.045)], 0.7, 0.9)
      zilky(s, q, 13, v, 5, ton(f, -0.2), 2, 0.28)
    }, posun)
  s.ma(0, 0, 22, ton(f, -0.3), 0.35)
  s.t(el(0, 0, 12.6), [ton(ZLTA, 0.06), ZLTA, ton(ZLTA, -0.14)], 1, 1.3)
  zrnka(s, 11.4, ZLTA, 70, 0.95)
  s.ma(-4, -5, 8, '#fff6c8', 0.6)
}
function slnecnica(s: Pero, f: string): void {
  const r = nahodaZo(5)
  for (const [posun, b, t] of [[0.5, 47, -0.07], [0, 49.5, 0]] as const)
    kolo(17, (u) => {
      const q = u + r() * 6 - 3
      s.t(lu(q, 14, b - r() * 3, 6.6, 0.8, 2.6), [ton(f, t + 0.07), ton(f, t), ton(f, t - 0.1)], 0.9, 1)
      zilky(s, q, 18, b, 6, ton(f, -0.18), 2, 0.5)
    }, posun)
  s.ma(0, 0, 31, '#8a4310', 0.5)
  s.t(el(0, 0, 21), ['#8a5a33', '#5d3a22', '#3d2517'], 1, 1.4)
  zrnka(s, 19.6, '#7a4b2a', 130, 1.15)
  s.ma(0, 0, 10, '#2f1b10', 0.55).ma(-7, -9, 13, '#d79a55', 0.4)
}
function sasanka(s: Pero, f: string): void {
  kolo(4, (u) => void (s.t(lu(u, 3, 48, 19, 0, 5), [ton(f, 0.05), ton(f, -0.02), ton(f, -0.08)], 0.9), zilky(s, u, 12, 46, 20, ton(f, -0.2), 5, 0.3)), 0.5)
  kolo(4, (u) => void (s.t(lu(u, 3, 46, 20, 0, 5), [ton(f, 0.08), f, ton(f, -0.06)], 0.9, 1.1), zilky(s, u, 12, 44, 20, ton(f, -0.2), 5, 0.3)))
  s.ma(0, 0, 24, ton(f, -0.3), 0.42)
  const T = '#3a2c4a'
  kolo(26, (u, i) => {
    const d = i % 2 ? 15.5 : 12.5
    s.s(ci(...os(u, 6), ...os(u + 2, d)), T, 0.55, 0.9).f(el(...os(u + 2, d), 1.25), T).f(el(os(u + 2, d)[0] - 0.3, os(u + 2, d)[1] - 0.35, 0.45), '#9f8fc0')
  })
  s.t(el(0, 0, 7), ['#6a5580', T, '#21172e'], 1, 1)
  zrnka(s, 5.6, '#4b3a60', 22, 0.8)
}
function georgina(s: Pero, f: string): void {
  const vrstvy = [[13, 49, 8.4], [13, 42.5, 8], [12, 35.5, 7.6], [11, 28, 6.8], [9, 20.5, 6], [7, 13.5, 4.8], [5, 7.5, 3.4]] as const
  vrstvy.forEach(([n, b, w], i) => {
    kolo(n, (u) => {
      const t = 0.05 - i * 0.022
      s.t(lu(u, b * 0.3, b, w, 0.42, w * 0.4), [ton(f, t + 0.08), ton(f, t), ton(f, t - 0.09)], 1, 1.1)
      zilky(s, u, b * 0.5, b, 0, ton(f, -0.16), 1, 0.5)
    }, (i % 2) * 0.5)
    s.ma(0, 0, b * 0.72, ton(f, -0.25), 0.16)
  })
  s.t(el(0, 0, 3.4), ton(f, -0.06), 1, 1)
}
function nevadza(s: Pero, f: string): void {
  const r = nahodaZo(11)
  const strapce = (n: number, a: number, b: number, w: number, t: number, posun: number) =>
    kolo(n, (u) => {
      const v = b - r() * 5
      const q = u + r() * 10 - 5
      const sir = (w / v) * 57
      // Nálevkovitý lupeň s piatimi zúbkami.
      const body = [...os(q - 3, a), ...os(q - sir * 0.55, v * 0.72), ...os(q - sir, v * 0.93), ...os(q - sir * 0.62, v * 0.86), ...os(q - sir * 0.45, v), ...os(q - sir * 0.12, v * 0.87), ...os(q, v * 1.02), ...os(q + sir * 0.12, v * 0.87), ...os(q + sir * 0.45, v), ...os(q + sir * 0.62, v * 0.86), ...os(q + sir, v * 0.93), ...os(q + sir * 0.55, v * 0.72), ...os(q + 3, a)]
      s.t('M' + body.reduce((d, x, i) => d + (i && i % 2 === 0 ? 'L' : ' ') + x.toFixed(2), '') + 'Z', [ton(f, t + 0.1), ton(f, t), ton(f, t - 0.08)], 0.85, 1)
      zilky(s, q, a + 4, v, sir, ton(f, -0.16), 3, 0.35)
    }, posun)
  strapce(9, 6, 48, 13, 0, 0)
  strapce(7, 5, 35, 10, -0.04, 0.5)
  s.ma(0, 0, 20, ton(f, -0.25), 0.6)
  kolo(17, (u, i) => {
    const [x, y] = os(u * 2.3 + i * 9, 3 + (i % 4) * 3.2)
    s.st(ci(x * 0.4, y * 0.4, x, y), ton('#8a4fc0', i % 2 ? -0.05 : 0.06), 1.5).f(el(x, y, 1.05), '#f1d6ff')
  })
}
function ceresna(s: Pero, f: string): void {
  kolo(5, (u) => {
    const t = (a: number, k: number) => os(u + k, a)
    s.t(h(...t(5, -20), ...t(21, -33), ...t(37, -34), ...t(47, -20), ...t(46.5, -7), ...t(41, 0), ...t(46.5, 7), ...t(47, 20), ...t(37, 34), ...t(21, 33), ...t(5, 20)), [ton(f, 0.06), f, ton(f, -0.06)], 0.9, 1)
    zilky(s, u, 10, 46, 30, ton(f, -0.16), 5, 0.28)
  })
  s.ma(0, 0, 22, ton(f, -0.28), 0.5)
  kolo(15, (u, i) => {
    const d = 11 + (i % 3) * 4
    s.s(ci(0, 0, ...os(u + 4, d * 0.6), ...os(u, d)), ton(f, 0.12), 0.7).f(el(...os(u, d), 1.6), ton(ZLTA, -0.1)).f(el(os(u, d)[0] - 0.3, os(u, d)[1] - 0.4, 1.1), ton(ZLTA, 0.03))
  })
  s.t(el(0, 0, 3), '#b7cf78', 1, 1)
}
function hortenzia(s: Pero, f: string): void {
  const r = nahodaZo(9)
  s.t(el(0, 0, 35), ton(f, -0.14), 1, 0)
  const miesta = Array.from({ length: 30 }, (_, i) => [...os(i * 137.5, 40 * Math.sqrt((i + 0.5) / 30)), i] as const).sort((a, b) => b[0] ** 2 + b[1] ** 2 - a[0] ** 2 - a[1] ** 2)
  for (const [x, y] of miesta) {
    const posun = r() * 90
    const odtien = ton(f, r() * 0.1 - 0.05)
    s.u(x, y, posun, 0.215 + r() * 0.035, () => {
      kolo(4, (u) => void (s.t(lu(u, 0, 46, 23, 0.1, 8), [ton(odtien, 0.1), odtien, ton(odtien, -0.07)], 0.7, 1.5), s.s(ci(...os(u, 8), ...os(u, 34)), ton(odtien, -0.14), 2, 0.5)))
      s.f(el(0, 0, 6.5), ton(f, -0.16)).f(el(-1, -1.5, 4.5), '#fff8dc')
    })
  }
  s.ma(-16, -20, 34, '#ffffff', 0.2).ma(20, 26, 36, ton(f, -0.3), 0.28)
}
function mak(s: Pero, f: string): void {
  const lupen = (u: number, v: number, w: number, t: number) => {
    const b: number[] = []
    const r = nahodaZo(Math.round(u) + 4)
    for (const k of [-26, -58, -62, -50, -34, -18, -4, 10, 24, 38, 52, 62, 58, 26]) b.push(...os(u + k * w, Math.abs(k) === 26 && b.length < 2 ? 6 : Math.abs(k) >= 58 ? (b.length < 4 || b.length > 23 ? v * 0.55 : v * 0.8) : v * (0.95 + r() * 0.1)))
    b.splice(-2, 2, ...os(u + 26, 6))
    s.t(h(...b), [ton(f, t + 0.08), ton(f, t), ton(f, t - 0.09)], 1, 1.2)
    zilky(s, u, 12, v, 52 * w, ton(f, -0.18), 7, 0.28)
  }
  lupen(0, 46, 1, -0.03)
  lupen(180, 46, 1, -0.03)
  lupen(90, 47, 0.95, 0.015)
  lupen(270, 47, 0.95, 0.015)
  s.ma(0, 0, 25, '#2a0d1c', 0.72)
  kolo(30, (u, i) => {
    const d = 10 + (i % 3) * 2.7
    s.s(ci(...os(u, 5), ...os(u, d)), '#2b1a2c', 0.6).f(el(...os(u, d), 1.25), '#2b1a2c').f(el(os(u, d)[0] - 0.3, os(u, d)[1] - 0.4, 0.5), '#8b7a9a')
  })
  s.t(el(0, 0, 6.8), ['#b9c98a', '#8fa864', '#5f7d43'], 1, 1)
  kolo(8, (u) => s.s(ci(0, 0, ...os(u, 5.6)), '#4b6336', 0.8, 0.8))
}
function narcis(s: Pero, f: string): void {
  kolo(3, (u) => void (s.t(lu(u, 4, 49, 15, 0.5, 5), [ton(f, 0.05), ton(f, -0.03), ton(f, -0.1)], 0.9), zilky(s, u, 14, 46, 14, ton(f, -0.16), 3, 0.4)), 0.5)
  kolo(3, (u) => void (s.t(lu(u, 4, 49, 15.5, 0.5, 5), [ton(f, 0.08), f, ton(f, -0.07)], 0.9, 1.1), zilky(s, u, 14, 46, 14, ton(f, -0.16), 3, 0.4)))
  s.ma(0, 0, 26, '#b46a14', 0.4)
  const O = '#f2952b'
  s.t(hv(0, 0, 11, 18.5, 15.6, 0, true), [ton(O, 0.1), O, ton(O, -0.08)], 1, 1.5)
  kolo(22, (u) => s.s(ci(...os(u, 9), ...os(u, 15)), ton(O, -0.14), 0.6, 0.5))
  s.t(el(0, 0.6, 10.5), ['#a9530f', '#c96f17', '#e59335'], 0.6, 0)
  kolo(5, (u) => s.st(ci(0, 0, ...os(u, 5)), '#ffe08a', 1.7), 0.3)
  s.f(el(0, 0, 1.9), '#fff3c0')
}
function vianocna(s: Pero, f: string): void {
  kolo(5, (u) => void (s.t(lu(u, 4, 50, 12, 0.95, 4), ['#6aa05c', '#3f7a45', '#285a36'], 1), zilky(s, u, 8, 48, 14, '#a8cf94', 3, 0.5)), 0.5)
  for (const [posun, b, w, t] of [[0, 47, 13, -0.03], [0.5, 37, 11.5, 0.02], [0, 26, 9, 0.05]] as const)
    kolo(6, (u) => {
      s.t(lu(u, 3, b, w, 0.9, 4), [ton(f, t + 0.08), ton(f, t), ton(f, t - 0.09)], 1, 1.2)
      s.s(ci(...os(u, 6), ...os(u, b * 0.9)), ton(f, -0.14), 0.9, 0.6)
      for (const k of [0.34, 0.5, 0.66]) for (const q of [-1, 1]) s.s(ci(...os(u, b * k), ...os(u + q * (9 - k * 7), b * (k + 0.11))), ton(f, -0.14), 0.5, 0.45)
    }, posun)
  s.ma(0, 0, 14, ton(f, -0.25), 0.5)
  kolo(7, (u, i) => s.t(el(...os(u, i ? 4.6 : 0), 2.3), ['#ffe98f', '#e8b931', '#a98a1c'], 1, 1))
  s.t(el(0, 0, 2.3), ['#ffe98f', '#e8b931', '#a98a1c'], 1, 1)
}
function tulipan(s: Pero, f: string): void {
  // Z boku: dva lupene vzadu, dva po stranách, jeden vpredu.
  s.t(h(-5, 34, -24, 6, -19, -34, -11, -42, 0, -22, 2, 10), [ton(f, 0), ton(f, -0.08), ton(f, -0.14)], 0.9, 0)
  s.t(h(5, 34, 24, 6, 19, -34, 11, -42, 0, -22, -2, 10), [ton(f, 0), ton(f, -0.08), ton(f, -0.14)], 0.9, 1)
  s.t('M0 40C-34 38 -38 4 -30 -38C-16 -30 -6 -6 0 40Z', [ton(f, 0.1), ton(f, 0.02), ton(f, -0.06)], 1, 1)
  s.t('M0 40C34 38 38 4 30 -38C16 -30 6 -6 0 40Z', [ton(f, 0.06), ton(f, -0.02), ton(f, -0.1)], 1, 1)
  s.t('M0 42C-24 34 -22 -8 0 -44C22 -8 24 34 0 42Z', [ton(f, 0.12), ton(f, 0.03), ton(f, -0.06)], 1, 1.3)
  for (const k of [-10, -5, 0, 5, 10]) s.s(ci(k * 0.5, 34, k * 1.1, 4, k * 0.55, -26 + Math.abs(k)), ton(f, -0.1), 0.7, 0.35)
  s.l(-8, -6, 2.6, 13, 12, 0.28)
}

// ── Vetvičky a listy ──
type Kus = (x: number, y: number, uhol: number, i: number, t: number) => void
/** Prútik s listami po stranách: `n` párov, `a` až `b` je časť výšky, kde rastú. */
function prutik(s: Pero, f: string, n: number, a: number, b: number, uhol: number, kus: Kus, prehni = 5, w = 1.7, striedavo = false): void {
  const os1 = (t: number) => [Math.sin(t * Math.PI * 0.9) * prehni, 50 - t * 86] as const
  s.st(ci(...os1(0), ...os1(0.33), ...os1(0.66), ...os1(b)), f, w)
  for (let i = 0; i < n; i++) {
    const t = a + ((b - a) * i) / Math.max(1, n - 1)
    for (const q of [-1, 1]) {
      const [x, y] = os1(Math.min(1, t + (striedavo && q > 0 ? (b - a) / n / 2 : 0)))
      kus(x, y, q * uhol * (1 - t * 0.35), i, t)
    }
  }
}
function listok(s: Pero, x: number, y: number, u: number, d: number, w: number, f: string, spic = 0.7, zilka = true): void {
  s.t(lu(u, 0, d, w, spic, w * 0.2, x, y), [ton(f, 0.08), f, ton(f, -0.08)], 0.95, 0.9)
  if (!zilka) return
  const [a, b] = os(u, d * 0.86)
  s.s(ci(x, y, x + a, y + b), ton(f, 0.16), 0.7, 0.7)
}
function eukalypt(s: Pero, f: string): void {
  prutik(s, '#a98d72', 6, 0.18, 0.95, 66, (x, y, u, i, t) => {
    const v = 12.6 - t * 5.4
    const [a, b] = os(u, v * 1.16)
    const g = ton(f, (i % 3) * 0.022 - 0.02)
    s.st(ci(x, y, x + a * 0.5, y + b * 0.5), '#a98d72', 1).t(el(x + a, y + b, v * 0.88, v, u), [ton(g, 0.1), g, ton(g, -0.07)], 0.9, 1)
    s.s(ci(x, y, x + a * 1.3, y + b * 1.3), ton(f, 0.14), 0.6, 0.55)
  })
  s.t(el(1.5, -42, 4.6, 6.2, 6), [ton(f, 0.1), f, ton(f, -0.05)], 0.9, 1)
}
function oliva(s: Pero, f: string): void {
  prutik(s, '#8d7a5c', 8, 0.14, 0.96, 46, (x, y, u, i, t) => listok(s, x, y, u, 25 - t * 9, 4.6, ton(f, (i % 2) * 0.05 - 0.02), 0.75), 7)
  listok(s, 2, -35, 4, 14, 3.8, f, 0.75)
}
function paprad(s: Pero, f: string): void {
  prutik(s, ton(f, -0.06), 15, 0.1, 0.97, 66, (x, y, u, i, t) => listok(s, x, y, u, 27 * Math.sin(Math.PI * (0.22 + t * 0.74)) + 1.5, 1.1 + 2.5 * Math.sin(Math.PI * (0.22 + t * 0.72)), ton(f, (i % 2) * 0.03), 0.7, false), 9, 1.4)
  listok(s, 2.8, -34, 4, 9, 1.7, f, 0.8, false)
}
function cecina(s: Pero, f: string): void {
  const r = nahodaZo(17)
  const vetva = (x0: number, y0: number, u: number, d: number) => {
    const [ex, ey] = os(u, d)
    s.st(ci(x0, y0, x0 + ex / 2 + 1, y0 + ey / 2, x0 + ex, y0 + ey), '#8a6244', 1.8)
    for (let i = 0; i < d * 1.5; i++) {
      const t = 0.06 + (i / (d * 1.5)) * 0.96
      for (const q of [-1, 1]) {
        const [a, b] = os(u + q * (52 - t * 24) + r() * 14 - 7, 12.5 - t * 3.5 + r() * 2)
        const [x, y] = [x0 + ex * t, y0 + ey * t]
        s.s(ci(x, y, x + a, y + b), ton(f, -0.09 + r() * 0.05), 1.55).s(ci(x - 0.2, y - 0.25, x + a * 0.95 - 0.2, y + b * 0.95 - 0.25), ton(f, r() * 0.09), 0.85)
      }
    }
  }
  vetva(0, 20, -44, 34)
  vetva(1, 14, 46, 34)
  vetva(2, -4, -36, 25)
  vetva(2, -8, 40, 25)
  vetva(0, 50, 2, 83)
}
function bobule(s: Pero, f: string): void {
  const B: readonly (readonly [number, number])[] = [[-16, 4], [14, -4], [-11, -16], [17, -22], [-15, -32], [3, -41], [10, 14]]
  s.st(ci(0, 50, 2, 20, 0, -10, 3, -38), '#7d5b3f', 1.7)
  for (const [x, y] of B) s.st(ci(1, y + 18, x * 0.6, y + 8, x, y), '#7d5b3f', 1.2)
  listok(s, 1, 30, -52, 24, 6.5, ZELENA)
  listok(s, 1, 22, 50, 24, 6.5, ton(ZELENA, 0.03))
  for (const [x, y] of B) {
    s.t(el(x, y, 6.2), [ton(f, 0.08), f, ton(f, -0.12)], 1, 1.2).l(x - 2, y - 2.3, 1.7, 1.1, -35, 0.85)
    s.f(hv(x + 1.5, y + 2, 5, 1.7, 0.7), ton(f, -0.25), 0.8)
  }
}
function levandula(s: Pero, f: string): void {
  s.st(ci(0, 50, 1.5, 15, 0, -42), '#7c9a63', 1.5)
  listok(s, 0, 46, -20, 30, 2.3, '#8cab74', 0.9, false)
  listok(s, 0, 46, 18, 34, 2.3, '#7fa067', 0.9, false)
  for (let i = 0; i < 9; i++) {
    const [y, w] = [13 - i * 6.3 - (i > 1 ? 3 : 0), (8.8 - i * 0.6) * (i % 2 ? 0.88 : 1.06)]
    for (const [q, z] of [[-1, 0.9], [1, 0.9], [-0.45, 1], [0.45, 1]] as const)
      s.t(el(q * w, y + Math.abs(q) * 1.6, 3.7 * z, 4.6 * z, q * 34), [ton(f, 0.1 + (i % 2) * 0.02), ton(f, 0), ton(f, -0.1)], 0.9, 0.9)
    if (i % 2) s.f(el(w * 0.5, y - 1.5, 1.1), ton(f, 0.2)).f(el(-w * 0.62, y - 1, 1), ton(f, 0.2))
  }
  s.t(el(0, -45, 2.6, 4), [ton(f, 0.1), f, ton(f, -0.08)], 0.9, 0.9)
}
function zavoj(s: Pero, f: string): void {
  const r = nahodaZo(31)
  const konce: (readonly [number, number])[] = []
  for (const [u, d] of [[-34, 40], [-16, 54], [2, 60], [20, 54], [37, 40]] as const) {
    const [a, b] = os(u, d)
    s.st(ci(0, 50, a * 0.3, 20 + b * 0.25, a, 20 + b), '#8fac7c', 0.9)
    for (let i = 0; i < 6; i++) {
      const t = 0.5 + i * 0.1
      const [x, y] = [a * t + (r() * 18 - 9), 20 + b * t + (r() * 12 - 9)]
      s.s(ci(a * (t - 0.14), 20 + b * (t - 0.14), x, y), '#8fac7c', 0.5)
      konce.push([x, y])
    }
  }
  for (const [x, y] of konce) s.u(x, y, r() * 70, 0.066 + r() * 0.022, () => void (kolo(6, (u) => s.t(lu(u, 0, 50, 17, 0, 9), [ton(f, 0.05), f, ton(f, -0.08)], 0.8, 1.4)), s.f(el(0, 0, 12), '#f3df95')))
}
function cezmina(s: Pero, f: string): void {
  const list = (u: number, d: number, x: number, y: number, g: string) => {
    s.u(x, y, u, d / 50, () => {
      s.t('M0 0C-5 -3 -12 -6 -15 -11C-12 -11 -11 -13 -12 -17C-15 -18 -18 -22 -18 -27C-14 -26 -12 -28 -11 -32C-12 -35 -11 -39 -9 -42C-7 -40 -4 -44 0 -50C4 -44 7 -40 9 -42C11 -39 12 -35 11 -32C12 -28 14 -26 18 -27C18 -22 15 -18 12 -17C11 -13 12 -11 15 -11C12 -6 5 -3 0 0Z', [ton(g, 0.1), g, ton(g, -0.09)], 1, 1)
      s.s(ci(0, -1, 0.6, -24, 0, -44), ton(g, 0.16), 1.3, 0.8)
      for (const y2 of [-12, -22, -32]) s.z(() => void s.s(ci(0, y2, 9, y2 - 4), ton(g, 0.14), 0.8, 0.6))
      s.l(-5, -30, 1.8, 7, 14, 0.3)
    })
  }
  list(-66, 50, 2, 8, f)
  list(62, 50, -2, 8, ton(f, 0.03))
  list(-6, 56, 0, 12, ton(f, 0.015))
  for (const [x, y] of [[-8, 12], [8, 13], [0, 3]] as const) s.t(el(x, y, 8.2), ['#ff7a6b', '#d9303a', '#951a33'], 1, 1.3).l(x - 2.6, y - 3, 2.3, 1.5, -35, 0.9)
}
function bahniatka(s: Pero, f: string): void {
  s.st(ci(-1, 50, 3, 18, 0, -14, 2, -36), '#8a5f43', 1.9).st(ci(1.5, 24, 12, 8, 16, -12), '#8a5f43', 1.4)
  for (const [x, y, u] of [[-3, 22, -24], [9, 10, 30], [-2, 2, -22], [6, -8, 24], [-3, -18, -18], [6, -25, 16], [2, -36, 4], [16, -15, 14]] as const) {
    s.u(x, y, u, 1, () => {
      s.t(h(0, 5, -4.6, 0, -4.2, -7, 0, -12.5, 4.2, -7, 4.6, 0), [ton(f, 0.07), f, ton(f, -0.1)], 1, 1.1)
      for (let i = 0; i < 9; i++) s.s(ci(-3.4 + i * 0.85, -1 - (i % 3) * 2.6, -3.7 + i * 0.95, -3.4 - (i % 3) * 2.8), '#ffffff', 0.5, 0.75)
      s.t(h(0, 7.5, -4.2, 3.4, -4, -0.8, 0, 2.6, 4, -0.8, 4.2, 3.4), ['#a06b45', '#7c4a2f', '#5d3523'], 0.9, 0.8)
    })
  }
}
function jarny(s: Pero, f: string): void {
  prutik(s, '#9a7a58', 5, 0.2, 0.9, 50, (x, y, u, i, t) => {
    const d = 26 - t * 9
    const g = ton(f, (i % 2) * 0.04 - 0.01)
    listok(s, x, y, u, d, 8.4 - t * 2, g, 0.55)
    for (const k of [0.35, 0.58]) for (const q of [-1, 1]) {
      const [a, b] = os(u, d * k)
      const [c, e] = os(u + q * 38, d * 0.26)
      s.s(ci(x + a, y + b, x + a + c, y + b + e), ton(g, 0.15), 0.45, 0.6)
    }
  }, 4)
  listok(s, 1, -29, 3, 17, 6, f, 0.55)
}

interface Druh {
  readonly kresli: (s: Pero, f: string) => void
  readonly farba: string
  /** Bežná veľkosť voči najväčšiemu kvetu. */
  readonly v: number
}
/** Id je uložené v pohľadniciach, po vydaní sa nemení. */
export const KVETY = {
  ruza: { kresli: ruza, farba: '#e8637c', v: 1 },
  pivonka: { kresli: pivonka, farba: '#f3a3bb', v: 1.08 },
  slnecnica: { kresli: slnecnica, farba: '#f8bd33', v: 1.05 },
  georgina: { kresli: georgina, farba: '#e0705a', v: 0.98 },
  hortenzia: { kresli: hortenzia, farba: '#8aa6e6', v: 1 },
  tulipan: { kresli: tulipan, farba: '#ef6a6f', v: 0.8 },
  sasanka: { kresli: sasanka, farba: '#fffafb', v: 0.9 },
  mak: { kresli: mak, farba: '#e2453c', v: 0.88 },
  vianocna: { kresli: vianocna, farba: '#d6303c', v: 1.05 },
  narcis: { kresli: narcis, farba: '#fbe06a', v: 0.84 },
  margareta: { kresli: margareta, farba: '#fdfbf7', v: 0.72 },
  nevadza: { kresli: nevadza, farba: '#4f74d9', v: 0.66 },
  ceresna: { kresli: ceresna, farba: '#fbd0dd', v: 0.58 },
} as const satisfies Record<string, Druh>
export const VETVICKY = {
  eukalypt: { kresli: eukalypt, farba: '#9dbba8', v: 1 },
  oliva: { kresli: oliva, farba: '#8ea872', v: 1 },
  jarny: { kresli: jarny, farba: '#7fb069', v: 1 },
  paprad: { kresli: paprad, farba: '#5f9a5c', v: 1 },
  cecina: { kresli: cecina, farba: '#3f7d55', v: 1 },
  cezmina: { kresli: cezmina, farba: '#3c8050', v: 0.7 },
  levandula: { kresli: levandula, farba: '#9a7fd1', v: 1 },
  zavoj: { kresli: zavoj, farba: '#fdfbf8', v: 1 },
  bobule: { kresli: bobule, farba: '#d8413f', v: 0.8 },
  bahniatka: { kresli: bahniatka, farba: '#d9d5d8', v: 1 },
} as const satisfies Record<string, Druh>
export type Kvet = keyof typeof KVETY
export type Vetvicka = keyof typeof VETVICKY
export const MENA_KVETOV = Object.keys(KVETY) as readonly Kvet[]
export const MENA_VETVICIEK = Object.keys(VETVICKY) as readonly Vetvicka[]
export const druhKvetu = (id: Kvet | Vetvicka): Druh => (id in KVETY ? KVETY[id as Kvet] : VETVICKY[id as Vetvicka])
