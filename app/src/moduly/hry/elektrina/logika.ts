// SPDX-License-Identifier: MPL-2.0
// Elektrický obvod na doske: súčiastky ležia na hranách mriežky a napätia v uzloch sa naozaj počítajú (metóda uzlových
// napätí). Batéria má vnútorný odpor, dióda prepúšťa jedným smerom, preťažená súčiastka sa spáli. Čisté funkcie.

export const [STLPCOV, RIADKOV] = [6, 7] as const

export const DRUHY = ['drot', 'bateria', 'ziarovka', 'vypinac', 'prepinac', 'odpor', 'led', 'motor', 'bzuciak', 'poistka'] as const
export type Druh = (typeof DRUHY)[number]

/** Hrana z uzla (x, y) doprava (smer 0) alebo nadol (smer 1). Prepínač zaberá dve hrany za sebou a spoločný má stred. */
export interface Hrana {
  readonly x: number
  readonly y: number
  readonly smer: 0 | 1
}
export interface Prvok extends Hrana {
  readonly druh: Druh
  /** Kladný koniec batérie a hrot diódy sú na konci hrany; otočená ich má na začiatku. */
  readonly otocene?: true
  /** Vypínač zapnutý; prepínač prepnutý na koniec. */
  readonly zapnute?: true
  readonly spalene?: true
  /** Patrí k úlohe, nedá sa odobrať ani otočiť. */
  readonly pevne?: true
}

export const NAPATIE = 4.5
const VNUTORNY = 0.4
const DROT = 0.01
const ODPORY: Partial<Readonly<Record<Druh, number>>> = { drot: DROT, ziarovka: 15, odpor: 100, motor: 12, bzuciak: 60, poistka: 0.05 }
const [LED_NAPATIE, LED_ODPOR] = [2, 10]
const MENOVITY_VYKON = (NAPATIE * NAPATIE) / 15
/** Kedy sa čo spáli. */
const HRANICE = { ziarovka: 3.2, led: 0.08, poistka: 1.2 } as const
const SKRAT = 3

export const kluc = (h: Hrana): string => `${h.smer}${h.x}${h.y}`
export const dlzka = (druh: Druh): 1 | 2 => (druh === 'prepinac' ? 2 : 1)
/** Všetky hrany, na ktorých prvok leží. */
export const hrany = (p: Pick<Prvok, 'druh' | 'x' | 'y' | 'smer'>): Hrana[] =>
  Array.from({ length: dlzka(p.druh) }, (_, i) => ({ x: p.x + (p.smer === 0 ? i : 0), y: p.y + (p.smer === 1 ? i : 0), smer: p.smer }))
export const naDoske = (h: Hrana): boolean => h.x >= 0 && h.y >= 0 && h.x + (h.smer === 0 ? 1 : 0) < STLPCOV && h.y + (h.smer === 1 ? 1 : 0) < RIADKOV
const uzol = (x: number, y: number) => y * STLPCOV + x
const konce = (h: Hrana): readonly [number, number] => [uzol(h.x, h.y), uzol(h.x + (h.smer === 0 ? 1 : 0), h.y + (h.smer === 1 ? 1 : 0))]

export interface Meranie {
  /** Prúd v smere hrany (doprava, nadol) v ampéroch. */
  readonly prud: number
  /** Napätie na súčiastke vo voltoch, kladné v smere prúdu. */
  readonly napatie: number
}
export interface Vysledok {
  /** Podľa `kluc` hrany; prepínač má obe svoje hrany. */
  readonly merania: ReadonlyMap<string, Meranie>
  /** Napätie uzlov od 0 (najnižšie v obvode) po 1 (najvyššie); bez batérie nič. */
  readonly uzly: ReadonlyMap<number, number>
  readonly skrat: boolean
}

interface Vetva {
  readonly kluc: string
  readonly a: number
  readonly b: number
  readonly odpor: number
  /** Zdroj napätia v smere a → b vo vetve (kladný pól na b). */
  readonly zdroj: number
}

