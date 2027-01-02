// SPDX-License-Identifier: MPL-2.0
// Kresby rád: previazaný balík, adresa na obálke, pohovor a žiadosť. Mená a adresy na obálke sú vzor z obsahu, v každej reči
// vymyslený; kresby pre prácu ukazujú veci, ktoré treba pripraviť.

import { bublina, F, fajka, hlava, kruh, obdlz, plocha, pocet, ruka, rurka, sipka, svetlejsia, tmavsia, trup, type Tvar } from '../kroky/tvary'
import { AMBULANCNY_TUHY, lana } from './lano'
import { kosela, type Kroky, posun, tienPod } from './veci'

// ───────────── previazať balík ─────────────

const SPAGAT = '#f3deb0'
const SPAGAT_W = 9
const spagat = (d: string, w = SPAGAT_W): Tvar[] => [{ d, s: '#1b1633', w: w + 1, o: 0.2, m: 'translate(2 4)' }, ...rurka(d, w, SPAGAT)]
const [BX, BY, BW, BH] = [56, 42, 208, 136]
const balikTvar = (spodok = false): Tvar[] => {
  const f = spodok ? '#b9854c' : '#d19a5b'
  return [
    { d: obdlz(BX + 4, BY + 7, BW, BH, 6), f: '#1b1633', o: 0.24 }, ...plocha(obdlz(BX, BY, BW, BH, 6), f),
    ...(spodok ? [{ d: `M${BX + 8} ${BY + 8}H${BX + BW - 8}V${BY + BH - 8}H${BX + 8}Z`, s: '#94652f', w: 2, c: '2 7' }] : [{ d: `M${BX + 10} ${BY + 8}H${BX + BW - 14}`, s: svetlejsia(f, 0.5), w: 4, o: 0.9 }]),
  ]
}
const NAPLOCHO = `M${BX} 110H${BX + BW}`
/** Oba konce sa naspodku do seba zaklesnú: jeden ide navrchu, potom popod druhý. */
const ZAKLESNUTE: readonly string[] = [`M${BX - 2} 122H172V${BY - 2}C172 30 184 20 200 14`, `M${BX + BW + 2} 98H148V${BY + BH + 2}C148 190 136 200 120 206`]
const maslaZoSpagatu: readonly Tvar[] = [
  ...[-1, 1].flatMap((s) => [...spagat(`M${160 + s * 4} 108C${160 + s * 18} 70 ${160 + s * 72} 66 ${160 + s * 66} 96 ${160 + s * 60} 120 ${160 + s * 24} 118 ${160 + s * 4} 112`, 8), ...spagat(`M${160 + s * 4} 114C${160 + s * 16} 132 ${160 + s * 34} 142 ${160 + s * 40} 160`, 8)]), ...plocha(kruh(160, 110, 11, 10), SPAGAT), { d: 'M153 106Q160 101 167 106', s: '#fff8e2', w: 3 },
]
const balik: Kroky = [
  () => [...balikTvar(), ...spagat(`M${BX} 110C30 112 20 124 16 150M${BX + BW} 110C290 112 300 124 304 150`), ...spagat(NAPLOCHO), ...sipka([[160, 26], [160, 90]])],
  () => [...balikTvar(true), ...ZAKLESNUTE.flatMap((d) => spagat(d, 11)), ...rurka('M135 122H162', 11, SPAGAT).map((t, i): Tvar => ({ ...t, d: i ? t.d! : 'M137 122H160', ostre: true })), ...sipka([[204, 150], [216, 110], [204, 60]], F.cervena, 5), ...sipka([[110, 66], [100, 110], [112, 158]], F.cervena, 5)],
  () => [...balikTvar(), ...spagat(NAPLOCHO), ...spagat(`M160 ${BY - 1}V76C160 88 172 92 190 88`), ...spagat(`M160 ${BY + BH + 1}V146C160 134 148 130 130 134`), ...sipka([[132, 22], [132, 84]]), ...sipka([[188, 200], [188, 136]])],
  () => [...balikTvar(), ...spagat(`M146 ${BY - 1}V124C146 142 174 142 174 124`), ...spagat(NAPLOCHO), ...spagat('M174 126V100C174 84 190 76 214 68'), ...spagat(`M160 ${BY + BH + 1}V164C160 150 180 148 206 156`), ...sipka([[120, 58], [120, 148], [160, 158], [196, 130], [196, 96]], F.cervena, 5, 20)],
  () => [...balikTvar(), ...spagat(NAPLOCHO), ...spagat(`M160 ${BY}V${BY + BH}`), ...posun('translate(153 110) rotate(90) scale(.5) translate(-160 -112)', lana(AMBULANCNY_TUHY.map((p) => ({ ...p, farba: SPAGAT, body: p.body.slice(2) })), 19)), ...sipka([[118, 52], [84, 30]], F.cervena, 5), ...sipka([[118, 168], [84, 190]], F.cervena, 5), ...pocet(276, 30, '2×', F.modra, 21)],
  () => [...balikTvar(), ...spagat(NAPLOCHO), ...spagat(`M160 ${BY}V${BY + BH}`), ...maslaZoSpagatu, ...fajka(288, 32, 20)],
]

