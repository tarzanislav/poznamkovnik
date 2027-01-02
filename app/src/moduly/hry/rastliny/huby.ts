// SPDX-License-Identifier: MPL-2.0
// Huby na ploche 300 × 400, povrch zeme je pri y = 330. Kresba musí sedieť v znakoch: lupene alebo rúrky, prsteň, pošva, sieťka
// na hlúbiku. Podľa nich sa učí rozdiel medzi druhmi, preto ich stráži tabuľka `ZNAKY` a skúška.

import { type B, type F3, hladka, Kres, kyv, max, min, PI, po, premen, sin, cos } from './kresba'

export const HUBY = ['hrib', 'kozak', 'kuriatko', 'bedla', 'peciarka', 'plavka', 'cervena', 'zelena', 'podhrib', 'prachnovec'] as const
export type IdHuby = (typeof HUBY)[number]
export type Cast = 'klobuk' | 'lupene' | 'rurky' | 'prsten' | 'hlubik' | 'posva' | 'podhubie'
/** Čo druh má a na kresbe musí byť; `listy` sú hrubé žilky kuriatka, ktoré nie sú pravé lupene. */
export const ZNAKY: Readonly<Record<IdHuby, { readonly spodok: 'rurky' | 'lupene' | 'listy'; readonly prsten: boolean; readonly posva: boolean }>> = {
  hrib: { spodok: 'rurky', prsten: false, posva: false },
  kozak: { spodok: 'rurky', prsten: false, posva: false },
  kuriatko: { spodok: 'listy', prsten: false, posva: false },
  bedla: { spodok: 'lupene', prsten: true, posva: false },
  peciarka: { spodok: 'lupene', prsten: true, posva: false },
  plavka: { spodok: 'lupene', prsten: false, posva: false },
  cervena: { spodok: 'lupene', prsten: true, posva: false },
  zelena: { spodok: 'lupene', prsten: true, posva: true },
  podhrib: { spodok: 'rurky', prsten: false, posva: false },
  prachnovec: { spodok: 'rurky', prsten: false, posva: false },
}
export const ZEM_HUBY = 330

