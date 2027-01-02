// SPDX-License-Identifier: MPL-2.0
// Oblaky sa počítajú zo šumu bod po bode, preto vyzerajú ako na fotografii a každý druh má tvar, podľa ktorého ho človek
// spozná vonku. Kresba je vodorovne bez švu, aby sa dala posúvať vetrom.

export const OBLAKY = ['cirrus', 'cirrocumulus', 'cirrostratus', 'altocumulus', 'altostratus', 'nimbostratus', 'stratocumulus', 'stratus', 'cumulus', 'cumulonimbus'] as const
export type Oblak = (typeof OBLAKY)[number]
/** V ktorom poschodí oblohy oblak je; kumulonimbus siaha cez všetky. */
export const POSCHODIE: Readonly<Record<Oblak, 'vysoke' | 'stredne' | 'nizke'>> = { cirrus: 'vysoke', cirrocumulus: 'vysoke', cirrostratus: 'vysoke', altocumulus: 'stredne', altostratus: 'stredne', nimbostratus: 'nizke', stratocumulus: 'nizke', stratus: 'nizke', cumulus: 'nizke', cumulonimbus: 'nizke' }

const TAB = (() => {
  const t = new Float32Array(4096)
  let s = 20270101
  for (let i = 0; i < t.length; i++) {
    s = (Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x9e3779b9) | 0
    t[i] = ((s ^ (s >>> 13)) >>> 0) / 4294967296
  }
  return t
})()
const hla = (x: number) => x * x * (3 - 2 * x)
/** Hladký šum 0 až 1, vodorovne sa opakuje po `perioda` bunkách. */
function sum2(x: number, y: number, perioda: number, z: number): number {
  const [xi, yi] = [Math.floor(x), Math.floor(y)]
  const [fx, fy] = [hla(x - xi), hla(y - yi)]
  const h = (a: number, b: number) => TAB[((((a % perioda) + perioda) % perioda) * 57 + b * 131 + z * 977) & 4095]!
  const a = h(xi, yi) + (h(xi + 1, yi) - h(xi, yi)) * fx
  const b = h(xi, yi + 1) + (h(xi + 1, yi + 1) - h(xi, yi + 1)) * fx
  return a + (b - a) * fy
}
function fbm(x: number, y: number, perioda: number, z: number, oktavy = 5): number {
  let [s, a, n, p] = [0, 0.5, 0, perioda]
  for (let i = 0; i < oktavy; i++) {
    s += a * sum2(x, y, p, z + i * 7)
    n += a
    a *= 0.5
    x *= 2
    y *= 2
    p *= 2
  }
  return s / n
}

/** Elipsa oblaku: stred, polomery. */
type Hrb = readonly [number, number, number, number]
function hrby(x: number, y: number, h: readonly Hrb[], pomer: number): number {
  let m = -1
  for (const [cx, cy, rx, ry] of h) {
    let dx = Math.abs(x - cx)
    if (dx > pomer / 2) dx = pomer - dx
    const d = 1 - Math.hypot(dx / rx, (y - cy) / ry)
    if (d > m) m = d
  }
  return m
}
const kopy = (kolko: number, pomer: number, zaklad: number, velkost: number): readonly Hrb[] => {
  const v: Hrb[] = []
  for (let i = 0; i < kolko; i++) {
    const r = (k: number) => TAB[(i * 37 + k * 11) & 4095]!
    const [cx, w, y] = [((i + 0.2 + r(1) * 0.6) / kolko) * pomer, velkost * (0.7 + r(2) * 0.7), zaklad + (r(3) - 0.5) * 0.07]
    v.push([cx, y - w * 0.16, w * 0.62, w * 0.34], [cx - w * 0.3, y - w * 0.08, w * 0.36, w * 0.22], [cx + w * 0.34, y - w * 0.1, w * 0.38, w * 0.24], [cx + w * 0.06, y - w * 0.36, w * 0.36, w * 0.3])
  }
  return v
}

