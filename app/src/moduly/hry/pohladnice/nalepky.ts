// SPDX-License-Identifier: MPL-2.0
// Nálepky nakreslené v kóde, po skupinách. Každá je v štvorci −50 až 50, biely okraj a tieň im pridá `odtlac`.
// Id sú uložené v pohľadniciach, po vydaní sa nemenia.

import { nahodaZo } from '../nahoda'
import { KVETY, VETVICKY } from './kvety'
import { ci, el, h, hv, lu, m, ob, type Pero, SRDCE, ton } from './stetec'

export const SKUPINY = ['kvety', 'zvieratka', 'oslava', 'zima', 'jar', 'srdcia', 'jedlo', 'pocasie', 'pasky', 'peciatky'] as const
export type Skupina = (typeof SKUPINY)[number]
export interface Druh {
  readonly sk: Skupina
  readonly kresli: (s: Pero, f: string) => void
  /** Predvolená farba; kto ju má, dá sa prefarbiť. */
  readonly farba?: string
  /** Páska a odtlačok pečiatky nemajú biely okraj; odtlačok je priamo na papieri, preto ani tieň. */
  readonly bezOkraja?: 'paska' | 'farba'
  /** Polovica výšky, ak nie je štvorcová (páska). */
  readonly vyska?: number
  /** Bežná veľkosť na pohľadnici; 1 = 230 jednotiek. */
  readonly v?: number
}

const ZLATA = '#f2b63c'
const LIST = '#6fa45c'
const kolo = (n: number, co: (uhol: number, i: number) => void, posun = 0) => {
  for (let i = 0; i < n; i++) co(((i + posun) * 360) / n, i)
}
const os = (u: number, d: number): readonly [number, number] => [Math.sin((u * Math.PI) / 180) * d, -Math.cos((u * Math.PI) / 180) * d]
const list = (s: Pero, x: number, y: number, u: number, d: number, w: number, f = LIST, spic = 0.65) => {
  s.t(lu(u, 0, d, w, spic, w * 0.25, x, y), [ton(f, 0.08), f, ton(f, -0.08)], 0.95)
  const [a, b] = os(u, d * 0.84)
  s.s(ci(x, y, x + a, y + b), ton(f, 0.15), 0.9, 0.7)
}
const srdce = (s: Pero, x: number, y: number, v: number, f: string, u = 0, lesk = true) =>
  s.u(x, y, u, v / 50, () => {
    s.t(SRDCE, [ton(f, 0.07), f, ton(f, -0.09)], 1)
    if (lesk) s.l(-24, -25, 11, 5.5, -38, 0.62).l(-34, -12, 2.6, 2.6, 0, 0.5)
  })
/** Usmiate ústa pod nosom. */
const usta = (s: Pero, x: number, y: number, w = 3.4, f = '#4b3148') => s.s(ci(x - w, y, x - w * 0.5, y + w * 0.62, x, y + 0.2, x + w * 0.5, y + w * 0.62, x + w, y), f, 1.1)
const lica = (s: Pero, x: number, y: number, r = 6, f = '#ff7d8c') => s.z(() => void s.ma(x, y, r, f, 0.5))
const masla = (s: Pero, x: number, y: number, v: number, f: string) =>
  s.u(x, y, 0, v, () => {
    s.z(() => void s.t('M0 3C6 12 8 22 15 30L19 23L26 25C20 16 12 8 4 0Z', [ton(f, 0.02), ton(f, -0.06), ton(f, -0.12)], 1))
    s.z(() => {
      s.t('M0 0C6 -14 20 -22 28 -15C34 -8 32 8 24 12C16 14 6 8 0 0Z', [ton(f, 0.08), f, ton(f, -0.1)], 1)
      s.f('M4 0C10 -7 18 -10 23 -6C25 0 22 5 18 6C12 6 8 3 4 0Z', ton(f, -0.16), 0.75)
      s.s(ci(3, -1, 9, -6, 15, -8), ton(f, 0.18), 1, 0.6)
    })
    s.t(ob(-5.5, -6.5, 11, 13, 4.5), [ton(f, 0.08), f, ton(f, -0.08)], 1, 1.2)
  })

// ── Kvety a listy (ostatné sú priamo z kytíc) ──
function kvetNaStonke(s: Pero, kresli: () => void): void {
  s.st(ci(0, 50, 2, 24, 0, 0), '#74a25c', 3.2)
  list(s, 1, 40, -42, 30, 7.5)
  list(s, 1, 32, 44, 30, 7.5, ton(LIST, 0.03))
  kresli()
}
function konvalinka(s: Pero): void {
  s.t(h(-6, 50, -30, 18, -33, -14, -19, -42, -8, -12, 0, 26), ['#8fc06e', '#5f9a4f', '#437a41'], 1)
  for (const k of [-22, -16, -10]) s.s(ci(-5, 46, k - 4, 16, k - 2, -18, -19, -36), '#a9d28a', 0.8, 0.5)
  s.t(h(-2, 50, 8, 22, 30, 2, 40, -12, 36, 12, 18, 38), ['#9ccb78', '#6aa555', '#4a8244'], 1)
  s.s(ci(0, 48, 14, 24, 35, -4), '#bfe09d', 0.8, 0.6)
  s.st(ci(-3, 50, -5, 10, 2, -22, 18, -40, 32, -38), '#7bb061', 1.9)
  for (const [x, y, v] of [[-2, 2, 1.1], [6, -14, 1.05], [13, -25, 1], [22, -32, 0.9], [31, -31, 0.75], [-11, -14, 0.95], [-4, -29, 0.85]] as const)
    s.u(x, y + 5, 0, v, () => {
      s.s(ci(0, -6, 0, 0), '#7bb061', 1)
      s.t('M0 -1C-6 -1 -7.500 5 -7 9C-8 11 -9 12 -8 13C-6 13 -5 11.500 -4 11.500C-2.500 12 -2 14 0 14C2 14 2.500 12 4 11.500C5 11.500 6 13 8 13C9 12 8 11 7 9C7.500 5 6 -1 0 -1Z', ['#ffffff', '#fbfaf5', '#dfe3d8'], 1)
    })
}
function stvorlistok(s: Pero, f: string): void {
  s.st(ci(0, 4, 4, 24, 16, 46), ton(f, -0.06), 3.4)
  kolo(4, (u) => s.u(0, 0, u, 0.5, () => {
    s.u(0, -46, 0, 1, () => void s.t(SRDCE, [ton(f, 0.1), f, ton(f, -0.09)], 1))
    s.s(ci(0, -6, 0, -62), ton(f, 0.17), 2.2, 0.8)
    for (const q of [-1, 1]) for (const k of [22, 36, 50]) s.s(ci(0, -k, q * 15, -k - 13), ton(f, 0.16), 1.3, 0.55)
  }), 0.5)
  s.f(el(0, 0, 2.4), ton(f, 0.12))
}
function javor(s: Pero, f: string): void {
  s.st(ci(0, 22, 2, 36, 6, 50), ton(f, -0.12), 2.6)
  const P = [0, -50, 6, -36, 15, -40, 13, -18, 27, -32, 30, -24, 44, -26, 39, -12, 47, -4, 27, 8, 31, 17, 10, 17, 2, 25]
  const d = m(...P, -2, 25, -10, 17, -31, 17, -27, 8, -47, -4, -39, -12, -44, -26, -30, -24, -27, -32, -13, -18, -15, -40, -6, -36)
  s.t(d, [ton(f, 0.11), f, ton(f, -0.1)], 1)
  s.ma(-14, 4, 26, '#ffd35c', 0.5).ma(22, -14, 18, '#a8282f', 0.3)
  for (const [x, y] of [[0, -43], [36, -20], [-36, -20], [24, 14], [-24, 14]] as const) s.s(ci(0, 22, x * 0.45, y * 0.4 + 10, x, y), ton(f, 0.2), 1.2, 0.75)
  for (const q of [-1, 1]) s.s(ci(0, -8, q * 9, -26), ton(f, 0.18), 0.8, 0.6).s(ci(q * 16, 1, q * 24, -20), ton(f, 0.18), 0.8, 0.6).s(ci(q * 16, 1, q * 34, -4), ton(f, 0.18), 0.8, 0.6)
}