function vetvy(prvky: readonly Prvok[], svietia: ReadonlySet<string>): Vetva[] {
  const v: Vetva[] = []
  for (const p of prvky) {
    if (p.spalene) continue
    const h = hrany(p)
    const [a, b] = konce(h[0]!)
    const k = kluc(p)
    if (p.druh === 'prepinac') {
      const [s, c] = konce(h[1]!)
      v.push(p.zapnute ? { kluc: kluc(h[1]!), a: s, b: c, odpor: DROT, zdroj: 0 } : { kluc: k, a, b, odpor: DROT, zdroj: 0 })
    } else if (p.druh === 'vypinac') {
      if (p.zapnute) v.push({ kluc: k, a, b, odpor: DROT, zdroj: 0 })
    } else if (p.druh === 'bateria') v.push({ kluc: k, a, b, odpor: VNUTORNY, zdroj: p.otocene ? -NAPATIE : NAPATIE })
    else if (p.druh === 'led') {
      if (svietia.has(k)) v.push({ kluc: k, a, b, odpor: LED_ODPOR, zdroj: p.otocene ? LED_NAPATIE : -LED_NAPATIE })
    } else v.push({ kluc: k, a, b, odpor: ODPORY[p.druh]!, zdroj: 0 })
  }
  return v
}

/** Gaussova eliminácia s výberom hlavného prvku; uzlov je najviac 42. */
function vyriesSustavu(m: number[][]): number[] {
  const n = m.length
  for (let i = 0; i < n; i++) {
    let p = i
    for (let r = i + 1; r < n; r++) if (Math.abs(m[r]![i]!) > Math.abs(m[p]![i]!)) p = r
    ;[m[i], m[p]] = [m[p]!, m[i]!]
    for (let r = i + 1; r < n; r++) {
      const q = m[r]![i]! / m[i]![i]!
      if (q !== 0) for (let c = i; c <= n; c++) m[r]![c]! -= q * m[i]![c]!
    }
  }
  const x = Array<number>(n).fill(0)
  for (let i = n - 1; i >= 0; i--) {
    let s = m[i]![n]!
    for (let c = i + 1; c < n; c++) s -= m[i]![c]! * x[c]!
    x[i] = s / m[i]![i]!
  }
  return x
}

function napatia(v: readonly Vetva[]): Map<number, number> {
  const uzly = [...new Set(v.flatMap((x) => [x.a, x.b]))]
  const kde = new Map(uzly.map((u, i) => [u, i]))
  const m = uzly.map((_, i) => uzly.map((__, j) => (i === j ? 1e-7 : 0)).concat(0))
  for (const { a, b, odpor, zdroj } of v) {
    const [i, j, g] = [kde.get(a)!, kde.get(b)!, 1 / odpor]
    m[i]![i]! += g
    m[j]![j]! += g
    m[i]![j]! -= g
    m[j]![i]! -= g
    m[i]![uzly.length]! -= g * zdroj
    m[j]![uzly.length]! += g * zdroj
  }
  const x = vyriesSustavu(m)
  return new Map(uzly.map((u, i) => [u, x[i]!]))
}

/** Prúdy a napätia v obvode tak, ako je; nič sa pritom nepáli. */
export function spocitaj(prvky: readonly Prvok[]): Vysledok {
  let svietia = new Set(prvky.filter((p) => p.druh === 'led').map(kluc))
  const ledky = prvky.filter((p) => p.druh === 'led' && !p.spalene)
  let v = vetvy(prvky, svietia)
  let n = napatia(v)
  // Dióda buď vedie, alebo nie; skúša sa, kým to s napätím všade súhlasí.
  for (let i = 0; i < 40; i++) {
    const dalsie = new Set<string>()
    for (const p of ledky) {
      const [a, b] = konce(p)
      const u = ((n.get(a) ?? 0) - (n.get(b) ?? 0)) * (p.otocene ? -1 : 1)
      if (u > LED_NAPATIE - 1e-6) dalsie.add(kluc(p))
    }
    const rovnake = dalsie.size === svietia.size && [...dalsie].every((k) => svietia.has(k))
    svietia = dalsie
    if (rovnake) break
    v = vetvy(prvky, svietia)
    n = napatia(v)
  }
  const merania = new Map<string, Meranie>()
  for (const x of v) {
    const rozdiel = (n.get(x.a) ?? 0) - (n.get(x.b) ?? 0)
    const prud = (rozdiel + x.zdroj) / x.odpor
    merania.set(x.kluc, { prud: Math.abs(prud) < 1e-5 ? 0 : prud, napatie: rozdiel })
  }
  const maBateriu = prvky.some((p) => p.druh === 'bateria')
  return { merania, uzly: maBateriu ? odNuly(n, v) : new Map(), skrat: prvky.some((p) => p.druh === 'bateria' && Math.abs(merania.get(kluc(p))?.prud ?? 0) > SKRAT) }
}