interface Klobuk {
  readonly y: number
  /** Polomer, výška a sploštenie spodku. */
  readonly r: number
  readonly h: number
  readonly ry: number
  readonly f: readonly string[]
  readonly okraj: string
  readonly tvar?: 'gula' | 'plochy' | 'dazdnik' | 'miska'
}
const X = 150
function obrysKlobuka({ y, r, h, ry, tvar = 'gula' }: Klobuk): string {
  const hore: readonly B[] =
    tvar === 'gula' ? [[-1, 0.02], [-0.985, 0.3], [-0.82, 0.68], [-0.46, 0.95], [0, 1.02], [0.46, 0.95], [0.82, 0.68], [0.985, 0.3], [1, 0.02]]
      : tvar === 'plochy' ? [[-1, 0.04], [-0.97, 0.4], [-0.74, 0.8], [-0.38, 0.99], [0, 1.02], [0.38, 0.99], [0.74, 0.8], [0.97, 0.4], [1, 0.04]]
        : tvar === 'dazdnik' ? [[-1, 0], [-0.93, 0.3], [-0.62, 0.66], [-0.28, 0.84], [-0.13, 1.06], [0, 1.12], [0.13, 1.06], [0.28, 0.84], [0.62, 0.66], [0.93, 0.3], [1, 0]]
          : [[-1, 0.04], [-0.98, 0.5], [-0.78, 0.92], [-0.44, 1.02], [0, 0.82], [0.44, 1.02], [0.78, 0.92], [0.98, 0.5], [1, 0.04]]
  const dole = po(7).map((i): B => [X + cos((i / 6) * PI) * r, y + sin((i / 6) * PI) * ry * -0.3])
  return hladka([...hore.map(([a, b]): B => [X + a * r, y - b * h]), ...dole.slice(1, 6)], true)
}
function vrch(k: Kres, o: Klobuk): void {
  const d = obrysKlobuka(o)
  k.p(d, k.ziara(o.f, 0.34, 0.2, 0.92), `stroke="${o.okraj}" stroke-width="1.4" stroke-opacity="0.6"`)
  // mäkké svetlo zľava hore a odraz pri pravom okraji
  k.kruh(X - o.r * 0.4, o.y - o.h * 0.66, o.r * 0.3, '#ffffff', 0.2, o.h * 0.15, -24).kruh(X - o.r * 0.45, o.y - o.h * 0.7, o.r * 0.13, '#ffffff', 0.35, o.h * 0.07, -24)
}
function spodok(k: Kres, o: Klobuk, druh: 'lupene' | 'rurky', f: F3, hlubik: number): void {
  const { y, r, ry } = o
  k.kruh(X, y + 1, r * 0.995, f[2], 1, ry).kruh(X, y, r * 0.97, k.ziara([f[1], f[0], f[1]], 0.5, 0.75, 0.75), 1, ry * 0.95)
  if (druh === 'lupene') {
    for (const i of po(64)) {
      const a = (i / 64) * PI * 2 + 0.04
      const od = i % 2 ? 0.52 : 0.14
      k.c(`M${X + cos(a) * max(hlubik * 0.4, r * od)} ${y + sin(a) * ry * od}L${X + cos(a) * r * 0.95} ${y + sin(a) * ry * 0.92}`, f[2], i % 2 ? 0.9 : 1.4, sin(a) > 0 ? 0.55 : 0.75)
    }
  } else {
    for (const i of po(170)) {
      const [a, q] = [i * 2.39996, Math.sqrt((i + 0.5) / 170) * 0.95]
      k.kruh(X + cos(a) * q * r, y + sin(a) * q * ry, 1.5, f[2], 0.55, 1)
    }
  }
  // tieň klobúka nad hlúbikom
  k.kruh(X + 4, y - ry * 0.12, hlubik * 0.95, f[2], 0.35, ry * 0.5)
}
function hlubik(k: Kres, od: number, kam: number, hore: number, dole: number, f: F3, prehyb = 0, brucho = 0): string {
  const L = kam - od
  const d = hladka([[X - hore / 2, od], [X - hore / 2 - (dole - hore) * 0.1 + prehyb, od + L * 0.34], [X - (hore + dole) / 4 - brucho + prehyb, od + L * 0.68], [X - dole / 2, kam - dole * 0.16], [X - dole * 0.24, kam], [X + dole * 0.24, kam], [X + dole / 2, kam - dole * 0.16], [X + (hore + dole) / 4 + brucho + prehyb, od + L * 0.68], [X + hore / 2 + (dole - hore) * 0.1 + prehyb, od + L * 0.34], [X + hore / 2, od]], true)
  k.p(d, k.prechod([f[0], f[0], f[1], f[2]], 'x1="0" y1="0" x2="1" y2="0.08"'), `stroke="${f[2]}" stroke-width="1.2" stroke-opacity="0.7"`)
  return d
}
/** Blanitý prsteň: visí ako suknička a je jemne ryhovaný. */
function prsten(k: Kres, y: number, w: number, h: number, f: F3): void {
  const dole = po(11).map((i): B => [X - w * 0.5 + (w * i) / 10, y + h * (0.72 + (i % 2) * 0.24) + sin((i / 10) * PI) * h * 0.3])
  k.p(hladka([[X + w * 0.27, y], [X, y + 4], [X - w * 0.27, y], ...dole], true), k.prechod([f[0], f[0], f[1], f[2]], 'x1="0" y1="0" x2="1" y2="0.2"'), `stroke="${f[2]}" stroke-width="1.1"`)
  for (const i of po(13)) k.c(`M${X - w * 0.25 + (w * 0.5 * i) / 12} ${y + 3}L${X - w * 0.44 + (w * 0.88 * i) / 12} ${y + h * 0.78 + sin((i / 12) * PI) * h * 0.24}`, f[2], 0.9, 0.5)
  k.kruh(X, y + 1, w * 0.28, f[2], 0.5, 4).kruh(X, y, w * 0.27, f[0], 1, 3.4)
}
/** Sieťka na hlúbiku. */
function sietka(k: Kres, od: number, kam: number, w: (t: number) => number, f: string, hrubka: number, o: number): void {
  const [n, m] = [8, 7]
  for (const r of po(n + 1)) for (const i of po(m + 1)) {
    const b = (a: number, c: number): B => {
      const t = (c / n) * 1
      const q = ((a + (c % 2) * 0.5) / m) * 2 - 1
      return [X + sin(max(-1, min(1, q)) * 1.45) * w(t) * 0.475, od + (kam - od) * t + (1 - q * q) * 5]
    }
    if (r === n) continue
    const [p, l, z] = [b(i, r), b(r % 2 ? i : i - 1, r + 1), b(r % 2 ? i + 1 : i, r + 1)]
    for (const q of [l, z]) k.c(`M${p[0]} ${p[1]}Q${(p[0] + q[0]) / 2} ${(p[1] + q[1]) / 2 + 2} ${q[0]} ${q[1]}`, f, hrubka, o)
  }
}
const BIELA: F3 = ['#fffdf6', '#ece5d4', '#b5a98f']
const VAPNO: F3 = ['#fffefa', '#f0ece0', '#c2b9a4']

