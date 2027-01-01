// SPDX-License-Identifier: MPL-2.0
// Omaľovánky: každá mandala je pár riadkov čísel, tvary z nich vzniknú vždy rovnaké. Neskorší kruh leží na skoršom, preto
// sa píšu od okraja do stredu. Plôška je jeden kus, na ktorý sa dá ťuknúť; kruh sú všetky rovnaké plôšky.

import { DUHA, ODTIENOV_DUHY, POSLEDNA, SADY, type Sada } from '../tvorive/farby'

/** Polomer mandaly; papier je o kúsok väčší. */
export const POLOMER = 1000
export const PAPIER = 1040

/**
 * L lupeň, T lupeň širší pri strede, K kvapka, P plameň so špicou, O oblúk, S srdce, H hrot, V tehlička medzi dvoma kružnicami,
 * B guľôčka, D celý kruh.
 */
type Tvar = 'L' | 'T' | 'K' | 'P' | 'O' | 'S' | 'H' | 'V' | 'B' | 'D'
/** `sirka` 1 = susedia sa práve dotýkajú; `posun` je otočenie v dieloch kruhu; `drobne` sa vyfarbia vždy naraz. */
type Kruh = readonly [tvar: Tvar, pocet: number, od: number, po: number, sirka?: number, posun?: number, drobne?: 1]

const D = (r: number): Kruh => ['D', 1, 0, r]

export const MANDALY = {
  lekno: [D(1000), ['L', 12, 480, 985, 1, 0.5], ['L', 12, 330, 860, 1, 0], ['T', 12, 470, 740, 0.5, 0, 1], D(440), ['B', 24, 385, 425, 1, 0, 1], ['L', 6, 120, 375, 0.98, 0], D(165), ['K', 6, 15, 140, 0.8, 0.5, 1]],
  srdiecka: [D(1000), ['B', 10, 890, 965, 1, 0.5, 1], ['S', 10, 520, 920, 0.98, 0], ['S', 10, 640, 830, 0.5, 0, 1], ['T', 10, 560, 800, 0.34, 0.5, 1], D(560), ['O', 8, 300, 535, 0.98, 0], ['B', 8, 390, 460, 1, 0, 1], D(320), ['S', 5, 20, 300, 0.95, 0]],
  hviezda: [D(1000), ['H', 16, 640, 985, 0.98, 0.5, 1], ['L', 8, 560, 960, 0.74, 0.5], ['B', 8, 770, 850, 1, 0.5, 1], D(660), ['H', 8, 380, 975, 1.25, 0], ['O', 8, 330, 620, 0.94, 0.5], ['B', 8, 470, 550, 1, 0.5, 1], D(360), ['H', 8, 150, 345, 1, 0, 1], D(165), ['B', 1, -80, 80, 1, 0, 1]],
  slniecko: [D(1000), ['P', 12, 620, 990, 0.96, 0.5], ['O', 12, 540, 870, 0.96, 0], ['B', 12, 690, 770, 1, 0, 1], D(600), ['K', 8, 300, 585, 0.96, 0], ['B', 8, 455, 530, 1, 0, 1], D(330), ['P', 6, 130, 400, 0.96, 0.5], D(185), ['B', 8, 105, 150, 1, 0, 1]],
  kvet: [D(1000), ['B', 12, 860, 950, 1, 0.5, 1], ['O', 6, 420, 900, 0.82, 0.5], ['L', 6, 560, 840, 0.44, 0.5, 1], ['L', 6, 330, 985, 0.62, 0], ['H', 6, 420, 860, 0.34, 0, 1], D(450), ['V', 6, 265, 435, 0.93, 0.5], ['B', 6, 315, 385, 1, 0.5, 1], D(245), ['L', 6, 0, 235, 0.98, 0, 1]],
  ruza: [D(1000), ['O', 10, 560, 985, 1, 0.5], ['O', 10, 420, 830, 1, 0], ['O', 8, 300, 650, 1, 0.5], ['O', 6, 170, 480, 1, 0], ['O', 5, 60, 310, 1, 0.5], D(150)],
  pav: [D(1000), ['K', 12, 450, 985, 1, 0], ['K', 12, 620, 940, 0.66, 0, 1], ['B', 12, 780, 890, 1, 0, 1], ['T', 12, 480, 740, 0.42, 0.5, 1], D(550), ['V', 8, 375, 535, 0.94, 0], ['B', 8, 420, 490, 1, 0, 1], D(355), ['K', 6, 90, 345, 0.98, 0.5], D(130)],
  listky: [D(1000), ['L', 16, 640, 985, 0.96, 0], ['L', 16, 720, 920, 0.4, 0, 1], ['B', 16, 905, 960, 1, 0.5, 1], D(670), ['L', 12, 350, 720, 0.94, 0.5], ['L', 12, 440, 630, 0.38, 0.5, 1], D(420), ['L', 6, 60, 450, 0.98, 0], ['L', 6, 150, 370, 0.4, 0, 1], D(110)],
  rosa: [D(1000), ['T', 12, 640, 985, 0.94, 0], ['B', 12, 850, 950, 1, 0.5, 1], ['B', 12, 700, 800, 1, 0, 1], D(650), ['K', 8, 330, 640, 0.95, 0.5], ['B', 8, 480, 580, 1, 0.5, 1], ['T', 8, 400, 620, 0.3, 0, 1], D(370), ['S', 6, 90, 360, 0.95, 0], D(110)],
  okno: [D(1000), ['V', 12, 790, 980, 0.95, 0.5], ['B', 12, 845, 925, 1, 0.5, 1], D(770), ['O', 12, 490, 755, 0.96, 0], ['S', 12, 560, 700, 0.5, 0, 1], D(510), ['V', 8, 330, 495, 0.94, 0.5], D(315), ['K', 6, 30, 305, 0.98, 0]],
} as const satisfies Record<string, readonly Kruh[]>
export type IdMandaly = keyof typeof MANDALY
export const ID_MANDAL = Object.keys(MANDALY) as readonly IdMandaly[]

