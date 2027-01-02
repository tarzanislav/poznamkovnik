// SPDX-License-Identifier: MPL-2.0
// Kostry zboku, hlavou doprava, na ploche 800 × 500. Počty prstov, rohov, platní a tŕňov a pomery tela sú podľa múzejných
// kostier (zdroje v obsah/objavy/obj-zdroje.json). Kostra je rozdelená na diely, ktoré sa prikladajú na miesto.

import { type B, dlha, hladka, type Kost, kosti, lomena, pozdlz, poKrivke, premen, prsty, ramec, stavec, uzky, zuby } from './kresba'

export const KOSTRY = ['dimetrodon', 'stegosaurus', 'triceratops', 'tyranosaurus', 'mamut'] as const
export type IdKostry = (typeof KOSTRY)[number]
export type IdDielu = 'lebka' | 'krk' | 'trup' | 'chvost' | 'predna' | 'zadna' | 'platne' | 'plachta'
export interface Diel {
  readonly id: IdDielu
  readonly kosti: readonly Kost[]
  readonly ramec: readonly [number, number, number, number]
}
export interface Kostra {
  /** V poradí kreslenia zozadu dopredu. */
  readonly diely: readonly Diel[]
  /** Skutočná dĺžka v metroch, ktorej zodpovedá šírka kresby. */
  readonly meter: number
  readonly zem: number
}
const diel = (id: IdDielu, kosti: readonly Kost[]): Diel => ({ id, kosti, ramec: ramec(kosti.map((k) => k.d)) })
const K = (d: string): Kost => ({ t: 'kost', d })
const Z = (d: string): Kost => ({ t: 'zadna', d })
/** Druhá noha je vzadu, v tieni. */
const vzadu = (k: readonly Kost[]): Kost[] => k.map((x) => ({ ...x, t: 'zadna' }))

interface Rady {
  readonly od: number
  readonly po: number
  readonly kolko: number
  readonly vyska: (t: number) => number
  readonly trn: (t: number) => number
  readonly pod?: (t: number) => number
  readonly sklon?: number
}
function stavce(chrbat: readonly B[], r: Rady): Kost[] {
  const m = poKrivke(chrbat, r.kolko, r.od, r.po)
  return m.map((x, i) => {
    const y = m[i + 1] ?? m[i - 1]!
    const l = Math.hypot(y.b[0] - x.b[0], y.b[1] - x.b[1]) * 0.94
    const t = i / (r.kolko - 1)
    return K(stavec(x, l, r.vyska(t), r.trn(t), r.sklon ?? -0.25, r.pod?.(t) ?? 0))
  })
}
/** Rebrá od chrbta nadol; `dlzka` podľa miesta, `dozadu` ako sa stáčajú. */
function rebra(chrbat: readonly B[], od: number, po: number, kolko: number, dlzka: (t: number) => number, dozadu: number, s: number): Kost[] {
  return poKrivke(chrbat, kolko, od, po).map(({ b: [x, y] }, i) => {
    const t = i / (kolko - 1)
    const d = dlzka(t)
    return K(pozdlz([[x, y + 2], [x - dozadu * 0.1 + d * 0.16, y + d * 0.35], [x - dozadu * 0.45 + d * 0.1, y + d * 0.75], [x - dozadu, y + d]], uzky(s, s * 0.8, s * 0.35), undefined, 8))
  })
}
const mierne = (a: number, s: number, z: number) => uzky(a, s, z)

