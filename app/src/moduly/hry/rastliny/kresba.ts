// SPDX-License-Identifier: MPL-2.0
// Základ kresieb rastlín a húb: krivky, listy podľa strednej žily, lupienky, stonky. Výsledok je text SVG bez vložených štýlov
// (stránka ich nepovoľuje); tá istá kresba je v herbári aj ako obrázok v krajine.

export type B = readonly [number, number]
/** Svetlá, stredná a tmavá. */
export type F3 = readonly [string, string, string]

export const ZELENA: F3 = ['#b3d66e', '#77ab45', '#3c6e30']
export const SIVOZELENA: F3 = ['#b9d2a8', '#7fa67c', '#47705a']
export const TMAVOZELENA: F3 = ['#8fc063', '#4c8a3c', '#265427']
export const HNEDA: F3 = ['#c79a68', '#8d6139', '#553418']

const c = (x: number): string => String(Math.round(x * 10) / 10)
const bod = ([x, y]: B): string => `${c(x)} ${c(y)}`
export const { sin, cos, PI, max, min, abs, hypot, atan2 } = Math

/** Hladká krivka cez body (Catmull-Rom). */
export function hladka(b: readonly B[], zavri = false, napnutie = 6): string {
  const n = b.length
  const p = (i: number): B => (zavri ? b[(i + n) % n]! : b[max(0, min(n - 1, i))]!)
  let d = `M${bod(b[0]!)}`
  for (let i = 0; i < (zavri ? n : n - 1); i++) {
    const [p0, p1, p2, p3] = [p(i - 1), p(i), p(i + 1), p(i + 2)]
    d += `C${bod([p1[0] + (p2[0] - p0[0]) / napnutie, p1[1] + (p2[1] - p0[1]) / napnutie])} ${bod([p2[0] - (p3[0] - p1[0]) / napnutie, p2[1] - (p3[1] - p1[1]) / napnutie])} ${bod(p2)}`
  }
  return zavri ? `${d}Z` : d
}
export const lomena = (b: readonly B[]): string => `M${b.map(bod).join('L')}Z`

