// SPDX-License-Identifier: MPL-2.0
// Hydraulika: potrubie pod zemou a zariadenia nad ňou. Tlak v uzloch a prietok v hadiciach sa počítajú v každom kroku,
// valec sa vysúva podľa toho, koľko oleja doň naozaj pritečie. Tlak je v baroch, prietok v litroch za sekundu.

export const [STLPCOV, RIADKOV] = [6, 5] as const
/** Čo sa kladie na hranu medzi dvoma uzlami; rozvádzač zaberá celé políčko (ľavý horný uzol). */
export const DRUHY = ['hadica', 'ventil', 'skrtenie', 'spatny', 'poistny', 'rozvadzac'] as const
export type Druh = (typeof DRUHY)[number]
export interface Hrana {
  readonly x: number
  readonly y: number
  readonly smer: 0 | 1
}
export interface Prvok extends Hrana {
  readonly druh: Druh
  /** Ventil otvorený; rozvádzač prepnutý do druhej polohy. */
  readonly zapnute?: true
  /** Spätný a poistný ventil púšťa z konca hrany na začiatok. */
  readonly otocene?: true
  readonly prasknute?: true
}
export type Typ = 'auto' | 'zavazie' | 'vajcia' | 'koleso' | 'most'
export interface Zariadenie {
  readonly id: string
  readonly typ: Typ
  /** Stĺpec prípojky v hornom riadku; dvojčinné zariadenie má druhú o stĺpec ďalej. */
  readonly x: number
  /** Kilogramy, ktoré piest dvíha. */
  readonly kg: number
  /** Plocha piesta v cm². */
  readonly plocha: number
}
export interface Rozvod {
  readonly zariadenia: readonly Zariadenie[]
  readonly pumpa: { readonly x: number; readonly tlak: number; readonly presakuje?: true }
  /** Stĺpec prípojky nádrže v dolnom riadku. */
  readonly nadrz: number
}
export const DVOJCINNE: ReadonlySet<Typ> = new Set<Typ>(['koleso', 'most'])
/** Koľko hadica vydrží. */
export const PEVNOST = 220
export const POISTNY_TLAK = 150
const [HADICA, SKRTENIE, PUMPA_R, VALEC_R, KOLESO_R] = [2, 900, 260, 60, 300] as const
/** Trenie piesta v baroch: bez neho by sa valec chvel. */
const TRENIE = 2
/** Zdvih valca v centimetroch. */
const ZDVIH = 60

export const kluc = (p: Pick<Prvok, 'x' | 'y' | 'smer' | 'druh'>): string => (p.druh === 'rozvadzac' ? `r${p.x}${p.y}` : `${p.smer}${p.x}${p.y}`)
export const naDoske = (h: Hrana): boolean => h.x >= 0 && h.y >= 0 && h.x + (h.smer === 0 ? 1 : 0) < STLPCOV && h.y + (h.smer === 1 ? 1 : 0) < RIADKOV
export const uzol = (x: number, y: number): number => y * STLPCOV + x
const konce = (h: Hrana): readonly [number, number] => [uzol(h.x, h.y), uzol(h.x + (h.smer === 0 ? 1 : 0), h.y + (h.smer === 1 ? 1 : 0))]
const ZEM = -1

/** Tlak, ktorý treba na zdvihnutie bremena. */
export const tlakBremena = (z: Zariadenie): number => (DVOJCINNE.has(z.typ) && z.typ === 'koleso' ? 0 : (z.kg * 9.81) / z.plocha / 10)

export interface Stav {
  /** 0 dole, 1 hore; koleso má otočenie. */
  readonly poloha: Readonly<Record<string, number>>
}
export interface Krok {
  readonly stav: Stav
  readonly tlak: ReadonlyMap<number, number>
  /** Prietok v smere hrany; rozvádzač má kľúče `r<xy>P` a `r<xy>T`. */
  readonly prietok: ReadonlyMap<string, number>
  /** Zmena polohy za sekundu. */
  readonly rychlost: Readonly<Record<string, number>>
  readonly praskla?: Prvok
}
interface Vetva {
  readonly kluc: string
  readonly a: number
  readonly b: number
  readonly odpor: number
  /** O koľko musí byť tlak na `a` väčší než na `b`, aby začalo tiecť z a do b. */
  readonly prah: number
}

