// SPDX-License-Identifier: MPL-2.0
// Kresby rád: vreckovka do saka, štopkanie, kožené topánky a okno. Vreckovka sa skladá výpočtom (skladanie.ts) a väzba
// záplaty tiež, aby niť naozaj striedala ponad a popod.

import { type Bod, F, fajka, kruh, obdlz, plocha, rurka, sipka, svetlejsia, tmavsia, type Tvar, zakaz } from '../kroky/tvary'
import { type Latka, latka, ohyb, prehni, umiestni } from './skladanie'
import { ihla, type Kroky, posun, saponat, stopa, tienPod, vodorovna, zvisla } from './veci'

/** Handrička; stred je v `x`, `y`. */
export const handra = (x: number, y: number, f = '#ffc93d', k = 1, u = 0): Tvar[] => posun(`translate(${x} ${y}) rotate(${u}) scale(${k})`, [
  { d: 'M-36-16C-22-30 6-22 22-26 38-28 42-10 36 2 44 16 34 30 16 26 0 32-24 30-34 22-44 10-34-4-36-16Z', f: '#1b1633', o: 0.22, m: 'translate(3 5)' },
  ...plocha('M-36-16C-22-30 6-22 22-26 38-28 42-10 36 2 44 16 34 30 16 26 0 32-24 30-34 22-44 10-34-4-36-16Z', f),
  { d: 'M-24-10C-8-18 8-10 26-14M-26 8C-10 0 6 12 24 6M-10 22C0 16 10 20 16 16', s: tmavsia(f, 0.22), w: 3 }, { d: 'M-26-14C-12-22 2-17 14-20', s: svetlejsia(f, 0.6), w: 3.4, o: 0.8 },
])
/** Hviezdička lesku. */
export const lesk = (x: number, y: number, r: number): Tvar => ({ d: `M${x} ${y - r}Q${x + r * 0.14} ${y - r * 0.14} ${x + r} ${y}Q${x + r * 0.14} ${y + r * 0.14} ${x} ${y + r}Q${x - r * 0.14} ${y + r * 0.14} ${x - r} ${y}Q${x - r * 0.14} ${y - r * 0.14} ${x} ${y - r}Z`, f: F.biela, s: '#f2b632', w: 1.6 })

// ───────────── vreckovka ─────────────