// ── Zvieratká ──
function macka(s: Pero, f: string): void {
  s.z(() => {
    s.t('M8 -20C16 -34 24 -44 31 -48C37 -38 40 -22 39 -6Z', [ton(f, 0.05), f, ton(f, -0.08)], 1)
    s.f('M19 -24C24 -32 28 -37 30 -38C33 -31 34 -22 33 -13Z', ['#ffc2c4', '#f59aa4'])
  })
  const hlava = h(0, -30, 24, -25, 41, -6, 40, 18, 24, 35, 0, 40, -24, 35, -40, 18, -41, -6, -24, -25)
  s.t(hlava, [ton(f, 0.08), f, ton(f, -0.07)], 1)
  s.v(hlava, () => {
    for (const [x, l] of [[0, 17], [-8.5, 13], [8.5, 13]] as const) s.f(lu(180, 24, 27 + l, 2.9, 0.7, 2.6, x, -58), ton(f, -0.14))
    for (const q of [-1, 1]) s.s(ci(q * 44, 6, q * 31, 7), ton(f, -0.14), 3, 0.9).s(ci(q * 44, 16.5, q * 31, 15), ton(f, -0.14), 3, 0.9)
  })
  s.t(h(0, 11, 10, 9, 17, 17, 14, 28, 0, 33, -14, 28, -17, 17, -10, 9), ['#fffaf2', '#fdf0e0', '#eed9c4'], 0.8, 0.3)
  s.z(() => void s.o(18, 4, 5))
  lica(s, 27, 17, 8)
  s.t('M0 20C-3 18 -5 15.500 -4 14C-2 13 2 13 4 14C5 15.500 3 18 0 20Z', '#ef7f8d', 1, 0.5)
  usta(s, 0, 21.5, 5)
  for (const q of [-1, 1]) for (const k of [-1, 1]) s.s(ci(q * 22, 20 + k * 2.4, q * 34, 19 + k * 4.5), '#ffffff', 0.9, 0.85)
}
function pes(s: Pero, f: string): void {
  s.t(h(0, -38, 22, -33, 35, -14, 36, 10, 24, 30, 0, 38, -24, 30, -36, 10, -35, -14, -22, -33), ['#fffaf1', '#fbeeda', '#e9d2b4'], 1)
  s.v(h(0, -38, 22, -33, 35, -14, 36, 10, 24, 30, 0, 38, -24, 30, -36, 10, -35, -14, -22, -33), () => void s.t(h(8, -44, 42, -40, 44, 0, 30, 14, 12, 12, 7, -8), [ton(f, 0.05), f, ton(f, -0.06)], 0.5, 0))
  s.z(() => void s.t(h(22, -32, 36, -30, 46, -14, 48, 8, 42, 22, 34, 18, 31, 2, 26, -14), [ton(f, 0.02), ton(f, -0.06), ton(f, -0.14)], 1))
  s.t(h(0, 6, 13, 8, 19, 18, 13, 30, 0, 34, -13, 30, -19, 18, -13, 8), ['#ffffff', '#fff6ea', '#eedcc6'], 0.9, 0.5)
  s.t(h(-5, 26, 5, 26, 6, 35, 0, 41, -6, 35), ['#ff9aa2', '#f0717f', '#d4566a'], 0.9, 0.4).s(ci(0, 28, 0, 35), '#c84c62', 0.9, 0.7)
  s.s(ci(-10, 24, -5, 27.5, 0, 24, 5, 27.5, 10, 24), '#4b3148', 1.3).s(ci(0, 16, 0, 24), '#4b3148', 1.2)
  s.t(h(0, 8.5, 7, 10, 7.5, 14, 0, 18.5, -7.5, 14, -7, 10), ['#5a4658', '#33243a', '#1c1224'], 1, 0.6).l(-2.5, 11, 2.3, 1.2, -12, 0.7)
  s.z(() => void s.o(16, -3, 4.8))
  lica(s, 26, 11, 7)
}
function zajac(s: Pero, f: string): void {
  s.z((q) => s.u(13, -18, q > 0 ? 12 : 9, 1, () => {
    s.t(h(0, 8, -8, -6, -8, -22, 0, -32, 8, -22, 8, -6), [ton(f, 0.05), f, ton(f, -0.08)], 1)
    s.f(h(0, 2, -4, -7, -4, -19, 0, -26, 4, -19, 4, -7), ['#ffc9cf', '#f7a3b0'])
  }))
  s.t(h(0, -20, 20, -16, 33, 2, 31, 24, 16, 38, 0, 41, -16, 38, -31, 24, -33, 2, -20, -16), [ton(f, 0.05), f, ton(f, -0.08)], 1)
  s.z(() => void s.t(el(8, 22, 10, 8.5), ['#ffffff', '#fffaf4', '#ece0dc'], 0.7, 0.4))
  s.t(ob(-4.6, 26, 9.2, 8, 2), ['#ffffff', '#f4eee8'], 0.5, 0.6).s(ci(0, 27, 0, 33.5), '#c9bbb6', 0.8)
  s.t('M0 18.500C-4 15.500 -6 13 -4.500 11C-2 9.800 2 9.800 4.500 11C6 13 4 15.500 0 18.500Z', '#f08093', 1, 0.6)
  s.z(() => void s.o(14.5, 6, 4.6))
  lica(s, 23, 18, 7.5)
  for (const q of [-1, 1]) for (const k of [0, 1]) s.s(ci(q * 17, 20 + k * 4, q * 29, 18 + k * 6), ton(f, -0.2), 0.7, 0.6)
}
function medved(s: Pero, f: string): void {
  s.z(() => void s.t(el(29, -25, 13.5), [ton(f, 0.05), f, ton(f, -0.09)], 1).f(el(29, -24, 7.5), [ton(f, 0.15), ton(f, 0.08)]))
  s.t(h(0, -38, 24, -33, 41, -10, 40, 14, 25, 33, 0, 39, -25, 33, -40, 14, -41, -10, -24, -33), [ton(f, 0.07), f, ton(f, -0.08)], 1)
  s.t(el(0, 17, 18.5, 14.5), [ton(f, 0.26), ton(f, 0.2), ton(f, 0.11)], 0.8, 0.4)
  s.t(h(0, 6.5, 7, 8, 7.5, 12, 0, 17, -7.5, 12, -7, 8), ['#6a4f5c', '#3d2a38', '#241625'], 1, 0.6).l(-2.5, 9, 2.4, 1.2, -12, 0.7)
  s.s(ci(0, 16, 0, 20), '#3d2a38', 1.2)
  usta(s, 0, 20, 5.5, '#3d2a38')
  s.z(() => void s.o(16, -3, 4.2))
  lica(s, 27, 11, 8)
}
function liska(s: Pero, f: string): void {
  s.z(() => {
    s.t('M6 -22C16 -36 30 -46 40 -48C44 -34 42 -18 37 -4Z', [ton(f, 0.04), f, ton(f, -0.1)], 1)
    s.f('M19 -25C26 -33 33 -38 37 -39C39 -30 37 -20 34 -12Z', ['#5d4250', '#3c2836'])
  })
  s.t('M0 44C-10 38 -40 22 -46 0C-46 -18 -24 -30 0 -30C24 -30 46 -18 46 0C40 22 10 38 0 44Z', [ton(f, 0.08), f, ton(f, -0.07)], 1)
  s.z(() => void s.t('M0 44C10 38 39 22 45 2C34 4 24 0 15 8C8 16 2 22 0 24Z', ['#ffffff', '#fff6ec', '#ecdccb'], 0.8, 0.3))
  s.z(() => void s.o(18, 2, 4.4))
  lica(s, 28, 14, 7)
  s.t(h(0, 34, 6, 36, 5, 41, 0, 45, -5, 41, -6, 36), ['#5a4658', '#33243a', '#1c1224'], 1, 0.6).l(-2, 37, 2, 1, -10, 0.7)
}
function vtacik(s: Pero, f: string): void {
  s.t(h(-30, 12, -50, 20, -46, 28, -30, 27, -14, 24), [ton(f, 0), ton(f, -0.08), ton(f, -0.16)], 1)
  for (const [u, d] of [[-34, 17], [-12, 19], [12, 16]] as const) s.t(lu(u, 0, d, 2.9, 0.5, 2, 8, -30), [ton(f, 0.06), ton(f, -0.03), ton(f, -0.1)], 1)
  s.t(h(8, -36, 26, -30, 34, -14, 30, 10, 14, 29, -10, 31, -30, 18, -30, 4, -16, -8, -10, -26), [ton(f, 0.1), f, ton(f, -0.07)], 1)
  s.v(h(8, -36, 26, -30, 34, -14, 30, 10, 14, 29, -10, 31, -30, 18, -30, 4, -16, -8, -10, -26), () => void s.f(h(40, -12, 44, 14, 14, 40, -12, 36, 4, 20, 16, 2), ['#fff2dc', '#ffd9b0'], 0.95))
  s.t('M33 -20C41 -18 46 -15 48 -12C43 -9 37 -8 32 -10Z', ['#ffc65a', '#f2992c', '#d37a1a'], 1)
  s.t(h(-20, 0, 2, -6, 12, 4, 4, 18, -18, 22, -36, 16), [ton(f, 0.02), ton(f, -0.09), ton(f, -0.18)], 1)
  for (const k of [0, 1, 2]) s.s(ci(-26 + k * 3, 17 - k * 5, -10 + k * 4, 14 - k * 5, 3 + k * 2, 5 - k * 2), ton(f, 0.06), 1, 0.6)
  s.o(17, -18, 3.9)
  s.ma(25, -7, 6, '#ff7d8c', 0.5)
  s.st(ci(-2, 30, -3, 42, 5, 43), '#c9792f', 2).st(ci(9, 29, 10, 41, 18, 41), '#c9792f', 2)
}
function motyl(s: Pero, f: string): void {
  const d = ton(f, -0.26)
  s.z(() => {
    s.t(h(2, 4, 14, 2, 32, 8, 34, 24, 24, 40, 12, 34, 4, 20), [ton(f, 0.02), ton(f, -0.05), d], 1)
    s.t(h(2, -2, 10, -24, 28, -42, 46, -40, 47, -20, 38, 0, 18, 6), [ton(f, 0.12), f, ton(f, -0.12)], 1)
    s.v(h(2, -2, 10, -24, 28, -42, 46, -40, 47, -20, 38, 0, 18, 6), () => void s.s(h(1, 0, 10, -24, 28, -42, 46, -40, 47, -20, 38, 0, 18, 7), d, 6, 0.85))
    s.f(h(8, -4, 15, -20, 28, -31, 33, -24, 26, -10), ton(f, 0.17), 0.8).f(h(8, 9, 20, 11, 25, 20, 20, 30, 12, 24), ton(f, 0.16), 0.75)
    for (const [x, y, r] of [[40, -36, 1.9], [43, -28, 1.7], [42, -19, 1.5], [36, -40, 1.6], [28, 29, 1.6], [30, 21, 1.4], [23, 35, 1.3]] as const) s.f(el(x, y, r), '#ffffff', 0.92)
  })
  s.z(() => void s.st(ci(1, -16, 6, -30, 12, -36), '#4a3350', 1.4).f(el(12.5, -36.5, 2), '#4a3350'))
  s.t(h(0, -20, 4, -12, 3.6, 8, 0, 28, -3.6, 8, -4, -12), ['#7b5a80', '#4a3350', '#2d1c36'], 1)
  for (const y of [-2, 5, 12]) s.s(ci(-2.6, y, 0, y + 1, 2.6, y), '#a88bb0', 0.8, 0.6)
}
function lienka(s: Pero, f: string): void {
  for (const q of [-1, 1]) for (const y of [-6, 8, 22]) s.st(ci(q * 26, y, q * 38, y - 3, q * 43, y + 5), '#3a2a3c', 2.6)
  s.z(() => void s.st(ci(6, -34, 12, -44, 20, -46), '#3a2a3c', 1.9).f(el(20.5, -46, 2.6), '#3a2a3c'))
  s.t(el(0, -25, 20, 15), ['#6b5570', '#3a2a3c', '#1f1424'], 1)
  s.t(h(0, -24, 24, -17, 36, 6, 29, 30, 0, 42, -29, 30, -36, 6, -24, -17), [ton(f, 0.08), f, ton(f, -0.1)], 1)
  s.s(ci(0, -23, 0, 41), '#3a2a3c', 2)
  s.z(() => void (s.f(el(15, -5, 6, 6.6, 20), '#3a2a3c'), s.f(el(24, 12, 5.6, 6.6, 10), '#3a2a3c'), s.f(el(12, 20, 5.6), '#3a2a3c'), s.f(el(17, 33, 3.6, 3, -30), '#3a2a3c')))
  s.l(-17, -12, 8, 4, -34, 0.5)
  s.z(() => void s.f(el(10, -27, 5.4, 6), '#ffffff').o(9.5, -26.4, 3.3))
  s.s(ci(-4, -18.5, 0, -16.5, 4, -18.5), '#ffd9df', 1.2)
}
function vcielka(s: Pero): void {
  s.u(-6, -18, -24, 1, () => void s.t(el(0, -10, 12, 20), ['#ffffffee', '#dcefffdd', '#b9d6f0cc'], 0.8, 0.4).s(ci(0, 8, -2, -10, 0, -24), '#a9c6e2', 0.9, 0.8))
  s.u(10, -18, 18, 1, () => void s.t(el(0, -8, 9.5, 16), ['#ffffffee', '#dcefffdd', '#b9d6f0cc'], 0.8, 0.6).s(ci(0, 6, 1, -8, 0, -19), '#a9c6e2', 0.9, 0.8))
  const T = h(-34, 8, -28, -12, -8, -21, 16, -19, 33, -6, 36, 10, 24, 27, 0, 32, -24, 26)
  s.f(m(-33, 5, -45, 10, -33, 14), '#4a3442')
  s.t(T, ['#ffe07a', '#f9c137', '#dd9420'], 1)
  s.v(T, () => {
    for (const x of [-25, -8]) s.f(h(x, -28, x + 8, -28, x + 11, 6, x + 7, 38, x - 2, 38, x + 2, 6), ['#6a4a52', '#43303c', '#2c1e2a'])
    s.m(-14, -16, 20, '#ffffff', 0.35)
  })
  s.o(24, 0, 4.2)
  s.ma(27, 12, 6.5, '#ff7d5c', 0.6).s(ci(18, 12, 22, 15, 27, 12.5), '#4a3442', 1.4)
  s.st(ci(18, -18, 20, -30, 28, -33), '#4a3442', 1.7).f(el(28.5, -33, 2.5), '#4a3442').st(ci(25, -14, 32, -25, 39, -24), '#4a3442', 1.7).f(el(39.5, -24, 2.5), '#4a3442')
}
function jezko(s: Pero, f: string): void {
  const r = nahodaZo(4)
  const B: number[] = []
  for (let i = 0; i <= 18; i++) {
    const a = 200 - i * 11.6
    const [x, y] = [Math.cos((a * Math.PI) / 180), -Math.sin((a * Math.PI) / 180)]
    B.push(-4 + x * (i % 2 ? 35 : 44 + r() * 2), 10 + y * (i % 2 ? 33 : 41 + r() * 2))
  }
  s.t(m(...B, 30, 24, 16, 34, -30, 34), [ton(f, 0.06), ton(f, -0.03), ton(f, -0.12)], 1)
  for (let i = 0; i < 46; i++) {
    const [u, d] = [-104 + (i % 23) * 8.6 + r() * 5, (i < 23 ? 24 : 11) + r() * 6]
    const [x, y] = os(u, d)
    const [a, b] = os(u, 6.5)
    s.s(ci(x - 4, y + 11, x - 4 + a, y + 11 + b), i % 2 ? ton(f, 0.17) : ton(f, -0.16), 1.6, 0.8)
  }
  s.t(h(4, 2, 20, 2, 32, 12, 44, 18, 44, 24, 32, 30, 10, 33, 0, 22), ['#fff0dc', '#f9dcbb', '#e2b88e'], 1)
  s.t(el(44.5, 19.5, 4), ['#6a4f5c', '#3d2a38', '#241625'], 1, 0.6).l(43.3, 18, 1.3, 0.8, 0, 0.8)
  s.t(el(5, 8, 6.5), ['#f9dcbb', '#e9bf97', '#cf9f76'], 1)
  s.o(23, 13, 3.4).ma(20, 23, 6, '#ff7d8c', 0.55).s(ci(30, 25, 34, 26.500, 37, 24), '#4b3148', 1.3)
  for (const x of [-22, 16]) s.t(el(x, 36, 8, 5), ['#f9dcbb', '#e2b88e', '#c89a70'], 1, 0.7)
  s.t(el(-10, -27, 9), ['#ff9182', '#e0453f', '#ab2436'], 1, 1).l(-13, -30.5, 2.5, 1.5, -30, 0.8).st(ci(-10, -34, -8, -41), '#7d5b3f', 1.5)
  list(s, -9, -37, 55, 10, 3.4)
}

