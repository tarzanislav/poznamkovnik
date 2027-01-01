// SPDX-License-Identifier: MPL-2.0
// Živé zvieratá na tých istých miestach ako kostry v kosti.ts, aby telo sadlo presne na zložené kosti. Objem robia
// posunuté kópie obrysu orezané samy sebou (svetlo zľava hore), nie rozmazanie, ktoré spomaľuje telefóny.

import { type IdKostry } from './kosti'
import { type B, hladka, pozdlz, poKrivke, prechod, premen, uzky } from './kresba'
import { nahodaZo } from '../nahoda'

const OKOLO = 'M-400 -400H1400V1000H-400Z'
/** Plocha s objemom: výplň, vzor orezaný tvarom, tmavý okraj vpravo dole a svetlý vľavo hore. */
export function objem(d: string, id: string, vypln: string, vzor = '', tma = '#1c0f06', sila = 1, m = 1, svetlo: 'zlava' | 'zhora' = 'zlava'): string {
  const sx = svetlo === 'zlava' ? 1 : -0.35
  const pas = (x: number, y: number, f: string, o: number) => `<path d="${OKOLO}${d}" fill-rule="evenodd" transform="translate(${x * m} ${y * m})" fill="${f}" opacity="${(o * sila).toFixed(3)}"/>`
  return `<clipPath id="${id}"><path d="${d}"/></clipPath><path d="${d}" fill="${vypln}"/><g clip-path="url(#${id})">${vzor}${pas(-3, -5, tma, 0.16)}${pas(-7, -12, tma, 0.13)}${pas(-13, -22, tma, 0.1)}${pas(2 * sx, 3, '#fff6dc', 0.3)}${pas(5 * sx, 8, '#fff6dc', 0.13)}${pas(10 * sx, 15, '#fff6dc', 0.08)}</g>`
}
const oko = (x: number, y: number, r: number, farba: string) => `<circle cx="${x}" cy="${y}" r="${r * 1.35}" fill="#2a1a0e" opacity="0.5"/><circle cx="${x}" cy="${y}" r="${r}" fill="${farba}"/><circle cx="${x + r * 0.15}" cy="${y}" r="${r * 0.55}" fill="#140c06"/><circle class="v-oko" cx="${x - r * 0.25}" cy="${y - r * 0.35}" r="${r * 0.28}" fill="#fff"/>`
const ciara = (b: readonly B[], f: string, w: number, o = 1) => `<path d="${hladka(b)}" fill="none" stroke="${f}" stroke-width="${w}" stroke-linecap="round" opacity="${o}"/>`
/** Zvislý prechod od chrbta po brucho, spoločný pre celé telo, aby sa časti nespájali švom. */
const koza = (id: string, y1: number, y2: number, stopy: readonly (readonly [number, string])[]) => prechod(id, stopy, `gradientUnits="userSpaceOnUse" x1="0" y1="${y1}" x2="0" y2="${y2}"`)
/** Pruhy od chrbta nadol. */
const pruhy = (chrbat: readonly B[], kolko: number, d: (t: number) => number, s: number, f: string, o: number) =>
  `<g fill="${f}" opacity="${o}">${poKrivke(chrbat, kolko).map(({ b: [x, y], t }, i) => `<path d="${pozdlz([[x, y - 12], [x - 6 + (i % 2) * 5, y + d(t) * 0.5], [x - 14, y + d(t) * (i % 2 ? 0.8 : 1)]], uzky(s, s * 0.75, 0.4), undefined, 6)}"/>`).join('')}</g>`
