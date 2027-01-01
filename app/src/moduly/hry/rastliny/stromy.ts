// SPDX-License-Identifier: MPL-2.0
// Stromy: list, kôra a plod na ploche 200 × 200 a konárik do herbára na ploche 300 × 400. Tvar listu, počet ihlíc vo zväzočku
// a uhol krídel nažiek sú to, čo sa tu človek učí, preto sa nesmú meniť „pre krásu“.

import { type B, draha, type F3, HNEDA, hladka, Kres, kyv, lomena, max, perove, PI, po, premen, PROFIL, rovny, sin, cos, TMAVOZELENA, ZELENA, zubkaty } from './kresba'

export const STROMY = ['dub', 'buk', 'lipa', 'breza', 'javor', 'pagastan', 'smrek', 'borovica'] as const
export type IdStromu = (typeof STROMY)[number]
type Kresli = (k: Kres) => void

/** Ostré zúbky po celom okraji daného obrysu. */
function ozub(strana: readonly B[], n: number, hlbka: number): B[] {
  const s = draha(strana.map(([t, w]): B => [t * 100, w]))
  return po(n + 1).flatMap((i): B[] => {
    const a = s(i / n).b
    if (i === n) return [[a[0] / 100, a[1]]]
    const d = s((i + 0.62) / n)
    return [[a[0] / 100, a[1]], [(d.b[0] + hlbka * 0.8) / 100, max(0, d.b[1] + hlbka * (i < n - 1 ? 0.7 : 0.1))]]
  })
}