function vyries(v: readonly Vetva[]): Map<number, number> {
  const uzly = [...new Set(v.flatMap((x) => [x.a, x.b]))].filter((u) => u !== ZEM)
  const kde = new Map(uzly.map((u, i) => [u, i]))
  const n = uzly.length
  const m = uzly.map((_, i) => uzly.map((__, j) => (i === j ? 1e-9 : 0)).concat(0))
  for (const { a, b, odpor, prah } of v) {
    const g = 1 / odpor
    const [i, j] = [kde.get(a), kde.get(b)]
    if (i !== undefined) ((m[i]![i]! += g), (m[i]![n]! += g * prah))
    if (j !== undefined) ((m[j]![j]! += g), (m[j]![n]! -= g * prah))
    if (i !== undefined && j !== undefined) ((m[i]![j]! -= g), (m[j]![i]! -= g))
  }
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
  return new Map(uzly.map((u, i) => [u, x[i]!]))
}

interface Jednosmerka {
  readonly kluc: string
  readonly a: number
  readonly b: number
  readonly odpor: number
  readonly prah: number
}

/** Jeden krok: tlaky a prietoky pri danej polohe piestov a potom ich posun o `dt` sekúnd. */
export function krok(r: Rozvod, prvky: readonly Prvok[], stav: Stav, pumpuje: boolean, dt: number): Krok {
  const pevne: Vetva[] = []
  /** Otvoria sa, len keď je na `a` väčší tlak než na `b` aspoň o prah. */
  const jednosmerne: Jednosmerka[] = []
  for (const p of prvky) {
    if (p.prasknute) {
      // Prasknutá hadica: olej vyteká na zem z oboch koncov.
      for (const [i, u] of konce(p).entries()) pevne.push({ kluc: `${kluc(p)}!${i}`, a: u, b: ZEM, odpor: 30, prah: 0 })
      continue
    }
    if (p.druh === 'rozvadzac') {
      const [A, B, P, T] = [uzol(p.x, p.y), uzol(p.x + 1, p.y), uzol(p.x, p.y + 1), uzol(p.x + 1, p.y + 1)]
      pevne.push({ kluc: `${kluc(p)}P`, a: P, b: p.zapnute ? B : A, odpor: HADICA, prah: 0 }, { kluc: `${kluc(p)}T`, a: p.zapnute ? A : B, b: T, odpor: HADICA, prah: 0 })
      continue
    }
    const [a, b] = konce(p)
    if (p.druh === 'hadica' || (p.druh === 'ventil' && p.zapnute)) pevne.push({ kluc: kluc(p), a, b, odpor: HADICA, prah: 0 })
    else if (p.druh === 'skrtenie') pevne.push({ kluc: kluc(p), a, b, odpor: SKRTENIE, prah: 0 })
    else if (p.druh === 'spatny' || p.druh === 'poistny') jednosmerne.push({ kluc: kluc(p), ...(p.otocene ? { a: b, b: a } : { a, b }), odpor: HADICA * 2, prah: p.druh === 'poistny' ? POISTNY_TLAK : 0.5 })
  }
  const [pu, na] = [uzol(r.pumpa.x, RIADKOV - 1), uzol(r.nadrz, RIADKOV - 1)]
  pevne.push({ kluc: 'nadrz', a: na, b: ZEM, odpor: 0.5, prah: 0 })
  // Pumpa tlačí olej z nádrže do potrubia, kým v ňom nie je jej najvyšší tlak; naspäť nepustí, len keď presakuje.
  if (pumpuje) jednosmerne.push({ kluc: 'pumpa', a: ZEM, b: pu, odpor: PUMPA_R, prah: -r.pumpa.tlak })
  else if (r.pumpa.presakuje) pevne.push({ kluc: 'pumpa', a: ZEM, b: pu, odpor: 400, prah: 0 })

  for (const z of r.zariadenia) {
    const a = uzol(z.x, 0)
    const b = DVOJCINNE.has(z.typ) ? uzol(z.x + 1, 0) : ZEM
    if (z.typ === 'koleso') {
      pevne.push({ kluc: z.id, a, b, odpor: KOLESO_R, prah: 0 })
      continue
    }
    const t = tlakBremena(z)
    const poloha = stav.poloha[z.id] ?? 0
    if (poloha < 1) jednosmerne.push({ kluc: `${z.id}+`, a, b, odpor: VALEC_R, prah: t + TRENIE })
    if (poloha > 0) jednosmerne.push({ kluc: `${z.id}-`, a: b, b: a, odpor: VALEC_R, prah: TRENIE - t })
  }

  let otvorene = new Set(jednosmerne.map((j) => j.kluc))
  let tlak = new Map<number, number>()
  const p = (u: number) => (u === ZEM ? 0 : (tlak.get(u) ?? 0))
  const videne = new Set<string>()
  for (let i = 0; i < 60; i++) {
    tlak = vyries([...pevne, ...jednosmerne.filter((j) => otvorene.has(j.kluc))])
    const zle = jednosmerne.filter((j) => otvorene.has(j.kluc) !== p(j.a) - p(j.b) > j.prah + 1e-7)
    if (zle.length === 0) break
    // Najprv všetky naraz; keď sa stavy začnú opakovať, po jednom, a to sa už ustáli.
    const podpis = [...otvorene].sort().join()
    const naraz = videne.has(podpis) ? zle.slice(0, 1) : zle
    videne.add(podpis)
    otvorene = new Set(otvorene)
    for (const j of naraz) if (!otvorene.delete(j.kluc)) otvorene.add(j.kluc)
  }

  const prietok = new Map<string, number>()
  for (const v of [...pevne, ...jednosmerne.filter((j) => otvorene.has(j.kluc))]) {
    const q = (p(v.a) - p(v.b) - v.prah) / v.odpor
    prietok.set(v.kluc, Math.abs(q) < 1e-5 ? 0 : q)
  }
  for (const pr of prvky) {
    if (pr.otocene && prietok.has(kluc(pr))) prietok.set(kluc(pr), -prietok.get(kluc(pr))!)
  }
  const poloha: Record<string, number> = { ...stav.poloha }
  const rychlost: Record<string, number> = {}
  for (const z of r.zariadenia) {
    if (z.typ === 'koleso') {
      rychlost[z.id] = (prietok.get(z.id) ?? 0) * 2.4
      poloha[z.id] = (poloha[z.id] ?? 0) + rychlost[z.id]! * dt
      continue
    }
    // Litre za sekundu na plochu v cm² dajú centimetre za sekundu.
    const q = (prietok.get(`${z.id}+`) ?? 0) - (prietok.get(`${z.id}-`) ?? 0)
    rychlost[z.id] = (q * 1000) / z.plocha / ZDVIH
    poloha[z.id] = Math.max(0, Math.min(1, (poloha[z.id] ?? 0) + rychlost[z.id]! * dt))
  }
  const praskla = prvky.find((x) => x.druh === 'hadica' && !x.prasknute && konce(x).some((u) => p(u) > PEVNOST))
  return { stav: { poloha }, tlak, prietok, rychlost, ...(praskla ? { praskla } : {}) }
}