// ── Oslava ──
const sviecka = (s: Pero, x: number, y: number, v: number, f: string, w = 4) => {
  s.t(ob(x - w / 2, y - v, w, v, 1), [ton(f, 0.1), f, ton(f, -0.1)], 0.8, 0.6)
  s.v(ob(x - w / 2, y - v, w, v, 1), () => void [0, 1, 2, 3].forEach((i) => s.s(ci(x - w, y - i * 5, x + w, y - 4 - i * 5), '#ffffff', 1.5, 0.75)))
  plamen(s, x, y - v - 1, 1)
}
const plamen = (s: Pero, x: number, y: number, z: number) =>
  s.u(x, y, 0, z, () => {
    s.s(ci(0, 1, 0, -2), '#4b3148', 0.8)
    s.f('M0 0C-5 -1 -4.500 -7 0 -13C4.500 -7 5 -1 0 0Z', ['#ffb02e', '#ff8a1f']).f('M0 -0.600C-2.600 -1.200 -2.200 -4.500 0 -8C2.200 -4.500 2.600 -1.200 0 -0.600Z', '#fff3b0')
  })
function torta(s: Pero, f: string): void {
  for (const [x, v] of [[-14, 15], [0, 18], [14, 15]] as const) sviecka(s, x, -20, v, x ? '#7cc4e8' : '#ffb84d')
  s.t(h(-46, 40, 46, 40, 40, 46, 0, 48, -40, 46), ['#ffffff', '#eceaf2', '#cbc6d8'], 0.9)
  s.t(ob(-38, 10, 76, 32, 5), ['#fff3dc', '#fbe2ba', '#e7be88'], 1)
  s.f(ob(-38, 24, 76, 5, 1), ton(f, -0.02), 0.9)
  s.t('M-38 14C-38 8 -34 8 -30 8L30 8C34 8 38 8 38 14L38 19C38 25 31 25 31 19C31 27 22 28 22 20C22 24 14 25 14 19C14 29 4 29 4 20C4 25 -5 25 -5 19C-5 28 -14 28 -14 20C-14 25 -22 25 -22 19C-22 27 -31 27 -31 19C-31 24 -38 24 -38 18Z', [ton(f, 0.1), f, ton(f, -0.06)], 1)
  s.t(ob(-26, -18, 52, 27, 5), ['#fff3dc', '#fbe2ba', '#e7be88'], 1)
  s.t('M-26 -14C-26 -20 -22 -21 -18 -21L18 -21C22 -21 26 -20 26 -14L26 -8C26 -3 20 -3 20 -8C20 0 11 0 11 -7C11 -3 4 -3 4 -8C4 1 -5 1 -5 -7C-5 -3 -12 -3 -12 -8C-12 -1 -20 -1 -20 -8C-20 -3 -26 -3 -26 -8Z', ['#ffffff', '#fff5f2', '#eddfe2'], 1)
  for (const x of [-32, -19, -6, 7, 20, 33]) s.t(el(x, 9, 3.6), ['#ffffff', '#fff5f2', '#eddfe2'], 1, 0.8)
  ;[[-10, 2, '#7cc4e8'], [8, 4, ZLATA], [16, -12, f], [-18, -13, '#8fd08a'], [0, -15, ZLATA], [-25, 35, f], [-8, 34, '#7cc4e8'], [10, 35, '#8fd08a'], [27, 34, ZLATA]].forEach(([x, y, g]) => s.f(el(x as number, y as number, 1.7), g as string))
}
function mafin(s: Pero, f: string): void {
  sviecka(s, 1, -24, 15, '#7cc4e8', 4.4)
  s.t(m(-27, 10, 27, 10, 20, 46, -20, 46), ['#f7b9c6', '#e98fa4', '#c86a84'], 1)
  for (const k of [-3, -2, -1, 0, 1, 2, 3]) s.s(ci(k * 7.4, 11, k * 5.5, 45), k % 2 ? '#ffffff' : ton('#e98fa4', -0.1), 2.3, 0.5)
  s.t(h(-32, 10, -35, 2, -26, -5, 0, -8, 26, -5, 35, 2, 32, 10, 20, 15, 8, 12, -6, 16, -20, 13), [ton(f, 0.1), f, ton(f, -0.08)], 1)
  s.t(h(-24, 0, -27, -7, -16, -14, 0, -16, 17, -14, 27, -7, 24, 0, 8, 4, -8, 4), [ton(f, 0.12), ton(f, 0.02), ton(f, -0.07)], 1)
  s.t(h(-15, -11, -17, -17, -8, -24, 2, -29, 10, -23, 17, -17, 14, -11, 0, -8), [ton(f, 0.14), ton(f, 0.04), ton(f, -0.06)], 1)
  ;[[-22, 5, '#fff'], [-10, 9, ZLATA], [4, 7, '#7cc4e8'], [18, 8, '#fff'], [27, 4, '#8fd08a'], [-15, -6, '#7cc4e8'], [0, -4, '#fff'], [13, -7, ZLATA], [-6, -17, '#8fd08a'], [7, -18, '#fff']].forEach(([x, y, g], i) => s.u(x as number, y as number, i * 53, 1, () => void s.f(ob(-2.6, -0.9, 5.2, 1.8, 0.9), g as string)))
}
function balon(s: Pero, f: string): void {
  s.s(ci(0, 25, 4, 33, -4, 40, 1, 50), ton(f, -0.2), 1.2)
  s.t(m(0, 20, -5, 27, 5, 27), ton(f, -0.06), 0.8)
  s.t('M0 23C-22 14 -33 -4 -32 -20C-30 -40 -15 -50 0 -50C15 -50 30 -40 32 -20C33 -4 22 14 0 23Z', [ton(f, 0.12), f, ton(f, -0.11)], 1)
  s.l(-15, -29, 5.5, 10.5, 24, 0.6).l(-20, -14, 2.3, 3.6, 12, 0.5).ma(12, 8, 18, ton(f, 0.15), 0.4)
}
function balony(s: Pero, f: string): void {
  const B = [[-20, -14, ton('#7cc4e8', -0.03), -10], [21, -10, ZLATA, 12], [0, -23, f, 0]] as const
  for (const [x, y] of B) s.s(ci(x, y + 20, x * 0.5, 26, 0, 38), '#8c7a92', 1)
  for (const [x, y, g, u] of B)
    s.u(x, y, u, 0.56, () => {
      s.t(m(0, 30, -6, 38, 6, 38), ton(g, -0.06), 0.8)
      s.t('M0 33C-25 24 -36 6 -35 -12C-33 -34 -17 -46 0 -46C17 -46 33 -34 35 -12C36 6 25 24 0 33Z', [ton(g, 0.12), g, ton(g, -0.11)], 1)
      s.l(-17, -21, 6, 11, 24, 0.6).l(-23, -3, 2.6, 4, 12, 0.5)
    })
  masla(s, 0, 36, 0.5, ton(f, -0.02))
}
function darcek(s: Pero, f: string): void {
  const G = f === ZLATA ? '#e8637c' : ZLATA
  s.t(ob(-35, -6, 70, 52, 4), [ton(f, 0.08), f, ton(f, -0.1)], 1)
  s.v(ob(-35, -6, 70, 52, 4), () => {
    for (let y = 2; y < 46; y += 11) for (let x = -30; x < 36; x += 12) s.f(el(x + ((y - 2) % 22 ? 6 : 0), y, 1.9), ton(f, 0.17), 0.85)
  })
  s.t(ob(-7.5, -6, 15, 52, 0), [ton(G, 0.06), G, ton(G, -0.07)], 0.7, 0.8)
  s.t(ob(-40, -20, 80, 17, 4), [ton(f, 0.12), ton(f, 0.02), ton(f, -0.07)], 1, 1.3)
  s.t(ob(-8, -20, 16, 17, 0), [ton(G, 0.08), G, ton(G, -0.05)], 0.7, 0)
  masla(s, 0, -23, 0.92, G)
}
function vlajocky(s: Pero): void {
  s.st(ci(-49, -24, -25, -6, 0, 0, 25, -6, 49, -24), '#b98a5a', 1.8)
  const F = ['#ee6f7d', ZLATA, '#6fb7e0', '#8cc77a', '#b18be0']
  ;[[-39, -16, 24], [-20, -4, 11], [0, 0, 0], [20, -4, -11], [39, -16, -24]].forEach(([x, y, u], i) =>
    s.u(x!, y!, u!, 1, () => {
      const f = F[i]!
      s.t(m(-9.5, 0, 9.5, 0, 0, 27), [ton(f, 0.08), f, ton(f, -0.09)], 1)
      s.v(m(-9.5, 0, 9.5, 0, 0, 27), () => {
        if (i % 2) for (const q of [5, 11, 17]) s.s(ci(-10, q, 10, q), '#ffffff', 2, 0.75)
        else for (const [a, b] of [[-4.5, 5], [4.5, 5], [0, 11], [0, 18.500]] as const) s.f(el(a, b, 1.6), '#ffffff', 0.85)
      })
      s.s(ci(-9.5, 0.4, 9.5, 0.4), ton(f, -0.1), 1.4, 0.7)
    }))
}
function ciapka(s: Pero, f: string): void {
  s.t('M-30 38L-2 -38L2 -38L30 38C12 46 -12 46 -30 38Z', [ton(f, 0.1), f, ton(f, -0.1)], 1)
  s.v('M-30 38L-2 -38L2 -38L30 38C12 46 -12 46 -30 38Z', () => {
    for (const y of [-16, 2, 20, 38]) s.s(ci(-34, y + 6, 0, y + 1, 34, y - 9), ZLATA, 4.4).s(ci(-34, y + 5, 0, y, 34, y - 10), ton(ZLATA, 0.12), 1.2, 0.8)
    for (const [x, y] of [[-3, -12], [8, 6], [-12, 14], [4, 24], [20, 22], [-20, 32]] as const) s.f(el(x, y, 2.1), '#ffffff', 0.9)
  })
  kolo(14, (u) => s.st(ci(0, -38, ...[os(u, 7)[0], os(u, 7)[1] - 39.5]), u % 50 ? ZLATA : '#ff8fa0', 2.2))
  s.t(el(0, -39.5, 4), ZLATA, 1, 0.6)
  for (let i = 0; i < 11; i++) s.t(el(-29 + i * 5.8, 38.5 + Math.sin((i / 10) * Math.PI) * 5.5, 4), ['#ffffff', '#fdf3f6', '#e3d5df'], 1, 0.8)
}
function prskavka(s: Pero, f: string): void {
  s.u(-20, 24, 40, 1, () => {
    s.t('M-9 -14L9 -14L5 24C3 27 -3 27 -5 24Z', [ton(f, 0.1), f, ton(f, -0.1)], 1)
    s.v('M-9 -14L9 -14L5 24C3 27 -3 27 -5 24Z', () => void [-6, 4, 14, 24].forEach((y) => s.s(ci(-12, y + 3, 12, y - 3), '#ffffff', 3.4, 0.85)))
    s.t(el(0, -14, 9.4, 3.2), [ton(f, -0.12), ton(f, -0.2)], 0.6, 0)
  })
  const F = [ZLATA, '#ee6f7d', '#6fb7e0', '#8cc77a', '#b18be0', '#ff9c5b']
  const r = nahodaZo(12)
  for (let i = 0; i < 34; i++) {
    // Vejár od otvoru, čím ďalej, tým redšie.
    const [u, d] = [-6 + ((i * 0.618) % 1) * 92, 20 + Math.sqrt(r()) * 50]
    const [a, b] = os(u, d)
    const [x, y, g] = [a - 11, b + 12, F[i % 6]!]
    if (Math.abs(x) > 46 || Math.abs(y) > 46) continue
    if (i % 4 === 0) s.t(hv(x, y, 5, 4.6, 2, r() * 70), g, 1)
    else if (i % 4 === 1) s.t(el(x, y, 2.6), g, 1)
    else s.u(x, y, r() * 180, 1, () => void s.t(ob(-1.7, -3.2, 3.4, 6.4, 0.8), g, 0.8))
  }
  const stuzka = (u: number, d: number, g: string) => {
    const b: number[] = []
    for (let i = 0; i <= 16; i++) {
      const [x, y] = os(u, 6 + (d * i) / 16)
      const [c, e] = os(u + 90, Math.sin(i * 1.15) * 4.2)
      b.push(x + c - 11, y + e + 12)
    }
    s.st(ci(...b), g, 2.3)
  }
  stuzka(8, 46, '#ee6f7d')
  stuzka(42, 58, ZLATA)
  stuzka(78, 48, '#6fb7e0')
}
function prihlas(s: Pero, f: string): void {
  // Dva poháre na prípitok.
  s.z(() => void s.u(15, 6, 13, 1, () => {
    s.t(el(0, 40, 13, 3.6), ['#ffffff', '#dfe8f2', '#b4c4d6'], 0.9)
    s.st(ci(0, 39, 0, 14), '#c9d8e6', 3)
    s.t('M-10 -36L10 -36C13 -10 10 8 0 15C-10 8 -13 -10 -10 -36Z', ['#ffffffcc', '#eaf2fab8', '#c4d4e4cc'], 0.8)
    s.f('M-11.300 -18L11.300 -18C11.500 -4 8 7 0 12.500C-8 7 -11.500 -4 -11.300 -18Z', [ton(f, 0.12), f, ton(f, -0.06)], 0.95).f(el(0, -18, 11.3, 2.4), ton(f, 0.16))
    for (const [x, y, v] of [[-4, -6, 1.2], [3, -11, 1], [1, 1, 1.3], [5, -2, 0.9], [-5, -13, 0.8], [-1, 7, 0.9]] as const) s.f(el(x, y, v), '#ffffff', 0.85)
    s.l(-7, -14, 1.3, 14, 3, 0.55)
  }))
  for (const [x, y, v] of [[0, -40, 7], [-14, -44, 4], [14, -45, 4.5]] as const) s.t(hv(x, y, 4, v, v * 0.3), ZLATA, 1)
}