function tyranosaurus(): Kostra {
  const chrbat: B[] = [[28, 214], [120, 196], [235, 190], [350, 205], [440, 196], [528, 196], [572, 170], [606, 134]]
  const noha = (x: number, y: number, krok: number, zadna: boolean): Kost[] => {
    const [koleno, clenok, koren]: [B, B, B] = zadna ? [[x + 20, y + 78], [x - 46, y + 136], [x - 44, y + 190]] : [[x + 48, y + 72], [x + 2, y + 142], [x + 18, y + 192]]
    const k: Kost[] = [K(dlha([x, y], koleno, 33, 1.05, 1.1)), K(dlha([koleno[0] - 4, koleno[1] + 4], clenok, 25, 1.25, 0.85)), K(dlha([koleno[0] - 12, koleno[1] + 6], [clenok[0] - 6, clenok[1] - 4], 10)), K(dlha(clenok, koren, 21, 1, 1.05)), ...prsty([koren[0], koren[1] + 2], [[koren[0] + 50 + krok, koren[1] + 13], [koren[0] + 34, koren[1] + 17], [koren[0] + 12, koren[1] + 18]], 12)]
    // Malý palec dozadu sa zeme nedotýka.
    k.push({ t: 'roh', d: hladka([[koren[0] - 5, koren[1] - 12], [koren[0] - 16, koren[1] - 2], [koren[0] - 15, koren[1] + 4], [koren[0] - 5, koren[1] - 3]], true) })
    return zadna ? vzadu(k) : k
  }
  const L = premen(598, 92, 0.66, 0.06)
  const lebka: Kost[] = [
    K(hladka(L([[16, 96], [60, 100], [120, 108], [176, 102], [196, 96], [196, 108], [172, 126], [112, 138], [58, 130], [18, 114], [6, 102]]), true)),
    ...zuby(L([[92, 108], [140, 110], [190, 99]]), 9, (t) => 8 - t * 2, 4.5, true),
    K(hladka(L([[10, 28], [34, 16], [62, 12], [78, 17], [124, 20], [168, 32], [193, 52], [197, 76], [188, 86], [150, 96], [112, 95], [80, 86], [54, 92], [20, 98], [8, 84], [4, 56]]), true)),
    ...zuby(L([[84, 86], [112, 94], [150, 95], [190, 84]]), 12, (t) => 9 + 6 * Math.sin(Math.PI * Math.min(1, t * 1.25)), 5.6),
    { t: 'diera', d: hladka(L([[62, 28], [75, 27], [80, 40], [73, 50], [71, 64], [64, 64], [63, 50], [56, 40]]), true) },
    { t: 'diera', d: hladka(L([[92, 46], [112, 38], [132, 50], [130, 70], [104, 76], [90, 66]]), true) },
    { t: 'diera', d: hladka(L([[143, 52], [151, 50], [153, 58], [145, 61]]), true) },
    { t: 'diera', d: hladka(L([[172, 44], [182, 47], [184, 55], [175, 54]]), true) },
    { t: 'diera', d: hladka(L([[24, 36], [40, 34], [44, 48], [40, 70], [26, 74], [30, 54]]), true) },
    { t: 'diera', d: hladka(L([[52, 112], [66, 113], [64, 119], [53, 118]]), true) },
    { t: 'ryha', d: hladka(L([[104, 122], [140, 122], [176, 114]])) },
  ]
  return {
    meter: 12,
    zem: 437,
    diely: [
      diel('chvost', stavce(chrbat, { od: 0, po: 0.475, kolko: 24, vyska: mierne(5, 11, 19), trn: mierne(1, 7, 15), pod: mierne(3, 12, 22) })),
      diel('trup', [
        ...rebra(chrbat, 0.59, 0.79, 11, (t) => 84 + 44 * Math.sin(Math.PI * Math.min(1, 0.2 + t * 0.75)), 22, 4),
        // brušné rebrá
        ...[0, 1, 2, 3, 4, 5].map((i): Kost => ({ t: 'ryha', d: hladka([[420 + i * 20, 326 - i * 1.5 - (i > 3 ? (i - 3) * 6 : 0)], [430 + i * 20, 332 - i * 1.5 - (i > 3 ? (i - 3) * 6 : 0)], [442 + i * 20, 325 - i * 1.5 - (i > 3 ? (i - 3) * 6 : 0)]]) })),
        ...stavce(chrbat, { od: 0.49, po: 0.8, kolko: 15, vyska: () => 19, trn: mierne(16, 17, 14) }),
        // lonová a sedacia kosť, panva
        K(pozdlz([[366, 232], [384, 274], [398, 312]], mierne(8, 5, 6))),
        K(hladka([[372, 308], [398, 306], [428, 314], [424, 324], [396, 326], [374, 320]], true)),
        K(pozdlz([[352, 232], [326, 272], [298, 306]], mierne(8, 5, 5))),
        K(hladka([[300, 196], [330, 180], [372, 178], [408, 188], [416, 206], [392, 216], [376, 236], [346, 236], [332, 218], [306, 214]], true)),
        { t: 'diera', d: hladka([[354, 222], [366, 220], [370, 230], [360, 236], [351, 231]], true) },
        K(pozdlz([[462, 212], [500, 226], [528, 250]], mierne(6, 5, 9))),
      ]),
      diel('krk', stavce(chrbat, { od: 0.825, po: 0.985, kolko: 8, vyska: mierne(19, 18, 16), trn: mierne(10, 9, 7), sklon: 0.1 })),
      diel('lebka', lebka),
      // Dva prsty na každej ruke.
      diel('predna', [
        ...vzadu([K(dlha([535, 250], [524, 276], 9)), K(dlha([524, 276], [541, 290], 7)), ...prsty([541, 290], [[555, 296], [552, 301]], 4.2, 2, 1.3)]),
        K(dlha([522, 252], [510, 282], 11)),
        K(dlha([510, 282], [529, 298], 7.5)),
        K(dlha([507, 285], [525, 302], 6)),
        ...prsty([528, 300], [[546, 305], [541, 312]], 5.4, 2, 1.4),
      ]),
      diel('zadna', [...noha(356, 226, 0, true), ...noha(360, 228, 4, false)]),
    ],
  }
}

