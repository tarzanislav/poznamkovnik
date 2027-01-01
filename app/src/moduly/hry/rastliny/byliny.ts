// SPDX-License-Identifier: MPL-2.0
// Kvety a byliny kreslené v kóde na ploche 300 × 400, zem je pri y = 386. Kresba učí tvar: počet lupienkov, postavenie a okraj
// listov sú podľa skutočnej rastliny a strážia ich počty v skúške (`POCTY`). Kto kresbu mení, nech ich nepokazí.

import { type B, type F3, HNEDA, hladka, Kres, kyv, min, perove, po, premen, PI, PROFIL, rovny, sin, cos, SIVOZELENA, TMAVOZELENA, ZELENA, zubkaty } from './kresba'

const ZEM = 386
type Kresli = (k: Kres) => void

/** Listy z jedného miesta pri zemi (prízemná ružica). */
const ruzica = (k: Kres, uhly: readonly number[], list: (i: number) => void, x = 150, y = ZEM): void => uhly.forEach((u, i) => k.v(x, y, u, 1, () => list(i)))

// ── Púpava ──
/** Laloky púpavy smerujú späť k zemi, koncový je najväčší. */
function listPupavy(k: Kres, L: number, f: F3): void {
  const s: B[] = [[0, 2.5], [0.12, 3.5], [0.17, 12], [0.27, 4], [0.3, 17], [0.42, 5.5], [0.45, 22], [0.58, 7], [0.61, 25], [0.75, 10], [0.79, 21], [0.9, 12], [1, 0]]
  k.list({ b: [[0, 0], [5, -L * 0.5], [-2, -L]], strana: s, ostre: true, f, zily: [[0.24, 0.17, 9], [0.38, 0.31, 13], [0.53, 0.46, 17], [0.69, 0.62, 19]], farbaZil: '#dfe8b8' })
}
const ZLTA: F3 = ['#fff06a', '#fbc81f', '#dd8b05']
function uborPupavy(k: Kres, x: number, y: number, r: number): void {
  k.v(x, y, 0, [1, 0.72], () => {
    for (const i of po(9)) k.lupen(0, r * 0.25, 20 + i * 17.5, r * 0.2, r * 0.95, 9, '#6f9a45', 'spic')
    for (const [n, kam, f, w] of [[30, 1, ZLTA[2], 8.5], [28, 0.94, ZLTA[1], 8], [22, 0.72, '#ffd83c', 7.5], [16, 0.5, ZLTA[0], 6.5], [9, 0.28, '#fff59a', 5]] as const) for (const i of po(n)) k.lupen(0, 0, (i * 360) / n + kyv(i, n) * 4 + n, r * 0.06, r * (kam + kyv(i, n + 1) * 0.04), w, f, 'zub', '#c97a02')
  })
}
const pupava: Kresli = (k) => {
  ruzica(k, [-96, 97, -78, 80, -60, 63, -38, 40], (i) => listPupavy(k, [118, 116, 132, 128, 120, 124, 96, 92][i]!, i < 4 ? TMAVOZELENA : ZELENA))
  const f: F3 = ['#dfe6ae', '#a9bf6e', '#7a7f45']
  k.stonka([[148, ZEM], [136, 290], [112, 168]], [7, 6], f).stonka([[152, ZEM], [164, 300], [176, 236]], [7, 6], f).stonka([[155, ZEM], [190, 270], [214, 128]], [6.5, 5.5], f)
  uborPupavy(k, 112, 150, 52)
  uborPupavy(k, 178, 226, 38)
  // Odkvitnutá hlávka: nažky s páperím
  k.kruh(216, 92, 47, k.ziara(['#ffffff', '#eef4f2', '#c9d8d6'], 0.35, 0.3, 0.75), 0.5)
  for (const i of po(54)) {
    const [a, q] = [i * 2.39996, 17 + Math.sqrt((i + 0.5) / 54) * 30]
    const T = premen(216, 92, 1, a)
    k.c(hladka([T([6, 0]), T([q, 0])]), '#9a8f78', 0.7, 0.7)
    for (const z of [-0.9, -0.45, 0, 0.45, 0.9]) k.c(hladka([T([q, 0]), T([q + 7 * cos(z), 7 * sin(z)])]), '#ffffff', 0.9, 0.95)
  }
  k.kruh(216, 92, 7, '#8d6a3c').kruh(214, 90, 4.5, '#c09a62')
}