interface Podoba {
  /** Hustota v bode: x v násobkoch výšky, y 0 hore až 1 dole. Nad nulou je oblak. */
  readonly hustota: (x: number, y: number, pomer: number) => number
  readonly mekkost: number
  readonly sila: number
  readonly svetla: readonly [number, number, number]
  readonly tmava: readonly [number, number, number]
  /** Ako veľmi sa stmavuje k základni a o koľko svetlo z boku. */
  readonly tien: number
  readonly bok: number
  readonly zaklad?: number
}
const KOPY_CU = (p: number) => kopy(Math.max(2, Math.round(p * 1.9)), p, 0.66, 0.42)
const VEZA = (p: number): readonly Hrb[] => {
  const c = p * 0.52
  return [[c, 0.7, 0.74, 0.16], [c - 0.34, 0.62, 0.34, 0.18], [c + 0.36, 0.6, 0.36, 0.2], [c - 0.08, 0.5, 0.4, 0.26], [c + 0.04, 0.34, 0.36, 0.26], [c + 0.1, 0.2, 0.36, 0.16]]
}
const jadra = new Map<string, readonly Hrb[]>()
const raz = (k: string, p: number, f: (p: number) => readonly Hrb[]) => jadra.get(k + p) ?? (jadra.set(k + p, f(p)), jadra.get(k + p)!)
/** Chumáčiky okolo rozhádzaných stredov; `n` je, koľko ich je na výšku obrázka. */
function vlocky(x: number, y: number, p: number, n: number, z: number): number {
  const kx = Math.round(n * p)
  const [qx, qy] = [(x / p) * kx + (fbm(x * 2, y * 2, 2 * p, z, 2) - 0.5) * 3.2, y * n * 1.35 + (fbm(x * 2, y * 2, 2 * p, z + 31, 2) - 0.5) * 3.2]
  const [xi, yi] = [Math.floor(qx), Math.floor(qy)]
  let m = -1
  for (let j = -1; j <= 1; j++)
    for (let i = -1; i <= 1; i++) {
      const k = ((((xi + i) % kx) + kx) % kx) * 91 + (yi + j) * 173 + z * 377
      const r = (o: number) => TAB[(k + o * 29) & 4095]!
      const d = Math.hypot((qx - xi - i - 0.5 - (r(1) - 0.5) * 0.7) / (0.55 + r(3) * 0.5), (qy - yi - j - 0.5 - (r(2) - 0.5) * 0.7) / (0.42 + r(4) * 0.4))
      if (1 - d > m) m = 1 - d
    }
  return m
}
const PODOBY: Readonly<Record<Oblak, Podoba>> = {
  cirrus: { hustota: (x, y, p) => { const q = y * 1 + fbm(x, y * 1.5, p, 7, 2) * 0.75 + Math.sin((x / p) * Math.PI * 2) * 0.05; const vlakna = fbm(x * 3, q * 26, 3 * p, 3, 4); const chumac = fbm(x * 2, q * 3.4, 2 * p, 9, 4); return (vlakna - 0.36) * 1.5 * Math.max(0, (chumac - 0.44) * 4.2) }, mekkost: 0.42, sila: 0.82, svetla: [255, 255, 255], tmava: [228, 236, 248], tien: 0, bok: 0.4 },
  cirrocumulus: { hustota: (x, y, p) => { const v = vlocky(x, y, p, 17, 4); return v * 0.9 + (fbm(x * 2, y * 2.4, 2 * p, 12, 4) - 0.56) * 2.2 - 0.1 }, mekkost: 0.5, sila: 0.86, svetla: [255, 255, 255], tmava: [226, 234, 246], tien: 0, bok: 0.5 },
  cirrostratus: { hustota: (x, y, p) => 0.3 + (fbm(x * 1.5, y * 4, Math.round(1.5 * p * 2) / 2 || 1, 21, 4) - 0.5) * 0.35, mekkost: 1.1, sila: 0.62, svetla: [250, 252, 255], tmava: [232, 238, 248], tien: 0, bok: 0.1 },
  altocumulus: { hustota: (x, y, p) => { const v = vlocky(x, y, p, 6, 2); return v * 1.15 + (fbm(x * 6, y * 6, 6 * p, 44, 4) - 0.5) * 0.8 + (fbm(x * 2, y * 2, 2 * p, 14, 3) - 0.5) * 1.3 - 0.2 }, mekkost: 0.3, sila: 0.97, svetla: [255, 255, 255], tmava: [150, 166, 190], tien: 0.14, bok: 1.3 },
  altostratus: { hustota: (x, y, p) => 0.75 + (fbm(x * 2, y * 5, 2 * p, 33, 4) - 0.5) * 0.6, mekkost: 0.9, sila: 0.93, svetla: [206, 213, 223], tmava: [160, 170, 186], tien: 0.35, bok: 0.35 },
  nimbostratus: { hustota: (x, y, p) => 0.9 - Math.max(0, y - 0.5) * 2.6 + (fbm(x * 2, y * 3, 2 * p, 71, 5) - 0.5) * 1.1, mekkost: 0.5, sila: 1, svetla: [142, 151, 166], tmava: [78, 87, 104], tien: 0.9, bok: 0.9, zaklad: 0.66 },
  stratocumulus: { hustota: (x, y, p) => (fbm(x * 2, y * 5.5, 2 * p, 81, 5) - 0.43) * 1.9 + Math.sin(y * 24 + Math.sin(x * ((Math.PI * 2) / p) * 3) * 1.1) * 0.2, mekkost: 0.3, sila: 1, svetla: [246, 249, 253], tmava: [122, 136, 160], tien: 0.35, bok: 1.9 },
  stratus: { hustota: (x, y, p) => 0.85 - Math.max(0, y - 0.72) * 3.2 + (fbm(x * 1, y * 3, Math.max(1, Math.round(p)), 91, 4) - 0.5) * 0.5, mekkost: 0.8, sila: 0.97, svetla: [214, 219, 226], tmava: [176, 184, 195], tien: 0.4, bok: 0.25 },
  cumulus: { hustota: (x, y, p) => { const m = hrby(x, y, raz('cu', p, KOPY_CU), p); return m * 1.15 + (fbm(x * 5, y * 5, 5 * p, 51, 6) - 0.5) * 1.15 - Math.max(0, y - 0.665) * 9 - 0.06 }, mekkost: 0.13, sila: 1, svetla: [255, 255, 255], tmava: [148, 166, 194], tien: 1.05, bok: 1.5, zaklad: 0.68 },
  cumulonimbus: {
    hustota: (x, y, p) => {
      const c = p * 0.52
      const veza = hrby(x, y, raz('cb', p, VEZA), p) * 1.25 + (fbm(x * 5, y * 5, 5 * p, 63, 6) - 0.5) * 1.05 - Math.max(0, y - 0.74) * 9
      const dx = (x - c - 0.12) / 0.98
      const nakova = 0.7 - Math.abs(dx) ** 2 - Math.abs(y - 0.13 - dx * dx * 0.03) * 7.5 + (fbm(x * 2, y * 14, 2 * p, 64, 4) - 0.5) * 1.1
      return Math.max(veza, nakova)
    },
    mekkost: 0.16, sila: 1, svetla: [255, 254, 250], tmava: [72, 84, 112], tien: 1.35, bok: 1.3, zaklad: 0.76,
  },
}