function triceratops(): Kostra {
  const chrbat: B[] = [[36, 350], [110, 288], [190, 236], [268, 204], [372, 192], [466, 212], [530, 246], [576, 268]]
  const predna = (dx: number): Kost[] => [
    K(dlha([496 + dx, 292], [462 + dx, 356], 27, 1.15, 1)),
    K(dlha([464 + dx, 350], [486 + dx, 418], 18, 1.2, 1)),
    K(dlha([455 + dx, 346], [478 + dx, 418], 13, 0.9, 1)),
    ...prsty([484 + dx, 420], [[512 + dx, 443], [503 + dx, 446], [492 + dx, 448], [481 + dx, 448], [470 + dx, 446]], 9, 2, 0.75),
  ]
  const zadna = (dx: number): Kost[] => [
    K(dlha([276 + dx, 244], [300 + dx, 330], 30, 1.1, 1.15)),
    K(dlha([299 + dx, 332], [276 + dx, 408], 22, 1.2, 0.95)),
    K(dlha([290 + dx, 334], [268 + dx, 406], 9)),
    ...prsty([274 + dx, 410], [[308 + dx, 443], [297 + dx, 447], [284 + dx, 448], [271 + dx, 447]], 11, 2, 0.75),
  ]
  const L = premen(556, 128, 0.93, 0.1)
  const golier: B[] = [[96, 62], [70, 34], [36, 14], [6, 12], [-14, 34], [-20, 66], [-12, 100], [8, 128], [40, 142], [74, 138], [98, 122]]
  const lebka: Kost[] = [
    // sánka so zobákom
    K(hladka(L([[88, 138], [104, 126], [150, 140], [196, 146], [214, 138], [222, 146], [208, 162], [180, 166], [134, 164], [104, 158]]), true)),
    K(hladka(L(golier), true)),
    // kostené hrbolčeky na okraji goliera
    ...poKrivke(L(golier.slice(1, 10)), 11).map(({ b: [x, y], u }): Kost => ({ t: 'roh', d: hladka(premen(x, y, 7.5, u)([[-1, 0.5], [-0.4, -1], [0.4, -1], [1, 0.5]]), true) })),
    { t: 'ryha', d: hladka(L([[84, 66], [50, 48], [16, 44]])) },
    { t: 'ryha', d: hladka(L([[82, 88], [46, 84], [6, 90]])) },
    { t: 'ryha', d: hladka(L([[84, 108], [58, 114], [34, 124]])) },
    // vzdialenejší nadočnicový roh
    { t: 'zadna', d: pozdlz(L([[136, 58], [158, 24], [186, -4], [212, -16]]), mierne(9, 7, 0.8)) },
    K(hladka(L([[84, 60], [112, 50], [142, 58], [166, 78], [196, 88], [222, 100], [236, 118], [234, 140], [222, 142], [208, 132], [186, 134], [150, 132], [118, 128], [104, 146], [92, 150], [88, 126], [80, 100]]), true)),
    { t: 'roh', d: pozdlz(L([[124, 62], [146, 28], [176, 2], [204, -8]]), mierne(12, 8.5, 0.8)) },
    { t: 'roh', d: pozdlz(L([[198, 94], [206, 76], [218, 64]]), mierne(9, 6, 0.8)) },
    // rohovinový zobák
    { t: 'roh', d: hladka(L([[222, 102], [236, 114], [240, 134], [234, 150], [226, 140], [220, 124]]), true) },
    { t: 'diera', d: hladka(L([[122, 72], [136, 72], [141, 84], [133, 94], [120, 92], [115, 82]]), true) },
    { t: 'diera', d: hladka(L([[186, 104], [202, 104], [208, 116], [198, 124], [184, 118]]), true) },
    { t: 'diera', d: hladka(L([[94, 98], [102, 96], [104, 112], [97, 118]]), true) },
    ...zuby(L([[122, 130], [150, 134], [182, 136]]), 10, () => 5, 4),
  ]
  return {
    meter: 9,
    zem: 450,
    diely: [
      diel('chvost', stavce(chrbat, { od: 0, po: 0.395, kolko: 21, vyska: mierne(6, 11, 18), trn: mierne(2, 9, 17), pod: mierne(3, 12, 20) })),
      diel('trup', [
        ...rebra(chrbat, 0.5, 0.79, 13, (t) => 96 + 40 * Math.sin(Math.PI * Math.min(1, 0.15 + t * 0.8)), 26, 4.2),
        ...stavce(chrbat, { od: 0.41, po: 0.8, kolko: 17, vyska: () => 19, trn: mierne(19, 21, 17) }),
        K(pozdlz([[264, 246], [236, 290], [196, 312]], mierne(8, 5, 4))),
        K(hladka([[206, 214], [238, 196], [290, 190], [346, 200], [350, 212], [306, 218], [296, 250], [266, 252], [250, 228], [212, 226]], true)),
        { t: 'diera', d: hladka([[270, 234], [284, 232], [288, 243], [277, 249], [268, 243]], true) },
        K(pozdlz([[430, 196], [466, 236], [500, 290]], mierne(10, 8, 15))),
        K(hladka([[496, 284], [528, 292], [536, 316], [514, 328], [492, 312]], true)),
      ]),
      diel('krk', stavce(chrbat, { od: 0.83, po: 0.99, kolko: 6, vyska: () => 21, trn: () => 11 })),
      diel('predna', [...vzadu(predna(-30)), ...predna(0)]),
      diel('zadna', [...vzadu(zadna(-38)), ...zadna(0)]),
      diel('lebka', lebka),
    ],
  }
}

