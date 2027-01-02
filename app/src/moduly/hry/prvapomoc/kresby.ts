// SPDX-License-Identifier: MPL-2.0
// Kresby krokov prvej pomoci. Kľúč je `<situácia>-<krok>` ako v obsahu obj-prvapomoc-<jazyk>.json; modrý je ten, komu sa
// pomáha, oranžový ten, kto pomáha. Poloha rúk, nôh a hlavy sa drží odporúčaní, z ktorých je text kroku.

import { type Bod, bublina, F, fajka, hlava, kruh, noha, obdlz, plocha, pocet, podlaha, ruka, rurka, sipka, svetlejsia, telefon, tmavsia, trup, type Tvar, vlny, zakaz } from '../kroky/tvary'

type Kresba = (cislo: string) => readonly Tvar[]
const A = { koza: F.kozaA, vlasy: F.vlasyA }
const B = { koza: F.kozaB, vlasy: F.vlasyB }
/** Plecia a hruď pod hlavou; siahajú pod okraj kresby. */
const busta = (x: number, s: number): Tvar[] => [...plocha(`M${x - s} 560V246C${x - s} 200 ${x - s * 0.5} 188 ${x} 188S${x + s} 200 ${x + s} 246V560Z`, F.triA), { d: `M${x - s + 12} 520V246C${x - s + 12} 222 ${x - s * 0.7} 208 ${x - s * 0.45} 203`, s: svetlejsia(F.triA), w: 6, o: 0.5 }]
const posun = (m: string, t: readonly Tvar[]): Tvar[] => t.map((x) => ({ ...x, m: x.m ? `${m} ${x.m}` : m }))

/** Veľká dlaň zblízka: prsty mieria nadol, palec doprava. */
function dlan(m: string, koza: string = F.kozaB, rukav: string = F.triB, palec: 1 | -1 = 1): Tvar[] {
  const p = (d: string, w: number): Tvar[] => rurka(d, w, koza)
  return posun(m, [
    ...rurka('M0-400V-44', 34, rukav), ...p('M0-46V-26', 27), ...p(`M${10 * palec}-16L${25 * palec} 4`, 12),
    ...p('M-14-14-16 24', 11.5), ...p('M-5-12-5.5 31', 11.5), ...p('M4.5-12 5 29', 11.5), ...p('M13.5-14 15 21', 11), { d: 'M-20-22C-20-32 20-32 20-22V-4C20 6-20 6-20-4Z', f: koza }, { d: 'M-12-20C-4-25 6-25 12-21', s: svetlejsia(koza), w: 4, o: 0.5 },
  ])
}

// ───────────── človek na zemi a záchranca zboku ─────────────

const lezi = (o: { zaklon?: boolean; usta?: 'otvorene' | 'rovne' } = {}): Tvar[] => [
  ...noha([[150, 170], [204, 171], [252, 173]], F.nohA, 16, F.topanka, -84),
  ...trup([[92, 169], [150, 170]], F.triA, 30),
  ...ruka([[96, 172], [124, 181], [152, 181]], F.triA, A.koza),
  ...hlava({ x: o.zaklon ? 61 : 63, y: 168, r: 16, uhol: o.zaklon ? -112 : -84, oci: 'zavrete', usta: o.usta ?? 'rovne', ...A }),
]
const klaciNohy = (x = 0): Tvar[] => noha([[176 + x, 122], [156 + x, 178], [204 + x, 182]], F.nohB, 17, F.topanka, 20)
/** Trup, hlava a ruky kľačiaceho; `x` posúva telo, ruky sú v skutočných bodoch. */
const klaci = (ruky: readonly (readonly Bod[])[], x = 0, h: { x: number; y: number; uhol?: number } = { x: 112, y: 62, uhol: 24 }): Tvar[] => [
  ...trup([[174 + x, 118], [126 + x, 86]], F.triB, 29),
  ...hlava({ r: 16, pohlad: 'vlavo', ...B, x: h.x + x, y: h.y, uhol: -(h.uhol ?? 0) }),
  ...ruky.flatMap((r) => ruka(r, F.triB, B.koza, 12.5)),
]
const masaz = (): Tvar[] => [...podlaha(), ...klaciNohy(-12), ...lezi(), ...klaci([[[113, 88], [112, 122], [110, 150]], [[119, 90], [117, 122], [113, 152]]], -12)]

// ───────────── človek zhora (stabilizovaná poloha), bližšia strana je dole ─────────────

interface Zhora { readonly blizsia?: true; readonly dalsia?: true; readonly koleno?: true }
const zhora = (o: Zhora = {}): Tvar[] => [
  ...(o.koleno ? [] : noha([[152, 94], [208, 92], [262, 91]], F.nohA, 17, F.topanka, -20)),
  ...noha([[152, 114], [208, 117], [262, 119]], F.nohA, 17, F.topanka, 20),
  ...(o.koleno ? noha([[152, 95], [204, 70], [198, 100]], F.nohA, 17, F.topanka, 80) : []),
  ...(o.blizsia ? ruka([[98, 120], [100, 158], [66, 160]], F.triA, A.koza, 13) : ruka([[98, 122], [126, 132], [156, 134]], F.triA, A.koza, 13)),
  ...(o.dalsia ? [] : ruka([[98, 86], [126, 76], [156, 74]], F.triA, A.koza, 13)),
  ...trup([[102, 104], [148, 104]], F.triA, 42),
  ...hlava({ x: 62, y: 104, r: 18, pohlad: 'spredu', uhol: -90, oci: 'zavrete', usta: 'rovne', ...A }),
  ...(o.dalsia ? ruka([[98, 88], [122, 116], [72, 127]], F.triA, A.koza, 13) : []),
]
/** Ten, kto pomáha, zhora: vidno vlasy a natiahnuté ruky. */
const zhoraPomaha = (x: number, ruky: readonly Bod[]): Tvar[] => [
  ...ruky.flatMap((r, i) => ruka([[x - 20 + i * 40, 204], [x - 22 + i * 44, 184], r], F.triB, B.koza, 13)), ...rurka(`M${x - 20} 210H${x + 20}`, 30, F.triB), ...hlava({ x, y: 204, r: 16, pohlad: 'zozadu', ...B }),
]
const naBoku: Tvar[] = [
  ...ruka([[98, 112], [102, 152], [68, 160]], F.triA, A.koza, 13),
  ...noha([[150, 108], [208, 108], [264, 110]], tmavsia(F.nohA, 0.15), 17, F.topanka, 88),
  ...trup([[102, 104], [150, 106]], F.triA, 32),
  ...noha([[150, 104], [158, 156], [208, 160]], F.nohA, 17, F.topanka, 88),
  ...hlava({ x: 64, y: 104, r: 18, pohlad: 'vlavo', uhol: -72, oci: 'zavrete', ...A }),
  ...ruka([[102, 100], [118, 128], [78, 130]], F.triA, A.koza, 13),
]
const dychZboku: Tvar[] = [0, 1].map((i) => ({ d: `M${30 + i * 9} ${142 - i * 6}q-7-8 0-15t0-13`, s: F.modra, w: 3.6, hybe: 'blika' }))
const dychNaBoku: Tvar[] = [0, 1].map((i) => ({ d: `M${40 + i * 11} ${146 + i * 2}q-8 8 0 15t0 15`, s: F.modra, w: 3.8, hybe: 'blika' }))

// ───────────── stojace a sediace postavy ─────────────