const LIC = '#3f8fd6'
const RUB = '#e6eefb'
const kresliVreckovku = (l: Latka): Tvar[] => latka(l, LIC, RUB)
const V0: Latka = [{ rub: true, body: [[84, 34], [236, 34], [236, 186], [84, 186]] }]
const V1 = prehni(V0, ...zvisla(160), -1)
const V2 = prehni(V1, ...vodorovna(110), -1)
/** Zložený štvorec zväčšený do stredu: vpravo hore je roh bez voľných okrajov. */
const V3 = umiestni(V2, 38, -38, 1.84, [122, 148])
/** Ten istý štvorec otočený uzavretým rohom hore. */
const naRoh = (l: Latka, k = 1): Latka => l.map((v) => ({ ...v, body: v.body.map((b): Bod => [160 + ((b[0] - 160) + (b[1] - 110)) * Math.SQRT1_2 * k, 110 + ((b[1] - 110) - (b[0] - 160)) * Math.SQRT1_2 * k]) }))
const V4 = naRoh(V3, 0.88)
/** Na voľných okrajoch vidno, koľko je vrstiev; uzavretý roh je hore. */
const lupene = (r: number): Tvar[] => [3, 2, 1, 0].flatMap((i): Tvar[] => [{ d: `M160 ${102 - r}L${160 + r} ${102 + i * 6}L160 ${102 + r + i * 6}L${160 - r} ${102 + i * 6}Z`, f: i % 2 ? RUB : LIC, s: tmavsia(LIC, 0.35), w: 1.8 }])
const SAKO = '#4b5675'
const sako: readonly Tvar[] = [
  { d: 'M-500-500H820V720H-500Z', f: SAKO }, { d: Array.from({ length: 46 }, (_, i) => `M${-160 + i * 15} -200L${-320 + i * 15} 440`).join(''), s: '#56628a', w: 2, o: 0.45 },
  { d: 'M-500-500H96L-28 720H-500Z', f: F.biela }, { d: 'M34-500 20 160 0 720', s: '#d5dced', w: 3 },
  { d: 'M150-210 62 190 30 720H-60L-34 260 60-500H190Z', f: '#1b1633', o: 0.28, m: 'translate(5 4)' }, ...plocha('M150-210 62 190 30 720H-60L-34 260 60-500H190Z', '#566286'), { d: 'M142-210 55 188 24 700', s: '#8290b8', w: 1.8, c: '5 5' },
]
const lista: readonly Tvar[] = [{ d: 'M112 124 258 110V146L112 160Z', f: '#1b1633', o: 0.3, m: 'translate(2 5)' }, ...plocha('M112 122 258 108V144L112 158Z', '#566286'), { d: 'M118 126 252 113', s: '#8290b8', w: 1.8, c: '5 5' }]
/** Časť vreckovky, ktorá je vo vrecku a nevidno ju. */
const vnutri = (d: string): Tvar => ({ d, s: '#c9d6f2', w: 2.2, c: '4 7', o: 0.85 })
const vreckovka: Kroky = [
  () => [...kresliVreckovku(V0), ...ohyb([160, 20], [160, 200]), ...sipka([[250, 128], [186, 92], [112, 128]])],
  () => [...posun('translate(38 0)', [...stopa([{ rub: true, body: [[160, 34], [236, 34], [236, 186], [160, 186]] }]), ...kresliVreckovku(V1), ...ohyb([70, 110], [174, 110]), ...sipka([[44, 54], [26, 110], [44, 166]])])],
  () => [...kresliVreckovku(V3), ...ohyb([116, 28], [116, 194]), ...ohyb([204, 28], [204, 194]), ...sipka([[76, 110], [58, 200], [140, 206]]), ...sipka([[244, 110], [262, 200], [180, 206]])],
  () => [...sako, ...kresliVreckovku([{ rub: false, body: [[128, 104], [242, 93], [242, 130], [128, 130]] }]), { d: 'M132 109 238 98.800', s: svetlejsia(LIC, 0.6), w: 2.4, o: 0.8 }, ...lista, vnutri('M128 164V212H242V154'), ...sipka([[186, 20], [186, 82]])],
  () => [...stopa(umiestni(V3.slice(0, 1), 0, -8, 0.88)), ...lupene(84), ...sipka([[238, 46], [214, 16], [178, 10]])],
  () => [...kresliVreckovku(V4), ...ohyb([116, 34], [116, 186]), ...ohyb([204, 34], [204, 186]), ...sipka([[74, 110], [60, 186], [128, 202]]), ...sipka([[246, 110], [260, 186], [192, 202]])],
  () => [...sako, ...kresliVreckovku([{ rub: false, body: [[136, 110], [186, 54], [236, 101], [236, 130], [136, 130]] }]), { d: 'M143 107 185 60', s: svetlejsia(LIC, 0.6), w: 2.4, o: 0.8 }, ...lista, vnutri('M136 163V190L186 214 236 180V154'), ...fajka(276, 48, 20)],
]

// ───────────── dierka na ponožke ─────────────