/** Platňa stegosaura: pod ňou úzky koreň, hore hrot. */
const platna = (m: { b: B; u: number }, v: number, t: Kost['t']): Kost => ({ t, d: hladka(premen(m.b[0], m.b[1], v, m.u)([[-0.17, 0.12], [-0.43, -0.34], [-0.36, -0.66], [0.02, -1.04], [0.34, -0.62], [0.4, -0.3], [0.16, 0.12]]), true, 7.5) })
function stegosaurus(): Kostra {
  const chrbat: B[] = [[40, 262], [120, 266], [214, 238], [310, 196], [404, 204], [490, 252], [556, 302], [618, 326]]
  const predna = (dx: number): Kost[] => [
    K(dlha([492 + dx, 304], [462 + dx, 352], 24, 1.1, 1.1)),
    K(dlha([464 + dx, 350], [474 + dx, 410], 15, 1.2, 1)),
    K(dlha([455 + dx, 346], [466 + dx, 410], 12)),
    ...prsty([472 + dx, 412], [[496 + dx, 443], [488 + dx, 447], [478 + dx, 449], [468 + dx, 449], [459 + dx, 447]], 8, 2, 0.75),
  ]
  const zadna = (dx: number): Kost[] => [
    K(dlha([318 + dx, 250], [332 + dx, 346], 27, 1.1, 1.1)),
    K(dlha([331 + dx, 346], [314 + dx, 410], 20, 1.2, 1)),
    K(dlha([322 + dx, 346], [306 + dx, 408], 9)),
    ...prsty([312 + dx, 412], [[348 + dx, 444], [336 + dx, 448], [321 + dx, 449]], 12, 2, 0.8),
  ]
  const L = premen(612, 312, 0.62, 0.16)
  // Devätnásť platní v dvoch radoch, ktoré sa striedajú, ako na kostre v londýnskom múzeu.
  const velkost = (t: number) => 24 + 80 * Math.sin(Math.PI * Math.min(1, Math.max(0, (t + 0.06) / 1.1))) ** 1.5
  const nad = (m: { b: B; u: number }, o: number): { b: B; u: number } => ({ u: m.u, b: [m.b[0] + Math.sin(m.u) * o, m.b[1] - Math.cos(m.u) * o] })
  const miesta = poKrivke(chrbat, 19, 0.17, 0.97)
  const posun = (i: number) => 14 + 12 * Math.sin((Math.PI * i) / 18)
  const ostne = (dx: number, dy: number, t: Kost['t']): Kost[] => [
    { t, d: pozdlz([[74 + dx, 256 + dy], [40 + dx, 226 + dy], [14 + dx, 190 + dy]], mierne(7, 5, 0.8)) },
    { t, d: pozdlz([[108 + dx, 256 + dy], [78 + dx, 222 + dy], [56 + dx, 180 + dy]], mierne(7, 5, 0.8)) },
  ]
  return {
    meter: 9,
    zem: 451,
    diely: [
      diel('platne', [...miesta.flatMap((m, i) => (i % 2 ? [platna(nad(m, posun(i)), velkost(i / 18) * 0.92, 'platz')] : [])), ...miesta.flatMap((m, i) => (i % 2 ? [] : [platna(nad(m, posun(i) - 4), velkost(i / 18), 'plat')]))]),
      diel('chvost', [...ostne(14, -7, 'zadna'), ...stavce(chrbat, { od: 0, po: 0.4, kolko: 24, vyska: mierne(7, 12, 18), trn: mierne(4, 11, 19), pod: mierne(3, 11, 18) }), ...ostne(0, 0, 'roh')]),
      diel('trup', [
        ...rebra(chrbat, 0.52, 0.77, 12, (t) => 92 + 44 * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.72)), 22, 3.9),
        ...stavce(chrbat, { od: 0.415, po: 0.77, kolko: 16, vyska: () => 18, trn: mierne(24, 24, 15) }),
        K(pozdlz([[306, 254], [276, 290], [244, 306]], mierne(8, 5, 4))),
        K(hladka([[268, 212], [300, 200], [346, 202], [398, 224], [396, 236], [350, 232], [338, 258], [308, 260], [294, 236], [270, 226]], true)),
        { t: 'diera', d: hladka([[312, 242], [326, 240], [330, 251], [319, 257], [310, 251]], true) },
        K(pozdlz([[446, 232], [472, 262], [496, 300]], mierne(8, 7, 14))),
      ]),
      diel('krk', stavce(chrbat, { od: 0.8, po: 0.985, kolko: 9, vyska: mierne(17, 15, 12), trn: mierne(10, 7, 4) })),
      diel('predna', [...vzadu(predna(-26)), ...predna(0)]),
      diel('zadna', [...vzadu(zadna(-34)), ...zadna(0)]),
      diel('lebka', [
        K(hladka(L([[8, 52], [40, 56], [84, 52], [112, 48], [110, 58], [84, 66], [40, 70], [10, 64]]), true)),
        K(hladka(L([[0, 20], [24, 6], [56, 8], [92, 22], [122, 34], [126, 48], [118, 56], [84, 52], [44, 52], [12, 54], [0, 40]]), true)),
        { t: 'roh', d: hladka(L([[108, 30], [124, 34], [130, 50], [122, 60], [112, 50]]), true) },
        { t: 'diera', d: hladka(L([[36, 18], [52, 18], [56, 30], [46, 38], [34, 30]]), true) },
        { t: 'diera', d: hladka(L([[92, 32], [102, 34], [102, 42], [91, 40]]), true) },
        { t: 'diera', d: hladka(L([[12, 22], [22, 20], [22, 38], [13, 40]]), true) },
        ...zuby(L([[52, 52], [76, 53], [98, 51]]), 9, () => 4, 3),
      ]),
    ],
  }
}