/** Miesto na krivke a smer v ňom; `t` mimo 0 až 1 pokračuje rovno. */
export function draha(b: readonly B[]): (t: number) => { readonly b: B; readonly u: number } {
  const husto: B[] = []
  for (let i = 0; i < b.length - 1; i++) {
    const [p0, p1, p2, p3] = [b[max(0, i - 1)]!, b[i]!, b[i + 1]!, b[min(b.length - 1, i + 2)]!]
    for (let k = 0; k < 16; k++) {
      const t = k / 16
      const s = (j: 0 | 1) => 0.5 * (2 * p1[j] + (p2[j] - p0[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t * t + (3 * p1[j] - p0[j] - 3 * p2[j] + p3[j]) * t ** 3)
      husto.push([s(0), s(1)])
    }
  }
  husto.push(b.at(-1)!)
  const dlzky = [0]
  for (let i = 1; i < husto.length; i++) dlzky.push(dlzky[i - 1]! + hypot(husto[i]![0] - husto[i - 1]![0], husto[i]![1] - husto[i - 1]![1]))
  const spolu = dlzky.at(-1)!
  return (t) => {
    const ciel = t * spolu
    let j = 0
    while (j < husto.length - 2 && dlzky[j + 1]! < ciel) j++
    const [x, y] = [husto[j]!, husto[j + 1]!]
    const k = (ciel - dlzky[j]!) / (dlzky[j + 1]! - dlzky[j]! || 1)
    return { b: [x[0] + (y[0] - x[0]) * k, x[1] + (y[1] - x[1]) * k], u: atan2(y[1] - x[1], y[0] - x[0]) }
  }
}
/** Body posunuté, zväčšené a otočené. */
export const premen = (x: number, y: number, m = 1, u = 0) => ([a, d]: B): B => [x + (a * cos(u) - d * sin(u)) * m, y + (a * sin(u) + d * cos(u)) * m]
/** Opakovateľná „náhoda“ do kresby. */
export const kyv = (i: number, k = 1): number => {
  const s = sin(i * 127.1 + k * 311.7) * 43758.5453
  return (s - Math.floor(s)) * 2 - 1
}
export const po = (n: number): readonly number[] => Array.from({ length: n }, (_, i) => i)

// ── Okraje listov: body [t, šírka] od stopky po špičku, pre jednu stranu ──
type Profil = (t: number) => number
export const PROFIL = {
  vajce: (t) => sin(PI * max(0, t) ** 0.62) ** 0.9,
  elipsa: (t) => sin(PI * t) ** 0.8,
  kopija: (t) => sin(PI * max(0, t) ** 0.82) ** 1.15,
  lopatka: (t) => 0.13 + 0.87 * sin(PI * max(0, t) ** 2.3) ** 0.9 * (t > 0.999 ? 0 : 1),
  obvajce: (t) => sin(PI * max(0, t) ** 1.55) ** 0.95,
} satisfies Record<string, Profil>
export const rovny = (p: Profil, sirka: number, n = 10): B[] => po(n + 1).map((i) => [i / n, p(i / n) * sirka])
export const zubkaty = (p: Profil, sirka: number, n: number, hlbka: number, dopredu = 0.75): B[] => [
  [0, 0],
  ...po(n).flatMap((i): B[] => {
    const [a, s] = [(i + 0.12) / n, (i + dopredu) / n]
    return [[a, p(a) * sirka * (1 - hlbka)], [min(0.985, s), p(min(0.985, s)) * sirka]]
  }),
  [1, 0],
]

export interface Tvar {
  /** Stredná žila od stopky po špičku. */
  readonly b: readonly B[]
  readonly strana: readonly B[]
  /** Druhá strana, keď list nie je súmerný. */
  readonly druha?: readonly B[]
  readonly ostre?: boolean
  readonly f: F3
  /** Bočné žily: [odkiaľ na strednej, kam, aká šírka]. */
  readonly zily?: readonly (readonly [number, number, number])[]
  /** Žily idúce popri strednej (konvalinka, skorocel): koľko na každej strane. */
  readonly pozdlzne?: number
  readonly stopka?: number
  readonly farbaZil?: string
}

/** Kresba jedného obrázka: zbiera tvary a farebné prechody; `u` odlíši prechody viacerých kresieb na obrazovke. */
export class Kres {
  readonly #u: string
  readonly #prechody = new Map<string, string>()
  #s = ''
  constructor(u: string) {
    this.#u = u
  }
  #def(kluc: string, tvor: (id: string) => string): string {
    if (!this.#prechody.has(kluc)) this.#prechody.set(kluc, tvor(`${this.#u}${this.#prechody.size}`))
    const id = [...this.#prechody.keys()].indexOf(kluc)
    return `url(#${this.#u}${id})`
  }
  prechod(f: readonly string[], smer = 'x1="0" y1="0" x2="1" y2="1"'): string {
    return this.#def(smer + f.join(), (id) => `<linearGradient id="${id}" ${smer}>${f.map((x, i) => `<stop offset="${c((i / (f.length - 1)) * 100)}%" stop-color="${x}"/>`).join('')}</linearGradient>`)
  }
  ziara(f: readonly string[], cx = 0.36, cy = 0.28, r = 0.8): string {
    return this.#def(`z${cx},${cy},${r}${f.join()}`, (id) => `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="${r}">${f.map((x, i) => `<stop offset="${c((i / (f.length - 1)) * 100)}%" stop-color="${x}"/>`).join('')}</radialGradient>`)
  }
  daj(s: string): this {
    this.#s += s
    return this
  }
  p(d: string, f: string, dalsie = ''): this {
    return this.daj(`<path d="${d}" fill="${f}" ${dalsie}/>`)
  }
  c(d: string, f: string, hrubka: number, o = 1): this {
    return this.daj(`<path d="${d}" fill="none" stroke="${f}" stroke-width="${c(hrubka)}" stroke-linecap="round" stroke-linejoin="round"${o < 1 ? ` opacity="${o}"` : ''}/>`)
  }
  kruh(x: number, y: number, r: number, f: string, o = 1, ry = r, u = 0): this {
    return this.daj(`<ellipse cx="${c(x)}" cy="${c(y)}" rx="${c(r)}" ry="${c(ry)}" fill="${f}"${o < 1 ? ` opacity="${o}"` : ''}${u ? ` transform="rotate(${c(u)} ${c(x)} ${c(y)})"` : ''}/>`)
  }
  /** Všetko, čo nakreslí `co`, posunuté, otočené (v stupňoch) a zväčšené. */
  v(x: number, y: number, u: number, m: number | B, co: () => void): this {
    this.daj(`<g transform="translate(${c(x)} ${c(y)}) rotate(${c(u)}) scale(${typeof m === 'number' ? m : m.join(' ')})">`)
    co()
    return this.daj('</g>')
  }
  /** Stonka: tieň vpravo, svetlo vľavo; `hrubka` dole a hore. */
  stonka(b: readonly B[], hrubka: number | B, f: F3): this {
    const [a, z] = typeof hrubka === 'number' ? [hrubka, hrubka * 0.7] : hrubka
    const s = draha(b)
    const pas = (od: number, kam: number): string => {
      const m = po(9).map((i) => ({ ...s(i / 8), h: a + ((z - a) * i) / 8 }))
      const vedla = (k: number) => m.map(({ b: [x, y], u, h }): B => [x - sin(u) * h * k, y + cos(u) * h * k])
      return hladka([...vedla(od), ...vedla(kam).reverse()], true, 7)
    }
    return this.p(pas(-0.5, 0.5), f[1]).p(pas(0.08, 0.5), f[2], 'opacity="0.62"').p(pas(-0.4, -0.16), f[0], 'opacity="0.8"')
  }
  list(l: Tvar): this {
    const s = draha(l.b)
    const na = (znam: 1 | -1) => ([t, w]: B): B => {
      const { b: [x, y], u } = s(t)
      return [x + sin(u) * w * znam, y - cos(u) * w * znam]
    }
    const [hore, dole] = [l.strana.map(na(1)), (l.druha ?? l.strana).map(na(-1))]
    const stred = po(9).map((i) => s(i / 8).b)
    const spoj = l.ostre ? lomena : (b: readonly B[]) => hladka(b, true, 6.5)
    const cely = spoj([...hore, ...[...dole].reverse()])
    if (l.stopka) {
      const z = s(-l.stopka)
      this.c(hladka([z.b, s(-l.stopka / 2).b, s(0.06).b]), l.f[2], 2.6).c(hladka([z.b, s(-l.stopka / 2).b, s(0.06).b]), l.f[0], 1, 0.7)
    }
    this.p(cely, this.prechod([l.f[0], l.f[1], l.f[1]]), `stroke="${l.f[2]}" stroke-width="0.9" stroke-opacity="0.75" stroke-linejoin="round"`)
    // Odvrátená polovica je v tieni, na prvej leží svetlo.
    this.p(spoj([...stred, ...[...dole].reverse()]), l.f[2], 'opacity="0.34"')
    this.p(hladka([...po(7).map((i) => na(1)([0.14 + i * 0.1, sirkaV(l.strana, 0.14 + i * 0.1) * 0.62])), ...po(7).map((i) => na(1)([0.74 - i * 0.1, sirkaV(l.strana, 0.74 - i * 0.1) * 0.3]))], true), '#ffffff', 'opacity="0.13"')
    const zila = l.farbaZil ?? l.f[0]
    for (const [od, kam, w] of l.zily ?? []) for (const z of [1, -1] as const) {
      const [a, b] = [s(od).b, na(z)([kam, w])]
      const d = hladka([a, na(z)([od + (kam - od) * 0.42, w * 0.52]), b])
      this.c(d, l.f[2], 1.1, 0.32).c(d, zila, 0.7, 0.85)
    }
    for (const i of po(l.pozdlzne ?? 0)) for (const z of [1, -1] as const) {
      const k = (i + 1) / ((l.pozdlzne ?? 0) + 1)
      const d = hladka(po(9).map((j) => na(z)([0.02 + (j / 8) * 0.95, sirkaV(l.strana, 0.02 + (j / 8) * 0.95) * k])))
      this.c(d, l.f[2], 1, 0.35).c(d, zila, 0.6, 0.6)
    }
    const d = hladka(stred)
    return this.c(d, l.f[2], 2, 0.35).c(d, zila, 1.2)
  }
  /** Lupienok od stredu kvetu; `koniec` je tvar špičky. */
  lupen(x: number, y: number, u: number, od: number, kam: number, sirka: number, f: string, koniec: 'gula' | 'zub' | 'srdce' | 'spic' = 'gula', okraj = ''): this {
    const T = premen(x, y, 1, (u * PI) / 180)
    const [r, L, s] = [od, kam - od, sirka / 2]
    const spic: readonly B[] = koniec === 'gula' ? [[r + L * 0.93, -s * 0.7], [r + L, 0], [r + L * 0.93, s * 0.7]] : koniec === 'zub' ? [[r + L * 0.97, -s * 0.72], [r + L * 0.94, -s * 0.3], [r + L, 0], [r + L * 0.94, s * 0.3], [r + L * 0.97, s * 0.72]] : koniec === 'srdce' ? [[r + L * 0.96, -s * 0.78], [r + L, -s * 0.42], [r + L * 0.84, 0], [r + L, s * 0.42], [r + L * 0.96, s * 0.78]] : [[r + L, 0]]
    const b = ([[r, -s * 0.3], [r + L * 0.35, -s * 0.82], [r + L * 0.7, -s], ...spic, [r + L * 0.7, s], [r + L * 0.35, s * 0.82], [r, s * 0.3]] as readonly B[]).map(T)
    return this.p(hladka(b, true, koniec === 'zub' ? 9 : 6), f, okraj && `stroke="${okraj}" stroke-width="0.6" stroke-opacity="0.6"`)
  }
  /** Terč úboru: drobné kvietky v špirálach. */
  terc(x: number, y: number, r: number, ry: number, f: F3, n = 60): this {
    this.kruh(x, y + 1, r, f[2], 1, ry).kruh(x, y, r * 0.96, this.ziara([f[0], f[1], f[2]]), 1, ry * 0.94)
    for (const i of po(n)) {
      const [a, q] = [i * 2.39996, Math.sqrt((i + 0.5) / n) * 0.9]
      this.kruh(x + cos(a) * q * r, y + sin(a) * q * ry, r * 0.085, sin(a) + cos(a) < 0.1 ? f[0] : f[2], sin(a) + cos(a) < 0.1 ? 0.85 : 0.5)
    }
    return this
  }
  hotovo(): string {
    return `<defs>${[...this.#prechody.values()].join('')}</defs>${this.#s}`
  }
}
/** Šírka okraja v mieste `t`. */
export function sirkaV(strana: readonly B[], t: number): number {
  for (let i = 1; i < strana.length; i++) {
    const [a, b] = [strana[i - 1]!, strana[i]!]
    if (t <= b[0] && b[0] > a[0]) return a[1] + ((b[1] - a[1]) * (t - a[0])) / (b[0] - a[0])
  }
  return 0
}
/** Perové žily pre celistvý alebo zúbkatý list. */
export const perove = (p: Profil, sirka: number, n: number, od = 0.06, kam = 0.9, sklon = 0.12): (readonly [number, number, number])[] =>
  po(n).map((i) => {
    const t = od + ((kam - od - sklon) * i) / (n - 1)
    return [t, t + sklon, p(min(0.97, t + sklon)) * sirka * 0.93] as const
  })