/** V každej spojenej časti s batériou 0 až 1; časť bez napätia vynechá. */
function odNuly(n: ReadonlyMap<number, number>, v: readonly Vetva[]): Map<number, number> {
  const rodic = new Map([...n.keys()].map((u) => [u, u]))
  const koren = (u: number): number => (rodic.get(u) === u ? u : koren(rodic.get(u)!))
  for (const { a, b } of v) rodic.set(koren(a), koren(b))
  const casti = new Map<number, number[]>()
  for (const x of n.keys()) casti.set(koren(x), [...(casti.get(koren(x)) ?? []), x])
  const von = new Map<number, number>()
  for (const uzly of casti.values()) {
    const u = uzly.map((x) => n.get(x)!)
    const [min, max] = [Math.min(...u), Math.max(...u)]
    if (max - min > 0.05) for (const x of uzly) von.set(x, (n.get(x)! - min) / (max - min))
  }
  return von
}

const preteka = (p: Prvok, m: Meranie | undefined): boolean => {
  if (!m) return false
  if (p.druh === 'ziarovka') return m.prud * m.prud * 15 > HRANICE.ziarovka
  if (p.druh === 'led') return Math.abs(m.prud) > HRANICE.led
  return p.druh === 'poistka' && Math.abs(m.prud) > HRANICE.poistka
}
/** Obvod po zapnutí: čo nevydrží, spáli sa (poistka prvá) a počíta sa znova. */
export function zapni(prvky: readonly Prvok[]): { readonly prvky: readonly Prvok[]; readonly vysledok: Vysledok; readonly spalene: readonly Prvok[] } {
  const spalene: Prvok[] = []
  let teraz = prvky
  for (;;) {
    const vysledok = spocitaj(teraz)
    const zle = teraz.filter((p) => !p.spalene && preteka(p, vysledok.merania.get(kluc(p))))
    if (zle.length === 0) return { prvky: teraz, vysledok, spalene }
    const naraz = new Set(zle.some((p) => p.druh === 'poistka') ? zle.filter((p) => p.druh === 'poistka') : zle)
    spalene.push(...naraz)
    teraz = teraz.map((p) => (naraz.has(p) ? { ...p, spalene: true as const } : p))
  }
}

/** Ako veľmi spotrebič pracuje: svetlo 0 až 1 (silnejšie až 2), motorček so smerom, bzučiak 0 alebo 1. */
export function cinnost(p: Prvok, v: Vysledok): number {
  const m = v.merania.get(kluc(p))
  if (!m || p.spalene) return 0
  if (p.druh === 'ziarovka') return Math.min(2, (m.prud * m.prud * 15) / MENOVITY_VYKON)
  if (p.druh === 'led') return Math.min(1.6, Math.abs(m.prud) / 0.022)
  if (p.druh === 'motor') return m.napatie / NAPATIE
  return p.druh === 'bzuciak' && Math.abs(m.napatie) > 1.8 ? 1 : 0
}
export const ide = (p: Prvok, v: Vysledok): boolean => Math.abs(cinnost(p, v)) > 0.05
export const SPOTREBICE: ReadonlySet<Druh> = new Set<Druh>(['ziarovka', 'led', 'motor', 'bzuciak'])
export const SPINACE: ReadonlySet<Druh> = new Set<Druh>(['vypinac', 'prepinac'])
export const OTOCNE: ReadonlySet<Druh> = new Set<Druh>(['bateria', 'led'])