function dimetrodon(): Kostra {
  const chrbat: B[] = [[30, 418], [120, 398], [214, 350], [300, 318], [430, 306], [548, 312], [606, 304], [640, 296]]
  const predna = (dx: number, dy: number): Kost[] => [
    K(dlha([560 + dx, 352 + dy], [516 + dx, 372 + dy], 25, 1.2, 1.3)),
    K(dlha([518 + dx, 372 + dy], [538 + dx, 416 + dy], 14, 1.2, 1)),
    K(dlha([508 + dx, 372 + dy], [528 + dx, 418 + dy], 11)),
    ...prsty([534 + dx, 420 + dy], [[572 + dx, 428 + dy], [572 + dx, 437 + dy], [564 + dx, 445 + dy], [550 + dx, 450 + dy], [535 + dx, 450 + dy]], 7.5, 3, 1),
  ]
  const zadna = (dx: number, dy: number): Kost[] => [
    K(dlha([304 + dx, 346 + dy], [352 + dx, 368 + dy], 24, 1.1, 1.2)),
    K(dlha([350 + dx, 370 + dy], [318 + dx, 416 + dy], 15, 1.2, 1)),
    K(dlha([360 + dx, 372 + dy], [328 + dx, 419 + dy], 10)),
    ...prsty([322 + dx, 420 + dy], [[360 + dx, 428 + dy], [362 + dx, 437 + dy], [354 + dx, 445 + dy], [340 + dx, 450 + dy], [325 + dx, 450 + dy]], 7.5, 3, 1),
  ]
  const L = premen(626, 232, 0.8, 0.05)
  // Plachta: dlhé tŕne chrbtových stavcov spojené kožou.
  const trne = poKrivke(chrbat, 23, 0.435, 0.86).map((m, i): Kost => {
    const t = i / 22
    const v = 30 + 176 * Math.sin(Math.PI * (0.06 + t * 0.9)) ** 0.8
    const [x, y] = m.b
    const sklon = (t - 0.5) * 92
    return K(pozdlz([[x, y - 4], [x + sklon * 0.35, y - v * 0.5], [x + sklon, y - v]], mierne(4.6, 2.9, 1.5), undefined, 6))
  })
  return {
    meter: 3.2,
    zem: 452,
    diely: [
      diel('plachta', trne),
      diel('chvost', stavce(chrbat, { od: 0, po: 0.42, kolko: 28, vyska: mierne(4, 9, 16), trn: mierne(1, 4, 9), pod: mierne(1, 6, 12) })),
      diel('trup', [
        ...rebra(chrbat, 0.5, 0.82, 15, (t) => 42 + 38 * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.72)), 20, 3.4),
        ...stavce(chrbat, { od: 0.435, po: 0.86, kolko: 20, vyska: () => 17, trn: () => 0 }),
        K(hladka([[284, 322], [306, 312], [330, 320], [330, 344], [344, 360], [318, 366], [290, 364], [276, 350]], true)),
        K(pozdlz([[548, 308], [556, 330], [566, 356]], mierne(8, 8, 14))),
      ]),
      diel('krk', stavce(chrbat, { od: 0.885, po: 0.99, kolko: 5, vyska: () => 17, trn: () => 9 })),
      diel('predna', [...vzadu(predna(-26, -9)), ...predna(0, 0)]),
      diel('zadna', [...vzadu(zadna(-26, -9)), ...zadna(0, 0)]),
      diel('lebka', [
        K(hladka(L([[10, 104], [50, 112], [106, 116], [160, 112], [178, 104], [184, 112], [172, 128], [112, 138], [50, 134], [12, 120]]), true)),
        ...zuby(L([[60, 114], [110, 117], [150, 114]]), 10, () => 7, 4.5, true),
        ...zuby(L([[160, 112], [172, 108]]), 2, () => 13, 6, true),
        K(hladka(L([[6, 40], [30, 22], [60, 16], [98, 28], [138, 46], [170, 60], [186, 76], [184, 94], [170, 100], [156, 88], [142, 96], [112, 104], [72, 104], [40, 104], [14, 104], [6, 76]]), true)),
        // dve veľkosti zubov, podľa nich dostal meno
        ...zuby(L([[62, 104], [92, 106], [122, 102]]), 8, () => 8, 5),
        ...zuby(L([[132, 99], [143, 96]]), 2, () => 23, 8),
        ...zuby(L([[166, 99], [184, 93]]), 3, (t) => 17 - t * 4, 6.5),
        { t: 'diera', d: hladka(L([[54, 34], [70, 32], [78, 44], [70, 56], [56, 54], [48, 44]]), true) },
        // jediný otvor za okom má aj lebka cicavcov
        { t: 'diera', d: hladka(L([[30, 54], [44, 52], [50, 70], [42, 86], [28, 84], [24, 68]]), true) },
        { t: 'diera', d: hladka(L([[166, 68], [176, 72], [176, 80], [166, 78]]), true) },
        { t: 'ryha', d: hladka(L([[88, 44], [116, 62], [146, 76]])) },
      ]),
    ],
  }
}