/** Plodnice práchnovca bez kmeňa; v krajine je kmeň buka. */
export function plodnice(k: Kres): void {
  // Každý rok prirastie zospodu nový pás: najstarší sivý je hore, najmladší svetlý dole.
  const kopyto = (x: number, y: number, m: number): void => void k.v(x, y, 0, m, () => {
    k.kruh(6, 34, 84, '#2c2a26', 0.3, 22)
    k.p(hladka([[-78, 26], [-62, 46], [0, 56], [64, 46], [80, 26], [0, 18]], true), k.prechod(['#ecd9b8', '#c9a878', '#8d6a42']), 'stroke="#7b5b37" stroke-width="1.2"')
    for (const i of po(70)) k.kruh(sin(i * 2.4) * 62 * Math.sqrt((i + 1) / 70), 39 + cos(i * 2.4) * 10 * Math.sqrt((i + 1) / 70), 1.2, '#7b5a38', 0.6, 0.9)
    const pasy = ['#e9d3a8', '#c39a66', '#a9835a', '#b9b0a4', '#8f8880', '#a8a198', '#7d7770', '#96908a', '#6e6964'] as const
    pasy.forEach((f, i) => {
      const s = 1 - i * 0.082
      const T = ([a, c]: B): B => [a * (0.28 + 0.72 * s) * (i ? 1 : 1.01), -84 + (c + 84) * s]
      k.p(hladka(([[-80, 30], [-78, -6], [-58, -50], [-30, -76], [0, -84], [30, -76], [58, -50], [78, -6], [80, 30], [40, 40], [0, 43], [-40, 40]] as readonly B[]).map(T), true), k.prechod([f, f, '#4d4741'], 'x1="0" y1="0" x2="1.1" y2="0.35"'), 'stroke="#3d3833" stroke-width="1" stroke-opacity="0.5"')
    })
    k.kruh(-30, -36, 20, '#ffffff', 0.16, 9, -38)
  })
  kopyto(150, 276, 1.1)
  kopyto(138, 122, 0.78)
}