// ── Skladanie ──
const zabera = (p: Prvok): string[] => (p.druh === 'rozvadzac' ? [`r${p.x}${p.y}`] : [`${p.smer}${p.x}${p.y}`])
export const naHrane = (prvky: readonly Prvok[], h: Hrana): Prvok | undefined => prvky.find((p) => p.druh !== 'rozvadzac' && zabera(p)[0] === `${h.smer}${h.x}${h.y}`)
export const naPolicku = (prvky: readonly Prvok[], x: number, y: number): Prvok | undefined => prvky.find((p) => p.druh === 'rozvadzac' && p.x === x && p.y === y)
/** Hrany po obvode políčka rozvádzača musia ostať voľné, inak by ho skratovali. */
const obvod = (x: number, y: number): Hrana[] => [{ x, y, smer: 0 }, { x, y: y + 1, smer: 0 }, { x, y, smer: 1 }, { x: x + 1, y, smer: 1 }]
export const podRozvadzacom = (prvky: readonly Prvok[], h: Hrana): boolean => prvky.some((p) => p.druh === 'rozvadzac' && obvod(p.x, p.y).some((o) => o.x === h.x && o.y === h.y && o.smer === h.smer))

export function poloz(prvky: readonly Prvok[], novy: Prvok): readonly Prvok[] {
  if (novy.druh === 'rozvadzac') {
    if (novy.x < 0 || novy.y < 0 || novy.x + 1 >= STLPCOV || novy.y + 1 >= RIADKOV) return prvky
    if (prvky.some((p) => p.druh === 'rozvadzac' && Math.abs(p.x - novy.x) < 2 && Math.abs(p.y - novy.y) < 2)) return prvky
    const o = obvod(novy.x, novy.y).map((h) => naHrane(prvky, h)).filter((p) => p !== undefined)
    if (o.some((p) => p.druh !== 'hadica')) return prvky
    return [...prvky.filter((p) => !o.includes(p)), { druh: 'rozvadzac', x: novy.x, y: novy.y, smer: 0, ...(novy.zapnute ? { zapnute: true as const } : {}) }]
  }
  if (!naDoske(novy) || podRozvadzacom(prvky, novy)) return prvky
  const pod = naHrane(prvky, novy)
  if (pod && (pod.druh !== 'hadica' || novy.druh === 'hadica')) return prvky
  return [...prvky.filter((p) => p !== pod), novy]
}
export const bez = (prvky: readonly Prvok[], p: Prvok): readonly Prvok[] => prvky.filter((x) => x !== p)
export const prepni = (prvky: readonly Prvok[], p: Prvok): readonly Prvok[] =>
  prvky.map((x) => {
    if (x !== p) return x
    const { zapnute, ...o } = x
    return zapnute ? o : { ...o, zapnute: true as const }
  })