// ───────────── adresa ─────────────

const PAPIER = '#fffdf6'
const ATRAMENT = '#2f3f78'
const text = (t: string | undefined, x: number, y: number, v: number, f = ATRAMENT): Tvar[] => (t ? [{ t, x, y, v, f, zlava: true }] : [])
/** Veľkosť písma, pri ktorej sa aj najdlhší riadok zmestí do šírky `w`; azbuka je širšia. */
const pismo = (riadky: readonly string[], w: number, najviac: number): number => Math.min(najviac, Math.round((w * 10) / (Math.max(1, ...riadky.map((r) => r.length)) * 0.62)) / 10)
/** Pero, hrot je v `x`, `y`. */
const pero = (x: number, y: number, k = 1, u = 0): Tvar[] => posun(`translate(${x} ${y}) rotate(${40 + u}) scale(${k})`, [
  { d: 'M-5-14H5V-84C5-90-5-90-5-84Z', f: '#1b1633', o: 0.2, m: 'translate(5 1)' }, ...plocha('M0 0-5-15H5Z', '#dfe6f0'), ...plocha('M-5.500-15H5.500V-80C5.500-88-5.500-88-5.500-80Z', '#2f9a6a'), { d: 'M-5.500-22H5.500M-5.500-56H5.500', s: '#ffd257', w: 4, ostre: true }, { d: 'M-2-28V-50M-2-62V-78', s: '#b6e6cd', w: 2.4 },
])
const zvyrazni = (x: number, y: number, w: number, h: number): Tvar => ({ d: obdlz(x, y, w, h, 5), f: '#ffe28a' })
const znamka = (x: number, y: number, u = 0): Tvar[] => posun(`translate(${x} ${y}) rotate(${u})`, [
  { d: obdlz(2, 3, 42, 50), f: '#1b1633', o: 0.22 }, { d: obdlz(0, 0, 42, 50), f: F.biela, s: '#a9a594', w: 1 }, { d: obdlz(0, 0, 42, 50), s: F.biela, w: 5, c: '.1 7' }, { d: obdlz(5, 5, 32, 40), f: '#e0574a' },
  { d: 'M21 38V24M21 34C14 34 11 30 11 26 17 26 21 29 21 34C21 29 25 26 31 26 31 30 28 34 21 34', f: '#8fd096', s: '#e8f7e4', w: 2 }, { d: [0, 1, 2, 3, 4].map((i) => kruh(Math.round(21 + Math.cos(i * 1.257) * 6), Math.round(17 + Math.sin(i * 1.257) * 6), 4)).join(''), f: '#ffd9e2' }, { d: kruh(21, 17, 3.5), f: '#ffc93d' },
])
/** Obálka spredu; `n` je koľko riadkov príjemcu je už napísaných, `teraz` zvýraznený riadok. */
const obalka = (vzor: readonly string[], o: { readonly n: number; readonly teraz?: number; readonly od?: boolean; readonly odTeraz?: boolean }): Tvar[] => [
  { d: obdlz(18, 22, 288, 178, 8), f: '#1b1633', o: 0.2, m: 'translate(2 5)' }, ...plocha(obdlz(16, 20, 288, 178, 8), PAPIER), { d: 'M24 26H290', s: F.biela, w: 4 },
  { d: obdlz(242, 36, 42, 50, 2), s: '#b9b4a2', w: 2, c: '5 5' },
  ...(o.odTeraz ? [zvyrazni(25, 33, 154, 58)] : []), ...(o.od ? vzor.slice(3, 6).flatMap((t, i) => text(t, 31, 48 + i * 17, pismo(vzor.slice(3, 6), 146, 12.5))) : []),
  ...(o.teraz === undefined ? [] : [zvyrazni(118, 106 + o.teraz * 26, 177, 24)]),
  ...[0, 1, 2].flatMap((i) => (i < o.n ? text(vzor[i], 125, 123.5 + i * 26, pismo(vzor.slice(0, 3), 166, 15.5)) : [{ d: `M125 ${127 + i * 26}H286`, s: '#cfcab8', w: 2, c: '2 6' }])),
]
/** Škatuľa zboku zhora so štítkom na najväčšej stene. */
const skatula: readonly Tvar[] = [
  tienPod(166, 204, 140, 10), ...plocha('M22 70 62 34H302L262 70Z', '#e3b679'), ...plocha('M262 70 302 34V158L262 200Z', '#b07a42'), ...plocha('M22 70H262V200H22Z', '#d19a5b'), { d: 'M128 70 168 34H188L148 70V92H128Z', f: '#f6e4bd', o: 0.75 }, { d: 'M30 78H254', s: '#eec690', w: 3.4, o: 0.9 },
]
const adresa: Kroky = [
  (v = []) => [...obalka(v, { n: 1, teraz: 0 }), ...pero(280, 126, 0.6)],
  (v = []) => [...obalka(v, { n: 2, teraz: 1 }), ...pero(280, 152, 0.6)],
  (v = []) => [...obalka(v, { n: 3, teraz: 2 }), ...pero(280, 178, 0.6)],
  (v = []) => [...obalka(v, { n: 3, od: true, odTeraz: true }), ...pero(182, 88, 0.62)],
  (v = []) => [...obalka(v, { n: 3, od: true }), ...znamka(186, 44, -8), ...sipka([[236, 62], [270, 62]], F.cervena, 5)],
  (v = []) => [...skatula, { d: obdlz(44, 88, 190, 100, 4), f: '#1b1633', o: 0.2, m: 'translate(2 4)' }, ...plocha(obdlz(44, 88, 190, 100, 4), PAPIER), ...v.slice(3, 6).flatMap((t, i) => text(t, 52, 102 + i * 12, pismo(v.slice(3, 6), 170, 9.5))), ...v.slice(0, 3).flatMap((t, i) => text(t, 92, 147 + i * 16.5, pismo(v.slice(0, 3), 136, 13.5))), ...posun('translate(236 52) skewX(-48)', [{ d: obdlz(-30, -13, 60, 26, 2), f: PAPIER, s: '#8f6230', w: 1.4 }, { d: 'M-22-6H6M-22 0H12M-22 6H2', s: '#a9a594', w: 2.6 }, { d: 'M-26-11 26 11M26-11-26 11', s: F.cervena, w: 4.5 }])],
]