interface Stojaci { readonly x: number; readonly naklon?: number; readonly pohlad?: 'vpravo' | 'vlavo'; readonly kto?: 'A' | 'B'; readonly usta?: 'usmev' | 'otvorene' | 'smutne' | 'rovne' }
function stoji({ x, naklon = 0, pohlad = 'vpravo', kto = 'A', usta = 'rovne' }: Stojaci): { dole: Tvar[]; hore: Tvar[]; plece: Bod } {
  const [tri, no, k] = kto === 'A' ? [F.triA, F.nohA, A] : [F.triB, F.nohB, B]
  const s = pohlad === 'vpravo' ? 1 : -1
  const u = (naklon * Math.PI) / 180
  const plece: Bod = [x + s * Math.sin(u) * 46, 130 - Math.cos(u) * 46]
  const hl: Bod = [plece[0] + s * Math.sin(u * 1.15) * 27 + s * 3, plece[1] - Math.cos(u * 1.15) * 27]
  const topanka = (t: Tvar[]): Tvar[] => (s === 1 ? t : t.map((q, i) => (i === 0 ? { ...q, m: `${q.m} scale(-1 1)` } : q)))
  return {
    dole: [...topanka(noha([[x - 5 * s, 130], [x - 9 * s, 160], [x - 9 * s, 186]], tmavsia(no, 0.15), 16)), ...topanka(noha([[x + 3 * s, 130], [x + 8 * s, 160], [x + 5 * s, 188]], no, 16))],
    hore: [...trup([[x, 127], plece], tri, 29), ...hlava({ x: hl[0], y: hl[1], r: 16, pohlad, uhol: s * naklon * 0.9, usta, ...k })],
    plece,
  }
}
/** Človek sediaci na zemi opretý o stenu, tvárou doprava. */
const sedi = (rameno: readonly Bod[], usta: 'smutne' | 'usmev' | 'rovne' = 'smutne', stena = true): Tvar[] => [
  ...(stena ? [{ d: obdlz(70, 30, 16, 158, 4), f: '#cdb9a2', s: '#a8927a', w: 1.6 }] : []),
  ...noha([[116, 172], [166, 148], [194, 182]], tmavsia(F.nohA, 0.15), 17), ...trup([[112, 170], [106, 112]], F.triA, 30), ...noha([[116, 174], [172, 154], [206, 184]], F.nohA, 17), ...hlava({ x: 112, y: 82, r: 17, usta, ...A }), ...ruka(rameno, F.triA, A.koza, 13),
]

// ───────────── veci ─────────────

const sanitka = (x: number, y: number, k = 1): Tvar[] => posun(`translate(${x} ${y}) scale(${k})`, [
  { d: kruh(0, 46, 78, 8), f: '#2a2145', o: 0.18 }, { d: 'M-70-34H22c12 0 19 6 25 18L60 8c9 2 14 7 14 16v14H-70Z', f: '#fffdf6', s: '#b7ab98', w: 1.8 }, { d: 'M26-25h-4V4H52L42-15c-3-7-8-10-16-10Z', f: '#9fd4f3', s: '#6c9fbf', w: 1.6 },
  { d: 'M-70 10H62l10 9H-70Z', f: F.cervena }, { d: obdlz(-48, -27, 32, 32, 7), f: F.zelena }, { d: 'M-32-21V-1M-42-11h20', s: F.biela, w: 7 }, { d: 'M-8-34v-9h17v9Z', f: F.modra, s: '#275f96', w: 1.4, hybe: 'blika' },
  ...[-42, 46].flatMap((a): Tvar[] => [{ d: kruh(a, 38, 14), f: '#3a3350' }, { d: kruh(a, 38, 6), f: '#c9d2de' }]),
])
const kvapky = (x: number, y: number, n = 3): Tvar[] => Array.from({ length: n }, (_, i) => ({ d: `M${x + i * 11} ${y + (i % 2) * 9}c-5 7-5 11 0 11s5-4 0-11Z`, f: F.cervena, s: '#a51c2c', w: 1.2 }))
/** Predlaktie zblízka. */
const predlaktie: Tvar[] = [...rurka('M262 118 304 110', 15, F.kozaA), ...rurka('M262 128 312 126', 15, F.kozaA), ...rurka('M258 140 304 142', 15, F.kozaA), ...rurka('M240 112 266 92', 16, F.kozaA), ...rurka('M-8 142 250 128', 62, F.kozaA), ...rurka('M-400 150 36 139', 74, F.triA)]
const rana = (x: number, y: number): Tvar[] => [{ d: `M${x} ${y}c8-9 30-11 42-4-10 9-32 12-42 4Z`, f: '#b3192c', s: '#7f1020', w: 1.4 }, ...kvapky(x + 8, y + 12)]
const tkanina: Tvar[] = [{ d: 'M112 108c20-10 62-12 78-2l6 42c-24 10-62 12-84 4Z', f: '#fffdf6', s: '#c9bfae', w: 1.6 }]
const obvaz = (x: number, n: number): Tvar[] => Array.from({ length: n }, (_, i) => rurka(`M${x + i * 14} 102L${x + 8 + i * 14} 166`, 17, '#f6efe2')).flat()
const spalene = (x: number, y: number, r: number): Tvar[] => [{ d: kruh(x, y, r, r * 0.8), f: '#f0705c', o: 0.75 }, { d: kruh(x - 3, y - 1, r * 0.62, r * 0.48), f: '#d93e3e', o: 0.65 }]
const voda = (x: number, y: number, h: number): Tvar[] => [{ d: obdlz(x - 9, y, 18, h, 8), f: F.voda, o: 0.82 }, { d: `M${x - 3} ${y + 5}V${y + h - 8}`, s: F.biela, w: 3, o: 0.8, hybe: 'blika' }]
const kohutik: Tvar[] = [...rurka('M160-6V24H206V44', 20, F.kov), ...rurka('M150 8H172', 12, '#8fa0b5')]
/** Otvorená dlaň zblízka, prsty doprava. */
const naDlani: Tvar[] = [...rurka('M118 124 156 98', 17, F.kozaA), ...rurka('M150 126 240 120', 15.5, F.kozaA), ...rurka('M150 139 254 138', 15.5, F.kozaA), ...rurka('M150 152 244 156', 15.5, F.kozaA), ...rurka('M146 162 216 173', 14, F.kozaA), ...rurka('M30 142H124', 42, F.kozaA), { d: 'M110 121C130 112 160 114 172 120V166C150 174 126 170 110 163Z', f: F.kozaA }, ...rurka('M-400 142H38', 56, F.triA)]
const hodiny = (x: number, y: number, t: string, r = 33): Tvar[] => [{ d: kruh(x + 1, y + 3, r + 1), f: '#2a2145', o: 0.2 }, { d: kruh(x, y, r), f: F.biela, s: F.tmava, w: 4 }, { d: `M${x} ${y - r + 5}v6M${x} ${y + r - 5}v-6`, s: F.siva, w: 3 }, { t, x, y: y + 6, v: t.length > 4 ? 17 : 20, f: F.tmava }]

const volat: Kresba = (c) => [...podlaha(196, 90), ...telefon(160, 108, 1.7, c, 'rotate(-7)'), ...vlny(218, 94), ...vlny(102, 106, -1)]
const hrudnik: Tvar[] = [{ d: 'M60 560C60 150 82 124 128 112H192C238 124 260 150 260 560Z', f: F.triA, s: tmavsia(F.triA), w: 2 }, { d: 'M104 134C88 158 80 200 78 520', s: svetlejsia(F.triA), w: 6, o: 0.5 }, ...rurka('M160 116V92', 32, F.kozaA)]

