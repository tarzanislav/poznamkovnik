// SPDX-License-Identifier: MPL-2.0
// Vták na mieru: jednoduchý hnedosivý vták, ktorému sa dá nasadiť ľubovoľný zobák a nohy. Z časti sú aj obrázky na tlačidlách.

import type { Nacrt } from './druhy'
import { type K, type Noha, noha, oko, type Zobak, zobak } from './stetec'
import type { NohyUlohy, ZobakUlohy } from './vtaky'

const ZOBAKY: Readonly<Record<ZobakUlohy, Omit<Zobak, 'a'>>> = {
  dyka: { t: 'dyka', d: 50, v: 12, f: '#eeb23a', u: -3 },
  dlato: { t: 'dlato', d: 32, v: 13, f: '#5b5e6a' },
  plochy: { t: 'plochy', d: 34, v: 17, f: '#ecc53e', u: -6 },
  hak: { t: 'hak', d: 25, v: 20, f: '#4a4a52', hrot: '#1f1f25', koza: '#f2c02f' },
  kuzel: { t: 'kuzel', d: 19, v: 17, f: '#b0937a' },
  kratky: { t: 'kratky', d: 11, v: 9, f: '#3a3438' },
}
const dve = (a: Noha, posun = 20): Noha[] => [{ ...a, a: [a.a[0] + posun, a.a[1]], ...(a.z ? { z: [a.z[0] + posun, a.z[1]] as const } : {}), b: [a.b[0] + posun, a.b[1] - 1], vzadu: true }, a]
const NOHY: Readonly<Record<NohyUlohy, readonly Noha[]>> = {
  brod: dve({ t: 'brod', a: [112, 132], z: [114, 172], b: [106, 218], s: 3.4, f: '#c98a4a' }, 18),
  splh: dve({ t: 'splh', a: [112, 132], z: [106, 148], b: [102, 162], s: 4, f: '#8a8478' }, 32),
  plav: dve({ t: 'plav', a: [112, 132], z: [115, 152], b: [113, 172], s: 4.8, f: '#f07f2c' }, 26),
  pazur: dve({ t: 'pazur', a: [114, 130], b: [110, 170], s: 6, f: '#f2bd2f', stehno: ['#8a7460', 14] }, 28),
  konar: dve({ t: 'konar', a: [114, 132], z: [118, 156], b: [109, 176], s: 3.8, f: '#b58a72' }, 18),
  mala: dve({ t: 'mala', a: [114, 136], z: [114, 146], b: [108, 153], s: 3.2, f: '#5a4844' }, 14),
}
export const spodok = (n: NohyUlohy): number => Math.max(...NOHY[n].map((x) => x.b[1] + x.s * (x.t === 'splh' ? 4.6 : 2.7))) + 1

export const model = (z: ZobakUlohy, n: NohyUlohy): Nacrt => ({
  telo: [[88, 88, 28], [112, 106, 33], [144, 120, 24], [166, 129, 11]],
  hlava: [[82, 62, 24], [94, 80, 25]],
  os: [98, 84],
  f: '#e8dcc8',
  fh: '#a8927a',
  polia: [{ b: [[96, 60], [128, 76], [164, 108], [182, 132], [158, 126], [126, 104], [100, 92]], f: '#8f7a64', m: 4 }, { b: [[62, 92], [86, 90], [98, 104], [82, 116], [66, 108]], f: '#cdb89c', m: 7 }],
  poliaHlavy: [{ b: [[60, 64], [76, 60], [90, 66], [86, 80], [68, 78]], f: '#eadfcb', m: 4 }],
  pierka: { n: 900, d: 7.5, s: 1.7, rozdiel: 0.16 },
  pierkaHlavy: { n: 700, d: 4.8, s: 1.25, rozdiel: 0.12 },
  chvost: { a: [160, 126], u: 20, d: 56, s: 24, f: '#7d6a56', lem: '#a8937a' },
  kridla: [{ a: [97, 78], b: [184, 134], h: 40, kryt: '#93806a', letky: '#7a6752', lem: '#c4af93', hroty: '#62523f' }],
  zobak: { ...ZOBAKY[z], a: [61, 66] },
  oci: [{ a: [74, 58], r: 4.1 }],
  nohy: NOHY[n],
  let: { d: 100, s: 44, o: 0, telo: -24 },
})

/** Obrázok na tlačidlo, 100 × 64 jednotiek. */
export function kresliZobak(k: K, z: ZobakUlohy): void {
  const s = ZOBAKY[z]
  const x = 50 + Math.min(18, s.d * 0.32)
  const g = k.createRadialGradient(x + 14, 22, 2, x + 24, 32, 30)
  g.addColorStop(0, '#cdb89c')
  g.addColorStop(1, '#8b745d')
  zobak(k, { ...s, a: [x, 34] })
  k.fillStyle = g
  k.beginPath()
  k.arc(x + 22, 32, 24, 0, 7)
  k.fill()
  oko(k, { a: [x + 13, 26], r: 4 })
}
export function kresliNohu(k: K, n: NohyUlohy): void {
  const b = NOHY[n]
  const dole = spodok(n)
  const m = 62 / (dole - 126)
  k.translate(50, 1)
  k.scale(Math.min(m, 1.16), Math.min(m, 1.16))
  k.translate(-(b[0]!.b[0] + b[1]!.b[0]) / 2 + (n === 'plav' ? 8 : 2), -126)
  for (const x of b) noha(k, x)
}