// ── Listy: stopka v [0, 0], špička hore; asi 150 bodov vysoké ──
const LISTY: Readonly<Record<IdStromu, (k: Kres, f?: F3) => void>> = {
  dub: (k, f = ZELENA) => {
    // Laloky sú oblé, nie špicaté; list je najširší nad polovicou.
    const lalok = (od: number, kam: number, w: number, zarez: number): B[] => [[od + (kam - od) * 0.22, w * 0.82], [od + (kam - od) * 0.45, w], [od + (kam - od) * 0.72, w * 0.94], [kam - (kam - od) * 0.04, w * 0.66], [kam + 0.012, zarez]]
    const strana = (q: number): B[] => [[0, 2.5], [0.02, 8], [0.05, 8], [0.075, 4], ...lalok(0.08 - q, 0.22 - q, 24, 11), ...lalok(0.235 - q, 0.4 - q, 38, 16), ...lalok(0.415 - q, 0.595 - q, 49, 21), ...lalok(0.61 - q, 0.78 - q, 49, 26), [0.84 - q, 34], [0.89 - q, 33], [0.93 - q * 0.5, 23], [0.955, 20], [0.985, 12], [1, 0]]
    k.list({ b: [[0, 0], [4, -75], [-2, -150]], strana: strana(0), druha: strana(0.035), f, zily: [[0.06, 0.15, 17], [0.2, 0.32, 30], [0.36, 0.51, 40], [0.53, 0.7, 41], [0.72, 0.87, 26]], stopka: 0.04 })
  },
  buk: (k, f = ZELENA) =>
    void k.list({ b: [[0, 0], [5, -70], [0, -142]], strana: ozub(rovny(PROFIL.elipsa, 45, 8), 7, 2.4), f, zily: perove(PROFIL.elipsa, 46, 7, 0.07, 0.95), stopka: 0.12 }),
  lipa: (k, f = ZELENA) => {
    const obrys = (m: number): B[] => [[0, 0], [-0.08, 7 * m], [-0.14, 20 * m], [-0.14, 36 * m], [-0.06, 54 * m], [0.08, 66 * m], [0.24, 69 * m], [0.42, 62 * m], [0.6, 46 * m], [0.75, 26 * m], [0.85, 10 * m], [0.92, 4 * m], [1, 0]]
    k.list({ b: [[0, 0], [3, -62], [-3, -130]], strana: ozub(obrys(1), 24, 2.8), druha: ozub(obrys(0.88), 24, 2.8), ostre: true, f, zily: [[0.01, 0.09, 54], [0.01, -0.07, 38], [0.17, 0.33, 50], [0.33, 0.5, 42], [0.49, 0.66, 29], [0.64, 0.79, 16]], stopka: 0.46 })
  },
  breza: (k, f = ZELENA) =>
    void k.list({ b: [[0, 0], [3, -62], [-2, -132]], strana: ozub([[0, 1.5], [0.1, 19], [0.2, 38], [0.29, 50], [0.34, 49], [0.46, 35], [0.6, 20], [0.74, 10], [0.88, 3.5], [1, 0]], 15, 5.5), ostre: true, f, zily: [[0.06, 0.26, 43], [0.17, 0.37, 41], [0.29, 0.48, 30], [0.41, 0.6, 19], [0.53, 0.72, 10]], stopka: 0.42 }),
  javor: (k, f = ZELENA) => {
    k.c('M0 2Q5 34 -2 62', f[2], 4).c('M-1 2Q4 34 -3 62', '#c96a55', 1.8, 0.9)
    const laloky: readonly B[] = [[-103, 66], [-52, 104], [0, 124], [52, 104], [103, 66]]
    const body: B[] = [[-5, 4]]
    laloky.forEach(([u, L], i) => {
      const T = premen(0, -4, 1, ((u - 90) * PI) / 180)
      const male = L < 70
      const pol: B[] = male ? [[L * 0.56, L * 0.34], [L * 0.62, L * 0.2], [L, 0]] : [[L * 0.52, L * 0.18], [L * 0.66, L * 0.36], [L * 0.69, L * 0.155], [L * 0.86, L * 0.2], [L * 0.85, L * 0.07], [L, 0]]
      body.push(...[...pol.map(([x, y]): B => [x, -y]), ...pol.slice(0, -1).reverse()].map(T))
      if (i < 4) body.push(premen(0, -4, 1, (((u + laloky[i + 1]![0]) / 2 - 90) * PI) / 180)([42, 0]))
    })
    body.push([5, 4])
    // medzi špičkami sa okraj prehýba dovnútra
    const d = `${body.map((b, i) => (i === 0 ? `M${b.join(' ')}` : `Q${((b[0] + body[i - 1]![0]) / 2) * 0.93} ${((b[1] + body[i - 1]![1]) / 2) * 0.93} ${b.join(' ')}`)).join('')}Z`
    k.p(d, k.prechod([f[0], f[1], f[1]]), `stroke="${f[2]}" stroke-width="1.1" stroke-opacity="0.75" stroke-linejoin="round"`)
    laloky.forEach(([u, L], i) => {
      const T = premen(0, -4, 1, ((u - 90) * PI) / 180)
      k.p(lomena([[0, 0], [L * 0.4, L * (i === 2 ? 0.13 : 0.1)], [L * 0.69, L * 0.15], [L * 0.97, 0]].map((b) => T(b as unknown as B))), f[2], 'opacity="0.26"')
      for (const s of [1, -1]) for (const q of [0.32, 0.5, 0.68]) k.c(hladka([T([L * q, 0]), T([L * (q + 0.16), s * L * 0.15 * (q < 0.6 ? 1.3 : 0.9)])]), f[0], 0.9, 0.85)
      const os = hladka([T([0, 0]), T([L * 0.5, 1.5]), T([L * 0.96, 0])])
      k.c(os, f[2], 2.4, 0.4).c(os, f[0], 1.5)
    })
  },
  pagastan: (k, f = ZELENA) => {
    k.c('M0 0Q6 36 -2 72', f[2], 4.600).c('M-1 0Q5 36 -3 72', f[0], 1.8, 0.9)
    const l: readonly B[] = [[-128, 58], [128, 58], [-86, 84], [86, 84], [-43, 108], [43, 108], [0, 118]]
    for (const [u, L] of l) k.v(0, 0, u, 1, () => void k.list({ b: [[0, 0], [2, -L / 2], [0, -L]], strana: zubkaty(PROFIL.obvajce, L * 0.2, 13, 0.1), ostre: true, f, zily: perove(PROFIL.obvajce, L * 0.2, 9, 0.12, 0.97) }))
  },
  smrek: (k, f = TMAVOZELENA) => {
    konar(k, [[0, 20], [4, -60], [0, -150]], 7)
    ihlice(k, [[0, 14], [4, -60], [0, -150]], 74, f, (i) => [20 + kyv(i) * 2, 1])
    ihlice(k, [[2, -44], [26, -74], [46, -104]], 34, f, () => [18, 1])
    ihlice(k, [[2, -26], [-24, -56], [-44, -86]], 34, f, () => [18, 1])
  },
  borovica: (k, f = SIVA) => {
    konar(k, [[0, 26], [4, -40], [0, -112]], 9)
    ihlice(k, [[0, 0], [4, -40], [0, -114]], 15, f, (i) => [58 + kyv(i) * 4, 2])
    for (const y of [-116, -108]) k.kruh(0, y, 5, y === -116 ? '#c98a52' : '#9c6234', 1, 7)
  },
}
const SIVA: F3 = ['#9fc49a', '#578a62', '#2e5a45']
function konar(k: Kres, b: readonly B[], w: number): void {
  k.stonka(b, [w, w * 0.6], HNEDA)
}
/** Ihlice po oboch stranách vetvičky; `kolko` je ich v jednom zväzočku: smrek má po jednej, borovica po dve. */
function ihlice(k: Kres, b: readonly B[], n: number, f: F3, aka: (i: number) => readonly [dlzka: number, kolko: number]): void {
  const s = draha(b)
  if (aka(0)[1] === 1) k.stonka(b, [4.5, 2.6], HNEDA)
  for (const i of po(n)) {
    const { b: [x, y], u } = s(0.02 + (i / n) * 0.98)
    const z = i % 2 ? 1 : -1
    const [L, kolko] = aka(i)
    const q = u + z * (0.95 - (i / n) * 0.42 + kyv(i) * 0.1)
    for (const j of po(kolko)) {
      const a = q + (kolko === 2 ? (j ? 0.13 : -0.07) : 0)
      const kon = premen(x, y, 1, a)
      const d = hladka([[x, y], kon([L * 0.55, z * L * 0.03]), kon([L, kolko === 2 ? (j ? 5 : -3) : 0])])
      const w = kolko === 2 ? 2.6 : 2.9
      k.c(d, f[2], w).c(d, i % 3 === 0 ? f[0] : f[1], w * 0.52)
    }
    if (kolko === 2) k.c(hladka([[x, y], premen(x, y, 1, q)([8, 0])]), '#8b6a48', 4.4)
  }
}