function mamut(): Kostra {
  const chrbat: B[] = [[108, 316], [122, 250], [160, 200], [226, 168], [320, 128], [414, 108], [480, 128], [524, 152]]
  const noha = (b: readonly [B, B, B], s: number, prst: number): Kost[] => [
    K(dlha(b[0], b[1], s, 1.2, 1.15)),
    K(dlha(b[1], b[2], s * 0.78, 1.25, 1.1)),
    K(dlha([b[1][0] - 9, b[1][1]], [b[2][0] - 7, b[2][1]], s * 0.42)),
    K(hladka([[b[2][0] - 17, b[2][1] - 2], [b[2][0] + 13, b[2][1] - 4], [b[2][0] + 18, b[2][1] + 14], [b[2][0] - 19, b[2][1] + 14]], true)),
    ...prsty([b[2][0], b[2][1] + 12], [0, 1, 2, 3, 4].map((i): B => [b[2][0] - 20 + i * 11 + prst, b[2][1] + 33]), 9, 1, 0.55),
  ]
  const L = premen(506, 46, 1, 0)
  const kel = (dx: number, dy: number, t: Kost['t']): Kost => ({ t, d: pozdlz([[600 + dx, 232 + dy], [612 + dx, 300 + dy], [652 + dx, 352 + dy], [712 + dx, 352 + dy], [752 + dx, 306 + dy], [756 + dx, 244 + dy], [730 + dx, 206 + dy]], (k) => (k < 0.3 ? 12.5 : 12.5 - (k - 0.3) * 15.4), undefined, 18) })
  return {
    meter: 6.6,
    zem: 452,
    diely: [
      diel('chvost', stavce(chrbat, { od: 0, po: 0.2, kolko: 12, vyska: mierne(5, 8, 13), trn: mierne(0, 1, 6) })),
      diel('predna', [...vzadu(noha([[432, 236], [404, 322], [418, 408]], 30, 3)), ...noha([[462, 242], [438, 330], [452, 412]], 34, 3)]),
      diel('zadna', [...vzadu(noha([[178, 236], [204, 326], [176, 408]], 30, 2)), ...noha([[196, 238], [226, 330], [196, 412]], 34, 2)]),
      diel('trup', [
        ...rebra(chrbat, 0.4, 0.82, 19, (t) => 118 + 60 * Math.sin(Math.PI * Math.min(1, 0.05 + t * 0.72)), 30, 4.6),
        ...stavce(chrbat, { od: 0.22, po: 0.86, kolko: 25, vyska: () => 17, trn: (t) => 12 + 46 * Math.max(0, t - 0.35) * (t < 0.85 ? 1 : 0.7), sklon: -0.5 }),
        K(hladka([[150, 190], [184, 168], [222, 178], [234, 208], [214, 230], [206, 254], [182, 252], [172, 226], [150, 216]], true)),
        { t: 'diera', d: hladka([[186, 232], [198, 231], [201, 241], [191, 246], [184, 240]], true) },
        K(pozdlz([[200, 250], [176, 272], [160, 276]], mierne(8, 6, 5))),
        // lopatka
        K(hladka([[414, 132], [448, 140], [484, 226], [474, 250], [450, 244], [428, 196], [404, 156]], true)),
        { t: 'ryha', d: hladka([[428, 142], [446, 186], [466, 236]]) },
      ]),
      diel('krk', stavce(chrbat, { od: 0.89, po: 0.99, kolko: 5, vyska: () => 23, trn: () => 9 })),
      diel('lebka', [
        kel(-8, -12, 'zadna'),
        // sánka
        K(hladka(L([[22, 150], [44, 158], [60, 188], [92, 204], [112, 214], [102, 232], [70, 234], [38, 214], [18, 182]]), true)),
        ...[0, 1, 2, 3].map((i): Kost => ({ t: 'zub', d: hladka(L([[46 + i * 10, 178 + i * 5], [55 + i * 10, 178 + i * 5], [56 + i * 10, 194 + i * 5], [46 + i * 10, 194 + i * 5]]), true) })),
        // vysoké temeno a takmer zvislé čelo
        K(hladka(L([[10, 92], [20, 40], [46, 8], [72, 6], [92, 34], [96, 72], [104, 110], [118, 150], [122, 190], [104, 200], [82, 188], [70, 170], [46, 172], [24, 158], [8, 130]]), true)),
        { t: 'diera', d: hladka(L([[62, 100], [78, 98], [84, 114], [76, 128], [62, 124], [56, 112]]), true) },
        // otvor nosa vysoko na čele: v chobote kosti nie sú
        { t: 'diera', d: hladka(L([[84, 72], [96, 74], [99, 90], [90, 92], [82, 84]]), true) },
        { t: 'ryha', d: hladka(L([[24, 122], [44, 132], [66, 136], [84, 148]])) },
        { t: 'ryha', d: hladka(L([[30, 48], [34, 76], [28, 102]])) },
        kel(0, 0, 'kel'),
      ]),
    ],
  }
}

