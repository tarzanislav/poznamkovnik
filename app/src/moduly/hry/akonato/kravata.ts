// SPDX-License-Identifier: MPL-2.0
// Kravata, motýlik a šatka. Pás látky je os so šírkou v každom bode; čo sa kreslí neskôr, ide nad tým, čo už je. Široký koniec
// je modrý, úzky žltý, aby bolo v každom kroku vidno, ktorý ide nad a ktorý pod. Kresba je ako v zrkadle: pravá ruka je vpravo.

import { type Bod, F, hladka, hlava, kruh, plocha, rurka, sipka, svetlejsia, tmavsia, type Tvar } from '../kroky/tvary'

export const SIROKY = '#2f74c0'
export const UZKY = '#f2a93b'
const KOSELA = '#f4f6fb'

const z = (n: number) => Math.round(n * 10) / 10
/** Obrys pásu látky: os `b`, šírky `w`; `hrot` je dĺžka špice na konci. */
export function obrys(b: readonly Bod[], w: readonly number[], hrot = 0): string {
  const smer = (i: number): Bod => {
    const [a, c] = [b[Math.max(0, i - 1)]!, b[Math.min(b.length - 1, i + 1)]!]
    const l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1
    return [(c[0] - a[0]) / l, (c[1] - a[1]) / l]
  }
  const bok = (s: 1 | -1): Bod[] => b.map((x, i) => [x[0] - smer(i)[1] * s * (w[i]! / 2), x[1] + smer(i)[0] * s * (w[i]! / 2)])
  const k = b.at(-1)!
  const u = smer(b.length - 1)
  const body = [...bok(1), ...(hrot ? [[k[0] + u[0] * hrot, k[1] + u[1] * hrot] as Bod] : []), ...bok(-1).reverse()]
  return `M${body.map((x) => `${z(x[0])} ${z(x[1])}`).join('L')}Z`
}
/** Pás látky s tieňom pod sebou, svetlou hranou a stredovým prúžkom. */
export function pas(b: readonly Bod[], w: readonly number[], f: string, hrot = 0, tien = true): Tvar[] {
  const d = obrys(b, w, hrot)
  return [
    ...(tien ? [{ d, f: '#1b1633', o: 0.26, m: 'translate(2.5 3.5)' }] : []),
    { d, f, s: tmavsia(f, 0.42), w: 1.8 },
    { d: obrys(b.map((x) => [x[0] - 0.5, x[1] - 0.5]), w.map((x) => x * 0.34), hrot * 0.3), f: svetlejsia(f, 0.35), o: 0.5 },
  ]
}

/** Krk, košeľa a brada; golier sa dokreslí až na konci, kým sa viaže, je zdvihnutý. */
const poprsie = (): Tvar[] => [
  { d: 'M-6 560C6 150 40 118 112 92L160 128 208 92C280 118 314 150 326 560Z', f: KOSELA, s: '#b9c3d8', w: 2 }, { d: 'M36 520C36 170 52 148 82 128M284 520C284 170 268 148 238 128', s: '#d5ddec', w: 6 }, { d: 'M160 128V560', s: '#c6cfe1', w: 2 },
  { d: 'M126 10V74C130 98 146 108 160 110 174 108 190 98 194 74V10Z', f: F.kozaA, s: tmavsia(F.kozaA, 0.3), w: 1.6 }, { d: 'M128 34C146 50 174 50 192 34V58C174 70 146 70 128 58Z', f: tmavsia(F.kozaA, 0.16), o: 0.55 },
  ...hlava({ x: 160, y: -24, r: 62, pohlad: 'spredu', koza: F.kozaA, vlasy: F.vlasyA }),
]
const golier: Tvar[] = [-1, 1].flatMap((s) => plocha(`M${160 + s * 35} 58C${160 + s * 48} 74 ${160 + s * 58} 88 ${160 + s * 62} 100L${160 + s * 44} 132 ${160 + s * 15} 88C${160 + s * 24} 82 ${160 + s * 31} 70 ${160 + s * 35} 58Z`, '#fdfdff'))