// ── Úbory s bielymi jazykovými kvetmi ──
function biely(k: Kres, x: number, y: number, r: number, n: number, sirka: number, terc: number, sklon: number, u = 0, ruzove = false): void {
  k.v(x, y, u, [1, sklon], () => {
    const f = k.prechod(['#ffffff', '#f4f6fb', '#d3dbe8'])
    const spod = k.prechod(['#eef1f8', '#cbd4e4'])
    for (const i of po(n)) k.lupen(0, 1.5, (i * 360) / n + 180 / n + kyv(i) * 2, r * terc * 0.7, r * (0.96 + kyv(i, 2) * 0.03), sirka, ruzove && i % 3 === 0 ? '#f2b6c8' : spod, 'gula', '#9faec6')
    for (const i of po(n)) k.lupen(0, 0, (i * 360) / n + kyv(i, 3) * 2.5, r * terc * 0.7, r * (0.97 + kyv(i, 4) * 0.04), sirka, f, 'gula', '#a8b4ca')
    k.terc(0, 0, r * terc, r * terc, ZLTA, 70)
  })
}
const sedmokraska: Kresli = (k) => {
  const P = PROFIL.lopatka
  ruzica(k, [-88, 90, -66, 68, -45, 46, -20, 22], (i) => {
    const L = [104, 102, 112, 110, 96, 98, 78, 80][i]!
    k.list({ b: [[0, 0], [3, -L * 0.5], [0, -L]], strana: zubkaty(P, 24, 6, 0.14), f: i < 4 ? TMAVOZELENA : ZELENA, zily: perove(P, 22, 4, 0.5, 0.96) })
  })
  const f: F3 = ['#cfe09a', '#93b25b', '#5d7a3c']
  k.stonka([[146, ZEM], [128, 280], [98, 168]], [5, 4.4], f).stonka([[150, ZEM], [156, 250], [168, 102]], [5, 4.4], f).stonka([[154, ZEM], [190, 300], [222, 226]], [5, 4.2], f)
  biely(k, 98, 158, 50, 34, 8, 0.31, 0.82, -14)
  biely(k, 169, 92, 56, 36, 8.4, 0.31, 0.9, 6)
  biely(k, 224, 218, 42, 32, 7.6, 0.33, 0.66, 20, true)
}
const margareta: Kresli = (k) => {
  const f: F3 = ['#b9d58a', '#7fa54e', '#4a6f35']
  const listok = (x: number, y: number, u: number, L: number, w: number): void => void k.v(x, y, u, 1, () => k.list({ b: [[0, 0], [2, -L / 2], [-3, -L]], strana: zubkaty(PROFIL.kopija, w, 7, 0.34, 0.6).map(([t, q]): B => [t, t < 0.1 ? 5 : q]), ostre: true, f: TMAVOZELENA, zily: perove(PROFIL.kopija, w, 5) }))
  ruzica(k, [-82, 84, -56, 58], (i) => k.list({ b: [[0, 0], [2, -45], [0, -92]], strana: zubkaty(PROFIL.lopatka, 19, 6, 0.3), f: TMAVOZELENA, zily: perove(PROFIL.lopatka, 18, 4, 0.5, 0.95), stopka: i < 2 ? 0 : 0.1 }))
  listok(142, 318, -52, 64, 9)
  listok(160, 300, 54, 62, 9)
  listok(134, 250, -40, 54, 8)
  listok(176, 236, 46, 50, 7.5)
  k.stonka([[147, ZEM], [138, 260], [108, 112]], [6, 4], f).stonka([[153, ZEM], [170, 260], [200, 172]], [5.6, 4], f)
  listok(126, 196, -34, 42, 6.5)
  biely(k, 106, 98, 76, 21, 19, 0.3, 0.9, -8)
  biely(k, 204, 166, 62, 21, 15.5, 0.3, 0.7, 14)
}
const rumancek: Kresli = (k) => {
  const f: F3 = ['#c6dc93', '#8fb25c', '#567a3a']
  /** List delený na nite. */
  const nite = (x: number, y: number, u: number, L: number): void => {
    k.v(x, y, u, 1, () => {
      k.c(`M0 0Q3 ${-L / 2} 0 ${-L}`, '#4f7d38', 2)
      for (const i of po(7)) for (const z of [-1, 1]) {
        const [t, q] = [0.14 + i * 0.125, (1 - Math.abs(i - 2.6) / 6) * L * 0.34]
        const T = premen(0, -L * t, 1, z > 0 ? -0.75 : PI + 0.75)
        k.c(hladka([T([0, 0]), T([q, 0])]), '#5f9142', 1.7)
        for (const j of [0.38, 0.66]) for (const s of [-1, 1]) k.c(hladka([T([q * j, 0]), T([q * (j + 0.3), s * q * 0.26])]), '#76a84f', 1.4)
      }
    })
  }
  nite(150, 374, -66, 92)
  nite(150, 370, 68, 92)
  nite(150, 320, -48, 88)
  nite(151, 312, 52, 86)
  nite(143, 254, -44, 74)
  nite(186, 246, 50, 62)
  k.stonka([[150, ZEM], [150, 300], [140, 220], [146, 90]], [5.5, 3.4], f).stonka([[150, 300], [190, 236], [216, 160]], [4.4, 3], f).stonka([[142, 250], [108, 200], [80, 152]], [4, 3], f).stonka([[202, 196], [226, 212], [252, 226]], [3, 2.6], f)
  const hlavicka = (x: number, y: number, r: number, u: number): void => {
    // Biele kvety sa ohýbajú nadol, žltý terč je vypuklý kužeľ.
    k.v(x, y, u, 1, () => {
      const b = k.prechod(['#ffffff', '#f1f4fa', '#cdd7e6'], 'x1="0" y1="0" x2="0" y2="1"')
      for (const i of [0, 12, 1, 11, 2, 10, 3, 9, 4, 8, 5, 7, 6]) {
        const a = ((i - 6) / 6) * 1.25
        k.v(a * r * 0.34, 2, 90 - a * 52, [1, 1], () => k.lupen(0, 0, 0, r * 0.12, r * (1.02 - Math.abs(a) * 0.1), 11, b, 'gula', '#9dabc4'))
      }
      k.p(hladka([[-r * 0.36, 4], [-r * 0.3, -r * 0.24], [0, -r * 0.62], [r * 0.3, -r * 0.24], [r * 0.36, 4], [0, r * 0.2]], true), k.ziara([ZLTA[0], ZLTA[1], ZLTA[2]], 0.34, 0.24, 0.85))
      for (const i of po(26)) k.kruh(Math.sin(i * 2.4) * r * 0.3 * (0.35 + (i % 9) / 14), -r * 0.5 + (i / 26) * r * 0.62, 1.7, i % 2 ? '#fff6a0' : '#d98e08', 0.8)
    })
  }
  hlavicka(80, 146, 34, -12)
  hlavicka(147, 82, 42, 2)
  hlavicka(218, 154, 37, 10)
  hlavicka(254, 228, 25, 18)
}

