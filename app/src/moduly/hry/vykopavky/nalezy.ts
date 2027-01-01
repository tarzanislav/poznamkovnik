// SPDX-License-Identifier: MPL-2.0
// Nálezy tak, ako ležia v zemi, na ploche 400 × 400. Tvary sú podľa skutočných skamenelín a predmetov.

import { nahodaZo } from '../nahoda'
import { celaKostra, type IdDielu, type IdKostry, kostra } from './kosti'
import { type B, c, definicie, dlha, hladka, kosti, type Kost, lomena, pozdlz, poKrivke, prechod, premen, uzky, zuby } from './kresba'
import { objem } from './zvierata'

const cara = (b: readonly B[], f: string, w: number, o = 1) => `<path d="${hladka(b)}" fill="none" stroke="${f}" stroke-width="${w}" stroke-linecap="round" opacity="${o}"/>`
const P = (u: string, id: string, a: string, b: string, k: string) => prechod(`${u}-${id}`, [[0, a], [0.5, b], [1, k]])
function zrnka(seed: number, kolko: number, x1: number, y1: number, x2: number, y2: number, f: string, o: number, r = 3): string {
  const n = nahodaZo(seed)
  return `<g fill="${f}" opacity="${o}">${Array.from({ length: kolko }, () => `<circle cx="${c(x1 + n() * (x2 - x1))}" cy="${c(y1 + n() * (y2 - y1))}" r="${c(r * (0.3 + n() * 0.7))}"/>`).join('')}</g>`
}
/** Kameň, v ktorom nález vidno. */
function platna(u: string, seed: number, f: readonly [string, string, string], r = 168, sploste = 0.94): string {
  const n = nahodaZo(seed)
  const b = Array.from({ length: 11 }, (_, i): B => { const a = (i / 11) * Math.PI * 2; const d = r * (0.93 + n() * 0.14); return [200 + Math.cos(a) * d, 200 + Math.sin(a) * d * sploste] })
  return P(u, 'pl', ...f) + objem(hladka(b, true, 9), `${u}-plc`, `url(#${u}-pl)`, zrnka(seed + 1, 120, 30, 30, 370, 370, '#3a2a18', 0.16, 3.4) + zrnka(seed + 2, 90, 30, 30, 370, 370, '#fff3da', 0.28, 3), '#1c1208', 1.1)
}
/** Kosti rozhádzané tak, ako ich nechal čas: diel, stred, zväčšenie, otočenie. */
function kopa(id: IdKostry, u: string, kde: readonly (readonly [IdDielu, number, number, number, number])[]): string {
  const k = kostra(id)
  return definicie(u) + kde.map(([d, x, y, m, o]) => {
    const x2 = k.diely.find((z) => z.id === d)!
    const [a, b, e, f] = x2.ramec
    return `<g transform="translate(${x} ${y}) rotate(${o}) scale(${m}) translate(${c(-(a + e) / 2)} ${c(-(b + f) / 2)})">${kosti(x2.kosti, u)}</g>`
  }).join('')
}