/** Oblak ako obrázok s priehľadným pozadím. `noc` 0 až 1 ho stmaví, `teplo` ho zafarbí zapadajúcim slnkom. */
export function namalujOblak(druh: Oblak, sirka: number, vyska: number, { noc = 0, teplo = 0 } = {}): HTMLCanvasElement {
  const p = document.createElement('canvas')
  p.width = sirka
  p.height = vyska
  const c = p.getContext('2d')!
  const o = c.createImageData(sirka, vyska)
  const d = PODOBY[druh]
  const pomer = Math.max(1, Math.round(sirka / vyska))
  const H = new Float32Array(sirka * vyska)
  for (let j = 0; j < vyska; j++) for (let i = 0; i < sirka; i++) H[j * sirka + i] = d.hustota((i / sirka) * pomer, j / vyska, pomer)
  const posun = Math.max(2, Math.round(vyska * 0.022))
  for (let j = 0; j < vyska; j++) {
    const y = j / vyska
    for (let i = 0; i < sirka; i++) {
      const h = H[j * sirka + i]!
      const k = (j * sirka + i) * 4
      if (h <= 0) continue
      // Dolu sa vrstva rozplynie, aby nemala rovný okraj tam, kde sa obrázok končí.
      const a = Math.min(1, h / d.mekkost) * hla(Math.min(1, (1 - y) / 0.22))
      // Svetlo prichádza zľava zhora: kde smerom k nemu hustota klesá, tam je kraj osvetlený.
      const sused = H[Math.max(0, j - posun) * sirka + ((i - posun + sirka) % sirka)]!
      const bok = Math.max(-1, Math.min(1, (h - Math.max(-0.35, sused)) * 2.2)) * d.bok
      const dole = d.zaklad ? Math.min(1, Math.max(0, (y / d.zaklad - 0.35) / 0.65)) ** 1.6 : y
      let s = 0.62 + bok * 0.36 - dole * d.tien * 0.72 - Math.min(0.2, h * 0.16)
      s = Math.min(1, Math.max(0, s + 0.22))
      const jas = 1 - noc * 0.72
      for (let q = 0; q < 3; q++) {
        const zaklad = d.tmava[q]! + (d.svetla[q]! - d.tmava[q]!) * s
        o.data[k + q] = (zaklad * (1 - teplo * s) + [255, 196, 150][q]! * teplo * s) * jas + [20, 30, 62][q]! * noc * 0.5
      }
      o.data[k + 3] = 255 * hla(a) * d.sila
    }
  }
  c.putImageData(o, 0, 0)
  return p
}