// ───────────── kravata ─────────────

const krkUzky = (): Tvar[] => pas([[126, 44], [133, 68], [155, 98]], [15, 15, 15], UZKY)
const krkSiroky = (): Tvar[] => pas([[194, 44], [187, 68], [165, 98]], [16, 16, 18], SIROKY)
const uzkyDole = (dlzka = 172): Tvar[] => pas([[155, 94], [158, 120], [160, dlzka]], [15, 15, 17], UZKY, 9)
const SIR = (n: number): number[] => [18, 25, 31, 36, 38].slice(0, n)
/** Koniec, ktorý odchádza od uzla do strany. */
const vlavo = (y = 104): Tvar[] => pas([[172, y - 8], [132, y + 10], [92, y + 32], [56, y + 58]], SIR(4), SIROKY, 17)
const vpravo = (y = 104): Tvar[] => pas([[148, y - 8], [188, y + 10], [228, y + 32], [264, y + 58]], SIR(4), SIROKY, 17)
const nahor: Tvar[] = pas([[160, 92], [160, 58], [160, 22], [160, 4]], [20, 27, 33, 35], SIROKY, 15)
const pasik = (b: readonly Bod[], w = 21): Tvar[] => pas(b, b.map(() => w), SIROKY)
/** Prvý kríž, ktorý ostane vidno vľavo hore na uzle. */
const kriz = (): Tvar[] => pasik([[178, 82], [160, 96], [138, 104]], 19)
const cezVpravo = (): Tvar[] => pasik([[136, 100], [160, 112], [186, 104]], 22)

const visi = (od: number, sirka = 1): Tvar[] => pas([[160, od], [160, od + 34], [160, 168], [160, 204]], [21, 27 * sirka, 36, 38], SIROKY, 17)