/** Listy na ploche 200 × 200. */
export const LIST = Object.fromEntries(STROMY.map((id) => [id, (k: Kres) => void k.v(100, { dub: 178, buk: 168, lipa: 130, breza: 136, javor: 130, pagastan: 126, smrek: 172, borovica: 150 }[id], id === 'smrek' || id === 'borovica' ? 0 : 6, id === 'lipa' ? 0.94 : 1, () => LISTY[id](k))])) as Readonly<Record<IdStromu, Kresli>>

/** List v jesennej farbe na hromadu lístia. */
export const jesennyList = (id: IdStromu, f: F3): Kresli => (k) => void k.v(100, { dub: 178, buk: 168, lipa: 130, breza: 136, javor: 130, pagastan: 126, smrek: 172, borovica: 150 }[id], 0, 1, () => LISTY[id](k, f))

// ── Plody ──
function zalud(k: Kres, x: number, y: number, u: number, m: number): void {
  k.v(x, y, u, m, () => {
    k.p(hladka([[-19, 6], [-20, 34], [-10, 58], [0, 64], [10, 58], [20, 34], [19, 6]], true), k.prechod(['#ecc06a', '#c4842f', '#7f4a17'], 'x1="0" y1="0" x2="1" y2="0.3"'))
    k.c('M-10 14Q-13 32 -6 48', '#fff0c0', 4, 0.65).c('M0 62L0 69', '#6b3f16', 3)
    k.p(hladka([[-24, 12], [-24, -4], [-12, -15], [0, -18], [12, -15], [24, -4], [24, 12], [0, 17]], true), k.ziara(['#d6b27c', '#a07842', '#5f4220']))
    for (const r of po(4)) for (const i of po(8)) k.c(`M${-21 + i * 6 + (r % 2) * 3} ${9 - r * 7}q3 4 6 0`, '#583c1c', 1.1, 0.7)
  })
}
/** Šiška: šupiny v radoch po sebe; `hruba` má na koncoch štítky (borovica). */
function siska(k: Kres, w: number, h: number, radov: number, f: F3, hruba: boolean): void {
  k.p(hladka([[-w * 0.3, 0], [-w * 0.5, h * 0.3], [-w * 0.44, h * 0.72], [0, h], [w * 0.44, h * 0.72], [w * 0.5, h * 0.3], [w * 0.3, 0]], true), f[2])
  for (const r of po(radov)) {
    const t = (r + 0.5) / radov
    const s = w * 0.55 * (hruba ? sin(PI * (0.14 + t * 0.74)) ** 0.7 : sin(PI * (0.2 + t * 0.66)) ** 0.5)
    const n = hruba ? 5 : 6
    for (const i of [0, n - 1, 1, n - 2, 2, 3].slice(0, n)) {
      const q = ((i + (r % 2) * 0.5) / (n - 0.5)) * 2 - 1
      const [x, y] = [sin((q * PI) / 2) * s, t * h * 0.94 + (1 - Math.abs(q)) * 4]
      const [a, b] = [(s / n) * (hruba ? 2 : 2.1) * (1 - Math.abs(q) * 0.4), (h / radov) * (hruba ? 1.25 : 1.75)]
      k.p(hladka(hruba ? [[x - a * 0.5, y], [x - a * 0.48, y + b * 0.5], [x, y + b * 0.82], [x + a * 0.48, y + b * 0.5], [x + a * 0.5, y], [x, y - b * 0.3]] : [[x - a * 0.5, y - b * 0.3], [x - a * 0.46, y + b * 0.3], [x - a * 0.14, y + b * 0.66], [x + a * 0.14, y + b * 0.66], [x + a * 0.46, y + b * 0.3], [x + a * 0.5, y - b * 0.3]], true), q < 0.15 ? k.prechod([f[0], f[1], f[2]]) : k.prechod([f[1], f[1], f[2]]), `stroke="${f[2]}" stroke-width="1"`)
      if (hruba) k.p(hladka([[x - a * 0.24, y + b * 0.28], [x, y + b * 0.1], [x + a * 0.24, y + b * 0.28], [x, y + b * 0.5]], true), '#e0c08e', 'opacity="0.75"')
    }
  }
}
function nazkaJavora(k: Kres, f: F3): void {
  // Krídla zvierajú veľký uhol, takmer do roviny.
  for (const z of [-1, 1] as const) k.v(z * 7, 0, 0, [z, 1], () => {
    k.p(hladka([[0, -8], [22, -16], [54, -17], [80, -6], [84, 10], [66, 20], [34, 14], [8, 9]], true), k.prechod(['#f1e2a8', '#d5bb68', '#a88138']), 'stroke="#8d6a2a" stroke-width="1"')
    for (const i of po(7)) k.c(`M12 ${-7 + i * 0.8}Q${40 + i * 3} ${-13 + i * 3.4} ${76 - Math.abs(i - 3) * 5} ${-8 + i * 4.4}`, '#9a7430', 0.9, 0.6)
    k.kruh(6, 1, 14, k.ziara(f), 1, 10)
  })
  k.stonka([[0, -6], [1, -32], [-4, -62]], [3.4, 2.4], HNEDA)
}
const PLODY: Readonly<Record<IdStromu, Kresli>> = {
  dub: (k) => {
    // Dub letný má žalude na dlhej spoločnej stopke.
    k.stonka([[112, 12], [104, 44], [84, 74]], [5, 3.6], HNEDA).stonka([[106, 38], [126, 56], [136, 78]], [4, 3.4], HNEDA)
    zalud(k, 80, 92, 10, 1.25)
    zalud(k, 140, 96, -12, 1.12)
  },
  buk: (k) => {
    k.stonka([[100, 198], [98, 172], [100, 152]], [7, 7], HNEDA)
    // Ostnatá čiaška sa otvorí štyrmi chlopňami, v nej sú dve trojhranné bukvice.
    const chlopna = (u: number, L: number, w: number, f: F3): void => void k.v(100, 150, u, 1, () => {
      k.p(hladka([[-w * 0.5, 6], [-w, -L * 0.45], [-w * 0.6, -L * 0.88], [0, -L], [w * 0.6, -L * 0.88], [w, -L * 0.45], [w * 0.5, 6]], true), k.prechod(f), `stroke="${f[2]}" stroke-width="1"`)
      for (const i of po(18)) for (const z of [-1, 1]) k.c(`M${z * w * (0.5 + 0.42 * sin((i / 18) * PI))} ${-L * (i / 18)}l${z * (7 + kyv(i) * 2)} ${-4 + kyv(i, 2) * 3}`, f[1], 2)
    })
    chlopna(-34, 92, 24, ['#b98a55', '#87592f', '#56351a'])
    chlopna(34, 92, 24, ['#a87a48', '#7b5029', '#4d2e15'])
    const bukvica = (x: number, u: number): void => void k.v(x, 142, u, 1, () => {
      k.p(hladka([[0, 6], [-18, -18], [-15, -50], [0, -80], [4, -44]], true, 9), k.prechod(['#e2a05c', '#b46a2c', '#8c4a1c']))
      k.p(hladka([[0, 6], [4, -44], [0, -80], [16, -48], [18, -18]], true, 9), k.prechod(['#a35f28', '#74401a', '#4f2810']))
      k.c('M0 2Q5 -40 0 -78', '#f4c890', 1.5, 0.8)
    })
    bukvica(84, -9)
    bukvica(117, 10)
    chlopna(-82, 74, 24, ['#d9b183', '#a87845', '#6d4524'])
    chlopna(82, 74, 24, ['#c49a68', '#946537', '#5b381b'])
    k.p(hladka([[72, 156], [84, 136], [100, 144], [116, 136], [128, 156], [100, 168]], true), k.ziara(['#c89a63', '#8b5e33', '#5a381c']))
    for (const i of po(12)) k.c(`M${78 + i * 4} ${154 + sin(i) * 4}l${kyv(i) * 4} ${6 + kyv(i, 2) * 2}`, '#c99a62', 1.8)
  },
  lipa: (k) => {
    // Stopka plodov je do polovice prirastená k dlhému blanitému listeňu.
    k.v(92, 104, -14, 1, () => void k.list({ b: [[0, 84], [4, 0], [-4, -88]], strana: rovny((t) => sin(PI * t) ** 0.34, 17, 14), f: ['#eef3bd', '#cfdb8b', '#93a352'], zily: po(9).map((i) => [0.08 + i * 0.09, 0.14 + i * 0.09, 14] as const) }))
    k.c(hladka([[72, 22], [88, 80], [98, 108], [116, 128]]), '#8c8a45', 3)
    for (const [x, y] of [[96, 158], [122, 168], [146, 150], [150, 122]] as const) {
      k.c(hladka([[116, 128], [(116 + x) / 2 + 3, (128 + y) / 2], [x, y - 9]]), '#8c8a45', 2.4)
      k.kruh(x, y, 11.5, k.ziara(['#e9e3b6', '#b5ab72', '#756c41']), 1, 12.5).c(`M${x} ${y + 11}l0 5`, '#756c41', 2)
    }
  },
  breza: (k) => {
    k.stonka([[122, 8], [116, 34], [96, 50]], [4, 2.8], HNEDA)
    // Zrelá jahňada sa rozpadáva na šupinky a drobné nažky s dvoma krídelkami.
    k.v(94, 50, 8, 1, () => {
      k.p(hladka([[-9, 2], [-15, 30], [-15, 78], [-7, 106], [0, 110], [7, 106], [15, 78], [15, 30], [9, 2]], true), k.prechod(['#c9b06a', '#96793c', '#5b4620'], 'x1="0" y1="0" x2="1" y2="0.2"'))
      for (const r of po(15)) for (const i of po(4)) k.p(hladka([[-15 + i * 8 + (r % 2) * 3.4, 6 + r * 6.8], [-11 + i * 8 + (r % 2) * 3.4, 12 + r * 6.8], [-7 + i * 8 + (r % 2) * 3.4, 6 + r * 6.8]], true), i < 2 ? '#d9c384' : '#7c6230', 'stroke="#5b4620" stroke-width="0.6"')
    })
    for (const [x, y, u, m] of [[150, 78, 20, 1], [162, 128, -30, 0.9], [128, 168, 8, 1.1], [44, 168, -14, 0.9]] as const) k.v(x, y, u, m, () => {
      for (const z of [-1, 1]) k.p(hladka([[0, -7], [z * 10, -12], [z * 17, -2], [z * 11, 8], [0, 6]], true), '#ecdfb4', 'stroke="#a98f55" stroke-width="0.9"')
      k.kruh(0, 0, 4, '#8a5f2c', 1, 7).c('M-1.500 -7l-2 -4M1.500 -7l2 -4', '#8a5f2c', 1)
    })
  },
  javor: (k) => void k.v(100, 88, 0, 1.06, () => nazkaJavora(k, ['#d8c27a', '#a98a40', '#6d5420'])),
  pagastan: (k) => {
    k.stonka([[70, 6], [74, 26], [84, 46]], [7, 6], ['#b8c27a', '#82904a', '#565f2c'])
    const obal = k.ziara(['#d3df86', '#98b04b', '#5d7428'])
    const ostne = (x: number, y: number, r: number): void => {
      for (const i of po(34)) {
        const [a, q] = [i * 2.39996, r * Math.sqrt((i + 0.6) / 34)]
        const T = premen(x + cos(a) * q, y + sin(a) * q * 0.98, 1, a)
        const L = 5 + (q / r) * 10
        k.p(hladka([T([-2, -3.4]), T([L, 0]), T([-2, 3.4])], true, 12), sin(a) + cos(a) < 0.3 ? '#e6edb0' : '#7c9340', 'stroke="#55692a" stroke-width="0.8"')
      }
    }
    k.kruh(88, 92, 52, obal)
    ostne(88, 92, 52)
    // Otvorená tobolka s jedným semenom
    k.p(hladka([[94, 84], [118, 66], [148, 78], [158, 112], [142, 144], [112, 146], [92, 122]], true), '#f4ecc9', 'stroke="#8fa04a" stroke-width="3"')
    k.kruh(127, 110, 31, '#3c1808').kruh(126, 109, 30, k.ziara(['#d9783a', '#8f3f14', '#4a1c08'], 0.34, 0.28, 0.8))
    for (const i of po(4)) k.c(`M${104 + i * 3} ${118 - i * 9}Q${124 + i * 2} ${104 - i * 7} ${148 - i * 2} ${116 - i * 6}`, '#5f260c', 1.2, 0.45)
    k.kruh(116, 96, 9, '#ffe3c0', 0.75, 5, -34).kruh(134, 128, 12, '#dcc3a0', 1, 7.5, -24)
    k.v(44, 162, -14, 1, () => void k.kruh(0, 0, 25, '#3c1808').kruh(-1, -1, 24, k.ziara(['#d9783a', '#8f3f14', '#4a1c08'], 0.34, 0.28, 0.8)).kruh(-9, -10, 7, '#ffe3c0', 0.75, 4, -34).kruh(4, 12, 11, '#dcc3a0', 1, 6))
  },
  smrek: (k) => {
    // Šiška visí a je dlhá; šupiny sú tenké.
    k.stonka([[40, 20], [96, 14], [170, 24]], [7, 5], HNEDA)
    ihlice(k, [[40, 20], [96, 14], [170, 24]], 40, TMAVOZELENA, () => [19, 1])
    k.stonka([[100, 16], [101, 30]], [6, 6], HNEDA)
    k.v(101, 28, 0, 1, () => siska(k, 56, 160, 17, ['#d9a468', '#a86c38', '#6a3c1c'], false))
  },
  borovica: (k) => {
    k.stonka([[100, 2], [98, 20], [98, 34]], [7, 7], HNEDA)
    k.v(98, 30, 4, 1, () => siska(k, 92, 128, 8, ['#c9a06c', '#8f6639', '#56371b'], true))
  },
}
export const PLOD = PLODY