const KRESBY = {
  stromatolit: (u) => {
    const d = hladka([[48, 322], [40, 236], [70, 140], [138, 76], [214, 62], [292, 88], [346, 156], [364, 246], [352, 326], [280, 346], [200, 350], [110, 344]], true)
    const vrstvy = Array.from({ length: 15 }, (_, i) => { const k = i / 15; const y = 330 - k * 262; const s = 200 - k * 66; return `<path d="M${c(206 - s)} ${c(y + 62)}Q${c(206 - s * 0.72)} ${c(y - 12)} ${c(150)} ${c(y + 4)}Q${c(178)} ${c(y + 26)} ${c(206)} ${c(y + 6)}Q${c(246)} ${c(y - 28)} ${c(282)} ${c(y + 8)}Q${c(206 + s * 0.9)} ${c(y + 20)} ${c(206 + s)} ${c(y + 70)}" fill="none" stroke="${i % 3 === 0 ? '#7c3f27' : i % 3 === 1 ? '#f2dcb0' : '#a9764a'}" stroke-width="${i % 3 === 1 ? 5 : 8}" opacity="${i % 3 === 1 ? 0.7 : 0.6}"/>` }).join('')
    return P(u, 'a', '#e0b98a', '#b98556', '#7f5233') + objem(d, `${u}-c`, `url(#${u}-a)`, vrstvy + zrnka(3, 70, 50, 70, 360, 340, '#3a2012', 0.25), '#1c0f06', 1.3)
  },
  dickinsonia: (u) => {
    const obrys = hladka([[200, 44], [262, 66], [306, 124], [318, 204], [298, 286], [252, 340], [200, 356], [148, 340], [102, 286], [82, 204], [94, 124], [138, 66]], true)
    const rebra = Array.from({ length: 23 }, (_, i) => { const t = (i + 0.5) / 23; const y = 62 + t * 280; const k = (t - 0.42) * 74; return [1, -1].map((z) => `<path d="M200 ${c(y)}Q${200 + z * 62} ${c(y + k * 0.3)} ${200 + z * 124} ${c(y + k * 1.25)}" />`).join('') }).join('')
    return platna(u, 31, ['#dcb491', '#c0906c', '#8c5f45'], 184, 1) + P(u, 'a', '#b9805c', '#d6a27a', '#e9c19a') + objem(obrys, `${u}-c`, `url(#${u}-a)`, `<g fill="none" stroke="#7c4b32" stroke-width="5" opacity="0.6">${rebra}</g><g fill="none" stroke="#ffe3c0" stroke-width="2.400" opacity="0.6" transform="translate(2 4)">${rebra}</g><path d="M200 48V352" stroke="#6f4029" stroke-width="7" opacity="0.7"/><path d="M204 50V352" stroke="#ffe3c0" stroke-width="2.500" opacity="0.6"/>`, '#3c1c0c', 0.8)
  },
  trilobit: (u) => {
    const clanky = 13
    const bok = Array.from({ length: clanky }, (_, i) => {
      const y = 150 + i * 13.4
      const s = 104 - i * 3.4 - Math.max(0, i - 8) * 3
      return [1, -1].map((z) => `<path d="${hladka([[200 + z * 30, y], [200 + z * s * 0.62, y - 2], [200 + z * s, y + 13], [200 + z * (s + 3), y + 21], [200 + z * s * 0.62, y + 11], [200 + z * 30, y + 12]], true, 8)}" fill="url(#${u}-${z > 0 ? 'b' : 'a'})" stroke="#4a2d16" stroke-width="2"/>`).join('') + `<path d="M${200 - 34 + i * 1.1} ${c(y)}Q200 ${c(y - 9)} ${200 + 34 - i * 1.1} ${c(y)}V${c(y + 11)}Q200 ${c(y + 3)} ${200 - 34 + i * 1.1} ${c(y + 11)}Z" fill="url(#${u}-d)" stroke="#4a2d16" stroke-width="2"/>`
    }).join('')
    const hlava = 'M88 158C80 92 138 44 200 44C262 44 320 92 312 158C316 190 318 214 310 246C298 222 292 196 284 168C258 152 230 150 200 150C170 150 142 152 116 168C108 196 102 222 90 246C82 214 84 190 88 158Z'
    const chvost = hladka([[146, 326], [200, 318], [254, 326], [248, 352], [222, 372], [200, 377], [178, 372], [152, 352]], true)
    return platna(u, 11, ['#a8a590', '#86836c', '#5d5a48'], 188, 1) + P(u, 'a', '#d69a5c', '#a8693a', '#7a4522') + P(u, 'b', '#b87944', '#8f562c', '#5c3217') + P(u, 'd', '#eab878', '#b87541', '#7c4723') +
      `<g>${bok}</g>` + objem(chvost, `${u}-c2`, `url(#${u}-a)`, `<g stroke="#4a2d16" stroke-width="2" opacity="0.6" fill="none">${[0, 1, 2, 3].map((i) => `<path d="M${156 + i * 7} ${334 + i * 10}Q200 ${326 + i * 10} ${244 - i * 7} ${334 + i * 10}"/>`).join('')}</g>`, '#2a1408', 1, 0.6) +
      objem(hlava, `${u}-c1`, `url(#${u}-a)`, '', '#2a1408', 1.1) +
      objem(hladka([[200, 62], [232, 72], [236, 104], [228, 142], [200, 150], [172, 142], [164, 104], [168, 72]], true), `${u}-c3`, `url(#${u}-d)`, `<g stroke="#4a2d16" stroke-width="2.500" opacity="0.5" fill="none"><path d="M166 104q14 8 22 4M234 104q-14 8 -22 4M168 124q12 8 20 4M232 124q-12 8 -20 4"/></g>`, '#2a1408', 1, 0.6) +
      [1, -1].map((z) => `<path d="${hladka([[200 + z * 52, 92], [200 + z * 72, 98], [200 + z * 78, 118], [200 + z * 66, 132], [200 + z * 58, 118], [200 + z * 62, 108]], true)}" fill="#3a2212"/><path d="M${200 + z * 58} 96q${z * 16} 6 ${z * 14} 24" stroke="#e8b67c" stroke-width="3" fill="none" opacity="0.7"/>`).join('') + cara([[112, 156], [150, 142], [176, 146]], '#4a2d16', 2.4, 0.5) + cara([[288, 156], [250, 142], [224, 146]], '#4a2d16', 2.4, 0.5)
  },
  ortoceras: (u) => {
    const T = premen(338, 92, 1, Math.PI * 0.76)
    const okraj = (x: number) => 50 - x * 0.128
    const telo = hladka(T([[0, -50], [90, -38.5], [200, -24.5], [300, -11.6], [352, -4], [352, 4], [300, 11.6], [200, 24.5], [90, 38.5], [0, 50], [-10, 24], [-12, 0], [-10, -24]]), true, 9)
    return platna(u, 51, ['#7f8f93', '#5d6d74', '#3c4a52'], 190, 1) + prechod(`${u}-a`, [[0, '#fff3d6'], [0.45, '#d9bd90'], [1, '#8a6640']], 'x1="0" y1="0" x2="1" y2="1"') +
      objem(telo, `${u}-c`, `url(#${u}-a)`, Array.from({ length: 15 }, (_, i) => { const x = 96 + i * 17; return `<path d="${hladka(T([[x, -okraj(x)], [x + 9, 0], [x, okraj(x)]]))}" fill="none" stroke="#6a4526" stroke-width="3" opacity="0.75"/><path d="${hladka(T([[x + 4, -okraj(x)], [x + 13, 0], [x + 4, okraj(x)]]))}" fill="none" stroke="#fff6e0" stroke-width="2" opacity="0.6"/>` }).join('') + `<path d="${hladka(T([[90, 0], [200, 0], [345, 0]]))}" stroke="#7a4f2c" stroke-width="5" fill="none" opacity="0.6"/>`, '#2a1608', 1.1)
  },
  'morsky-skorpion': (u) => {
    const clanky = Array.from({ length: 12 }, (_, i) => { const y = 142 + i * 15.6; const s = i < 7 ? 50 - i * 2.2 : 33 - (i - 7) * 3.8; return objem(hladka([[200 - s, y], [200, y - 4], [200 + s, y], [200 + s + 2, y + 15], [200, y + 13], [200 - s - 2, y + 15]], true, 9), `${u}-s${i}`, `url(#${u}-a)`, '', '#1a0f08', 0.8, 0.4) }).join('')
    const nohy = [1, -1].flatMap((z) => [[[46, 104], [84, 78], [104, 50]], [[50, 118], [98, 102], [126, 76]], [[50, 130], [104, 130], [140, 112]], [[46, 140], [104, 156], [148, 150]]].map((n) => `<path d="${pozdlz(n.map(([x, y]): B => [200 + z * x!, y!]), uzky(7, 5, 1.2), undefined, 8)}" fill="#5a3c26"/><g stroke="#5a3c26" stroke-width="2.400" stroke-linecap="round">${[0.45, 0.65, 0.85].map((t) => { const m = poKrivke(n.map(([x, y]): B => [200 + z * x!, y!]), 2, t, 1)[0]!; return `<path d="M${c(m.b[0])} ${c(m.b[1])}l${z * 7} 8"/>` }).join('')}</g>`)).join('')
    const veslo = [1, -1].map((z) => `<path d="${pozdlz([[200 + z * 44, 146], [200 + z * 84, 182], [200 + z * 112, 200]], uzky(11, 9, 8), undefined, 8)}" fill="#5a3c26"/>` + objem(hladka([[200 + z * 104, 188], [200 + z * 130, 192], [200 + z * 152, 214], [200 + z * 148, 238], [200 + z * 126, 236], [200 + z * 106, 214]], true), `${u}-v${z > 0 ? 1 : 2}`, `url(#${u}-a)`, '', '#1a0f08', 0.9, 0.5)).join('')
    return platna(u, 61, ['#b9b49a', '#98937a', '#6a6652'], 190, 1) + P(u, 'a', '#a9754a', '#7c5030', '#4c2e1a') + nohy + veslo + `<path d="${pozdlz([[200, 326], [200, 350], [200, 384]], uzky(8, 5.5, 0.8))}" fill="#6b4328"/>` + clanky +
      objem(hladka([[148, 146], [146, 108], [158, 76], [200, 62], [242, 76], [254, 108], [252, 146], [200, 152]], true, 8), `${u}-h`, `url(#${u}-a)`, '', '#1a0f08', 1, 0.7) +
      [1, -1].map((z) => `<path d="M${200 + z * 20} 92q${z * 18} 2 ${z * 15} 24q${z * -10} -2 ${z * -15} -24Z" fill="#1f130a"/>`).join('') + '<circle cx="195" cy="106" r="2.600" fill="#1f130a"/><circle cx="205" cy="106" r="2.600" fill="#1f130a"/>'
  },
  'pancierova-ryba': (u) => {
    const hlava = hladka([[26, 186], [44, 116], [104, 72], [180, 58], [256, 78], [316, 122], [340, 168], [334, 204], [300, 214], [262, 212], [222, 226], [176, 250], [110, 262], [50, 246]], true)
    const sanka = hladka([[150, 292], [200, 276], [262, 262], [318, 240], [334, 212], [346, 226], [342, 264], [300, 296], [236, 316], [176, 322], [146, 310]], true)
    const suky = '<g fill="none" stroke="#5c4330" stroke-width="3.400" opacity="0.7" stroke-linecap="round"><path d="M128 66C122 130 118 190 124 260"/><path d="M128 110C170 104 214 96 262 84"/><path d="M122 168C160 160 196 168 226 186"/><path d="M262 84C262 104 276 118 300 124"/><path d="M34 150C66 146 96 150 120 154"/><path d="M40 222C66 212 96 210 121 214"/></g>'
    const cepel = (b: readonly B[]) => `<path d="${hladka(b, true, 8)}" fill="url(#${u}-z)" stroke="#8d7048" stroke-width="1.600"/>`
    return P(u, 'a', '#cdbb9a', '#9d8768', '#655039') + P(u, 'z', '#fff6de', '#ead09c', '#b58e58') +
      objem(sanka, `${u}-c2`, `url(#${u}-a)`, zrnka(5, 40, 150, 210, 340, 320, '#3c2a1a', 0.3), '#20140a', 1) + cepel([[306, 252], [318, 214], [326, 196], [340, 222], [344, 246]]) + cepel([[206, 282], [250, 256], [300, 244], [302, 262], [250, 276]]) +
      cepel([[304, 200], [334, 192], [338, 222], [326, 250], [314, 226]]) + cepel([[226, 218], [268, 206], [304, 208], [300, 226], [262, 232]]) +
      objem(hlava, `${u}-c1`, `url(#${u}-a)`, suky + zrnka(7, 130, 30, 60, 340, 260, '#3c2a1a', 0.3, 2.6), '#20140a', 1.2) +
      '<circle cx="262" cy="150" r="31" fill="#4a3522"/><circle cx="262" cy="150" r="27" fill="#d8c096"/><g stroke="#7a5f3c" stroke-width="2.500"><path d="M262 123V137M262 163V177M235 150H249M275 150H289"/></g><circle cx="262" cy="150" r="14" fill="#1f140b"/>'
  },
  akantostega: (u) => {
    // Osem prstov na jednej končatine.
    const z: B = [214, 236]
    const prst = Array.from({ length: 8 }, (_, i) => { const a = -1.28 + i * 0.37; const d = 112 - Math.abs(i - 3.4) * 9; const k = (t: number): B => [z[0] + Math.cos(a) * d * t * 0.98, z[1] + Math.sin(a) * d * t]; return [[0.24, 0.5], [0.52, 0.76], [0.78, 0.98]].map(([p, q], j): Kost => ({ t: 'kost', d: dlha(k(p!), k(q!), 13 - j * 2.4) })) }).flat()
    return platna(u, 71, ['#8f9c8e', '#6f7c70', '#48544b'], 190, 1) + definicie(u) + kosti([
      { t: 'kost', d: hladka([[40, 92], [72, 66], [112, 78], [150, 118], [174, 130], [178, 154], [150, 168], [122, 160], [104, 176], [80, 168], [70, 132], [44, 122]], true) },
      { t: 'ryha', d: hladka([[72, 92], [108, 112], [146, 144]]) },
      { t: 'kost', d: dlha([170, 140], [220, 206], 24, 1, 1.1) },
      { t: 'kost', d: dlha([146, 166], [186, 226], 30, 1, 1.15) },
      ...[[196, 226, 11], [214, 218, 10], [228, 228, 10], [216, 240, 11], [202, 248, 9]].map(([x, y, r]): Kost => ({ t: 'kost', d: hladka([[x! - r!, y!], [x!, y! - r! * 0.8], [x! + r!, y!], [x!, y! + r! * 0.8]], true) })),
      ...prst,
    ], u)
  },
  pravazka: (u) => {
    const kridlo = (b: readonly B[], i: number) => objem(hladka(b, true), `${u}-k${i}`, '#e9ddc0', `<g fill="none" stroke="#6f5638" stroke-width="2" opacity="0.75">${[0.15, 0.3, 0.45, 0.6, 0.75, 0.88].map((k) => { const n = b.length; const [a, z] = [b[0]!, b[Math.floor(n / 2)]!]; const [h, d] = [b[Math.floor(n / 4)]!, b[Math.floor((3 * n) / 4)]!]; const s: B = [h[0] + (d[0] - h[0]) * k, h[1] + (d[1] - h[1]) * k]; return `<path d="${hladka([a, s, [z[0] + (s[0] - (h[0] + d[0]) / 2) * 0.3, z[1] + (s[1] - (h[1] + d[1]) / 2) * 0.3]])}"/>` }).join('')}</g><g stroke="#6f5638" stroke-width="1.200" opacity="0.45">${Array.from({ length: 24 }, (_, j) => `<path d="M${20 + j * 16} 60l6 200"/>`).join('')}</g>`, '#3a2812', 0.5, 0.5)
    const zrk = (b: readonly B[]): B[] => b.map(([x, y]) => [400 - x, y])
    const p: B[] = [[186, 128], [130, 92], [66, 76], [18, 84], [12, 98], [40, 116], [104, 132], [160, 144]]
    const z: B[] = [[184, 154], [130, 146], [66, 160], [26, 186], [24, 204], [60, 214], [122, 204], [168, 180]]
    return platna(u, 81, ['#6d7076', '#50535a', '#33363c'], 192, 1) + [p, zrk(p), z, zrk(z)].map(kridlo).join('') + P(u, 'a', '#b98d5a', '#85603a', '#543820') +
      Array.from({ length: 9 }, (_, i) => objem(hladka([[200 - 10 + i * 0.4, 182 + i * 20], [200, 178 + i * 20], [210 - i * 0.4, 182 + i * 20], [211 - i * 0.5, 201 + i * 20], [200, 203 + i * 20], [189 + i * 0.5, 201 + i * 20]], true, 9), `${u}-t${i}`, `url(#${u}-a)`, '', '#1c1006', 0.9, 0.35)).join('') +
      objem(hladka([[176, 140], [184, 112], [200, 104], [216, 112], [224, 140], [218, 176], [200, 186], [182, 176]], true), `${u}-h`, `url(#${u}-a)`, '', '#1c1006', 1, 0.6) + objem(hladka([[182, 92], [200, 80], [218, 92], [214, 108], [200, 112], [186, 108]], true), `${u}-o`, `url(#${u}-a)`, '', '#1c1006', 1, 0.4) + '<ellipse cx="186" cy="92" rx="8" ry="10" fill="#33210f"/><ellipse cx="214" cy="92" rx="8" ry="10" fill="#33210f"/>'
  },
  dimetrodon: (u) => kopa('dimetrodon', u, [['plachta', 196, 130, 0.82, -12], ['trup', 226, 246, 0.72, 10], ['zadna', 86, 262, 1.1, -34], ['chvost', 110, 340, 0.72, 20], ['lebka', 262, 314, 1.36, -8]]),
  plateosaurus: (u) => definicie(u) + `<g transform="rotate(-34 200 200) translate(-26 62) scale(0.565)">${celaKostra('plateosaurus', u)}</g>`,
  stopa: (u) => {
    const prst = (b: readonly B[], s: number) => pozdlz(b, uzky(s * 0.8, s, s * 0.24), undefined, 10)
    const stopa = [prst([[196, 270], [200, 180], [206, 78]], 25), prst([[184, 264], [140, 200], [92, 130]], 22), prst([[212, 264], [262, 206], [314, 146]], 22), hladka([[168, 262], [200, 240], [232, 262], [226, 314], [200, 330], [174, 314]], true)].join('')
    return platna(u, 91, ['#e2b48a', '#c98f66', '#93603f'], 190, 1) + `<path d="${stopa}" transform="translate(3 5)" fill="#ffe6c4" opacity="0.7"/><path d="${stopa}" fill="#7c4a2e"/><clipPath id="${u}-st"><path d="${stopa}"/></clipPath><g clip-path="url(#${u}-st)"><path d="${stopa}" transform="translate(7 10)" fill="#a5694a"/><path d="${stopa}" transform="translate(13 18)" fill="#b87c58"/></g>` + cara([[40, 236], [110, 300], [170, 352]], '#8a5636', 2.5, 0.4)
  },
  amonit: (u) => {
    const spirala = (a: number, r0 = 20, k = 0.172): B => { const r = r0 * Math.exp(k * a); return [186 + Math.cos(a + 0.9) * r, 196 + Math.sin(a + 0.9) * r] }
    const max = 11.9
    const zavit = (od: number, po: number, i: number): string => {
      const von = Array.from({ length: 22 }, (_, j) => spirala(od + ((po - od) * j) / 21))
      const dnu = Array.from({ length: 22 }, (_, j) => spirala(od + ((po - od) * j) / 21 - Math.PI * 2 + 0.25))
      const rebra = Array.from({ length: Math.round((po - od) * 7) }, (_, j) => { const a = od + (j + 0.5) / 7; const [o, d] = [spirala(a + 0.1), spirala(a - Math.PI * 2 + 0.2)]; const s: B = [(o[0] + d[0]) / 2 + Math.cos(a + 1.9) * 5, (o[1] + d[1]) / 2 + Math.sin(a + 1.9) * 5]; return `<path d="${hladka([d, s, o])}"/>` }).join('')
      const [o, d] = [von.at(-1)!, dnu.at(-1)!]
      // ústie ulity je rovné, nie do hrotu
      const ustie: B[] = [0.12, 0.35, 0.65, 0.88].map((k) => [o[0] + (d[0] - o[0]) * k + (i === 2 ? Math.sin(k * Math.PI) * 9 : 0), o[1] + (d[1] - o[1]) * k])
      return objem(hladka([...von, ...ustie, ...dnu.reverse()], true), `${u}-z${i}`, `url(#${u}-a)`, `<g fill="none" stroke="#5e3a1e" stroke-width="${3.4 + i * 1.1}" opacity="0.55">${rebra}</g><g fill="none" stroke="#ffeccb" stroke-width="${1.6 + i * 0.6}" opacity="0.5" transform="translate(${-2 - i} ${-2 - i})">${rebra}</g>`, '#26140a', 1.1, 0.35 + i * 0.22)
    }
    return platna(u, 101, ['#a7aeb0', '#7f888d', '#525b62'], 194, 1) + P(u, 'a', '#f0cd98', '#c08d58', '#7d5230') + `<circle cx="186" cy="196" r="26" fill="#8d5f38"/>` + zavit(0.5, Math.PI * 2, 0) + zavit(Math.PI * 2 - 0.05, Math.PI * 3, 1) + zavit(Math.PI * 3 - 0.05, max, 2)
  },
  brachiosaurus: (u) => {
    const d = hladka([[96, 46], [132, 22], [182, 20], [214, 42], [214, 84], [204, 142], [206, 214], [222, 282], [246, 330], [240, 366], [210, 376], [188, 362], [160, 378], [124, 372], [110, 344], [126, 286], [138, 214], [130, 140], [104, 92]], true)
    return P(u, 'a', '#fdf1d2', '#dcbf8e', '#9a744a') + `<g transform="rotate(24 200 200) translate(30 2)">${objem(d, `${u}-c`, `url(#${u}-a)`, `<g fill="none" stroke="#7a5836" stroke-width="3" opacity="0.5" stroke-linecap="round"><path d="M150 58C160 120 158 180 162 250"/><path d="M182 50C186 100 180 150 184 200"/><path d="M150 330C158 312 170 312 178 330"/><path d="M132 96l20 14l-8 16M198 250l-18 12l10 18"/></g>` + zrnka(13, 60, 100, 20, 246, 376, '#6a4a2c', 0.35, 2.6), '#2a180a', 1.3)}</g>`
  },
  stegosaurus: (u) => kopa('stegosaurus', u, [['chvost', 130, 86, 0.78, 8], ['trup', 258, 176, 0.74, 26], ['zadna', 84, 218, 0.84, -28], ['platne', 226, 262, 0.62, -10], ['lebka', 262, 338, 1.9, -4], ['predna', 110, 332, 0.8, 74]]),
  pteranodon: (u) => {
    const lebka = hladka([[20, 92], [70, 108], [118, 134], [156, 146], [200, 162], [262, 196], [330, 242], [384, 284], [330, 262], [262, 230], [212, 214], [170, 208], [140, 200], [124, 176], [88, 142], [46, 112]], true)
    const sanka = hladka([[130, 214], [170, 226], [214, 236], [272, 258], [328, 284], [368, 308], [314, 298], [250, 284], [196, 264], [150, 242], [126, 228]], true)
    return platna(u, 111, ['#f0e6cc', '#d8caa6', '#a8966e'], 194, 1) + P(u, 'a', '#e2b47c', '#b47e48', '#744a26') +
      `<g stroke="#8c5f34" opacity="0.85" fill="none" stroke-linecap="round"><path d="M44 300L150 330L270 352" stroke-width="9"/><path d="M270 352L360 346" stroke-width="6"/></g><g fill="#c08a52"><circle cx="44" cy="300" r="9"/><circle cx="150" cy="330" r="9"/><circle cx="270" cy="352" r="8"/></g>` +
      objem(sanka, `${u}-c2`, `url(#${u}-a)`, '', '#241206', 1, 0.5) + objem(lebka, `${u}-c1`, `url(#${u}-a)`, cara([[60, 110], [120, 150], [150, 170]], '#5c381a', 3, 0.5) + cara([[222, 196], [300, 236], [360, 272]], '#5c381a', 3, 0.5), '#241206', 1.1, 0.6) +
      `<path d="${hladka([[146, 170], [162, 168], [168, 182], [156, 192], [144, 184]], true)}" fill="#2b190c"/><path d="${hladka([[178, 180], [204, 184], [232, 206], [206, 206], [182, 198]], true)}" fill="#2b190c"/>`
  },
  triceratops: (u) => kopa('triceratops', u, [['chvost', 104, 96, 0.72, 24], ['trup', 268, 104, 0.6, -10], ['zadna', 76, 236, 0.72, -18], ['lebka', 226, 244, 1.24, -6], ['predna', 300, 352, 0.6, 82]]),
  tyranosaurus: (u) => kopa('tyranosaurus', u, [['chvost', 128, 78, 0.82, -10], ['trup', 290, 128, 0.64, 18], ['zadna', 84, 218, 0.72, -14], ['predna', 318, 236, 1.1, 20], ['lebka', 222, 296, 1.9, -8]]),
  jantar: (u) => {
    const d = hladka([[92, 250], [70, 180], [104, 112], [176, 76], [256, 84], [322, 134], [336, 212], [300, 284], [226, 322], [148, 310]], true)
    return `<radialGradient id="${u}-a" cx="0.36" cy="0.3" r="0.85"><stop offset="0" stop-color="#ffe9a0"/><stop offset="0.45" stop-color="#f7ac2f"/><stop offset="0.8" stop-color="#d27412"/><stop offset="1" stop-color="#9c4a0c"/></radialGradient>` +
      objem(d, `${u}-c`, `url(#${u}-a)`, `<g fill="none" stroke="#fff3c0" opacity="0.35" stroke-width="5"><path d="M110 236Q180 262 300 222"/><path d="M120 150Q200 124 312 170"/></g><g fill="#fff6d0" opacity="0.5"><circle cx="140" cy="262" r="6"/><circle cx="154" cy="278" r="4"/><circle cx="286" cy="150" r="5"/></g>`, '#5c2606', 1.1) +
      // komár s dvoma krídlami a šiestimi nohami
      `<g transform="rotate(-14 205 198)"><g fill="none" stroke="#2c1708" stroke-width="2.800" stroke-linecap="round" stroke-linejoin="round"><path d="M190 200L164 226L150 262M200 204L190 238L176 272M214 204L222 240L214 274M188 192L158 190L130 208M220 202L246 232L256 268M224 196L256 206L282 234"/><path d="M174 184L146 170M176 180L156 160"/></g><path d="M200 186Q240 138 292 142Q280 172 212 194Z" fill="#fff4d0" opacity="0.62" stroke="#5c3412" stroke-width="1.500"/><path d="M198 184Q224 126 272 112Q268 146 208 190Z" fill="#fff4d0" opacity="0.5" stroke="#5c3412" stroke-width="1.500"/><path d="${hladka([[206, 188], [236, 190], [272, 202], [282, 210], [262, 214], [226, 208], [206, 202]], true)}" fill="#3a1e0a"/><ellipse cx="200" cy="192" rx="16" ry="13" fill="#2c1708"/><circle cx="179" cy="188" r="8.500" fill="#2c1708"/><path d="M172 190L146 204" stroke="#2c1708" stroke-width="2.600" stroke-linecap="round"/></g>` +
      `<path d="${hladka([[108, 176], [128, 128], [182, 100], [206, 104], [150, 134], [126, 178]], true)}" fill="#fff" opacity="0.6"/>`
  },
  'zub-zraloka': (u) => {
    const koren = hladka([[62, 132], [56, 88], [96, 52], [150, 62], [200, 92], [250, 62], [304, 52], [344, 88], [338, 132], [276, 144], [200, 172], [124, 144]], true)
    const koruna = `M78 128Q140 138 200 168Q260 138 322 128Q306 210 262 288Q232 342 200 376Q168 342 138 288Q94 210 78 128Z`
    return prechod(`${u}-a`, [[0, '#dfe6ea'], [0.4, '#8ea0ab'], [1, '#3e4c57']]) + P(u, 'b', '#c9a67c', '#93704a', '#5a3f26') +
      objem(koruna, `${u}-c1`, `url(#${u}-a)`, `<g fill="none" stroke="#fff" stroke-width="3" opacity="0.28"><path d="M170 190Q172 280 196 350"/><path d="M140 170Q142 240 166 300"/><path d="M234 190Q230 270 206 340"/></g>`, '#0f1a22', 1.3) +
      // vrúbkované hrany
      `<g fill="#55646f">${poKrivke([[78, 130], [100, 214], [140, 290], [198, 374]], 30).map((m) => `<circle cx="${c(m.b[0])}" cy="${c(m.b[1])}" r="3.400"/>`).join('')}${poKrivke([[322, 130], [300, 214], [260, 290], [202, 374]], 30).map((m) => `<circle cx="${c(m.b[0])}" cy="${c(m.b[1])}" r="3.400"/>`).join('')}</g>` +
      `<path d="M76 134Q140 142 200 176Q260 142 324 134L320 122Q260 128 200 158Q140 128 80 122Z" fill="#2e3840"/>` + objem(koren, `${u}-c2`, `url(#${u}-b)`, zrnka(3, 110, 50, 50, 350, 170, '#3c2814', 0.35, 3), '#20120a', 1.2, 0.8)
  },
  laetoli: (u) => {
    const stopa = (x: number, y: number, m: number, o: number, z: number) => {
      const T = premen(x, y, m, o, z)
      const d = hladka(T([[-12, 62], [0, 70], [13, 62], [14, 40], [10, 14], [17, -14], [16, -34], [0, -42], [-17, -34], [-18, -12], [-10, 14], [-14, 40]]), true) + [[-13, -50, 8.5], [-2, -55, 5.4], [7, -52, 4.8], [14, -46, 4.4], [19, -39, 4]].map(([a, b, r]) => { const [[p, q]] = T([[a!, b!]]) as [B]; const s = r! * m; return `M${c(p - s)} ${c(q)}a${c(s)} ${c(s)} 0 1 0 ${c(s * 2)} 0a${c(s)} ${c(s)} 0 1 0 ${c(-s * 2)} 0Z` }).join('')
      const id = `${u}-l${Math.round(x)}${Math.round(y)}`
      return `<path d="${d}" transform="translate(2 4)" fill="#f2eee2" opacity="0.7"/><path d="${d}" fill="#5f574a"/><clipPath id="${id}"><path d="${d}"/></clipPath><path clip-path="url(#${id})" d="${d}" transform="translate(0 0)" fill="#726959"/><g clip-path="url(#${id})"><path d="${d}" transform="translate(4 7)" fill="#8b816e"/></g>`
    }
    return platna(u, 121, ['#cdc6b4', '#aaa28d', '#777061'], 194, 1) + stopa(130, 318, 0.78, 0.1, 1) + stopa(176, 222, 0.78, 0.1, -1) + stopa(150, 118, 0.78, 0.1, 1) + stopa(256, 300, 0.58, 0.14, 1) + stopa(290, 210, 0.58, 0.14, -1) + stopa(276, 124, 0.58, 0.14, 1) + zrnka(8, 24, 60, 60, 340, 340, '#4a4335', 0.4, 4)
  },
  klin: (u) => {
    const d = hladka([[200, 28], [236, 72], [272, 148], [292, 226], [284, 300], [244, 350], [196, 362], [146, 346], [112, 296], [108, 224], [134, 140], [168, 70]], true)
    const plosky: readonly (readonly [readonly B[], string, number])[] = [[[[200, 28], [168, 70], [150, 150], [196, 176], [212, 96]], '#e9dcc0', 0.55], [[[200, 28], [236, 72], [272, 148], [224, 160], [212, 96]], '#6a5a44', 0.45], [[[134, 140], [108, 224], [160, 238], [196, 176], [150, 150]], '#fff1d2', 0.4], [[[272, 148], [292, 226], [236, 244], [196, 176], [224, 160]], '#4f412f', 0.45], [[[108, 224], [112, 296], [172, 300], [160, 238]], '#d8c8a8', 0.45], [[[292, 226], [284, 300], [228, 306], [236, 244]], '#3f3324', 0.45], [[[112, 296], [146, 346], [196, 362], [172, 300]], '#a8967a', 0.4], [[[284, 300], [244, 350], [196, 362], [228, 306]], '#3a2e20', 0.4], [[[160, 238], [196, 176], [236, 244], [228, 306], [172, 300]], '#c2b08e', 0.5]]
    return P(u, 'a', '#cbb994', '#98866a', '#5c4c38') + objem(d, `${u}-c`, `url(#${u}-a)`, plosky.map(([b, f, o]) => `<path d="${lomena(b)}" fill="${f}" opacity="${o}" stroke="#3c2f20" stroke-width="2" stroke-opacity="0.5" stroke-linejoin="round"/>`).join('') + zrnka(6, 50, 110, 40, 290, 360, '#fff6e0', 0.3, 2.4), '#170f07', 1.2)
  },
  ganovce: (u) => {
    const d = hladka([[54, 232], [58, 160], [108, 102], [184, 80], [264, 92], [326, 140], [346, 206], [326, 262], [282, 284], [236, 288], [214, 316], [168, 322], [110, 304], [70, 276]], true)
    return P(u, 'a', '#f3e3bf', '#cba97a', '#8a6641') + objem(d, `${u}-c`, `url(#${u}-a)`, `<g fill="none" stroke="#6f4f30" stroke-width="5" opacity="0.5" stroke-linecap="round"><path d="M96 176Q150 196 186 164T280 150"/><path d="M118 236Q170 222 214 244T316 226"/><path d="M196 90Q188 130 210 164"/><path d="M140 110Q150 140 138 176"/><path d="M262 100Q256 130 276 150"/><path d="M156 262Q190 272 214 316"/></g><g fill="none" stroke="#fff6de" stroke-width="2.600" opacity="0.5" stroke-linecap="round" transform="translate(3 6)"><path d="M96 176Q150 196 186 164T280 150"/><path d="M118 236Q170 222 214 244T316 226"/></g>` + zrnka(4, 130, 50, 80, 350, 320, '#5c3f22', 0.4, 3.4), '#241408', 1.3) +
      // zvyšky lebečnej kosti na odliatku
      `<path d="${hladka([[66, 172], [104, 118], [156, 98], [166, 128], [120, 168], [92, 208], [64, 212]], true, 9)}" fill="#7d5a3a"/><path d="${hladka([[70, 170], [106, 122], [152, 102], [158, 122], [116, 160], [88, 200], [68, 204]], true, 9)}" fill="#a97d52"/>`
  },
  mamut: (u) => kopa('mamut', u, [['trup', 232, 118, 0.66, -16], ['zadna', 76, 196, 0.78, -20], ['predna', 110, 324, 0.72, 78], ['lebka', 256, 246, 0.94, -6]]),
  'sablozuby-tiger': (u) => {
    const sanka = hladka([[86, 262], [130, 286], [190, 302], [250, 300], [300, 284], [318, 292], [314, 326], [280, 342], [210, 346], [140, 334], [88, 304], [66, 268]], true)
    const lebka = hladka([[38, 186], [60, 128], [114, 88], [176, 74], [232, 82], [284, 112], [324, 150], [338, 190], [330, 220], [292, 226], [248, 230], [210, 250], [168, 262], [122, 256], [84, 262], [56, 236]], true)
    const spicak = (x: number, y: number) => pozdlz([[x, y], [x + 4, y + 70], [x - 22, y + 148]], uzky(15, 10.5, 0.8), undefined, 14)
    return definicie(u) + P(u, 'a', '#fbeecb', '#d9ba86', '#94704a') + `<g transform="translate(4 -14)"><path d="${spicak(282, 212)}" fill="#b8975f" stroke="#7c5f38" stroke-width="1.800"/>` + objem(sanka, `${u}-c2`, `url(#${u}-a)`, '', '#2a180a', 1, 0.7) + kosti([...zuby([[170, 300], [214, 304], [248, 300]], 4, () => 17, 20, true), ...zuby([[286, 288], [310, 290]], 3, () => 10, 8, true)], u) + kosti(zuby([[184, 250], [214, 240], [240, 230]], 3, () => 22, 24), u) + kosti(zuby([[304, 222], [328, 216]], 4, () => 13, 8), u) +
      objem(lebka, `${u}-c1`, `url(#${u}-a)`, `<g fill="none" stroke="#7a5836" stroke-width="3" opacity="0.5"><path d="M70 150Q130 130 190 150"/><path d="M110 250Q160 214 236 214"/><path d="M268 110Q276 150 262 176"/></g>`, '#2a180a', 1.2) +
      `<path d="${hladka([[190, 118], [224, 112], [248, 130], [246, 158], [218, 172], [192, 158]], true)}" fill="#3c2616"/><path d="${hladka([[298, 140], [320, 152], [326, 174], [306, 170]], true)}" fill="#3c2616"/><path d="${hladka([[112, 196], [156, 180], [196, 190], [200, 210], [156, 226], [116, 226]], true)}" fill="#4a3020"/><path d="${hladka([[254, 168], [264, 168], [262, 182], [252, 182]], true)}" fill="#3c2616"/>` + objem(spicak(262, 216), `${u}-c3`, `url(#${u}-zub)`, '', '#5a3c14', 0.9, 0.5) + '</g>'
  },
  malba: (u) => {
    const n = nahodaZo(17)
    const ruka = (x: number, y: number, m: number, o: number, f: string, z = 1) => {
      const T = premen(x, y, m, o, z)
      const prst = (a: B, b: B, s: number) => pozdlz(T([a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], b]), (t) => s * m * (t > 0.9 ? 0.6 : 1), undefined, 8)
      const d = [hladka(T([[-22, 54], [-26, 14], [-22, -12], [0, -18], [22, -12], [26, 12], [20, 54]]), true), prst([-14, 14], [-27, -56], 6.4), prst([-5, 10], [-7, -68], 6.8), prst([7, 10], [12, -62], 6.4), prst([15, 14], [30, -44], 5.6), prst([-8, 36], [-54, -6], 6.8)].map((x) => `<path d="${x}"/>`).join('')
      const sprej = Array.from({ length: 190 }, () => { const a = n() * Math.PI * 2; const r = (34 + n() ** 0.7 * 64) * m; return `<circle cx="${c(x + Math.cos(a) * r)}" cy="${c(y - 6 * m + Math.sin(a) * r * 1.16)}" r="${c((1.5 + n() * 5.5) * m)}" opacity="${c(0.35 + n() * 0.5)}"/>` }).join('')
      return `<radialGradient id="${u}-r${Math.round(x)}"><stop offset="0.35" stop-color="${f}" stop-opacity="0.95"/><stop offset="1" stop-color="${f}" stop-opacity="0"/></radialGradient><ellipse cx="${x}" cy="${y - 6 * m}" rx="${88 * m}" ry="${104 * m}" fill="url(#${u}-r${Math.round(x)})"/><g fill="${f}">${sprej}</g><g fill="#d9bd94">${d}</g>`
    }
    return platna(u, 131, ['#e6cfa8', '#cfae80', '#96744e'], 198, 1) + ruka(132, 140, 1, -0.16, '#a63d1f') + ruka(284, 250, 0.9, 0.2, '#8a2f1a', -1) +
      // jeleň kreslený jednou čiarou
      `<g fill="none" stroke="#3a2012" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" opacity="0.85"><path d="M78 330C74 300 84 282 110 278C132 274 150 284 166 274C176 266 178 250 190 244L214 250L202 262C198 284 190 296 178 306"/><path d="M92 300V346M110 306V346M160 304V346M176 306V346"/><path d="M192 244C186 226 190 212 182 198M188 222L206 208M186 210L172 204"/></g><g fill="#a63d1f" opacity="0.8">${[0, 1, 2, 3, 4, 5].map((i) => `<circle cx="${226 + i * 21}" cy="${92 + (i % 2) * 8}" r="7"/>`).join('')}</g>`
  },
  venusa: (u) => {
    // Hlava a ľavá ruka sa nezachovali.
    const d = hladka([[182, 52], [212, 52], [222, 80], [252, 96], [264, 132], [252, 168], [256, 210], [270, 246], [254, 290], [232, 330], [222, 372], [204, 378], [196, 372], [184, 378], [170, 370], [160, 328], [136, 288], [122, 246], [138, 208], [146, 168], [134, 130], [148, 96], [176, 80]], true)
    return P(u, 'a', '#fff3d4', '#e2c08a', '#9a7044') + `<g transform="rotate(8 200 200)">${objem(d, `${u}-c`, `url(#${u}-a)`, `<g fill="none" stroke="#7d5730" stroke-width="3.400" stroke-linecap="round" opacity="0.55"><path d="M196 290V370"/><path d="M146 262Q196 306 248 262"/><path d="M152 132Q176 176 196 150Q216 178 246 134"/><path d="M250 110Q262 160 240 196"/></g><g fill="none" stroke="#a97d4c" stroke-width="2" opacity="0.5"><path d="M160 60Q176 200 166 350"/><path d="M222 90Q214 220 226 340"/><path d="M190 180Q200 220 194 262"/></g><circle cx="196" cy="226" r="3.500" fill="#7d5730" opacity="0.7"/>`, '#2e1a0a', 1.2, 0.8)}</g>`
  },
  nadoba: (u) => {
    const d = hladka([[132, 84], [200, 74], [268, 84], [272, 108], [312, 156], [326, 218], [300, 286], [248, 330], [200, 338], [152, 330], [100, 286], [74, 218], [88, 156], [128, 108]], true)
    return P(u, 'a', '#e0a070', '#b56c42', '#743c22') + objem(d, `${u}-c`, `url(#${u}-a)`, `<g fill="none" stroke="#4f2614" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" opacity="0.8"><path d="M96 140Q200 166 304 140"/><path d="M78 196L112 236L146 200L180 244L214 202L248 242L282 198L322 226"/><path d="M82 214L112 252L146 216L180 260L214 218L248 258L282 214L320 242"/><path d="M104 288Q200 316 298 288"/></g><g fill="#4f2614" opacity="0.75">${[0, 1, 2, 3, 4, 5, 6, 7].map((i) => `<circle cx="${112 + i * 25}" cy="${c(168 + Math.sin((i / 7) * Math.PI) * 10)}" r="4.500"/>`).join('')}</g>` + zrnka(9, 60, 80, 90, 320, 330, '#3c1c0e', 0.22, 3), '#220e06', 1.3) +
      `<ellipse cx="200" cy="82" rx="70" ry="15" fill="#3c1c10"/><path d="M130 82a70 15 0 0 1 140 0a70 15 0 0 0 -140 0Z" transform="translate(0 4)" fill="#e8b184"/><path d="M262 92L250 124L262 148L246 178L256 204" fill="none" stroke="#2f140a" stroke-width="5" stroke-linejoin="round"/>`
  },
} satisfies Record<string, (u: string) => string>
export type IdNalezu = keyof typeof KRESBY
export const nalez = (id: IdNalezu, u: string): string => KRESBY[id](u)
export const KRESLENE = Object.keys(KRESBY) as readonly IdNalezu[]