type Bod = readonly [x: number, y: number]
/** Dva riadiace body a cieľ kubickej krivky. */
type Krivka = readonly [Bod, Bod, Bod]

export interface Ploska {
  /** Poradie kruhu v MANDALY. */
  readonly kruh: number
  readonly vKruhu: number
  readonly uhol: number
  /** Obrys pre SVG aj plátno. */
  readonly d: string
  /** Ten istý obrys ako mnohouholník, na hľadanie pod prstom. */
  readonly obrys: readonly Bod[]
  readonly stred: Bod
}
export interface PopisKruhu { readonly pocet: number; readonly drobne: boolean; readonly od: number; readonly po: number; readonly prva: number; /** Guľôčka sa dá trafiť aj vedľa. */ readonly gulocka: boolean }
export interface Mandala { readonly id: IdMandaly; readonly plosky: readonly Ploska[]; readonly kruhy: readonly PopisKruhu[] }

/** Pravá polovica tvaru: [vzdialenosť od stredu 0–1, šírka 0–1]; ľavá je zrkadlo. `kde` hovorí, kde je tvar najširší. */
const TVARY: Readonly<Record<'L' | 'T' | 'K' | 'P' | 'O' | 'S' | 'H', { readonly kde: number; readonly zac: Bod; readonly k: readonly Krivka[] }>> = {
  L: { kde: 0.52, zac: [0, 0], k: [[[0.14, 0.55], [0.34, 1], [0.52, 1]], [[0.72, 1], [0.9, 0.42], [1, 0]]] },
  T: { kde: 0.3, zac: [0, 0], k: [[[0, 0.6], [0.12, 1], [0.3, 1]], [[0.55, 1], [0.72, 0.28], [1, 0]]] },
  K: { kde: 0.7, zac: [0, 0], k: [[[0.3, 0.22], [0.46, 1], [0.7, 1]], [[0.88, 1], [1, 0.58], [1, 0]]] },
  P: { kde: 0.3, zac: [0, 0.72], k: [[[0.14, 0.98], [0.4, 1.12], [0.6, 0.68]], [[0.74, 0.36], [0.88, 0.16], [1, 0]]] },
  O: { kde: 0.55, zac: [0, 0.8], k: [[[0.2, 0.94], [0.4, 1], [0.55, 1]], [[0.84, 1], [1, 0.58], [1, 0]]] },
  S: { kde: 0.72, zac: [0, 0], k: [[[0.2, 0.34], [0.46, 1], [0.72, 1]], [[0.95, 1], [1.08, 0.3], [0.84, 0]]] },
  H: { kde: 0.05, zac: [0, 1], k: [[[0.33, 0.56], [0.66, 0.24], [1, 0]]] },
}

