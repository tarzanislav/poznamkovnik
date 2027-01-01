// SPDX-License-Identifier: MPL-2.0
// Kresba každého druhu: postoj, tvar tela, farebné polia a znaky, podľa ktorých sa vták pozná. Kto niečo mení, porovná to
// s obrázkom v atlase; kresba nesmie učiť nesprávny znak.

import type { Nahoda } from '../nahoda'
import type { IdVtaka } from './vtaky'
import { type Bod, type Chvost, type Gula, type K, type Kridlo, type List, type Noha, type Oko, type Pierka, type Pole, ton, type Zobak } from './stetec'

export interface Nacrt {
  /** Od hrude ku koreňu chvosta. */
  readonly telo: readonly Gula[]
  /** Od temena po krk. */
  readonly hlava: readonly Gula[]
  /** Okolo čoho sa hlava otáča. */
  readonly os: Bod
  readonly f: string
  readonly fh: string
  readonly polia: readonly Pole[]
  readonly poliaHlavy: readonly Pole[]
  readonly pierka: Pierka
  readonly pierkaHlavy: Pierka
  /** Sila tieňa; biele vtáky ho majú slabší a modrastý. */
  readonly tien?: number
  readonly chvost: Chvost
  /** Sova stojí na konári a chvost jej visí za ním. */
  readonly nohyVpredu?: true
  readonly kridla: readonly (Kridlo & { readonly zrkadlo?: number })[]
  readonly zobak: Zobak
  readonly oci: readonly Oko[]
  readonly nohy: readonly Noha[]
  /** Čiarky a bodky: po pierkach na tele, pred krídlom. */
  readonly vzor?: (l: List, n: Nahoda) => void
  readonly vzorHlavy?: (l: List, n: Nahoda) => void
  /** Navrch hlavy (chochol, vejár okolo očí) a pod hlavou. */
  readonly naHlave?: (k: K, n: Nahoda) => void
  readonly podHlavou?: (k: K) => void
  /** Celý vták sa na obrázku natočí: brhlík lezie dolu hlavou. */
  readonly natoc?: number
  /** V lete: dĺžka a šírka krídla, špicatosť, sklon tela a hlavy. */
  /** Bocian letí s natiahnutým krkom. */
  readonly vLete?: Partial<Nacrt>
  readonly let: { readonly d: number; readonly s: number; readonly o: number; readonly telo: number; readonly hlava?: number; readonly kryt?: string; readonly letky?: string; readonly hroty?: string; readonly nohy?: true }
}

const nohy = (f: string, s: number, a: Bod, z: Bod, b: Bod, posun = 16, t: Noha['t'] = 'konar', dole = 0): Noha[] => [
  { t, a: [a[0] + posun, a[1] - 2], z: [z[0] + posun, z[1] - 1], b: [b[0] + posun, b[1] - dole], s: s * 0.94, f, vzadu: true },
  { t, a, z, b, s, f },
]
/** Čiarky pozdĺž tela v danej oblasti. */
const ciarky = (k: K, n: Nahoda, kolko: number, kde: (t: number, u: number) => Bod, smer: number, d: number, s: number, f: string): void => {
  k.lineCap = 'round'
  for (let i = 0; i < kolko; i++) {
    const [x, y] = kde(n(), n())
    const u = smer + (n() - 0.5) * 0.3
    k.beginPath()
    k.moveTo(x, y)
    k.lineTo(x + Math.cos(u) * d * (0.7 + n() * 0.6), y + Math.sin(u) * d * (0.7 + n() * 0.6))
    k.strokeStyle = f
    k.lineWidth = s * (0.7 + n() * 0.6)
    k.stroke()
  }
}
/** Priečne vlnky na bruchu (sokol, kukučka). */
const priecky = (k: K, a: Bod, b: Bod, sirka: number, kolko: number, s: number, f: string, preruseno = 0): void => {
  const u = Math.atan2(b[1] - a[1], b[0] - a[0]) + Math.PI / 2
  k.strokeStyle = f
  k.lineWidth = s
  k.lineCap = 'round'
  for (let i = 0; i < kolko; i++) {
    const t = (i + 0.5) / kolko
    const [x, y] = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
    for (let j = preruseno ? -3 : 0; j < (preruseno ? 3 : 1); j++) {
      const [q, r] = preruseno ? [(j + 0.15) / 3, (j + 0.15 + 1 - preruseno) / 3] : [-1, 1]
      k.beginPath()
      const bod = (w: number, v: number): Bod => [x + Math.cos(u) * sirka * w + Math.cos(u - Math.PI / 2) * v, y + Math.sin(u) * sirka * w + Math.sin(u - Math.PI / 2) * v]
      k.moveTo(...bod(q, 0))
      k.quadraticCurveTo(...bod((q + r) / 2, s * 1.6), ...bod(r, 0))
      k.stroke()
    }
  }
}
const pasy = (k: K, d: number, s: number, f: string, kolko: number, od = 0.25, hrubka = 0.07): void => {
  k.fillStyle = f
  for (let i = 0; i < kolko; i++) k.fillRect(d * (od + ((1 - od) * i) / kolko), -s * 2, d * hrubka, s * 4)
}
const MALE: Pierka = { n: 1100, d: 7.5, s: 1.7, rozdiel: 0.16 }
const MALEH: Pierka = { n: 900, d: 4.8, s: 1.25, rozdiel: 0.12 }
const DRAVEC: Pierka = { n: 1000, d: 11, s: 2.8, rozdiel: 0.24 }

/** Tvár sovy: dva vejáre pierok okolo očí. */
const zavoj = (k: K, n: Nahoda, oci: readonly Bod[], r: number, svetla: string, tmava: string, okraj: string): void => {
  for (const [x, y] of oci) {
    const v = x < oci[0]![0] + 1 ? 0 : 1
    for (let q = 1; q > 0.3; q -= 0.14) {
      for (let i = 0; i < 46; i++) {
        const u = (i / 46) * Math.PI * 2 + n() * 0.1
        const d = r * q * (0.94 + n() * 0.1) * (1 + 0.1 * Math.sin(u))
        k.beginPath()
        k.moveTo(x + Math.cos(u) * d * 0.72, y + Math.sin(u) * d * 0.72)
        k.lineTo(x + Math.cos(u) * d, y + Math.sin(u) * d)
        k.strokeStyle = q > 0.9 ? okraj : ton(i % 3 ? svetla : tmava, (n() - 0.5) * 0.2, 0.85)
        k.lineWidth = r * 0.085
        k.lineCap = 'round'
        k.stroke()
      }
    }
    void v
  }
}

