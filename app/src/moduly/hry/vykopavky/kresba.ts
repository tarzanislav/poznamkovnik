// SPDX-License-Identifier: MPL-2.0
// Základ kresieb: hladké krivky, zužujúce sa tvary, kosti. Všetko sú čísla, preto sa z nich dá vypočítať aj miesto dielu
// a skúšky overia, že sa nič nekreslí mimo plochy. Výsledok je text SVG bez štýlov (stránka vložené štýly nepovoľuje).

export type B = readonly [number, number]
export const c = (x: number): string => String(Math.round(x * 10) / 10)
export const bod = ([x, y]: B): string => `${c(x)} ${c(y)}`

/** Hladká krivka cez body (Catmull-Rom). */
export function hladka(b: readonly B[], zavri = false, napnutie = 6): string {
  const n = b.length
  const p = (i: number): B => (zavri ? b[(i + n) % n]! : b[Math.max(0, Math.min(n - 1, i))]!)
  let d = `M${bod(b[0]!)}`
  for (let i = 0; i < (zavri ? n : n - 1); i++) {
    const [p0, p1, p2, p3] = [p(i - 1), p(i), p(i + 1), p(i + 2)]
    d += `C${bod([p1[0] + (p2[0] - p0[0]) / napnutie, p1[1] + (p2[1] - p0[1]) / napnutie])} ${bod([p2[0] - (p3[0] - p1[0]) / napnutie, p2[1] - (p3[1] - p1[1]) / napnutie])} ${bod(p2)}`
  }
  return zavri ? `${d}Z` : d
}
export const lomena = (b: readonly B[]): string => `M${b.map(bod).join('L')}Z`