const otoc = ([x, y]: Bod, u: number): Bod => [x * Math.cos(u) - y * Math.sin(u), x * Math.sin(u) + y * Math.cos(u)]
const z1 = (v: number) => String(Math.round(v * 10) / 10)
const ciel = (b: Bod) => `${z1(b[0])} ${z1(b[1])}`

/** Tvar v osi nahor: začiatok a krivky dookola. */
function obrys([tvar, pocet, od, po, sirka = 1]: Kruh): { readonly zac: Bod; readonly k: readonly Krivka[] } {
  if (tvar === 'D' || tvar === 'B') {
    const [r, s, q] = tvar === 'D' ? [po, 0, po * 0.5523] : [(po - od) / 2, -(od + po) / 2, ((po - od) / 2) * 0.5523]
    return { zac: [0, s - r], k: [[[q, s - r], [r, s - q], [r, s]], [[r, s + q], [q, s + r], [0, s + r]], [[-q, s + r], [-r, s + q], [-r, s]], [[-r, s - q], [-q, s - r], [0, s - r]]] }
  }
  if (tvar === 'V') {
    const a = (Math.PI / pocet) * sirka
    const q = (4 / 3) * Math.tan(a / 2)
    const na = (r: number, u: number): Bod => [r * Math.sin(u), -r * Math.cos(u)]
    /** Bod na dotyčnici k oblúku. */
    const dot = (r: number, u: number, s: number): Bod => [r * (Math.sin(u) + s * q * Math.cos(u)), -r * (Math.cos(u) - s * q * Math.sin(u))]
    const [p1, p2, p3, p4] = [na(od, -a), na(po, -a), na(po, a), na(od, a)]
    return { zac: p1, k: [[p1, p2, p2], [dot(po, -a, 1), dot(po, a, -1), p3], [p3, p4, p4], [dot(od, a, -1), dot(od, -a, 1), p1]] }
  }
  const t = TVARY[tvar]
  const [h, w] = [po - od, Math.tan(Math.PI / pocet) * (od + (po - od) * t.kde) * sirka]
  const m = ([r, v]: Bod, strana: 1 | -1): Bod => [v * w * strana, -(od + r * h)]
  const body = [t.zac, ...t.k.flat()]
  const dolava = body.map((b) => m(b, -1)).reverse()
  const krivky: Krivka[] = t.k.map(([a, b, c]) => [m(a, 1), m(b, 1), m(c, 1)])
  for (let i = 1; i < dolava.length; i += 3) krivky.push([dolava[i]!, dolava[i + 1]!, dolava[i + 2]!])
  return { zac: m(t.zac, 1), k: krivky }
}