/** Šesť krokov uzla štvorka: nad, pod, nad, zospodu hore, cez predný pás, utiahnuť. */
const stvorka: readonly (() => Tvar[])[] = [
  () => [...poprsie(), ...krkUzky(), ...krkSiroky(), ...uzkyDole(150), ...pas([[165, 94], [172, 128], [176, 176], [177, 200]], [18, 26, 34, 37], SIROKY, 16)],
  () => [...poprsie(), ...krkUzky(), ...uzkyDole(), ...krkSiroky(), ...vlavo(), ...sipka([[232, 108], [214, 128], [150, 156], [106, 178]], F.cervena, 6)],
  () => [...poprsie(), ...vpravo(), ...krkUzky(), ...uzkyDole(), ...krkSiroky(), ...kriz(), ...sipka([[88, 110], [104, 148], [150, 166], [206, 172]], F.cervena, 6)],
  () => [...poprsie(), ...krkUzky(), ...uzkyDole(), ...krkSiroky(), ...kriz(), ...vlavo(112), ...sipka([[238, 96], [236, 132], [180, 168], [120, 184]], F.cervena, 6)],
  () => [...poprsie(), ...krkUzky(), ...krkSiroky(), ...nahor, ...uzkyDole(), ...kriz(), ...cezVpravo(), ...sipka([[92, 132], [84, 96], [104, 58], [132, 30]], F.cervena, 6)],
  () => [...poprsie(), ...krkUzky(), ...krkSiroky(), ...uzkyDole(150), ...kriz(), ...visi(70), ...cezVpravo(), ...sipka([[214, 66], [218, 128], [200, 176]], F.cervena, 6)],
  () => [...poprsie(), ...hotova(0), ...sipka([[106, 196], [106, 142]], F.cervena, 6), ...sipka([[214, 142], [214, 196]], F.cervena, 6)],
]
/** Utiahnutý uzol; `sumerny` je širší trojuholník polovičného Windsoru. */
function hotova(sumerny: 0 | 1): Tvar[] {
  const uzol = sumerny ? 'M130 82C144 76 176 76 190 82L179 122C170 127 150 127 141 122Z' : 'M140 82C150 76 174 76 183 84L175 123C167 127 154 127 148 124Z'
  const dole: Bod[] = [[161, 112], [160, 146], [160, 184], [160, 204]]
  return [
    ...pas([[156, 112], [155, 160], [154, 186]], [14, 17, 18], UZKY, 9), ...pas(dole, [22, 32, 41, 43], SIROKY, 18), ...golier,
    { d: uzol, f: '#1b1633', o: 0.3, m: 'translate(2 3.5)' }, { d: uzol, f: SIROKY, s: tmavsia(SIROKY, 0.45), w: 1.8 }, { d: sumerny ? 'M140 86C152 82 166 82 176 85L166 118C158 120 152 119 149 117Z' : 'M147 86C155 82 166 82 172 85L164 118C158 120 154 119 153 117Z', f: svetlejsia(SIROKY, 0.4), o: 0.45 }, { d: 'M152 133Q160 140 168 133', s: tmavsia(SIROKY, 0.45), w: 2.6 },
  ]
}
/** Polovičný Windsor: nad, pod, zhora cez slučku, vľavo von, krížom dopredu, zospodu hore, cez predný pás. */
const omotVpravo = (): Tvar[] => pasik([[188, 112], [182, 88], [168, 62]], 21)
const cezDoprava = (): Tvar[] => pasik([[134, 104], [160, 114], [188, 106]], 22)
const windsor: readonly (() => Tvar[])[] = [
  stvorka[0]!, stvorka[1]!, stvorka[2]!,
  () => [...poprsie(), ...krkUzky(), ...uzkyDole(), ...krkSiroky(), ...kriz(), ...pas([[186, 112], [180, 86], [172, 54], [170, 30]], [21, 27, 33, 35], SIROKY, 15), ...sipka([[266, 118], [250, 74], [214, 30]], F.cervena, 6)],
  () => [...poprsie(), ...vlavo(106), ...krkUzky(), ...uzkyDole(), ...krkSiroky(), ...kriz(), ...omotVpravo(), ...sipka([[214, 44], [226, 92], [206, 148], [134, 170]], F.cervena, 6)],
  () => [...poprsie(), ...krkUzky(), ...uzkyDole(), ...krkSiroky(), ...omotVpravo(), ...vpravo(110), ...sipka([[86, 108], [92, 148], [140, 178], [204, 186]], F.cervena, 6)],
  () => [...poprsie(), ...krkUzky(), ...krkSiroky(), ...nahor, ...uzkyDole(), ...omotVpravo(), ...cezDoprava(), ...sipka([[226, 134], [236, 96], [216, 58], [188, 30]], F.cervena, 6)],
  () => [...poprsie(), ...krkUzky(), ...krkSiroky(), ...uzkyDole(150), ...omotVpravo(), ...visi(70), ...cezDoprava(), ...sipka([[214, 66], [218, 128], [200, 176]], F.cervena, 6)],
  () => [...poprsie(), ...hotova(1), ...sipka([[106, 196], [106, 142]], F.cervena, 6), ...sipka([[214, 142], [214, 196]], F.cervena, 6)],
]

/**
 * Cesta širokého konca: strana, kam ide (L vľavo, R vpravo, C stred), a či sa blíži ku košeli (i) alebo od nej (o).
 * Každý kravatový uzol je takáto postupnosť; T je prevlečenie cez predný pás. Skúška stráži jej pravidlá.
 */
export const TAHY = { kravata: ['Li', 'Ro', 'Li', 'Co', 'T'], windsor: ['Li', 'Ro', 'Ci', 'Lo', 'Ri', 'Co', 'T'] } as const

// ───────────── motýlik ─────────────