export const otoc = (prvky: readonly Prvok[], p: Prvok): readonly Prvok[] =>
  prvky.map((x) => {
    if (x !== p) return x
    const { otocene, ...o } = x
    return otocene ? o : { ...o, otocene: true as const }
  })
export const oprav = (prvky: readonly Prvok[]): readonly Prvok[] => (prvky.some((p) => p.prasknute) ? prvky.map(({ prasknute: _, ...p }) => p) : prvky)
export const praskni = (prvky: readonly Prvok[], p: Prvok): readonly Prvok[] => prvky.map((x) => (x === p ? { ...x, prasknute: true as const } : x))

export function cesta(...body: readonly (readonly [number, number])[]): Prvok[] {
  return body.slice(1).flatMap(([x2, y2], i) => {
    const [x1, y1] = body[i]!
    return x1 === x2
      ? Array.from({ length: Math.abs(y2 - y1) }, (_, k): Prvok => ({ druh: 'hadica', x: x1, y: Math.min(y1, y2) + k, smer: 1 }))
      : Array.from({ length: Math.abs(x2 - x1) }, (_, k): Prvok => ({ druh: 'hadica', x: Math.min(x1, x2) + k, y: y1, smer: 0 }))
  })
}
export function overPotrubie(x: unknown): readonly Prvok[] | undefined {
  if (!Array.isArray(x) || x.length > 120) return undefined
  let v: readonly Prvok[] = []
  for (const p of x as readonly Partial<Prvok>[]) {
    if (!p || !DRUHY.includes(p.druh!) || !Number.isInteger(p.x) || !Number.isInteger(p.y) || (p.smer !== 0 && p.smer !== 1)) return undefined
    const nove = poloz(v, p as Prvok)
    if (nove.length !== v.length + 1) return undefined
    v = nove
  }
  return oprav(x as readonly Prvok[])
}