const hotove = new Map<IdMandaly, Mandala>()
export function mandala(id: IdMandaly): Mandala {
  const uz = hotove.get(id)
  if (uz) return uz
  const plosky: Ploska[] = []
  const kruhy: PopisKruhu[] = []
  for (const [kruh, popis] of (MANDALY[id] as readonly Kruh[]).entries()) {
    const [tvar, pocet, od, po, , posun = 0, drobne] = popis
    const o = obrys(popis)
    kruhy.push({ pocet, drobne: drobne === 1, od, po, prva: plosky.length, gulocka: tvar === 'B' })
    for (let i = 0; i < pocet; i++) {
      const uhol = ((i + posun) * 2 * Math.PI) / pocet
      const zac = otoc(o.zac, uhol)
      const k = o.k.map((x) => x.map((b) => otoc(b, uhol)) as unknown as Krivka)
      const body: Bod[] = [zac]
      for (const [a, b, c] of k) {
        const p = body.at(-1)!
        for (let j = 1; j <= 10; j++) {
          const [t, s] = [j / 10, 1 - j / 10]
          const os = (n: 0 | 1) => s ** 3 * p[n] + 3 * s * s * t * a[n] + 3 * s * t * t * b[n] + t ** 3 * c[n]
          body.push([os(0), os(1)])
        }
      }
      plosky.push({ kruh, vKruhu: i, uhol, d: `M${ciel(zac)}${k.map((x) => `C${x.map(ciel).join(' ')}`).join('')}Z`, obrys: body, stred: otoc([0, tvar === 'D' ? 0 : -(od + po) / 2], uhol) })
    }
  }
  const m: Mandala = { id, plosky, kruhy }
  hotove.set(id, m)
  return m
}

function vnutri(obrys: readonly Bod[], x: number, y: number): boolean {
  let je = false
  for (let i = 0, j = obrys.length - 1; i < obrys.length; j = i++) {
    const [[ax, ay], [bx, by]] = [obrys[i]!, obrys[j]!]
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) je = !je
  }
  return je
}

/** Ktorá plôška je pod prstom: tá, čo leží navrchu. Guľôčka je menšia než prst, preto stačí ťuknúť tesne vedľa. */
export function podPrstom(m: Mandala, x: number, y: number): number | undefined {
  for (let i = m.plosky.length - 1; i >= 0; i--) {
    const p = m.plosky[i]!
    const k = m.kruhy[p.kruh]!
    if (k.gulocka ? Math.hypot(x - p.stred[0], y - p.stred[1]) <= (k.po - k.od) / 2 + 40 : vnutri(p.obrys, x, y)) return i
  }
  return undefined
}

/** Všetky plôšky toho istého kruhu. */
export const rovnake = (m: Mandala, i: number): readonly number[] => {
  const { prva, pocet } = m.kruhy[m.plosky[i]!.kruh]!
  return Array.from({ length: pocet }, (_, j) => prva + j)
}

// ───────── Vyfarbovanie ─────────

/** Číslo farby každej plôšky, 0 = nevyfarbená. */
export type Vyplne = readonly number[]
export const prazdne = (m: Mandala): Vyplne => m.plosky.map(() => 0)
export const hotova = (v: Vyplne): boolean => v.length > 0 && v.every((f) => f > 0)
export const zacata = (v: Vyplne | undefined): boolean => v?.some((f) => f > 0) === true

/** Vyfarbí plôšku alebo celý kruh. Dúha dá každej plôške v kruhu iný odtieň a ďalšie ťuknutie ju pootočí. */
export function vyfarbi(m: Mandala, v: Vyplne, i: number, farba: number, vsetky: boolean): Vyplne {
  const kruh = m.kruhy[m.plosky[i]!.kruh]!
  const ktore = new Set(vsetky || kruh.drobne ? rovnake(m, i) : [i])
  const pootoc = farba === DUHA && v[i]! >= DUHA ? (v[i]! - DUHA + 4) % ODTIENOV_DUHY : undefined
  const odtien = (p: Ploska) => {
    const zaciatok = pootoc === undefined ? p.kruh * 5 : pootoc - Math.round((m.plosky[i]!.vKruhu * ODTIENOV_DUHY) / kruh.pocet) + ODTIENOV_DUHY
    return DUHA + ((zaciatok + Math.round((p.vKruhu * ODTIENOV_DUHY) / kruh.pocet)) % ODTIENOV_DUHY)
  }
  const nove = v.map((stara, j) => (!ktore.has(j) ? stara : farba === DUHA ? odtien(m.plosky[j]!) : farba))
  return nove.every((f, j) => f === v[j]) ? v : nove
}