// ── Kôra: výrez 200 × 200 na celú plochu ──
const ryha = (k: Kres, x: number, y: number, L: number, w: number, f: string, o = 1, kriv = 5): void => {
  const b = po(5).map((i): B => [x + kyv(x + i * 3, y) * kriv, y + (L * i) / 4])
  const s = [0, 0.8, 1, 0.7, 0].map((q) => q * w)
  k.p(hladka([...b.map(([p, q], i): B => [p - s[i]! / 2, q]), ...b.map(([p, q], i): B => [p + s[i]! / 2, q]).reverse()], true), f, o < 1 ? `opacity="${o}"` : '')
}
const podklad = (k: Kres, f: readonly string[]): void => void k.daj(`<rect width="200" height="200" fill="${k.prechod(f, 'x1="0" y1="0.2" x2="1" y2="0.5"')}"/>`)
export const KORA: Readonly<Record<IdStromu, Kresli>> = {
  dub: (k) => {
    // Hlboké pozdĺžne brázdy a medzi nimi hrubé rebrá
    podklad(k, ['#a08f78', '#7d6a54', '#4f4031'])
    for (const i of po(11)) for (const j of po(4)) {
      const [x, y] = [4 + i * 19.5 + kyv(i, j) * 6, -26 + j * 62 + kyv(i + j, 3) * 20]
      ryha(k, x, y, 74, 11, '#2c2019', 0.95, 7)
      ryha(k, x - 7.5, y + 3, 66, 4.5, '#c8b596', 0.75, 7)
      ryha(k, x + 8, y + 8, 50, 3, '#5d4a38', 0.7, 5)
    }
    for (const i of po(26)) k.c(`M${kyv(i) * 100 + 100} ${i * 8}q5 3 9 0`, '#3b2c20', 1.6, 0.6)
    for (const i of po(12)) k.kruh(100 + kyv(i, 8) * 96, 100 + kyv(i, 9) * 96, 6 + kyv(i) * 3, '#8fa35a', 0.34, 4)
  },
  buk: (k) => {
    // Hladká, striebristosivá
    podklad(k, ['#d3d5cf', '#aeb1aa', '#7c8079'])
    for (const i of po(14)) k.kruh(100 + kyv(i) * 96, 100 + kyv(i, 2) * 96, 20 + kyv(i, 3) * 11, i % 2 ? '#dfe2db' : '#9da297', 0.16, 11 + kyv(i, 4) * 6)
    for (const i of po(20)) k.c(`M${kyv(i, 5) * 90 + 80} ${6 + i * 10}q${14 + kyv(i) * 8} ${3 + kyv(i, 6) * 3} ${30 + kyv(i, 7) * 16} 0`, '#6f746c', 1.3, 0.45)
    for (const i of po(7)) k.kruh(100 + kyv(i, 11) * 90, 100 + kyv(i, 12) * 88, 6 + kyv(i, 13) * 2, '#b4c09a', 0.4, 5 + kyv(i, 14) * 2)
    // jazva po konári
    k.c('M62 96Q96 66 132 98', '#5e635c', 3, 0.7).c('M70 103Q96 82 124 104', '#5e635c', 2, 0.5).kruh(97, 112, 14, '#868b82', 0.9, 9).kruh(97, 113, 8, '#5b6058', 0.9, 5)
  },
  lipa: (k) => {
    // Plytké pozdĺžne brázdy, ploché rebrá sa spájajú do siete
    podklad(k, ['#a79d8c', '#857a6a', '#5b5145'])
    for (const i of po(15)) for (const j of po(5)) {
      const [x, y] = [i * 14.4 + (j % 2) * 7 + kyv(i, j + 5) * 3.6, -22 + j * 48 + kyv(i, j) * 17]
      const w = 3.6 + kyv(j, i) * 1.5
      k.p(hladka([[x - w, y + 26], [x + kyv(i, j) * 3, y - 6], [x + w, y + 24], [x + kyv(j, i + 2) * 3, y + 58]], true), '#40372d', 'opacity="0.85"')
      k.c(hladka([[x - 7, y + 28], [x - 2, y - 1]]), '#cfc5b2', 2.2, 0.65)
    }
  },
  breza: (k) => {
    podklad(k, ['#fbfaf6', '#e9e7e1', '#bdbab6'])
    for (const i of po(30)) k.c(`M${100 + kyv(i) * 92} ${4 + i * 6.6}l${12 + kyv(i, 2) * 9} ${kyv(i, 3)}`, i % 3 ? '#7f7a75' : '#37322f', i % 3 ? 1.6 : 3, 0.85)
    for (const i of po(12)) k.c(`M${100 + kyv(i, 7) * 90} ${8 + i * 16}q16 -3 34 1`, '#dcae8f', 1.4, 0.6)
    for (const [x, y, m] of [[56, 60, 1], [146, 128, 1.25], [40, 172, 0.8], [158, 24, 0.7]] as const) k.v(x, y, 0, m, () => {
      k.p(lomena([[-34, 2], [-16, -7], [-4, -22], [6, -8], [34, 0], [12, 7], [2, 21], [-8, 7]]), '#211d1b').c('M-22 1L-4 -12M6 4L22 0', '#6d655f', 2, 0.8)
    })
    for (const i of po(5)) k.p(`M${20 + i * 40} ${40 + kyv(i) * 30}q9 -4 17 1q-7 4 -17 -1`, '#ffffff', 'stroke="#cfc8c0" stroke-width="0.8"')
  },
  javor: (k) => {
    // Jemné husté pozdĺžne ryhy, neodlupuje sa
    podklad(k, ['#a59a90', '#82776d', '#584f48'])
    for (const i of po(30)) for (const j of po(4)) {
      const [x, y] = [i * 7 + kyv(i, j) * 2.4, -20 + j * 56 + kyv(i + 3, j) * 16]
      ryha(k, x, y, 62, 2.7, '#39312b', 0.85, 3)
      ryha(k, x - 2.6, y + 2, 56, 1.5, '#cfc5ba', 0.65, 3)
    }
  },
  pagastan: (k) => {
    // Popraskané platne, ktoré sa na okrajoch odlupujú
    podklad(k, ['#4a4039', '#3a312b', '#2a231e'])
    platne(k, 3, 6, 3.4, () => ['#b5a99c', '#8f8276', '#6d6156'], (x, y, i) => {
      k.c(`M${x - 18} ${y - 4 + kyv(i) * 3}l28 ${3 + kyv(i) * 2}M${x - 8} ${y + 6}l24 ${kyv(i, 2) * 3}`, '#5b4f45', 1.2, 0.6).c(`M${x + 21} ${y - 8}q4 6 1 14`, '#e2d9ce', 1.6, 0.5)
    })
  },
  smrek: (k) => {
    // Hrdzavohnedá, drobné okrúhle šupinky
    podklad(k, ['#a8745a', '#85543d', '#553226'])
    for (const j of po(14)) for (const i of po(13)) {
      const [x, y, r] = [i * 16.5 + (j % 2) * 8 + kyv(i, j) * 3.4, j * 15.5 + kyv(j, i) * 3, 8.4 + kyv(i + j, 4) * 2]
      k.kruh(x + 1.6, y + 2, r, '#3c2018', 0.75, r * 0.9).kruh(x, y, r, ['#c08a6c', '#a66e52', '#96604a', '#b58270'][(i * 3 + j) % 4]!, 1, r * 0.88).c(`M${x - r * 0.7} ${y - r * 0.3}Q${x - r * 0.2} ${y - r * 0.9} ${x + r * 0.5} ${y - r * 0.6}`, '#e3b79d', 1.4, 0.75)
    }
  },
  borovica: (k) => {
    // Veľké platne oddelené hlbokými brázdami, hore do oranžova
    podklad(k, ['#45291d', '#331c14', '#22110c'])
    platne(k, 3, 5, 6, (j) => (j < 2 ? ['#f2b070', '#d5854a', '#a3582c'] : ['#d9a480', '#b2765a', '#7d4c38']), (x, y, i) => {
      for (const q of po(4)) k.p(hladka(po(7).map((a): B => [x + cos(a * 0.9) * (17 - q * 4 + kyv(a + i, q) * 3), y + sin(a * 0.9) * (15 - q * 3.5 + kyv(a + q, i) * 3)]), true, 7), q % 2 ? '#8a4a2a' : '#ffd0a0', 'opacity="0.2"')
    })
  },
}
/** Platne kôry: popraskaná mriežka, v ktorej má každá platňa spoločné okraje so susedmi. */
function platne(k: Kres, stlpcov: number, radov: number, medzera: number, farba: (rad: number) => readonly string[], vnutri: (x: number, y: number, i: number) => void): void {
  const [w, h] = [200 / stlpcov, 200 / radov]
  const uzol = (i: number, j: number, posun: number): B => [(i + posun * 0.5) * w + kyv(i * 2 + posun, j) * w * 0.2, j * h + kyv(j * 3 + posun, i) * h * 0.2]
  // Mriežka je otočená na bok: platne sú vyššie než široké.
  k.daj('<g transform="matrix(0 1 1 0 0 0)">')
  for (const j of po(radov + 1)) for (const i of po(stlpcov + 2)) {
    const p = j % 2
    const rohy: readonly B[] = [uzol(i - 1, j, p), uzol(i - 1, j, 1 - p), uzol(i, j, p), uzol(i, j + 1, p), uzol(i - 1, j + 1, 1 - p), uzol(i - 1, j + 1, p)]
    const b = p ? [rohy[0]!, uzol(i, j, 0), rohy[2]!, rohy[3]!, uzol(i, j + 1, 0), rohy[5]!] : [rohy[0]!, uzol(i - 1, j, 1), rohy[2]!, rohy[3]!, uzol(i - 1, j + 1, 1), rohy[5]!]
    const [x, y] = [b.reduce((s, q) => s + q[0], 0) / 6, b.reduce((s, q) => s + q[1], 0) / 6]
    const maly = b.flatMap(([px, py], q): B[] => {
      const d = b[(q + 1) % 6]!
      const dnu = ([ax, ay]: B): B => [ax + ((x - ax) / (Math.hypot(x - ax, y - ay) || 1)) * medzera, ay + ((y - ay) / (Math.hypot(x - ax, y - ay) || 1)) * medzera]
      const m: B = [(px + d[0]) / 2 + kyv(q + i * 7, j) * 2.6, (py + d[1]) / 2 + kyv(q + j * 7, i) * 2.6]
      return [dnu([px, py]), dnu(m)]
    })
    k.p(hladka(maly.map(([a, c]): B => [a + 1.6, c + 2.2]), true, 9), '#140a06', 'opacity="0.6"').p(hladka(maly, true, 9), k.prechod(farba(j)))
    k.c(hladka(maly.slice(0, 3)), '#fff0dc', 1.6, 0.45)
    vnutri(x, y, i * 11 + j)
  }
  k.daj('</g>')
}