export interface NaKrivke {
  readonly b: B
  /** Smer krivky v radiánoch. */
  readonly u: number
  readonly t: number
}
/** Rovnomerne rozdelené miesta na hladkej krivke, aj so smerom. */
export function poKrivke(b: readonly B[], kolko: number, od = 0, po = 1): readonly NaKrivke[] {
  const husto: B[] = []
  for (let i = 0; i < b.length - 1; i++) {
    const [p0, p1, p2, p3] = [b[Math.max(0, i - 1)]!, b[i]!, b[i + 1]!, b[Math.min(b.length - 1, i + 2)]!]
    for (let k = 0; k < 20; k++) {
      const t = k / 20
      const s = (j: 0 | 1) => 0.5 * (2 * p1[j] + (p2[j] - p0[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t * t + (3 * p1[j] - p0[j] - 3 * p2[j] + p3[j]) * t ** 3)
      husto.push([s(0), s(1)])
    }
  }
  husto.push(b.at(-1)!)
  const dlzky = [0]
  for (let i = 1; i < husto.length; i++) dlzky.push(dlzky[i - 1]! + Math.hypot(husto[i]![0] - husto[i - 1]![0], husto[i]![1] - husto[i - 1]![1]))
  const spolu = dlzky.at(-1)!
  let j = 0
  return Array.from({ length: kolko }, (_, i) => {
    const t = od + ((po - od) * i) / Math.max(1, kolko - 1)
    const ciel = t * spolu
    while (j < husto.length - 2 && dlzky[j + 1]! < ciel) j++
    const [x, y] = [husto[j]!, husto[j + 1]!]
    const k = Math.max(0, Math.min(1, (ciel - dlzky[j]!) / (dlzky[j + 1]! - dlzky[j]! || 1)))
    return { b: [x[0] + (y[0] - x[0]) * k, x[1] + (y[1] - x[1]) * k], u: Math.atan2(y[1] - x[1], y[0] - x[0]), t }
  })
}
const vedla = (m: NaKrivke, d: number): B => [m.b[0] - Math.sin(m.u) * d, m.b[1] + Math.cos(m.u) * d]
/** Tvar pozdĺž krivky: `hore` a `dole` sú vzdialenosti okrajov od nej. Rebro, kel, krk, chvost, noha. */
export function pozdlz(b: readonly B[], hore: (t: number) => number, dole: (t: number) => number = hore, kusov = 12): string {
  const m = poKrivke(b, kusov)
  return hladka([...m.map((x) => vedla(x, -hore(x.t))), ...[...m].reverse().map((x) => vedla(x, dole(x.t)))], true)
}
/** Zužuje sa od šírky `a` cez `s` po `z`. */
export const uzky = (a: number, s: number, z: number) => (t: number): number => (t < 0.5 ? a + (s - a) * t * 2 : s + (z - s) * (t - 0.5) * 2)

/** Posunutie, otočenie a zväčšenie bodov kreslených vo vlastných súradniciach. */
export const premen = (x: number, y: number, m = 1, u = 0, zrkadlo = 1) => (b: readonly B[]): B[] => b.map(([a, d]) => [x + (a * zrkadlo * Math.cos(u) - d * Math.sin(u)) * m, y + (a * zrkadlo * Math.sin(u) + d * Math.cos(u)) * m])

export type Druh = 'kost' | 'zadna' | 'zub' | 'roh' | 'diera' | 'ryha' | 'plat' | 'platz' | 'kel'
export interface Kost {
  readonly d: string
  readonly t: Druh
}
/** Dlhá kosť s dvoma hlavicami. */
export function dlha(a: B, b: B, s: number, h1 = 1, h2 = 1): string {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1])
  const pol: B[] = [[-s * 0.06, -s * 0.28 * h1], [s * 0.2, -s * 0.5 * h1], [s * 0.62, -s * 0.3], [L / 2, -s * 0.21], [L - s * 0.62, -s * 0.3], [L - s * 0.2, -s * 0.5 * h2], [L + s * 0.06, -s * 0.28 * h2]]
  return hladka(premen(a[0], a[1], 1, Math.atan2(b[1] - a[1], b[0] - a[0]))([[s * 0.05, 0], ...pol, [L - s * 0.05, 0], ...pol.map(([x, y]): B => [x, -y]).reverse()]), true)
}
/** Stavec: telo a tŕň; `pod` je výrastok pod chvostom. */
export function stavec(m: NaKrivke, l: number, h: number, trn: number, sklon = -0.25, pod = 0): string {
  const T = premen(m.b[0], m.b[1], 1, m.u)
  const telo = hladka(T([[-l * 0.47, -h * 0.5], [0, -h * 0.36], [l * 0.47, -h * 0.5], [l * 0.47, h * 0.5], [0, h * 0.34], [-l * 0.47, h * 0.5]]), true, 9)
  const k = sklon * trn
  const hore = trn > 0 ? hladka(T([[-l * 0.26, -h * 0.4], [-l * 0.2 + k, -h * 0.45 - trn], [l * 0.16 + k, -h * 0.5 - trn], [l * 0.3, -h * 0.4]]), true, 9) : ''
  const dole = pod > 0 ? hladka(T([[-l * 0.2, h * 0.4], [-l * 0.42, h * 0.5 + pod], [-l * 0.22, h * 0.55 + pod], [l * 0.16, h * 0.4]]), true, 9) : ''
  return hore + dole + telo
}
/** Chodidlo: prsty od členka, každý z článkov zakončený pazúrom alebo kopytom. */
export function prsty(a: B, konce: readonly B[], s: number, clankov = 3, pazur = 1): Kost[] {
  return konce.flatMap((k) => {
    const m = poKrivke([a, [(a[0] + k[0]) / 2 + (k[0] - a[0]) * 0.1, a[1] + (k[1] - a[1]) * 0.35], k], clankov + 1)
    const von: Kost[] = []
    for (let i = 0; i < clankov; i++) von.push({ t: 'kost', d: dlha(m[i]!.b, m[i + 1]!.b, s * (1 - i * 0.12)) })
    const z = m.at(-1)!
    const u = k[0] >= a[0] ? 0.35 : Math.PI - 0.35
    von.push({ t: 'roh', d: hladka(premen(z.b[0], z.b[1], s, u, 1)(k[0] >= a[0] ? [[-0.15, -0.45], [0.7 * pazur, -0.3], [1.35 * pazur, 0.32], [0.5 * pazur, 0.3], [-0.15, 0.4]] : [[-0.15, 0.45], [0.7 * pazur, 0.3], [1.35 * pazur, -0.32], [0.5 * pazur, -0.3], [-0.15, -0.4]]), true, 8) })
    return von
  })
}
/** Zuby pozdĺž čiary; `dlzka` podľa miesta. */
export const zuby = (b: readonly B[], kolko: number, dlzka: (t: number) => number, sirka: number, hore = false): Kost[] =>
  poKrivke(b, kolko).map((m) => {
    const [x, y] = m.b
    const k = (hore ? -1 : 1) * dlzka(m.t)
    return { t: 'zub', d: hladka([[x - sirka / 2, y - k * 0.1], [x - sirka * 0.12, y + k], [x + sirka * 0.12, y + k * 0.96], [x + sirka / 2, y - k * 0.1]], true, 9) }
  })

