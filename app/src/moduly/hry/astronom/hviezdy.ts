// SPDX-License-Identifier: MPL-2.0
// Najjasnejšie hviezdy a súhvezdia, ktoré u nás vidno voľným okom. Polohy sú pre rok 2000, čiary sú bežné učebnicové.

import { sin, cos, type Smer } from './obloha'

/** Hodiny a minúty rektascenzie, deklinácia, jasnosť (menej je jasnejšia), farba: o oranžová, m modrobiela. */
type Riadok = readonly [number, number, number, number, ('o' | 'm')?]
const KATALOG = {
  // Veľký voz
  dubhe: [11, 3.7, 61.75, 1.8, 'o'], merak: [11, 1.8, 56.38, 2.4], phecda: [11, 53.8, 53.69, 2.4], megrez: [12, 15.4, 57.03, 3.3], alioth: [12, 54, 55.96, 1.8], mizar: [13, 23.9, 54.93, 2.2], alkaid: [13, 47.5, 49.31, 1.9, 'm'],
  // Malý voz
  polarka: [2, 31.8, 89.26, 2], umiD: [17, 32.2, 86.59, 4.3], umiE: [16, 46, 82.04, 4.2], umiZ: [15, 44.1, 77.79, 4.3], umiH: [16, 17.5, 75.76, 4.9], pherkad: [15, 20.7, 71.83, 3], kochab: [14, 50.7, 74.16, 2.1, 'o'],
  // Kasiopeja
  caph: [0, 9.2, 59.15, 2.3], schedar: [0, 40.5, 56.54, 2.2, 'o'], casG: [0, 56.7, 60.72, 2.2, 'm'], ruchbah: [1, 25.8, 60.24, 2.7], segin: [1, 54.4, 63.67, 3.4, 'm'],
  // Orión
  betelgeuze: [5, 55.2, 7.41, 0.5, 'o'], bellatrix: [5, 25.1, 6.35, 1.6, 'm'], mintaka: [5, 32, -0.3, 2.2, 'm'], alnilam: [5, 36.2, -1.2, 1.7, 'm'], alnitak: [5, 40.8, -1.94, 1.8, 'm'], saiph: [5, 47.8, -9.67, 2.1, 'm'], rigel: [5, 14.5, -8.2, 0.1, 'm'], meissa: [5, 35.1, 9.93, 3.4, 'm'],
  // Labuť
  deneb: [20, 41.4, 45.28, 1.3], sadr: [20, 22.2, 40.26, 2.2], albireo: [19, 30.7, 27.96, 3.1, 'o'], cygE: [20, 46.2, 33.97, 2.5, 'o'], cygD: [19, 45, 45.13, 2.9], cygH: [19, 56.3, 35.08, 3.9],
  // Lýra
  vega: [18, 36.9, 38.78, 0, 'm'], lyrZ: [18, 44.8, 37.6, 4.3], sheliak: [18, 50.1, 33.36, 3.5], sulafat: [18, 58.9, 32.69, 3.2], lyrD: [18, 54.5, 36.9, 4.3],
  // Orol
  altair: [19, 50.8, 8.87, 0.8], tarazed: [19, 46.3, 10.61, 2.7, 'o'], alshain: [19, 55.3, 6.41, 3.7], aqlZ: [19, 5.4, 13.86, 3], aqlD: [19, 25.5, 3.11, 3.4], aqlL: [19, 6.2, -4.88, 3.4], aqlT: [20, 11.3, -0.82, 3.2],
  // Blíženci
  kastor: [7, 34.6, 31.89, 1.6], pollux: [7, 45.3, 28.03, 1.1, 'o'], alhena: [6, 37.7, 16.4, 1.9], mebsuta: [6, 43.9, 25.13, 3], tejat: [6, 22.9, 22.51, 2.9, 'o'], wasat: [7, 20.1, 21.98, 3.5], mekbuda: [7, 4.1, 20.57, 3.9], gemT: [7, 11.1, 30.25, 4.4, 'o'],
  // Lev
  regulus: [10, 8.4, 11.97, 1.4, 'm'], leoH: [10, 7.3, 16.76, 3.5], algieba: [10, 20, 19.84, 2, 'o'], adhafera: [10, 16.7, 23.42, 3.4], rasalas: [9, 52.8, 26.01, 3.9, 'o'], leoE: [9, 45.9, 23.77, 3], zosma: [11, 14.1, 20.52, 2.6], denebola: [11, 49.1, 14.57, 2.1], chertan: [11, 14.2, 15.43, 3.3],
  // Pastier
  arktur: [14, 15.7, 19.18, 0, 'o'], izar: [14, 45, 27.07, 2.4, 'o'], booD: [15, 15.5, 33.31, 3.5], nekkar: [15, 1.9, 40.39, 3.5], seginus: [14, 32.1, 38.31, 3], booR: [14, 31.8, 30.37, 3.6, 'o'],
  // Severná koruna
  crbT: [15, 32.9, 31.36, 4.1, 'm'], crbB: [15, 27.8, 29.11, 3.7], gemma: [15, 34.7, 26.71, 2.2], crbG: [15, 42.7, 26.3, 3.8], crbD: [15, 49.6, 26.07, 4.6], crbE: [15, 57.6, 26.88, 4.1, 'o'], crbI: [16, 1.4, 29.85, 5],
  // Pegas a Andromeda
  markab: [23, 4.8, 15.21, 2.5], scheat: [23, 3.8, 28.08, 2.4, 'o'], algenib: [0, 13.2, 15.18, 2.8, 'm'], alpheratz: [0, 8.4, 29.09, 2.1], andD: [0, 39.3, 30.86, 3.3, 'o'], mirach: [1, 9.7, 35.62, 2.1, 'o'], almach: [2, 3.9, 42.33, 2.1, 'o'],
  // Býk
  aldebaran: [4, 35.9, 16.51, 0.9, 'o'], elnath: [5, 26.3, 28.61, 1.7, 'm'], tauZ: [5, 37.6, 21.14, 3], tauE: [4, 28.6, 19.18, 3.5, 'o'], tauD: [4, 22.9, 17.54, 3.8, 'o'], tauG: [4, 19.8, 15.63, 3.7, 'o'], tauL: [4, 0.7, 12.49, 3.4, 'm'],
  // Povozník
  capella: [5, 16.7, 46, 0.1], menkalinan: [5, 59.5, 44.95, 1.9], aurT: [5, 59.7, 37.21, 2.6], aurI: [4, 57, 33.17, 2.7, 'o'],
  // Perzeus
  mirfak: [3, 24.3, 49.86, 1.8], algol: [3, 8.2, 40.96, 2.1, 'm'], perG: [3, 4.8, 53.51, 2.9], perD: [3, 42.9, 47.79, 3, 'm'], perE: [3, 57.9, 40.01, 2.9, 'm'], perZ: [3, 54.1, 31.88, 2.9, 'm'],
  // Škorpión
  antares: [16, 29.4, -26.43, 1, 'o'], graffias: [16, 5.4, -19.81, 2.6, 'm'], dschubba: [16, 0.3, -22.62, 2.3, 'm'], scoP: [15, 58.9, -26.11, 2.9, 'm'], scoS: [16, 21.2, -25.59, 2.9, 'm'], scoT: [16, 35.9, -28.22, 2.8, 'm'], scoE: [16, 50.2, -34.29, 2.3, 'o'],
  // Samostatné jasné hviezdy
  sirius: [6, 45.1, -16.72, -1.5, 'm'], prokyon: [7, 39.3, 5.22, 0.4], spica: [13, 25.2, -11.16, 1, 'm'], fomalhaut: [22, 57.7, -29.62, 1.2], hamal: [2, 7.2, 23.46, 2, 'o'], diphda: [0, 43.6, -17.99, 2, 'o'], alphard: [9, 27.6, -8.66, 2, 'o'], rasalhague: [17, 34.9, 12.56, 2.1], eltanin: [17, 56.6, 51.49, 2.2, 'o'], mirzam: [6, 22.7, -17.96, 2, 'm'], wezen: [7, 8.4, -26.39, 1.8], adhara: [6, 58.6, -28.97, 1.5, 'm'], gomeisa: [7, 27.2, 8.29, 2.9, 'm'], alderamin: [21, 18.6, 62.59, 2.5], enif: [21, 44.2, 9.88, 2.4, 'o'], unukalhai: [15, 44.3, 6.43, 2.6, 'o'], sabik: [17, 10.4, -15.72, 2.4], vindemiatrix: [13, 2.2, 10.96, 2.8, 'o'], corCaroli: [12, 56, 38.32, 2.9], gienah: [12, 15.8, -17.54, 2.6, 'm'], nashira: [21, 47, -16.13, 2.9],
} as const satisfies Record<string, Riadok>
export type MenoHviezdy = keyof typeof KATALOG