// ── Zima a Vianoce ──
function vlocka(s: Pero, f: string): void {
  const rameno = (w: number, g: string, a = 1) =>
    kolo(6, (u) => {
      s.s(ci(0, 0, ...os(u, 44)), g, w, a)
      for (const [k, d] of [[17, 11], [28, 13], [37, 7]] as const) for (const q of [-1, 1]) {
        const [x, y] = os(u, k)
        const [b, c] = os(u + q * 52, d)
        s.s(ci(x, y, x + b, y + c), g, w * 0.85, a)
      }
    })
  rameno(5.6, ton(f, -0.13))
  rameno(4.1, f)
  s.u(-0.5, -0.7, 0, 1, () => rameno(1.3, ton(f, 0.2), 0.9))
  s.t(hv(0, 0, 6, 11, 7, 30), [ton(f, 0.12), f, ton(f, -0.1)], 1, 0.8)
  kolo(6, (u) => s.t(el(...os(u, 45), 3.2), [ton(f, 0.14), f, ton(f, -0.08)], 1, 0.5))
}
function snehuliak(s: Pero, f: string): void {
  const B = ['#ffffff', '#f4f8fd', '#cfdcec'] as const
  s.st(ci(-22, 10, -36, 0, -46, -8), '#8a6244', 2.8).st(ci(-38, -2, -42, 4), '#8a6244', 2).st(ci(22, 10, 36, 2, 45, -10), '#8a6244', 2.8).st(ci(38, -1, 45, 0), '#8a6244', 2)
  s.t(el(0, 25, 27, 23), B, 1)
  s.t(el(0, -13, 20, 18.5), B, 1)
  s.t(h(-21, 0, 0, 6, 21, 0, 22, 7, 0, 13, -22, 7), [ton(f, 0.08), f, ton(f, -0.08)], 1).t(h(8, 7, 16, 8, 19, 26, 11, 28), [ton(f, 0.06), ton(f, -0.03), ton(f, -0.1)], 1)
  for (const x of [11.5, 14, 16.5]) s.s(ci(x, 26, x + 0.5, 31), ton(f, -0.05), 1.5)
  s.t(ob(-22, -32, 44, 6, 3), ['#6a5a78', '#453652', '#2c2037'], 1).t(ob(-14, -50, 28, 20, 3), ['#6a5a78', '#453652', '#2c2037'], 1).t(ob(-14, -36, 28, 5, 0), f, 0.6, 0)
  list(s, 7, -34, 52, 9, 3.4, '#4f8f57')
  s.o(-7, -17, 2.7).o(7, -17, 2.7)
  s.t('M-1 -13C5 -13 13 -11 17 -8.500C12 -7.500 4 -7.500 -1 -9Z', ['#ffb35a', '#f28a2e', '#cf661c'], 1)
  s.s(ci(-7, -5, -3, -2.6, 2, -2.8), '#453652', 1.3)
  lica(s, 12, -9, 5)
  for (const y of [19, 28, 37]) s.t(el(0, y, 2.6), '#4a3a56', 1, 0.5)
}
function stromcek(s: Pero, f: string): void {
  s.t(ob(-5, 34, 10, 14, 1), ['#a9774e', '#835636', '#5f3a24'], 1)
  for (const [y, w, v] of [[40, 36, 32], [20, 29, 30], [1, 22, 30]] as const)
    s.t(`M0 ${y - v}C${w * 0.35} ${y - v * 0.55} ${w * 0.7} ${y - v * 0.2} ${w} ${y - 4}C${w * 0.85} ${y + 3} ${w * 0.6} ${y - 1} ${w * 0.5} ${y}C${w * 0.3} ${y + 5} ${w * 0.15} ${y + 1} 0 ${y + 2}C${-w * 0.15} ${y + 1} ${-w * 0.3} ${y + 5} ${-w * 0.5} ${y}C${-w * 0.6} ${y - 1} ${-w * 0.85} ${y + 3} ${-w} ${y - 4}C${-w * 0.7} ${y - v * 0.2} ${-w * 0.35} ${y - v * 0.55} 0 ${y - v}Z`, [ton(f, 0.08), f, ton(f, -0.09)], 1, 1.3)
  s.s(ci(-11, -7, 0, -4, 11, -9), ZLATA, 1.5).s(ci(-18, 12, 0, 17, 18, 9), ZLATA, 1.5).s(ci(-24, 31, 0, 37, 24, 28), ZLATA, 1.5)
  ;[[-7, -11, '#e8505b'], [9, -3, '#6fb7e0'], [-13, 6, ZLATA], [5, 10, '#e8505b'], [17, 14, '#f5a6c0'], [-20, 24, '#6fb7e0'], [-4, 27, '#f5a6c0'], [12, 30, ZLATA], [25, 34, '#e8505b'], [-15, 37, '#e8505b']].forEach(([x, y, g]) => s.t(el(x as number, y as number, 3.4), g as string, 1, 0.9).l((x as number) - 1, (y as number) - 1.3, 1, 0.7, -30, 0.9))
  s.t(hv(0, -33, 5, 13, 5.6), ['#ffe58c', '#f8bf3a', '#d99122'], 1)
}
function gula(s: Pero, f: string): void {
  s.s(ci(0, -38, -3, -46, 3, -49, 4, -43, 0, -38), '#b98a3a', 1.6)
  s.t(ob(-7, -38, 14, 10, 2), ['#ffe79a', '#e5b143', '#a87822'], 1)
  s.t(el(0, 9, 38), [ton(f, 0.12), f, ton(f, -0.14)], 1)
  s.v(el(0, 9, 38), () => {
    for (const [y, a] of [[-4, 1], [22, 1]] as const) s.s(ci(-42, y - 6, 0, y + 6, 42, y - 6), ZLATA, 2.4, a).s(ci(-42, y - 7, 0, y + 5, 42, y - 7), '#fff0b8', 0.7, 0.8)
    for (let i = -3; i <= 3; i++) s.t(hv(i * 11.5, 13 - Math.abs(i) * Math.abs(i) * 0.75, 6, 4.8, 2, i * 9), ['#ffffff', '#fdf6e4'], 0.6, 0.6)
    for (let i = -4; i < 4; i++) s.f(el(i * 10 + 5, 30 - Math.abs(i + 0.5) * 1.6, 1.5), '#fff0b8', 0.9).f(el(i * 10 + 5, -12 - Math.abs(i + 0.5) * 1.2, 1.5), '#fff0b8', 0.9)
  })
  s.l(-16, -11, 9, 5, -38, 0.68).l(-26, 2, 2.6, 2.6, 0, 0.5).ma(20, 34, 18, ton(f, 0.14), 0.4)
}
function zvoncek(s: Pero, f: string): void {
  s.z(() => void (list(s, 2, -32, 74, 34, 9, '#4f8f57', 0.5), list(s, 2, -32, 118, 24, 7, '#5f9f63', 0.5)))
  s.t(el(0, 38, 7.5), ['#ffe79a', '#d99c33', '#8d5f1a'], 1)
  s.t('M-36 32C-28 26 -25 14 -24 0C-23 -20 -14 -31 0 -31C14 -31 23 -20 24 0C25 14 28 26 36 32C24 39 -24 39 -36 32Z', [ton(f, 0.12), f, ton(f, -0.14)], 1)
  s.s(ci(-27, 22, 0, 28, 27, 22), ton(f, 0.16), 2, 0.8).s(ci(-23, 2, 0, 7, 23, 2), ton(f, 0.16), 1.3, 0.7)
  s.l(-13, -10, 3.4, 13, 12, 0.5)
  masla(s, 0, -34, 0.72, '#d9424c')
}
function pernik(s: Pero): void {
  const B = '#ffffff'
  s.t(SRDCE, ['#d69b63', '#b87440', '#8b5029'], 1)
  s.u(0, 0, 0, 0.84, () => void s.s(SRDCE, '#c9b8b0', 3.4, 0.5))
  s.u(-0.4, -0.8, 0, 0.84, () => {
    const b = Array.from({ length: 44 }, (_, i) => i)
    const p = document.createElementNS('http://www.w3.org/2000/svg', 'path')
    p.setAttribute('d', SRDCE)
    const L = p.getTotalLength()
    for (const i of b) {
      const q = p.getPointAtLength((i / 44) * L)
      s.t(el(q.x, q.y, 2.9), [B, '#fff8f2', '#e9dcd4'], 0.8, 0.7)
    }
  })
  kolo(5, (u) => s.t(lu(u, 2, 13, 5, 0.1, 1.8, 0, -7), [B, '#fff8f2', '#e9dcd4'], 0.8, 0.8))
  s.t(el(0, -7, 3.6), ['#ff8f98', '#e0525f', '#b0334a'], 1)
  for (const q of [-1, 1]) s.s(ci(q * 10, 12, q * 18, 6, q * 24, -2, q * 28, -12), B, 1.9).s(ci(q * 18, 6, q * 17, -3), B, 1.7).s(ci(q * 23, 0, q * 31, -2), B, 1.7)
  for (const [x, y] of [[0, 21], [-7, 15], [7, 15], [0, 28]] as const) s.t(el(x, y, 2), ['#ff8f98', '#e0525f'], 0.8, 0.6)
}
function rukavica(s: Pero, f: string): void {
  s.t(h(-20, -4, -36, -2, -44, 10, -36, 22, -18, 20), [ton(f, 0.05), ton(f, -0.04), ton(f, -0.12)], 1)
  s.t('M-22 22C-26 -6 -24 -30 -10 -42C2 -50 20 -46 26 -32C31 -18 28 6 26 22Z', [ton(f, 0.09), f, ton(f, -0.1)], 1)
  s.v('M-22 22C-26 -6 -24 -30 -10 -42C2 -50 20 -46 26 -32C31 -18 28 6 26 22Z', () => {
    for (const y of [12, -28]) for (let x = -26; x < 32; x += 7) s.s(`M${x} ${y}L${x + 3.5} ${y - 4}L${x + 7} ${y}`, '#ffffff', 1.7, 0.9)
    s.u(2, -8, 0, 0.3, () => {
      kolo(8, (u) => void s.f(lu(u, 2, 34, 9, 0.9, 4), '#ffffff', 0.95))
    })
  })
  s.t(ob(-28, 20, 60, 24, 9), ['#ffffff', '#f7f1ee', '#dccfd0'], 1, 1.2)
  for (let x = -22; x < 30; x += 6.5) s.s(ci(x, 24, x + 1, 32, x, 41), '#d3c4c8', 1.7, 0.6)
}
function adventna(s: Pero, f: string): void {
  s.u(0, 26, 0, 1, () => {
    for (const [u, x] of [[-82, -4], [82, 4], [-64, -4], [64, 4], [-100, -2], [100, 2]] as const) s.u(x, 4, u, 0.5, () => VETVICKY.cecina.kresli(s, VETVICKY.cecina.farba))
  })
  s.t(ob(-13, -18, 26, 52, 4), [ton(f, 0.09), f, ton(f, -0.12)], 1)
  s.t(el(0, -17, 13, 4), [ton(f, 0.15), ton(f, 0.05)], 0.6, 0)
  s.t(h(-13, -16, -9, -18, -6, -14, -7, -2, -10, 0, -12, -6), [ton(f, 0.13), ton(f, 0.05), ton(f, -0.03)], 0.9, 0.7)
  plamen(s, 0, -18, 1.95)
  for (const [x, y] of [[-20, 30], [20, 31], [-31, 24], [31, 24]] as const) s.t(el(x, y, 5), ['#ff7a6b', '#d9303a', '#951a33'], 1).l(x - 1.6, y - 1.8, 1.4, 0.9, -30, 0.9)
  masla(s, 0, 30, 0.6, ZLATA)
}
function kakao(s: Pero, f: string): void {
  for (const x of [-12, 3]) s.s(`M${x} -32C${x - 9} -37 ${x + 8} -41 ${x + 1} -48`, '#b9a9b8', 2.2, 0.55)
  s.s('M26 -6C50 -11 50 20 24 22', ton(f, -0.12), 9).s('M26 -6.400C49.500 -11 49.500 19.500 24 21.500', f, 6.4).s('M29 -8C41 -9 44 -3 43.500 5', ton(f, 0.14), 1.6, 0.8)
  s.t('M-32 -18L30 -18C31 8 30 28 22 42C14 48 -16 48 -24 42C-32 28 -33 8 -32 -18Z', [ton(f, 0.1), f, ton(f, -0.11)], 1)
  s.t(el(-1, -18, 31, 8), [ton(f, 0.12), ton(f, 0.02)], 0.6, 0).f(el(-1, -17, 28, 6.2), ['#6e4029', '#8f5a3a'])
  for (const [x, y, u] of [[-14, -20, -14], [2, -23, 18], [15, -18, -8], [-2, -16, 30]] as const) s.u(x, y, u, 1, () => void s.t(ob(-7, -5.5, 14, 11, 3.5), ['#ffffff', '#fff4f2', '#ecd6d8'], 1, 1))
  srdce(s, -3, 18, 13, '#ffffff', -6, false)
  s.l(-23, 8, 2.6, 15, 4, 0.4)
}