// ── Mak ──
const CERVENA: F3 = ['#ff6a4a', '#e02a20', '#9c100f']
const mak: Kresli = (k) => {
  const f: F3 = ['#b5cf86', '#7da155', '#4c7038']
  const chlpky = (b: readonly B[]): void => b.forEach(([x, y], i) => k.c(`M${x} ${y}l${i % 2 ? 7 : -7} -2.500`, '#6d8a4c', 0.9, 0.9))
  const list = (x: number, y: number, u: number, L: number): void => void k.v(x, y, u, 1, () => {
    const s: B[] = [[0, 3], [0.16, 4], [0.27, 20], [0.3, 6], [0.44, 26], [0.47, 7], [0.62, 23], [0.65, 6.5], [0.79, 15], [0.82, 6], [1, 0]]
    k.list({ b: [[0, 0], [3, -L / 2], [-2, -L]], strana: s, ostre: true, f: SIVOZELENA, zily: [[0.16, 0.27, 16], [0.32, 0.44, 21], [0.5, 0.62, 18], [0.69, 0.79, 11]] })
  })
  list(150, 384, -70, 118)
  list(152, 384, 72, 116)
  list(146, 372, -42, 108)
  list(158, 372, 44, 104)
  list(142, 296, -50, 62)
  k.stonka([[148, ZEM], [138, 270], [128, 142]], [5.4, 3.8], f).stonka([[152, ZEM], [174, 290], [204, 212], [226, 168], [246, 172], [250, 196]], [5, 3], f).stonka([[154, ZEM], [196, 330], [224, 264]], [4.6, 3.6], f)
  chlpky([[142, 320], [138, 290], [136, 262], [134, 236], [132, 210], [131, 186], [172, 300], [184, 268], [196, 238], [208, 208], [180, 346], [200, 318], [212, 290]])
  // Púčik visí a je chlpatý.
  k.v(250, 214, 8, 1, () => {
    k.p(hladka([[0, -20], [13, -8], [13, 10], [0, 25], [-13, 10], [-13, -8]], true), k.ziara(['#c4dc93', '#86a95a', '#507239']))
    k.c('M0 -20C4 -4 3 12 0 25', '#4c6d36', 1.2, 0.8)
    for (const i of po(12)) k.c(`M${kyv(i) * 11} ${-12 + i * 2.8}l${kyv(i) > 0 ? 6 : -6} -2`, '#e0ebc4', 1)
  })
  // Makovica s plochým terčom
  k.v(224, 262, 4, 1, () => {
    k.p(hladka([[-5, 4], [-14, -14], [-14, -32], [14, -32], [14, -14], [5, 4]], true), k.prechod(['#c6d6a0', '#8fab71', '#5a7a4a']))
    for (const x of [-8, -3, 3, 8]) k.c(`M${x * 0.5} 2Q${x * 1.3} -14 ${x} -32`, '#587748', 0.9, 0.6)
    k.kruh(0, -35, 18, '#5f7d4d', 1, 6).kruh(0, -37, 17, '#a9bf84', 1, 5)
    for (const i of po(10)) k.c(`M0 -37L${cos((i * PI) / 5) * 15} ${-37 + sin((i * PI) / 5) * 4.4}`, '#4a3b46', 1.2, 0.8)
  })
  // Štyri lupienky: dva vonkajšie a dva vnútorné
  const lupen = (u: number, m: number): void => void k.v(126, 116, u, m, () => {
    k.p(hladka([[0, 8], [-34, -4], [-66, -36], [-62, -70], [-30, -84], [-6, -80], [18, -86], [50, -76], [66, -44], [36, -6]], true), k.ziara(['#ff8262', CERVENA[0], CERVENA[1], '#b81613'], 0.42, 0.24, 0.85), 'stroke="#8f0d0d" stroke-width="0.8" stroke-opacity="0.5"')
    for (const i of po(11)) k.c(`M${(i - 5) * 2.2} -8Q${(i - 5) * 7} -38 ${(i - 5) * 11} ${-76 + Math.abs(i - 5) * 4}`, i % 2 ? '#a81413' : '#ffb09a', 1, 0.34)
    k.p(hladka([[0, 4], [-15, -10], [-12, -30], [0, -25], [12, -30], [15, -10]], true), '#2a0f16', 'opacity="0.88"')
  })
  lupen(-88, 0.92)
  lupen(92, 0.92)
  lupen(2, 0.98)
  lupen(180, 0.86)
  for (const i of po(44)) {
    const [a, q] = [i * 2.39996, 17 + (i % 5) * 3.4]
    k.c(`M126 116L${126 + cos(a) * q} ${116 + sin(a) * q}`, '#2b1622', 1).kruh(126 + cos(a) * q, 116 + sin(a) * q, 2.4, i % 4 ? '#1f1420' : '#5d4a63', 1, 1.6)
  }
  k.kruh(126, 116, 13, '#56713f').kruh(125, 114.5, 12, k.ziara(['#d5e3a7', '#9db877', '#66844b']))
  for (const i of po(10)) k.c(`M126 115L${126 + cos((i * PI) / 5) * 10} ${115 + sin((i * PI) / 5) * 10}`, '#3c2c3a', 1.5, 0.85)
}