/** Obdĺžnik okolo ciest, ktoré používajú len absolútne M, L, C a Z. */
export function ramec(cesty: readonly string[]): readonly [number, number, number, number] {
  let [x1, y1, x2, y2] = [Infinity, Infinity, -Infinity, -Infinity]
  for (const d of cesty) {
    const cisla = d.match(/-?\d+(?:\.\d+)?/g)!.map(Number)
    for (let i = 0; i + 1 < cisla.length; i += 2) {
      x1 = Math.min(x1, cisla[i]!)
      x2 = Math.max(x2, cisla[i]!)
      y1 = Math.min(y1, cisla[i + 1]!)
      y2 = Math.max(y2, cisla[i + 1]!)
    }
  }
  return [x1, y1, x2, y2]
}

const FARBY: Readonly<Record<Druh, readonly [string, string, number]>> = {
  kost: ['kost', '#8a6a42', 1.6],
  zadna: ['#a98d63', '#7c6140', 1.4],
  zub: ['zub', '#a98a5c', 1],
  roh: ['roh', '#6b4c2e', 1.4],
  diera: ['#3c2a1b', '#2b1d12', 1],
  ryha: ['none', '#8a6a42', 1.7],
  plat: ['plat', '#7d5733', 1.8],
  platz: ['#9d7b50', '#73562f', 1.5],
  kel: ['kel', '#9a7c4e', 1.8],
}
export const kosti = (k: readonly Kost[], u: string): string =>
  k
    .map(({ d, t }) => {
      const [f, s, w] = FARBY[t]
      const vypln = f === 'none' || f.startsWith('#') ? f : `url(#${u}-${f})`
      return `<path d="${d}" fill="${vypln}" stroke="${s}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/>`
    })
    .join('')
const prechod = (id: string, stopy: readonly (readonly [number, string])[], smer = 'x1="0.1" y1="0" x2="0.75" y2="1"'): string => `<linearGradient id="${id}" ${smer}>${stopy.map(([o, f]) => `<stop offset="${o}" stop-color="${f}"/>`).join('')}</linearGradient>`
/** Spoločné prechody farieb; `u` ich odlíši, keď je na obrazovke viac kresieb. */
export const definicie = (u: string): string =>
  prechod(`${u}-kost`, [[0, '#fffaea'], [0.45, '#f0dfb9'], [1, '#c3a06c']]) +
  prechod(`${u}-zub`, [[0, '#fffdf4'], [1, '#e0c896']]) +
  prechod(`${u}-roh`, [[0, '#dcc293'], [1, '#8b6840']]) +
  prechod(`${u}-plat`, [[0, '#f3dcae'], [0.5, '#dcb77c'], [1, '#a57845']]) +
  prechod(`${u}-kel`, [[0, '#fffbee'], [0.5, '#efdcb0'], [1, '#bb9860']])
export { prechod }