function bodky(seed: number, kolko: number, x1: number, y1: number, x2: number, y2: number, r: number, f: string, o: number): string {
  const n = nahodaZo(seed)
  return `<g fill="${f}" opacity="${o}">${Array.from({ length: kolko }, () => `<ellipse cx="${(x1 + n() * (x2 - x1)).toFixed(0)}" cy="${(y1 + n() * (y2 - y1)).toFixed(0)}" rx="${(r * (0.5 + n())).toFixed(1)}" ry="${(r * (0.4 + n() * 0.6)).toFixed(1)}"/>`).join('')}</g>`
}
const pazury = (k: readonly B[], r: number, f: string, smer = 1) => k.map(([x, y]) => `<path d="${hladka(premen(x, y, r, 0.1, smer)([[-0.6, -0.5], [0.5, -0.45], [1.5, 0.45], [0.3, 0.4], [-0.6, 0.45]]), true, 8)}" fill="${f}"/>`).join('')
/** Noha: svalnaté stehno, predkolenie a chodidlo. */
const noha = (b: readonly B[], a: number, s: number, z: number) => pozdlz(b, (t) => (t < 0.14 ? Math.sqrt(1 - (1 - t / 0.14) ** 2) : 1) * (t < 0.45 ? a + (s - a) * (t / 0.45) ** 0.9 : s + (z - s) * Math.min(1, (t - 0.45) / 0.4)), undefined, 26)
const skupina = (trieda: string, x: string) => `<g class="${trieda}">${x}</g>`

function tyranosaurus(u: string): string {
  const kv = `url(#${u}-k)`
  const tv = `url(#${u}-t)`
  const telo = hladka([[20, 214], [70, 197], [150, 180], [250, 166], [350, 160], [440, 166], [508, 166], [556, 142], [596, 106], [640, 130], [634, 178], [604, 214], [574, 252], [544, 296], [500, 330], [448, 344], [398, 330], [350, 300], [300, 268], [240, 244], [150, 224], [70, 217]], true)
  const nohaZ = noha([[350, 232], [382, 300], [318, 366], [316, 420]], 42, 20, 10)
  const nohaP = noha([[360, 236], [412, 302], [366, 372], [382, 424]], 52, 24, 12)
  const chod = (x: number, y: number) => hladka([[x - 16, y - 16], [x + 8, y - 18], [x + 34, y - 6], [x + 60, y + 4], [x + 64, y + 14], [x + 20, y + 16], [x - 14, y + 14], [x - 20, y]], true)
  const ruka = (dx: number, dy: number) => pozdlz([[526 + dx, 248 + dy], [508 + dx, 284 + dy], [532 + dx, 300 + dy]], uzky(13, 9, 5), undefined, 8)
  const hlava = hladka([[588, 104], [612, 84], [646, 84], [690, 98], [722, 118], [736, 140], [730, 158], [700, 162], [660, 160], [630, 172], [604, 180], [584, 150]], true)
  const sanka = hladka([[592, 150], [636, 168], [690, 172], [724, 166], [724, 178], [694, 192], [648, 198], [608, 190], [588, 172]], true)
  return (
    koza(`${u}-k`, 90, 345, [[0, '#7c3d25'], [0.3, '#a5573a'], [0.62, '#c98459'], [1, '#ecc796']]) +
    koza(`${u}-t`, 220, 440, [[0, '#6e3722'], [1, '#8a5238']]) +
    `<path d="${nohaZ}" fill="${tv}"/><path d="${chod(312, 426)}" fill="#74402a"/>${pazury([[372, 438], [352, 441], [330, 441]], 7, '#3f2616')}<path d="${ruka(14, 0)}" fill="#7a412b"/>` +
    skupina('v-telo', objem(telo, `${u}-c1`, kv, pruhy([[60, 200], [180, 176], [350, 160], [470, 164], [560, 138]], 17, (t) => 34 + 50 * Math.sin(Math.PI * t), 8, '#532413', 0.5) + bodky(3, 60, 200, 170, 560, 250, 4, '#5e2a17', 0.25))) +
    objem(nohaP, `${u}-c2`, kv, pruhy([[330, 210], [390, 214]], 3, () => 60, 6, '#532413', 0.3)) +
    objem(chod(378, 428), `${u}-c3`, '#a8623f') +
    ciara([[384, 436], [404, 430]], '#5d2f1c', 2, 0.6) +
    pazury([[440, 440], [418, 444], [394, 444]], 8, '#3f2616') +
    skupina('v-ruka', objem(ruka(0, 0), `${u}-c4`, '#b06a46', '', '#1c0f06', 0.7, 0.5) + pazury([[536, 300], [531, 306]], 5, '#3f2616')) +
    skupina(
      'v-hlava',
      objem(sanka, `${u}-c5`, '#c98a60', '', '#1c0f06', 0.9, 0.6) +
        `<path d="${hladka([[640, 158], [690, 162], [728, 156], [722, 168], [690, 174], [648, 170]], true)}" fill="#6d2026"/>` +
        [0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => `<path d="M${652 + i * 8.6} ${157 + (i > 6 ? -(i - 6) * 1.5 : 1)}l3 ${10 + (i % 3) * 2.5}l3.400 -${10 + (i % 3) * 2.5}Z" fill="#fff8e2"/>`).join('') +
        objem(hlava, `${u}-c6`, kv, pruhy([[604, 88], [650, 88], [700, 104]], 5, () => 20, 6, '#532413', 0.4), '#1c0f06', 1, 1, 'zhora') +
        `<path d="${hladka([[630, 92], [650, 86], [668, 96], [650, 101]], true)}" fill="#7c3d25"/>` +
        oko(651, 106, 6.5, '#f2b632') +
        '<ellipse cx="721" cy="126" rx="4.500" ry="3" fill="#3a1c10"/>' +
        ciara([[636, 160], [626, 150], [622, 138]], '#5d2f1c', 2.4, 0.7),
    )
  )
}