// ── Snežienka: tri dlhé biele okvetné lístky, tri krátke so zelenou škvrnou, dva listy ──
const snezienka: Kresli = (k) => {
  const f: F3 = ['#b6d3a4', '#7ea37e', '#4b7360']
  const jedna = (x: number, m: number, z: 1 | -1): void => void k.v(x, ZEM, 0, [m * z, m], () => {
    k.list({ b: [[-6, 0], [-22, -90], [-50, -176]], strana: rovny((t) => (t < 0.9 ? 1 : 1 - ((t - 0.9) / 0.1) ** 2), 7.5, 14), f, pozdlzne: 1 })
    k.list({ b: [[8, 0], [22, -84], [20, -190]], strana: rovny((t) => (t < 0.9 ? 1 : 1 - ((t - 0.9) / 0.1) ** 2), 7.5, 14), f, pozdlzne: 1 })
    k.stonka([[0, 0], [2, -120], [6, -238]], [5.4, 4], f)
    // Toulec, z ktorého visí kvet na tenkej stopke
    k.p(hladka([[3, -232], [2, -262], [18, -286], [14, -262], [9, -236]], true), k.prechod(['#dcebc4', '#9dbd84', '#6c9163']))
    k.c(hladka([[10, -262], [26, -278], [40, -270], [44, -252]]), '#7d9f62', 2.4)
    k.kruh(44, -244, 7, k.ziara(['#b7d67c', '#6f9f4b', '#45722f']), 1, 9.5)
    const biela = k.prechod(['#ffffff', '#f6faff', '#cfdbe9'])
    const lupen = (u: number, w: number, L: number): void => void k.v(44, -236, u, 1, () => {
      k.p(hladka([[0, 0], [-w * 0.55, L * 0.22], [-w, L * 0.62], [-w * 0.55, L * 0.93], [0, L], [w * 0.55, L * 0.93], [w, L * 0.62], [w * 0.55, L * 0.22]], true), biela, 'stroke="#93a8bf" stroke-width="0.9" stroke-opacity="0.7"')
      for (const i of [-2, -1, 0, 1, 2]) k.c(`M${i * 1.5} 8Q${i * w * 0.42} ${L * 0.5} ${i * w * 0.26} ${L * 0.9}`, '#a9bdd2', 0.8, 0.5)
    })
    // Vzadu tretí vonkajší, pred ním vnútorné: kratšie, na konci so zárezom a zelenou škvrnou v tvare obráteného V.
    lupen(4, 15, 56)
    for (const u of [-20, 20, 0]) k.v(44, -236, u, 1, () => {
      k.p(hladka([[-3, 2], [-10, 16], [-11, 33], [-7, 39], [0, 34], [7, 39], [11, 33], [10, 16], [3, 2]], true), '#fbfdfa', 'stroke="#8ba58c" stroke-width="1"')
      k.c('M-7 34Q-5 26 0 25Q5 26 7 34', '#4e9a3e', 4.2)
    })
    lupen(50, 14, 60)
    lupen(-48, 14, 60)
  })
  jedna(196, 0.82, 1)
  jedna(104, 1.1, 1)
}