const KRESBY: Readonly<Record<IdHuby, (k: Kres) => void>> = {
  hrib: (k) => {
    const o: Klobuk = { y: 168, r: 112, h: 104, ry: 33, f: ['#c98c55', '#99592b', '#6d3918', '#4b2410'], okraj: '#e6c79d' }
    spodok(k, o, 'rurky', ['#f4ecc4', '#e3d79a', '#a89a58'], 66)
    hlubik(k, 172, 340, 66, 100, ['#fbf1dc', '#e6cfa6', '#b18d5e'], 0, 7)
    // Biela jemná sieťka hore na hlúbiku
    sietka(k, 178, 262, (t) => 68 + t * 18, '#fffdf4', 1.5, 0.85)
    vrch(k, o)
  },
  podhrib: (k) => {
    const o: Klobuk = { y: 166, r: 104, h: 86, ry: 31, f: ['#dcb57c', '#b88950', '#8d6332', '#694620'], okraj: '#7d5529' }
    spodok(k, o, 'rurky', ['#f6e0d8', '#e8c3ba', '#b0867e'], 52)
    hlubik(k, 170, 340, 50, 84, ['#f0dcae', '#cfae74', '#8f6c3c'], 2, 5)
    // Tmavá hrubá sieťka po celom hlúbiku
    sietka(k, 176, 318, (t) => 52 + t * 28, '#6b4524', 2, 0.85)
    vrch(k, o)
  },
  kozak: (k) => {
    const o: Klobuk = { y: 142, r: 84, h: 78, ry: 25, f: ['#b79a7c', '#8b6c50', '#614734', '#423024'], okraj: '#5b4331' }
    spodok(k, o, 'rurky', ['#efeade', '#d8cfbd', '#9b907c'], 30)
    hlubik(k, 146, 340, 30, 48, ['#faf6ec', '#ded6c6', '#a1978a'], 5, 2)
    // Tmavé šupinky
    for (const r of po(18)) for (const i of po(5)) {
      const w = 15 + r * 0.62
      const x = X + 5 * sin((r / 17) * PI) + (((i + (r % 2) * 0.5) / 4.5) * 2 - 1) * w * 0.9
      k.kruh(x + kyv(r, i), 158 + r * 9.6 + kyv(i, r) * 2, 2.5, '#3f342d', 0.82, 1.7, kyv(i, r) * 30)
    }
    vrch(k, o)
  },
  kuriatko: (k) => {
    const jedno = (x: number, y: number, m: number, z: 1 | -1): void => void k.v(x, y, 0, [m * z, m], () => {
      const f: F3 = ['#ffdc63', '#f4b022', '#c67c0c']
      // vrch s preliačeným stredom
      k.p(hladka([[-92, -150], [-70, -176], [-28, -182], [10, -176], [48, -186], [84, -168], [96, -146], [60, -132], [0, -126], [-56, -134]], true), k.ziara(['#ffe585', f[1], '#db930f'], 0.35, 0.2, 0.85), 'stroke="#c67c0c" stroke-width="1.2" stroke-opacity="0.6"')
      k.kruh(2, -158, 46, '#c67c0c', 0.35, 11).kruh(4, -155, 28, '#a8640a', 0.3, 6)
      // Spodok plynule prechádza do hlúbika
      k.p(hladka([[-92, -150], [-60, -138], [-20, -128], [22, -130], [64, -134], [96, -146], [70, -108], [34, -70], [20, -30], [16, 2], [0, 7], [-14, 2], [-16, -30], [-30, -72], [-64, -112]], true), k.prechod(['#ffe07a', f[1], f[2]], 'x1="0" y1="0" x2="1" y2="0.3"'), 'stroke="#c67c0c" stroke-width="1.2" stroke-opacity="0.6"')
      // Hrubé rozvetvené lišty zbiehajúce po hlúbiku
      for (const i of po(11)) {
        const q = i / 5 - 1
        const [ax, ay] = [q * 86, -139 - Math.abs(q) * 7 + (1 - Math.abs(q)) * 9]
        const d = hladka([[q * 9, -34 + Math.abs(q) * 10], [q * 25, -78], [q * 56, -114], [ax, ay]])
        k.c(d, '#bd7409', 2.6, 0.7).c(d, '#ffe792', 1.1, 0.9)
        if (i % 2) k.c(hladka([[q * 40, -98], [q * 52 + 5, -118], [ax + 9, ay - 1]]), '#bd7409', 2, 0.6)
      }
    })
    jedno(204, 338, 0.68, -1)
    jedno(118, 340, 1.06, 1)
  },
  bedla: (k) => {
    const o: Klobuk = { y: 112, r: 126, h: 62, ry: 31, f: ['#fbf1dd', '#ecd9b6', '#c9a97a'], okraj: '#a98a5c', tvar: 'dazdnik' }
    spodok(k, o, 'lupene', ['#fffdf5', '#f1ead9', '#b7a98d'], 20)
    hlubik(k, 116, 334, 17, 24, ['#f6e9d0', '#d9c09a', '#987751'], 0)
    // Kresba ako hadia koža
    for (const r of po(15)) k.c(`M${X - 8.5 - r * 0.2} ${166 + r * 10.5}l6 -4l5 5l6 -5l${2 + r * 0.2} 4`, '#7b5433', 2.5, 0.82)
    k.kruh(X, 330, 22, k.ziara(['#f2e2c4', '#cdb08a', '#94724c']), 1, 15)
    // Hrubý posúvateľný prsteň
    k.kruh(X, 154, 26, '#8d6c46', 1, 9).kruh(X, 150, 27, k.prechod(['#fffaf0', '#efe0c4', '#bb9a70']), 1, 8.5).kruh(X, 148, 13, '#a58560', 0.9, 3.6).p(`M${X - 8} 128h16v20h-16Z`, k.prechod(['#f6e9d0', '#e2cba6', '#a98960'], 'x1="0" y1="0" x2="1" y2="0"'))
    vrch(k, o)
    k.kruh(X, 47, 19, '#7d5330', 1, 8).kruh(X - 4, 45, 10, '#a67849', 0.8, 4)
    for (const [n, q, s] of [[9, 0.3, 7.5], [14, 0.5, 8], [18, 0.7, 7], [22, 0.88, 5.5]] as const) for (const i of po(n)) {
      const a = (i / n) * 2 - 1
const [x, y] = [X + a * 126 * q, 112 - 62 * (1.08 - q * 0.93) + a * a * 11 * q]
      k.p(hladka([[x - s, y + 1], [x - s * 0.2, y - s * 0.55], [x + s, y], [x + s * 0.3, y + s * 0.5]], true), ['#8f6137', '#a87848', '#7b5230'][(i + n) % 3]!, 'opacity="0.9"')
    }
  },
  peciarka: (k) => {
    const o: Klobuk = { y: 172, r: 96, h: 76, ry: 30, f: ['#ffffff', '#f4efe6', '#d2c8b8', '#aca08e'], okraj: '#a99c88' }
    spodok(k, o, 'lupene', ['#eeb4ae', '#d08a86', '#8d4f4c'], 36)
    hlubik(k, 176, 340, 36, 42, BIELA, 2)
    prsten(k, 218, 70, 20, BIELA)
    vrch(k, o)
    for (const i of po(16)) k.c(`M${X + kyv(i) * 58} ${122 + kyv(i, 2) * 20}q5 2 10 0`, '#c9bda9', 1.4, 0.6)
  },
  plavka: (k) => {
    const o: Klobuk = { y: 166, r: 98, h: 46, ry: 31, f: ['#c4d295', '#93ac66', '#6a874a', '#4f6b3a'], okraj: '#5c7740', tvar: 'miska' }
    spodok(k, o, 'lupene', ['#fffef8', '#f3eedf', '#bfb49b'], 40)
    hlubik(k, 170, 340, 42, 40, VAPNO, 0, 2)
    for (const i of po(5)) k.c(`M${X - 12 + i * 7} ${196 + kyv(i) * 8}l${kyv(i, 3) * 2} ${104 + kyv(i, 2) * 12}`, '#cfc7b4', 1.1, 0.6)
    vrch(k, o)
    k.kruh(X, 130, 46, '#42602f', 0.3, 8).kruh(X + 4, 131, 27, '#3b5829', 0.24, 5)
  },
  cervena: (k) => {
    const o: Klobuk = { y: 156, r: 108, h: 86, ry: 31, f: ['#ff7a4c', '#e3301c', '#b81512', '#7e0a10'], okraj: '#8d0e10' }
    spodok(k, o, 'lupene', ['#fffdf4', '#f5efdf', '#bfb296'], 30)
    hlubik(k, 160, 320, 30, 40, VAPNO, 1)
    // Zhrubnutá báza s pásikmi bradavičiek, bez voľnej pošvy
    k.kruh(X, 322, 33, k.ziara(['#fffef8', '#efe8d8', '#b9ad95']), 1, 22)
    for (const r of po(3)) for (const i of po(8)) k.kruh(X - 27 + i * 7.8 + (r % 2) * 3, 306 + r * 8 + sin((i / 7) * PI) * 4, 4.2, r % 2 ? '#fffdf2' : '#f0e9d6', 1, 3).c(`M${X - 30 + i * 7.8 + (r % 2) * 3} ${309 + r * 8 + sin((i / 7) * PI) * 4}q3 2 6 0`, '#b3a78d', 1, 0.7)
    prsten(k, 192, 82, 27, ['#fffef6', '#f4ecd4', '#c9bb92'])
    vrch(k, o)
    for (const [a, b, s, u] of [[-76, 22, 9, -50], [-52, 46, 12, -34], [-26, 20, 10, -10], [-14, 66, 13, -8], [8, 40, 11, 4], [22, 78, 10, 12], [34, 16, 12, 10], [48, 54, 12, 30], [72, 30, 10, 48], [-44, 72, 9, -30], [88, 12, 7, 56], [-94, 10, 7, -60], [-4, 20, 8, 0], [60, 72, 7, 36]] as const) {
      const T = premen(X + a, 156 - b, 1, (u * PI) / 180)
      const tv = po(7).map((i): B => T([cos((i / 7) * PI * 2) * s * (1 + kyv(i, a) * 0.16), sin((i / 7) * PI * 2) * s * 0.66 * (1 + kyv(i, b) * 0.16)]))
      k.p(hladka(tv.map(([x, y]): B => [x + 1.6, y + 2.4]), true), '#6d0b0d', 'opacity="0.5"').p(hladka(tv, true), k.ziara(['#ffffff', '#fbf3e0', '#d8c9aa']))
    }
  },
  zelena: (k) => {
    const o: Klobuk = { y: 150, r: 94, h: 74, ry: 29, f: ['#cfd38c', '#9ba452', '#6d7a33', '#4a5622'], okraj: '#5b6829' }
    // Blanitá pošva: zadná stena za hlúbikom
    k.p(hladka([[106, 300], [114, 278], [128, 286], [150, 276], [172, 288], [186, 276], [194, 302], [150, 320]], true), '#cfc6ae', 'stroke="#a79c82" stroke-width="1.2"')
    spodok(k, o, 'lupene', ['#ffffff', '#f4f2e6', '#bcb69f'], 26)
    hlubik(k, 154, 330, 26, 34, ['#fdfdf2', '#e6e6cf', '#acab8b'], 2)
    for (const r of po(9)) k.c(`M${X - 11 - r * 0.4} ${230 + r * 8}l7 -3l7 4l8 -3`, '#a9ad76', 1.5, 0.6)
    prsten(k, 186, 74, 27, ['#fffff6', '#f0eed8', '#bdb994'])
    // predná stena pošvy s roztrhaným okrajom
    k.p(hladka([[104, 300], [110, 294], [120, 306], [134, 296], [150, 310], [166, 297], [180, 307], [190, 294], [196, 300], [198, 330], [178, 354], [150, 360], [122, 354], [102, 330]], true), k.prechod(['#ffffff', '#f2ecdc', '#c6baa0'], 'x1="0" y1="0" x2="1" y2="0.5"'), 'stroke="#a2967b" stroke-width="1.5"')
    for (const i of po(7)) k.c(`M${114 + i * 12} ${314 + kyv(i) * 4}q${kyv(i, 2) * 3} 16 ${(150 - 114 - i * 12) * 0.2} 30`, '#b3a78c', 1.1, 0.6)
    vrch(k, o)
    // vrastené vlákna
    for (const i of po(26)) {
      const a = (i / 25) * 2 - 1
      k.c(hladka([[X + a * 14, 82 + a * a * 4], [X + a * 58, 98 + a * a * 20], [X + a * 91, 147 - Math.abs(a) * 3 - (1 - a * a) * 6]]), '#4b5720', 1, 0.24)
    }
    k.kruh(X, 92, 34, '#4b5720', 0.3, 12)
  },
  prachnovec: (k) => {
    // Kmeň buka s dvoma plodnicami v tvare kopyta
    k.p('M70 0Q82 120 66 240Q60 330 52 400H212Q204 320 208 230Q214 110 202 0Z', k.prechod(['#c9cbc4', '#a5a9a1', '#71766f'], 'x1="0" y1="0" x2="1" y2="0.06"'))
    for (const i of po(26)) k.c(`M${90 + kyv(i) * 18 + (i % 4) * 22} ${10 + i * 15}q12 4 ${26 + kyv(i, 3) * 10} 0`, '#6b7069', 1.4, 0.5)
    for (const i of po(8)) k.kruh(130 + kyv(i, 4) * 52, 30 + i * 46, 10, '#b3bf97', 0.5, 6)
    plodnice(k)
  },
}
export const HUBA = KRESBY