export interface Hviezda extends Smer {
  readonly id: MenoHviezdy
  readonly jas: number
  readonly farba: 'o' | 'm' | undefined
}
export const HVIEZDY = Object.fromEntries(Object.entries(KATALOG).map(([id, r]) => [id, { id, ra: (r[0] + r[1] / 60) * 15, dec: r[2], jas: r[3], farba: (r as Riadok)[4] }])) as unknown as Readonly<Record<MenoHviezdy, Hviezda>>
/** Hviezdy, ktoré majú na oblohe aj meno (obsah `hviezdy`). */
export const SLAVNE = ['polarka', 'vega', 'deneb', 'altair', 'arktur', 'sirius', 'betelgeuze', 'rigel', 'aldebaran', 'capella', 'pollux', 'kastor', 'regulus', 'spica', 'antares', 'prokyon', 'fomalhaut', 'mizar'] as const satisfies readonly MenoHviezdy[]

/** Plejády: otvorená hviezdokopa v Býkovi, na oblohe malý obláčik hviezd. */
export const PLEJADY: Smer = { ra: 56.75, dec: 24.12 }

const SUHVEZDIA_TEXT = {
  velkyvoz: 'dubhe-merak-phecda-megrez-dubhe megrez-alioth-mizar-alkaid',
  malyvoz: 'polarka-umiD-umiE-umiZ-kochab-pherkad-umiH-umiZ',
  kasiopeja: 'caph-schedar-casG-ruchbah-segin',
  orion: 'betelgeuze-bellatrix-mintaka-alnilam-alnitak-betelgeuze alnitak-saiph-rigel-mintaka meissa-betelgeuze meissa-bellatrix',
  labut: 'deneb-sadr-cygH-albireo cygD-sadr-cygE',
  lyra: 'vega-lyrZ-lyrD-sulafat-sheliak-lyrZ',
  orol: 'tarazed-altair-alshain aqlZ-tarazed aqlZ-aqlD-altair aqlD-aqlL alshain-aqlT',
  blizenci: 'kastor-pollux pollux-wasat-mekbuda-alhena kastor-gemT-mebsuta-tejat',
  lev: 'regulus-leoH-algieba-adhafera-rasalas-leoE algieba-zosma-denebola-chertan-regulus zosma-chertan',
  pastier: 'arktur-izar-booD-nekkar-seginus-booR-arktur',
  koruna: 'crbT-crbB-gemma-crbG-crbD-crbE-crbI',
  pegas: 'markab-scheat-alpheratz-algenib-markab alpheratz-andD-mirach-almach',
  byk: 'tauL-tauG-aldebaran-tauZ tauG-tauD-tauE-elnath',
  povoznik: 'capella-menkalinan-aurT-elnath-aurI-capella',
  perzeus: 'perG-mirfak-perD-perE-perZ mirfak-algol',
  skorpion: 'graffias-dschubba-scoP dschubba-scoS-antares-scoT-scoE',
} as const
export type Suhvezdie = keyof typeof SUHVEZDIA_TEXT
export const SUHVEZDIA = Object.fromEntries(
  Object.entries(SUHVEZDIA_TEXT).map(([id, s]) => [id, s.split(' ').flatMap((c) => c.split('-').slice(1).map((b, i) => [c.split('-')[i], b]))]),
) as unknown as Readonly<Record<Suhvezdie, readonly (readonly [MenoHviezdy, MenoHviezdy])[]>>
export const MENA_SUHVEZDI = Object.keys(SUHVEZDIA) as readonly Suhvezdie[]
export const hviezdySuhvezdia = (s: Suhvezdie): readonly MenoHviezdy[] => [...new Set(SUHVEZDIA[s].flat())]