// ── Pľúcnik: ružové aj modrofialové lievikovité kvety, listy s bielymi škvrnami ──
function kvetLieviku(k: Kres, x: number, y: number, u: number, m: number, f: F3): void {
  k.v(x, y, u, m, () => {
    k.p(hladka([[-7, 0], [-8, -14], [8, -14], [7, 0]], true), k.prechod(['#94a86a', '#6d7f4c', '#5c4a52']))
    k.p(hladka([[-5, -10], [-6, -26], [-15, -38], [15, -38], [6, -26], [5, -10]], true), k.prechod(f))
    for (const i of po(5)) k.lupen(0, -38, 180 + (i * 180) / 4, 0, 15, 14, k.ziara([f[0], f[1], f[2]], 0.5, 0.2), 'gula', f[2])
    for (const i of po(5)) k.lupen(0, -38, i * 72 - 54, 0, 13, 13, f[i % 2]!, 'gula', f[2])
    k.kruh(0, -38, 4, f[2], 0.8, 3)
  })
}
const plucnik: Kresli = (k) => {
  const f: F3 = ['#a8c879', '#6c9650', '#3b6334']
  const list = (x: number, y: number, u: number, L: number, w: number, skvrny = true, stopka = 0): void => void k.v(x, y, u, 1, () => {
    const s = rovny(PROFIL.vajce, w, 10).map(([t, q]): B => [t, t < 0.05 && stopka ? w * 0.42 : q])
    k.list({ b: [[0, 0], [5, -L / 2], [-2, -L]], strana: s, f, zily: perove(PROFIL.vajce, w, 5), stopka })
    if (skvrny) for (const i of po(13)) k.kruh((i % 2 ? 1 : -1) * (0.2 + Math.abs(kyv(i)) * 0.5) * w * sin(PI * (0.14 + i * 0.056) ** 0.7), -L * (0.12 + i * 0.058), 3.4 + kyv(i, 5) * 1.3, '#e9f2da', 0.88, 2.8 + kyv(i, 6))
  })
  list(140, 372, -74, 112, 34, true, 0.14)
  list(160, 372, 76, 110, 33, true, 0.14)
  list(146, 378, -38, 104, 32, true, 0.12)
  k.stonka([[150, ZEM], [152, 280], [146, 190], [150, 130]], [7.5, 5], f)
  list(150, 318, 52, 88, 23)
  list(148, 282, -50, 84, 22)
  list(147, 232, 48, 70, 18)
  list(146, 200, -46, 62, 16, false)
  k.stonka([[148, 168], [124, 146], [102, 138]], [4, 3], f).stonka([[150, 150], [180, 130], [204, 130]], [4, 3], f)
  const [r, m, fi]: F3[] = [['#ffc3d8', '#ee7ba6', '#b53f74'], ['#a9b4ff', '#6169d8', '#36369c'], ['#dcb0f2', '#a869cf', '#6b3697']] as F3[] as [F3, F3, F3]
  kvetLieviku(k, 90, 142, -52, 0.96, m!)
  kvetLieviku(k, 112, 136, -18, 1, m!)
  kvetLieviku(k, 212, 138, 54, 0.94, r!)
  kvetLieviku(k, 192, 126, 20, 1, fi!)
  kvetLieviku(k, 138, 122, -24, 1.02, fi!)
  kvetLieviku(k, 164, 124, 16, 1.08, r!)
  kvetLieviku(k, 150, 110, -4, 1.1, m!)
}