/** Kam skočí šípka: do strán po kruhu, hore von a dole k stredu na najbližšiu plôšku. Drobné plôšky a celý kruh sú jedna zastávka. */
export function susedna(m: Mandala, i: number, kam: 'vlavo' | 'vpravo' | 'hore' | 'dole'): number {
  const p = m.plosky[i]!
  const k = m.kruhy[p.kruh]!
  const sam = k.pocet === 1 || k.drobne
  if (!sam && (kam === 'vlavo' || kam === 'vpravo')) return k.prva + ((p.vKruhu + (kam === 'vpravo' ? 1 : k.pocet - 1)) % k.pocet)
  const poradie = m.kruhy.map((x, kruh) => ({ kruh, r: x.pocet === 1 ? x.po : (x.od + x.po) / 2 })).sort((a, b) => a.r - b.r)
  const kde = poradie.findIndex((x) => x.kruh === p.kruh)
  const dalsi = poradie[(kde + (kam === 'hore' || kam === 'vpravo' ? 1 : poradie.length - 1)) % poradie.length]!
  const v = m.kruhy[dalsi.kruh]!
  const rozdiel = (j: number) => 1 - Math.cos(m.plosky[j]!.uhol - p.uhol)
  return Array.from({ length: v.drobne ? 1 : v.pocet }, (_, j) => v.prva + j).reduce((a, b) => (rozdiel(b) < rozdiel(a) - 1e-9 ? b : a))
}

// ───────── Uloženie ─────────

export interface Nastavenie {
  readonly noc: boolean
  readonly sada: Sada
  readonly farba: number
  /** Jedno ťuknutie vyfarbí celý kruh. */
  readonly vsetky: boolean
}
export const ZACIATOK: Nastavenie = { noc: false, sada: 'ziarive', farba: 11, vsetky: false }

const jeMandala = (id: unknown): id is IdMandaly => ID_MANDAL.includes(id as IdMandaly)

/** Čo nesedí s touto verziou (iný počet plôšok, neznáma farba), sa zahodí a ostatné mandaly ostanú. */
export function rozbal(x: unknown): { readonly nastavenie: Nastavenie; readonly vyplne: Partial<Record<IdMandaly, Vyplne>>; readonly otvorena: IdMandaly | undefined } {
  const objekt = (o: unknown) => (typeof o === 'object' && o !== null ? o : {}) as Record<string, unknown>
  const [o, n] = [objekt(x), objekt(objekt(x)['n'])]
  const v = objekt(o['v'])
  const f = n['farba']
  return {
    nastavenie: {
      noc: n['noc'] === true,
      sada: SADY.includes(n['sada'] as Sada) ? (n['sada'] as Sada) : ZACIATOK.sada,
      farba: Number.isInteger(f) && (f as number) >= 1 && (f as number) <= DUHA ? (f as number) : ZACIATOK.farba,
      vsetky: n['vsetky'] === true,
    },
    vyplne: Object.fromEntries(ID_MANDAL.flatMap((id) => {
      const p = v[id]
      return Array.isArray(p) && p.length === mandala(id).plosky.length && p.every((c) => Number.isInteger(c) && c >= 0 && c <= POSLEDNA) ? [[id, p as Vyplne]] : []
    })),
    otvorena: jeMandala(o['o']) ? o['o'] : undefined,
  }
}
