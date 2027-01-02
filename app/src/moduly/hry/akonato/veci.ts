// SPDX-License-Identifier: MPL-2.0
// Kresby rád pre dom, oblečenie a cestu. Skladanie trička a obrúska sa počíta (skladanie.ts), ostatné sú kreslené predmety.

import { type Bod, F, fajka, hladka, kruh, obdlz, plocha, pocet, rurka, sipka, svetlejsia, tmavsia, type Tvar, zakaz } from '../kroky/tvary'
import { type Latka, latka, odrez, ohyb, otoc, prehni, umiestni } from './skladanie'

/** Kresba ku každému kroku. Niektoré ukazujú vzor v reči používateľa (adresa na obálke), ten príde z obsahu. */
export type Kroky = readonly ((vzor?: readonly string[]) => readonly Tvar[])[]
export const posun = (m: string, t: readonly Tvar[]): Tvar[] => t.map((x) => ({ ...x, m: x.m ? `${m} ${x.m}` : m }))
export const tienPod = (x: number, y: number, rx: number, ry = 12): Tvar => ({ d: kruh(x, y, rx, ry), f: '#2a2145', o: 0.16 })
/** Kde látka bola pred prehnutím. */
export const stopa = (l: Latka): Tvar[] => l.map((v) => ({ d: `M${v.body.map((b) => b.join(' ')).join('L')}Z`, s: '#6b6788', w: 2, c: '3 6', o: 0.75 }))
export const zvisla = (x: number): [Bod, Bod] => [[x, 0], [x, 220]]
export const vodorovna = (y: number): [Bod, Bod] => [[0, y], [320, y]]

// ───────────── tričko ─────────────

const TRICKO: Latka = [{ rub: true, znak: [160, 62], body: [[142, 30], [114, 36], [62, 70], [80, 98], [112, 82], [112, 202], [208, 202], [208, 82], [240, 98], [258, 70], [206, 36], [178, 30], [170, 37], [150, 37]] }]
const kresliTricko = (l: Latka): Tvar[] => latka(l, '#36b3a8', '#23847e')
const T1 = prehni(prehni(TRICKO, ...zvisla(130), 1), ...zvisla(190), -1, { vrch: 1 })
const T2 = prehni(prehni(T1, ...zvisla(190), -1), ...zvisla(130), 1, { vrch: 1 })
const T3 = prehni(T2, ...vodorovna(116), 1)
const T4 = prehni(T3, ...vodorovna(73), 1)
const zvacsi = (l: Latka): Latka => umiestni(l, 0, 62, 2.3, [160, 52])
/** Keď je už kôpka malá, priblíži sa. */
const blizsie = (l: Latka): Latka => umiestni(l, 0, 24, 1.7, [160, 73])
const tricko: Kroky = [
  () => [...kresliTricko(TRICKO), { d: 'M143 31Q160 44 177 31', s: '#17625d', w: 3 }],
  () => [...stopa(TRICKO.map((v) => ({ ...v, body: odrez(v.body, ...zvisla(130), 1) }))), ...kresliTricko(T1), ...ohyb([130, 22], [130, 210]), ...sipka([[72, 130], [102, 112], [152, 130]])],
  () => [...stopa(T1.map((v) => ({ ...v, body: odrez(v.body, ...zvisla(190), -1) })).filter((v) => v.body.length > 2)), ...kresliTricko(T2), ...ohyb([190, 22], [190, 210]), ...sipka([[250, 130], [218, 112], [168, 130]])],
  () => [...stopa([{ rub: true, body: [[130, 116], [190, 116], [190, 202], [130, 202]] }]), ...kresliTricko(T3), ...ohyb([116, 116], [204, 116]), ...sipka([[226, 196], [236, 130], [216, 62]])],
  () => [...stopa(blizsie([{ rub: true, body: [[130, 73], [190, 73], [190, 116], [130, 116]] }])), ...kresliTricko(blizsie(T4)), ...ohyb([92, 97], [228, 97]), ...sipka([[246, 164], [260, 104], [240, 50]])],
  () => [tienPod(160, 168, 92), ...kresliTricko(zvacsi(otoc(T4, 160))), ...fajka(268, 48, 20)],
]

// ───────────── obrúsok ─────────────

const OBRUSOK: Latka = [{ rub: true, body: [[84, 34], [236, 34], [236, 186], [84, 186]] }]
const kresliObrusok = (l: Latka): Tvar[] => latka(l, '#fbf3e2', '#e77f5a')
const O1 = prehni(OBRUSOK, ...vodorovna(110), 1)
const O2 = prehni(O1, ...zvisla(160), 1)
const O3v: Latka = O2.map((v) => ({ ...v, body: v.body.map((b): Bod => [84 + (b[0] - 160) * 2, 34 + (b[1] - 34) * 2]) }))
const O3 = prehni(O3v, [84, 34], [236, 186], -1, { vrch: 1 })
const O4 = prehni(prehni(O3, ...zvisla(128), 1, { dozadu: true }), ...zvisla(192), -1, { dozadu: true })
const pribor = (x: number, y: number, druh: 'vidlicka' | 'noz' | 'lyzica', uhol = 0, k = 1): Tvar[] => {
  const kov = '#c3cede'
  const t: Tvar[] = [
    ...rurka('M0 12V70', 7, kov),
    ...(druh === 'vidlicka' ? [...plocha('M-10-34V-6C-10 8-4 12 0 14 4 12 10 8 10-6V-34H6V-10H3V-34H-3V-10H-6V-34Z', kov)] : druh === 'noz' ? plocha('M-4 14V-34C-4-40 8-32 9-12L8 14Z', kov) : plocha('M0-36C11-36 12-20 10-8 8 4 4 10 0 12-4 10-8 4-10-8-12-20-11-36 0-36Z', kov)),
    { d: druh === 'noz' ? 'M0-26V6' : 'M-5-26V-10', s: F.biela, w: 2.4, o: 0.8 },
  ]
  return posun(`translate(${x} ${y}) rotate(${uhol}) scale(${k})`, t)
}
const obrusok: Kroky = [
  () => [...kresliObrusok(OBRUSOK), ...ohyb([70, 110], [250, 110]), ...sipka([[264, 176], [284, 110], [264, 46]])],
  () => [...stopa([{ rub: true, body: [[84, 110], [236, 110], [236, 186], [84, 186]] }]), ...kresliObrusok(O1), ...ohyb([160, 22], [160, 122]), ...sipka([[96, 150], [160, 172], [224, 150]])],
  () => [...kresliObrusok(O3v), ...pocet(254, 30, '1', F.cervena, 15), ...sipka([[226, 44], [190, 66], [126, 150]]), ...ohyb([78, 28], [242, 192])],
  () => [...kresliObrusok(O3), ...ohyb([128, 22], [128, 200]), ...ohyb([192, 22], [192, 200]), ...sipka([[66, 120], [60, 204], [140, 206]]), ...sipka([[254, 120], [260, 204], [180, 206]])],
  () => [tienPod(160, 196, 70), ...kresliObrusok(O4.slice(0, -1)), ...pribor(150, 84, 'vidlicka', 0, 1.05), ...pribor(174, 90, 'noz', 0, 1.05), ...kresliObrusok(O4.slice(-1)), ...fajka(262, 50, 20)],
]