// ── Prvosienka: päť žltých cípov, nafúknutý bledý kalich, kvety ovísajú na jednu stranu ──
const prvosienka: Kresli = (k) => {
  ruzica(k, [-86, 88, -62, 64, -36, 38], (i) => {
    const L = [122, 120, 130, 126, 112, 114][i]!
    k.list({ b: [[0, 0], [5, -L / 2], [-1, -L]], strana: zubkaty((t) => 0.13 + 0.87 * PROFIL.obvajce(min(1, 0.12 + t * 0.88)) * (t < 0.36 ? t / 0.36 : 1), 27, 13, 0.09).map(([t, q]): B => [t, t === 0 ? 4 : t === 1 ? 0 : q]), ostre: true, f: i < 2 ? TMAVOZELENA : ZELENA, zily: perove(PROFIL.lopatka, 19, 7, 0.34, 0.9) })
  })
  const f: F3 = ['#d7e6ab', '#a3bf74', '#6b8a4b']
  k.stonka([[150, ZEM], [154, 260], [148, 128]], [7, 5.6], f)
  const kvet = (x: number, y: number, u: number, m: number): void => {
    k.c(hladka([[148, 128], [(148 + x) / 2, min(118, y - 22)], [x, y]]), '#8fae64', 3)
    k.v(x, y, u, m, () => {
      k.p(hladka([[-5, 0], [-12, 16], [-11, 36], [-12, 46], [-6, 41], [0, 48], [6, 41], [12, 46], [11, 36], [12, 16], [5, 0]], true), k.prechod(['#f2f6d2', '#cfdf9e', '#9db66d']))
      for (const q of [-6, 0, 6]) k.c(`M${q * 0.6} 4Q${q * 1.5} 22 ${q} 42`, '#8ba65c', 1.2, 0.8)
      k.v(0, 52, 0, [1, 0.62], () => {
        for (const i of po(5)) k.lupen(0, 0, i * 72 + 90, 2, 26, 24, k.ziara(['#fff28a', '#ffd52b', '#eda80c'], 0.5, 0.3), 'srdce', '#c88305')
        for (const i of po(5)) k.lupen(0, 0, i * 72 + 90, 3, 11, 7, '#ef8a14', 'spic')
        k.kruh(0, 0, 4, '#c06a08')
      })
    })
  }
  kvet(92, 126, 34, 0.96)
  kvet(206, 132, -30, 0.92)
  kvet(116, 108, 16, 1)
  kvet(186, 112, -14, 1)
  kvet(138, 136, 8, 1.04)
  kvet(164, 134, -4, 1.06)
  k.kruh(148, 126, 7, '#8fae64')
}