const DLHY = '#b43a52'
const KRATKY = '#f2a93b'
const mKrkL = (): Tvar[] => pas([[126, 44], [133, 68], [155, 96]], [13, 13, 13], KRATKY)
const mKrkP = (): Tvar[] => pas([[194, 44], [187, 68], [165, 96]], [13, 13, 13], DLHY)
/** Koniec motýlika: úzky pás, rozšírenie, zúženie a rozšírený koniec. */
const konecek = (b: readonly Bod[], f: string): Tvar[] => pas(b, [13, 15, 38, 22, 40], f)
const predne = (f: string): Tvar[] => [
  ...[-1, 1].flatMap((s) => plocha(`M160 ${92}C${160 + s * 18} 86 ${160 + s * 34} 72 ${160 + s * 58} 70C${160 + s * 64} 82 ${160 + s * 64} 112 ${160 + s * 58} 124C${160 + s * 34} 122 ${160 + s * 18} 108 160 102Z`, f)),
  { d: 'M112 82C126 84 140 92 148 95M208 82C194 84 180 92 172 95', s: svetlejsia(f, 0.5), w: 4, o: 0.55 },
]
const motylik: readonly (() => Tvar[])[] = [
  () => [...poprsie(), ...mKrkL(), ...mKrkP(), ...konecek([[155, 92], [150, 108], [146, 132], [144, 152], [143, 172]], KRATKY), ...konecek([[165, 92], [172, 116], [177, 148], [180, 174], [182, 200]], DLHY)],
  () => [...poprsie(), ...mKrkL(), ...konecek([[155, 92], [158, 108], [162, 132], [164, 152], [165, 172]], KRATKY), ...mKrkP(), ...konecek([[168, 92], [142, 108], [110, 130], [88, 148], [64, 168]], DLHY), ...sipka([[228, 116], [206, 150], [150, 186], [104, 200]], F.cervena, 6)],
  () => [...poprsie(), ...mKrkL(), ...mKrkP(), ...konecek([[160, 96], [160, 78], [160, 50], [160, 30], [160, 6]], DLHY), ...konecek([[157, 94], [158, 110], [160, 134], [161, 154], [162, 174]], KRATKY), ...pas([[178, 84], [160, 98], [144, 104]], [14, 15, 15], DLHY), ...sipka([[88, 142], [84, 96], [104, 56], [130, 30]], F.cervena, 6)],
  () => [...poprsie(), ...mKrkL(), ...mKrkP(), ...konecek([[160, 92], [160, 74], [160, 46], [160, 26], [160, 2]], DLHY), ...predne(KRATKY), ...sipka([[150, 196], [196, 190], [222, 166], [226, 136]], F.cervena, 6)],
  () => [...poprsie(), ...mKrkL(), ...mKrkP(), ...predne(KRATKY), ...konecek([[160, 72], [160, 94], [160, 130], [160, 158], [160, 188]], DLHY), ...sipka([[222, 40], [232, 104], [212, 168]], F.cervena, 6)],
  () => [...poprsie(), ...mKrkL(), ...mKrkP(), ...posun('translate(8 11)', predne(DLHY)), ...predne(KRATKY), ...pas([[160, 80], [160, 98], [160, 116]], [20, 18, 20], DLHY), ...sipka([[80, 176], [132, 168], [158, 138], [200, 138]], F.cervena, 6)],
  () => [...poprsie(), ...golier, ...posun('translate(3 6)', predne(DLHY)), ...predne(KRATKY), ...pas([[160, 84], [160, 98], [160, 113]], [22, 19, 22], DLHY), ...sipka([[96, 148], [56, 148]], F.cervena, 6), ...sipka([[224, 148], [264, 148]], F.cervena, 6)],
]
function posun(m: string, t: readonly Tvar[]): Tvar[] {
  return t.map((x) => ({ ...x, m: x.m ? `${m} ${x.m}` : m }))
}

// ───────────── šatka ─────────────