// ───────────── stôl ─────────────

const tanier: Tvar[] = [{ d: kruh(163, 117, 62), f: '#2a2145', o: 0.18 }, { d: kruh(160, 112, 62), f: '#ffffff', s: '#b9c3d8', w: 2 }, { d: kruh(160, 112, 44), f: '#f3f6fc', s: '#cfd8e8', w: 2.5 }, { d: 'M112 88C120 68 136 58 152 56', s: '#ffffff', w: 5 }]
const obrus: Tvar[] = [{ d: 'M-500 6H820V560H-500Z', f: '#f0c987' }, { d: 'M-500 6H820', s: '#d9a95d', w: 5 }, { d: Array.from({ length: 9 }, (_, i) => `M-500 ${36 + i * 46}H820`).join(''), s: '#e4b770', w: 2, o: 0.7 }]
const pohar: Tvar[] = [{ d: kruh(249, 35, 20), f: '#2a2145', o: 0.16 }, { d: kruh(246, 32, 20), f: '#d4eefb', s: '#8dbdd8', w: 2.5 }, { d: kruh(246, 32, 14), f: F.voda, o: 0.75 }, { d: 'M235 25Q239 19 246 18', s: '#ffffff', w: 4 }]
const servitka: Tvar[] = [...plocha('M26 74H54V178H26Z', '#e0574a'), { d: 'M34 74V178', s: svetlejsia('#e0574a'), w: 3, o: 0.6 }]
const STOL: readonly (readonly Tvar[])[] = [tanier, pribor(76, 104, 'vidlicka', 0, 1.3), pribor(240, 110, 'noz', 0, 1.3).map((t) => ({ ...t, m: `${t.m} scale(-1 1)` })), pribor(270, 110, 'lyzica', 0, 1.3), pohar, servitka]
const stol: Kroky = STOL.map((_, i) => () => [
  ...obrus, ...STOL.slice(0, i + 1).flat(), ...(i === 2 ? sipka([[276, 78], [254, 92], [232, 92]], F.cervena, 4.5) : []),
])

// ───────────── gombík ─────────────

