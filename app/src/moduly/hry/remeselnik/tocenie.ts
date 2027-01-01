// SPDX-License-Identifier: MPL-2.0
// Hrnčiarsky kruh: nádoba je obrys otočený okolo osi. Hlina sa nestráca: kto nádobu rozšíri, tomu klesne, kto ju vytiahne
// do výšky, tomu sa zúži. Kreslí sa bod po bode so skutočným osvetlením, preto sa pri točení leskne ako ozajstná.

export const BODOV = 48
/** Polomery zdola nahor (v dieloch polovice kruhu) a výška (1 = celá plocha). */
export interface Nadoba {
  readonly r: readonly number[]
  readonly v: number
}
const NAJMENEJ = 0.07
const NAJVIAC = 0.95
export const HRUDA: Nadoba = { r: Array.from({ length: BODOV }, (_, i) => 0.52 - 0.1 * (i / (BODOV - 1)) ** 3), v: 0.34 }

const objem = (n: Nadoba): number => n.r.reduce((s, x) => s + x * x, 0) * n.v
/** Koľko hliny je v hrude; stena sa stenčuje, preto sa nádoba môže trochu zväčšiť. */
const HLINA = objem(HRUDA)
const obmedz = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x))

function vyrovnaj(r: readonly number[], v: number): Nadoba {
  // Dutá nádoba unesie viac objemu než hruda: čím vyššia, tým tenšia stena.
  const smie = HLINA * (1 + 3.2 * obmedz((v - 0.34) / 0.56, 0, 1))
  const teraz = objem({ r, v })
  const k = teraz > smie ? Math.sqrt(smie / teraz) : 1
  return { r: r.map((x) => obmedz(x * k, NAJMENEJ, NAJVIAC)), v: obmedz(v, 0.2, 0.94) }
}
/** Ruka vo výške `y` (0 dno, 1 okraj) tlačí stenu k polomeru `kam`; okolie ide s ňou. */
export function tlac(n: Nadoba, y: number, kam: number, sila = 0.16): Nadoba {
  const s = 0.13
  return vyrovnaj(n.r.map((x, i) => {
    const d = (i / (BODOV - 1) - y) / s
    return x + (obmedz(kam, NAJMENEJ, NAJVIAC) - x) * sila * Math.exp(-d * d)
  }), n.v)
}
/** Ťah nahor alebo stlačenie nadol; čo pribudne na výške, uberie sa zo šírky. */
export function tahaj(n: Nadoba, o: number): Nadoba {
  const v = obmedz(n.v + o, 0.2, 0.94)
  const k = Math.sqrt(n.v / v)
  return vyrovnaj(n.r.map((x) => x * (1 + (k - 1) * 0.55)), v)
}
export function vyhlad(n: Nadoba, k = 0.5): Nadoba {
  return { v: n.v, r: n.r.map((x, i) => x + (((n.r[Math.max(0, i - 1)]! + n.r[Math.min(BODOV - 1, i + 1)]! + x) / 3) - x) * k) }
}