// ───────────── veci do práce ─────────────

const hodiny = (x: number, y: number, r: number, h: number, m: number): Tvar[] => {
  const ruc = (u: number, l: number): string => `M${x} ${y}L${Math.round((x + Math.sin(u) * l) * 10) / 10} ${Math.round((y - Math.cos(u) * l) * 10) / 10}`
  return [
    { d: kruh(x + 2, y + 4, r), f: '#1b1633', o: 0.22 }, { d: kruh(x, y, r), f: F.biela, s: F.tmava, w: r * 0.13 }, { d: Array.from({ length: 12 }, (_, i) => { const u = (i * Math.PI) / 6; const q = i % 3 ? 0.78 : 0.7; return `M${Math.round((x + Math.sin(u) * r * q) * 10) / 10} ${Math.round((y - Math.cos(u) * r * q) * 10) / 10}L${Math.round((x + Math.sin(u) * r * 0.84) * 10) / 10} ${Math.round((y - Math.cos(u) * r * 0.84) * 10) / 10}` }).join(''), s: '#8c93a8', w: r * 0.07 },
    { d: ruc(((h + m / 60) * Math.PI) / 6, r * 0.44), s: F.tmava, w: r * 0.14 }, { d: ruc((m * Math.PI) / 30, r * 0.66), s: F.cervena, w: r * 0.1 }, { d: kruh(x, y, r * 0.09), f: F.tmava },
  ]
}
const kalendar = (x: number, y: number, den: number, k = 1): Tvar[] => posun(`translate(${x} ${y}) scale(${k})`, [
  { d: obdlz(4, 7, 150, 150, 12), f: '#1b1633', o: 0.22 }, ...plocha(obdlz(0, 0, 150, 150, 12), PAPIER), ...plocha('M0 36V12C0 4 4 0 12 0H138C146 0 150 4 150 12V36Z', F.cervena), { d: 'M14 8H120', s: '#ff9a94', w: 4, o: 0.8 }, ...[36, 114].flatMap((a) => rurka(`M${a} -10V12`, 8, '#c3cede')),
  { d: Array.from({ length: 21 }, (_, i) => (i === den ? '' : obdlz(13 + (i % 7) * 18, 50 + Math.floor(i / 7) * 32, 14, 18, 3))).join(''), f: '#d9dfec' }, { d: obdlz(13 + (den % 7) * 18, 50 + Math.floor(den / 7) * 32, 14, 18, 3), f: F.cervena }, { d: kruh(20 + (den % 7) * 18, 59 + Math.floor(den / 7) * 32, 17, 18), s: F.cervena, w: 4.5 },
])
/** Dom firmy alebo školy. */
const budova = (x: number, y: number, k = 1): Tvar[] => posun(`translate(${x} ${y}) scale(${k})`, [
  { d: 'M-34 44V-30H34V44Z', f: '#1b1633', o: 0.2, m: 'translate(3 4)' }, ...plocha('M-34 44V-30H34V44Z', '#7fa8dc'), ...plocha('M-40-30H40V-40H-40Z', '#4f7fb8'), { d: [-22, 0, 22].flatMap((a) => [-18, 2].map((b) => obdlz(a - 7, b - 6, 14, 13, 2))).join(''), f: '#fff3c4', s: '#4f7fb8', w: 1.6 }, ...plocha('M-9 44V22H9V44Z', '#a5643a'),
])
const lupa = (x: number, y: number, r: number, u = 45): Tvar[] => posun(`translate(${x} ${y}) rotate(${u})`, [...rurka(`M${r + 4} 0H${r * 2.1}`, r * 0.34, '#a5643a'), { d: kruh(0, 0, r), f: '#dff3fd', o: 0.45 }, { d: kruh(0, 0, r), s: '#3a3350', w: r * 0.2 }, { d: kruh(0, 0, r), s: '#8c9bb0', w: r * 0.08 }])
/** Textové riadky na papieri. */
const riadky = (x: number, y: number, dlzky: readonly number[], roz = 9, f = '#a9a594', w = 3.6): Tvar => ({ d: dlzky.map((l, i) => `M${x} ${y + i * roz}H${x + l}`).join(''), s: f, w })
const notebook = (x: number, y: number): Tvar[] => posun(`translate(${x} ${y})`, [tienPod(0, 84, 118, 9), ...plocha(obdlz(-88, -66, 176, 124, 9), '#4a4462'), { d: obdlz(-80, -58, 160, 106, 3), f: F.biela }, { d: 'M-80-58H80V-44H-80Z', f: '#cfe3fb' }, { d: kruh(-72, -51, 3) + kruh(-62, -51, 3), f: '#7f9fd6' }, ...plocha('M-108 60H108L98 76H-98Z', '#8c9bb0'), { d: 'M-24 64H24', s: '#5f6c82', w: 4 }])
const kniha: readonly Tvar[] = [...plocha('M0-16C-10-24-26-24-34-20V18C-26 14-10 14 0 22 10 14 26 14 34 18V-20C26-24 10-24 0-16Z', '#fdfbf2'), { d: 'M0-16V22', s: '#8c9bb0', w: 2.4 }, { d: 'M-27-10Q-16-13-7-8M-27 0Q-16-3-7 2M27-10Q16-13 7-8M27 0Q16-3 7 2', s: '#7f9fd6', w: 3 }]
const lopta: readonly Tvar[] = [...plocha(kruh(0, 0, 25), '#f28b3b'), { d: 'M-25 0H25M0-25V25M-18-17C-6-8-6 8-18 17M18-17C6-8 6 8 18 17', s: '#8a4717', w: 2.6 }, { d: 'M-15-13Q-9-19-2-20', s: '#ffd9b0', w: 4 }]
const kluc: readonly Tvar[] = posun('rotate(42)', [...rurka('M0-8V28', 11, '#9fb0c6'), ...plocha('M-6-12C-18-18-16-34-7-38V-24L0-20 7-24V-38C16-34 18-18 6-12Z', '#c3cede')])
const karta = (x: number, y: number, u: number, c: string, f: string, obr: readonly Tvar[]): Tvar[] => posun(`translate(${x} ${y}) rotate(${u})`, [{ d: obdlz(-41, -58, 88, 128, 10), f: '#1b1633', o: 0.2 }, ...plocha(obdlz(-44, -62, 88, 128, 10), PAPIER), { d: obdlz(-36, -44, 72, 62, 6), f: svetlejsia(f, 0.68) }, ...posun('translate(0 -13)', obr), riadky(-32, 34, [62, 46, 54], 11), ...pocet(0, -62, c, f, 15)])
const obal = (x: number, y: number, k = 1): Tvar[] => posun(`translate(${x} ${y}) scale(${k})`, [
  { d: 'M-52-62H50V68H-52Z', f: '#1b1633', o: 0.22, m: 'translate(4 6)' }, ...plocha(obdlz(-52, -62, 104, 130, 6), '#34508f'), ...plocha(obdlz(-40, -76, 82, 120, 3), PAPIER), ...plocha(kruh(-20, -52, 10), F.kozaA), { d: 'M-32-32C-32-44-8-44-8-32Z', f: '#58b08a' }, riadky(-1, -58, [34, 24, 30], 9), riadky(-32, -20, [66, 52, 60], 9),
  ...plocha('M-52-2 52-22V62C52 66 50 68 46 68H-46C-50 68-52 66-52 62Z', '#4468b4'), { d: 'M-44 6 44-11', s: '#8fb0ea', w: 3, o: 0.8 }, ...posun('translate(20 54) scale(.72)', pero(0, 0, 1, -6)),
])
const MAPA_CESTY = 'M-500-78H820M-500 62H820M-500 158H820M-500 296H820M78-500V720M214-500V720M78 158 214 62'
const spendlik = (x: number, y: number, f: string, obr: readonly Tvar[]): Tvar[] => posun(`translate(${x} ${y})`, [{ d: kruh(2, 2, 11, 4), f: '#1b1633', o: 0.3 }, ...plocha('M0 0C-5-14-21-22-21-38A21 21 0 0 1 21-38C21-22 5-14 0 0Z', f), { d: kruh(0, -38, 14), f: F.biela }, ...posun('translate(0 -38)', obr)])
const TRASA = 'M40 158H78L214 62H262'
const tichyTelefon = (x: number, y: number, k: number, u: number): Tvar[] => posun(`translate(${x} ${y}) rotate(${u}) scale(${k})`, [{ d: obdlz(-22, -38, 50, 88, 9), f: '#1b1633', o: 0.24 }, { d: obdlz(-25, -44, 50, 88, 9), f: '#3a3350', s: '#211d36', w: 1.6 }, { d: obdlz(-20, -37, 40, 74, 5), f: '#e9f5ff' }, { d: 'M-13-6H-6L4-15V15L-6 6H-13Z', f: F.tmava, s: F.tmava, w: 2 }, { d: 'M-14-17 15 17', s: '#e9f5ff', w: 9 }, { d: 'M-14-17 15 17', s: F.cervena, w: 5 }])
const pohovor: Kroky = [
  () => [...kalendar(18, 42, 10, 1.02), ...hodiny(247, 120, 50, 10, 0)],
  () => [...notebook(146, 100), ...budova(104, 104, 0.82), riadky(150, 76, [66, 54, 62, 40], 13), ...lupa(214, 104, 34)],
  () => [...karta(64, 114, -7, '1', '#3f8fd6', kniha), ...karta(256, 114, 7, '3', '#35a268', kluc), ...karta(160, 108, 0, '2', '#e0743a', lopta)],
  () => [tienPod(132, 206, 92, 9), ...plocha(obdlz(44, 28, 172, 172, 8), PAPIER), { d: Array.from({ length: 8 }, (_, i) => `M${60 + i * 20} 20V38`).join(''), s: '#8c9bb0', w: 5 }, ...[[84, '?'], [144, '?']].flatMap(([y]): Tvar[] => [...pocet(74, y as number, '?', F.modra, 15), riadky(100, (y as number) - 7, [92, 68], 15, '#8c93a8', 5)]), ...pero(172, 152), ...bublina(272, 58, '?', F.biela, -1, 25)],
  () => [{ d: 'M84 32C84 14 104 14 102 26 100 34 93 34 93 48', s: '#8c93a8', w: 5 }, ...posun('translate(-16 30) scale(.68)', [{ d: 'M92 58 160 30 228 58', s: '#c98d55', w: 10 }, ...kosela('')]), ...posun('translate(8 0)', obal(232, 124, 1.02))],
  () => [
    { d: 'M-500-500H820V720H-500Z', f: '#eef0dc' }, { d: 'M-500 96C-60 92 20 120 60 112S150 90 176 122 262 128 300 104 520 96 820 110', s: '#9fd6f2', w: 20 }, { d: obdlz(98, 8, 96, 36, 6) + obdlz(236, 220, 90, 58, 6) + obdlz(-60, 176, 116, 102, 6) + obdlz(234, -60, 90, 54, 6) + obdlz(98, -170, 96, 74, 6) + obdlz(98, 314, 96, 74, 6), f: '#bfe3b4' }, { d: [[96, 176, 46, 34], [154, 176, 42, 34], [96, 226, 100, 50], [20, 16, 40, 32], [234, 12, 30, 32], [10, -56, 50, 50], [98, -58, 42, 46], [152, -58, 42, 46], [14, -160, 46, 62], [234, -160, 60, 62], [14, 316, 46, 62], [236, 316, 60, 62]].map(([x, y, a, b]) => obdlz(x!, y!, a!, b!, 4)).join(''), f: '#e3d3ba' },
    { d: MAPA_CESTY, s: '#d2cdbb', w: 17 }, { d: MAPA_CESTY, s: F.biela, w: 13 }, { d: TRASA, s: F.biela, w: 11 }, { d: TRASA, s: F.cervena, w: 6, c: '1 11' },
    ...spendlik(40, 158, F.modra, [{ d: 'M-8 7V-2L0-9 8-2V7Z', f: F.modra }]), ...spendlik(262, 62, F.cervena, [{ d: 'M-7 8V-7H7V8ZM-3-3h1M2-3h1M-3 2h1M2 2h1', f: F.cervena, s: F.biela, w: 1.6 }]),
    ...plocha(obdlz(206, 120, 104, 88, 14), F.biela), ...hodiny(258, 152, 24, 8, 50), { t: '−10 min', x: 258, y: 199, v: 17, f: F.tmava },
  ],
  () => [
    ...trup([[52, 108], [52, 210]], '#3f8fd6', 50), ...trup([[240, 104], [240, 210]], '#8a5fb0', 52), ...hlava({ x: 54, y: 66, r: 25, pohlad: 'vpravo', usta: 'usmev' }), ...hlava({ x: 238, y: 62, r: 25, pohlad: 'vlavo', usta: 'usmev', koza: F.kozaB, vlasy: F.vlasyB }),
    { d: 'M-500 176H820V720H-500Z', f: '#c98d55' }, { d: 'M-500 178H820', s: '#eec690', w: 5 }, ...ruka([[228, 118], [206, 154], [152, 150]], '#8a5fb0', F.kozaB, 17), ...ruka([[64, 120], [88, 156], [140, 151]], '#3f8fd6', F.kozaA, 17),
    ...bublina(118, 34, '…', F.biela, -1, 24), ...tichyTelefon(291, 168, 0.74, 8),
  ],
]