const latkaPlat: Tvar[] = [{ d: 'M-500 40H820V560H-500Z', f: '#7f9fd6' }, { d: Array.from({ length: 34 }, (_, i) => `M${-500 + i * 40} 40V560`).join(''), s: '#6e8fc9', w: 3, o: 0.55 }, { d: Array.from({ length: 13 }, (_, i) => `M-500 ${56 + i * 40}H820`).join(''), s: '#93b0e2', w: 3, o: 0.55 }]
const NIT = '#fff3d6'
const nit = (d: string, w: number): Tvar[] => [{ d, s: '#c9a24a', w: w + 2.4 }, { d, s: NIT, w }]
const gombikHore = (x: number, y: number, r = 46, nite = 0): Tvar[] => [
  { d: kruh(x + 3, y + 5, r), f: '#1b1633', o: 0.26 }, { d: kruh(x, y, r), f: F.cervena, s: '#8f1b2a', w: 2.4 }, { d: kruh(x, y, r * 0.78), f: '#e9525a', s: '#b92a38', w: 2.4 }, { d: `M${x - r * 0.7} ${y - r * 0.4}Q${x - r * 0.4} ${y - r * 0.8} ${x} ${y - r * 0.84}`, s: '#ffb5b0', w: 5, o: 0.8 },
  ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]): Tvar => ({ d: kruh(x + a! * r * 0.24, y + b! * r * 0.24, r * 0.12), f: '#5e1220' })),
  ...(nite > 0 ? [{ d: `M${x - r * 0.24} ${y - r * 0.24}L${x + r * 0.24} ${y + r * 0.24}`, s: NIT, w: 3 + nite * 1.6 }] : []), ...(nite > 1 ? [{ d: `M${x + r * 0.24} ${y - r * 0.24}L${x - r * 0.24} ${y + r * 0.24}`, s: NIT, w: 3 + nite * 1.6 }] : []),
]
export const ihla = (x: number, y: number, u: number, k = 1): Tvar[] => posun(`translate(${x} ${y}) rotate(${u}) scale(${k})`, [{ d: 'M0 0 3.5-76C4-88-4-88-3.5-76Z', f: '#dfe6f0', s: '#77879b', w: 1.6 }, { d: 'M0-80V-70', s: '#55637a', w: 2 }])
const spodok = (y: number): Tvar[] => [{ d: `M-500 ${y}H820V${y + 15}H-500Z`, f: '#7f9fd6', s: '#4e6ca6', w: 1.8 }, { d: `M-500 ${y + 5}H820`, s: '#a9c1ec', w: 3, o: 0.8 }]
const gombikBok = (y: number): Tvar[] => [{ d: `M112 ${y}C112 ${y - 15} 208 ${y - 15} 208 ${y}C208 ${y + 13} 112 ${y + 13} 112 ${y}Z`, f: F.cervena, s: '#8f1b2a', w: 2.4 }, { d: `M122 ${y - 4}Q160 ${y - 14} 198 ${y - 4}`, s: '#ffb5b0', w: 4, o: 0.75 }]
const gombik: Kroky = [
  () => [tienPod(160, 196, 120), { d: 'M78 158C60 96 120 62 154 92S196 150 228 118 246 56 212 42', s: '#c9a24a', w: 6 }, { d: 'M78 158C60 96 120 62 154 92S196 150 228 118 246 56 212 42', s: NIT, w: 3.6 }, { d: 'M86 160C72 100 120 72 150 98S200 160 236 124 254 50 212 42', s: '#c9a24a', w: 6 }, { d: 'M86 160C72 100 120 72 150 98S200 160 236 124 254 50 212 42', s: NIT, w: 3.6 }, ...plocha(kruh(82, 162, 9), NIT), ...ihla(178, 118, 25, 1.05)],
  () => [...spodok(112), ...nit('M160 176V60', 4), ...plocha(kruh(160, 134, 7), NIT), ...ihla(160, 30, 180, 0.9).map((t) => t), ...sipka([[206, 186], [206, 56]])],
  () => [...latkaPlat, ...gombikHore(160, 116, 56), ...rurka('M96 116H224', 9, '#e9c48d'), ...plocha(kruh(226, 116, 8), '#c8433c'), ...sipka([[256, 48], [232, 74], [206, 96]])],
  () => [...latkaPlat, ...gombikHore(160, 116, 56, 2), ...rurka('M96 116H224', 9, '#e9c48d'), ...plocha(kruh(226, 116, 8), '#c8433c'), { d: 'M146 102 174 130M174 102 146 130', s: NIT, w: 6 }, ...nit('M174 130C206 160 232 166 250 150', 3.4), ...ihla(250, 150, 220, 0.8), ...pocet(58, 64, '5×', F.cervena, 24)],
  () => [...spodok(134), { d: 'M150 96V136M160 96V136M170 96V136', s: NIT, w: 6 }, ...[108, 115, 122, 129].map((y): Tvar => ({ d: `M144 ${y}Q160 ${y + 5} 176 ${y - 1}`, s: '#c9a24a', w: 6.5 })), ...[108, 115, 122, 129].map((y): Tvar => ({ d: `M144 ${y}Q160 ${y + 5} 176 ${y - 1}`, s: NIT, w: 4.4 })), ...gombikBok(92), ...nit('M176 128C204 122 228 124 246 110', 3.4), ...ihla(246, 110, 240, 0.8), ...sipka([[118, 168], [160, 184], [204, 168]])],
  () => [...spodok(104), ...nit('M150 66V106M160 66V106M170 66V106', 5), ...[78, 85, 92, 99].flatMap((y) => nit(`M144 ${y}Q160 ${y + 5} 176 ${y - 1}`, 4.4)), ...gombikBok(62), ...nit('M160 118V140C150 156 176 158 168 142 162 132 148 148 158 164', 4), ...plocha(kruh(160, 128, 7), NIT), ...fajka(262, 56, 20)],
]

// ───────────── košeľa ─────────────

const KOSELA = '#dfe9fb'
const CASTI: Readonly<Record<string, string>> = {
  rukavy: 'M104 58 52 92 34 176 62 184 86 118 104 104ZM216 58 268 92 286 176 258 184 234 118 216 104Z', manzety: 'M37 158 31 190 59 198 67 168ZM283 158 289 190 261 198 253 168Z',
  telo: 'M104 52H216V212H104Z', predne: 'M104 62 150 52V212H104ZM216 62 170 52V212H216Z', sedlo: 'M104 52 138 40H182L216 52V74H104Z', golier: 'M132 30 160 58 148 74 118 48ZM188 30 160 58 172 74 202 48Z',
}
export const kosela = (zvyrazni: string, chrbat = false): Tvar[] => {
  const c = (k: string): Tvar[] => plocha(CASTI[k]!, k === zvyrazni ? '#ffc93d' : KOSELA)
  return [{ d: CASTI.telo! + CASTI.rukavy!, f: '#1b1633', o: 0.2, m: 'translate(3 5)' }, ...c('rukavy'), ...c('manzety'), ...c('telo'), ...(chrbat ? [] : [...c('predne'), { d: 'M150 60H170V212H150Z', f: '#eef4ff', s: '#a9bbdc', w: 1.6 }, { d: [92, 122, 152, 182].map((y) => kruh(160, y, 3.6)).join(''), f: '#8fa4cc' }]), ...(zvyrazni === 'sedlo' || chrbat ? c('sedlo') : []), ...(chrbat ? plocha('M130 32H190L196 48H124Z', zvyrazni === 'golier' ? '#ffc93d' : KOSELA) : c('golier'))]
}
const zehlicka = (x: number, y: number, k = 1, u = 0): Tvar[] => posun(`translate(${x} ${y}) rotate(${u}) scale(${k})`, [{ d: 'M-40 20H44L40 27H-40Z', f: '#1b1633', o: 0.25 }, ...plocha('M-38 18C-38 0-20-12 6-12 26-12 40 4 44 18Z', '#3f8fd6'), { d: 'M-40 17H46V23H-40Z', f: '#d9e1ec', s: '#8c9bb0', w: 1.4 }, { d: 'M-22-10C-22-30 18-32 22-11', s: '#2a5f98', w: 9 }, { d: 'M-28 6C-22-2-10-6 4-6', s: '#a9d3f7', w: 4, o: 0.8 }])
const KOSELA_KROKY: readonly (readonly [string, number, number, boolean?])[] = [['golier', 226, 44, true], ['sedlo', 252, 50, true], ['manzety', 226, 196], ['rukavy', 226, 132], ['predne', 128, 148], ['telo', 160, 140, true]]
const koselaKroky: Kroky = [...KOSELA_KROKY.map(([k, x, y, ch]) => () => [...kosela(k, ch), ...zehlicka(x, y, 0.82)]), () => [{ d: 'M160 8C174 8 174 24 160 26L160 34', s: '#8c93a8', w: 5 }, { d: 'M92 56 160 32 228 56', s: '#c98d55', w: 9 }, ...kosela(''), ...fajka(284, 46, 20)]]