/** Plateosaurus sa neskladá, v nálezisku leží celý: dlhý krk, malá hlava, silné zadné nohy, päť prstov a palec s pazúrom. */
function plateosaurus(): Kostra {
  const chrbat: B[] = [[24, 262], [120, 244], [224, 226], [330, 206], [430, 190], [508, 176], [570, 134], [624, 92], [672, 72]]
  const noha = (dx: number): Kost[] => [
    K(dlha([330 + dx, 236], [372 + dx, 306], 24, 1.1, 1.1)),
    K(dlha([370 + dx, 306], [332 + dx, 372], 19, 1.2, 0.9)),
    K(dlha([361 + dx, 308], [326 + dx, 370], 8)),
    ...prsty([334 + dx, 374], [[388 + dx, 434], [376 + dx, 438], [360 + dx, 440], [344 + dx, 438]], 10, 3, 1),
  ]
  const L = premen(664, 50, 0.52, 0.12)
  return {
    meter: 7,
    zem: 440,
    diely: [
      diel('chvost', stavce(chrbat, { od: 0, po: 0.42, kolko: 27, vyska: mierne(4, 9, 16), trn: mierne(1, 6, 13), pod: mierne(2, 9, 16) })),
      diel('trup', [
        ...rebra(chrbat, 0.5, 0.71, 12, (t) => 66 + 40 * Math.sin(Math.PI * Math.min(1, 0.15 + t * 0.72)), 20, 3.4),
        ...stavce(chrbat, { od: 0.435, po: 0.71, kolko: 15, vyska: () => 17, trn: () => 12 }),
        K(pozdlz([[336, 240], [360, 276], [378, 304]], mierne(7, 5, 5))),
        K(pozdlz([[322, 240], [294, 274], [272, 290]], mierne(7, 4, 4))),
        K(hladka([[286, 210], [318, 196], [356, 198], [374, 212], [352, 220], [344, 244], [316, 246], [304, 226], [288, 222]], true)),
        K(pozdlz([[452, 196], [478, 214], [500, 236]], mierne(6, 5, 10))),
      ]),
      diel('krk', stavce(chrbat, { od: 0.73, po: 0.985, kolko: 10, vyska: mierne(15, 12, 10), trn: mierne(8, 5, 3) })),
      diel('predna', [
        ...vzadu([K(dlha([508, 238], [500, 276], 15)), K(dlha([500, 276], [524, 304], 10)), ...prsty([524, 306], [[546, 318], [544, 325], [538, 329]], 6, 2, 1)]),
        K(dlha([494, 236], [478, 282], 18)),
        K(dlha([478, 282], [502, 314], 11)),
        K(dlha([474, 286], [497, 318], 8)),
        ...prsty([500, 318], [[530, 324], [529, 332], [524, 338], [515, 341]], 6.5, 2, 0.9),
        ...prsty([500, 316], [[522, 312]], 9, 1, 2),
      ]),
      diel('zadna', [...vzadu(noha(-34)), ...noha(0)]),
      diel('lebka', [
        K(hladka(L([[8, 62], [50, 68], [110, 66], [142, 58], [144, 66], [112, 80], [50, 82], [10, 74]]), true)),
        K(hladka(L([[2, 26], [28, 10], [60, 10], [104, 28], [140, 42], [150, 54], [138, 62], [96, 64], [46, 62], [10, 64]]), true)),
        ...zuby(L([[56, 64], [100, 66], [140, 60]]), 13, () => 6, 4),
        { t: 'diera', d: hladka(L([[38, 20], [54, 18], [62, 30], [54, 44], [40, 42], [34, 30]]), true) },
        { t: 'diera', d: hladka(L([[74, 34], [94, 38], [92, 50], [74, 50]]), true) },
        { t: 'diera', d: hladka(L([[118, 42], [132, 46], [130, 54], [116, 50]]), true) },
        { t: 'diera', d: hladka(L([[14, 30], [24, 28], [25, 50], [15, 54]]), true) },
      ]),
    ],
  }
}

const TVORBA = { tyranosaurus, triceratops, stegosaurus, dimetrodon, mamut, plateosaurus } as const
const hotove = new Map<keyof typeof TVORBA, Kostra>()
/** Kostra sa vypočíta raz, pri prvom pohľade. */
export function kostra(id: keyof typeof TVORBA): Kostra {
  const je = hotove.get(id)
  if (je) return je
  const k = TVORBA[id]()
  hotove.set(id, k)
  return k
}
export const celaKostra = (id: keyof typeof TVORBA, u: string): string => kostra(id).diely.map((d) => kosti(d.kosti, u)).join('')
export { lomena, Z }