// ── Jar a Veľká noc ──
const VAJCE = 'M0 48C-24 48 -36 30 -34 6C-32 -20 -16 -48 0 -48C16 -48 32 -20 34 6C36 30 24 48 0 48Z'
function vajicko(s: Pero, f: string): void {
  s.t(VAJCE, [ton(f, 0.1), f, ton(f, -0.1)], 1)
  s.v(VAJCE, () => {
    const c = '#ffffff'
    for (const y of [-22, 20]) s.s(ci(-40, y, 0, y + 8, 40, y), c, 1.9).s(ci(-40, y + 5, 0, y + 13, 40, y + 5), c, 0.9, 0.8)
    for (let i = -4; i <= 4; i++) {
      const d = (i * i) / 2.4
      s.s(`M${i * 8 - 4} ${-9 - d}L${i * 8} ${-16 - d}L${i * 8 + 4} ${-9 - d}`, c, 1.4).s(`M${i * 8 - 4} ${36 - d}L${i * 8} ${42 - d}L${i * 8 + 4} ${36 - d}`, c, 1.4)
    }
    for (const x of [-25, 0, 25]) s.u(x, 9 - Math.abs(x) / 9, x / 3, 0.24, () => void (kolo(8, (u) => s.f(lu(u, 8, 46, 13, 0.3, 5), c)), s.f(el(0, 0, 9), ton(f, -0.08))))
    for (const x of [-13, 13]) s.f(el(x, 3, 1.8), c).f(el(x, 14, 1.8), c)
  })
  s.l(-15, -20, 4, 11, 20, 0.45)
}
function kraslica(s: Pero, f: string): void {
  const Z = ton(f, -0.02)
  s.t(VAJCE, ['#fffaf0', '#fbefdc', '#e6d0b2'], 1)
  s.v(VAJCE, () => {
    // Tulipán s vetvičkami ako z ľudovej maľby.
    s.s(ci(0, 42, 0, 4), '#4c8a55', 2.6)
    for (const q of [-1, 1]) {
      s.s(ci(0, 30, q * 12, 22, q * 20, 8), '#4c8a55', 2)
      for (const [x, y, u] of [[9, 24, 20], [15, 17, 80], [5, 15, 50]] as const) s.f(lu(q * u, 0, 9, 3, 0.7, 1, q * x, y), '#4c8a55')
      kolo(6, (u) => s.f(el(q * 22 + os(u, 5)[0], 4 + os(u, 5)[1], 2.9), ton(f, 0.05)))
      s.f(el(q * 22, 4, 2.4), ZLATA)
      s.s(ci(0, -28, q * 9, -33, q * 14, -40), '#4c8a55', 1.5).f(el(q * 9, -37, 1.8), Z).f(el(q * 13, -28, 2.2), ZLATA).f(el(q * 20, -18, 1.6), Z)
    }
    s.f('M0 6C-13 2 -15 -12 -12 -22C-8 -18 -6 -16 -5 -12C-4 -18 -2 -24 0 -27C2 -24 4 -18 5 -12C6 -16 8 -18 12 -22C15 -12 13 2 0 6Z', Z).f('M0 2C-5 -1 -5 -8 0 -15C5 -8 5 -1 0 2Z', ZLATA)
  })
  s.l(-16, -18, 3.6, 10, 20, 0.5)
}
function kuriatko(s: Pero, f: string): void {
  for (const q of [-1, 1]) s.st(ci(q * 9, 36, q * 10, 45), '#ef8b2c', 2.6).st(ci(q * 10 - 5, 47, q * 10, 44, q * 10 + 5, 47), '#ef8b2c', 2.4)
  for (const [x, u] of [[-3, -18], [1, 2], [5, 22]] as const) s.t(lu(u, 0, 12, 2.9, 0.4, 1.4, x, -32), ton(f, 0.03), 1)
  s.t(h(0, -36, 20, -29, 27, -10, 37, 10, 30, 31, 0, 40, -30, 31, -37, 10, -27, -10, -20, -29), [ton(f, 0.08), f, ton(f, -0.09)], 1)
  s.z(() => void s.t(h(27, 2, 40, -3, 44, 6, 36, 20, 26, 20), [ton(f, 0.02), ton(f, -0.05), ton(f, -0.12)], 1))
  s.ma(0, 24, 20, '#fff6cc', 0.5)
  s.z(() => void s.o(11.5, -12, 4.2))
  lica(s, 20, -1, 7)
  s.t('M0 -9C5 -8 8 -4.500 8 -3C5 0 -5 0 -8 -3C-8 -4.500 -5 -8 0 -9Z', ['#ffb44a', '#f0852a', '#c9621a'], 1, 0.8).t('M-5.500 -1.500C-3 3 3 3 5.500 -1.500C3 0 -3 0 -5.500 -1.500Z', '#d9661f', 0.6, 0.4)
}
function baranok(s: Pero): void {
  const V = ['#ffffff', '#fbf6ee', '#dccfc0'] as const
  for (const x of [-18, -7, 9, 20]) s.t(ob(x - 3.4, 26, 6.8, 20, 2.6), ['#7d6470', '#58424f', '#3a2935'], 1)
  s.t(el(-38, 6, 8), V, 1)
  const b: number[] = []
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2
    const q = i % 2 ? 0.86 : 1.06
    b.push(-3 + Math.cos(a) * 35 * q, 11 + Math.sin(a) * 25 * q)
  }
  s.t(h(...b), V, 1)
  for (const [x, y] of [[-20, 4], [-7, -3], [-14, 17], [2, 12], [-26, 15], [12, 22], [-2, 24]] as const) s.s(ci(x - 4, y + 2, x - 4, y - 3, x + 1, y - 4, x + 4, y, x + 1, y + 2.500), '#d6c6b6', 1.3, 0.8)
  s.u(22, -14, 8, 1, () => {
    s.z(() => void s.t(h(11, -7, 24, -10, 27, -3, 20, 3, 11, 1), ['#7d6470', '#604957', '#3a2935'], 1))
    s.t(h(0, -17, 13, -11, 14, 6, 8, 19, 0, 22, -8, 19, -14, 6, -13, -11), ['#7d6470', '#604957', '#44313e'], 1)
    for (const [x, y, r] of [[-9, -14, 7.5], [9, -14, 7.5], [0, -19, 8.5], [0, -12, 7]] as const) s.t(el(x, y, r), V, 1)
    s.z(() => void s.f(el(6.5, 1, 4.2, 4.8), '#ffffff').o(6.2, 1.4, 2.7))
    s.s(ci(-3.500, 13, 0, 15.500, 3.500, 13), '#f2c4c8', 1.3)
    s.ma(-9, 9, 5, '#ff8c98', 0.5).ma(9, 9, 5, '#ff8c98', 0.5)
  })
  masla(s, 15, 7, 0.4, '#e8637c')
}
function kosik(s: Pero, f: string): void {
  s.s(ci(-33, 8, -28, -30, 0, -46, 28, -30, 33, 8), '#8f5f36', 6).s(ci(-33, 8, -28, -30, 0, -46, 28, -30, 33, 8), '#c98f58', 4)
  for (let i = 0; i < 17; i++) {
    const a = Math.PI * (0.02 + i * 0.06)
    const [x, y] = [-Math.cos(a) * 33 * (0.9 + 0.1 * Math.abs(Math.cos(a))), 8 - Math.sin(a) ** 0.8 * 53]
    s.s(ci(x - 2, y - 1.5, x + 2, y + 1.5), '#8f5f36', 1.2, 0.7)
  }
  const V = (x: number, y: number, u: number, g: string) => s.u(x, y, u, 0.36, () => {
    s.t(VAJCE, [ton(g, 0.1), g, ton(g, -0.1)], 1)
    s.v(VAJCE, () => void [-12, 8, 28].forEach((k) => s.s(ci(-40, k, 0, k + 7, 40, k), '#ffffff', 4, 0.85)))
    s.l(-14, -18, 4, 10, 18, 0.5)
  })
  V(-20, 0, -24, '#79bfe2')
  V(21, 0, 22, '#f6c445')
  V(1, -6, 2, f)
  V(-9, 6, -8, '#9fce7f')
  V(11, 6, 10, '#c49be6')
  for (const [x, u] of [[-30, -60], [-16, -30], [2, 5], [18, 32], [30, 62]] as const) list(s, x, 16, u, 15, 3, '#7fb765', 0.8)
  const K = 'M-37 12L37 12C36 28 31 40 26 46C12 49 -12 49 -26 46C-31 40 -36 28 -37 12Z'
  s.t(K, ['#dca36a', '#bd8049', '#8f5930'], 1)
  s.v(K, () => {
    for (let y = 0; y < 5; y++) for (let x = 0; x < 10; x++) s.t(ob(-40 + x * 8.6 + (y % 2) * 4.3, 15 + y * 6.9, 7.9, 5.9, 2.4), ['#e5b27c', '#c68a52', '#9c6437'], 0.7, 0.9)
  })
  s.t(ob(-40, 8, 80, 8, 4), ['#e5b27c', '#c68a52', '#94602f'], 1, 1.2)
  for (let x = -36; x < 38; x += 7) s.s(ci(x, 15, x + 4.500, 9), '#94602f', 1.3, 0.7)
}
function snezienka(s: Pero): void {
  s.t(h(-8, 50, -22, 18, -26, -14, -20, -16, -12, 14, -1, 50), ['#93c189', '#629c64', '#457a4e'], 1)
  s.t(h(4, 50, 20, 24, 30, -6, 25, -10, 12, 16, -2, 48), ['#93c189', '#69a46a', '#457a4e'], 1)
  s.st(ci(-1, 50, -2, 6, 4, -26, 14, -42, 22, -40, 24, -28), '#78ad6c', 2.4)
  s.u(24, -28, -6, 0.96, () => {
    s.t(el(0, 2, 4, 5), ['#a5d08a', '#6ea85c'], 1)
    s.t(h(-2, 4, -14, 14, -18, 30, -12, 36, -3, 22), ['#ffffff', '#f8faf6', '#d3ddd2'], 1).t(h(2, 4, 14, 14, 18, 30, 12, 36, 3, 22), ['#ffffff', '#f5f8f3', '#cdd8cc'], 1)
    s.t(h(0, 4, -8, 16, -8, 30, 0, 38, 8, 30, 8, 16), ['#ffffff', '#fbfdf9', '#dbe5d9'], 1, 1.2)
    s.s(ci(-3.5, 28, 0, 32.5, 3.5, 28), '#7db36a', 1.9)
    for (const x of [-3, 0, 3]) s.s(ci(x * 0.4, 9, x, 24), '#c8d6c4', 0.7, 0.7)
  })
  s.st(ci(-2, 50, -6, 22, -6, -14, -10, -31, -17, -32, -18, -22), '#78ad6c', 2)
  s.u(-18, -23, 14, 0.64, () => {
    s.t(el(0, 1, 4, 5), ['#a5d08a', '#6ea85c'], 1)
    s.t(h(0, 0, -11, 14, -9, 30, 0, 37, 9, 30, 11, 14), ['#ffffff', '#fbfdf9', '#d3ddd2'], 1, 1.2).s(ci(-4, 29, 0, 33, 4, 29), '#7db36a', 2)
  })
}