// ───────────── kanvica ─────────────

const kanvica = (o: { kamen?: boolean; voda?: number; para?: boolean; x?: number } = {}): Tvar[] => posun(`translate(${o.x ?? 0} 0)`, [
  tienPod(160, 196, 72), { d: 'M100 190H220V198H100Z', f: '#4a4462', s: '#2a2540', w: 1.6 }, { d: 'M214 84C256 84 258 158 216 160', s: '#3a3350', w: 15 }, { d: 'M214 84C256 84 258 158 216 160', s: '#665f83', w: 5, o: 0.7 }, ...plocha('M104 82 78 66 88 104Z', '#dfe8f4'), ...plocha('M104 70H216L226 188H94Z', '#dfe8f4'), { d: 'M118 86H202L210 176H110Z', f: '#eef7ff', s: '#a5b6cc', w: 1.8 },
  ...(o.voda ? [{ d: `M${118 - (1 - o.voda) * 0} ${176 - 80 * o.voda}H${202 + (1 - o.voda) * 4}L210 176H110Z`, f: F.voda, o: 0.75 }] : []), ...(o.kamen ? [{ d: 'M111 168C118 160 126 166 134 160S150 166 160 161 176 167 186 160 202 166 209 168L210 176H110Z', f: '#f2e6cf', s: '#c9b48c', w: 1.6 }, { d: 'M116 150l5 4M198 146l6 3M120 132l4 4', s: '#d9c69f', w: 4 }] : []),
  { d: 'M108 60H212L216 72H104Z', f: '#3a3350', s: '#211d36', w: 1.6 }, { d: 'M150 52H170', s: '#211d36', w: 9 }, { d: 'M126 96 120 160', s: '#ffffff', w: 6, o: 0.8 }, ...(o.para ? [{ d: 'M70 54q-10-12 0-24t0-24M88 46q-8-10 0-20t0-18', s: '#9fb2c8', w: 6, hybe: 'blika' as const }] : []),
])
const kanvicaKroky: Kroky = [
  () => [...kanvica({ kamen: true, x: -30 }), { d: 'M226 196C262 200 276 176 274 150', s: '#3a3350', w: 6 }, ...plocha(obdlz(258, 118, 32, 32, 7), '#4a4462'), { d: 'M267 118V104M281 118V104', s: '#9aa6b8', w: 5 }, ...fajka(276, 58, 18)],
  () => [...kanvica({ kamen: true, voda: 0.72 }), ...sipka([[44, 130], [44, 96]], F.modra), { d: 'M26 142q9-8 18 0t18 0', s: F.modra, w: 5 }],
  () => [...kanvica({ kamen: true, voda: 0.72, x: -40 }), { d: 'M178 34 240 52', s: '#b9c6d6', w: 8 }, ...plocha(kruh(164, 30, 20, 11), '#c3cede', 'rotate(14 164 30)'), { d: kruh(163, 26, 14, 7), f: F.biela, s: '#d5dae6', w: 1.4 }, { d: 'M152 44l-3 9M162 46v10M172 46l3 9', s: F.biela, w: 4 }, ...posun('translate(262 128)', [{ d: kruh(0, 0, 34), f: '#ffd94a', s: '#cf9f10', w: 2.4 }, { d: kruh(0, 0, 27), f: '#fff3a8' }, { d: 'M0-26V26M-22-13 22 13M-22 13 22-13', s: '#ffe06a', w: 5 }])],
  () => [...kanvica({ kamen: true, voda: 0.72, para: true }), { d: kruh(276, 62, 32), f: F.biela, s: F.tmava, w: 4 }, { t: '20 min', x: 276, y: 68, v: 17, f: F.tmava }],
  () => [...posun('translate(18 4) rotate(-38 160 130)', kanvica().slice(1)), { d: 'M74 138C60 156 58 190 58 560', s: F.voda, w: 14, o: 0.85 }, { d: 'M70 142C57 160 55 190 55 560', s: F.biela, w: 3, o: 0.8 }],
  () => [...kanvica({ voda: 0.6, para: true }), ...pocet(276, 60, '1×', F.modra, 24), ...fajka(276, 130, 20)],
]

// ───────────── triedenie odpadu ─────────────