// ── Konvalinka: dva široké listy so žilami popri sebe, visiace zvončeky so šiestimi cípmi ──
const konvalinka: Kresli = (k) => {
  const f: F3 = ['#a8d06f', '#5f9f45', '#2c652f']
  k.list({ b: [[138, ZEM], [92, 250], [92, 76]], strana: rovny(PROFIL.elipsa, 40, 12), f, pozdlzne: 5 })
  const S: readonly B[] = [[152, ZEM], [170, 250], [196, 128], [232, 92], [262, 104]]
  k.stonka(S, [6, 3], ['#cfe596', '#8fbb58', '#5a8538'])
  const mieste: readonly (readonly [number, number, number])[] = [[176, 226, 1.02], [181, 200, 1.04], [189, 172, 1.04], [198, 146, 1], [211, 122, 0.95], [228, 108, 0.88], [245, 106, 0.76], [260, 112, 0.6]]
  for (const [x, y, m] of mieste) {
    k.c(hladka([[x - 3, y - 10], [x + 12 * m, y - 16], [x + 20 * m, y - 4]]), '#8fbb58', 1.9)
    k.v(x + 20 * m, y - 5, -6, m, () => {
      k.p(hladka([[0, 0], [-10, 4], [-14, 15], [-13, 24], [-17, 30], [-9, 28], [-6, 32], [0, 27], [6, 32], [9, 28], [17, 30], [13, 24], [14, 15], [10, 4]], true), k.ziara(['#ffffff', '#fbfdff', '#d6e1ee', '#b4c4d8'], 0.36, 0.24, 0.86), 'stroke="#8fa4bd" stroke-width="0.9" stroke-opacity="0.8"')
      k.c('M-7 8Q-9 15 -8 22', '#ffffff', 2.6, 0.9).c('M4 4Q7 14 5 25', '#a9bbd0', 0.9, 0.7)
    })
  }
  k.list({ b: [[160, ZEM], [136, 262], [156, 92]], strana: rovny(PROFIL.elipsa, 36, 12), f: ['#bfe07e', '#73b04c', '#387536'], pozdlzne: 5 })
  k.p(hladka([[136, ZEM], [140, 340], [150, 322], [160, 340], [163, ZEM]], true), k.prechod(['#e6dfc0', '#b6a877', '#8b6f58']))
}

// ── Pŕhľava: listy po dvoch oproti sebe, hrubo pílkovité, drobné kvety visia v strapcoch ──
const prhlava: Kresli = (k) => {
  const f: F3 = ['#8fbf5c', '#4f8a3d', '#295a2c']
  const list = (x: number, y: number, u: number, L: number, w: number): void => void k.v(x, y, u, 1, () => {
    const s = zubkaty(PROFIL.vajce, w, 9, 0.26, 0.85).map(([t, q]): B => [t, t === 0 ? w * 0.5 : q])
    k.list({ b: [[0, -8], [4, -L / 2], [-1, -L]], strana: s, ostre: true, f, zily: perove(PROFIL.vajce, w, 5), stopka: 0.12 })
    for (const i of po(9)) k.c(`M${kyv(i) * w * 0.6} ${-L * (0.2 + i * 0.07)}l3 -4`, '#eef5dd', 0.8, 0.8)
  })
  const strapec = (x: number, y: number, z: 1 | -1, L: number): void => {
    for (const j of [0, 1]) {
      const b = (t: number): B => [x + z * (8 + t * (22 + j * 13)), y - 4 + t * L * (1 - j * 0.24)]
      k.c(hladka([0, 0.25, 0.5, 0.75, 1].map(b)), '#8fa35c', 1.3)
      for (const i of po(15)) k.kruh(b(i / 14)[0] + kyv(i, j) * 3.4, b(i / 14)[1] + kyv(i, j + 3), 2.3, ['#c3cf86', '#9fb266', '#dbe2aa'][i % 3]!)
    }
  }
  const uzly = [[334, 96, 33], [270, 92, 31], [208, 80, 27], [152, 62, 20], [108, 42, 13]] as const
  k.stonka([[150, ZEM], [151, 240], [150, 82]], [8, 4], ['#b7cf86', '#7e9c58', '#5f5a44'])
  for (const y of po(16)) k.c(`M${y % 2 ? 153 : 147} ${370 - y * 17}l${y % 2 ? 6 : -6} -3`, '#dfe9c4', 0.9)
  for (const [i, [y, L, w]] of uzly.entries()) {
    list(148, y, -62 + i * 4, L, w)
    list(152, y, 62 - i * 4, L, w)
    if (i > 0 && i < 4) {
      strapec(150, y, -1, 42 - i * 5)
      strapec(150, y, 1, 42 - i * 5)
    }
  }
  list(150, 86, -14, 30, 9)
  list(150, 86, 16, 28, 9)
}