const PLET = '#5aa05a'
const NITKA = '#ffe38a'
const nitka = (d: string, w: number): Tvar[] => [{ d, s: '#a9791c', w: w + 2.2 }, { d, s: NITKA, w }]
/** Úplet zblízka; `k` je veľkosť očiek. */
const uplet = (k = 1): Tvar[] => {
  const [sx, sy] = [18 * k, 13 * k]
  let d = ''
  for (let y = -150; y < 370; y += sy) for (let x = -70; x < 390; x += sx) d += `M${Math.round(x)} ${Math.round(y)}l${5 * k} ${7 * k} ${5 * k}${-7 * k}`
  return [{ d: 'M-500-500H820V720H-500Z', f: PLET }, { d, s: '#478847', w: 3.4 * k, o: 0.75 }, { d, s: '#8cc685', w: 1.3 * k, o: 0.7, m: 'translate(-1.5 -1.5)' }]
}
const [DX, DY] = [160, 110]
/** Dierka, cez ktorú vidno drevený hríbik. */
const DIERA = 'M116 98C122 76 142 66 164 68 188 68 206 84 208 106 210 130 194 150 168 152 142 156 120 142 115 122 112 112 113 106 116 98Z'
const diera: readonly Tvar[] = [
  { d: DIERA, f: '#dca868', s: '#2f6634', w: 7 }, { d: 'M128 104Q160 92 196 104M126 124Q160 112 198 126M142 142Q162 134 182 142', s: '#c08a4c', w: 2.4 }, { d: 'M124 96Q134 78 158 76', s: '#3a2a1c', w: 6, o: 0.25 },
  { d: 'M116 100q8 2 6 9M206 92q-9 1-9 9M132 146q2-9 10-8M196 142q-6-6-12-2', s: '#3f7f42', w: 4 },
]
/** Zvislé nitky cez dierku ako jedna súvislá niť; `n` je, koľko ich už je. */
const OSNOVA_X = Array.from({ length: 10 }, (_, i) => 102 + i * 13)
const vyska = (x: number): number => Math.round(64 * Math.sqrt(Math.max(0.12, 1 - ((x - DX) / 72) ** 2)))
function osnova(n: number): { readonly d: string; readonly koniec: Bod } {
  let d = ''
  let koniec: Bod = [0, 0]
  OSNOVA_X.slice(0, n).forEach((x, i) => {
    const [a, b] = i % 2 ? [-1, 1] : [1, -1]
    const h = vyska(x)
    d += i ? `L${x} ${DY + a! * h}` : `M${x} ${DY + a! * h}`
    d += `L${x} ${DY + b! * h}`
    koniec = [x, DY + b! * h]
  })
  return { d, koniec }
}
/** Väzba zblízka: zvislé nitky `xs`, vodorovné rady `ys`. V jednom rade niť strieda ponad a popod, v ďalšom naopak. */
export const navrchu = (rad: number, stlpec: number): boolean => (rad + stlpec) % 2 === 0
type Rad = { readonly y: number; readonly od: number; readonly po: number }
const poDlzke = (r: Rad, x: number): boolean => x > Math.min(r.od, r.po) && x < Math.max(r.od, r.po)
function vazba(zvisle: readonly Tvar[], xs: readonly number[], rady: readonly Rad[], w: number): Tvar[] {
  return [...zvisle, ...rady.flatMap((r, j) => [
    { d: `M${r.od} ${r.y + w * 0.45}H${r.po}`, s: '#1d1630', w: w + 2, o: 0.2, ostre: true as const }, ...nitka(`M${r.od} ${r.y}H${r.po}`, w),
    ...xs.filter((x, i) => !navrchu(j, i) && poDlzke(r, x)).flatMap((x) => ponad(x, r.y, w)),
  ])]
}
/** Zvislá nitka v mieste kríženia znova navrch. */
const ponad = (x: number, y: number, w: number): Tvar[] => [{ d: `M${x} ${y - w * 0.8}V${y + w * 0.8}`, s: '#a9791c', w: w + 2.2, ostre: true }, { d: `M${x} ${y - w * 0.8 - 1}V${y + w * 0.8 + 1}`, s: NITKA, w, ostre: true }]
/** Ihla od ucha po hrot. */
const ihlaOd = (ucho: Bod, hrot: Bod, k = 1): Tvar[] => {
  const d = Math.hypot(ucho[0] - hrot[0], ucho[1] - hrot[1]) / 80
  return posun(`translate(${hrot[0]} ${hrot[1]}) rotate(${Math.round((Math.atan2(ucho[0] - hrot[0], hrot[1] - ucho[1]) * 1800) / Math.PI) / 10}) scale(${Math.round(d * k * 100) / 100} ${Math.round(d * 100) / 100})`, ihla(0, 0, 0))
}
const XS = [58, 99, 140, 181, 222]
const ZVISLE = XS.flatMap((x) => nitka(`M${x} -240V460`, 13))
/** Hotová záplata: rady tak husto, že dierku už nevidno. */
const ZAPLATA: readonly Rad[] = Array.from({ length: 11 }, (_, j) => {
  const r = Math.round(70 * Math.sqrt(Math.max(0.2, 1 - ((j * 10.5 - 52.5) / 64) ** 2)))
  return { y: 57.5 + j * 10.5, od: DX - r, po: DX + r }
})
/** Drobné stehy okolo dierky z druhého kroku. */
const stehy: readonly Tvar[] = [{ d: kruh(DX, DY, 78, 70), s: '#a9791c', w: 6, c: '11 10' }, { d: kruh(DX, DY, 78, 70), s: NITKA, w: 3.8, c: '11 10' }]
/** Okraj dierky zblízka: vľavo a vpravo ešte kus pleteniny. */
const zblizka: readonly Tvar[] = [...uplet(1.7), { d: 'M26-200C18 20 34 190 24 420H258C250 200 264 30 254-200Z', f: '#dca868', s: '#2f6634', w: 8 }, { d: 'M34 26Q140 4 250 26M34 104Q140 84 250 106M34 190Q140 170 250 192', s: '#c08a4c', w: 3 }]
const noznice = (x: number, y: number, u: number, k = 1): Tvar[] => posun(`translate(${x} ${y}) rotate(${u}) scale(${k})`, [
  ...plocha('M0 4-9-52C-7-58-3-56-2-50L8 2Z', '#dfe6f0'), ...plocha('M0 4 9-52C7-58 3-56 2-50L-8 2Z', '#c3cede'), { d: kruh(-12, 22, 9, 12) + kruh(12, 22, 9, 12), s: '#a32632', w: 8.5 }, { d: kruh(-12, 22, 9, 12) + kruh(12, 22, 9, 12), s: F.cervena, w: 6 }, { d: kruh(0, 2, 2.6), f: '#55637a' },
])
const hribik = (m: string, o = 1): Tvar[] => posun(m, [...rurka('M0 6V58', 17, '#c98d55'), ...plocha(kruh(0, 62, 13, 7), '#c98d55'), ...plocha('M-38 8C-40-22-20-36 0-36S40-22 38 8C20 16-20 16-38 8Z', '#dca868'), { d: 'M-27-4C-25-18-15-26-3-27', s: '#f6d8a8', w: 5, o: 0.9 }].map((t) => (o < 1 ? { ...t, o } : t)))
const PONOZKA = 'M132 42C164 46 198 42 224 42 268 42 288 66 284 100 280 126 276 148 276 168 276 196 258 208 238 206 214 206 204 190 204 168 204 150 208 134 202 122 196 112 164 112 132 114Z'
const dierka: Kroky = [
  () => [
    tienPod(236, 212, 70, 9), { d: PONOZKA, f: '#1b1633', o: 0.2, m: 'translate(3 5)' }, ...plocha(PONOZKA, PLET), ...[['M158 45C164 66 164 92 158 112', 13], ['M190 44C196 66 196 92 190 112', 13], ['M205 160C228 152 256 152 276 158', 13], ['M205 184C228 176 256 178 274 186', 13]].map(([d, w]): Tvar => ({ d: d as string, s: '#f4ecd2', w: w as number, ostre: true })),
    { d: PONOZKA, s: tmavsia(PLET, 0.32), w: 2 }, { d: 'M136 40V116', s: '#3f7f42', w: 9 }, { d: 'M138 46V110', s: '#8cc685', w: 2, c: '3 5' },
    { d: kruh(246, 82, 15, 13), f: '#2c3f2e', s: '#2f6634', w: 4.5 }, { d: 'M232 78q7 0 6 7M259 88q-8-1-8 5M244 70q1 6 7 6', s: '#7fbf78', w: 3 },
    ...hribik('translate(74 78) rotate(90) scale(.84)'), ...sipka([[112, 79], [220, 81]]),
  ],
  () => [...uplet(), ...diera, ...stehy, ...nitka('M226 146C244 158 262 164 286 150', 3.4), ...ihlaOd([286, 150], [252, 204]), ...sipka([[66, 156], [56, 92], [98, 36]])],
  () => {
    const { d, koniec: [x, y] } = osnova(7)
    return [...uplet(), ...diera, ...stehy, ...nitka(d, 4.4), ...nitka(`M${x} ${y}C${x + 4} ${y - 26} ${x + 34} ${y - 30} ${x + 50} ${y - 14}`, 3.4), ...ihlaOd([x + 50, y - 14], [x + 18, y + 58]), ...sipka([[270, 70], [270, 158]])]
  },
  () => [...zblizka, ...vazba(ZVISLE, XS, [{ y: 84, od: 14, po: 150 }], 13), ...ihlaOd([146, 84], [284, 84], 0.9), ...ponad(181, 84, 13), ...sipka([[60, 146], [226, 146]])],
  () => [...zblizka, ...vazba([...ZVISLE, ...nitka('M262 62C292 62 292 110 262 110', 13)], XS, [{ y: 62, od: 14, po: 262 }, { y: 110, od: 262, po: 132 }], 13), ...ihlaOd([136, 110], [4, 110], 0.9), ...ponad(58, 110, 13), ...sipka([[226, 172], [60, 172]])],
  () => [...uplet(), ...diera, ...stehy, ...vazba(nitka(osnova(10).d, 5.2), OSNOVA_X, ZAPLATA, 5.4), ...nitka('M206 164C226 172 240 166 258 172', 3.4), { d: 'M222 160V178M238 158V176', s: PLET, w: 7, ostre: true }, ...noznice(272, 178, 292, 0.85), ...fajka(274, 44, 20)],
]