const SATKA = '#1fa5a0'
const SATKA2 = '#e8738a'
const osoba = (): Tvar[] => [{ d: 'M-6 560C8 156 44 124 118 104L160 116 202 104C276 124 312 156 326 560Z', f: '#5b4b8a', s: tmavsia('#5b4b8a'), w: 2 }, { d: 'M36 520C38 176 56 156 86 140', s: svetlejsia('#5b4b8a'), w: 6, o: 0.4 }, ...rurka('M160 112V64', 56, F.kozaA), ...hlava({ x: 160, y: 34, r: 46, pohlad: 'spredu', koza: F.kozaA, vlasy: F.vlasyA })]
const strapce = (x: number, y: number, f: string, u = 0): Tvar[] => [-10, -5, 0, 5, 10].map((i) => ({ d: `M${x + i} ${y}l${u} 11`, s: tmavsia(f, 0.12), w: 2.6 }))
const cip = (b: readonly Bod[], f: string, s = 27): Tvar[] => [...strapce(b.at(-1)![0], b.at(-1)![1], f), ...pas(b, b.map((_, i) => (i === 0 ? s - 6 : s)), f)]
const okoloKrku = (f: string, y = 96): Tvar[] => [{ d: `M118 ${y - 22}C124 ${y + 12} 196 ${y + 12} 202 ${y - 22}L208 ${y}C196 ${y + 34} 124 ${y + 34} 112 ${y}Z`, f: '#1b1633', o: 0.25, m: 'translate(1 4)' }, ...plocha(`M118 ${y - 22}C124 ${y + 12} 196 ${y + 12} 202 ${y - 22}L208 ${y}C196 ${y + 34} 124 ${y + 34} 112 ${y}Z`, f), { d: `M122 ${y - 8}C132 ${y + 14} 188 ${y + 14} 198 ${y - 8}M120 ${y + 4}C132 ${y + 26} 188 ${y + 26} 200 ${y + 4}`, s: tmavsia(f, 0.22), w: 2, o: 0.6 }]
const ramena = (f: string): Tvar[] => [...pas([[122, 72], [124, 92], [132, 112]], [22, 25, 26], f), ...pas([[198, 72], [196, 92], [188, 112]], [22, 25, 26], f)]