// ── Srdcia a hviezdy ──
function srdcia(s: Pero, f: string): void {
  srdce(s, 18, -14, 27, ton(f, 0.06), 16)
  srdce(s, -13, 7, 36, f, -10)
}
function srdceNaplast(s: Pero, f: string): void {
  srdce(s, 0, 0, 50, f)
  s.u(2, 2, -32, 1, () => {
    s.t(ob(-27, -9, 54, 18, 9), ['#ffe7c9', '#f8cf9f', '#dfa76f'], 1, 1.3)
    s.t(ob(-9.5, -9, 19, 18, 1), ['#fff3e2', '#fde0bb', '#edc08f'], 0.7, 0.3)
    for (const x of [-4.5, 0, 4.5]) for (const y of [-4.5, 0, 4.5]) s.f(el(x, y, 0.95), '#c98f5c')
    for (const q of [-1, 1]) for (const [x, y] of [[15, -3], [20, 2], [15, 4]] as const) s.f(el(q * x, y, 0.7), '#c98f5c', 0.8)
  })
}
function hviezda(s: Pero, f: string): void {
  const d = 'M0 -46C3 -46 5 -43 6.500 -39L13 -20C14 -17 16 -15.500 19 -15.500L39 -14.500C46 -14 48 -8 43 -4L28 8.500C25.500 10.500 25 13 25.500 16L31 36C33 42 27 47 21 43L5 32C2 30 -2 30 -5 32L-21 43C-27 47 -33 42 -31 36L-25.500 16C-25 13 -25.500 10.500 -28 8.500L-43 -4C-48 -8 -46 -14 -39 -14.500L-19 -15.500C-16 -15.500 -14 -17 -13 -20L-6.500 -39C-5 -43 -3 -46 0 -46Z'
  s.t(d, [ton(f, 0.1), f, ton(f, -0.1)], 1)
  s.z(() => void s.o(9, -1, 3.8))
  s.s(ci(-5, 8, 0, 12, 5, 8), '#4b3148', 1.7)
  lica(s, 17, 7, 6.5)
  s.l(-9, -25, 2.6, 7, 20, 0.5)
}
function hviezdicky(s: Pero, f: string): void {
  for (const [x, y, v, u] of [[-10, 6, 34, -8], [26, -22, 20, 14], [27, 26, 15, -10], [-30, -32, 12, 10]] as const)
    s.t(hv(x, y, 5, v, v * 0.44, u), [ton(f, 0.12), f, ton(f, -0.11)], 1)
  s.l(-17, -6, 3, 7, 24, 0.5)
}
function iskra(s: Pero, f: string): void {
  for (const [x, y, v] of [[-8, 4, 40], [30, -28, 18], [30, 30, 13]] as const) {
    const k = v * 0.16
    s.t(`M${x} ${y - v}C${x + k} ${y - k} ${x + k} ${y - k} ${x + v * 0.8} ${y}C${x + k} ${y + k} ${x + k} ${y + k} ${x} ${y + v}C${x - k} ${y + k} ${x - k} ${y + k} ${x - v * 0.8} ${y}C${x - k} ${y - k} ${x - k} ${y - k} ${x} ${y - v}Z`, [ton(f, 0.14), f, ton(f, -0.08)], 1)
  }
}
function duhoveSrdce(s: Pero): void {
  ;['#ef6a73', '#f79a4e', '#f7cd4b', '#83c878', '#69b6e2', '#a98ae0'].forEach((f, i) => s.u(0, i * 1.5, 0, 1 - i * 0.155, () => void s.t(SRDCE, [ton(f, 0.07), f, ton(f, -0.06)], i ? 0.7 : 1, 0.8)))
  s.l(-26, -25, 8, 3.6, -38, 0.55)
}
function pecat(s: Pero, f: string): void {
  s.t(h(0, -46, 19, -43, 34, -33, 45, -14, 43, 6, 46, 22, 32, 36, 16, 43, -2, 47, -20, 42, -36, 34, -44, 16, -42, -4, -45, -20, -32, -35, -16, -41), [ton(f, 0.08), f, ton(f, -0.12)], 1)
  s.t(el(0, 1, 32), [ton(f, -0.1), ton(f, -0.03), ton(f, 0.04)], 0.9, 0)
  s.s(el(0, 1, 32), ton(f, 0.1), 1, 0.5)
  srdce(s, 0, 3, 20, ton(f, 0.02), 0, false)
  s.l(-26, -27, 9, 2.6, -42, 0.4)
}

// ── Jedlo ──
function caj(s: Pero, f: string): void {
  for (const x of [-9, 7]) s.s(`M${x} -25C${x - 11} -32 ${x + 9} -38 ${x} -47`, '#b9a9b8', 2.3, 0.5)
  s.t(el(0, 38, 46, 8.5), ['#ffffff', '#f4eff4', '#cfc5d4'], 1).f(el(0, 36.5, 30, 4.6), '#d9cfdd', 0.8)
  s.s('M28 -7C50 -12 50 15 22 19', ton(f, -0.14), 7.4).s('M28 -7.300C49.500 -12 49.500 14.500 22 18.500', f, 5)
  s.t('M-34 -14L34 -14C34 10 26 30 14 36C4 39 -4 39 -14 36C-26 30 -34 10 -34 -14Z', [ton(f, 0.11), f, ton(f, -0.1)], 1)
  s.t(el(0, -14, 34, 7.5), ['#ffffff', ton(f, 0.15)], 0.6, 0).f(el(0, -12.8, 30, 5.6), ['#c9742c', '#e59a4a'])
  for (const x of [-18, 0, 18]) s.u(x, 8 - Math.abs(x) * 0.1, x, 0.14, () => void (kolo(5, (u) => s.f(el(...os(u, 26), 20), '#ffffff', 0.95)), s.f(el(0, 0, 14), ZLATA)))
  s.s(ci(16, -14, 21, -2, 20, 6), '#fffaf0', 1).t(ob(15, 5, 11, 12, 2), ['#fffaf0', '#f3e4cf'], 0.7)
  srdce(s, 20.5, 11, 3.6, '#e8637c', 0, false)
  s.l(-25, 4, 2.6, 11, -14, 0.4)
}
function jahoda(s: Pero, f: string): void {
  s.t('M0 48C-18 40 -38 10 -34 -10C-31 -25 -15 -28 0 -24C15 -28 31 -25 34 -10C38 10 18 40 0 48Z', [ton(f, 0.09), f, ton(f, -0.13)], 1)
  for (const [x, y] of [[-20, -8], [-7, -12], [8, -11], [21, -7], [-24, 6], [-11, 3], [2, 2], [15, 4], [26, 6], [-16, 18], [-3, 16], [10, 18], [-8, 31], [5, 31]] as const) s.f(el(x + 0.4, y + 0.6, 1.6, 2.4), ton(f, -0.2), 0.7).f(el(x, y, 1.3, 2.1), '#ffe08a')
  s.l(-20, 2, 3.6, 12, 8, 0.35)
  s.st(ci(0, -28, 2, -40, 9, -47), '#6b9a4f', 3)
  kolo(7, (u) => s.t(lu(90 + u * 0.5 - 3, 0, 27, 6.6, 0.8, 3.5, 0, -28), ['#a3cf7c', '#6fa85a', '#4a8045'], 1))
  kolo(4, (u) => s.t(lu(-40 + u * 0.28, 0, 15, 5, 0.7, 3, 0, -27), ['#b2da8a', '#7cb263', '#4f8748'], 1))
}
function ceresne(s: Pero, f: string): void {
  s.st(ci(-18, 16, -10, -14, 10, -40), '#7ca352', 2.6).st(ci(22, 20, 20, -12, 10, -40), '#7ca352', 2.6)
  list(s, 10, -38, -74, 40, 11, LIST, 0.6)
  for (const [x, y, r] of [[-19, 25, 20], [23, 28, 18]] as const) s.t(h(x, y - r * 0.82, x + r * 0.55, y - r * 0.95, x + r, y - r * 0.2, x + r * 0.75, y + r * 0.72, x, y + r, x - r * 0.75, y + r * 0.72, x - r, y - r * 0.2, x - r * 0.55, y - r * 0.95), [ton(f, 0.1), f, ton(f, -0.14)], 1).l(x - r * 0.42, y - r * 0.38, r * 0.25, r * 0.14, -38, 0.8).ma(x + 6, y + 9, r * 0.6, ton(f, 0.18), 0.35)
}
function zmrzlina(s: Pero, f: string): void {
  s.t(m(-19, 2, 19, 2, 0, 50), ['#f2c07c', '#dd9d52', '#b87334'], 1)
  s.v(m(-19, 2, 19, 2, 0, 50), () => {
    for (let i = -6; i < 9; i++) s.s(ci(-30 + i * 7, 0, -10 + i * 7, 52), '#b06d30', 1.1, 0.6).s(ci(30 - i * 7, 0, 10 - i * 7, 52), '#b06d30', 1.1, 0.6)
  })
  s.t(h(-14, -14, -25, -8, -27, 2, -18, 8, -6, 5, 4, 8, 10, 2, 6, -12), ['#fff3d2', '#fbe0a2', '#e5bb6c'], 1).t(h(14, -14, 25, -8, 27, 2, 20, 8, 10, 5, 1, 9, -2, 0, 4, -12), ['#c7e7d4', '#98d0b4', '#67a98b'], 1)
  s.t(h(0, -42, 16, -36, 21, -20, 17, -8, 6, -5, -4, -2, -15, -7, -21, -20, -16, -36), [ton(f, 0.11), f, ton(f, -0.09)], 1, 1.3)
  s.l(-9, -29, 5.5, 3, -40, 0.55)
  ;[[-4, -18, '#fff'], [9, -25, ZLATA], [2, -33, '#7cc4e8'], [12, -14, '#fff'], [-12, -14, ZLATA]].forEach(([x, y, g], i) => s.u(x as number, y as number, i * 61, 1, () => void s.f(ob(-2.6, -0.9, 5.2, 1.8, 0.9), g as string)))
  s.t(el(3, -44, 5.4), ['#ff8d84', '#dc3c46', '#9e1f38'], 1).l(1.3, -46, 1.5, 1, -30, 0.9)
}
function sisky(s: Pero, f: string): void {
  const kruh = (r: number, vn: number, y: number, f2: readonly string[], sila: number, vlna: boolean) => {
    const b: number[] = []
    for (let i = 0; i < 20; i++) b.push(Math.cos((i / 20) * 6.2832) * (r + (vlna && i % 2 ? -2.4 : vlna ? 1.2 : 0)), y + Math.sin((i / 20) * 6.2832) * (r + (vlna && i % 2 ? -2.4 : vlna ? 1.2 : 0)))
    const p = new Path2D(h(...b))
    const q = new Path2D(el(0, y, vn))
    s.c.save()
    const von = new Path2D()
    von.addPath(p)
    von.addPath(q)
    s.c.clip(von, 'evenodd')
    s.t(h(...b), f2, sila)
    s.c.restore()
  }
  kruh(45, 14, 0, ['#f0c088', '#d99a58', '#ab6c36'], 1, false)
  kruh(41, 16.5, -0.6, [ton(f, 0.11), f, ton(f, -0.09)], 1, true)
  s.s(ci(-15, 4, -9, 12.500, 0, 15, 9, 12.500, 15, 4), ton(f, 0.14), 1.6, 0.6)
  const r = nahodaZo(8)
  const F = ['#ffffff', ZLATA, '#7cc4e8', '#8fd08a', '#fff3a8']
  for (let i = 0; i < 24; i++) {
    const [x, y] = os(i * 15 + r() * 8, 21 + ((i * 7) % 3) * 6 + r() * 3)
    s.u(x, y, r() * 180, 1, () => void s.f(ob(-2.7, -0.95, 5.4, 1.9, 0.95), F[i % 5]!))
  }
  s.l(-25, -24, 9, 3.2, -45, 0.5)
}
function citron(s: Pero): void {
  s.u(5, 4, -16, 1, () => {
    s.t('M-42 2C-38 -4 -36 -6 -32 -14C-22 -32 18 -34 30 -14C34 -7 38 -6 42 -1C40 5 36 6 32 12C18 32 -22 32 -32 14C-35 8 -38 7 -42 2Z', ['#fff09a', '#fbd63c', '#dba21e'], 1)
    for (const [x, y] of [[-14, -14], [-2, -18], [10, -15], [-22, -4], [20, -6], [-8, 15], [6, 18], [18, 10], [-20, 9], [0, -4], [-10, 3], [12, 2]] as const) s.f(el(x, y, 0.9), '#dba21e', 0.55)
    s.l(-15, -14, 9, 3.4, -18, 0.55)
  })
  list(s, 30, -18, 20, 26, 8, LIST, 0.6)
  s.u(-20, 24, 0, 1, () => {
    s.t(el(0, 0, 20), ['#ffe867', '#f7cb33', '#d99e1c'], 1, 1.3).f(el(0, 0, 17.2), '#fffbe6').f(el(0, 0, 15.6), '#ffe97d', 0.5)
    kolo(8, (u) => void s.t(lu(u, 2.5, 15, 4.9, 0, 0.6), ['#ffee8c', '#ffdb4a', '#f0b92c'], 0.7, 0))
  })
}