// ───────────── kožené topánky ─────────────

const ZVRSOK = 'M68 160C62 132 64 108 71 88 75 79 84 79 93 83 108 89 122 86 134 77 142 70 149 66 155 68 161 70 163 74 166 79 177 96 192 105 212 112 244 122 264 136 262 160Z'
const DIERKY: readonly Bod[] = [[166, 82], [174, 92], [184, 100], [195, 107]]
interface Stav { readonly farba?: string; readonly lesk?: number; /** Koľko radov je ešte zašnurovaných. */ readonly snurky?: number; readonly blato?: boolean; readonly m?: string }
/** Topánka zboku, špičkou doprava. */
const topanka = (o: Stav = {}): Tvar[] => {
  const f = o.farba ?? '#9c5a32'
  const t = tmavsia(f, 0.45)
  const s = o.snurky ?? 4
  return posun(o.m ?? 'translate(0 0)', [
    { d: 'M141 78C142 66 145 56 152 53 161 50 167 57 170 67L182 92 156 98Z', f: tmavsia(f, 0.2), s: t, w: 1.8 },
    ...plocha('M60 158H266C270 168 266 176 254 176H126L120 188H66C60 180 58 168 60 158Z', '#4a3a34'), { d: 'M64 164H262', s: '#8a7466', w: 2.4 },
    ...plocha(ZVRSOK, f), { d: 'M76 88C72 108 72 132 76 152', s: svetlejsia(f, 0.35), w: 4, o: 0.6 },
    { d: 'M160 72C146 94 134 122 138 160M165 78C176 94 190 104 206 110 196 128 170 134 142 138', s: t, w: 2.2 }, { d: 'M96 84C90 108 92 136 100 160', s: t, w: 2.2, o: 0.8 }, { d: 'M214 114C204 128 206 146 214 159', s: t, w: 2.4 }, { d: 'M219 116C209 130 211 146 219 159', s: t, w: 1.4, c: '3 3' },
    { d: DIERKY.slice(0, 4 - s).map(([x, y]) => kruh(x - 5, y + 5, 2.5)).join(''), f: '#2b1a12' },
    ...DIERKY.slice(4 - s).flatMap(([x, y]): Tvar[] => [{ d: `M${x - 9} ${y + 9}L${x + 5} ${y - 4}`, s: '#2b1a12', w: 6 }, { d: `M${x - 9} ${y + 8}L${x + 4} ${y - 4}`, s: '#7d5a44', w: 3.4 }]),
    ...(o.lesk ? [{ d: 'M222 124C238 128 250 137 254 150', s: '#fff3df', w: 7, o: 0.35 + o.lesk * 0.5 }, { d: 'M108 98C104 116 106 134 112 148', s: '#fff3df', w: 6, o: o.lesk * 0.5 }, { d: 'M172 130C182 126 190 122 196 117', s: '#fff3df', w: 5, o: o.lesk * 0.5 }] : []),
    ...(o.blato ? [{ d: 'M60 158C62 146 74 150 82 146 94 142 100 152 104 162 108 172 118 168 122 176L120 188H66C60 180 58 168 60 158ZM160 176C156 164 166 160 174 158 184 146 196 152 204 148 216 142 224 150 236 148 250 144 262 152 266 160 268 170 264 176 254 176Z', f: BLATO, s: '#5d4f3e', w: 1.8 }, { d: 'M76 148q3-10 8-1M210 148q4-12 9 0', f: BLATO }, { d: kruh(118, 138, 6, 4) + kruh(128, 150, 3, 3) + kruh(156, 142, 5, 4) + kruh(236, 134, 5, 4) + kruh(86, 124, 4, 3) + kruh(192, 132, 3.5, 3) + kruh(106, 120, 3, 2.5), f: BLATO }] : []),
  ])
}
const BLATO = '#6f5f4b'
const noviny: readonly Tvar[] = [{ d: 'M18 172 64 152H296L312 206H4Z', f: '#1b1633', o: 0.16, m: 'translate(2 5)' }, { d: 'M18 172 64 152H296L312 206H4Z', f: '#f4f1e6', s: '#c9c3b0', w: 1.8 }, { d: 'M26 184H70M22 194H66M250 196H300M248 186H296M276 166H292M272 176H294M40 172H60', s: '#a9a594', w: 3 }]
/** Kefa; štetiny smerujú dolu. */
const kefa = (x: number, y: number, u: number, k = 1, stetiny = '#3a3350'): Tvar[] => posun(`translate(${x} ${y}) rotate(${u}) scale(${k})`, [
  { d: Array.from({ length: 13 }, (_, i) => `M${-42 + i * 7} 6L${-44 + i * 7.300} 26`).join(''), s: stetiny, w: 4.600 }, ...plocha('M-50-6C-50-16-40-20-24-20H24C40-20 50-16 50-6 50 4 44 8 36 8H-36C-44 8-50 4-50-6Z', '#d99a55'), { d: 'M-38-12C-28-16-8-15 12-15', s: '#f6d8a8', w: 4, o: 0.9 },
])
const plechovka = (x: number, y: number): Tvar[] => posun(`translate(${x} ${y})`, [...plocha('M-34-4V16C-34 30 34 30 34 16V-4Z', '#c3cede'), { d: kruh(0, -4, 34, 13), f: '#e9eef5', s: '#7d8ca0', w: 2 }, { d: kruh(0, -3, 27, 9), f: '#7a4526', s: '#4f2b16', w: 1.6 }, { d: 'M-16-5Q-6-10 6-7', s: '#c98a5e', w: 3.4 }, { d: 'M-28 8V16', s: F.biela, w: 4, o: 0.8 }])
const radiator: readonly Tvar[] = [...[0, 1, 2, 3].flatMap((i) => plocha(obdlz(244 + i * 13, 24, 11, 52, 5), '#eef2f8')), { d: 'M240 34H300M240 66H300', s: '#b9c6d6', w: 4 }]
const MATNA = '#8d6a55'
const SNURKA = 'M164 86C150 66 162 34 188 38S212 74 236 62 250 24 280 28'
const topankyKroky: Kroky = [
  () => [...noviny, ...topanka({ blato: true, farba: MATNA, snurky: 2 }), { d: SNURKA, s: '#2b1a12', w: 7 }, { d: SNURKA, s: '#7d5a44', w: 4 }, ...sipka([[206, 20], [240, 6], [286, 8]], F.cervena, 5)],
  () => [...noviny, ...topanka({ blato: true, farba: MATNA, snurky: 0 }), ...kefa(222, 104, 28, 0.95), { d: kruh(284, 150, 4) + kruh(296, 134, 3) + kruh(276, 168, 3) + kruh(302, 160, 3.500) + kruh(290, 178, 3), f: BLATO }, ...sipka([[196, 52], [236, 54], [276, 78]])],
  () => [...noviny, ...topanka({ farba: MATNA, snurky: 0 }), ...handra(216, 126, '#7fc4e8', 0.8, 10), { d: 'M206 74C212 84 215 89 215 94A9 9 0 0 1 197 94C197 89 200 84 206 74Z', f: F.voda, s: '#3b93c4', w: 1.8 }, ...radiator, ...zakaz(269, 50, 32)],
  () => [...noviny, ...topanka({ snurky: 0, m: 'translate(-34 0)' }), ...posun('translate(276 168) scale(.92)', plechovka(0, 0)), ...handra(180, 128, '#f4ecd2', 0.72, 10), { d: 'M170 138q10 8 22 2', s: '#7a4526', w: 7 }, ...sipka([[216, 112], [200, 78], [160, 78], [144, 104]], F.cervena, 5, 20)],
  () => [...noviny, ...topanka({ snurky: 0, farba: '#7f4a2a' }), { d: kruh(262, 56, 34), f: F.biela, s: F.tmava, w: 4 }, { t: '10 min', x: 262, y: 62, v: 17, f: F.tmava }],
  () => [...noviny, ...topanka({ snurky: 0, lesk: 0.8 }), ...kefa(206, 102, 26, 0.9, '#e9d3a8'), ...sipka([[226, 62], [190, 44]], F.cervena, 5), ...sipka([[246, 72], [284, 92]], F.cervena, 5), lesk(96, 112, 12), lesk(252, 140, 10)],
  () => [...noviny, ...topanka({ m: 'translate(-22 -18)', farba: '#8a4e2a', lesk: 0.5 }), ...posun('translate(120 66)', [...plocha('M-26-4C-30-20-14-30-2-26 10-34 26-22 24-8 26 6 10 12-4 10-16 12-26 8-26-4Z', '#f4f1e6'), { d: 'M-16-12 0-4 12-16M-10 4 4-2 14 4', s: '#b9b4a2', w: 2.6 }]), ...topanka({ m: 'translate(14 8)', lesk: 1 }), lesk(262, 142, 13), lesk(122, 126, 10), ...fajka(282, 48, 20)],
]