const dojcaChrbat: Tvar[] = [
  ...rurka('M-400 192H268', 50, F.nohB), ...rurka('M108 134 78 148 74 170', 20, '#ffd977'), ...rurka('M46 88C50 128 74 146 110 152', 34, F.triB), ...rurka('M104 152 212 174', 26, F.kozaB),
  ...rurka('M116 126 188 146', 46, '#ffd977'), ...rurka('M182 152 192 180', 15, '#ffd977'), ...plocha(kruh(193, 183, 7), F.kozaA),
  ...hlava({ x: 226, y: 152, r: 24, uhol: 106, usta: 'otvorene', koza: F.kozaA, vlasy: '#9a6a3e' }), ...rurka('M210 176 244 180', 13, F.kozaB), ...rurka('M208 186 238 190', 12, F.kozaB),
]

/** Dýchanie z úst do úst; `maly` je dieťa. */
const vdychuje = (znacka: readonly Tvar[], maly = false): Tvar[] => {
  const pacient = lezi({ zaklon: true, usta: 'otvorene' })
  return [...podlaha(), ...klaciNohy(-22), ...(maly ? posun('translate(19 49) scale(.7)', pacient) : pacient), ...trup([[150, 120], [98, 118]], F.triB, 29), ...ruka([[100, 122], [88, 150], [70, 150]], F.triB, B.koza), ...hlava({ x: 66, y: 126, r: 16, pohlad: 'vlavo', uhol: -62, usta: 'otvorene', ...B }), ...znacka]
}
const tridsatDva: Tvar[] = [...pocet(206, 66, '30', F.cervena, 26), { t: ':', x: 243, y: 75, v: 30, f: F.tmava }, ...pocet(276, 66, '2', F.modra, 26)]
/** Zmenší hotovú postavu, aby ostala stáť na zemi vo výške `zem`. */
const mensi = (x: number, k: number, t: readonly Tvar[], zem = 194): Tvar[] => posun(`translate(${x * (1 - k)} ${zem * (1 - k)}) scale(${k})`, t)
const dojcaHlava = (x: number, y: number, r: number, usta: 'otvorene' | 'usmev' | 'rovne' = 'otvorene'): Tvar[] => hlava({ x, y, r, pohlad: 'spredu', usta, koza: F.kozaA, vlasy: '#9a6a3e' })
const blesk = (x: number, y: number, k: number): Tvar[] => [{ d: 'M8-34-22 6H-3L-11 34 23-9H3Z', f: F.zlta, s: '#b9820c', w: 3, m: `translate(${x} ${y}) scale(${k})` }]
const kasleVlny = (x: number, y: number): Tvar[] => [{ d: `M${x} ${y}l18-9M${x + 3} ${y + 13}l22 1M${x} ${y + 26}l18 10`, s: F.modra, w: 5, hybe: 'blika' }]
const slnko = (x: number, y: number): Tvar[] => [{ d: kruh(x, y, 22), f: F.zlta, s: '#d99a12', w: 2 }, { d: `M${x} ${y - 34}v-9M${x} ${y + 34}v9M${x - 34} ${y}h-9M${x + 34} ${y}h9M${x - 24} ${y - 24}l-6-6M${x + 24} ${y - 24}l6-6M${x - 24} ${y + 24}l-6 6M${x + 24} ${y + 24}l6 6`, s: '#f2a31c', w: 5 }]
const lieVodu = (x: number, y: number): Tvar[] => [0, 1, 2].map((n) => ({ d: `M${x + n * 15} ${y + (n % 2) * 12}c-6 9-6 14 0 14s6-5 0-14Z`, f: F.voda, s: '#3b93c4', w: 1.4, hybe: 'blika' }))
const ktoJeTo: Kresba = () => {
  const a = stoji({ x: 62, usta: 'rovne' })
  const b = stoji({ x: 168, usta: 'rovne' })
  return [...podlaha(196, 146), ...a.dole, ...a.hore, ...ruka([a.plece, [56, 112], [62, 134]], F.triA, A.koza), ...mensi(168, 0.7, [...b.dole, ...b.hore, ...ruka([b.plece, [162, 112], [168, 134]], F.triA, A.koza)]), ...rurka('M244 180H286', 34, '#ffd977'), ...hlava({ x: 228, y: 176, r: 19, uhol: -84, oci: 'zavrete', usta: 'rovne', koza: F.kozaA, vlasy: '#9a6a3e' }), ...pocet(240, 62, '?', F.modra, 27)]
}
const doktor: Tvar[] = [{ d: obdlz(224, 72, 32, 22, 7), f: F.kov, s: '#7d8ca0', w: 1.6 }, ...plocha(obdlz(196, 84, 88, 102, 12), '#fffdf6'), { d: 'M240 104v32M224 120h32', s: F.cervena, w: 11 }, { d: 'M212 152H268M212 167H250', s: '#a59bb5', w: 5 }]