const kos = (f: string): Tvar[] => [tienPod(112, 200, 66), ...plocha('M56 66H168L158 196H66Z', f), { d: 'M70 76 76 186', s: svetlejsia(f), w: 7, o: 0.6 }, { d: 'M98 84V184M126 84V184', s: tmavsia(f, 0.18), w: 4, o: 0.7 }, ...plocha('M48 48C48 40 54 36 62 36H162C170 36 176 40 176 48V66H48Z', tmavsia(f, 0.12)), { d: 'M62 46H150', s: svetlejsia(f), w: 5, o: 0.6 }, { d: kruh(78, 200, 9) + kruh(146, 200, 9), f: '#3a3350' }]
const flasa = (f: string, k = ''): Tvar[] => posun(k, [...plocha('M-9-52H9V-34C18-26 22-18 22-4V46C22 52 18 54 12 54H-12C-18 54-22 52-22 46V-4C-22-18-18-26-9-34Z', f), { d: 'M-13-8V42', s: F.biela, w: 5, o: 0.65 }, { d: 'M-10-58H10V-48H-10Z', f: F.modra, s: '#275f96', w: 1.4 }])
const odpad: Kroky = [
  () => [...kos('#2f74c0'), ...posun('translate(236 76) rotate(8)', [...plocha(obdlz(-38, -34, 76, 60, 3), '#fdfbf2'), { d: 'M-28-20H28M-28-8H4M-28 4H4M-28 15H28', s: '#9a95ad', w: 4 }, { d: obdlz(10, -12, 20, 18), f: '#b9c6d6' }]), ...posun('translate(244 156) rotate(-6)', [...plocha(obdlz(-38, -26, 76, 52, 3), '#d9a96a'), { d: 'M-38-6H38M0-26V-6', s: '#a87738', w: 3.5 }])],
  () => [...kos('#f5c02c'), ...flasa('#bfe6f7', 'translate(222 78) rotate(-10)'), ...posun('translate(262 150) rotate(6)', [...plocha('M-26-26H26L20 30H-20Z', '#fdfdff'), { d: 'M-28-28H28', s: '#9db4d4', w: 6 }, { d: 'M-16-10H16V10H-16Z', f: '#f2a93b' }])],
  () => [...kos('#35a268'), ...flasa('#4f9a6b', 'translate(224 84) scale(1.05)').slice(0, -1), ...posun('translate(268 138)', [...plocha('M-24-34H24V34C24 40 20 42 14 42H-14C-20 42-24 40-24 34Z', '#dff2fb'), { d: 'M-26-38H26V-26H-26Z', f: '#c9d2de', s: '#8c9bb0', w: 1.6 }, { d: 'M-14-16V28', s: F.biela, w: 6 }])],
  () => [...kos('#dd3d3d'), ...posun('translate(226 88) rotate(-8)', [...plocha('M-24-34H24V36H-24Z', '#c3cede'), { d: kruh(0, -34, 24, 8), f: '#e9eef5', s: '#8c9bb0', w: 1.8 }, { d: 'M-24-14H24M-24 16H24', s: '#8c9bb0', w: 2.4 }, { d: 'M-14-20V28', s: F.biela, w: 5, o: 0.8 }]), ...posun('translate(268 146) rotate(8)', [...plocha('M-17-34H17L20-26V30L16 38H-16L-20 30V-26Z', '#3f8fd6'), { d: 'M-17-34H17', s: '#e9eef5', w: 5 }, { d: 'M-10-20V26', s: F.biela, w: 4, o: 0.7 }])],
  () => [...kos('#f2862e'), ...posun('translate(240 112)', [...plocha('M-34-34-10-62H34L34-34V62H-34Z', '#fdfdff'), { d: 'M-34-34H34M-10-62-10-34', s: '#a9bbdc', w: 2.4 }, { d: 'M-34-6H34V32H-34Z', f: '#58b08a' }, { d: 'M-18 24C-16 2 14 2 18 22', s: '#fdfdff', w: 6 }, ...plocha(kruh(14, -48, 7, 5), '#dd3d3d')])],
  () => [...kos('#8a5a36'), ...posun('translate(228 84)', [...plocha('M-12-30C-24-20-22-8-10-6-10 4-24 6-22 22-10 30 12 30 22 22 24 6 10 4 10-6 22-8 24-20 12-30 4-24-4-24-12-30Z', '#fdf3d2'), { d: 'M-12-30C-4-24 4-24 12-30M-22 22C-10 30 12 30 22 22', s: '#dd3d3d', w: 7 }, { d: kruh(-3, 0, 2.4, 4) + kruh(4, 4, 2.4, 4), f: '#5a3526' }]), ...posun('translate(262 152) rotate(24)', [...plocha('M0-34C26-24 26 14 0 34-26 14-26-24 0-34Z', '#5fb35a'), { d: 'M0-26V34M0-8 12-16M0 6-13-4M0 16 12 8', s: '#2f7a3c', w: 3 }])],
  // Nápojový kartón, nie fľaša: zálohované fľaše sa nestláčajú.
  () => [...posun('translate(84 106)', [...plocha('M-34-34-10-62H34L34-34V62H-34Z', '#fdfdff'), { d: 'M-34-34H34M-10-62-10-34', s: '#a9bbdc', w: 2.4 }, { d: 'M-34-6H34V32H-34Z', f: '#58b08a' }, { d: 'M-18 24C-16 2 14 2 18 22', s: '#fdfdff', w: 6 }]), ...sipka([[132, 106], [172, 106]]), ...posun('translate(236 124) rotate(-7)', [...plocha('M-52-10 44-18 56 8-42 20Z', '#fdfdff'), { d: 'M-20-12.700 20-16 31 11-9 16Z', f: '#58b08a' }, { d: 'M-52-10 31 11M44-18-42 20', s: '#a9bbdc', w: 2.200 }]), ...fajka(272, 58, 20)],
]

// ───────────── fľaky ─────────────