const pariz: readonly (() => Tvar[])[] = [
  () => [{ d: kruh(160, 182, 130, 16), f: '#2a2145', o: 0.14 }, { d: [76, 82, 88, 94, 100].map((y) => `M262 ${y}h13`).join(''), s: tmavsia(SATKA, 0.12), w: 2.6 }, { d: [114, 120, 126, 132, 138].map((y) => `M262 ${y}h13`).join(''), s: tmavsia(SATKA2, 0.12), w: 2.6 }, ...pas([[70, 126], [160, 126], [262, 126]], [34, 34, 34], SATKA2), { d: 'M72 70.5C36 72 36 142 72 143.5', s: tmavsia(SATKA2, 0.3), w: 3 }, { d: 'M73 71C37 72 37 142 73 143Z', f: SATKA2 }, { d: 'M73 72C52 74 46 92 52 106L73 105Z', f: SATKA }, ...pas([[70, 88], [160, 88], [262, 88]], [34, 34, 34], SATKA), ...sipka([[252, 44], [160, 26], [72, 44]], F.cervena, 6)],
  () => [...osoba(), ...pas([[124, 70], [122, 96], [118, 124], [116, 150]], [22, 27, 30, 30], SATKA), { d: kruh(116, 154, 12, 9), f: '#1b1633', o: 0.55 }, { d: 'M101 146C98 172 134 172 131 146', s: SATKA, w: 9 }, { d: 'M101 146C98 172 134 172 131 146', s: tmavsia(SATKA), w: 1.6 }, ...cip([[192, 70], [204, 100], [212, 140], [214, 180]], SATKA2, 25), ...cip([[200, 70], [194, 100], [190, 144], [188, 192]], SATKA)],
  () => [...osoba(), ...pas([[198, 70], [192, 96], [168, 120]], [24, 27, 27], SATKA2), ...cip([[156, 118], [150, 138], [144, 166], [142, 192]], SATKA2, 25), ...cip([[162, 118], [170, 138], [176, 162], [178, 184]], SATKA), ...pas([[124, 70], [128, 94], [146, 112], [176, 126]], [22, 28, 30, 22], SATKA), ...sipka([[242, 118], [232, 158], [206, 178]], F.cervena, 6)],
  () => [...osoba(), ...cip([[152, 110], [148, 136], [144, 166], [142, 194]], SATKA2, 25), ...cip([[166, 110], [172, 136], [176, 162], [178, 186]], SATKA), ...okoloKrku(SATKA, 92), ...plocha('M140 94C150 88 172 88 182 94L176 120C166 125 154 125 146 120Z', SATKA), { d: 'M150 97C158 94 166 94 172 97', s: svetlejsia(SATKA), w: 4, o: 0.6 }],
]
const dookola: readonly (() => Tvar[])[] = [
  () => [...osoba(), ...ramena(SATKA), ...cip([[132, 104], [134, 126], [134, 142]], SATKA), ...cip([[188, 104], [190, 140], [192, 196]], SATKA2)],
  () => [...osoba(), ...pas([[122, 72], [124, 92], [132, 112]], [22, 25, 26], SATKA), ...cip([[132, 104], [134, 126], [134, 148]], SATKA), ...pas([[198, 72], [194, 90], [160, 108], [122, 96], [108, 78]], [22, 26, 28, 26, 20], SATKA2), ...sipka([[252, 130], [206, 148], [120, 142], [84, 96]], F.cervena, 6)],
  () => [...osoba(), ...cip([[134, 108], [134, 140], [134, 176]], SATKA), ...cip([[186, 108], [188, 140], [188, 176]], SATKA2), ...okoloKrku(SATKA2, 88), ...okoloKrku(SATKA, 100)],
]
const uzol: readonly (() => Tvar[])[] = [
  dookola[0]!,
  () => [...osoba(), ...pas([[122, 72], [126, 94], [150, 114]], [22, 25, 25], SATKA), ...cip([[152, 110], [164, 130], [170, 150]], SATKA), ...pas([[198, 72], [194, 94], [168, 114]], [22, 25, 25], SATKA2), ...cip([[172, 108], [146, 128], [118, 156], [104, 186]], SATKA2), ...sipka([[240, 124], [216, 164], [160, 190]], F.cervena, 6)],
  () => [...osoba(), ...pas([[122, 72], [126, 94], [150, 112]], [22, 25, 25], SATKA), ...pas([[198, 72], [194, 94], [168, 112]], [22, 25, 25], SATKA2), ...pas([[160, 112], [160, 90], [160, 62], [160, 44]], [24, 28, 30, 30], SATKA2), ...cip([[156, 110], [162, 130], [166, 154]], SATKA), ...pas([[180, 98], [160, 112], [140, 118]], [22, 24, 24], SATKA2), ...sipka([[94, 168], [82, 122], [102, 82], [132, 64]], F.cervena, 6)],
  () => [...osoba(), ...cip([[158, 112], [164, 142], [168, 176]], SATKA), ...ramena(SATKA).slice(0, 3), ...ramena(SATKA2).slice(3), ...strapce(160, 190, SATKA2), ...pas([[160, 88], [160, 112], [158, 150], [158, 190]], [34, 42, 40, 34], SATKA2), { d: 'M146 100C150 130 150 160 148 184M172 100C168 130 168 160 168 184', s: tmavsia(SATKA2, 0.2), w: 2, o: 0.6 }],
]

export const KRESBY_VIAZANIA: Readonly<Record<string, readonly (() => readonly Tvar[])[]>> = { kravata: stvorka, windsor, motylik, 'satka-pariz': pariz, 'satka-dookola': dookola, 'satka-uzol': uzol }