// ── Skorocel kopijovitý: dlhé listy so žilami popri sebe, tmavý klas s vencom bielych tyčiniek ──
const skorocel: Kresli = (k) => {
  ruzica(k, [-74, 76, -52, 54, -30, 32, -10], (i) => {
    const L = [150, 148, 176, 172, 190, 184, 168][i]!
    k.list({ b: [[0, 0], [7, -L * 0.5], [-3, -L]], strana: rovny(PROFIL.kopija, 14.5, 12).map(([t, q]): B => [t, Math.max(q, t < 0.5 ? 3.4 : 0)]), f: i < 2 ? TMAVOZELENA : ZELENA, pozdlzne: 2 })
  })
  const f: F3 = ['#bcd186', '#839f55', '#52703a']
  const klas = (x: number, y: number, u: number, m: number): void => void k.v(x, y, u, m, () => {
    k.p(hladka([[-9, 8], [-12, -10], [-9, -34], [0, -48], [9, -34], [12, -10], [9, 8]], true), k.prechod(['#a8825a', '#6b4a33', '#3a251b']))
    for (const i of po(40)) k.kruh(Math.sin(i * 2.4) * 9 * (1 - i / 78), 5 - i * 1.2, 2.2, i % 2 ? '#8d6a4a' : '#4a3123', 0.95, 1.7)
    for (const i of po(18)) {
      const a = (i / 18) * PI * 2
      const [px, py] = [cos(a) * 20, -12 + sin(a) * 6 + kyv(i) * 4]
      k.c(`M${cos(a) * 9} ${-12 + sin(a) * 4}L${px} ${py}`, '#eee6cf', 0.9, 0.95).kruh(px, py, 2.7, '#fff8de', 1, 2)
    }
  })
  k.stonka([[145, ZEM], [132, 250], [104, 118]], [4.4, 3.4], f).stonka([[151, ZEM], [160, 220], [158, 70]], [4.4, 3.4], f).stonka([[156, ZEM], [194, 260], [222, 158]], [4.2, 3.4], f)
  klas(102, 112, -13, 1)
  klas(158, 64, 0, 1.1)
  klas(224, 152, 15, 0.92)
}

// ── Ďatelina: list z troch lístkov so svetlým V, guľatá hlávka ──
const datelina: Kresli = (k) => {
  const f: F3 = ['#bcd687', '#84a955', '#56783a']
  const troj = (x: number, y: number, u: number, m: number, stopka = 30): void => void k.v(x, y, u, m, () => {
    k.c(`M0 ${stopka}Q3 ${stopka / 2} 0 0`, '#6f9448', 3)
    for (const a of [-76, 76, 0]) k.v(0, 0, a, 1, () => {
      k.list({ b: [[0, 0], [2, -26], [0, -52]], strana: rovny(PROFIL.elipsa, 16, 8), f: TMAVOZELENA, zily: perove(PROFIL.elipsa, 15, 6) })
      k.c('M-12 -20Q-3 -40 0 -37Q3 -40 12 -20', '#e0efc4', 3.6, 0.72)
    })
  })
  k.stonka([[147, ZEM], [136, 280], [112, 142]], [5.6, 4], f).stonka([[152, ZEM], [170, 290], [204, 196]], [5.4, 4], f).stonka([[150, ZEM], [152, 320], [160, 262]], [4.6, 3.6], f)
  const kStonke = (x: number, y: number, u: number, m: number, L: number): void => troj(x + sin((u * PI) / 180) * L * m, y - cos((u * PI) / 180) * L * m, u, m, L)
  kStonke(143, 352, -44, 0.96, 56)
  kStonke(159, 352, 46, 0.96, 58)
  kStonke(135, 276, -46, 0.84, 48)
  kStonke(176, 276, 50, 0.84, 50)
  const hlavka = (x: number, y: number, r: number): void => {
    troj(x - 4, y + r * 0.9, -62, 0.56, 0)
    troj(x + 4, y + r * 0.9, 62, 0.56, 0)
    k.kruh(x, y, r * 0.86, '#a83c78')
    for (const [n, q, L, t] of [[26, 0.5, 0.56, ['#b94a86', '#cf659c', '#a23a74']], [22, 0.34, 0.54, ['#d977aa', '#c85c95', '#e690bb']], [16, 0.16, 0.5, ['#eda3c8', '#df82b0', '#f5bdd8']], [9, 0.02, 0.38, ['#fbd6e6', '#f2aecd', '#f9c8de']]] as const) for (const i of po(n)) k.lupen(x, y, (i * 360) / n + kyv(i, n) * 7, r * q, r * (q + L + kyv(i, n + 2) * 0.05), 8.5, t[i % 3]!, 'spic', '#8c2a62')
  }
  hlavka(160, 246, 27)
  hlavka(204, 176, 37)
  hlavka(110, 116, 43)
}

export const BYLINY = { snezienka, plucnik, prvosienka, pupava, sedmokraska, konvalinka, prhlava, margareta, mak, rumancek, datelina, skorocel } satisfies Record<string, Kresli>
export type IdByliny = keyof typeof BYLINY
/** Čo sa na kresbe dá spočítať a v prírode to platí tiež. */
export const POCTY = { mak: 4, prvosienka: 5, plucnik: 5, snezienka: 3, datelina: 3, konvalinka: 6 } as const
export { HNEDA }