const skvrna = (f: string): Tvar[] => [{ d: 'M78 96C86 80 108 86 118 78 134 72 144 90 138 104 148 118 134 134 120 128 108 140 88 134 86 122 72 118 70 104 78 96Z', f, o: 0.92 }, { d: kruh(150, 84, 5) + kruh(72, 134, 4), f, o: 0.9 }, { d: 'M92 98Q100 90 110 92', s: svetlejsia(f), w: 4, o: 0.5 }]
const platno = (f: string): Tvar[] => [{ d: 'M26 44C60 30 170 32 188 46 200 90 196 150 186 186 140 200 60 198 28 184 16 140 18 90 26 44Z', f: '#1b1633', o: 0.18, m: 'translate(3 5)' }, ...plocha('M26 44C60 30 170 32 188 46 200 90 196 150 186 186 140 200 60 198 28 184 16 140 18 90 26 44Z', '#f7f3ff'), { d: 'M40 60C36 100 38 140 46 170M172 60C178 100 176 140 168 172', s: '#dad2ec', w: 5 }, ...skvrna(f)]
const kvapka = (x: number, y: number, k: number, t = ''): Tvar[] => [{ d: 'M0-34C18-10 26 4 26 16A26 26 0 0 1-26 16C-26 4-18-10 0-34Z', f: F.voda, s: '#3b93c4', w: 2, m: `translate(${x} ${y}) scale(${k})` }, { d: 'M-13 16A13 13 0 0 0-4 28', s: F.biela, w: 5, m: `translate(${x} ${y}) scale(${k})` }, ...(t ? [{ t, x, y: y + 16, v: 20, f: '#12486a' }] : [])]
export const saponat: Tvar[] = posun('translate(258 118)', [...plocha('M-28-30C-28-42-14-46-10-52H10C14-46 28-42 28-30V52C28 58 24 60 18 60H-18C-24 60-28 58-28 52Z', '#58b08a'), { d: 'M-9-66H9V-50H-9Z', f: F.biela, s: '#a9b9a9', w: 1.6 }, { d: 'M-18-26V46', s: '#b6e6cd', w: 6, o: 0.8 }, { d: obdlz(-16, -8, 34, 34, 5), f: F.biela }, { d: kruh(-4, 8, 7) + kruh(8, 14, 5) + kruh(7, 1, 4), f: '#9fdcf7', s: '#5aa7cc', w: 1.4 }])
const flaky: Kroky = [
  () => [...platno('#e0574a'), ...posun('translate(256 116)', [...plocha('M-34-46C-10-54 18-52 34-44L30 46C10 54-14 54-32 46Z', '#9fb8e6'), { d: 'M-34-20H32', s: '#7d9bd0', w: 3, c: '6 6' }, { d: kruh(0, 14, 13), f: '#cfe0ff', s: '#5f7fbd', w: 2 }]), ...fajka(286, 50, 18)],
  () => [...platno('#b3192c'), ...kvapka(258, 104, 1.35, '❄'), ...zakaz(300, 196, 0).slice(0, 0)],
  () => [...platno('#e9c04a'), ...saponat],
  () => [...platno('#8a5a36'), ...kvapka(232, 84, 1), ...posun('translate(20 42) scale(.9)', saponat)],
  () => [...platno('#8e1f4f'), ...posun('translate(256 108)', [...plocha('M-38-20C-20-34 20-34 38-18 46 6 40 30 30 40-4 50-30 44-38 34-46 16-44-4-38-20Z', F.biela), { d: 'M-26-12C-10-22 12-20 26-10M-28 12C-8 2 14 4 30 14', s: '#d5dae6', w: 4 }, { d: kruh(0, 18, 16, 11), f: '#8e1f4f', o: 0.45 }]), ...sipka([[256, 30], [256, 66]])],
  () => [...platno('#5d9a45'), ...saponat, ...posun('translate(196 176) rotate(-18)', [...rurka('M-38 0H34', 12, '#e9c48d'), { d: 'M8 8V20M16 8V20M24 8V20M32 8V20', s: '#6b6788', w: 4 }])],
  () => [...platno('#f3a0c0'), ...posun('translate(258 110)', [...plocha('M-38-20 0-42 38-22 36 22 0 44-36 24Z', '#cdeefb'), { d: 'M-38-20 0 0 38-22M0 0V44', s: '#7fb9d6', w: 2.4 }, { d: 'M-28-8-10 2', s: F.biela, w: 6 }])],
  () => [...posun('translate(-20 0)', [...plocha('M66 76H122V180C122 188 118 192 110 192H78C70 192 66 188 66 180Z', '#f5f7fb'), { d: 'M78 56H110V76H78Z', f: '#e0574a', s: '#8f1b2a', w: 1.6 }, { d: obdlz(74, 104, 40, 50, 4), f: '#b9c6d6' }]), ...posun('translate(114 0)', [...plocha('M76 84C76 76 84 70 88 62H104C108 70 116 76 116 84V182C116 188 112 192 106 192H86C80 192 76 188 76 182Z', '#f6e7a8'), { d: 'M86 46H106V62H86Z', f: '#58b08a', s: '#2f7a5c', w: 1.6 }]), ...zakaz(148, 124, 84)],
]

// ───────────── značky na praní ─────────────

