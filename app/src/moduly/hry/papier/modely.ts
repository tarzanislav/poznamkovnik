// SPDX-License-Identifier: MPL-2.0
// Čo sa dá poskladať. Body sú v dĺžkach strany papiera; štvorec stojí na rohu so stredom v nule, list A4 má hore y = 0.

import { type Bod, type Krok, list, naRoh, type Papier, STVOREC as D } from './sklad'

export interface Model {
  readonly id: string
  readonly papier: 'stvorec' | 'a4'
  readonly kroky: readonly Krok[]
  /** Farba, ktorá modelu pristane. */
  readonly farba: number
}
export const zaciatok = (m: Model): Papier => (m.papier === 'a4' ? list() : naRoh())

const V = Math.SQRT2
const ohyb = (veta: string, z: readonly [number, number], na: readonly [number, number], co: Partial<Extract<Krok, { druh: 'ohni' }>> = {}): Krok => ({ druh: 'ohni', veta, z, na, ...co })
const OTOC: Krok = { druh: 'otoc', veta: 'otoc' }

/** Čiapka je zároveň prvá polovica loďky. */
const CIAPKA: readonly Krok[] = [
  ohyb('polDole', [0, 0], [0, V], { znacka: 'vrch' }),
  ohyb('rohStred', [-0.5, V / 2], [0, V / 2 + 0.5]),
  ohyb('druha', [0.5, V / 2], [0, V / 2 + 0.5]),
  ohyb('pasHore', [0, V], [0, 1], { vrstvy: { so: 'vrch' } }),
  OTOC,
  ohyb('pasHoreDruhy', [0, V], [0, 1], { vrstvy: { bez: 'vrch' } }),
]
/** Čiapka po otvorení: štvorec na roh so stranou 0,5 a na spodných hranách prehnuté pásy. Vnútro je rub papiera. */
function otvorenaCiapka(y: number, a: number, pas: number): Papier {
  const obrys: readonly Bod[] = [[0, y], [a, y + a], [0, y + 2 * a], [-a, y + a]]
  const q = pas * D
  const pasy: readonly (readonly Bod[])[] = [[[-a, y + a], [0, y + 2 * a], [0, y + 2 * a - 2 * q], [-a + q, y + a - q]], [[a, y + a], [0, y + 2 * a], [0, y + 2 * a - 2 * q], [a - q, y + a - q]]]
  return [...pasy.map((p) => ({ p, lic: true })), { p: obrys, lic: false }, { p: obrys, lic: true, znacka: 'predok' }, ...pasy.map((p) => ({ p, lic: false, znacka: 'predok' }))]
}
const maly = (y: number, a: number): Papier => [{ p: [[0, y], [a, y + a], [0, y + 2 * a], [-a, y + a]], lic: false }]
const [A1, A2] = [0.5 * D, 0.25]
const Y = V / 2