// ───────────── okno ─────────────

const BUBLINKY: readonly Bod[] = [[98, 52], [126, 92], [104, 134], [150, 60], [168, 116], [142, 160], [196, 48], [220, 88], [206, 138], [182, 166], [226, 164], [122, 122], [176, 80], [100, 164]]
/** Jedna okenná tabuľa. `pena` je mydlová časť skla a `suche` povie, kde už bublinky nie sú. */
const okno = (o: { readonly spina?: boolean; readonly pena?: string; readonly suche?: (x: number, y: number) => boolean; readonly m?: string } = {}): Tvar[] => posun(o.m ?? 'translate(0 0)', [
  { d: obdlz(62, 10, 196, 192, 8), f: '#1b1633', o: 0.2, m: 'translate(4 5)' }, ...plocha(obdlz(62, 10, 196, 188, 8), '#fbf7ee'), ...plocha(obdlz(50, 194, 220, 16, 6), '#f1e9d8'), { d: 'M68 16H250', s: F.biela, w: 4 },
  { d: obdlz(80, 28, 160, 152, 3), f: '#a9dcf6' }, { d: 'M80 150C110 136 130 148 160 138S216 128 240 140V180H80Z', f: '#8fd096' }, { d: 'M96 92 138 40H156L96 116Z', f: F.biela, o: 0.45 },
  ...(o.pena ? [{ d: o.pena, f: '#eef7ff', o: 0.78 }, { d: BUBLINKY.map(([x, y], i) => (o.suche?.(x, y) ? '' : kruh(x, y, 5 + (i % 3) * 2))).join(''), f: F.biela, s: '#a9c9e4', w: 1.6 }] : []),
  ...(o.spina ? [{ d: 'M100 60q10-8 18 2M190 72q12-6 18 4M130 130q12-8 20 2M206 150q8-6 14 2', s: '#8a9a86', w: 6, o: 0.5 }, { d: kruh(150, 84, 4) + kruh(112, 104, 3) + kruh(216, 112, 4) + kruh(174, 150, 3), f: '#7b8a78', o: 0.55 }] : []),
  { d: obdlz(80, 28, 160, 152, 3), s: '#8fa9bd', w: 2.4 },
])
/** Stierka: guma navrchu v bode `x`, `y`, rúčka smerom dolu. */
const stierka = (x: number, y: number, k = 1, u = 0): Tvar[] => posun(`translate(${x} ${y}) rotate(${u}) scale(${k})`, [
  { d: 'M-34 6H34V12L10 20 8 74H-8L-10 20-34 12Z', f: '#1b1633', o: 0.22, m: 'translate(4 5)' }, ...plocha('M-9 14H9L8 70C8 78-8 78-8 70Z', '#f2b01e'), ...plocha('M-34 2H34V11C22 12 14 16 10 24H-10C-14 16-22 12-34 11Z', '#ffc93d'), { d: 'M-37 0H37', s: '#2f2b40', w: 6 }, { d: 'M-4 28V66', s: '#fff0b5', w: 3.4, o: 0.9 },
])
const vedro = (x: number, y: number): Tvar[] => posun(`translate(${x} ${y})`, [tienPod(0, 66, 62, 10), { d: 'M-50-44C-44-100 44-100 50-44', s: '#8c9bb0', w: 6 }, ...plocha('M-54-42H54L42 60C40 68-40 68-42 60Z', '#3f8fd6'), { d: kruh(0, -42, 54, 14), f: '#2f6ea8', s: '#275f96', w: 2 }, { d: kruh(0, -39, 47, 10), f: '#bfe6f7' }, { d: 'M-42-26-34 50', s: '#a9d3f7', w: 6, o: 0.8 }])
const CELE = 'M80 28H240V180H80Z'
const okna: Kroky = [
  () => [...okno({ spina: true }), { d: kruh(72, 60, 2.5) + kruh(70, 84, 2) + kruh(74, 104, 2.5) + kruh(70, 128, 2) + kruh(72, 150, 2.5) + kruh(92, 189, 2.5) + kruh(118, 187, 2) + kruh(140, 190, 2.5) + kruh(74, 202, 2.5) + kruh(102, 203, 2) + kruh(180, 202, 2.5) + kruh(222, 189, 2), f: '#8a8474' }, ...handra(249, 52, '#ffc93d', 0.66), ...sipka([[250, 84], [250, 172]], F.cervena, 5)],
  () => [...vedro(124, 138), ...posun('translate(216 32) rotate(-122) scale(.86) translate(-258 -118)', saponat), ...[[166, 74, 1], [160, 88, 0.8], [168, 92, 0.7]].map(([x, y, k]): Tvar => ({ d: 'M0-9C4-2 6 1 6 5A6 6 0 0 1-6 5C-6 1-4-2 0-9Z', f: '#3f9a75', m: `translate(${x} ${y}) scale(${k})` }))],
  () => [...okno({ pena: CELE, spina: true }), ...posun('translate(200 92) rotate(-14)', [...plocha(obdlz(-30, -18, 60, 36, 10), '#ffd257'), { d: kruh(-14, -4, 4) + kruh(4, 5, 5) + kruh(16, -6, 3.500), f: '#e0a92c' }, { d: 'M-30 8H30V14C30 18 26 18 22 18H-22C-26 18-30 18-30 14Z', f: '#58b08a' }]), ...sipka([[100, 62], [150, 46], [104, 106], [164, 96], [112, 154], [184, 146]], F.cervena, 5, 9)],
  () => [...okno({ pena: 'M149 28H240V180H80V112H149Z', suche: (x, y) => x < 158 && y < 116 }), ...stierka(115, 110, 0.98), ...sipka([[176, 44], [176, 160]])],
  () => [...okno({ m: 'translate(-44 0)', pena: 'M149 28H240V180H149Z', suche: (x) => x < 158 }), { d: 'M90 33H164V175H90Z', s: F.cervena, w: 3.4, c: '8 7' }, ...stierka(252, 74, 1.1), ...handra(244, 70, '#ffc93d', 0.6, -6), ...sipka([[216, 32], [290, 32]], F.cervena, 5)],
  () => [...okno(), ...handra(122, 166, '#fdfdff', 0.72), ...sipka([[162, 166], [224, 166]], F.cervena, 5), lesk(204, 66, 17), lesk(174, 98, 9), ...fajka(284, 46, 20)],
]

export const KRESBY_DOM: Readonly<Record<string, Kroky>> = { vreckovka, dierka, topanky: topankyKroky, okna }