const stitok: Tvar[] = [{ d: 'M-500 0H820V34H-500Z', f: '#5b6fae' }, { d: 'M-500 26H820', s: '#8ea0d8', w: 3, c: '9 7' }, { d: 'M62 34H262V196C240 204 84 204 62 196Z', f: '#1b1633', o: 0.18, m: 'translate(3 5)' }, { d: 'M62 30H262V196C240 204 84 204 62 196Z', f: '#fffdf6', s: '#d5cbb7', w: 2 }]
const Z = '#3a3350'
const umyvadlo = (t = ''): Tvar[] => [{ d: 'M102 92Q116 82 130 92T158 92 186 92 214 92 222 90L212 152H112Z', f: '#bfe6f7' }, { d: 'M92 76 108 156H216L232 76', s: Z, w: 8 }, { d: 'M100 92Q114 82 128 92T156 92 184 92 212 92 226 90', s: '#3f8fd6', w: 6 }, ...(t ? [{ t, x: 162, y: 138, v: 36, f: Z }] : [])]
const znacky: Kroky = [
  () => [...stitok, ...umyvadlo('40')],
  () => [...stitok, ...umyvadlo(), { d: 'M150 62V104M162 58V104M174 62V104M138 100C134 90 126 92 130 104L144 128H174C182 120 184 108 184 82', s: '#c98a5e', w: 11 }, { d: 'M150 62V104M162 58V104M174 62V104M184 82C184 108 182 120 174 126H146', s: '#f2bd97', w: 7 }],
  () => [...stitok, { d: 'M162 62 218 156H106Z', f: '#fdf3d2', s: Z, w: 8 }],
  () => [...stitok, { d: 'M112 62H212V162H112Z', f: '#fdf3d2', s: Z, w: 8 }, { d: kruh(162, 112, 38), f: '#ffe2a8', s: Z, w: 7 }, { d: kruh(150, 112, 5) + kruh(174, 112, 5), f: Z }],
  () => [...stitok, { d: 'M98 150C98 112 124 104 158 104H200L214 150Z', f: '#cfe3fb', s: Z, w: 8 }, { d: 'M132 104C132 78 158 76 188 78L200 104', s: Z, w: 8 }, { d: kruh(146, 130, 5) + kruh(166, 130, 5), f: Z }],
  () => [...stitok, { d: kruh(162, 112, 46), f: '#e9def8', s: Z, w: 8 }, { d: 'M148 134 162 92 176 134M152 121H172', s: Z, w: 7 }],
  () => [...stitok, { d: 'M94 56 108 126H216L230 56', s: Z, w: 8 }, { d: 'M102 72Q116 62 130 72T158 72 186 72 214 72 224 70', s: '#3f8fd6', w: 6 }, { d: 'M112 148H212M112 168H212', s: F.cervena, w: 8 }],
  () => [...stitok, ...umyvadlo(), { d: 'M88 62 236 170M236 62 88 170', s: F.cervena, w: 10 }],
]

// ───────────── kufor ─────────────

const kuforPrazdny: Tvar[] = [tienPod(160, 206, 140), ...[78, 242].flatMap((x) => plocha(obdlz(x - 12, 194, 24, 16, 6), '#3a3350')), ...plocha(obdlz(38, 26, 244, 170, 20), '#e07a3f'), { d: obdlz(50, 38, 220, 146, 12), f: '#fbe6cf', s: '#b85a26', w: 2 }, { d: 'M134 26V14H186V26', s: '#8f4a22', w: 9 }]
const topanky: Tvar[] = [[74, 160], [136, 160]].flatMap(([x, y]) => posun(`translate(${x} ${y})`, [...plocha('M-20 14C-20-4-16-16-6-16 2-16 4-6 14-2 26 2 32 6 32 14Z', '#4f8fd0'), { d: 'M-20 14H32', s: F.biela, w: 6 }, { d: 'M0-6 6-1M6-10 13-4', s: F.biela, w: 3 }]))
const rolky: Tvar[] = ([['#36b3a8', 66, 62], ['#e8738a', 66, 88], ['#ffc93d', 66, 114], ['#7f6fd0', 154, 62], ['#58b08a', 154, 88], ['#3f8fd6', 154, 114]] as const).flatMap(([f, x, y]) => [...rurka(`M${x} ${y}H${x + 62}`, 22, f), { d: kruh(x + 66, y, 7, 9), s: tmavsia(f), w: 2.4 }])
const ponozky: Tvar[] = [[196, 156], [218, 166], [236, 148], [182, 172]].flatMap(([x, y], i) => plocha(kruh(x!, y!, 12, 10), ['#e0574a', '#36b3a8', '#f2a93b', '#7f6fd0'][i]!))
const koselaHore: Tvar[] = posun('translate(96 44)', [...plocha(obdlz(0, 0, 128, 84, 8), '#dfe9fb'), ...plocha('M44 0H84L74 22 64 12 54 22Z', '#ffffff'), { d: 'M64 24V84', s: '#a9bbdc', w: 2 }, { d: kruh(64, 38, 3) + kruh(64, 56, 3) + kruh(64, 74, 3), f: '#8fa4cc' }])
const kufor: Kroky = [
  () => [...kuforPrazdny, ...topanky, ...sipka([[226, 84], [214, 124], [186, 152]])],
  () => [...kuforPrazdny, ...topanky, ...rolky],
  () => [...kuforPrazdny, ...topanky, ...rolky, ...ponozky],
  () => [...kuforPrazdny, ...topanky, ...rolky, ...ponozky, ...koselaHore],
  () => [tienPod(160, 200, 110), { d: 'M76 74H244L236 190H84Z', f: '#d4eefb', s: '#7fb9d6', w: 2.4, o: 0.85 }, ...posun('translate(118 128)', [...plocha(obdlz(-16, -28, 32, 62, 8), '#e8738a'), { d: 'M-9-42H9V-28H-9Z', f: F.biela, s: '#b9c3d8', w: 1.6 }]), ...posun('translate(164 136)', [...plocha(obdlz(-13, -24, 26, 50, 7), '#58b08a'), { d: 'M-8-34H8V-24H-8Z', f: F.biela, s: '#b9c3d8', w: 1.6 }]), ...posun('translate(206 130) rotate(8)', [...rurka('M0-26V30', 9, '#3f8fd6'), { d: 'M-5-34H7V-18H-5Z', f: F.biela, s: '#b9c3d8', w: 1.4 }]), { d: 'M72 66H248V80H72Z', f: '#3f8fd6', s: '#275f96', w: 1.8 }, { d: 'M238 66V80', s: F.biela, w: 7 }, { d: 'M96 92 90 176', s: F.biela, w: 6, o: 0.8 }],
  () => [tienPod(160, 204, 92), { d: 'M118 68C118 34 202 34 202 68', s: '#3f5f8a', w: 11 }, ...plocha('M84 76C84 64 92 58 104 58H216C228 58 236 64 236 76V186C236 196 230 200 220 200H100C90 200 84 196 84 186Z', '#4f7fb8'), ...plocha(obdlz(104, 122, 112, 62, 12), '#6a99d2'), { d: 'M104 136H216', s: '#2f5a8a', w: 4 }, ...posun('translate(70 62) rotate(-12)', [...plocha(obdlz(-22, -30, 44, 60, 5), '#8f2f4f'), { d: kruh(0, -6, 11), s: '#ffd257', w: 3 }, { d: 'M-12 16H12', s: '#ffd257', w: 3.4 }]), ...posun('translate(262 76) rotate(10)', [...plocha(obdlz(-18, -12, 36, 30, 7), F.biela), { d: 'M-7-12V-24M7-12V-24', s: '#8c9bb0', w: 5 }, { d: 'M0 18C0 44-24 40-22 62', s: '#c9d2de', w: 5 }])],
]