export const DRUHY: Readonly<Record<IdVtaka, Nacrt>> = {
  sykorka: {
    telo: [[84, 110, 30], [106, 132, 36], [140, 148, 27], [166, 157, 12]],
    hlava: [[77, 80, 27], [91, 101, 27]],
    os: [98, 108],
    f: '#f4d73f',
    fh: '#1b1d28',
    polia: [
      { b: [[92, 78], [128, 98], [164, 134], [182, 158], [160, 150], [128, 124], [98, 112]], f: '#8b9f48', m: 4 },
      { b: [[140, 166], [164, 156], [180, 164], [160, 178]], f: '#f5f3e2', m: 3 },
      { b: [[54, 100], [62, 132], [86, 158], [124, 172]], f: '#171820', s: 11, m: 1 },
    ],
    poliaHlavy: [
      { b: [[61, 86], [70, 77], [86, 77], [99, 88], [99, 101], [84, 105], [68, 100]], f: '#fdfcf4', m: 1.5 },
      { b: [[101, 70], [108, 80], [112, 96], [104, 90]], f: '#eef0b4', m: 2.5 },
      { b: [[104, 92], [120, 104], [114, 122], [102, 112]], f: '#9db04f', m: 3 },
      { b: [[82, 106], [104, 108], [108, 128], [84, 130]], f: '#f4d73f', m: 2 },
    ],
    pierka: MALE,
    pierkaHlavy: MALEH,
    chvost: { a: [160, 154], u: 24, d: 62, s: 24, f: '#4b6a86', kraj: '#e9eff0', lem: '#9fb9c8' },
    kridla: [{ a: [96, 101], b: [184, 162], h: 42, kryt: '#7e9bae', velke: '#5b7a93', pas2: '#f7f8ef', letky: '#566f87', lem: '#c4d6a4', hroty: '#414f61', lemHrotov: '#b4c8d4' }],
    zobak: { t: 'kuzel', a: [54, 84], d: 13, v: 9, f: '#2f3038' },
    oci: [{ a: [66, 76], r: 4.3 }],
    nohy: nohy('#6d7f92', 3.1, [112, 164], [116, 184], [106, 204]),
    let: { d: 112, s: 46, o: 0.1, telo: -26, hlava: 14 },
  },
  belasa: {
    telo: [[88, 116, 32], [110, 137, 36], [140, 152, 25], [162, 161, 11]],
    hlava: [[82, 85, 28], [95, 106, 29]],
    os: [102, 112],
    f: '#f8e04f',
    fh: '#fcfcf6',
    polia: [
      { b: [[98, 86], [130, 104], [162, 138], [178, 160], [156, 152], [126, 128], [102, 116]], f: '#8fa763', m: 4 },
      { b: [[146, 168], [162, 160], [174, 168], [158, 178]], f: '#f8f6e6', m: 3 },
      { b: [[84, 140], [98, 158], [114, 166]], f: '#54658a', s: 3, m: 3, a: 0.34 },
    ],
    poliaHlavy: [
      { b: [[64, 66], [78, 56], [98, 58], [110, 74], [100, 75], [82, 69]], f: '#2f7fd2', m: 1 },
      { b: [[54, 90], [66, 86], [86, 84], [110, 86]], f: '#1e2c52', s: 4.6, m: 0.5 },
      { b: [[108, 72], [116, 88], [120, 108], [108, 110], [104, 92]], f: '#2c5298', m: 1.5 },
      { b: [[56, 95], [64, 96], [72, 106], [80, 116], [70, 112]], f: '#1e2c52', m: 1 },
      { b: [[72, 110], [88, 117], [110, 108]], f: '#2c5298', s: 6, m: 1 },
      { b: [[78, 120], [96, 119], [116, 113], [122, 136], [90, 142]], f: '#f8e04f', m: 1.5 },
    ],
    pierka: MALE,
    pierkaHlavy: MALEH,
    chvost: { a: [157, 158], u: 30, d: 50, s: 22, f: '#3f86cc', lem: '#8fc0ea' },
    kridla: [{ a: [101, 107], b: [180, 166], h: 40, kryt: '#4a93d8', velke: '#3a7cc4', pas2: '#f7fafb', letky: '#4282be', lem: '#a7d0ea', hroty: '#375d86', lemHrotov: '#9cc6e6' }],
    zobak: { t: 'kuzel', a: [56, 90], d: 9, v: 8, f: '#3a3c46' },
    oci: [{ a: [70, 84], r: 4.1 }],
    nohy: nohy('#64788e', 3, [112, 168], [117, 187], [107, 204]),
    let: { d: 106, s: 45, o: 0, telo: -30, hlava: 16 },
  },
  vrabec: {
    telo: [[86, 112, 34], [112, 134, 39], [146, 150, 28], [171, 160, 13]],
    hlava: [[79, 82, 28], [93, 104, 30]],
    os: [100, 112],
    f: '#cfc8ba',
    fh: '#d9d3c6',
    polia: [
      { b: [[92, 76], [128, 92], [168, 132], [188, 160], [164, 152], [128, 126], [98, 112]], f: '#96653c', m: 4 },
      { b: [[150, 138], [172, 146], [184, 160], [168, 158]], f: '#9b9588', m: 4 },
    ],
    poliaHlavy: [
      { b: [[56, 72], [70, 56], [90, 56], [102, 68], [88, 70], [70, 70]], f: '#8e9093', m: 1.5 },
      { b: [[72, 72], [90, 66], [106, 72], [118, 98], [110, 116], [100, 100], [94, 82]], f: '#8c4a25', m: 2 },
      { b: [[52, 82], [60, 74], [74, 76], [72, 82], [60, 88]], f: '#1c1817', m: 1 },
      { b: [[54, 90], [66, 94], [76, 106], [84, 126], [66, 124], [56, 106]], f: '#1f1a19', m: 1.5 },
      { b: [[76, 72], [84, 70]], f: '#f4efe2', s: 2.6 },
    ],
    pierka: MALE,
    pierkaHlavy: MALEH,
    vzor: (l, n) => l.vnutri(() => ciarky(l.k, n, 26, (t, u) => [104 + t * 62, 92 + t * 44 + u * 12], 0.7, 14, 3.4, 'rgba(38,24,16,0.72)')),
    chvost: { a: [164, 156], u: 24, d: 54, s: 24, f: '#5d4a38', lem: '#a8875f' },
    kridla: [{ a: [98, 100], b: [188, 163], h: 45, kryt: '#96512a', pas1: '#f6f1e4', velke: '#5b3c26', letky: '#54402e', lem: '#c99a5e', hroty: '#43342a', lemHrotov: '#b18f65', hrubkaLemu: 1.4 }],
    zobak: { t: 'kuzel', a: [56, 85], d: 18, v: 16, f: '#3b3736' },
    oci: [{ a: [68, 77], r: 4.1 }],
    nohy: nohy('#b58a72', 3.4, [114, 168], [118, 186], [108, 204]),
    let: { d: 112, s: 47, o: 0.1, telo: -26, hlava: 14, letky: '#6b5138' },
  },
  drozd: {
    telo: [[82, 108, 31], [108, 130, 37], [146, 146, 28], [176, 153, 14]],
    hlava: [[71, 78, 25], [86, 97, 27]],
    os: [94, 104],
    f: '#2b2a31',
    fh: '#2b2a31',
    polia: [{ b: [[70, 110], [84, 140], [120, 168], [90, 160], [62, 130]], f: '#3c3a44', m: 6 }],
    poliaHlavy: [],
    pierka: { ...MALE, rozdiel: 0.34 },
    pierkaHlavy: { ...MALEH, rozdiel: 0.34 },
    chvost: { a: [170, 149], u: 6, d: 62, s: 27, f: '#25242a', lem: '#4c4a55' },
    kridla: [{ a: [96, 98], b: [196, 153], h: 42, kryt: '#302f37', letky: '#27262d', lem: '#55525f' }],
    zobak: { t: 'drozd', a: [50, 82], d: 24, v: 10, f: '#f6a01c' },
    oci: [{ a: [62, 74], r: 4.2, kruh: '#f4a92c' }],
    nohy: nohy('#6a5142', 3.6, [112, 164], [120, 184], [108, 206], 18),
    let: { d: 128, s: 50, o: 0.1, telo: -20, hlava: 10 },
  },
  cervienka: {
    telo: [[92, 120, 38], [114, 140, 39], [142, 154, 26], [162, 161, 11]],
    hlava: [[86, 84, 29], [96, 108, 33]],
    os: [104, 114],
    f: '#f3ecdd',
    fh: '#8f7650',
    polia: [
      { b: [[104, 84], [134, 102], [166, 138], [178, 160], [156, 156], [128, 136], [108, 120]], f: '#8f7650', m: 4 },
      { b: [[62, 92], [104, 100], [112, 128], [98, 150], [70, 148], [52, 124]], f: '#a9b4ba', m: 7 },
      { b: [[62, 92], [98, 100], [104, 124], [90, 142], [70, 140], [56, 120]], f: '#ea742a', m: 3 },
    ],
    poliaHlavy: [
      { b: [[66, 62], [84, 72], [98, 92], [104, 118], [112, 112], [108, 84], [92, 62]], f: '#a3adaf', m: 4 },
      { b: [[54, 74], [70, 68], [86, 74], [96, 92], [100, 118], [84, 136], [60, 128], [52, 98]], f: '#ee7a2c', m: 1.5 },
      { b: [[62, 60], [82, 52], [104, 62], [114, 84], [122, 108], [110, 104], [96, 74], [76, 64]], f: '#8f7650', m: 3 },
    ],
    pierka: MALE,
    pierkaHlavy: { ...MALEH, n: 760 },
    chvost: { a: [156, 158], u: 18, d: 48, s: 21, f: '#7d6444', lem: '#a98d63' },
    kridla: [{ a: [107, 110], b: [182, 166], h: 40, kryt: '#8f7650', letky: '#75603f', lem: '#b49a6c', hroty: '#5f4e37' }],
    zobak: { t: 'tenky', a: [58, 86], d: 15, v: 7, f: '#3a2b26' },
    oci: [{ a: [74, 80], r: 5 }],
    nohy: nohy('#9a6a50', 2.5, [114, 170], [120, 188], [110, 206], 15),
    let: { d: 106, s: 45, o: 0, telo: -32, hlava: 18 },
  },
  stehlik: {
    telo: [[86, 110, 30], [110, 130, 34], [143, 146, 25], [167, 155, 11]],
    hlava: [[79, 81, 25], [91, 101, 26]],
    os: [98, 108],
    f: '#fbf7ee',
    fh: '#faf6ee',
    polia: [
      { b: [[94, 80], [126, 96], [160, 128], [170, 146], [148, 140], [120, 120], [98, 112]], f: '#ad7b4b', m: 4 },
      { b: [[62, 108], [84, 104], [94, 124], [80, 138], [62, 126]], f: '#cf9f67', m: 6 },
      { b: [[104, 150], [130, 140], [150, 158], [124, 166]], f: '#dbb07c', m: 7 },
      { b: [[152, 140], [172, 146], [178, 158], [160, 156]], f: '#f7f3ea', m: 3 },
    ],
    poliaHlavy: [
      { b: [[72, 56], [88, 56], [102, 68], [106, 90], [98, 104], [90, 102], [95, 88], [90, 72], [80, 64]], f: '#1b191c', m: 0.8 },
      { b: [[52, 82], [60, 66], [74, 61], [80, 72], [79, 86], [70, 96], [58, 96]], f: '#d2202c', m: 1 },
      { b: [[98, 106], [110, 96], [122, 116], [106, 124]], f: '#b9865a', m: 4 },
      { b: [[70, 110], [92, 110], [98, 124], [76, 126]], f: '#e6cda6', m: 4 },
    ],
    pierka: MALE,
    pierkaHlavy: MALEH,
    chvost: { a: [161, 152], u: 24, d: 52, s: 22, f: '#1d1b1f', konce: '#f5f2ea', vidlica: 0.12 },
    kridla: [{
      a: [96, 102], b: [188, 160], h: 40, kryt: '#1f1c1f', velke: '#1f1c1f', letky: '#201d20', lem: '#201d20', hroty: '#1c1a1d', lemHrotov: '#4a464a',
      navyse: (k, d, h) => {
        for (let i = 0; i < 7; i++) {
          k.fillStyle = ton('#f9cb1c', i % 2 ? 0.1 : -0.06)
          k.beginPath()
          k.ellipse(d * (0.5 + i * 0.006), h * (0.1 + i * 0.105), d * 0.13, h * 0.06, 0.02, 0, 7)
          k.fill()
        }
        k.fillStyle = '#f7f4ec'
        for (const [x, y] of [[0.99, 0.13], [0.93, 0.24], [0.88, 0.34], [0.82, 0.46], [0.74, 0.3], [0.68, 0.16]] as const) {
          k.beginPath()
          k.ellipse(d * x, h * y, h * 0.09, h * 0.06, 0, 0, 7)
          k.fill()
        }
      },
    }],
    zobak: { t: 'kuzel', a: [57, 85], d: 20, v: 12, f: '#eddccb', hrot: '#7a6258' },
    oci: [{ a: [71, 77], r: 3.9 }],
    nohy: nohy('#c29a86', 2.8, [112, 162], [116, 183], [106, 204]),
    let: { d: 114, s: 43, o: 0.15, telo: -26, hlava: 14, letky: '#f2c420', hroty: '#1d1b1f' },
  },
  pinka: {
    telo: [[84, 111, 31], [108, 132, 36], [143, 148, 26], [168, 157, 12]],
    hlava: [[79, 81, 25], [91, 101, 27]],
    os: [98, 108],
    f: '#d99878',
    fh: '#cf8a68',
    polia: [
      { b: [[94, 82], [126, 98], [150, 122], [160, 138], [140, 134], [116, 116], [98, 110]], f: '#8c5a3b', m: 4 },
      { b: [[150, 128], [174, 144], [184, 160], [160, 152]], f: '#8ba05a', m: 4 },
      { b: [[110, 152], [146, 150], [172, 162], [150, 176], [118, 172]], f: '#f4e8df', m: 7 },
    ],
    poliaHlavy: [
      { b: [[58, 70], [72, 57], [90, 56], [106, 72], [118, 98], [110, 112], [100, 92], [88, 72], [72, 68]], f: '#7f97b1', m: 2 },
      { b: [[52, 78], [58, 69], [64, 66], [62, 74]], f: '#23242c', m: 1 },
    ],
    pierka: MALE,
    pierkaHlavy: MALEH,
    chvost: { a: [162, 153], u: 24, d: 64, s: 24, f: '#343945', kraj: '#f0f2ee', lem: '#6a7382', vidlica: 0.1 },
    kridla: [{
      a: [95, 102], b: [188, 162], h: 42, kryt: '#f7f5ee', velke: '#26262d', pas2: '#fbf7e6', letky: '#2c2c34', lem: '#c6c48c', hroty: '#26262d', lemHrotov: '#a7aa82',
      navyse: (k, d, h) => {
        k.fillStyle = '#26262d'
        k.beginPath()
        k.ellipse(d * 0.02, h * 0.28, d * 0.06, h * 0.36, 0.1, 0, 7)
        k.fill()
      },
    }],
    zobak: { t: 'kuzel', a: [56, 85], d: 16, v: 12, f: '#8296ab', hrot: '#2f333c' },
    oci: [{ a: [69, 77], r: 4 }],
    nohy: nohy('#a5806c', 2.9, [112, 164], [116, 184], [106, 204]),
    let: { d: 120, s: 45, o: 0.15, telo: -26, hlava: 14, kryt: '#f0ede2', letky: '#2c2c34' },
  },
  straka: {
    telo: [[66, 114, 25], [86, 129, 29], [114, 138, 21], [134, 141, 10]],
    hlava: [[55, 86, 19], [69, 104, 22]],
    os: [74, 110],
    f: '#fdfcf8',
    tien: 0.95,
    fh: '#1b1b23',
    polia: [
      { b: [[40, 92], [72, 84], [96, 100], [92, 118], [72, 136], [44, 128]], f: '#1b1b23', m: 2 },
      { b: [[80, 92], [112, 110], [142, 132], [150, 150], [128, 160], [118, 146], [120, 132], [96, 116]], f: '#1b1b23', m: 2 },
    ],
    poliaHlavy: [{ b: [[50, 70], [66, 72], [78, 90], [88, 108], [76, 104], [62, 84]], f: '#2b3354', m: 5 }],
    pierka: { ...MALE, d: 8 },
    pierkaHlavy: { ...MALEH, rozdiel: 0.26 },
    chvost: {
      a: [126, 138], u: 8, d: 106, s: 24, f: '#1f5a5c', vidlica: -0.42, n: 9, lem: '#2c8a86',
      navyse: (k, d, s) => {
        const g = k.createLinearGradient(0, 0, d, 0)
        g.addColorStop(0, '#15202e')
        g.addColorStop(0.35, 'rgba(24,110,104,0.5)')
        g.addColorStop(0.72, 'rgba(70,56,140,0.66)')
        g.addColorStop(1, 'rgba(22,24,44,0.9)')
        k.fillStyle = g
        k.fillRect(-9, -s, d * 1.2, s * 2)
      },
    },
    kridla: [{
      a: [74, 101], b: [150, 142], h: 36, kryt: '#fbfaf5', velke: '#1d2c58', letky: '#20397a', lem: '#4a78c8', hroty: '#1a1d2c', lemHrotov: '#3c5a98',
      navyse: (k, d, h) => {
        k.fillStyle = '#1b1b23'
        k.beginPath()
        k.ellipse(d * 0.02, h * 0.62, d * 0.14, h * 0.3, 0.3, 0, 7)
        k.fill()
      },
    }],
    zobak: { t: 'krivy', a: [39, 89], d: 20, v: 11, f: '#26262e' },
    oci: [{ a: [49, 83], r: 3.4 }],
    nohy: nohy('#2a2930', 3.3, [88, 152], [98, 176], [86, 204], 16),
    let: { d: 112, s: 48, o: 0, telo: -18, hlava: 10, kryt: '#1d2c58', letky: '#f4f4f2', hroty: '#1b1b23' },
  },
  sojka: {
    telo: [[83, 113, 34], [108, 134, 38], [144, 149, 28], [171, 156, 14]],
    hlava: [[75, 82, 27], [88, 102, 30]],
    os: [96, 110],
    f: '#c99a84',
    fh: '#cb9f88',
    polia: [
      { b: [[96, 82], [128, 98], [158, 128], [166, 142], [140, 138], [112, 118]], f: '#b08270', m: 5 },
      { b: [[150, 132], [176, 142], [190, 158], [170, 172], [150, 168]], f: '#fdfcf8', m: 2 },
    ],
    poliaHlavy: [
      { b: [[52, 92], [64, 92], [78, 104], [76, 118], [58, 112]], f: '#fbf7f0', m: 2 },
      { b: [[54, 88], [64, 90], [76, 100], [80, 110], [70, 106], [58, 96]], f: '#17161b', m: 0.8 },
      { b: [[52, 76], [62, 62], [80, 56], [94, 62], [84, 70], [64, 76]], f: '#ece0d6', m: 2 },
    ],
    pierka: { ...MALE, d: 10 },
    pierkaHlavy: MALEH,
    vzorHlavy: (l, n) => l.vnutri(() => ciarky(l.k, n, 34, (t, u) => [56 + t * 38, 69 - Math.sin(t * 2.6) * 12 + u * 8], -0.2, 4, 1.2, 'rgba(24,20,24,0.8)')),
    chvost: { a: [165, 152], u: 20, d: 62, s: 28, f: '#1d1c22', lem: '#3c3a44' },
    kridla: [{
      a: [97, 102], b: [184, 158], h: 46, kryt: '#b9897a', velke: '#2a2730', letky: '#1e1d23', lem: '#3d3b45', hroty: '#1c1b20', lemHrotov: '#b7b4b0',
      navyse: (k, d, h) => {
        k.fillStyle = '#fbfaf6'
        k.beginPath()
        k.ellipse(d * 0.56, h * 0.36, d * 0.13, h * 0.15, 0.06, 0, 7)
        k.fill()
        // Modré zrkadielko s čiernymi prúžkami: najistejší znak sojky.
        k.save()
        k.beginPath()
        k.ellipse(d * 0.27, h * 0.68, d * 0.17, h * 0.2, 0.12, 0, 7)
        k.clip()
        const g = k.createLinearGradient(0, h * 0.5, 0, h * 0.9)
        g.addColorStop(0, '#9ad4fb')
        g.addColorStop(1, '#2f7fd6')
        k.fillStyle = g
        k.fillRect(0, 0, d, h * 1.2)
        k.fillStyle = '#12151f'
        for (let i = 0; i < 9; i++) k.fillRect(d * (0.11 + i * 0.038), h * 0.4, d * 0.014, h * 0.6)
        k.restore()
      },
    }],
    zobak: { t: 'krivy', a: [51, 85], d: 22, v: 12, f: '#2b2a30' },
    oci: [{ a: [65, 78], r: 4.1, duha: '#a9c8e6' }],
    nohy: nohy('#b08d78', 3.6, [112, 168], [118, 186], [108, 206], 18),
    let: { d: 134, s: 58, o: 0, telo: -24, hlava: 12, letky: '#2a2830', kryt: '#b9897a' },
  },
  datel: {
    telo: [[94, 92, 26], [107, 122, 31], [115, 154, 25], [118, 180, 12]],
    hlava: [[82, 60, 23], [93, 82, 25]],
    os: [100, 90],
    f: '#f1e6d4',
    fh: '#fbf8f0',
    polia: [
      { b: [[104, 66], [128, 84], [142, 120], [140, 156], [126, 186], [114, 176], [118, 130], [108, 96]], f: '#1b1a20', m: 1.5 },
      { b: [[90, 162], [106, 156], [122, 172], [120, 192], [102, 190]], f: '#d9252a', m: 3 },
    ],
    poliaHlavy: [
      { b: [[60, 50], [74, 37], [94, 39], [106, 56], [118, 82], [112, 96], [104, 82], [99, 62], [86, 50], [70, 50]], f: '#1b1a20', m: 1 },
      { b: [[92, 42], [104, 48], [108, 62], [99, 62], [92, 52]], f: '#dc262b', m: 0.8 },
      { b: [[58, 68], [72, 74], [86, 82], [104, 80]], f: '#1b1a20', s: 5.5, m: 0.5 },
      { b: [[84, 82], [86, 94], [82, 106]], f: '#1b1a20', s: 7, m: 1 },
    ],
    pierka: { ...MALE, d: 8 },
    pierkaHlavy: MALEH,
    chvost: { a: [117, 172], u: 104, d: 56, s: 17, k: 12, f: '#1b1a20', lem: '#47444e', vidlica: -0.3 },
    kridla: [{
      a: [112, 82], b: [126, 190], h: 32, kryt: '#1b1a20', letky: '#1d1c22', lem: '#2c2a32', hroty: '#1b1a20', lemHrotov: '#35333b',
      navyse: (k, d, h) => {
        k.fillStyle = '#fbf9f2'
        k.beginPath()
        k.ellipse(d * 0.27, h * 0.02, d * 0.2, h * 0.2, 0.04, 0, 7)
        k.fill()
        for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) {
          k.beginPath()
          k.ellipse(d * (0.52 + i * 0.09 - j * 0.012), h * (0.08 + j * 0.15), d * 0.017, h * 0.06, 0.1, 0, 7)
          k.fill()
        }
      },
    }],
    zobak: { t: 'dlato', a: [62, 60], d: 29, v: 11, f: '#50525c' },
    oci: [{ a: [74, 56], r: 3.8, duha: '#8a3a26' }],
    nohy: [
      { t: 'splh', a: [94, 150], z: [82, 144], b: [68, 150], s: 3.4, f: '#77756f', vzadu: true },
      { t: 'splh', a: [88, 118], z: [78, 114], b: [66, 120], s: 3.4, f: '#77756f' },
    ],
    let: { d: 122, s: 54, o: 0, telo: -64, hlava: 30, letky: '#2a2930' },
  },
  brhlik: {
    telo: [[86, 120, 26], [114, 128, 32], [150, 132, 25], [174, 133, 12]],
    hlava: [[67, 108, 21], [88, 114, 25]],
    os: [94, 118],
    f: '#eeb06c',
    fh: '#fcfaf4',
    polia: [
      { b: [[66, 90], [110, 84], [154, 96], [192, 122], [188, 140], [150, 130], [112, 122], [84, 114]], f: '#6d8dae', m: 2 },
      { b: [[126, 150], [154, 138], [176, 142], [160, 162], [134, 164]], f: '#a9522a', m: 5 },
      { b: [[62, 122], [82, 124], [88, 138], [70, 138]], f: '#fbf5ea', m: 5 },
    ],
    poliaHlavy: [
      { b: [[46, 98], [60, 86], [82, 86], [104, 92], [118, 104], [100, 104], [78, 100], [60, 100]], f: '#6d8dae', m: 1 },
      { b: [[46, 108], [60, 105], [82, 106], [114, 114]], f: '#16171d', s: 6, m: 0.5 },
    ],
    pierka: MALE,
    pierkaHlavy: MALEH,
    chvost: { a: [168, 131], u: 6, d: 34, s: 24, k: 16, f: '#5f7d9c', kraj: '#23242c', lem: '#8fabc4' },
    kridla: [{ a: [94, 106], b: [190, 136], h: 31, kryt: '#6d8dae', letky: '#5c6f84', lem: '#8ea9c2', hroty: '#3f4752', lemHrotov: '#74879a' }],
    zobak: { t: 'dlato', a: [49, 109], d: 27, v: 9, f: '#59626e', hrot: '#23262c' },
    oci: [{ a: [61, 104], r: 3.7 }],
    nohy: [
      { t: 'splh', a: [134, 154], z: [136, 164], b: [144, 174], s: 3.5, f: '#a78358', vzadu: true },
      { t: 'splh', a: [106, 156], z: [104, 166], b: [98, 174], s: 3.5, f: '#a78358' },
    ],
    natoc: -62,
    let: { d: 112, s: 50, o: 0, telo: -6 },
  },
  kukucka: {
    telo: [[70, 114, 25], [96, 126, 30], [128, 135, 21], [152, 139, 10]],
    hlava: [[59, 90, 19], [73, 105, 23]],
    os: [80, 110],
    f: '#93a1b0',
    fh: '#9aa8b6',
    polia: [{ b: [[56, 124], [80, 122], [106, 138], [150, 142], [146, 162], [104, 168], [70, 152]], f: '#f6f5f0', m: 3 }],
    poliaHlavy: [],
    pierka: { ...MALE, d: 8 },
    pierkaHlavy: { ...MALEH, rozdiel: 0.1 },
    vzor: (l) => l.vnutri(() => {
      l.k.save()
      l.k.beginPath()
      l.k.moveTo(40, 130)
      l.k.quadraticCurveTo(86, 124, 104, 140)
      l.k.lineTo(160, 146)
      l.k.lineTo(160, 190)
      l.k.lineTo(40, 190)
      l.k.clip()
      priecky(l.k, [60, 134], [146, 156], 30, 12, 1.9, 'rgba(52,54,64,0.8)')
      l.k.restore()
    }),
    chvost: {
      a: [144, 137], u: 10, d: 84, s: 27, f: '#4b5260', lem: '#6d7584', vidlica: -0.28,
      navyse: (k, d, s) => {
        k.fillStyle = '#f2f2ee'
        for (let i = 0; i < 6; i++) for (const q of [-0.34, -0.12, 0.1, 0.32]) {
          k.beginPath()
          k.ellipse(d * (0.22 + i * 0.13), s * q * (0.5 + i * 0.1), 1.9, 1, 0, 0, 7)
          k.fill()
        }
        k.fillRect(d * 0.965, -s, 9, s * 2)
      },
    },
    kridla: [{ a: [82, 106], b: [176, 146], h: 29, kryt: '#8694a3', letky: '#6f7c8c', lem: '#a5b1bd', hroty: '#545e6c', lemHrotov: '#8b97a5', vycnieva: 1.5 }],
    zobak: { t: 'kukucka', a: [43, 93], d: 18, v: 8, f: '#e0b33a', hrot: '#2c2c31' },
    oci: [{ a: [53, 87], r: 3.5, duha: '#e8a32a', kruh: '#f2c53a' }],
    nohy: nohy('#e8b53a', 3, [92, 150], [96, 164], [88, 180], 14),
    let: { d: 140, s: 44, o: 0.55, telo: -14, hlava: 8 },
  },
  sova: {
    telo: [[120, 112, 42], [122, 142, 46], [124, 172, 37], [124, 194, 22]],
    hlava: [[116, 72, 41], [119, 92, 38]],
    os: [120, 104],
    f: '#e6d0aa',
    fh: '#a67c50',
    nohyVpredu: true,
    polia: [{ b: [[142, 90], [170, 120], [170, 170], [140, 206], [136, 150]], f: '#96693f', m: 8 }, { b: [[76, 110], [90, 96], [92, 150], [100, 190], [78, 160]], f: '#96693f', m: 8 }],
    poliaHlavy: [{ b: [[84, 60], [102, 38], [132, 36], [154, 58], [132, 52], [116, 64], [102, 54]], f: '#7f5836', m: 5 }],
    pierka: DRAVEC,
    pierkaHlavy: { ...DRAVEC, n: 700, d: 8, s: 2.2 },
    vzor: (l, n) => l.vnutri(() => {
      ciarky(l.k, n, 60, (t, u) => [90 + u * 62, 116 + t * 76], 1.57, 11, 1.9, 'rgba(70,42,22,0.78)')
      ciarky(l.k, n, 40, (t, u) => [92 + u * 58, 116 + t * 76], 0.1, 6, 1.2, 'rgba(70,42,22,0.5)')
    }),
    vzorHlavy: (l, n) => l.vnutri(() => ciarky(l.k, n, 60, (t, u) => [80 + t * 74, 34 + u * 24 + Math.abs(t - 0.5) * 22], 1.57, 5, 1.3, 'rgba(48,28,14,0.7)')),
    chvost: { a: [126, 184], u: 84, d: 44, s: 32, k: 24, f: '#8d6540', lem: '#c79d6b', navyse: (k, d, s) => pasy(k, d, s, 'rgba(60,38,22,0.5)', 4) },
    kridla: [
      { a: [163, 104], b: [152, 211], h: 27, kryt: '#96693f', pas1: '#e9d6b4', velke: '#8a6039', letky: '#8a6039', lem: '#cba475', hroty: '#6f4b2c', lemHrotov: '#b98e5e', navyse: (k, d, h) => pasy(k, d, h, 'rgba(54,32,18,0.42)', 7, 0.34, 0.035) },
      { a: [163, 104], b: [152, 207], h: 26, kryt: '#8d623a', velke: '#7f5734', letky: '#7f5734', lem: '#c19a6b', hroty: '#64432a', zrkadlo: 118 },
    ],
    naHlave: (k, n) => {
      zavoj(k, n, [[100, 78], [133, 78]], 20, '#d8bd94', '#a57f54', '#5b3d25')
      k.strokeStyle = '#f0e3c8'
      k.lineWidth = 3.4
      k.lineCap = 'round'
      for (const s of [-1, 1]) {
        k.beginPath()
        k.moveTo(116.5 + s * 3, 80)
        k.quadraticCurveTo(116.5 + s * 5, 62, 116.5 + s * 12, 54)
        k.stroke()
      }
    },
    zobak: { t: 'hak', a: [116.5, 82], u: -78, d: 17, v: 12, f: '#d8c27c' },
    oci: [{ a: [101, 77], r: 8.4 }, { a: [132, 77], r: 8.4 }],
    nohy: [
      { t: 'pazur', a: [110, 196], b: [112, 210], s: 4, f: '#c8ab84' },
      { t: 'pazur', a: [134, 196], b: [136, 210], s: 4, f: '#c8ab84' },
    ],
    let: { d: 170, s: 74, o: 0, telo: -80, hlava: 62 },
  },
  kacica: {
    telo: [[72, 142, 26], [104, 148, 35], [146, 146, 33], [182, 138, 17]],
    hlava: [[62, 84, 19], [68, 100, 16], [72, 118, 18], [80, 132, 22]],
    os: [80, 130],
    f: '#d3d2cc',
    fh: '#176b4c',
    polia: [
      { b: [[44, 124], [78, 112], [98, 128], [94, 158], [72, 172], [44, 156]], f: '#6f3d2c', m: 4 },
      { b: [[96, 112], [140, 108], [176, 120], [168, 134], [126, 130], [98, 130]], f: '#a39a90', m: 6 },
      { b: [[162, 120], [188, 116], [204, 134], [192, 158], [166, 166], [168, 142]], f: '#1c1c20', m: 2 },
    ],
    poliaHlavy: [
      { b: [[46, 78], [60, 66], [76, 70], [82, 84], [70, 84], [56, 82]], f: '#1f8a5e', m: 4 },
      { b: [[48, 116], [90, 111], [112, 134], [88, 160], [50, 148]], f: '#6f3d2c', m: 1.5 },
      { b: [[48, 110], [66, 113], [92, 106]], f: '#fffdf8', s: 8, m: 0.5 },
    ],
    pierka: { n: 900, d: 9, s: 2.1, rozdiel: 0.12 },
    pierkaHlavy: { ...MALEH, rozdiel: 0.22 },
    vzor: (l, n) => l.vnutri(() => ciarky(l.k, n, 150, (t, u) => [92 + t * 76, 132 + u * 44], 1.5, 3.4, 0.8, 'rgba(70,66,64,0.34)')),
    chvost: { a: [186, 134], u: -10, d: 32, s: 20, k: 16, f: '#f0eee8', lem: '#c9c5bb', vidlica: -0.2 },
    kridla: [{
      a: [94, 124], b: [196, 130], h: 31, kryt: '#9b9188', letky: '#8b8077', lem: '#b9afa4', hroty: '#6f655d', lemHrotov: '#94897f', velke: '#938981',
      navyse: (k, d, h) => {
        k.save()
        k.translate(d * 0.53, h * 0.66)
        k.rotate(0.03)
        for (const [x, y, f] of [[0.155, 0.17, '#1b1b20'], [0.14, 0.145, '#fbfaf6'], [0.115, 0.12, '#2f4fc4']] as const) {
          k.fillStyle = f
          k.beginPath()
          k.ellipse(0, 0, d * x, h * y, 0, 0, 7)
          k.fill()
        }
        k.restore()
      },
    }],
    zobak: { t: 'plochy', a: [47, 87], d: 31, v: 15, f: '#ecc53e', u: -8 },
    oci: [{ a: [57, 79], r: 3.5 }],
    nohy: [
      { t: 'plav', a: [132, 172], z: [134, 184], b: [134, 200], s: 4, f: '#f07f2c', vzadu: true },
      { t: 'plav', a: [108, 174], z: [112, 186], b: [110, 203], s: 4, f: '#f07f2c' },
    ],
    let: { d: 140, s: 50, o: 0.4, telo: 0, hlava: -46, kryt: '#9b9188', letky: '#8b8077' },
  },
  labut: {
    telo: [[82, 152, 29], [118, 158, 39], [160, 152, 36], [196, 136, 15]],
    hlava: [[61, 45, 11.5], [72, 43, 11.5], [83, 54, 9.2], [85, 74, 8.8], [77, 98, 9.8], [70, 122, 14], [84, 148, 25]],
    os: [84, 148],
    f: '#fefdfa',
    fh: '#fefdfa',
    tien: 0.85,
    polia: [{ b: [[70, 168], [120, 190], [176, 178], [150, 200], [90, 200]], f: '#c9d3e0', m: 9 }],
    poliaHlavy: [{ b: [[46, 46], [52, 40], [62, 43], [58, 48], [50, 54]], f: '#1b191c', m: 0.5 }],
    pierka: { n: 620, d: 13, s: 3, rozdiel: 0.1 },
    pierkaHlavy: { n: 700, d: 6, s: 1.6, rozdiel: 0.08 },
    chvost: { a: [190, 136], u: -18, d: 30, s: 24, k: 18, f: '#f4f3ee', lem: '#d3d6da', vidlica: -0.3 },
    kridla: [{ a: [100, 128], b: [206, 128], h: 46, kryt: '#fdfcf8', velke: '#faf9f4', letky: '#f6f5f0', lem: '#ccd3dc', hroty: '#eeeeea', lemHrotov: '#c3cbd6', hrubkaLemu: 1.2, pierka: 140 }],
    zobak: { t: 'labut', a: [53, 48], u: -24, d: 30, v: 14, f: '#f27a2a', hrot: '#3a2420' },
    naHlave: (k) => {
      k.fillStyle = '#1b191c'
      k.beginPath()
      k.ellipse(47.6, 43.6, 4.6, 3.8, -0.6, 0, 7)
      k.fill()
      k.fillStyle = 'rgba(255,255,255,0.35)'
      k.beginPath()
      k.ellipse(46.2, 42, 1.6, 0.9, -0.6, 0, 7)
      k.fill()
    },
    oci: [{ a: [61, 43.5], r: 2.6 }],
    nohy: [
      { t: 'plav', a: [134, 190], b: [132, 210], s: 4.6, f: '#3a3a40', vzadu: true },
      { t: 'plav', a: [112, 192], b: [108, 213], s: 4.6, f: '#3a3a40' },
    ],
    let: { d: 170, s: 60, o: 0.2, telo: 4, hlava: -60 },
  },
  volavka: {
    telo: [[106, 110, 17], [128, 118, 24], [158, 127, 20], [184, 136, 9]],
    hlava: [[70, 36, 9.5], [82, 38, 9], [92, 50, 6.6], [91, 68, 6.6], [84, 84, 7.6], [90, 99, 11], [106, 109, 16]],
    os: [106, 110],
    f: '#aebbc7',
    fh: '#fbfaf6',
    tien: 1,
    polia: [{ b: [[92, 118], [124, 124], [170, 140], [150, 152], [116, 146]], f: '#eceae4', m: 5 }],
    poliaHlavy: [
      { b: [[92, 92], [110, 92], [126, 108], [112, 128], [98, 116]], f: '#b9c4cd', m: 4 },
    ],
    pierka: { ...MALE, n: 620, d: 11 },
    pierkaHlavy: { n: 700, d: 6, s: 1.4, rozdiel: 0.08 },
    vzorHlavy: (l, n) => l.vnutri(() => ciarky(l.k, n, 26, (t) => [87 - Math.sin(t * 3) * 1 - t * 6 + (t > 0.6 ? (t - 0.6) * 30 : 0), 56 + t * 52], 1.6, 4, 1.7, 'rgba(28,28,36,0.85)')),
    chvost: { a: [180, 134], u: 26, d: 24, s: 18, k: 12, f: '#8e9ba8', lem: '#aeb9c3' },
    kridla: [{
      a: [110, 102], b: [204, 146], h: 30, kryt: '#9aa8b5', letky: '#8b99a7', lem: '#bac5ce', hroty: '#3d4552', lemHrotov: '#5c6674', vycnieva: 0.8,
      navyse: (k, d, h) => {
        k.fillStyle = '#23252e'
        k.beginPath()
        k.ellipse(d * 0.03, h * 0.5, d * 0.075, h * 0.3, 0.5, 0, 7)
        k.fill()
      },
    }],
    podHlavou: (k) => {
      // dve dlhé ozdobné perá v tyle
      for (const [x, y] of [[124, 52], [119, 58]] as const) {
        k.beginPath()
        k.moveTo(78, 34)
        k.quadraticCurveTo(102, 36, x, y)
        k.quadraticCurveTo(100, 42, 80, 41)
        k.fillStyle = '#1f2029'
        k.fill()
      }
    },
    naHlave: (k) => {
      k.beginPath()
      k.moveTo(64, 32.500)
      k.quadraticCurveTo(76, 25, 90, 35)
      k.quadraticCurveTo(80, 36, 70, 33.500)
      k.fillStyle = '#1f2029'
      k.fill()
    },
    zobak: { t: 'dyka', a: [63, 38], d: 42, v: 8.5, f: '#eeb23a', u: -4 },
    oci: [{ a: [69, 35.5], r: 2.5, duha: '#f2c83a' }],
    nohy: [
      { t: 'brod', a: [146, 138], z: [150, 176], b: [148, 222], s: 3, f: '#8d8256', vzadu: true },
      { t: 'brod', a: [130, 140], z: [132, 180], b: [124, 226], s: 3, f: '#9a8d5c' },
    ],
    let: { d: 190, s: 66, o: 0, telo: -18, hlava: 6, letky: '#4a5360', hroty: '#333a46', nohy: true },
  },
  rybarik: {
    telo: [[102, 124, 31], [120, 146, 33], [140, 168, 20], [150, 182, 9]],
    hlava: [[92, 94, 28], [102, 112, 29]],
    os: [108, 118],
    f: '#f07f2c',
    fh: '#1d6fa6',
    polia: [
      { b: [[112, 90], [138, 116], [158, 158], [164, 190], [150, 184], [134, 152], [118, 126]], f: '#22b4e6', m: 3 },
    ],
    poliaHlavy: [
      { b: [[62, 76], [78, 64], [100, 64], [116, 82], [124, 104], [118, 118], [106, 92], [84, 86], [66, 88]], f: '#1c74ad', m: 1.5 },
      { b: [[70, 88], [88, 88], [104, 98], [106, 108], [90, 106], [74, 100]], f: '#f0812e', m: 1.2 },
      { b: [[62, 86], [72, 86], [74, 91], [64, 93]], f: '#17242e', m: 0.5 },
      { b: [[106, 98], [118, 104], [118, 116], [108, 112]], f: '#fdfbf4', m: 1 },
      { b: [[64, 102], [80, 104], [100, 112], [96, 122], [74, 116]], f: '#fdf9ef', m: 2 },
      { b: [[66, 98], [84, 103], [108, 114]], f: '#1c74ad', s: 5, m: 0.8 },
      { b: [[84, 122], [112, 120], [124, 136], [98, 144]], f: '#f07f2c', m: 2 },
    ],
    pierka: { ...MALE, rozdiel: 0.16 },
    pierkaHlavy: MALEH,
    vzorHlavy: (l, n) => l.vnutri(() => ciarky(l.k, n, 42, (t, u) => [66 + t * 52, 70 + Math.abs(t - 0.45) * 30 - 6 + u * 14], 0.9, 3, 1.7, 'rgba(112,214,250,0.9)')),
    chvost: { a: [146, 178], u: 62, d: 24, s: 14, k: 10, f: '#1d62a8', lem: '#3f97d6' },
    kridla: [{
      a: [112, 116], b: [152, 190], h: 31, kryt: '#1b7f9e', velke: '#1a7793', letky: '#1a6f8e', lem: '#39a7c2', hroty: '#1c4f66', lemHrotov: '#3b8fa8',
      navyse: (k, d, h) => {
        k.fillStyle = '#8fe6f6'
        for (let i = 0; i < 16; i++) {
          k.beginPath()
          k.arc(d * (0.06 + (i % 4) * 0.085 + (i > 7 ? 0.04 : 0)), h * (0.14 + Math.floor(i / 4) * 0.17), 1.25, 0, 7)
          k.fill()
        }
      },
    }],
    zobak: { t: 'dyka', a: [66, 97], d: 47, v: 13, f: '#2c2b33', f2: '#3a333a', u: -3 },
    oci: [{ a: [78, 86], r: 4.3 }],
    nohy: nohy('#e5532b', 3.4, [114, 178], [114, 188], [110, 199], 14, 'mala'),
    let: { d: 104, s: 44, o: 0.15, telo: -46, hlava: 30, letky: '#1f8fb8' },
  },
  bocian: {
    telo: [[94, 104, 21], [122, 112, 29], [156, 118, 23], [182, 123, 10]],
    hlava: [[64, 47, 13], [76, 56, 12], [81, 74, 11.500], [84, 90, 15], [96, 104, 21]],
    os: [96, 104],
    f: '#fefdf9',
    fh: '#fefdf9',
    tien: 0.9,
    polia: [{ b: [[84, 122], [124, 140], [166, 134], [150, 146], [100, 142]], f: '#d3d9df', m: 7 }],
    poliaHlavy: [{ b: [[50, 48], [60, 43], [67, 46], [60, 50]], f: '#1c1a1e', m: 0.5 }],
    pierka: { n: 620, d: 12, s: 2.700, rozdiel: 0.1 },
    pierkaHlavy: { n: 700, d: 8, s: 1.7, rozdiel: 0.09 },
    chvost: { a: [176, 122], u: 16, d: 30, s: 20, k: 14, f: '#f6f5ef', lem: '#d6dadd' },
    kridla: [{ a: [98, 92], b: [214, 138], h: 37, kryt: '#fcfbf6', velke: '#23222a', letky: '#1f1e25', lem: '#4a4955', hroty: '#1c1b21', lemHrotov: '#44434e' }],
    zobak: { t: 'dyka', a: [54, 50], d: 56, v: 11.500, f: '#e4452c', u: -14 },
    oci: [{ a: [61, 45.500], r: 2.700 }],
    nohy: [
      { t: 'brod', a: [142, 136], z: [145, 176], b: [142, 222], s: 3.6, f: '#e2492f', vzadu: true },
      { t: 'brod', a: [122, 138], z: [124, 180], b: [116, 226], s: 3.6, f: '#e2492f' },
    ],
    vLete: {
      hlava: [[30, 92, 12], [48, 94, 10.5], [70, 97, 12.5], [94, 104, 21]],
      poliaHlavy: [{ b: [[18, 94], [26, 88], [34, 90], [27, 95]], f: '#1c1a1e', m: 0.5 }],
      zobak: { t: 'dyka', a: [21, 95], d: 54, v: 11, f: '#e4452c', u: -4 },
      oci: [{ a: [28, 90], r: 2.7 }],
    },
    let: { d: 226, s: 68, o: 0, telo: -8, kryt: '#fbfaf5', letky: '#1f1e25', hroty: '#1c1b21', nohy: true },
  },
  lastovicka: {
    telo: [[84, 110, 25], [108, 127, 27], [138, 142, 18], [158, 150, 8]],
    hlava: [[75, 89, 21], [88, 103, 24]],
    os: [94, 108],
    f: '#f7ead6',
    fh: '#20346e',
    polia: [
      { b: [[92, 88], [124, 106], [152, 132], [170, 152], [150, 146], [122, 126], [98, 112]], f: '#22387a', m: 3 },
      { b: [[58, 112], [78, 110], [98, 118], [84, 126], [64, 124]], f: '#22387a', m: 1.5 },
    ],
    poliaHlavy: [
      { b: [[52, 88], [56, 74], [68, 72], [64, 82]], f: '#a83426', m: 1 },
      { b: [[54, 96], [68, 96], [80, 104], [74, 114], [58, 108]], f: '#b23a28', m: 1.2 },
      { b: [[62, 114], [82, 112], [100, 120]], f: '#1d2f66', s: 6, m: 1 },
      { b: [[72, 122], [98, 126], [90, 136]], f: '#f7ead6', m: 1.5 },
    ],
    pierka: { ...MALE, rozdiel: 0.22 },
    pierkaHlavy: { ...MALEH, rozdiel: 0.26 },
    chvost: { a: [152, 148], u: 26, d: 44, s: 30, k: 9, f: '#1e2f66', lem: '#3c56a0', vidlica: 1.05, n: 8 },
    kridla: [{ a: [94, 104], b: [204, 164], h: 27, kryt: '#26408a', letky: '#22336a', lem: '#4a66b0', hroty: '#1d2850', lemHrotov: '#3a4f8c', vycnieva: 1.3 }],
    zobak: { t: 'kratky', a: [56, 92], d: 9, v: 7, f: '#24232a' },
    oci: [{ a: [67, 86], r: 3.6 }],
    nohy: nohy('#4a3b38', 2.5, [106, 150], [108, 160], [102, 170], 12, 'mala'),
    let: { d: 158, s: 38, o: 1, telo: -28, hlava: 16 },
  },
  skovranok: {
    telo: [[86, 112, 31], [112, 132, 36], [147, 146, 26], [172, 153, 12]],
    hlava: [[78, 83, 23], [91, 102, 27]],
    os: [98, 108],
    f: '#f4e8d0',
    fh: '#c19a6b',
    polia: [
      { b: [[94, 82], [128, 98], [168, 132], [188, 156], [162, 150], [128, 126], [98, 112]], f: '#a87f52', m: 4 },
      { b: [[60, 102], [84, 104], [98, 118], [84, 130], [62, 122]], f: '#dcbf92', m: 6 },
    ],
    poliaHlavy: [
      { b: [[58, 74], [72, 69], [88, 72], [102, 84]], f: '#f6ead0', s: 5, m: 1.5 },
      { b: [[56, 92], [72, 94], [84, 106], [70, 108]], f: '#f6ead0', m: 2.5 },
      { b: [[70, 84], [84, 82], [94, 92], [82, 96]], f: '#a87a4c', m: 3 },
    ],
    pierka: { ...MALE, rozdiel: 0.22 },
    pierkaHlavy: MALEH,
    vzor: (l, n) => l.vnutri(() => {
      ciarky(l.k, n, 46, (t, u) => [98 + t * 76, 84 + t * 48 + u * 18], 0.7, 9, 2.2, 'rgba(62,40,22,0.66)')
      ciarky(l.k, n, 40, (t, u) => [58 + t * 42, 100 + u * 24 + t * 8], 1.2, 5, 1.4, 'rgba(66,44,26,0.7)')
    }),
    vzorHlavy: (l, n) => l.vnutri(() => ciarky(l.k, n, 24, (t, u) => [62 + t * 36, 62 + t * 6 + u * 9], 0.3, 6, 1.6, 'rgba(62,40,22,0.8)')),
    naHlave: (k, n) => {
      // krátky chochol, ktorý vie zdvihnúť
      for (let i = 0; i < 9; i++) {
        k.beginPath()
        k.moveTo(74 + i * 2.2, 63 + i * 0.8)
        k.quadraticCurveTo(82 + i * 2.2, 56 + i * 1.2, 89 + i * 2 + n() * 3, 55 + i * 2 + n() * 2)
        k.strokeStyle = i % 2 ? '#7d5832' : '#c69f6e'
        k.lineWidth = 2.1 - i * 0.1
        k.lineCap = 'round'
        k.stroke()
      }
    },
    chvost: { a: [165, 150], u: 20, d: 50, s: 23, f: '#4b392a', kraj: '#f6f1e4', lem: '#a5835a' },
    kridla: [{ a: [97, 106], b: [188, 162], h: 36, kryt: '#a67d51', velke: '#6e5136', letky: '#63492f', lem: '#d9b583', hroty: '#4f3b29', lemHrotov: '#b99468', hrubkaLemu: 1.3 }],
    zobak: { t: 'tenky', a: [57, 86], d: 17, v: 8, f: '#a58f70', hrot: '#4b3d30' },
    oci: [{ a: [69, 80], r: 3.9 }],
    nohy: nohy('#c39679', 3, [112, 164], [120, 184], [108, 206], 18),
    let: { d: 122, s: 50, o: 0, telo: -24, hlava: 12 },
  },
  mysiak: {
    telo: [[102, 98, 33], [116, 130, 42], [136, 166, 31], [150, 192, 15]],
    hlava: [[88, 64, 22], [98, 72, 24], [104, 90, 32]],
    os: [106, 92],
    f: '#e9dcc0',
    fh: '#7d5737',
    polia: [
      { b: [[70, 92], [104, 84], [140, 110], [132, 132], [96, 130], [72, 118]], f: '#86603d', m: 8 },
      { b: [[116, 70], [148, 104], [170, 160], [160, 196], [140, 190], [140, 140]], f: '#6f4b2f', m: 5 },
    ],
    poliaHlavy: [{ b: [[70, 78], [84, 80], [92, 92], [80, 98]], f: '#cdb38c', m: 5 }],
    pierka: DRAVEC,
    pierkaHlavy: { ...DRAVEC, n: 620, d: 8, s: 2.3 },
    vzor: (l, n) => l.vnutri(() => {
      priecky(l.k, [90, 134], [126, 188], 38, 8, 3.4, 'rgba(112,74,44,0.8)', 0.24)
      ciarky(l.k, n, 24, (t, u) => [72 + t * 50, 96 + u * 30], 1.3, 11, 3, 'rgba(66,42,26,0.6)')
    }),
    chvost: { a: [146, 184], u: 66, d: 46, s: 31, k: 20, f: '#9d7c58', lem: '#c5a67e', navyse: (k, d, s) => pasy(k, d, s, 'rgba(66,44,28,0.62)', 7, 0.1, 0.055) },
    kridla: [{ a: [137, 82], b: [173, 211], h: 60, kryt: '#77522f', velke: '#694729', letky: '#634326', lem: '#a98055', hroty: '#41301f', lemHrotov: '#6f5437' }],
    zobak: { t: 'hak', a: [71, 68], d: 22, v: 17, f: '#3b3b43', koza: '#f0c334' },
    oci: [{ a: [82, 59], r: 4.700, duha: '#8a5426', obocie: '#4e3521' }],
    nohy: [
      { t: 'pazur', a: [134, 190], b: [130, 210], s: 5, f: '#efbf36', vzadu: true },
      { t: 'pazur', a: [114, 190], b: [108, 212], s: 5, f: '#efbf36' },
    ],
    let: { d: 214, s: 84, o: 0, telo: -58, hlava: 40, kryt: '#8a6340', letky: '#cdb592', hroty: '#3d2d1f' },
  },
  orol: {
    telo: [[106, 96, 38], [122, 132, 48], [144, 170, 36], [160, 198, 17]],
    hlava: [[88, 54, 21], [99, 62, 24], [107, 82, 33]],
    os: [108, 86],
    f: '#5b3d25',
    fh: '#a8742f',
    polia: [
      { b: [[120, 70], [158, 106], [182, 166], [174, 200], [152, 190], [144, 140]], f: '#4a311d', m: 6 },
      { b: [[70, 110], [96, 120], [110, 160], [90, 160], [74, 136]], f: '#6c4a2c', m: 8 },
    ],
    poliaHlavy: [
      { b: [[64, 52], [80, 50], [88, 70], [84, 100], [72, 86]], f: '#6b451f', m: 6 },
      { b: [[92, 32], [112, 46], [128, 78], [116, 92], [106, 66], [96, 46]], f: '#d79c45', m: 5 },
    ],
    pierka: { ...DRAVEC, d: 14, s: 3.8 },
    pierkaHlavy: { n: 560, d: 15, s: 3, rozdiel: 0.34, von: 0.3 },
    chvost: { a: [154, 190], u: 64, d: 44, s: 36, k: 24, f: '#5c432c', lem: '#7d6041', navyse: (k, d, s) => pasy(k, d, s, 'rgba(40,26,16,0.5)', 4, 0.5, 0.12) },
    kridla: [{ a: [144, 80], b: [186, 216], h: 68, kryt: '#60412a', pas1: '#9a7146', velke: '#523722', letky: '#472f1d', lem: '#7f5b38', hroty: '#33221a', lemHrotov: '#5a4230' }],
    zobak: { t: 'hak', a: [71, 58], d: 30, v: 22, f: '#4a4a52', hrot: '#1f1f25', koza: '#f2c02f' },
    oci: [{ a: [82, 50], r: 5, duha: '#d99a2c', obocie: '#4a301a' }],
    nohy: [
      { t: 'pazur', a: [144, 196], b: [140, 212], s: 6.4, f: '#f2bd2f', stehno: ['#6b4a2c', 15], vzadu: true },
      { t: 'pazur', a: [122, 186], b: [114, 214], s: 6.4, f: '#f2bd2f', stehno: ['#6b4a2c', 17] },
    ],
    let: { d: 252, s: 92, o: 0, telo: -58, hlava: 40, letky: '#4a3320', hroty: '#33241a' },
  },
  sokol: {
    telo: [[100, 97, 32], [114, 128, 38], [132, 162, 27], [144, 186, 12]],
    hlava: [[90, 65, 23], [99, 84, 29]],
    os: [104, 90],
    f: '#f8f2e6',
    fh: '#353e4c',
    polia: [{ b: [[112, 70], [142, 102], [160, 156], [154, 192], [138, 180], [134, 134]], f: '#566476', m: 4 }],
    poliaHlavy: [
      { b: [[80, 78], [94, 74], [106, 84], [110, 100], [92, 104], [84, 94]], f: '#fbf6ea', m: 1.5 },
      { b: [[62, 76], [74, 78], [76, 94], [90, 110], [70, 108]], f: '#fbf6ea', m: 1.5 },
      { b: [[78, 72], [83, 84], [81, 97], [75, 86], [72, 74]], f: '#2b333f', m: 1 },
      { b: [[106, 96], [124, 94], [130, 112], [112, 112]], f: '#566476', m: 3 },
      { b: [[74, 104], [104, 104], [112, 120], [84, 122]], f: '#f9f3e7', m: 3 },
    ],
    pierka: { ...DRAVEC, n: 820, d: 10, s: 2.600, rozdiel: 0.12 },
    pierkaHlavy: { ...MALEH, rozdiel: 0.18 },
    vzor: (l) => l.vnutri(() => priecky(l.k, [88, 116], [126, 186], 38, 13, 2.300, 'rgba(50,54,66,0.86)', 0.2)),
    chvost: { a: [140, 178], u: 70, d: 42, s: 24, k: 16, f: '#66758a', lem: '#8b99ab', konce: '#eceae2', navyse: (k, d, s) => pasy(k, d, s, 'rgba(38,44,56,0.6)', 5, 0.1, 0.07) },
    kridla: [{ a: [130, 80], b: [160, 218], h: 48, kryt: '#5f6e82', velke: '#56657a', letky: '#4c5a6e', lem: '#8d9bb0', hroty: '#2f3744', lemHrotov: '#566276', vycnieva: 1.500 }],
    zobak: { t: 'hak', a: [72, 69], d: 19, v: 16, f: '#5b6573', hrot: '#20242c', koza: '#f2c531' },
    oci: [{ a: [82, 61], r: 5, kruh: '#f2c531', obocie: '#262d38' }],
    nohy: [
      { t: 'pazur', a: [130, 188], b: [128, 210], s: 4.600, f: '#f2c12f', vzadu: true },
      { t: 'pazur', a: [112, 186], b: [106, 212], s: 4.600, f: '#f2c12f' },
    ],
    let: { d: 190, s: 60, o: 0.85, telo: -60, hlava: 40 },
  },
  vyr: {
    telo: [[120, 114, 47], [122, 146, 52], [124, 178, 41], [124, 200, 23]],
    hlava: [[117, 74, 42], [119, 96, 40]],
    os: [120, 108],
    f: '#e0b472',
    fh: '#b07c40',
    nohyVpredu: true,
    polia: [{ b: [[146, 92], [178, 124], [178, 176], [146, 212], [142, 150]], f: '#85592e', m: 8 }, { b: [[72, 112], [88, 98], [92, 150], [100, 194], [74, 164]], f: '#85592e', m: 8 }, { b: [[100, 112], [136, 112], [128, 124], [108, 124]], f: '#f7efdc', m: 3 }],
    poliaHlavy: [{ b: [[80, 64], [100, 38], [134, 36], [156, 62], [134, 56], [117, 70], [100, 58]], f: '#73491f', m: 5 }],
    pierka: { ...DRAVEC, n: 1000 },
    pierkaHlavy: { ...DRAVEC, n: 700, d: 9, s: 2.400 },
    vzor: (l, n) => l.vnutri(() => {
      ciarky(l.k, n, 40, (t, u) => [86 + u * 70, 118 + t * 34], 1.57, 13, 3.4, 'rgba(46,28,14,0.84)')
      ciarky(l.k, n, 46, (t, u) => [90 + u * 62, 146 + t * 50], 1.57, 11, 1.7, 'rgba(56,34,16,0.8)')
    }),
    vzorHlavy: (l, n) => l.vnutri(() => ciarky(l.k, n, 64, (t, u) => [80 + t * 76, 34 + u * 24 + Math.abs(t - 0.5) * 20], 1.57, 6, 1.5, 'rgba(44,26,12,0.76)')),
    chvost: { a: [126, 192], u: 84, d: 38, s: 36, k: 28, f: '#94683a', lem: '#c99a5e', navyse: (k, d, s) => pasy(k, d, s, 'rgba(50,30,16,0.55)', 4) },
    kridla: [
      { a: [170, 106], b: [156, 218], h: 31, kryt: '#85592e', pas1: '#dcb87e', velke: '#79502a', letky: '#79502a', lem: '#c8985a', hroty: '#563819', lemHrotov: '#a87a44', navyse: (k, d, h) => pasy(k, d, h, 'rgba(40,24,12,0.5)', 7, 0.34, 0.045) },
      { a: [170, 106], b: [156, 214], h: 29, kryt: '#7c522a', velke: '#704924', letky: '#704924', lem: '#bd8f54', hroty: '#4f3318', zrkadlo: 119 },
    ],
    podHlavou: () => {},
    naHlave: (k, n) => {
      // ušká z pierok
      for (const s of [-1, 1]) for (let i = 0; i < 8; i++) {
        k.beginPath()
        k.moveTo(117 + s * (14 + i * 2.300), 46 + i * 1.3)
        k.quadraticCurveTo(117 + s * (25 + i * 1.6), 36 + i, 117 + s * (35 + i * 1.3), 20 + i * 3 + n() * 2)
        k.strokeStyle = ['#2e1c0e', '#4a2e16', '#a4713a'][i % 3]!
        k.lineWidth = 3.1 - i * 0.14
        k.lineCap = 'round'
        k.stroke()
      }
      zavoj(k, n, [[99, 80], [135, 80]], 20, '#cfa468', '#96693a', '#3a2412')
      k.strokeStyle = '#f2e4c6'
      k.lineWidth = 3.400
      for (const s of [-1, 1]) {
        k.beginPath()
        k.moveTo(117 + s * 3, 84)
        k.quadraticCurveTo(117 + s * 4, 66, 117 + s * 15, 56)
        k.stroke()
      }
    },
    zobak: { t: 'hak', a: [117, 86], u: -78, d: 19, v: 14, f: '#3b3a40' },
    oci: [{ a: [100, 79], r: 9.400, duha: '#f28a1e' }, { a: [134, 79], r: 9.400, duha: '#f28a1e' }],
    nohy: [
      { t: 'pazur', a: [108, 200], b: [110, 214], s: 5, f: '#c9a064' },
      { t: 'pazur', a: [136, 200], b: [138, 214], s: 5, f: '#c9a064' },
    ],
    let: { d: 200, s: 84, o: 0, telo: -80, hlava: 62 },
  },
}