// ── Skladanie ──
/** Čo na hrane leží. */
export const naHrane = (prvky: readonly Prvok[], h: Hrana): Prvok | undefined => prvky.find((p) => hrany(p).some((x) => kluc(x) === kluc(h)))
/** Položí prvok; drôt, ktorý je pod ním, ustúpi. Keď sa nezmestí, vráti to isté. */
export function poloz(prvky: readonly Prvok[], novy: Prvok): readonly Prvok[] {
  const miesta = hrany(novy)
  if (!miesta.every(naDoske)) return prvky
  const pod = miesta.map((h) => naHrane(prvky, h)).filter((p) => p !== undefined)
  if (pod.some((p) => p.pevne || (p.druh !== 'drot' && p !== pod[0]) || (p.druh !== 'drot' && novy.druh === 'drot'))) return prvky
  if (pod.some((p) => p.druh === novy.druh && novy.druh === 'drot')) return prvky
  return [...prvky.filter((p) => !pod.includes(p)), novy]
}
export const bez = (prvky: readonly Prvok[], p: Prvok): readonly Prvok[] => (p.pevne ? prvky : prvky.filter((x) => x !== p))
export const prepni = (prvky: readonly Prvok[], p: Prvok): readonly Prvok[] =>
  prvky.map((x) => {
    if (x !== p) return x
    const { zapnute, ...ostatne } = x
    return zapnute ? ostatne : { ...ostatne, zapnute: true as const }
  })
export const otoc = (prvky: readonly Prvok[], p: Prvok): readonly Prvok[] =>
  prvky.map((x) => {
    if (x !== p || x.pevne) return x
    const { otocene, ...ostatne } = x
    return otocene ? ostatne : { ...ostatne, otocene: true as const }
  })
export const vymen = (prvky: readonly Prvok[], p: Prvok): readonly Prvok[] =>
  prvky.map((x) => {
    if (x !== p) return x
    const { spalene: _, ...cely } = x
    return cely
  })
/** Drôty po lomenej čiare medzi uzlami. */
export function cesta(...body: readonly (readonly [number, number])[]): Prvok[] {
  return body.slice(1).flatMap(([x2, y2], i) => {
    const [x1, y1] = body[i]!
    return x1 === x2
      ? Array.from({ length: Math.abs(y2 - y1) }, (_, k): Prvok => ({ druh: 'drot', x: x1, y: Math.min(y1, y2) + k, smer: 1 }))
      : Array.from({ length: Math.abs(x2 - x1) }, (_, k): Prvok => ({ druh: 'drot', x: Math.min(x1, x2) + k, y: y1, smer: 0 }))
  })
}

/** Uložený stôl z inej verzie alebo pokazený sa odmietne. */
export function overStol(x: unknown): readonly Prvok[] | undefined {
  if (!Array.isArray(x) || x.length > 200) return undefined
  const obsadene = new Set<string>()
  for (const p of x as readonly Partial<Prvok>[]) {
    if (!p || !DRUHY.includes(p.druh!) || !Number.isInteger(p.x) || !Number.isInteger(p.y) || (p.smer !== 0 && p.smer !== 1)) return undefined
    for (const h of hrany(p as Prvok)) {
      if (!naDoske(h) || obsadene.has(kluc(h))) return undefined
      obsadene.add(kluc(h))
    }
  }
  return x as readonly Prvok[]
}

/** Obvod vo všetkých polohách spínačov, aké môžu nastať. */
export function polohy(prvky: readonly Prvok[]): { readonly zapnute: readonly boolean[]; readonly prvky: readonly Prvok[]; readonly vysledok: Vysledok }[] {
  const spinace = prvky.filter((p) => SPINACE.has(p.druh))
  return Array.from({ length: 2 ** Math.min(6, spinace.length) }, (_, maska) => {
    const zapnute = spinace.map((_s, i) => (maska >> i) % 2 === 1)
    let nove: readonly Prvok[] = prvky
    spinace.forEach((s, i) => {
      if (!!s.zapnute !== zapnute[i]) nove = prepni(nove, s)
    })
    const z = zapni(nove)
    return { zapnute, prvky: z.prvky, vysledok: z.vysledok }
  })
}