// ───────────── darček ─────────────

const PAPIER = '#e0574a'
const bodky = (d: string): Tvar => ({ d, f: '#ffd9a0', o: 0.85 })
const papierVzor = (x: number, y: number, w: number, h: number): Tvar => bodky(Array.from({ length: Math.floor(w / 24) * Math.floor(h / 24) }, (_, i) => kruh(Math.round(x + 14 + (i % Math.floor(w / 24)) * 24), Math.round(y + 14 + Math.floor(i / Math.floor(w / 24)) * 24), 3)).join(''))
const krabica = (x: number, y: number, w: number, h: number): Tvar[] => [{ d: obdlz(x + 4, y + 6, w, h, 4), f: '#1b1633', o: 0.22 }, ...plocha(obdlz(x, y, w, h, 4), '#d9a96a'), { d: `M${x} ${y + h / 2}H${x + w}`, s: '#b98647', w: 8, o: 0.55 }, { d: `M${x + 8} ${y + 7}H${x + w - 12}`, s: '#f0cd98', w: 4 }]
const zabalena = (bok: boolean): Tvar[] => [{ d: obdlz(74, 54, 180, 116, 3), f: '#1b1633', o: 0.22 }, ...plocha(obdlz(70, 48, 180, 116, 3), PAPIER), papierVzor(74, 52, 172, 108), { d: 'M70 110H250', s: tmavsia(PAPIER, 0.3), w: 2.4 }, { d: obdlz(146, 102, 28, 16, 2), f: '#ffffff', o: 0.72 }, ...(bok ? [] : [])]
const darcek: Kroky = [
  () => [{ d: obdlz(34, 24, 260, 180, 2), f: '#1b1633', o: 0.18, m: 'translate(3 4)' }, { d: obdlz(34, 24, 260, 180, 2), f: '#fff3e2', s: '#d9c2a0', w: 2 }, ...krabica(92, 78, 144, 72), ...sipka([[164, 72], [164, 32]], F.modra, 4.5), ...sipka([[164, 156], [164, 196]], F.modra, 4.5), ...sipka([[86, 114], [44, 114]], F.modra, 4.5), ...sipka([[242, 114], [284, 114]], F.modra, 4.5)],
  () => [{ d: obdlz(40, 70, 250, 130, 2), f: '#fff3e2', s: '#d9c2a0', w: 2 }, ...krabica(92, 78, 144, 92), ...plocha('M40 20H290V112H40Z', PAPIER), papierVzor(44, 22, 244, 90), { d: 'M40 112H290', s: tmavsia(PAPIER, 0.35), w: 2.4 }, ...plocha('M40 204H290V146H40Z', PAPIER), papierVzor(44, 150, 244, 50), ...sipka([[306, 196], [316, 160], [302, 126]])],
  () => [...zabalena(false), ...plocha('M250 48 292 70V142L250 164Z', svetlejsia(PAPIER, 0.15)), ...plocha('M70 48 28 70V142L70 164Z', svetlejsia(PAPIER, 0.15)), ...sipka([[296, 40], [286, 62], [268, 82]], F.cervena, 5), ...sipka([[296, 178], [286, 154], [268, 134]], F.cervena, 5)],
  () => [tienPod(160, 190, 120), ...plocha(obdlz(62, 48, 196, 128, 4), PAPIER), ...plocha('M62 48H258L216 104H104Z', svetlejsia(PAPIER, 0.2)), ...plocha('M62 176H258L196 92H124Z', svetlejsia(PAPIER, 0.34)), { d: 'M62 48 124 112M258 48 196 112', s: tmavsia(PAPIER, 0.3), w: 2 }, { d: obdlz(142, 84, 36, 20, 2), f: '#ffffff', o: 0.78 }, ...sipka([[160, 206], [160, 150]], F.cervena, 5.5)],
  () => [...zabalena(true).slice(0, 3), { d: 'M150 48H172V164H150Z', f: '#ffd257', s: '#c98a0b', w: 1.6 }, { d: 'M70 95H250V117H70Z', f: '#ffd257', s: '#c98a0b', w: 1.6 }, { d: 'M155 50V94M76 100H148', s: '#fff0b5', w: 4, o: 0.8 }, ...[-1, 1].flatMap((s) => [...plocha(`M${161 + s * 4} 106C${161 + s * 20} 74 ${161 + s * 62} 68 ${161 + s * 60} 92 ${161 + s * 58} 112 ${161 + s * 24} 114 ${161 + s * 4} 106Z`, '#ffc02e'), ...plocha(`M${161 + s * 3} 108L${161 + s * 42} 146 ${161 + s * 26} 150 ${161 + s * 22} 160Z`, '#ffc02e')]), ...plocha(kruh(161, 106, 11, 10), '#f2a31c')],
]

export const KRESBY_VECI: Readonly<Record<string, Kroky>> = { tricko, obrusok, stol, gombik, kosela: koselaKroky, kanvica: kanvicaKroky, odpad, flaky, znacky, kufor, darcek }
