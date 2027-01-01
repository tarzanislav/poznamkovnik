// SPDX-License-Identifier: MPL-2.0
// Dvadsať strojov. Každý má overené riešenie (test/hry-dielna.test.ts ho prehrá) a bez súčiastok sa vyriešiť nedá. Kto zmení
// fyziku alebo rozmery, musí prejsť skúškami: riešenia platia len pre tú, s ktorou vznikli.

import type { Druh, Pevna, Scena, Suciastka } from './logika'
import type { Policka } from './stroj'

export interface Level {
  readonly scena: Scena
  readonly riesenie: readonly Suciastka[]
  /** Čo je v poličke navyše okrem súčiastok riešenia. */
  readonly navyse?: Policka
  /** Súčiastka, ktorú level ukazuje prvý raz; hra k nej dá radu. */
  readonly novy?: Druh
}

const s = (druh: Druh, x: number, y: number, uhol = 0, okruh?: number): Pevna => ({ druh, x, y, uhol, ...(okruh === undefined ? {} : { okruh }) })
const r = (...suciastky: readonly (readonly [druh: Druh, x: number, y: number, uhol: number])[]): Suciastka[] => suciastky.map(([druh, x, y, uhol]) => ({ druh, x, y, uhol }))

export const LEVELY: readonly Level[] = [
  {
    scena: { lopta: [22, 14], kosik: [66, 126] },
    riesenie: r(['rampa', 21, 56, 30]),
    novy: 'rampa',
  },
  {
    scena: { lopta: [86, 12], kosik: [14, 126], steny: [[52, 108, 5, 36]] },
    riesenie: r(['rampa', 80, 31, 150], ['rampa', 52, 66, 150]),
  },
  {
    scena: { lopta: [50, 12], kosik: [50, 126], steny: [[50, 52, 34, 4], [84, 84, 32, 4]] },
    riesenie: r(['rampa', 48, 38, 150], ['rampa', 22, 72, 45]),
  },
  {
    scena: { lopta: [20, 24], kosik: [76, 62], steny: [[76, 64, 24, 4], [48, 112, 4, 28]] },
    riesenie: r(['pruzina', 21, 106, 15]),
    novy: 'pruzina',
  },
  {
    scena: { lopta: [14, 14], kosik: [86, 48], steny: [[86, 50, 24, 4], [14, 62, 28, 4]] },
    riesenie: r(['rampa', 19, 41, 45], ['pruzina', 48, 81, 15]),
    navyse: { rampa: 1 },
  },
  {
    scena: { lopta: [16, 10], kosik: [70, 126], steny: [[44, 103, 5, 46]] },
    riesenie: r(['trampolina', 19, 111, 15]),
    novy: 'trampolina',
  },
  {
    scena: { lopta: [88, 12], kosik: [13, 86], steny: [[13, 88, 24, 4], [44, 30, 4, 60], [90, 44, 20, 4]] },
    riesenie: r(['rampa', 80, 31, 150], ['trampolina', 65, 112, 345]),
    navyse: { rampa: 1 },
  },
  {
    scena: { lopta: [20, 20], kosik: [82, 126], steny: [[22, 74, 44, 4], [0.5, 60, 3, 30]] },
    riesenie: r(['pas', 32, 58, 0]),
    novy: 'pas',
  },
  {
    scena: { lopta: [84, 14], kosik: [14, 66], steny: [[14, 68, 26, 4], [84, 58, 32, 4]] },
    riesenie: r(['pas', 84, 44, 180], ['pruzina', 42, 94, 345]),
  },
  {
    scena: { lopta: [30, 12], kosik: [80, 126], steny: [[54, 116, 5, 20]] },
    riesenie: r(['vetrak', 15, 79, 315]),
    novy: 'vetrak',
  },
  {
    scena: { lopta: [12, 14], kosik: [84, 84], steny: [[84, 86, 28, 4], [58, 110, 4, 32]] },
    riesenie: r(['rampa', 19, 43, 45], ['vetrak', 40, 105, 315]),
    navyse: { rampa: 1 },
  },
  {
    scena: { lopta: [74, 40.8], kosik: [74, 126], dvierka: [{ x: 74, y: 45, sirka: 16 }], steny: [[64, 42, 4, 10], [84, 42, 4, 10], [38, 110, 4, 32]], zavazia: [[14, 14]], pevne: [s('tlacidlo', 52, 124)] },
    riesenie: r(['rampa', 16, 74, 15]),
    novy: 'tlacidlo',
  },
  {
    scena: { lopta: [84, 40.8], kosik: [84, 126], dvierka: [{ x: 84, y: 45, sirka: 16 }], steny: [[74, 42, 4, 10], [94, 42, 4, 10], [38, 90, 68, 4]], zavazia: [[9, 30]], pevne: [s('rampa', 13, 74, 30), s('tlacidlo', 66, 86)] },
    riesenie: r(['domino', 43, 82, 0]),
    novy: 'domino',
  },
  {
    scena: { lopta: [30, 104.8], kosik: [76, 126], steny: [[30, 110, 20, 4], [56, 118, 4, 16], [50, 58, 72, 4], [84, 51, 4, 10]], zavazia: [[14, 12]], pevne: [s('vetrak', 12, 105, 0, 0), s('rampa', 20, 42, 30)] },
    riesenie: r(['domino', 51, 50, 0], ['tlacidlo', 74, 54, 0]),
    navyse: { rampa: 1 },
  },
  {
    scena: { lopta: [34, 84], kosik: [90, 126], steny: [[78, 108, 4, 36], [46, 106, 40, 4]], zavazia: [[60, 12]] },
    riesenie: r(['hojdacka', 46, 96, 180]),
    novy: 'hojdacka',
  },
  {
    scena: { lopta: [70, 88], kosik: [10, 126], steny: [[22, 108, 4, 36], [56, 114, 44, 4]], zavazia: [[84, 10]] },
    riesenie: r(['rampa', 84, 43, 165], ['hojdacka', 56, 101, 180]),
    navyse: { rampa: 1 },
  },
  {
    scena: { lopta: [80, 50.8], kosik: [80, 126], dvierka: [{ x: 80, y: 55, sirka: 16 }], steny: [[70, 52, 4, 10], [90, 52, 4, 10], [12, 40, 20, 4], [54, 30, 22, 4]], pevne: [s('tlacidlo', 32, 2, 180)] },
    riesenie: r(['balonik', 37, 109, 0]),
    novy: 'balonik',
  },
  {
    scena: { lopta: [16, 50.8], kosik: [48, 126], dvierka: [{ x: 16, y: 55, sirka: 16, okruh: 1 }], steny: [[6, 52, 4, 10], [26, 52, 4, 10], [70, 62, 44, 4], [66, 108, 4, 36]], pevne: [s('tlacidlo', 40, 2, 180, 1), s('balonik', 78, 112)] },
    riesenie: r(['vetrak', 93, 86, 180], ['rampa', 20, 98, 45]),
    navyse: { rampa: 1 },
  },
  {
    scena: { lopta: [22, 92.8], kosik: [86, 84], steny: [[86, 86, 24, 4], [22, 98, 24, 4], [42, 44, 66, 4]], zavazia: [[10, 12]], pevne: [s('vetrak', 5, 93, 0, 0), s('tlacidlo', 70, 40, 0, 0)] },
    riesenie: r(['rampa', 14, 27, 30], ['domino', 47, 34, 0], ['pruzina', 60, 110, 15]),
    navyse: { rampa: 1 },
  },
  {
    scena: { lopta: [76, 90], kosik: [12, 70], steny: [[12, 72, 22, 4], [44, 18, 4, 14], [56, 18, 4, 14], [14, 6, 4, 12], [84, 40, 32, 4], [62, 115, 44, 4]], zavazia: [[50, 17.2]], dvierka: [{ x: 50, y: 22, sirka: 8, okruh: 1 }], pevne: [s('tlacidlo', 22, 2, 180, 1), s('balonik', 90, 76)] },
    riesenie: r(['vetrak', 95, 62, 180], ['hojdacka', 65, 104, 180], ['pruzina', 33, 103, 0]),
    navyse: { rampa: 2, trampolina: 1 },
  },
]

/** Koľko čoho je v poličke. */
export function policka({ riesenie, navyse }: Level): Policka {
  const p: Partial<Record<Druh, number>> = { ...navyse }
  for (const { druh } of riesenie) p[druh] = (p[druh] ?? 0) + 1
  return p
}

/** Prázdna stena na hranie. Loptička a košík sa v nej dajú presunúť. */
export const VOLNA: Scena = { lopta: [18, 14], kosik: [82, 126] }
export const VSETKO: Policka = { rampa: 6, pruzina: 3, trampolina: 2, pas: 3, vetrak: 3, domino: 2, hojdacka: 2, balonik: 2, tlacidlo: 1 }