// ── Konárik do herbára, 300 × 400 ──
/** Dĺžka stopky: list sa kladie tak, aby stopka vyrastala z vetvičky. */
const STOPKA: Readonly<Record<IdStromu, number>> = { dub: 5, buk: 15, lipa: 57, breza: 53, javor: 60, pagastan: 70, smrek: 0, borovica: 0 }
const naVetve = (k: Kres, id: IdStromu, mieste: readonly (readonly [number, number, number, number])[], f?: F3): void => mieste.forEach(([x, y, u, m], i) => k.v(x + sin((u * PI) / 180) * STOPKA[id] * m, y - cos((u * PI) / 180) * STOPKA[id] * m, u, m, () => LISTY[id](k, i % 3 === 1 ? (f ?? TMAVOZELENA) : (f ?? ZELENA))))
const plodik = (k: Kres, id: IdStromu, x: number, y: number, u: number, m: number): void => void k.v(x, y, u, m, () => k.v(-100, -10, 0, 1, () => PLODY[id](k)))
export const KONARIK: Readonly<Record<IdStromu, Kresli>> = {
  dub: (k) => {
    konar(k, [[150, 386], [140, 280], [156, 170], [148, 110]], 10)
    naVetve(k, 'dub', [[146, 320, -74, 0.86], [146, 270, 66, 0.9], [150, 214, -62, 0.9], [156, 168, 52, 0.86], [150, 118, -36, 0.84], [149, 112, 8, 0.72]])
    plodik(k, 'dub', 190, 292, -6, 0.62)
  },
  buk: (k) => {
    // Listy striedavo vľavo a vpravo
    konar(k, [[150, 386], [140, 300], [158, 210], [147, 130], [150, 108]], 8)
    naVetve(k, 'buk', [[146, 330, -66, 0.84], [146, 284, 62, 0.86], [154, 232, -58, 0.84], [156, 186, 56, 0.82], [150, 146, -48, 0.72], [149, 112, 14, 0.62]])
    plodik(k, 'buk', 224, 306, 0, 0.5)
  },
  lipa: (k) => {
    konar(k, [[150, 386], [142, 290], [158, 190], [150, 120]], 8)
    naVetve(k, 'lipa', [[144, 318, -66, 0.74], [146, 274, 62, 0.76], [155, 226, -54, 0.72], [158, 188, 48, 0.7], [150, 124, -8, 0.6]])
    plodik(k, 'lipa', 232, 290, -8, 0.56)
  },
  breza: (k) => {
    konar(k, [[150, 386], [142, 290], [158, 190], [148, 110]], 6)
    naVetve(k, 'breza', [[146, 340, -62, 0.68], [143, 302, 60, 0.7], [147, 258, -58, 0.68], [155, 218, 56, 0.68], [157, 180, -50, 0.66], [152, 144, 38, 0.62], [148, 112, -8, 0.58]])
    plodik(k, 'breza', 242, 300, 0, 0.5)
  },
  javor: (k) => {
    // Listy po dvoch oproti sebe
    konar(k, [[150, 386], [146, 290], [152, 180], [150, 110]], 9)
    naVetve(k, 'javor', [[147, 306, -58, 0.68], [148, 306, 58, 0.68], [151, 196, -50, 0.66], [152, 196, 50, 0.66], [150, 112, 0, 0.58]])
    plodik(k, 'javor', 218, 340, 6, 0.5)
  },
  pagastan: (k) => {
    konar(k, [[150, 386], [146, 300], [150, 220]], 12)
    naVetve(k, 'pagastan', [[147, 312, -52, 0.78], [148, 312, 52, 0.78], [150, 222, 0, 0.9]])
    plodik(k, 'pagastan', 234, 316, 0, 0.48)
  },
  smrek: (k) => {
    konar(k, [[150, 386], [148, 240], [150, 40]], 9)
    for (const [y, L] of [[330, 110], [270, 104], [212, 88], [156, 68], [104, 46]] as const) for (const z of [-1, 1]) ihlice(k, [[149, y], [149 + z * L * 0.55, y - L * 0.34], [149 + z * L, y - L * 0.52]], Math.round(L / 2.1), TMAVOZELENA, () => [15, 1])
    ihlice(k, [[150, 360], [148, 220], [150, 32]], 96, TMAVOZELENA, () => [15, 1])
    k.v(236, 276, 0, 0.62, () => siska(k, 56, 160, 17, ['#d9a468', '#a86c38', '#6a3c1c'], false))
  },
  borovica: (k) => {
    konar(k, [[150, 386], [142, 280], [152, 160], [150, 90]], 11)
    ihlice(k, [[145, 330], [142, 270], [152, 160], [150, 86]], 26, SIVA, (i) => [70 + kyv(i) * 5, 2])
    konar(k, [[146, 322], [178, 286], [206, 262]], 7)
    ihlice(k, [[168, 298], [190, 274], [208, 258]], 8, SIVA, () => [56, 2])
    k.v(96, 300, 8, 0.66, () => siska(k, 92, 128, 8, ['#c9a06c', '#8f6639', '#56371b'], true))
  },
}
/** Koľko ihlíc rastie spolu a koľko lístkov má zložený list; stráži skúška. */
export const IHLIC = { smrek: 1, borovica: 2 } as const