// ── Počasie ──
const OBLAK = 'M-32 24C-46 24 -48 6 -36 2C-38 -12 -22 -20 -14 -12C-10 -30 18 -32 22 -12C34 -16 44 -4 38 6C48 10 46 24 34 24Z'
const oblak = (s: Pero) => s.t(OBLAK, ['#ffffff', '#f3f8fe', '#c3d5ea'], 1, 1.1).l(-4, -14, 9, 4, -14, 0.9)
const tvar = (s: Pero, x: number, y: number, v = 1) => s.u(x, y, 0, v, () => {
  s.z(() => void s.o(9, 0, 3.3))
  s.s(ci(-4, 7, 0, 10, 4, 7), '#4b3148', 1.6)
  lica(s, 16, 6, 6)
})
function slnko(s: Pero, f: string): void {
  kolo(12, (u, i) => s.t(lu(u, 24, i % 2 ? 41 : 49, 5.6, 0.5, 4.6), [ton(f, 0.1), ton(f, 0.01), ton(f, -0.07)], 1))
  s.t(el(0, 0, 29), [ton(f, 0.11), ton(f, 0.03), ton(f, -0.08)], 1, 1)
  s.l(-11, -16, 7, 3.4, -34, 0.55)
  tvar(s, 0, -1)
}
function oblacik(s: Pero): void {
  s.u(0, 2, 0, 1, () => void oblak(s))
  tvar(s, 0, 7)
}
function duha(s: Pero): void {
  ;['#ee6b73', '#f79a4e', '#f7cd4b', '#83c878', '#69b6e2', '#a98ae0'].forEach((f, i) => {
    const r = 44 - i * 5.2
    const d = `M${-r} 24C${-r} ${24 - r * 1.33} ${r} ${24 - r * 1.33} ${r} 24`
    s.s(d, ton(f, -0.05), 5.8).s(d, f, 4.9)
  })
  for (const q of [-1, 1]) s.u(q * 30, 25, 0, 0.46, () => void oblak(s))
}
function mesiac(s: Pero, f: string): void {
  s.t('M12 -47C-18 -46 -40 -24 -39 4C-38 32 -14 49 12 45C25 43 36 35 42 24C26 30 6 26 -3 10C-13 -9 -6 -34 12 -47Z', [ton(f, 0.11), f, ton(f, -0.1)], 1)
  s.f(el(-24, 14, 4.4), ton(f, -0.06), 0.7).f(el(-14, 30, 3), ton(f, -0.06), 0.7).f(el(-25, -8, 2.6), ton(f, -0.06), 0.7)
  s.s(ci(-15, 3, -11, 6, -7, 4), '#4b3148', 1.7).s(ci(-9, 17, -5, 20, 0, 18.500), '#4b3148', 1.7).ma(-17, 14, 7, '#ff8c6a', 0.5)
  for (const [x, y, v, u] of [[24, -14, 12, 8], [38, -36, 7, -8], [36, 6, 6, 14]] as const) s.t(hv(x, y, 5, v, v * 0.45, u), [ton(f, 0.14), ton(f, 0.03), ton(f, -0.08)], 1)
}
function dazdnik(s: Pero, f: string): void {
  s.st(ci(0, -38, 0, 34), '#8a6244', 2.8)
  s.s(ci(0, 32, 1, 43, 9, 46, 15, 42, 15, 37), '#6c4730', 4.8).s(ci(0, 32, 1, 43, 9, 46, 15, 42, 15, 37), '#a9774e', 2.8)
  s.t(ob(-1.8, -47, 3.6, 11, 1.6), ['#d9a066', '#8a6244'], 0.8)
  const D = 'M-47 6C-44 -24 -24 -38 0 -38C24 -38 44 -24 47 6C42 0 34 0 30.500 6C26 -1 19 -1 15.500 6C11 -1 4 -1 0 6C-4 -1 -11 -1 -15.500 6C-19 -1 -26 -1 -30.500 6C-34 0 -42 0 -47 6Z'
  s.t(D, [ton(f, 0.08), f, ton(f, -0.1)], 1)
  s.v(D, () => {
    s.f('M-30.500 8C-28 -18 -14 -34 0 -38C-7 -30 -14 -12 -15.500 8Z', ton(f, 0.14), 0.75).f('M15.500 8C14 -12 7 -30 0 -38C14 -34 28 -18 30.500 8Z', ton(f, 0.14), 0.75)
    for (const x of [-30.5, -15.5, 0, 15.5, 30.5]) s.s(ci(0, -38, x * 0.86, -18, x, 8), ton(f, -0.16), 0.9, 0.6)
  })
  s.l(-20, -24, 8, 3, -36, 0.45)
  for (const [x, y] of [[-34, 22], [30, 30], [-20, 36], [42, 21], [-44, 38]] as const) s.t(`M${x} ${y - 7}C${x + 5.500} ${y} ${x + 4} ${y + 5.500} ${x} ${y + 5.500}C${x - 4} ${y + 5.500} ${x - 5.500} ${y} ${x} ${y - 7}Z`, ['#bfe2f8', '#7cbde6', '#4f93c6'], 1)
}
function vietor(s: Pero): void {
  // Oblak s dažďom a slnkom.
  s.u(-16, -17, 0, 0.62, () => slnko(s, ZLATA))
  s.u(5, 4, 0, 0.86, () => void oblak(s))
  for (const [x, y] of [[-20, 36], [-5, 41], [10, 36], [25, 41]] as const) s.t(`M${x + 2} ${y - 8}C${x + 5} ${y} ${x + 3} ${y + 5} ${x - 0.500} ${y + 5}C${x - 4} ${y + 5} ${x - 5} ${y} ${x + 2} ${y - 8}Z`, ['#bfe2f8', '#7cbde6', '#4f93c6'], 1)
}

// ── Papierové pásky (priesvitné, s potrhanými koncami) ──
const PASKA_V = 11
export type VzorPasky = 'hladka' | 'bodky' | 'pasiky' | 'kocky' | 'kvietky' | 'srdiecka'
const paska = (vzor: VzorPasky) => (s: Pero, f: string) => {
  const r = nahodaZo(vzor.length)
  const [hore, dole]: [number[], number[]] = [[], []]
  for (let y = -PASKA_V; y <= PASKA_V; y += PASKA_V / 4) {
    hore.push(49 - (r() < 0.5 ? 0 : 2.4) - r(), y)
    dole.unshift(-49 + (r() < 0.5 ? 0 : 2.4) + r(), y)
  }
  // Kraje idú po poradí, aby sa čiara nekrížila.
  const lavy: number[] = []
  for (let i = 0; i < dole.length; i += 2) lavy.push(dole[i]!, dole[i + 1]!)
  const d = m(...hore, ...lavy)
  const { c } = s
  c.save()
  c.globalAlpha = 0.9
  s.f(d, [ton(f, 0.05), f, ton(f, -0.03)])
  c.restore()
  s.v(d, () => {
    const b = ton(f, 0.2)
    if (vzor === 'bodky') for (let x = -48, i = 0; x < 50; x += 6.5, i++) for (const y of [-7.5, 0, 7.5]) s.f(el(x + (y ? 0 : 3.25), y, 1.75), b, 0.95)
    if (vzor === 'pasiky') for (let x = -66; x < 60; x += 9) s.f(m(x, 12, x + 4.5, 12, x + 17, -12, x + 12.5, -12), b, 0.9)
    if (vzor === 'kocky') {
      for (let x = -50; x < 50; x += 11) s.f(ob(x, -12, 5.5, 24), b, 0.55)
      for (const y of [-11, 0]) s.f(ob(-50, y, 100, 5.5), b, 0.55)
    }
    if (vzor === 'kvietky') for (let x = -42, i = 0; x < 50; x += 14, i++) s.u(x, i % 2 ? 4 : -4, i * 20, 0.13, () => void (kolo(5, (u) => s.f(el(...os(u, 27), 20), b)), s.f(el(0, 0, 15), ZLATA)))
    if (vzor === 'srdiecka') for (let x = -43, i = 0; x < 50; x += 11.5, i++) s.u(x, i % 2 ? 3.5 : -3.5, i % 2 ? 12 : -12, 0.1, () => void s.f(SRDCE, b))
    // Svetlo pozdĺž pásky a pár záhybov.
    s.f(ob(-50, -PASKA_V, 100, 3.4), '#ffffff', 0.22).f(ob(-50, PASKA_V - 2.6, 100, 2.6), ton(f, -0.25), 0.12)
    for (const x of [-27, 9, 33]) s.s(ci(x, -11, x + 2, 0, x + 1, 11), '#ffffff', 0.6, 0.3)
  })
}

// ── Pečiatky a známky ──
const ZNAK: Readonly<Record<'srdce' | 'kvet' | 'labka' | 'hviezda', (s: Pero, f: string) => void>> = {
  srdce: (s, f) => void s.u(0, 2, 0, 0.44, () => void s.f(SRDCE, f)),
  hviezda: (s, f) => void s.f(hv(0, 1, 5, 23, 9.6), f),
  labka: (s, f) => {
    s.f(h(0, 1, 10, 7, 13, 16, 5, 19, 0, 17, -5, 19, -13, 16, -10, 7), f)
    s.z(() => void s.f(el(6, -9, 4.6, 6.6, 8), f).f(el(16.5, -1, 4.2, 6, 26), f))
  },
  kvet: (s, f) => {
    kolo(8, (u) => s.f(lu(u, 7, 23, 6.6, 0.15, 2.6), f))
    s.f(el(0, 0, 4.4), f)
  },
}
/** Odtlačok gumovej pečiatky: farba je miestami slabšia, ako na papieri. */
const peciatka = (znak: keyof typeof ZNAK) => (s: Pero, f: string) => {
  const { c } = s
  c.save()
  s.u(0, 0, -9, 1, () => {
    s.s(el(0, 0, 45), f, 2.6).s(el(0, 0, 39.5), f, 1)
    kolo(24, (u, i) => void s.f(i % 2 ? el(...os(u, 34.5), 1.1) : hv(...os(u, 34.5), 4, 2.9, 1.1, u), f))
    s.s(el(0, 0, 29.5), f, 1)
    ZNAK[znak](s, f)
  })
  c.restore()
  const r = nahodaZo(znak.length * 7)
  c.save()
  c.globalCompositeOperation = 'destination-out'
  s.f(ob(-50, -50, 100, 100), '#000000', 0.12)
  for (let i = 0; i < 150; i++) s.f(el(r() * 96 - 48, r() * 96 - 48, 0.3 + r() * 0.95, 0.3 + r() * 0.7, r() * 180), '#000000', 0.25 + r() * 0.5)
  c.restore()
}
function postova(s: Pero, f: string): void {
  const { c } = s
  c.save()
  s.u(-15, 0, -8, 1, () => {
    s.s(el(0, 0, 32), f, 2).s(el(0, 0, 21), f, 1.2)
    kolo(36, (u, i) => i % 3 !== 1 && s.s(ci(...os(u, 24.5), ...os(u, 28.5)), f, 1.3))
    s.u(0, 0, 0, 0.56, () => ZNAK.srdce(s, f))
  })
  for (let i = 0; i < 5; i++) {
    const y = -19 + i * 8.5
    const x = 17 - Math.abs(i - 2) ** 2 * 1.2
    s.s(ci(x, y, x + 5.5, y - 3.2, x + 11, y, x + 16.5, y + 3.2, x + 22, y, x + 27, y - 2.6, 48, y - 0.5), f, 1.9)
  }
  c.restore()
  const r = nahodaZo(23)
  c.save()
  c.globalCompositeOperation = 'destination-out'
  s.f(ob(-50, -50, 100, 100), '#000000', 0.12)
  for (let i = 0; i < 130; i++) s.f(el(r() * 98 - 49, r() * 70 - 35, 0.3 + r() * 0.9, 0.3 + r() * 0.7, r() * 180), '#000000', 0.25 + r() * 0.5)
  c.restore()
}
const ZN = { w: 36, v: 44 }
/** Zúbkovaný okraj známky so stredom v nule. */
export function zubky(w: number, v: number, krok: number, r: number): string {
  const [nx, ny] = [Math.round((2 * w) / krok), Math.round((2 * v) / krok)]
  const [kx, ky, k] = [(2 * w) / nx, (2 * v) / ny, 0.5523]
  let d = `M${-w} ${-v}`
  const strana = (n: number, x: number, y: number, dx: number, dy: number, vx: number, vy: number, kr: number) => {
    for (let i = 0; i < n; i++) {
      const [a, b] = [x + dx * (i * kr + kr / 2 - r), y + dy * (i * kr + kr / 2 - r)]
      const t = (p: number, q: number) => `${(a + dx * p + vx * q).toFixed(2)} ${(b + dy * p + vy * q).toFixed(2)}`
      d += `L${t(0, 0)}C${t(0, r * k * 2 * 0.5)} ${t(r * (1 - k), r)} ${t(r, r)}C${t(r * (1 + k), r)} ${t(2 * r, r * k)} ${t(2 * r, 0)}`
    }
  }
  strana(nx, -w, -v, 1, 0, 0, 1, kx)
  strana(ny, w, -v, 0, 1, -1, 0, ky)
  strana(nx, w, v, -1, 0, 0, -1, kx)
  strana(ny, -w, v, 0, -1, 1, 0, ky)
  return d + 'Z'
}
const znamka = (pozadie: readonly string[], obraz: (s: Pero) => void) => (s: Pero) => {
  s.t(zubky(ZN.w, ZN.v, 8, 2.5), ['#ffffff', '#fdfaf4', '#eee6da'], 0.5, 0)
  const d = ob(-28.5, -36.5, 57, 73, 1.5)
  s.f(d, pozadie)
  s.v(d, () => obraz(s))
  s.s(d, '#00000022', 0.6)
}