/** Podhubie: sieť tenkých vlákien pod zemou, vetví sa od bázy huby. */
export function podhubie(k: Kres, x: number, y: number, dosah: number, n = 7, f = '#fff6e0'): void {
  const vlakno = (px: number, py: number, u: number, L: number, w: number, i: number): void => {
    const s = 5
    const b: B[] = [[px, py]]
    let [a, cx, cy] = [u, px, py]
    for (const q of po(s)) {
      a += kyv(i + q * 3, n) * 0.5
      cx += (cos(a) * L) / s
      cy += (sin(a) * L * 0.72) / s
      b.push([cx, cy])
    }
    k.c(hladka(b), f, w, 0.85)
    if (w > 0.8) for (const q of [2, 3, 4, 5]) vlakno(b[q]![0], b[q]![1], a + (q % 2 ? 0.75 : -0.75) + kyv(i, q) * 0.3, L * 0.52, w * 0.58, i * 3 + q)
  }
  for (const i of po(n)) vlakno(x, y, 0.12 * PI + (i / (n - 1)) * PI * 0.76, dosah, 2.6, i + 1)
}
export const ANATOMIA: Readonly<Record<'zelena' | 'hrib', Readonly<Partial<Record<Cast, B>>>>> = {
  // Kde na kresbe je ktorá časť
  zelena: { klobuk: [122, 104], lupene: [206, 158], prsten: [168, 204], hlubik: [152, 252], posva: [128, 336], podhubie: [92, 398] },
  hrib: { klobuk: [110, 104], rurky: [226, 172], hlubik: [150, 272], podhubie: [92, 398] },
}

/** Obdĺžnik časti na ploche 300 × 400: ľavý, horný, pravý, dolný okraj. Na tieto miesta sa ťuká pri porovnávaní. */
export type Ram = readonly [number, number, number, number]
export const RAMY: Readonly<Record<'zelena' | 'podhrib', Readonly<Partial<Record<Cast, Ram>>>>> = {
  zelena: { klobuk: [54, 72, 246, 140], lupene: [56, 140, 244, 182], prsten: [106, 184, 194, 226], hlubik: [122, 228, 178, 282], posva: [92, 284, 208, 366] },
  podhrib: { klobuk: [44, 76, 256, 148], rurky: [44, 148, 256, 200], hlubik: [98, 202, 202, 342] },
}