/** Stred súhvezdia ako priemer smerov v priestore, aby nevadilo ani okolie pólu. */
export function stredSuhvezdia(s: Suhvezdie): Smer {
  const h = hviezdySuhvezdia(s).map((m) => HVIEZDY[m])
  const [x, y, z] = [0, 1, 2].map((k) => h.reduce((p, q) => p + (k === 0 ? cos(q.dec) * cos(q.ra) : k === 1 ? cos(q.dec) * sin(q.ra) : sin(q.dec)), 0)) as [number, number, number]
  return { ra: (Math.atan2(y, x) * 180) / Math.PI, dec: (Math.atan2(z, Math.hypot(x, y)) * 180) / Math.PI }
}

/** Súhvezdie na hárku: hviezdy v štvorci 0 až 1 tak, ako vyzerajú na oblohe (východ vľavo), pootočené o `otocenie` stupňov. */
export function naHarku(s: Suhvezdie, otocenie = 0): Readonly<Record<string, readonly [number, number]>> {
  const c = stredSuhvezdia(s)
  const body = hviezdySuhvezdia(s).map((m) => {
    const { ra, dec } = HVIEZDY[m]
    const k = 2 / (1 + sin(c.dec) * sin(dec) + cos(c.dec) * cos(dec) * cos(ra - c.ra))
    const [x, y] = [-k * cos(dec) * sin(ra - c.ra), -k * (cos(c.dec) * sin(dec) - sin(c.dec) * cos(dec) * cos(ra - c.ra))]
    return [m, x * cos(otocenie) - y * sin(otocenie), x * sin(otocenie) + y * cos(otocenie)] as const
  })
  const [x0, x1, y0, y1] = [Math.min(...body.map((b) => b[1])), Math.max(...body.map((b) => b[1])), Math.min(...body.map((b) => b[2])), Math.max(...body.map((b) => b[2]))]
  const m = Math.max(x1 - x0, y1 - y0)
  return Object.fromEntries(body.map(([id, x, y]) => [id, [0.5 + (x - (x0 + x1) / 2) / m, 0.5 + (y - (y0 + y1) / 2) / m]]))
}