const mensie = (k: (s: Pero, f: string) => void) => (s: Pero, f: string) => void s.u(0, 0, 0, 0.94, () => k(s, f))
const K = <T extends keyof typeof KVETY>(id: T, v = 1): Druh => ({ sk: 'kvety', kresli: KVETY[id].kresli, farba: KVETY[id].farba, v })
const V = <T extends keyof typeof VETVICKY>(id: T, v = 1): Druh => ({ sk: 'kvety', kresli: VETVICKY[id].kresli, farba: VETVICKY[id].farba, v })

export const NALEPKY = {
  ruza: K('ruza'),
  pivonka: K('pivonka'),
  slnecnica: K('slnecnica', 1.1),
  tulipan: { sk: 'kvety', farba: '#ef6a6f', v: 1.25, kresli: (s, f) => kvetNaStonke(s, () => void s.u(0, -17, 0, 0.72, () => KVETY.tulipan.kresli(s, f))) },
  margareta: K('margareta'),
  mak: K('mak'),
  nevadza: K('nevadza'),
  sasanka: K('sasanka'),
  georgina: K('georgina'),
  hortenzia: K('hortenzia'),
  ceresna: K('ceresna', 0.9),
  narcis: K('narcis'),
  konvalinka: { sk: 'kvety', kresli: konvalinka, v: 1.2 },
  levandula: V('levandula', 1.2),
  eukalypt: V('eukalypt', 1.2),
  jarny: V('jarny', 1.2),
  paprad: V('paprad', 1.2),
  stvorlistok: { sk: 'kvety', kresli: stvorlistok, farba: '#69b25f' },
  javor: { sk: 'kvety', kresli: javor, farba: '#e8743b' },

  macka: { sk: 'zvieratka', kresli: macka, farba: '#f2a65a' },
  pes: { sk: 'zvieratka', kresli: pes, farba: '#b5794c' },
  zajac: { sk: 'zvieratka', kresli: zajac, farba: '#f1e7e0' },
  medved: { sk: 'zvieratka', kresli: medved, farba: '#b98258' },
  liska: { sk: 'zvieratka', kresli: liska, farba: '#ef8440' },
  jezko: { sk: 'zvieratka', kresli: jezko, farba: '#8d6a55' },
  vtacik: { sk: 'zvieratka', kresli: vtacik, farba: '#5fa9dc' },
  motyl: { sk: 'zvieratka', kresli: motyl, farba: '#f0944d' },
  lienka: { sk: 'zvieratka', kresli: lienka, farba: '#e2453c', v: 0.8 },
  vcielka: { sk: 'zvieratka', kresli: vcielka, v: 0.85 },

  torta: { sk: 'oslava', kresli: mensie(torta), farba: '#f48fa8', v: 1.5 },
  mafin: { sk: 'oslava', kresli: mafin, farba: '#a5dccb', v: 1.1 },
  balon: { sk: 'oslava', kresli: balon, farba: '#ee6f7d', v: 1.2 },
  balony: { sk: 'oslava', kresli: balony, farba: '#ee6f7d', v: 1.6 },
  darcek: { sk: 'oslava', kresli: darcek, farba: '#62b3c9', v: 1.2 },
  vlajocky: { sk: 'oslava', kresli: mensie(vlajocky), v: 1.8 },
  ciapka: { sk: 'oslava', kresli: ciapka, farba: '#8f84e0' },
  konfety: { sk: 'oslava', kresli: prskavka, farba: '#8f84e0', v: 1.2 },
  pripitok: { sk: 'oslava', kresli: prihlas, farba: '#f6cf6a', v: 1.2 },

  vlocka: { sk: 'zima', kresli: vlocka, farba: '#9ccbee' },
  snehuliak: { sk: 'zima', kresli: snehuliak, farba: '#dd4a52', v: 1.4 },
  stromcek: { sk: 'zima', kresli: stromcek, farba: '#3f8a5c', v: 1.5 },
  gula: { sk: 'zima', kresli: gula, farba: '#cf3a48' },
  zvoncek: { sk: 'zima', kresli: zvoncek, farba: '#efb640' },
  pernik: { sk: 'zima', kresli: pernik },
  cezmina: { sk: 'zima', kresli: VETVICKY.cezmina.kresli, farba: VETVICKY.cezmina.farba },
  vianocna: { sk: 'zima', kresli: KVETY.vianocna.kresli, farba: KVETY.vianocna.farba },
  cecina: { sk: 'zima', kresli: VETVICKY.cecina.kresli, farba: VETVICKY.cecina.farba, v: 1.3 },
  rukavica: { sk: 'zima', kresli: rukavica, farba: '#dd4a52' },
  sviecka: { sk: 'zima', kresli: adventna, farba: '#c8313f', v: 1.3 },
  kakao: { sk: 'zima', kresli: kakao, farba: '#dd4a52', v: 1.1 },

  vajicko: { sk: 'jar', kresli: vajicko, farba: '#e8637c' },
  kraslica: { sk: 'jar', kresli: kraslica, farba: '#d8434f' },
  kuriatko: { sk: 'jar', kresli: kuriatko, farba: '#fbd04b' },
  baranok: { sk: 'jar', kresli: baranok, v: 1.2 },
  kosik: { sk: 'jar', kresli: kosik, farba: '#ee7f93', v: 1.5 },
  bahniatka: { sk: 'jar', kresli: VETVICKY.bahniatka.kresli, farba: VETVICKY.bahniatka.farba, v: 1.4 },
  snezienka: { sk: 'jar', kresli: snezienka, v: 1.3 },

  srdce: { sk: 'srdcia', farba: '#e9546b', v: 0.8, kresli: (s, f) => void srdce(s, 0, 0, 50, f) },
  srdcia: { sk: 'srdcia', kresli: srdcia, farba: '#ee6f86' },
  naplast: { sk: 'srdcia', kresli: srdceNaplast, farba: '#ee6f86' },
  duhove: { sk: 'srdcia', kresli: duhoveSrdce },
  hviezda: { sk: 'srdcia', kresli: hviezda, farba: '#f8c33f' },
  hviezdicky: { sk: 'srdcia', kresli: hviezdicky, farba: '#f8c33f' },
  iskra: { sk: 'srdcia', kresli: iskra, farba: '#f6c750' },

  caj: { sk: 'jedlo', kresli: caj, farba: '#7fc0d8', v: 1.2 },
  jahoda: { sk: 'jedlo', kresli: jahoda, farba: '#e63e4a', v: 0.9 },
  ceresne: { sk: 'jedlo', kresli: ceresne, farba: '#d52c42', v: 0.9 },
  citron: { sk: 'jedlo', kresli: citron },
  zmrzlina: { sk: 'jedlo', kresli: zmrzlina, farba: '#f6a3b8', v: 1.1 },
  siska: { sk: 'jedlo', kresli: sisky, farba: '#f59bb4' },

  slnko: { sk: 'pocasie', kresli: slnko, farba: '#fbc73c', v: 1.1 },
  oblacik: { sk: 'pocasie', kresli: oblacik },
  duha: { sk: 'pocasie', kresli: mensie(duha), v: 1.5 },
  mesiac: { sk: 'pocasie', kresli: mesiac, farba: '#fbd062' },
  dazdnik: { sk: 'pocasie', kresli: dazdnik, farba: '#8f84e0', v: 1.2 },
  prehanka: { sk: 'pocasie', kresli: vietor, v: 1.1 },

  paskaHladka: { sk: 'pasky', kresli: paska('hladka'), farba: '#f4b6a5', bezOkraja: 'paska', vyska: 13, v: 1.5 },
  paskaBodky: { sk: 'pasky', kresli: paska('bodky'), farba: '#f29bb0', bezOkraja: 'paska', vyska: 13, v: 1.5 },
  paskaPasiky: { sk: 'pasky', kresli: paska('pasiky'), farba: '#86c5d6', bezOkraja: 'paska', vyska: 13, v: 1.5 },
  paskaKocky: { sk: 'pasky', kresli: paska('kocky'), farba: '#9cc38a', bezOkraja: 'paska', vyska: 13, v: 1.5 },
  paskaKvietky: { sk: 'pasky', kresli: paska('kvietky'), farba: '#b9a5e2', bezOkraja: 'paska', vyska: 13, v: 1.5 },
  paskaSrdiecka: { sk: 'pasky', kresli: paska('srdiecka'), farba: '#ee8290', bezOkraja: 'paska', vyska: 13, v: 1.5 },

  pecat: { sk: 'peciatky', kresli: pecat, farba: '#b8313f', v: 0.9 },
  znamkaKvet: { sk: 'peciatky', kresli: znamka(['#d7ecef', '#bfe0e2'], (s) => void (list(s, 0, 30, -40, 30, 8), list(s, 0, 30, 40, 30, 8), s.st(ci(0, 40, 0, 4), '#74a25c', 3).u(0, -6, 0, 0.44, () => KVETY.georgina.kresli(s, '#e8637c')))) },
  znamkaVtacik: { sk: 'peciatky', kresli: znamka(['#fde7c6', '#f8cf9c'], (s) => void (s.st(ci(-30, 27, 0, 24, 32, 14), '#8a6244', 3), list(s, 14, 20, 30, 14, 4.5), list(s, -18, 26, 150, 13, 4.5), s.u(0, -2, 0, 0.52, () => vtacik(s, '#5fa9dc')))) },
  znamkaHory: { sk: 'peciatky', kresli: znamka(['#a9d5ee', '#fbe3c8'], (s) => void (s.f(el(14, -18, 8), '#fff3c9'), s.t(m(-40, 20, -14, -18, 4, 8, 16, -6, 42, 24), ['#a9b9dc', '#7f92c2', '#5f73a8'], 0.7), s.f(m(-14, -18, -21, -8, -16, -9, -13, -5, -9, -10, -7.6, -8.6), '#ffffff'), s.f(m(16, -6, 11, 0, 15, -0.5, 18, 3, 21.6, -0.4), '#ffffff'), s.t(h(-40, 14, -14, 8, 10, 18, 40, 10, 44, 50, -44, 50), ['#a5cf86', '#78b06a', '#54905a'], 0.6), s.t(h(-44, 28, -10, 22, 20, 30, 44, 24, 44, 50, -44, 50), ['#8cc07a', '#5f9f63', '#427f52'], 0.6))) },
  postova: { sk: 'peciatky', kresli: postova, farba: '#3b4a86', bezOkraja: 'farba', vyska: 36, v: 1.3 },
  peciatkaSrdce: { sk: 'peciatky', kresli: peciatka('srdce'), farba: '#c9364c', bezOkraja: 'farba' },
  peciatkaKvet: { sk: 'peciatky', kresli: peciatka('kvet'), farba: '#7a4fa8', bezOkraja: 'farba' },
  peciatkaLabka: { sk: 'peciatky', kresli: peciatka('labka'), farba: '#3b4a86', bezOkraja: 'farba' },
  peciatkaHviezda: { sk: 'peciatky', kresli: peciatka('hviezda'), farba: '#2f7d5b', bezOkraja: 'farba' },
} as const satisfies Record<string, Druh>
export type IdNalepky = keyof typeof NALEPKY
export const MENA_NALEPIEK = Object.keys(NALEPKY) as readonly IdNalepky[]
export const druhNalepky = (id: IdNalepky): Druh => NALEPKY[id]
export const vSkupine = (sk: Skupina): readonly IdNalepky[] => MENA_NALEPIEK.filter((n) => NALEPKY[n].sk === sk)