export const KRESBY: Readonly<Record<string, Kresba>> = {
  // nereaguje, a oživovanie podľa veku
  'nereaguje-bezpecie': () => {
    const b = stoji({ x: 284, pohlad: 'vlavo', kto: 'B' })
    return [...podlaha(192, 150), ...lezi(), ...b.dole, ...b.hore, ...ruka([b.plece, [266, 106], [244, 90]], F.triB, B.koza), { d: 'M140 40 176 102H104Z', f: F.zlta, s: '#b9820c', w: 5 }, { d: 'M140 60V81', s: F.tmava, w: 8 }, { d: kruh(140, 93, 4), f: F.tmava }]
  },
  'nereaguje-oslov': () => [...podlaha(), ...klaciNohy(-14), ...lezi(), ...klaci([[[112, 90], [102, 124], [92, 152]], [[118, 92], [114, 126], [106, 154]]], -14), ...bublina(50, 60, '?', F.biela, 1, 23), { d: 'M76 140q-9 6-10 15M128 144q10 4 12 13', s: F.cervena, w: 4, hybe: 'blika' }],
  'nereaguje-volaj': volat,
  'nereaguje-dych': () => [...podlaha(), ...klaciNohy(-40), ...lezi({ zaklon: true, usta: 'otvorene' }), ...klaci([[[88, 92], [70, 118], [56, 148]], [[94, 92], [92, 126], [78, 156]]], -40, { x: 112, y: 62, uhol: 34 }), ...dychZboku, ...hodiny(262, 72, '10 s')],
  'vek-kto': ktoJeTo,
  'vekvoda-kto': ktoJeTo,
  'kpr-topenie': () => [...vdychuje([...pocet(206, 62, '5×', F.modra, 28)]), { d: 'M244 74q9-9 18 0t18 0 18 0M244 94q9-9 18 0t18 0 18 0', s: F.voda, w: 6 }],
  'kpr-ruky': () => [
    ...hrudnik, ...hlava({ x: 160, y: 62, r: 31, pohlad: 'spredu', oci: 'zavrete', usta: 'rovne', ...A }),
    { d: kruh(160, 168, 37), s: F.biela, w: 8, o: 0.6 }, { d: kruh(160, 168, 37), s: F.cervena, w: 5, c: '9 8', hybe: 'blika' }, ...dlan('translate(160 168) rotate(-66) scale(.86)'), ...dlan('translate(160 164) rotate(66) scale(.86)', F.kozaB, F.triB, -1),
  ],
  'kpr-stlac': () => [...masaz(), ...sipka([[46, 84], [46, 138]], F.cervena, 7), { t: '5–6 cm', x: 46, y: 70, v: 19, f: F.cervena }],
  'kpr-rytmus': () => vdychuje(tridsatDva),
  'kprdieta-vdychy': () => vdychuje(pocet(236, 62, '5×', F.modra, 28), true),
  'kprdieta-ruky': () => [...mensi(160, 0.86, [...hrudnik, ...hlava({ x: 160, y: 62, r: 36, pohlad: 'spredu', oci: 'zavrete', usta: 'rovne', ...A })], 40), { d: kruh(160, 160, 33), s: F.biela, w: 8, o: 0.6 }, { d: kruh(160, 160, 33), s: F.cervena, w: 5, c: '9 8', hybe: 'blika' }, ...dlan('translate(160 160) rotate(66) scale(.86)', F.kozaB, F.triB, -1)],
  'kprdieta-stlac': () => [...podlaha(), ...klaciNohy(-12), ...posun('translate(33 49) scale(.7)', lezi()), ...klaci([[[116, 88], [113, 122], [108, 156]]], -12), ...sipka([[46, 84], [46, 138]], F.cervena, 7), { t: '1/3', x: 46, y: 70, v: 24, f: F.cervena }],
  'kprdieta-rytmus': () => vdychuje(tridsatDva, true),
  'kprdojca-vdychy': () => [
    ...podlaha(196, 130), ...rurka('M150 168H250', 46, '#ffd977'), ...rurka('M244 160 276 150', 18, '#ffd977'), ...rurka('M244 176 280 180', 18, '#ffd977'), ...rurka('M168 160 200 140', 15, '#ffd977'),
    ...hlava({ x: 112, y: 164, r: 28, uhol: -88, oci: 'zavrete', usta: 'rovne', koza: F.kozaA, vlasy: '#9a6a3e' }), ...rurka('M330 40 196 66', 58, F.triB), ...rurka('M196 72 160 84', 28, F.kozaB), ...hlava({ x: 124, y: 92, r: 38, uhol: 82, oci: 'zavrete', usta: 'otvorene', ...B }), ...pocet(268, 108, '5×', F.modra, 26),
  ],
  'kprdojca-palce': () => [
    ...rurka('M-300 330C76 176 244 176 620 330', 54, F.nohB), ...rurka('M140 160 124 192', 24, '#ffd977'), ...rurka('M180 160 196 192', 24, '#ffd977'), ...rurka('M134 106 104 84', 17, '#ffd977'), ...rurka('M186 106 216 84', 17, '#ffd977'), ...plocha(kruh(100, 81, 8), F.kozaA), ...plocha(kruh(220, 81, 8), F.kozaA), ...rurka('M160 114V150', 64, '#ffd977'),
    ...hlava({ x: 160, y: 54, r: 31, pohlad: 'spredu', usta: 'otvorene', koza: F.kozaA, vlasy: '#9a6a3e' }),
    ...[-1, 1].flatMap((s) => [...rurka(`M${160 + s * 460} 200L${160 + s * 92} 140`, 32, F.triB), ...rurka(`M${160 + s * 92} 140L${160 + s * 50} 134`, 27, F.kozaB), ...rurka(`M${160 + s * 52} 144L${160 + s * 34} 154`, 12, F.kozaB), ...rurka(`M${160 + s * 52} 136L${160 + s * 32} 142`, 12, F.kozaB), ...rurka(`M${160 + s * 52} 126L${160 + s * 10} 122`, 14, F.kozaB)]),
    { d: kruh(160, 122, 24), s: F.cervena, w: 4, c: '7 7', hybe: 'blika' }
  ],
  'kprdojca-rytmus': () => [...dojcaHlava(160, 138, 52, 'rovne'), ...pocet(108, 46, '30', F.cervena, 27), { t: ':', x: 160, y: 56, v: 32, f: F.tmava }, ...pocet(210, 46, '2', F.modra, 27)],
  'aed-aed': () => [
    ...podlaha(194, 110), ...rurka('M128 64C128 38 192 38 192 64', 11, '#d9a021'), ...plocha(obdlz(84, 62, 152, 126, 18), '#f6c445'), { d: obdlz(96, 74, 128, 62, 10), f: '#fff7e0', s: '#b98a1c', w: 1.6 }, { d: 'M160 129C140 115 130 107 130 96 130 86 138 81 146 81 153 81 158 85 160 91 162 85 167 81 174 81 182 81 190 86 190 96 190 107 180 115 160 129Z', f: F.cervena }, { d: 'M166 84 148 107H159L154 124 174 101H162Z', f: F.biela },
    ...plocha(kruh(122, 162, 14), F.zelena), { d: 'M122 154v8', s: F.biela, w: 4 }, { d: 'M150 154H216M150 163H216M150 172H196', s: '#b98a1c', w: 4, o: 0.7 }, ...vlny(246, 98), ...vlny(74, 98, -1),
  ],
  'aed-vyboj': () => [
    ...hrudnik, ...hlava({ x: 160, y: 62, r: 31, pohlad: 'spredu', oci: 'zavrete', usta: 'rovne', ...A }), ...plocha('M88 138h34v40H88Z', F.biela), ...plocha('M198 172h34v40h-34Z', F.biela), { d: 'M105 178C108 206 90 214 40 218M215 212C214 220 210 224 200 228', s: F.siva, w: 3.5 }, ...blesk(160, 168, 1.05),
    ...dlan('translate(276 70) rotate(40) scale(.8)'), ...zakaz(274, 64, 38),
  ],
  'aed-dokedy': () => {
    const b = stoji({ x: 58, kto: 'B', usta: 'usmev' })
    return [...podlaha(192, 146), ...sanitka(212, 130, 1.1), ...b.dole, ...b.hore, ...ruka([b.plece, [86, 78], [92, 44]], F.triB, B.koza)]
  },

  // nereaguje, ale dýcha
  'stabilizovana-volaj': volat,
  'stabilizovana-uraz': () => [...podlaha(192, 140), ...lezi(), ...rurka('M214 188 262 24', 7, '#b98a4a'), ...rurka('M252 190 294 36', 7, '#b98a4a'), ...[0, 1, 2, 3].map((n): Tvar => ({ d: `M${222 + n * 12} ${158 - n * 38}l37 3`, s: '#d8ab66', w: 7 })), ...pocet(112, 78, '?', F.cervena, 27)],
  'stabilizovana-nohy': () => [...zhora(), ...zhoraPomaha(196, [[190, 140], [232, 142]]), ...sipka([[214, 62], [290, 60]], F.cervena, 5.5)],
  'stabilizovana-blizsia': () => [...zhora({ blizsia: true }), ...zhoraPomaha(150, [[108, 174], [176, 172]]), { d: 'M112 128h14v14', s: F.biela, w: 7 }, { d: 'M112 128h14v14', s: F.cervena, w: 4 }, ...sipka([[34, 204], [40, 178]], F.cervena, 5)],
  'stabilizovana-dalsia': () => [...zhora({ blizsia: true, dalsia: true }), ...zhoraPomaha(166, [[94, 142], [190, 168]]), ...sipka([[176, 52], [152, 84], [130, 96]], F.cervena, 5.5)],
  'stabilizovana-koleno': () => [...zhora({ blizsia: true, dalsia: true, koleno: true }), ...zhoraPomaha(176, [[92, 142], [206, 84]]), ...sipka([[266, 92], [262, 54], [226, 52]], F.cervena, 5.5)],
  'stabilizovana-otoc': () => [...zhora({ blizsia: true, dalsia: true, koleno: true }), ...zhoraPomaha(172, [[90, 138], [206, 84]]), ...sipka([[220, 48], [264, 92], [240, 152]], F.cervena, 7.5)],
  'stabilizovana-hlava': () => [...naBoku, ...sipka([[30, 142], [20, 110], [32, 74]], F.cervena, 5.5), { d: 'M166 122h15v-14M170 146h14v14', s: F.cervena, w: 4 }, ...fajka(268, 56, 20)],
  'stabilizovana-sleduj': () => [...naBoku, ...dychNaBoku, ...pocet(206, 54, '?', F.modra, 21), { d: 'M238 42q16-9 34 2M238 56h40M238 70q20 8 34-2', s: F.modra, w: 4.5, hybe: 'blika' }],
  'uraz-nehyb': () => [...podlaha(), ...lezi(), ...sipka([[214, 138], [170, 96], [112, 128]], F.siva, 8), ...zakaz(164, 104, 40)],
  'uraz-dych': () => [...podlaha(), ...klaciNohy(-40), ...lezi({ zaklon: true }), ...klaci([[[88, 92], [70, 118], [56, 148]], [[94, 92], [92, 126], [78, 156]]], -40, { x: 112, y: 62, uhol: 34 }), ...dychZboku, ...pocet(262, 68, '?', F.modra, 27)],

  // dusí sa
  'dusenie-kasli': () => {
    const a = stoji({ x: 204, naklon: 8, usta: 'otvorene' })
    const b = stoji({ x: 88, kto: 'B' })
    return [...podlaha(194), ...b.dole, ...b.hore, ...a.dole, ...a.hore, ...ruka([a.plece, [232, 112], [224, 78]], F.triA, A.koza), ...ruka([b.plece, [110, 110], [136, 104]], F.triB, B.koza), ...bublina(132, 30, '?', F.biela, -1), { d: 'M246 54l17-7M249 64l20 1M245 74l16 9', s: F.modra, w: 4.5, hybe: 'blika' }]
  },
  'dusenie-volaj': volat,
  'dusenie-chrbat': () => {
    const a = stoji({ x: 176, naklon: 52, usta: 'otvorene' })
    const b = stoji({ x: 112, naklon: 10, kto: 'B' })
    return [...podlaha(194), ...b.dole, ...a.dole, ...ruka([b.plece, [150, 130], [206, 122]], tmavsia(F.triB, 0.15), B.koza), ...a.hore, ...ruka([[a.plece[0] - 4, a.plece[1] + 4], [214, 136], [198, 158]], F.triA, A.koza), ...b.hore, ...ruka([b.plece, [140, 52], [182, 84]], F.triB, B.koza), ...sipka([[176, 30], [192, 70]], F.cervena, 6.5), ...pocet(272, 48, '5×', F.cervena, 25)]
  },
  'dusenie-brucho': () => {
    const a = stoji({ x: 176, naklon: 12, usta: 'otvorene' })
    const b = stoji({ x: 138, naklon: 10, kto: 'B' })
    return [...podlaha(194), ...b.dole, ...b.hore, ...a.dole, ...a.hore, ...ruka([a.plece, [214, 102], [236, 124]], tmavsia(F.triA, 0.1), A.koza), ...ruka([b.plece, [170, 120], [196, 112]], F.triB, B.koza, 13), ...plocha(kruh(197, 109, 9), F.kozaB), ...sipka([[254, 132], [226, 116], [212, 88]], F.cervena, 6.5), ...pocet(280, 52, '5×', F.modra, 25)]
  },
  'dusenie-striedaj': () => [...podlaha(190, 110), ...pocet(92, 108, '5×', F.cervena, 42), ...pocet(228, 108, '5×', F.modra, 42), ...sipka([[112, 48], [160, 26], [208, 50]], F.tmava, 6.5), ...sipka([[208, 168], [160, 190], [112, 166]], F.tmava, 6.5)],
  'dusenie-lekar': () => [...podlaha(194, 130), ...posun('translate(-44 0)', sedi([[106, 116], [122, 146], [150, 134]], 'usmev', false)), ...doktor],
  'kasle-povzbud': () => {
    const a = stoji({ x: 204, naklon: 8, usta: 'otvorene' })
    const b = stoji({ x: 88, kto: 'B', usta: 'usmev' })
    return [...podlaha(194), ...b.dole, ...b.hore, ...a.dole, ...a.hore, ...ruka([a.plece, [232, 112], [224, 78]], F.triA, A.koza), ...ruka([b.plece, [110, 110], [136, 104]], F.triB, B.koza), ...kasleVlny(246, 48), ...fajka(132, 36, 21)]
  },

  // dusí sa dojča
  'dojca-kasli': () => [...dojcaHlava(134, 116, 70), ...kasleVlny(222, 104), ...pocet(272, 48, '?', F.modra, 25)],
  'dojca-volaj': volat,
  'dojca-poloha': () => [...dojcaChrbat, ...sipka([[284, 76], [284, 146]], F.modra, 6)],
  'dojca-chrbat': () => [...dojcaChrbat, ...dlan('translate(156 84) rotate(16) scale(.7)'), ...sipka([[212, 28], [200, 76]], F.cervena, 6.5), ...pocet(272, 54, '5×', F.cervena, 25)],
  'dojca-hrudnik': () => [
    ...rurka('M-300 330C76 176 244 176 620 330', 54, F.nohB), ...rurka('M140 160 124 192', 24, '#ffd977'), ...rurka('M180 160 196 192', 24, '#ffd977'), ...rurka('M134 106 104 84', 17, '#ffd977'), ...rurka('M186 106 216 84', 17, '#ffd977'), ...plocha(kruh(100, 81, 8), F.kozaA), ...plocha(kruh(220, 81, 8), F.kozaA), ...rurka('M160 114V150', 64, '#ffd977'),
    ...hlava({ x: 160, y: 54, r: 31, pohlad: 'spredu', usta: 'otvorene', koza: F.kozaA, vlasy: '#9a6a3e' }),
    ...[-1, 1].flatMap((s) => [...rurka(`M${160 + s * 460} 200L${160 + s * 92} 140`, 32, F.triB), ...rurka(`M${160 + s * 92} 140L${160 + s * 50} 134`, 27, F.kozaB), ...rurka(`M${160 + s * 52} 144L${160 + s * 34} 154`, 12, F.kozaB), ...rurka(`M${160 + s * 52} 136L${160 + s * 32} 142`, 12, F.kozaB), ...rurka(`M${160 + s * 52} 126L${160 + s * 10} 122`, 14, F.kozaB)]),
    { d: kruh(160, 122, 24), s: F.cervena, w: 4, c: '7 7', hybe: 'blika' }, ...pocet(280, 46, '5×', F.modra, 25),
  ],
  'dojca-striedaj': () => [...podlaha(190, 110), ...pocet(92, 108, '5×', F.cervena, 42), ...pocet(228, 108, '5×', F.modra, 42), ...sipka([[112, 48], [160, 26], [208, 50]], F.tmava, 6.5), ...sipka([[208, 168], [160, 190], [112, 166]], F.tmava, 6.5)],
  'dojca-lekar': () => [...podlaha(194, 130), ...dojcaHlava(102, 124, 56, 'usmev'), ...doktor],

  // silné krvácanie
  'krvacanie-tlac': () => [...predlaktie, ...tkanina, { d: 'M134 138c10-8 28-8 36 0-6 9-28 9-36 0Z', f: '#d6384a', o: 0.5 }, ...dlan('translate(152 112) rotate(4) scale(1.05)'), ...sipka([[228, 26], [228, 84]], F.cervena, 8)],
  'krvacanie-volaj': volat,
  'krvacanie-drz': () => [...predlaktie, ...tkanina, ...dlan('translate(152 112) rotate(4) scale(1.05)'), ...pocet(256, 50, '?', F.cervena, 30)],
  'krvacanie-skrtidlo': () => [
    ...predlaktie, ...rana(186, 130), ...rurka('M76 104 84 174', 20, '#3a3350'), ...rurka('M56 132 104 128', 9, F.kov), { d: 'M98 84V72M188 84V72', s: F.cervena, w: 4 }, ...sipka([[140, 78], [104, 78]], F.cervena, 5), ...sipka([[146, 78], [182, 78]], F.cervena, 5), { t: '5–7 cm', x: 143, y: 62, v: 19, f: F.cervena },
    { d: kruh(276, 46, 27), f: F.biela, s: F.tmava, w: 4 }, { d: 'M276 29V47L288 54', s: F.tmava, w: 4.5 },
  ],
  'krvacanie-obvaz': () => [...predlaktie, ...obvaz(104, 8), { d: 'M140 130c8-7 22-7 30 0-6 8-24 8-30 0Z', f: '#d6384a', o: 0.55 }, ...rurka('M208 102C226 66 240 54 258 52', 15, '#f6efe2'), ...plocha(kruh(268, 48, 18), '#f6efe2'), { d: kruh(268, 48, 9), s: '#c9bfae', w: 3 }, ...sipka([[92, 84], [150, 54], [206, 76]], F.cervena, 5.5)],
  'krvacanie-teplo': () => [...podlaha(), ...lezi(), { d: 'M84 158C98 144 130 150 158 150 194 148 232 150 262 156L268 188H84Z', f: '#f2c35b', s: '#b98a1c', w: 1.8 }, { d: 'M98 164C128 156 200 158 250 166', s: '#fff3c9', w: 5, o: 0.7 }, ...plocha('M196 52h38l-6 52h-26Z', '#dff2fb'), { d: 'M200 70h30l-4 31h-22Z', f: F.voda }, ...zakaz(215, 78, 36)],
  'tlacdalej-tlac': () => [...hrudnik, ...hlava({ x: 160, y: 62, r: 31, pohlad: 'spredu', usta: 'smutne', ...A }), ...posun('translate(8 52)', tkanina), { d: 'M144 186c10-8 28-8 36 0-6 9-28 9-36 0Z', f: '#d6384a', o: 0.5 }, ...dlan('translate(166 176) rotate(-62)'), ...sipka([[256, 96], [206, 148]], F.cervena, 8)],
  'hrudrana-nechaj': () => [...hrudnik, ...hlava({ x: 160, y: 62, r: 31, pohlad: 'spredu', usta: 'smutne', ...A }), ...rana(108, 158), { d: 'M104 150q-14-6-10-20t-10-20M122 146q-8-10 0-20t-4-18', s: F.modra, w: 4.5, hybe: 'blika' }, ...rurka('M244 168 286 128', 30, '#f6efe2'), ...plocha(kruh(262, 150, 21), '#f6efe2'), { d: kruh(262, 150, 10), s: '#c9bfae', w: 3 }, ...zakaz(264, 148, 42)],

  // topenie
  'topenie-nechod': () => {
    const b = stoji({ x: 268, pohlad: 'vlavo', kto: 'B' })
    return [
      ...plocha('M206 560V196C206 190 214 188 226 188H700V560Z', '#8fc076'), ...b.dole, ...b.hore, ...rurka('M250 96 128 128', 7, '#b98a4a'), ...ruka([b.plece, [256, 104], [238, 100]], F.triB, B.koza),
      ...ruka([[74, 150], [54, 128], [56, 100]], F.triA, A.koza, 13), ...ruka([[94, 150], [114, 138], [126, 126]], F.triA, A.koza, 13), ...hlava({ x: 84, y: 132, r: 19, usta: 'otvorene', ...A }), { d: 'M-400 158q20-12 40 0t40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0 40 0 46 0V600H-400Z', f: F.voda, o: 0.92 }, { d: 'M20 182q12-8 24 0t24 0M110 192q12-8 24 0t24 0M50 208q12-8 24 0t24 0', s: F.biela, w: 4, o: 0.8, hybe: 'blika' },
    ]
  },
  'topenie-dych': () => [...podlaha(), ...klaciNohy(-40), ...lezi({ zaklon: true, usta: 'otvorene' }), ...klaci([[[88, 92], [70, 118], [56, 148]], [[94, 92], [92, 126], [78, 156]]], -40, { x: 112, y: 62, uhol: 34 }), ...dychZboku, ...hodiny(262, 72, '10 s')],
  'topenie-teplo': () => [...podlaha(), ...lezi(), { d: 'M84 158C98 144 130 150 158 150 194 148 232 150 262 156L268 188H84Z', f: '#f2c35b', s: '#b98a1c', w: 1.8 }, { d: 'M98 164C128 156 200 158 250 166', s: '#fff3c9', w: 5, o: 0.7 }, ...dychZboku, ...fajka(236, 76, 24)],

  // popálenina
  'popalenina-prec': () => {
    const b = stoji({ x: 92, pohlad: 'vlavo', usta: 'smutne' })
    return [...podlaha(194), ...b.dole, ...b.hore, ...ruka([b.plece, [74, 112], [50, 102]], F.triA, A.koza), ...spalene(50, 102, 9), ...rurka('M268 108H296', 10, '#3a3350'), ...plocha(obdlz(206, 92, 64, 40, 9), F.cervena), ...rurka('M202 92H274', 9, '#a51c2c'), ...plocha(obdlz(190, 142, 104, 48, 8), '#8c93a8'), { d: 'M216 140q-7-8 0-14M238 140q-7-10 0-16M260 140q-7-8 0-14', s: '#f59d2f', w: 6, hybe: 'blika' }, { d: 'M224 80q-9-10 0-20t0-20M250 80q-9-10 0-20t0-20', s: '#9fb2c8', w: 5, hybe: 'blika' }, ...sipka([[182, 60], [124, 60]], F.cervena, 7)]
  },
  'popalenina-volaj': (c) => [...podlaha(198, 120), ...telefon(92, 110, 1.5, c, 'rotate(-7)'), ...dlan('translate(226 124) rotate(180) scale(1.2)', F.kozaA, F.triA, -1)],
  'popalenina-chlad': () => [...naDlani, ...spalene(206, 138, 24), ...voda(206, 46, 92), ...kohutik, { d: 'M178 170q-8 18-20 30M206 178q2 14-2 28M234 168q12 14 22 26', s: F.voda, w: 8, o: 0.85 }, ...hodiny(56, 52, '20 min', 36)],
  'popalenina-prstene': () => [...naDlani, ...spalene(150, 142, 20), { d: 'M214 131v16', s: '#f2b21c', w: 8 }, { d: 'M213 132v12', s: '#fff0b5', w: 2.5 }, ...rurka('M78 122V163', 13, '#6b4a8f'), ...plocha(kruh(78, 142, 15), '#e9eef5'), { d: 'M78 134v8l6 4', s: F.tmava, w: 2.6 }, ...sipka([[226, 102], [282, 96]], F.cervena, 6), ...sipka([[78, 106], [78, 56]], F.cervena, 6)],
  'popalenina-nie': () => [
    ...podlaha(178, 130), { d: 'M50 94 84 74 122 92 120 132 86 152 50 134Z', f: '#cdeefb', s: '#7fb9d6', w: 2 }, { d: 'M50 94 86 112 122 92M86 112V152', s: '#7fb9d6', w: 2 }, { d: 'M58 104 78 114', s: F.biela, w: 5, o: 0.8 }, ...zakaz(86, 112, 50),
    ...rurka('M180 144H284', 44, F.kozaA), ...spalene(232, 140, 25), ...plocha('M212 130c2-18 36-20 40-1 0 8-40 9-40 1Z', '#ffe1d0'), { d: 'M268 58 240 112', s: '#77879b', w: 5 }, ...zakaz(232, 112, 50),
  ],
  'popalenina-prikry': () => [...naDlani, ...spalene(196, 140, 24), { d: 'M146 104C180 96 226 98 250 108L254 172C220 184 176 184 146 174Z', f: '#eaf6fd', s: '#9dbbd0', w: 1.8, o: 0.88 }, { d: 'M164 116 176 164M192 110 200 170M224 112 228 166', s: F.biela, w: 4, o: 0.9 }, ...sipka([[200, 30], [200, 84]], F.cervena, 7), ...fajka(276, 52, 20)],

  // cievna mozgová príhoda
  'mrtvica-volaj': volat,
  'mrtvica-tvar': () => [...busta(160, 84), ...rurka('M160 206V168', 46, F.kozaA), ...hlava({ x: 160, y: 104, r: 66, pohlad: 'spredu', usta: 'krive', ...A }), ...sipka([[250, 86], [254, 146]], F.cervena, 7.5)],
  'mrtvica-ruky': () => [...podlaha(204, 100), ...rurka('M118 560V132', 56, F.triA), ...rurka('M118 112V98', 22, F.kozaA), ...ruka([[126, 122], [190, 112], [238, 106]], tmavsia(F.triA, 0.12), A.koza, 18), ...hlava({ x: 120, y: 68, r: 29, usta: 'krive', ...A }), ...ruka([[120, 130], [176, 152], [220, 178]], F.triA, A.koza, 19), ...sipka([[262, 120], [262, 176]], F.cervena, 7)],
  'mrtvica-rec': () => [...busta(98, 74), ...rurka('M98 208V176', 38, F.kozaA), ...hlava({ x: 98, y: 118, r: 52, usta: 'krive', ...A }), { d: 'M182 88 160 122 208 104Z', f: F.biela, s: '#c9c2d6', w: 1.6 }, { d: kruh(232, 72, 64, 40), f: F.biela, s: '#c9c2d6', w: 1.6 }, { d: 'M194 66q8-16 16 0t16 0q5 12 14-3t14 6 12-4M202 86q10 8 20 0t18 2 18-3', s: F.cervena, w: 5.5 }],
  'mrtvica-ine': () => [...hlava({ x: 88, y: 118, r: 46, pohlad: 'spredu', usta: 'smutne', ...A }), { d: 'M46 52q42-22 84 0-38 16-74 6', s: F.modra, w: 5.5, hybe: 'blika' }, { d: 'M182 104C206 72 262 72 286 104 262 136 206 136 182 104Z', f: F.biela, s: F.tmava, w: 4.5 }, { d: kruh(234, 104, 19), f: F.modra, s: '#275f96', w: 2 }, { d: kruh(234, 104, 9), f: '#211d36' }, { d: obdlz(174, 62, 62, 84, 10), f: '#57516f', o: 0.82 }],
  'mrtvica-cas': () => [...podlaha(204, 90), { d: kruh(162, 113, 79), f: '#2a2145', o: 0.18 }, { d: kruh(160, 108, 78), f: F.biela, s: F.tmava, w: 7 }, { d: 'M160 42v13M160 161v13M94 108h13M213 108h13', s: F.siva, w: 6 }, { d: 'M160 108V62', s: F.tmava, w: 8 }, { d: 'M160 108 194 128', s: F.cervena, w: 8 }, { d: kruh(160, 108, 7), f: F.tmava }],
  'mrtvica-poloz': () => [...podlaha(), ...plocha('M34 168C40 158 84 160 92 170L90 186H38Z', '#f2c35b'), ...noha([[150, 170], [204, 171], [252, 173]], F.nohA, 16, F.topanka, -84), ...trup([[94, 163], [150, 170]], F.triA, 30), ...ruka([[98, 166], [126, 180], [152, 181]], F.triA, A.koza), ...hlava({ x: 64, y: 148, r: 16, uhol: -72, ...A }), ...posun('translate(8 0)', plocha('M206 50h38l-6 52h-26Z', '#dff2fb')), { d: 'M218 68h30l-4 31h-22Z', f: F.voda }, ...zakaz(233, 76, 36), ...fajka(118, 76, 20)],
  'mrtvica-sleduj': () => [...podlaha(192, 140), ...sedi([[106, 116], [130, 142], [152, 140]], 'rovne'), ...klaciNohy(86), ...klaci([[[212, 90], [180, 112], [140, 116]]], 86, { x: 112, y: 62, uhol: 6 })],

  // infarkt
  'infarkt-bolest': () => [...hrudnik, ...hlava({ x: 160, y: 62, r: 33, pohlad: 'spredu', usta: 'smutne', ...A }), ...[44, 31, 18].map((r, i): Tvar => ({ d: kruh(160, 168, r), f: F.cervena, o: 0.28 + i * 0.16, hybe: 'blika' })), ...ruka([[90, 148], [92, 206], [152, 176]], F.triA, A.koza, 24)],
  'infarkt-kam': () => [
    ...hrudnik, ...hlava({ x: 160, y: 62, r: 33, pohlad: 'spredu', usta: 'smutne', ...A }), { d: kruh(160, 168, 21), f: F.cervena, o: 0.9 },
    ...sipka([[140, 156], [102, 138]], F.cervena, 5.5), ...sipka([[180, 156], [220, 142], [236, 186]], F.cervena, 5.5), ...sipka([[152, 146], [144, 116], [148, 90]], F.cervena, 5.5), { d: 'M210 38c-6 8-6 13 0 13s6-5 0-13ZM222 62c-6 8-6 13 0 13s6-5 0-13Z', f: F.voda, s: '#3b93c4', w: 1.2 },
  ],
  'infarkt-posad': () => [...podlaha(192, 120), ...sedi([[106, 116], [130, 142], [118, 126]], 'rovne'), ...fajka(256, 66, 22)],
  'infarkt-sleduj': () => [...podlaha(192, 140), ...sedi([[106, 116], [130, 142], [118, 126]], 'rovne'), ...klaciNohy(86), ...klaci([[[212, 90], [180, 112], [140, 116]]], 86, { x: 112, y: 62, uhol: 6 })],

  // odpadnutie a prehriatie
  'odpadnutie-ako': () => [...podlaha(), ...klaciNohy(-14), ...lezi(), ...klaci([[[112, 90], [102, 124], [92, 152]], [[118, 92], [114, 126], [106, 154]]], -14), ...bublina(50, 60, '?', F.biela, 1, 23), { d: 'M76 140q-9 6-10 15M128 144q10 4 12 13', s: F.cervena, w: 4, hybe: 'blika' }],
  'odpadnutie-lahni': () => {
    const s = stoji({ x: 88 })
    return [
      ...podlaha(194, 142), ...noha([[82, 130], [90, 160], [104, 188]], tmavsia(F.nohA, 0.15), 16), ...noha([[94, 130], [90, 160], [74, 188]], F.nohA, 16), ...s.hore, ...ruka([s.plece, [72, 112], [94, 126]], F.triA, A.koza),
      ...noha([[214, 160], [250, 146], [240, 186]], tmavsia(F.nohA, 0.15), 17), ...trup([[212, 156], [226, 112]], F.triA, 29), ...noha([[214, 162], [254, 152], [242, 188]], F.nohA, 17), ...hlava({ x: 236, y: 86, r: 16, uhol: 8, ...A }), ...ruka([[226, 116], [242, 138], [262, 146]], F.triA, A.koza), ...fajka(154, 48, 19),
    ]
  },
  'odpadnutie-vstat': () => [...podlaha(), ...posun('translate(52 0)', sedi([[106, 116], [130, 146], [152, 140]], 'rovne', false)), ...posun('translate(200 0) scale(-1 1)', [...klaciNohy(-20), ...klaci([[[106, 92], [88, 112], [64, 122]]], -20, { x: 112, y: 62, uhol: 8 })]), ...sipka([[250, 88], [250, 36]], F.siva, 7), ...zakaz(250, 62, 30)],
  'odpadnutie-volaj': volat,
  'teplo-ako': () => [...busta(128, 84), ...rurka('M128 206V176', 42, F.kozaA), ...hlava({ x: 128, y: 120, r: 54, pohlad: 'spredu', usta: 'smutne', koza: '#f2a58c', vlasy: F.vlasyA }), ...lieVodu(66, 96), ...slnko(262, 58), ...pocet(238, 158, '?', F.modra, 26)],
  'teplo-tien': () => [...podlaha(), { d: 'M106 94V176', s: '#8f6a45', w: 11 }, { d: 'M30 96C52 30 158 18 184 96Z', f: '#58b08a', s: '#2f7a5c', w: 2 }, { d: 'M50 86C66 52 90 42 110 38', s: '#a5dcc2', w: 6, o: 0.7 }, ...lezi(), { d: 'M46 148C56 140 72 140 82 148L80 158C70 152 56 152 46 158Z', f: '#bfe6f7', s: '#6ba8c6', w: 1.8 }, { d: kruh(256, 54, 20), f: F.zlta, s: '#d99a12', w: 2 }, { d: 'M256 22v-8M256 94v-8M224 54h-8M296 54h-8M233 31l-6-6M279 31l6-6M233 77l-6 6M279 77l6 6', s: '#f2a31c', w: 5 }, { d: 'M18 142q-7-8 0-15M32 134q-7-8 0-15', s: F.modra, w: 4, hybe: 'blika' }],
  'teplo-voda': () => [...podlaha(192, 130), ...sedi([[106, 116], [140, 128], [146, 100]], 'usmev'), ...plocha('M134 74h26l-4 32h-18Z', '#dff2fb'), { d: 'M137 86h20l-3 18h-14Z', f: F.voda }],
  'upal-volaj': volat,
  'upal-chlad': () => [...podlaha(), { d: 'M106 94V176', s: '#8f6a45', w: 11 }, { d: 'M30 96C52 30 158 18 184 96Z', f: '#58b08a', s: '#2f7a5c', w: 2 }, { d: 'M50 86C66 52 90 42 110 38', s: '#a5dcc2', w: 6, o: 0.7 }, ...lezi(), { d: 'M46 148C56 140 72 140 82 148L80 158C70 152 56 152 46 158Z', f: '#bfe6f7', s: '#6ba8c6', w: 1.8 }, { d: kruh(256, 54, 20), f: F.zlta, s: '#d99a12', w: 2 }, { d: 'M256 22v-8M256 94v-8M224 54h-8M296 54h-8M233 31l-6-6M279 31l6-6M233 77l-6 6M279 77l6 6', s: '#f2a31c', w: 5 }, { d: 'M18 142q-7-8 0-15M32 134q-7-8 0-15', s: F.modra, w: 4, hybe: 'blika' }, ...lieVodu(128, 122), ...lieVodu(196, 120)],

  // krvácanie z nosa
  'nos-predklon': () => [...krvNos(30), ...kvapky(224, 138, 2), ...plocha('M190 176C206 166 246 166 262 176L256 200C238 208 212 208 196 200Z', '#fffdf6'), ...sipka([[70, 52], [112, 26], [158, 34]], F.cervena, 6.5)],
  'nos-stlac': () => [
    ...busta(146, 104), ...hlava({ x: 146, y: 102, r: 74, pohlad: 'spredu', oci: 'zavrete', usta: 'rovne', ...A }), { d: 'M138 92C136 112 130 122 132 130 136 138 156 138 160 130 162 122 156 112 154 92Z', f: svetlejsia(F.kozaA, 0.25), s: tmavsia(F.kozaA, 0.35), w: 2 },
    ...rurka('M560 470 222 196', 36, F.triB), ...rurka('M222 196 196 178', 32, F.kozaB), ...rurka('M188 168C176 150 172 138 164 124', 16, F.kozaB), ...rurka('M180 184C152 176 134 156 128 128', 16, F.kozaB), ...hodiny(270, 50, '10 min', 36),
  ],
  'nos-nie': () => posun('translate(94 -14) scale(1)', [...podlaha(182, 132), ...plocha(obdlz(38, 84, 54, 54, 7), '#fffdf6', 'rotate(-10 64 112)'), { d: 'M52 84V138M65 84V138M78 84V138M38 98H92M38 111H92M38 124H92', s: '#d3c8b4', w: 1.8, m: 'rotate(-10 64 112)' }, ...zakaz(66, 112, 54)]),
  'nos-volaj': volat,
  'nos-potom': () => [...podlaha(192, 130), ...posun('translate(-30 0)', sedi([[106, 116], [130, 146], [152, 140]], 'usmev')), ...hodiny(248, 72, '24 h', 38)],
}

/** Hlava v predklone, z nosa tečie krv. */
function krvNos(uhol: number): Tvar[] {
  return [...busta(84, 92), ...rurka('M98 200 126 158', 42, F.kozaA), ...hlava({ x: 152, y: 108, r: 60, uhol, usta: 'smutne', ...A }), { d: 'M206 142q4 12 2 22', s: F.cervena, w: 6 }]
}

/** Kresbička na kartičke situácie. */
export const ZNAKY: Readonly<Record<string, string>> = { nereaguje: 'kpr-stlac', stabilizovana: 'stabilizovana-hlava', dusenie: 'dusenie-chrbat', dojca: 'dojca-chrbat', krvacanie: 'krvacanie-tlac', topenie: 'topenie-nechod', popalenina: 'popalenina-chlad', mrtvica: 'mrtvica-tvar', infarkt: 'infarkt-bolest', odpadnutie: 'odpadnutie-lahni', teplo: 'teplo-ako', nos: 'nos-stlac' }