export const MODELY: readonly Model[] = [
  {
    id: 'tulipan',
    papier: 'stvorec',
    farba: 11,
    kroky: [ohyb('polHore', [0, D], [0, -D]), ohyb('lupen', [D, 0], [0.33, -0.58]), ohyb('druha', [-D, 0], [-0.33, -0.58])],
  },
  {
    id: 'psik',
    papier: 'stvorec',
    farba: 27,
    kroky: [ohyb('polDoleRoh', [0, -D], [0, D]), ohyb('ucho', [-D, 0], [-0.47, 0.4]), ohyb('druha', [D, 0], [0.47, 0.4]), ohyb('bradaVzad', [0, D], [0, 0.4], { dozadu: true })],
  },
  {
    id: 'macka',
    papier: 'stvorec',
    farba: 26,
    kroky: [ohyb('polHore', [0, D], [0, -D]), ohyb('spickaDole', [0, -D], [0, D - 0.9]), ohyb('uskoHore', [-D, 0], [-0.38, -0.5963]), ohyb('druha', [D, 0], [0.38, -0.5963]), OTOC],
  },
  {
    id: 'obalka',
    papier: 'stvorec',
    farba: 8,
    kroky: [ohyb('bokStred', [-D, 0], [0, 0]), ohyb('druha', [D, 0], [0, 0]), ohyb('spodokHore', [0, D], [0, -0.08]), ohyb('vrchDole', [0, -D], [0, 0.12])],
  },
  {
    id: 'poharik',
    papier: 'stvorec',
    farba: 7,
    kroky: [
      ohyb('polHore', [0, D], [0, -D]),
      ohyb('rohOproti', [D, 0], [-(D - (V - 1)), -(V - 1)]),
      ohyb('druha', [-D, 0], [D - (V - 1), -(V - 1)]),
      ohyb('spickaDopredu', [0, -D], [0, -2 * (V - 1) + D], { vrstvy: [1] }),
      ohyb('spickaDozadu', [0, -D], [0, -2 * (V - 1) + D], { vrstvy: [0], dozadu: true }),
    ],
  },
  {
    id: 'srdce',
    papier: 'stvorec',
    farba: 1,
    kroky: [
      ohyb('vrchStred', [0, -D], [0, 0]),
      ohyb('spodokVrch', [0, D], [0, -D / 2]),
      ohyb('bokHore', [D, 0], [D / 4, -0.75 * D]),
      ohyb('druha', [-D, 0], [-D / 4, -0.75 * D]),
      ohyb('spickyVzad', [D / 4, -0.75 * D], [D / 4, -0.42 * D], { dozadu: true }),
      ohyb('oblukBok', [D / 2, -D / 2], [0.36 * D, -0.36 * D], { dozadu: true }),
      ohyb('druha', [-D / 2, -D / 2], [-0.36 * D, -0.36 * D], { dozadu: true }),
    ],
  },
  {
    id: 'lietadlo',
    papier: 'a4',
    farba: 6,
    kroky: [
      ohyb('rohStred', [-0.5, 0], [0, 0.5]),
      ohyb('druha', [0.5, 0], [0, 0.5]),
      ohyb('okrajStred', [-0.5, 0.5], [0, D]),
      ohyb('druha', [0.5, 0.5], [0, D]),
      ohyb('polVlavo', [0.5, V], [-0.5, V], { znacka: 'kridlo' }),
      ohyb('kridlo', [-0.5, V], [0.2, V], { vrstvy: { so: 'kridlo' } }),
      ohyb('kridloDruhe', [-0.5, V], [0.2, V], { vrstvy: { bez: 'kridlo' }, dozadu: true }),
    ],
  },
  { id: 'ciapka', papier: 'a4', farba: 4, kroky: CIAPKA },
  {
    id: 'lodka',
    papier: 'a4',
    farba: 2,
    kroky: [
      ...CIAPKA,
      { druh: 'otvor', veta: 'otvorCiapku', tah: 'dnu', obrys: [[0, Y], [A1, Y + A1], [0, Y + 2 * A1], [-A1, Y + A1]], papier: otvorenaCiapka(Y, A1, V - 1.2071) },
      ohyb('predokHore', [0, Y + 2 * A1], [0, Y], { vrstvy: { so: 'predok' } }),
      OTOC,
      ohyb('zadokHore', [0, Y + 2 * A1], [0, Y], { vrstvy: { bez: 'predok' } }),
      { druh: 'otvor', veta: 'otvorZnova', tah: 'dnu', obrys: [[0, Y], [A2, Y + A2], [0, Y + 2 * A2], [-A2, Y + A2]], papier: maly(Y, A2) },
      {
        druh: 'otvor',
        veta: 'roztiahni',
        tah: 'von',
        obrys: [[0, Y], [0.5, Y + A2], [0.25, Y + 2 * A2], [-0.25, Y + 2 * A2], [-0.5, Y + A2]],
        papier: [
          { p: [[-0.5, Y + A2], [0.5, Y + A2], [0.25, Y + 2 * A2], [-0.25, Y + 2 * A2]], lic: false },
          { p: [[0, Y], [A2, Y + A2], [-A2, Y + A2]], lic: true },
          { p: [[-0.5, Y + A2], [0, Y + A2 + 0.03], [0.5, Y + A2], [0.25, Y + 2 * A2], [-0.25, Y + 2 * A2]], lic: false },
        ],
      },
    ],
  },
]
export const najdiModel = (id: string): Model | undefined => MODELY.find((m) => m.id === id)