const tvar = (v: number, body: readonly (readonly [number, number])[]): Nadoba => ({
  v,
  r: Array.from({ length: BODOV }, (_, i) => {
    const y = i / (BODOV - 1)
    const k = Math.max(0, body.findIndex((b) => b[0] >= y) - 1)
    const [a, b] = [body[k]!, body[Math.min(body.length - 1, k + 1)]!]
    const [p, q] = [body[Math.max(0, k - 1)]!, body[Math.min(body.length - 1, k + 2)]!]
    const t = b[0] === a[0] ? 0 : (y - a[0]) / (b[0] - a[0])
    // Krivka cez zadané body (Catmull a Rom).
    return obmedz(0.5 * (2 * a[1] + (b[1] - p[1]) * t + (2 * p[1] - 5 * a[1] + 4 * b[1] - q[1]) * t * t + (3 * a[1] - p[1] - 3 * b[1] + q[1]) * t ** 3), NAJMENEJ, NAJVIAC)
  }),
})
/** Predlohy od ľahkej po ťažkú; id sa po vydaní nemenia. */
export const VZORY = {
  miska: tvar(0.36, [[0, 0.3], [0.25, 0.44], [0.6, 0.6], [1, 0.68]]),
  hrncek: tvar(0.5, [[0, 0.38], [0.3, 0.42], [0.7, 0.42], [1, 0.44]]),
  crepnik: tvar(0.56, [[0, 0.3], [0.5, 0.42], [0.82, 0.5], [0.86, 0.56], [1, 0.57]]),
  vaza: tvar(0.84, [[0, 0.24], [0.28, 0.42], [0.5, 0.4], [0.76, 0.2], [0.9, 0.2], [1, 0.3]]),
  dzban: tvar(0.72, [[0, 0.28], [0.3, 0.5], [0.52, 0.48], [0.76, 0.27], [0.88, 0.27], [1, 0.34]]),
  amfora: tvar(0.9, [[0, 0.16], [0.22, 0.2], [0.56, 0.44], [0.72, 0.38], [0.84, 0.17], [0.93, 0.16], [1, 0.25]]),
} as const
export type Vzor = keyof typeof VZORY
export const MENA_VZOROV = Object.keys(VZORY) as readonly Vzor[]

/** Ako sa nádoba podobá predlohe, 0 až 100. Porovnáva sa obrys v tej istej mierke. */
export function podobnost(a: Nadoba, b: Nadoba): number {
  const vrch = Math.max(a.v, b.v)
  const pol = (n: Nadoba, y: number) => (y > n.v ? 0 : n.r[Math.min(BODOV - 1, Math.round((y / n.v) * (BODOV - 1)))]!)
  let [rozne, spolu] = [0, 0]
  for (let i = 0; i < 90; i++) {
    const y = ((i + 0.5) / 90) * vrch
    const [p, q] = [pol(a, y), pol(b, y)]
    rozne += Math.abs(p - q)
    spolu += Math.max(p, q)
  }
  return Math.round(100 * Math.max(0, 1 - (1.35 * rozne) / spolu))
}
export const hviezdyVzoru = (p: number): 0 | 1 | 2 | 3 => (p >= 86 ? 3 : p >= 78 ? 2 : p >= 68 ? 1 : 0)
export function overNadobu(x: unknown): Nadoba | undefined {
  const n = x as Nadoba
  if (!n || typeof n !== 'object' || typeof n.v !== 'number' || !Array.isArray(n.r) || n.r.length !== BODOV || !n.r.every((y) => typeof y === 'number' && Number.isFinite(y))) return undefined
  return { v: obmedz(n.v, 0.2, 0.94), r: n.r.map((y) => obmedz(y, NAJMENEJ, NAJVIAC)) }
}

// ── Kresba ──
export const GLAZURY = ['#e9e2d2', '#c9553d', '#e6a23c', '#5f9e6b', '#3f86c4', '#31508f', '#7c5aa8', '#4a3a34'] as const
/** Ich mená v `tvorive.farby`, v tom istom poradí. */
export const MENA_GLAZUR = ['f14', 'f0', 'f1', 'f5', 'f8', 'f15', 'f9', 'f13'] as const
export type Ozdoba = 'pas' | 'vlna' | 'bodky' | 'listky'
export interface Zdobenie {
  readonly druh: Ozdoba
  readonly farba: number
  /** výška 0 až 1 */
  readonly y: number
}
export interface Vzhlad {
  readonly stav: 'mokra' | 'suchá' | 'glazura'
  readonly glazura: number
  readonly zdobenia: readonly Zdobenie[]
  /** rozžeravenie v peci 0 až 1 */
  readonly ziar?: number
}
const hex = (s: string): readonly [number, number, number] => [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)]
const TAB = Float32Array.from({ length: 1024 }, (_, i) => Math.abs(Math.sin(i * 127.1 + 311.7) * 43758.5453) % 1)
const SUM = (x: number, y: number) => {
  const [a, b] = [Math.floor(x), Math.floor(y)]
  const h = (i: number, j: number) => TAB[(i * 71 + j * 193) & 1023]!
  const [u, w] = [x - a, y - b]
  return (h(a, b) * (1 - u) + h(a + 1, b) * u) * (1 - w) + (h(a, b + 1) * (1 - u) + h(a + 1, b + 1) * u) * w
}