// ───────────── žiadosť ─────────────

const [HX, HY] = [26, 6]
const TMAVE = '#5c6488'
type Cast = readonly [y: number, h: number, tvary: (f: string) => readonly Tvar[]]
/** Časti žiadosti zhora nadol; každá pribudne vo svojom kroku. */
const CASTI: readonly Cast[] = [
  [10, 32, (f) => [{ d: 'M14 20H74', s: f, w: 6 }, riadky(14, 30, [50, 62], 7, f, 3)]],
  [46, 24, (f) => [riadky(14, 53, [58, 48, 54], 7, f, 3)]],
  [74, 28, (f) => [{ d: 'M108 81H140', s: f, w: 3 }, { d: 'M14 94H104', s: f, w: 6 }]],
  [105, 14, (f) => [{ d: 'M14 112H66', s: f, w: 3.6 }]],
  [122, 46, (f) => [riadky(14, 129, [126, 120, 84], 6.5, f, 3), riadky(14, 151, [126, 114, 96], 6.5, f, 3)]],
  [171, 30, (f) => [{ d: 'M14 178H62', s: f, w: 3 }, { d: 'M92 194C96 180 102 180 102 190S108 196 112 186 118 196 122 190 130 186 138 192', s: f === TMAVE ? ATRAMENT : f, w: 2.8 }]],
]
const ziadostHarok = (krok: number): Tvar[] => posun(`translate(${HX} ${HY})`, [
  { d: obdlz(4, 6, 154, 206, 4), f: '#1b1633', o: 0.22 }, ...plocha(obdlz(0, 0, 154, 206, 4), PAPIER),
  ...CASTI.flatMap(([y, h, t], i): Tvar[] => (i === krok ? [zvyrazni(6, y, 142, h), ...t('#b3422f')] : i < krok ? [...t(TMAVE)] : [{ d: obdlz(9, y + 2, 136, h - 4, 4), s: '#cfcab8', w: 1.6, c: '4 5' }])),
])
/** Tabuľka vedľa hárka je vždy pri časti, ktorú vysvetľuje. */
const tabula = (krok: number, obr: readonly Tvar[]): Tvar[] => {
  const y = HY + CASTI[krok]![0] + CASTI[krok]![1] / 2
  const s = Math.min(156, Math.max(64, y))
  return [{ d: obdlz(213, s - 52, 98, 112, 14), f: '#1b1633', o: 0.18 }, ...plocha(obdlz(210, s - 56, 98, 112, 14), F.biela), ...posun(`translate(259 ${s})`, obr), ...sipka([[226, y], [186, y]], F.cervena, 5)]
}
const osoba = (x: number, y: number, k: number, f: string): Tvar[] => posun(`translate(${x} ${y}) scale(${k})`, [...plocha(kruh(0, -12, 12), F.kozaA), { d: 'M-12-14C-12-28 12-28 12-14 6-18-4-20-12-14Z', f: F.vlasyA }, { d: 'M-18 16C-18-2 18-2 18 16Z', f, s: tmavsia(f), w: 1.6 }])
const ziadost: Kroky = [
  () => [...ziadostHarok(0), ...tabula(0, [...osoba(0, -16, 1, '#58b08a'), { t: '@', x: -18, y: 38, v: 34, f: F.modra }, ...posun('translate(22 26) scale(1.45)', [{ d: 'M-9-9c0 10 8 18 18 18l3.500-5-6-4-3 2c-3-1.500-4.500-3.500-6-6l2-3-4-6Z', f: F.zelena }])])],
  () => [...ziadostHarok(1), ...tabula(1, budova(6, 0, 0.9))],
  () => [...ziadostHarok(2), ...tabula(2, kalendar(-30, -34, 9, 0.48))],
  () => [...ziadostHarok(3), ...tabula(3, [...osoba(8, 26, 1.05, '#e0743a'), ...bublina(6, -28, '!', '#dff3fd', 1, 24)])],
  () => [...ziadostHarok(4), ...tabula(4, [...pocet(-24, -28, '1', F.modra, 13), { d: 'M16-44 21-33 33-32 24-24 27-12 16-18 5-12 8-24-1-32 11-33Z', f: '#ffc93d', s: '#c98a0b', w: 1.8 }, ...pocet(-24, 28, '2', F.zelena, 13), ...posun('translate(17 27) scale(.72)', kluc)])],
  () => [...ziadostHarok(5), ...pero(HX + 142, HY + 193, 1.2, 6)],
  () => [...ziadostHarok(6), ...plocha(kruh(250, 112, 50), F.biela), { d: 'M212 112C228 86 272 86 288 112 272 138 228 138 212 112Z', f: '#eef7ff', s: F.tmava, w: 5 }, { d: kruh(250, 112, 15), f: F.modra }, { d: kruh(250, 112, 7), f: F.tmava }, ...fajka(290, 70, 19)],
]

export const KRESBY_LISTY: Readonly<Record<string, Kroky>> = { balik, adresa, pohovor, ziadost }