function triceratops(u: string): string {
  const kv = `url(#${u}-k)`
  const telo = hladka([[28, 358], [70, 306], [126, 254], [196, 208], [272, 172], [372, 160], [462, 174], [536, 206], [590, 246], [596, 300], [560, 340], [500, 366], [420, 378], [340, 372], [280, 350], [226, 318], [170, 302], [110, 322], [60, 350]], true)
  const zadna = (x: number) => noha([[280 + x, 244], [308 + x, 330], [284 + x, 398], [290 + x, 440]], 54, 27, 23)
  const predna = (x: number) => noha([[500 + x, 284], [470 + x, 350], [488 + x, 406], [490 + x, 440]], 38, 24, 20)
  const kopyta = (x: number, k: number, f: string) => Array.from({ length: k }, (_, i) => `<path d="M${x + i * 11} 449q-1 -11 5 -12q7 0 7 12Z" fill="${f}"/>`).join('')
  const L = premen(556, 128, 0.93, 0.1)
  const golier = hladka(L([[104, 60], [74, 28], [38, 6], [2, 4], [-22, 30], [-28, 66], [-20, 104], [4, 136], [42, 152], [84, 146], [106, 124]]), true)
  const tvar = hladka(L([[82, 62], [110, 46], [144, 52], [170, 74], [200, 84], [226, 98], [242, 120], [240, 144], [224, 158], [196, 170], [160, 172], [124, 166], [100, 158], [84, 130], [78, 96]]), true)
  const roh = (b: readonly B[], s: number) => pozdlz(L(b), uzky(s, s * 0.7, 0.6), undefined, 12)
  return (
    koza(`${u}-k`, 150, 380, [[0, '#6f7442'], [0.35, '#949454'], [0.7, '#c0b273'], [1, '#e6d8a6']]) +
    prechod(`${u}-r`, [[0, '#f4e6c4'], [0.55, '#cbb084'], [1, '#7d6040']]) +
    `<path d="${zadna(-40)}" fill="#6a6a3e"/><path d="${predna(-32)}" fill="#6a6a3e"/>${kopyta(226, 4, '#4a4128')}${kopyta(436, 4, '#4a4128')}` +
    skupina('v-telo', objem(telo, `${u}-c1`, kv, bodky(5, 70, 120, 170, 560, 260, 7, '#4f5630', 0.32) + bodky(9, 40, 200, 180, 540, 230, 4, '#dfe0a4', 0.35))) +
    objem(zadna(0), `${u}-c2`, kv, bodky(7, 18, 240, 220, 330, 320, 6, '#4f5630', 0.25)) + kopyta(266, 4, '#57492d') +
    objem(predna(0), `${u}-c3`, kv) + kopyta(466, 5, '#57492d') +
    skupina(
      'v-hlava',
      `<path d="${roh([[138, 58], [162, 20], [196, -12], [228, -26]], 11)}" fill="#a88b60"/>` +
        objem(golier, `${u}-c4`, '#a9a05c', `<g fill="none" stroke="#c9663a" stroke-width="9" opacity="0.5"><path d="${hladka(L([[92, 44], [56, 20], [14, 20], [-10, 62], [8, 112], [50, 136]]))}"/></g><g fill="#c9663a" opacity="0.45">${L([[36, 46], [18, 78], [44, 104]]).map(([x, y]) => `<ellipse cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" rx="15" ry="11"/>`).join('')}</g>`) +
        poKrivke(L([[74, 28], [38, 6], [2, 4], [-22, 30], [-28, 66], [-20, 104], [4, 136], [42, 152], [84, 146]]), 12).map(({ b: [x, y], u: uh }) => `<path d="${hladka(premen(x, y, 7, uh)([[-1, 0.6], [-0.3, -1], [0.3, -1], [1, 0.6]]), true)}" fill="#e0cf9a"/>`).join('') +
        objem(tvar, `${u}-c5`, '#b2a964', bodky(12, 14, 640, 190, 760, 240, 4, '#4f5630', 0.3)) +
        objem(roh([[126, 62], [150, 22], [184, -8], [218, -20]], 14), `${u}-c6`, `url(#${u}-r)`, '', '#3a2712', 0.9, 0.5) +
        objem(roh([[200, 94], [209, 72], [224, 56]], 11), `${u}-c7`, `url(#${u}-r)`, '', '#3a2712', 0.9, 0.4) +
        `<path d="${hladka(L([[224, 98], [242, 112], [247, 138], [238, 158], [226, 152], [220, 124]]), true)}" fill="#5b4a33"/>` +
        ciara(L([[236, 144], [206, 146], [168, 146], [140, 140]]), '#4f4628', 2.6, 0.8) +
        ((): string => { const [[x, y]] = L([[134, 82]]) as [B]; return oko(x, y, 6, '#e8a83a') })() +
        `<ellipse cx="${L([[212, 110]])[0]![0].toFixed(0)}" cy="${L([[212, 110]])[0]![1].toFixed(0)}" rx="6" ry="4.500" fill="#4a4128"/>`,
    )
  )
}

function stegosaurus(u: string): string {
  const kv = `url(#${u}-k)`
  const chrbat: B[] = [[40, 262], [120, 266], [214, 238], [310, 196], [404, 204], [490, 252], [556, 302], [618, 326]]
  const telo = hladka([[36, 260], [80, 254], [126, 250], [214, 214], [310, 170], [404, 178], [486, 222], [552, 276], [610, 306], [634, 322], [622, 348], [574, 352], [534, 370], [480, 390], [400, 398], [330, 380], [276, 334], [214, 292], [126, 280], [80, 272]], true)
  const zadna = (x: number) => noha([[322 + x, 246], [340 + x, 344], [318 + x, 404], [324 + x, 440]], 58, 27, 20)
  const predna = (x: number) => noha([[488 + x, 300], [464 + x, 350], [474 + x, 408], [476 + x, 440]], 34, 21, 17)
  const velkost = (t: number) => 28 + 83 * Math.sin(Math.PI * Math.min(1, Math.max(0, (t + 0.06) / 1.1))) ** 1.5
  const miesta = poKrivke(chrbat, 19, 0.17, 0.97)
  const platna = (i: number, k: number, f: string) => {
    const m = miesta[i]!
    const o = 15 + 12 * Math.sin((Math.PI * i) / 18)
    const v = velkost(i / 18) * k
    const T = premen(m.b[0] + Math.sin(m.u) * o, m.b[1] - Math.cos(m.u) * o, v, m.u)
    const d = hladka(T([[-0.17, 0.2], [-0.43, -0.34], [-0.36, -0.66], [0.02, -1.04], [0.34, -0.62], [0.4, -0.3], [0.16, 0.2]]), true, 7.5)
    const zily = `<g fill="none" stroke="#7d2f17" stroke-width="2" opacity="0.35">${[-0.2, 0, 0.2].map((a) => `<path d="${hladka(T([[0, 0.1], [a * 0.8, -0.4], [a * 0.9, -0.82]]))}"/>`).join('')}</g>`
    return objem(d, `${u}-p${i}`, f, zily, '#3c1207', 0.9, 0.6)
  }
  const osten = (b: readonly B[], f: string) => `<path d="${pozdlz(b, uzky(8, 5.5, 0.6))}" fill="${f}"/>`
  const kopyta = (x: number, k: number, r: number, f: string) => Array.from({ length: k }, (_, i) => `<path d="M${x + i * r} 450q-1 -11 ${r / 2} -12q${r / 2 + 1} 0 ${r / 2 + 1} 12Z" fill="${f}"/>`).join('')
  return (
    koza(`${u}-k`, 170, 400, [[0, '#4c6b3c'], [0.35, '#6d8f4c'], [0.7, '#a5b568'], [1, '#dcd99c']]) +
    prechod(`${u}-o`, [[0, '#ffbe62'], [0.55, '#e8803a'], [1, '#a8441f']]) +
    `<path d="${zadna(-38)}" fill="#4d6639"/><path d="${predna(-28)}" fill="#4d6639"/>${kopyta(272, 3, 14, '#3c3a25')}${kopyta(434, 4, 9, '#3c3a25')}` +
    skupina(
      'v-telo',
      [1, 3, 5, 7, 9, 11, 13, 15, 17].map((i) => platna(i, 0.94, '#b85a2b')).join('') +
        [0, 2, 4, 6, 8, 10, 12, 14, 16, 18].map((i) => platna(i, 1, `url(#${u}-o)`)).join('') +
        `<g class="v-chvost">${osten([[90, 252], [56, 220], [30, 182]], '#b39a6c')}${osten([[122, 250], [94, 214], [72, 172]], '#b39a6c')}</g>` +
        objem(telo, `${u}-c1`, kv, bodky(21, 46, 150, 190, 560, 290, 8, '#35502b', 0.3) + bodky(22, 30, 200, 200, 540, 270, 5, '#d8d27c', 0.35)) +
        `<g class="v-chvost">${osten([[74, 262], [38, 228], [10, 188]], '#ead9ac')}${osten([[108, 262], [78, 226], [54, 180]], '#ead9ac')}</g>`,
    ) +
    objem(zadna(0), `${u}-c2`, kv, bodky(23, 16, 280, 220, 370, 330, 7, '#35502b', 0.25)) + kopyta(304, 3, 14, '#57492d') +
    objem(predna(0), `${u}-c3`, kv) + kopyta(456, 5, 9, '#57492d') +
    skupina(
      'v-hlava',
      objem(hladka([[596, 312], [622, 304], [654, 314], [686, 332], [698, 346], [692, 358], [660, 364], [622, 360], [598, 348]], true), `${u}-c4`, '#82a055', '', '#1c0f06', 1, 0.6, 'zhora') +
        `<path d="${hladka([[682, 332], [697, 342], [699, 356], [688, 361], [681, 348]], true)}" fill="#5b4a33"/>` +
        ciara([[694, 352], [664, 352], [646, 346]], '#3f4f2a', 2.2, 0.8) +
        oko(645, 327, 4.6, '#e8a83a'),
    )
  )
}

function dimetrodon(u: string): string {
  const kv = `url(#${u}-k)`
  const chrbat: B[] = [[30, 418], [120, 398], [214, 350], [300, 318], [430, 306], [548, 312], [606, 304], [640, 296]]
  const telo = hladka([[20, 422], [74, 400], [140, 376], [214, 332], [300, 300], [420, 290], [548, 294], [610, 282], [652, 276], [656, 340], [616, 366], [556, 388], [440, 404], [330, 396], [250, 388], [160, 408], [80, 424]], true)
  const vrcholy = poKrivke(chrbat, 23, 0.435, 0.86).map((m, i): readonly [B, B] => {
    const t = i / 22
    const v = 36 + 178 * Math.sin(Math.PI * (0.06 + t * 0.9)) ** 0.8
    return [[m.b[0], m.b[1]], [m.b[0] + (t - 0.5) * 92, m.b[1] - v]]
  })
  const okraj = vrcholy.flatMap(([, h], i): B[] => { const d = vrcholy[i + 1]?.[1]; return d ? [h, [(h[0] + d[0]) / 2, (h[1] + d[1]) / 2 + 4]] : [h] })
  const plachta = hladka([[290, 322], ...okraj, [600, 320]], true, 8)
  const noha4 = (b: readonly B[], a: number) => pozdlz(b, (t) => (t < 0.2 ? Math.sqrt(1 - (1 - t / 0.2) ** 2) : 1) * uzky(a, a * 0.72, a * 0.5)(t), undefined, 20)
  const labka = (x: number, y: number, f: string) => `<path d="${hladka([[x - 10, y - 10], [x + 8, y - 12], [x + 22, y], [x + 16, y + 20], [x - 8, y + 22], [x - 14, y + 4]], true)}" fill="${f}"/>${([[40, 4], [42, 13], [35, 21], [21, 26], [5, 26]] as const).map(([dx, dy]) => `<path d="${pozdlz([[x + 2, y + 8], [x + dx * 0.6, y + dy * 0.8 + 1], [x + dx, y + dy]], uzky(6, 5, 2.6), undefined, 6)}" fill="${f}"/><circle cx="${x + dx + 2}" cy="${y + dy + 0.500}" r="2.600" fill="#3a2818"/>`).join('')}`
  const hlava = hladka([[628, 282], [646, 252], [678, 242], [716, 254], [752, 274], [780, 294], [784, 312], [770, 322], [744, 322], [700, 330], [660, 338], [634, 334]], true)
  return (
    koza(`${u}-k`, 250, 410, [[0, '#96692f'], [0.35, '#b98745'], [0.7, '#dcb673'], [1, '#f2deab']]) +
    prechod(`${u}-s`, [[0, '#ffc35a'], [0.45, '#ef8836'], [1, '#b94a22']], 'x1="0" y1="0" x2="0" y2="1"') +
    `<path d="${noha4([[534, 344], [488, 366], [512, 408]], 19)}" fill="#8a6132"/><path d="${noha4([[280, 340], [326, 362], [294, 408]], 20)}" fill="#8a6132"/>${labka(506, 406, '#8a6132')}${labka(292, 406, '#8a6132')}` +
    skupina(
      'v-telo',
      `<g class="v-plachta">${objem(plachta, `${u}-c0`, `url(#${u}-s)`, `<g fill="none" stroke="#7c2c14" stroke-width="15" opacity="0.28">${[0.34, 0.62, 0.9].map((k) => `<path d="${hladka(vrcholy.filter((_, i) => i % 2 === 0).map(([a, h]): B => [a[0] + (h[0] - a[0]) * k, a[1] + (h[1] - a[1]) * k]))}"/>`).join('')}</g><g stroke="#8d3a18" stroke-width="2.600" opacity="0.65">${vrcholy.map(([a, h]) => `<path d="M${a[0].toFixed(1)} ${a[1].toFixed(1)}L${h[0].toFixed(1)} ${h[1].toFixed(1)}"/>`).join('')}</g>`, '#4a1606', 0.9)}</g>` +
        objem(telo, `${u}-c1`, kv, pruhy([[50, 410], [140, 384], [220, 340], [300, 306], [430, 294], [600, 294]], 20, (t) => 24 + 24 * Math.sin(Math.PI * t), 7, '#5c3a18', 0.42)),
    ) +
    objem(noha4([[304, 350], [358, 372], [318, 414]], 26), `${u}-c2`, '#c39450', '', '#1c0f06', 1, 0.6) + labka(316, 412, '#b98745') +
    objem(noha4([[560, 352], [510, 376], [534, 414]], 24), `${u}-c3`, '#c39450', '', '#1c0f06', 1, 0.6) + labka(530, 412, '#b98745') +
    skupina(
      'v-hlava',
      `<path d="${hladka([[636, 320], [700, 330], [766, 326], [772, 340], [716, 352], [652, 350], [630, 338]], true)}" fill="#c99a58"/>` +
        ([[690, 9], [704, 10], [716, 9], [734, 17], [742, 15], [764, 11], [773, 10]] as const).map(([x, v]) => `<path d="M${x - 3.5} ${322 + (x < 720 ? 3 : -1)}l3.500 ${v}l3.500 -${v}Z" fill="#fff8e2"/>`).join('') +
        objem(hlava, `${u}-c4`, kv, pruhy([[640, 262], [690, 248], [740, 272]], 5, () => 24, 7, '#5c3a18', 0.35), '#1c0f06', 1, 0.8, 'zhora') +
        oko(686, 268, 6.4, '#8fbf4d') +
        '<ellipse cx="772" cy="298" rx="3.600" ry="2.600" fill="#3a2414"/>' +
        ciara([[640, 300], [646, 316], [640, 328]], '#6b4420', 2.4, 0.5),
    )
  )
}

function mamut(u: string): string {
  const kv = `url(#${u}-k)`
  const n = nahodaZo(41)
  /** Pramene srsti visiace z čiary. */
  const srst = (b: readonly B[], kolko: number, d: number, f: string, o = 1) => `<g fill="${f}" opacity="${o}">${poKrivke(b, kolko).map(({ b: [x, y] }) => { const v = d * (0.65 + n() * 0.6); const k = -6 + n() * 8; return `<path d="${hladka([[x - 7, y - 8], [x - 5 + k * 0.4, y + v * 0.6], [x + k, y + v], [x + 5 + k * 0.4, y + v * 0.55], [x + 7, y - 8]], true, 8)}"/>` }).join('')}</g>`
  const telo = hladka([[116, 262], [128, 216], [160, 176], [226, 144], [320, 104], [410, 78], [472, 94], [530, 116], [540, 250], [508, 318], [440, 344], [340, 356], [240, 350], [164, 332], [124, 300]], true)
  const zadna = (x: number) => noha([[206 + x, 244], [224 + x, 334], [204 + x, 400], [202 + x, 442]], 52, 31, 27)
  const predna = (x: number) => noha([[460 + x, 236], [442 + x, 330], [452 + x, 402], [452 + x, 442]], 46, 31, 26)
  const nechty = (x: number, f: string) => [0, 1, 2].map((i) => `<path d="M${x + i * 15} 452q0 -10 6 -10q7 0 7 10Z" fill="${f}"/>`).join('')
  const hlava = hladka([[496, 118], [518, 62], [548, 32], [580, 30], [604, 62], [614, 110], [628, 160], [640, 200], [626, 246], [590, 262], [548, 250], [512, 222], [494, 170]], true)
  const chobot = pozdlz([[590, 176], [630, 224], [644, 296], [634, 362], [626, 402], [644, 426], [664, 420]], (t) => 34 - 26 * t ** 0.8, undefined, 20)
  const kel = (dx: number, dy: number) => pozdlz([[590 + dx, 226 + dy], [604 + dx, 300 + dy], [648 + dx, 354 + dy], [712 + dx, 354 + dy], [754 + dx, 306 + dy], [758 + dx, 244 + dy], [730 + dx, 204 + dy]], (k) => (k < 0.3 ? 12.5 : 12.5 - (k - 0.3) * 15.6), undefined, 20)
  const chlpy = (seed: number, kolko: number, x1: number, y1: number, x2: number, y2: number, d: number) => { const r = nahodaZo(seed); return Array.from({ length: kolko }, (_, i) => { const [x, y] = [x1 + r() * (x2 - x1), y1 + r() * (y2 - y1)]; return `<path d="M${x.toFixed(0)} ${y.toFixed(0)}q${(-4 - r() * 6).toFixed(0)} ${(d * 0.5).toFixed(0)} ${(-3 - r() * 8).toFixed(0)} ${(d * (0.7 + r() * 0.6)).toFixed(0)}" stroke="${i % 3 ? '#3d1f0f' : '#b57a48'}" opacity="${i % 3 ? 0.35 : 0.45}"/>` }).join('') }
  return (
    koza(`${u}-k`, 30, 360, [[0, '#8a5430'], [0.4, '#6e3f22'], [1, '#4c2913']]) +
    prechod(`${u}-i`, [[0, '#fffdf2'], [0.5, '#f0dfb6'], [1, '#b8935a']]) +
    `<path d="${zadna(-30)}" fill="#3d2110"/><path d="${predna(-34)}" fill="#3d2110"/>${nechty(154, '#8d7a62')}${nechty(400, '#8d7a62')}` +
    `<path d="${kel(-14, -10)}" fill="#c3a673"/>` +
    `<path class="v-chvost" d="${pozdlz([[122, 226], [102, 262], [100, 312]], uzky(9, 6, 7))}" fill="#4c2913"/>` +
    objem(zadna(0), `${u}-c2`, kv) + srst([[176, 380], [230, 380]], 8, 42, '#3d2110') + nechty(182, '#b7a488') +
    objem(predna(0), `${u}-c3`, kv) + srst([[428, 380], [480, 380]], 8, 42, '#3d2110') + nechty(432, '#b7a488') +
    skupina('v-telo', srst([[126, 292], [170, 326], [250, 344], [350, 350], [440, 338], [514, 306]], 42, 62, '#3a1f0f') + objem(telo, `${u}-c1`, kv, `<g fill="none" stroke-width="3" stroke-linecap="round">${chlpy(8, 130, 140, 90, 530, 310, 40)}</g>`) + srst([[140, 290], [200, 316], [300, 330], [400, 326], [500, 290]], 34, 44, '#5b331a', 0.9)) +
    skupina(
      'v-hlava',
      `<g class="v-chobot">${objem(chobot, `${u}-c4`, '#6e3f22', `<g stroke="#3d1f0f" stroke-width="2.600" opacity="0.4">${Array.from({ length: 13 }, (_, i) => `<path d="M${606 + i * 1.5} ${206 + i * 15}q20 7 52 -2"/>`).join('')}</g>`, '#1c0f06', 1, 0.7)}</g>` +
        objem(hlava, `${u}-c5`, kv, `<g fill="none" stroke-width="3" stroke-linecap="round">${chlpy(18, 46, 510, 40, 620, 220, 34)}</g>`, '#1c0f06', 1, 1, 'zhora') +
        srst([[524, 76], [540, 56], [566, 52], [590, 66]], 13, 36, '#7d4a29', 0.9) +
        objem(hladka([[512, 134], [536, 126], [548, 150], [540, 184], [520, 190], [508, 166]], true), `${u}-c7`, '#6a3c20', '', '#1c0f06', 1, 0.5) +
        `<path d="${hladka([[572, 134], [592, 128], [604, 140], [588, 146]], true)}" fill="#4c2913"/>` +
        oko(591, 146, 5.6, '#a8652c') +
        objem(kel(0, 0), `${u}-c6`, `url(#${u}-i)`, '', '#5a3c14', 0.9, 0.5) +
        srst([[572, 230], [612, 234]], 7, 26, '#5b331a'),
    )
  )
}

const KRESBY: Readonly<Record<IdKostry, (u: string) => string>> = { tyranosaurus, triceratops, stegosaurus, dimetrodon, mamut }
export const zviera = (id: IdKostry, u: string): string => KRESBY[id](u)

/** Človek vysoký 1,75 metra na porovnanie; `m` je počet bodov na meter, stojí na `zem`. */
export function clovek(x: number, zem: number, m: number, f: string): string {
  const k = (m * 1.75) / 175
  const p = (b: readonly B[]) => hladka(premen(x, zem, k)(b), true, 7)
  const noha = (z: 1 | -1) => p([[z * 1, -92], [z * 15, -94], [z * 16, -60], [z * 13, -34], [z * 12, -6], [z * 20, -2], [z * 19, 0], [z * 4, 0], [z * 4, -34], [z * 3, -60]])
  const ruka = (z: 1 | -1) => p([[z * 15, -143], [z * 22, -138], [z * 25, -112], [z * 29, -84], [z * 29, -74], [z * 24, -74], [z * 21, -86], [z * 17, -112]])
  return `<g fill="${f}"><path d="${p([[0, -175], [7, -172], [9, -163], [6, -154], [0, -150], [-6, -154], [-9, -163], [-7, -172]])}"/><path d="${p([[-4, -156], [4, -156], [6, -147], [18, -142], [17, -120], [14, -106], [16, -88], [-16, -88], [-14, -106], [-17, -120], [-18, -142], [-6, -147]])}"/><path d="${noha(1)}"/><path d="${noha(-1)}"/><path d="${ruka(1)}"/><path d="${ruka(-1)}"/></g>`
}