/** Je v tomto mieste plášťa ozdoba? Vráti krytie 0 až 1. `u` je uhol v otáčkach, `dy` výška od stredu pásu. */
function ozdoba(d: Ozdoba, u: number, dy: number): number {
  const jemne = (x: number) => Math.min(1, Math.max(0, x))
  if (d === 'pas') return jemne((0.022 - Math.abs(dy)) * 160)
  if (d === 'vlna') return jemne((0.012 - Math.abs(dy - Math.sin(u * Math.PI * 2 * 9) * 0.026)) * 170)
  if (d === 'bodky') {
    const x = ((u * 16) % 1) - 0.5
    return jemne((0.3 - Math.hypot(x, dy * 11)) * 12)
  }
  const x = ((u * 12) % 1) - 0.5
  const l = 0.5 - Math.abs(x)
  return Math.max(jemne((0.006 - Math.abs(dy)) * 220), jemne((0.16 - Math.abs(Math.abs(dy * 9) - 0.22 + x * 0.5) / Math.max(0.12, l * 1.9)) * 9))
}

/** Nakreslí nádobu do plátna; `x`, `dno` je stred dna, `m` koľko bodov má jeden diel, `otocka` v otáčkach. */
export function kresliNadobu(c: CanvasRenderingContext2D, n: Nadoba, o: Vzhlad, x: number, dno: number, m: number, vys: number, otocka: number, pomer: number): void {
  const [W, H] = [Math.ceil(2 * m * Math.max(...n.r)) + 4, Math.ceil(n.v * vys)]
  const sir = Math.round(W * pomer)
  const vy = Math.round(H * pomer)
  if (sir < 4 || vy < 4) return
  const okraj = n.r[BODOV - 1]! * m * pomer
  const [hore, spodok] = [Math.ceil(okraj * 0.24) + 2, Math.ceil(n.r[0]! * m * pomer * 0.24) + 2]
  const obr = c.createImageData(sir, vy + hore + spodok)
  const D = obr.data
  const G = hex(GLAZURY[o.glazura] ?? GLAZURY[0])
  const Z = o.zdobenia.map((z) => ({ ...z, rgb: hex(GLAZURY[z.farba] ?? GLAZURY[0]) }))
  const ziar = o.ziar ?? 0
  const mokra = o.stav === 'mokra'
  const lesk = o.stav === 'glazura' ? 1 : mokra ? 0.55 : 0.08
  const stred = sir / 2
  const bod = (i: number, j: number, h: number, r: number, nx: number, ny: number, nz: number, krytie: number, vnutro: boolean) => {
    const u = (Math.atan2(nx, nz) / (Math.PI * 2) + otocka + 10) % 1
    const drazky = mokra ? Math.sin(h * 190 + Math.sin(u * 6.28) * 0.9) * 5 + (SUM(u * 24, h * 40) - 0.5) * 16 : (SUM(u * 60, h * 90) - 0.5) * 7
    let [R, B, K] = mokra ? [172 + drazky, 120 + drazky, 86 + drazky] : o.stav === 'suchá' ? [206 + drazky, 142 + drazky, 104 + drazky] : [G[0] + drazky * 0.4, G[1] + drazky * 0.4, G[2] + drazky * 0.4]
    if (!vnutro)
      for (const z of Z) {
        const a = ozdoba(z.druh, u, h - z.y)
        if (a > 0) ((R += (z.rgb[0] - R) * a), (B += (z.rgb[1] - B) * a), (K += (z.rgb[2] - K) * a))
      }
    // Glazúra je pri dne tenšia a presvitá cez ňu hlina.
    if (o.stav === 'glazura' && !vnutro && h < 0.07) {
      const a = Math.min(1, (0.07 - h) * 40)
      ;((R += (186 - R) * a), (B += (126 - B) * a), (K += (92 - K) * a))
    }
    const dif = Math.max(0, nx * -0.52 + ny * 0.5 + nz * 0.69)
    const odraz = Math.max(0, nx * -0.3 + ny * 0.34 + nz * 0.89)
    const zadne = Math.max(0, nx * 0.9 - nz * 0.1) * 0.24
    const s = (vnutro ? 0.2 + dif * 0.34 : 0.3 + dif * 0.82) + zadne
    const sp = lesk * (odraz ** 42 * 190 + odraz ** 9 * 26)
    const k = (j * sir + i) * 4
    const [fr, fg, fb] = [R * s + sp + ziar * 190, B * s + sp + ziar * 84, K * s + sp + ziar * 18]
    D[k] = fr
    D[k + 1] = fg
    D[k + 2] = fb
    D[k + 3] = 255 * krytie
  }
  const rr = (y: number) => {
    const q = Math.min(BODOV - 1, Math.max(0, y * (BODOV - 1)))
    const a = Math.floor(q)
    return n.r[a]! + ((n.r[Math.min(BODOV - 1, a + 1)] ?? n.r[a]!) - n.r[a]!) * (q - a)
  }
  // Zaoblené dno, plášť a vnútro viditeľné cez otvor.
  for (let j = 0; j < vy + spodok; j++) {
    const h = Math.max(0, 1 - j / vy)
    const r0 = rr(h) * m * pomer
    const pod = j > vy ? Math.sqrt(Math.max(0, 1 - ((j - vy) / spodok) ** 2)) : 1
    const sklon = ((rr(Math.min(1, h + 0.02)) - rr(Math.max(0, h - 0.02))) * m) / (0.04 * n.v * vys)
    const ny = -sklon / Math.hypot(1, sklon)
    const nk = 1 / Math.hypot(1, sklon)
    const r = r0 * pod
    for (let i = Math.max(0, Math.floor(stred - r - 1)); i < Math.min(sir, stred + r + 1); i++) {
      const q = (i + 0.5 - stred) / r0
      const a = Math.min(1, Math.max(0, r - Math.abs(i + 0.5 - stred) + 0.5))
      if (a <= 0 || Math.abs(q) > 1) continue
      bod(i, j + hore, h, r0, q * nk, ny, Math.sqrt(1 - q * q) * nk, a, false)
    }
  }
  const [a, b] = [okraj, okraj * 0.24]
  const stena = Math.max(2.5 * pomer, okraj * 0.085)
  for (let j = -Math.ceil(b); j <= Math.ceil(b); j++)
    for (let i = Math.max(0, Math.floor(stred - a)); i < Math.min(sir, stred + a); i++) {
      const [p, q] = [(i + 0.5 - stred) / a, (j + 0.5) / b]
      const d = Math.hypot(p, q)
      if (d > 1.02) continue
      const kraj = Math.hypot((i + 0.5 - stred) / (a - stena), (j + 0.5) / Math.max(1, b - stena * 0.3))
      if (kraj > 1) bod(i, j + hore, 1, a, p * 0.3, 0.92, 0.28, Math.min(1, (1.02 - d) * 40), false)
      else {
        // Vnútorná stena: vpredu hlboko a tmavo, vzadu osvetlená.
        bod(i, j + hore, 0.9, a, -p * 0.8, 0.12, Math.max(0.05, -q * 0.6 + 0.2), 1, true)
      }
    }
  const pl = document.createElement('canvas')
  pl.width = sir
  pl.height = obr.height
  pl.getContext('2d')!.putImageData(obr, 0, 0)
  c.drawImage(pl, x - W / 2, dno - H - hore / pomer, W, obr.height / pomer)
}
