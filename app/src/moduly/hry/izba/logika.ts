// SPDX-License-Identifier: MPL-2.0
// Pravidlá Návrhu izby: čo kam patrí, čo sa neprekrýva, na čom čo stojí, otáčanie, história a zápis do zariadenia. Čisté
// funkcie; kreslí scena.ts a kresli.ts. Miesta sú v centimetroch od zadného rohu (pohlad.ts).

import { hlbka, naX, naY, type Otocenie, otoc, zObrazu } from './pohlad'
import { type Farba, FARBY, ID_VECI, type IdVeci, VECI } from './veci'

export const IZBY = ['detska', 'obyvacka', 'kuchyna', 'pracovna', 'kupelna'] as const
export type IdIzby = (typeof IZBY)[number]
export const VYSKA = 250
/** Písmená veľkostí, stien a podláh sú v uložených izbách; po vydaní sa nemenia. */
export const VELKOSTI = { mala: { k: 'm', a: 320, b: 320 }, stredna: { k: 's', a: 400, b: 400 }, velka: { k: 'v', a: 520, b: 400 } } as const
export type Velkost = keyof typeof VELKOSTI
export const VZORY = { hladka: 'h', pasiky: 'p', kvety: 'k', hviezdy: 'z', obluky: 'o', listy: 'l', obklad: 'd', lamely: 'b', kachlicky: 'c', tehla: 't' } as const
export type Vzor = keyof typeof VZORY
export const NATERY = { biela: 'b', krem: 'k', zelena: 'z', modra: 'm', ruzova: 'r', horcica: 'h', tehla: 't', nocna: 'n' } as const
export type Nater = keyof typeof NATERY
export const PODLAHY = { dub: 'd', orech: 'o', biela: 'b', stromcek: 's', stromcekorech: 't', dlazba: 'k', sach: 'c', hexagon: 'h', terazzo: 'z', krem: 'e', modra: 'm', zelena: 'g' } as const
export type Podlaha = keyof typeof PODLAHY

export interface Kus {
  readonly id: IdVeci
  /** Roh pôdorysu bližší k zadnému rohu izby a výška spodku. */
  readonly a: number
  readonly b: number
  readonly z: number
  /** Na pravej stene je 0, na ľavej 1. */
  readonly r: Otocenie
  readonly f: Farba
  /** Lampa svieti. */
  readonly s: boolean
}
export interface Izba {
  readonly velkost: Velkost
  readonly vzor: Vzor
  readonly nater: Nater
  readonly podlaha: Podlaha
  readonly kusy: readonly Kus[]
}
/** Viac vecí sa do izby nezmestí. */
export const NAJVIAC = 90
/** Posúva sa po desiatich centimetroch. */
export const KROK = 10

// ─────────── rozmery ───────────

/** Šírka pozdĺž a a hĺbka pozdĺž b po otočení. */
export const podorys = (k: Pick<Kus, 'id' | 'r'>): readonly [number, number] => {
  const [w, d] = VECI[k.id].r
  return k.r % 2 ? [d, w] : [w, d]
}
type Kvader = readonly [a0: number, a1: number, b0: number, b1: number, z0: number, z1: number]
const naMieste = (k: Kus, x0: number, x1: number, y0: number, y1: number): readonly [number, number, number, number] => {
  const [w, d] = VECI[k.id].r
  const [p, q] = [otoc(x0, y0, k.r, w, d), otoc(x1, y1, k.r, w, d)]
  return [k.a + Math.min(p[0], q[0]), k.a + Math.max(p[0], q[0]), k.b + Math.min(p[1], q[1]), k.b + Math.max(p[1], q[1])]
}
const TELESA = new WeakMap<Kus, readonly Kvader[]>()
export function telesa(k: Kus): readonly Kvader[] {
  let t = TELESA.get(k)
  if (!t) {
    const v = VECI[k.id]
    t = (v.t ?? [[0, v.r[0], 0, v.r[1], 0, v.r[2]] as const]).map(([x0, x1, y0, y1, z0, z1]) => [...naMieste(k, x0, x1, y0, y1), k.z + z0, k.z + z1])
    TELESA.set(k, t)
  }
  return t
}
/** Miesta, na ktoré sa dá niečo postaviť. */
export const plochy = (k: Kus): readonly (readonly [a0: number, a1: number, b0: number, b1: number, z: number])[] => (VECI[k.id].p ?? []).map(([x0, x1, y0, y1, z]) => [...naMieste(k, x0, x1, y0, y1), k.z + z])
export const stred = (k: Kus): readonly [number, number] => {
  const [w, d] = podorys(k)
  return [k.a + w / 2, k.b + d / 2]
}

// ─────────── kladenie ───────────

const prienik = (p: Kvader, q: Kvader) => p[0] < q[1] - 0.5 && q[0] < p[1] - 0.5 && p[2] < q[3] - 0.5 && q[2] < p[3] - 0.5 && p[4] < q[5] - 0.5 && q[4] < p[5] - 0.5
/** Prekážajú si? Koberec prekáža len inému kobercu. */
export function prekaza(p: Kus, q: Kus): boolean {
  if ((VECI[p.id].kde === 'koberec') !== (VECI[q.id].kde === 'koberec')) return false
  const [x, y] = [telesa(p), telesa(q)]
  return x.some((s) => y.some((t) => prienik(s, t)))
}
/** Na čom malá vec stojí: číslo kusa, −1 je podlaha, `undefined` nič pod ňou nie je. */
export function opora(kusy: readonly Kus[], k: Kus, okrem: ReadonlySet<number> = new Set()): number | undefined {
  if (k.z < 0.5) return -1
  const [a, b] = stred(k)
  const i = kusy.findIndex((q, j) => q !== k && !okrem.has(j) && plochy(q).some((p) => Math.abs(p[4] - k.z) < 0.6 && a >= p[0] && a <= p[1] && b >= p[2] && b <= p[3]))
  return i < 0 ? undefined : i
}
/** Kus aj so všetkým, čo na ňom (aj na tom, čo stojí na ňom) stojí. */
export function skupina(kusy: readonly Kus[], i: number): ReadonlySet<number> {
  const s = new Set([i])
  for (let zmena = true; zmena; ) {
    zmena = false
    kusy.forEach((k, j) => {
      if (s.has(j) || VECI[k.id].kde !== 'male' || k.z < 0.5) return
      const o = opora(kusy, k)
      if (o !== undefined && s.has(o)) ((zmena = true), s.add(j))
    })
  }
  return s
}
/** Je vec celá v izbe a na správnom mieste (pri stene, na zemi)? */
export function vIzbe(velkost: Velkost, k: Kus): boolean {
  const v = VECI[k.id]
  const [w, d] = podorys(k)
  const { a, b } = VELKOSTI[velkost]
  if (k.a < 0 || k.b < 0 || k.a + w > a || k.b + d > b || k.z < 0 || k.z + v.r[2] > VYSKA) return false
  if (v.kde === 'stena') return k.r === 0 ? k.b === 0 : k.r === 1 && k.a === 0
  return v.kde === 'male' || k.z === 0
}
/** Zmestí sa kus do izby? `okrem` sú kusy, ktoré sa práve hýbu s ním. */
export function zmesti(izba: Izba, k: Kus, okrem: ReadonlySet<number> = new Set()): boolean {
  if (!vIzbe(izba.velkost, k)) return false
  if (VECI[k.id].kde === 'male' && opora(izba.kusy, k, okrem) === undefined) return false
  return izba.kusy.every((q, j) => okrem.has(j) || !prekaza(k, q))
}

/** Posunie skupinu a povie, či sa na nové miesto zmestí celá. */
function skupinaNa(izba: Izba, cleny: ReadonlySet<number>, zmen: (k: Kus, i: number) => Kus): Izba | undefined {
  // Čo trčí z izby, sa zistí najrýchlejšie.
  for (const i of cleny) if (!vIzbe(izba.velkost, zmen(izba.kusy[i]!, i))) return undefined
  const kusy = izba.kusy.map((k, i) => (cleny.has(i) ? zmen(k, i) : k))
  const nova = { ...izba, kusy }
  for (const i of cleny) {
    const k = kusy[i]!
    if (VECI[k.id].kde === 'male' && opora(kusy, k) === undefined) return undefined
    if (kusy.some((q, j) => !cleny.has(j) && prekaza(k, q))) return undefined
  }
  return nova
}
/** Položí kus (aj s tým, čo na ňom stojí) na nové miesto; `undefined`, keď sa tam nezmestí. */
export function premiestni(izba: Izba, i: number, kam: Kus, cleny = skupina(izba.kusy, i)): Izba | undefined {
  const k = izba.kusy[i]!
  if (kam.r !== k.r || cleny.size === 1) return skupinaNa(izba, cleny.size === 1 ? cleny : new Set([i]), (q, j) => (j === i ? kam : q))
  return skupinaNa(izba, cleny, (q, j) => (j === i ? kam : { ...q, a: q.a + kam.a - k.a, b: q.b + kam.b - k.b, z: q.z + kam.z - k.z }))
}

const SUSEDIA: readonly (readonly [number, number])[] = Array.from({ length: 41 * 41 }, (_, i) => [(i % 41) - 20, Math.floor(i / 41) - 20] as const)
  .map(([x, y]) => [x * KROK, y * KROK] as const)
  .sort((p, q) => Math.hypot(...p) - Math.hypot(...q))
/** Najbližšie voľné miesto do vzdialenosti `dosah`. */
export function najblizsie(izba: Izba, i: number, kam: Kus, dosah = 40): Izba | undefined {
  const stena = VECI[kam.id].kde === 'stena'
  const cleny = skupina(izba.kusy, i)
  for (const [x, y] of SUSEDIA) {
    if (Math.hypot(x, y) > dosah) break
    // Na stene sa hľadá po stene a hore-dole.
    const skus = stena ? (kam.r ? { ...kam, b: kam.b + x, z: kam.z + y } : { ...kam, a: kam.a + x, z: kam.z + y }) : { ...kam, a: kam.a + x, b: kam.b + y }
    const n = premiestni(izba, i, skus, cleny)
    if (n) return n
  }
  return undefined
}

const kratne = (x: number, k = KROK) => Math.round(x / k) * k
const medzi = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x))

/** Kus so stredom spodku pod bodom obrazovky [x, y] (v centimetroch obrazovky, pohlad.ts). Presne aj po mriežke. */
export function podBodom(izba: Izba, k: Kus, x: number, y: number, okrem: ReadonlySet<number>): { readonly presne: Kus; readonly kus: Kus } {
  const { a: A, b: B } = VELKOSTI[izba.velkost]
  const v = VECI[k.id]
  if (v.kde === 'stena') {
    const r = x < 0 ? 1 : 0
    const [w, , h] = v.r
    const u = medzi(Math.abs(x) / Math.SQRT1_2 - w / 2, 0, (r ? B : A) - w)
    // Podľa vzdialenosti od rohu sa vie, v akej výške steny prst je; dvere stoja na zemi.
    const na = (q: number) => (r ? naY(0, q + w / 2, 0) : naY(q + w / 2, 0, 0))
    const z = v.z === 0 ? 0 : medzi((na(u) - y) / (naY(0, 0, 0) - naY(0, 0, 1)), 0, VYSKA - h)
    const kde = (p: number, q: number): Kus => ({ ...k, r, a: r ? 0 : p, b: r ? p : 0, z: q })
    return { presne: kde(u, z), kus: kde(medzi(kratne(u), 0, (r ? B : A) - w), medzi(kratne(z), 0, Math.floor((VYSKA - h) / 10) * 10)) }
  }
  const [w, d] = podorys(k)
  const naVyske = (z: number, lo: readonly [number, number, number, number]): { readonly presne: Kus; readonly kus: Kus } | undefined => {
    const [p, q] = zObrazu(x, y, z)
    if (z > 0 && (p < lo[0] - 4 || p > lo[1] + 4 || q < lo[2] - 4 || q > lo[3] + 4)) return undefined
    const a = medzi(p - w / 2, Math.max(0, lo[0] - w / 2), Math.min(A - w, lo[1] - w / 2))
    const b = medzi(q - d / 2, Math.max(0, lo[2] - d / 2), Math.min(B - d, lo[3] - d / 2))
    // Na nábytku sa kladie jemnejšie, aby sa vec dala dať do stredu.
    const m = z > 0 ? 5 : KROK
    const mriezka = (x: number, od: number, po: number) => medzi(kratne(x, m), Math.ceil(od / m) * m, Math.floor(po / m) * m)
    return { presne: { ...k, a, b, z }, kus: { ...k, z, a: mriezka(a, Math.max(0, lo[0] - w / 2), Math.min(A - w, lo[1] - w / 2)), b: mriezka(b, Math.max(0, lo[2] - d / 2), Math.min(B - d, lo[3] - d / 2)) } }
  }
  let naj = naVyske(0, [0, A, 0, B])!
  if (v.kde !== 'male') return naj
  let blizko = hlbka(...stred(naj.presne), 0)
  izba.kusy.forEach((q, j) => {
    if (okrem.has(j)) return
    for (const p of plochy(q)) {
      const n = naVyske(p[4], [p[0], p[1], p[2], p[3]])
      if (!n) continue
      const h = hlbka(...stred(n.presne), p[4])
      // Vyhrá plocha, ktorú človek vidí pod prstom ako prvú.
      if (h > blizko) ((blizko = h), (naj = n))
    }
  })
  return naj
}
/** Kde na obrazovke je stred spodku kusa. */
export const naObrazovke = (k: Kus): readonly [number, number] => {
  const [a, b] = VECI[k.id].kde === 'stena' ? (k.r ? [0, k.b + VECI[k.id].r[0] / 2] : [k.a + VECI[k.id].r[0] / 2, 0]) : stred(k)
  return [naX(a, b), naY(a, b, k.z)]
}

/** Otočí kus o 90° okolo stredu aj s tým, čo na ňom stojí. Vec na stene prejde na druhú stenu. */
export function otocKus(izba: Izba, i: number): Izba | undefined {
  const k = izba.kusy[i]!
  const { a: A, b: B } = VELKOSTI[izba.velkost]
  if (VECI[k.id].kde === 'stena') {
    const w = VECI[k.id].r[0]
    const u = medzi(k.r ? k.b : k.a, 0, (k.r ? A : B) - w)
    return najblizsie(izba, i, k.r ? { ...k, r: 0, a: u, b: 0 } : { ...k, r: 1, a: 0, b: u }, 600)
  }
  const cleny = skupina(izba.kusy, i)
  const [sa, sb] = stred(k)
  const r = ((k.r + 1) % 4) as Otocenie
  const [w, d] = podorys({ id: k.id, r })
  const mriezka = k.z > 0 ? 5 : KROK
  const a0 = medzi(kratne(sa - w / 2, mriezka), 0, A - w)
  const b0 = medzi(kratne(sb - d / 2, mriezka), 0, B - d)
  for (const [x, y] of SUSEDIA) {
    if (Math.hypot(x, y) > 60) return undefined
    const [a, b] = [a0 + x, b0 + y]
    const n = skupinaNa(izba, cleny, (q, j) => {
      if (j === i) return { ...k, r, a, b }
      const [qa, qb] = stred(q)
      const qr = ((q.r + 1) % 4) as Otocenie
      const [qw, qd] = podorys({ id: q.id, r: qr })
      return { ...q, r: qr, a: kratne(a + w / 2 + (qb - sb) - qw / 2, 5), b: kratne(b + d / 2 - (qa - sa) - qd / 2, 5) }
    })
    if (n) return n
  }
  return undefined
}

/** Zmaže kus aj s tým, čo na ňom stojí. */
export function zmaz(izba: Izba, i: number): Izba {
  const cleny = skupina(izba.kusy, i)
  return { ...izba, kusy: izba.kusy.filter((_, j) => !cleny.has(j)) }
}
export const zmenKus = (izba: Izba, i: number, z: Partial<Kus>): Izba => ({ ...izba, kusy: izba.kusy.map((k, j) => (j === i ? { ...k, ...z } : k)) })

export const novyKus = (id: IdVeci, f: Farba = VECI[id].f[0]!): Kus => ({ id, a: 0, b: 0, z: VECI[id].kde === 'stena' ? (VECI[id].z ?? 120) : 0, r: 0, f, s: VECI[id].svetlo !== undefined })

/** Pridá vec ťuknutím na rozumné voľné miesto: skrine k stene, malé veci na nábytok, ostatné do stredu. */
export function pridaj(izba: Izba, id: IdVeci, f?: Farba, blizko?: number): Izba | undefined {
  if (izba.kusy.length >= NAJVIAC) return undefined
  const k = novyKus(id, f)
  const v = VECI[id]
  const { a: A, b: B } = VELKOSTI[izba.velkost]
  const s: Izba = { ...izba, kusy: [...izba.kusy, k] }
  const i = s.kusy.length - 1
  const [w, d] = [v.r[0], v.r[1]]
  if (v.kde === 'stena') {
    for (const r of [0, 1] as const) {
      const u = kratne(((r ? B : A) - w) / 2)
      const n = najblizsie(s, i, r ? { ...k, r, b: u } : { ...k, a: u }, 400)
      if (n && n.kusy[i]!.r === r) return n
    }
    return undefined
  }
  if (v.kde === 'male' && v.s !== 'zvierata' && id !== 'lopta' && id !== 'vlacik') {
    // Vankúš a medveď patria na posteľ a pohovku, ostatné na stoly a skrine.
    const mäkke = id === 'vankus' || id === 'medved'
    const poradie = s.kusy.map((_, j) => j).filter((j) => j < i && mäkke === ['sedenie', 'spanie', 'zvierata'].includes(VECI[s.kusy[j]!.id].s)).sort((p, q) => Number(q === blizko) - Number(p === blizko) || (s.kusy[p]!.a + s.kusy[p]!.b < s.kusy[q]!.a + s.kusy[q]!.b ? 1 : -1))
    for (const j of poradie) {
      // Vysoko na skriňu sa nič samo nepostaví.
      for (const p of plochy(s.kusy[j]!)) {
        if (p[4] > 135 || p[1] - p[0] < w - 8 || p[3] - p[2] < d - 8) continue
        const n = najblizsie(s, i, { ...k, a: kratne((p[0] + p[1] - w) / 2, 5), b: kratne((p[2] + p[3] - d) / 2, 5), z: p[4] }, 70)
        if (n) return n
      }
    }
  }
  const sam = new Set([i])
  const kStene = v.s === 'skrine' || v.s === 'kuchyna' || v.s === 'kupelna' || v.s === 'spanie'
  if (kStene) {
    for (let b = 0; b + d <= B; b += KROK) {
      for (let x = 0; x < A; x += KROK) for (const q of [x, -x]) {
        const n = premiestni(s, i, { ...k, a: kratne((A - w) / 2) + q, b }, sam)
        if (n) return n
      }
    }
  }
  const stredny = { ...k, a: kratne((A - w) / 2), b: kratne((B - d) / 2) }
  // Najprv miesto, kde vec nezmizne pod stolom.
  if (v.kde !== 'koberec') {
    for (const [x, y] of SUSEDIA) {
      const q = { ...stredny, a: stredny.a + x, b: stredny.b + y }
      const zakryty = izba.kusy.some((o) => {
        const [ow, od] = podorys(o)
        return VECI[o.id].kde !== 'koberec' && q.a < o.a + ow && o.a < q.a + w && q.b < o.b + od && o.b < q.b + d
      })
      const n = zakryty ? undefined : premiestni(s, i, q, sam)
      if (n) return n
    }
  }
  return najblizsie(s, i, stredny, 400)
}

/** Posun šípkou: po zemi doprava a dozadu, po stene do strán a hore-dole, malá vec si pod sebou nájde plochu. */
export function posun(izba: Izba, i: number, x: number, y: number): Izba | undefined {
  const k = izba.kusy[i]!
  const v = VECI[k.id]
  if (v.kde === 'stena') {
    if (y) return v.z === 0 ? undefined : premiestni(izba, i, { ...k, z: k.z - y * KROK })
    // Za zadným rohom pokračuje druhá stena.
    if (k.r === 0) return k.a + x * KROK < 0 ? najblizsie(izba, i, { ...k, r: 1, a: 0, b: 0 }, 60) : premiestni(izba, i, { ...k, a: k.a + x * KROK })
    return k.b - x * KROK < 0 ? najblizsie(izba, i, { ...k, r: 0, a: 0, b: 0 }, 60) : premiestni(izba, i, { ...k, b: k.b - x * KROK })
  }
  const kam = { ...k, a: k.a + x * KROK, b: k.b + y * KROK }
  if (v.kde !== 'male') return premiestni(izba, i, kam)
  const [a, b] = stred(kam)
  const vysky = [0, ...izba.kusy.flatMap((q, j) => (j === i ? [] : plochy(q).filter((p) => a >= p[0] && a <= p[1] && b >= p[2] && b <= p[3]).map((p) => p[4])))]
  for (const z of vysky.sort((p, q) => Math.abs(p - k.z) - Math.abs(q - k.z))) {
    const n = premiestni(izba, i, { ...kam, z })
    if (n) return n
  }
  return undefined
}

/** Iná veľkosť izby: čo by trčalo von, posunie sa dnu; `vypadlo` je počet vecí, na ktoré nezostalo miesto. */
export function zmenVelkost(izba: Izba, velkost: Velkost): { readonly izba: Izba; readonly vypadlo: number } {
  const { a: A, b: B } = VELKOSTI[velkost]
  let nova: Izba = { ...izba, velkost, kusy: [] }
  const poradie = izba.kusy.map((k, i) => [k, i] as const)
  const zaradene = new Map<number, number>()
  // Najprv nábytok, potom to, čo na ňom stojí.
  for (const [k, i] of [...poradie].sort(([p], [q]) => Number(VECI[p.id].kde === 'male' && p.z > 0) - Number(VECI[q.id].kde === 'male' && q.z > 0))) {
    const o = VECI[k.id].kde === 'male' && k.z > 0 ? opora(izba.kusy, k) : undefined
    let kam = k
    if (o !== undefined && o >= 0) {
      const j = zaradene.get(o)
      if (j === undefined) continue
      const [pred, po] = [izba.kusy[o]!, nova.kusy[j]!]
      kam = { ...k, a: k.a + po.a - pred.a, b: k.b + po.b - pred.b }
    } else {
      const [w, d] = podorys(k)
      // Čo stálo pri prednom okraji, ostane pri ňom.
      kam = { ...k, a: medzi(k.a, 0, A - w), b: medzi(k.b, 0, B - d) }
    }
    const s = { ...nova, kusy: [...nova.kusy, kam] }
    const n = najblizsie(s, s.kusy.length - 1, kam, 250)
    if (n) ((nova = n), zaradene.set(i, n.kusy.length - 1))
  }
  return { izba: nova, vypadlo: izba.kusy.length - nova.kusy.length }
}

/** Kde vec stojí, pre čítačku: na čom, na ktorej stene alebo v ktorej časti izby. */
export type Kde = { readonly na: number } | { readonly stena: 'prava' | 'lava' } | { readonly cast: `${0 | 1 | 2}${0 | 1 | 2}` }
export function kdeStoji(izba: Izba, i: number): Kde {
  const k = izba.kusy[i]!
  if (VECI[k.id].kde === 'stena') return { stena: k.r ? 'lava' : 'prava' }
  const o = VECI[k.id].kde === 'male' ? opora(izba.kusy, k) : -1
  if (o !== undefined && o >= 0) return { na: o }
  const [a, b] = stred(k)
  const t = (x: number, n: number) => Math.min(2, Math.floor((x / n) * 3)) as 0 | 1 | 2
  return { cast: `${t(a, VELKOSTI[izba.velkost].a)}${t(b, VELKOSTI[izba.velkost].b)}` }
}

// ─────────── história ───────────

export interface Historia {
  readonly teraz: Izba
  readonly spat: readonly Izba[]
  readonly znova: readonly Izba[]
}
export const zacni = (teraz: Izba): Historia => ({ teraz, spat: [], znova: [] })
export const zapamataj = (h: Historia, teraz: Izba): Historia => (teraz === h.teraz ? h : { teraz, spat: [...h.spat.slice(-79), h.teraz], znova: [] })
export const krokSpat = (h: Historia): Historia => (h.spat.length === 0 ? h : { teraz: h.spat.at(-1)!, spat: h.spat.slice(0, -1), znova: [h.teraz, ...h.znova] })
export const krokZnova = (h: Historia): Historia => (h.znova.length === 0 ? h : { teraz: h.znova[0]!, spat: [...h.spat, h.teraz], znova: h.znova.slice(1) })

// ─────────── zápis ───────────

const podla = <T extends string>(o: Readonly<Record<T, string | { readonly k: string }>>): ReadonlyMap<string, T> => new Map((Object.keys(o) as T[]).map((i) => [typeof o[i] === 'string' ? (o[i] as string) : (o[i] as { k: string }).k, i]))
const [KODY_VECI, KODY_FARIEB, KODY_VELKOSTI, KODY_VZOROV, KODY_NATEROV, KODY_PODLAH] = [podla<IdVeci>(VECI), podla<Farba>(FARBY), podla<Velkost>(VELKOSTI), podla<Vzor>(VZORY), podla<Nater>(NATERY), podla<Podlaha>(PODLAHY)]

/** Izba ako krátky text: `1;s;hk;d;` a potom kusy `kód otočenie farba svieti a.b.z`, a a b po piatich centimetroch. */
export function zapis(i: Izba): string {
  const kusy = i.kusy.map((k) => `${VECI[k.id].k}${k.r}${FARBY[k.f].k}${k.s ? 1 : 0}${[k.a / 5, k.b / 5, k.z].map((x) => Math.round(x).toString(36)).join('.')}`)
  return `1;${VELKOSTI[i.velkost].k};${VZORY[i.vzor]}${NATERY[i.nater]};${PODLAHY[i.podlaha]};${kusy.join(',')}`
}
/** Prečíta zápis; celkom iný tvar dá `undefined`. Kus, ktorý nepozná alebo sa nezmestí, vynechá. */
export function precitaj(x: unknown): Izba | undefined {
  if (typeof x !== 'string' || x.length > 4000) return undefined
  const [verzia, v, steny, p, kusy, ...zvysok] = x.split(';')
  const [velkost, vzor, nater, podlaha] = [KODY_VELKOSTI.get(v ?? ''), KODY_VZOROV.get(steny?.[0] ?? ''), KODY_NATEROV.get(steny?.[1] ?? ''), KODY_PODLAH.get(p ?? '')]
  if (verzia !== '1' || !velkost || !vzor || !nater || !podlaha || kusy === undefined || zvysok.length > 0) return undefined
  const nacitane: Kus[] = []
  for (const q of kusy.split(',')) {
    const m = /^([a-z]{2})([0-3])([a-z])([01])([0-9a-z]{1,3})\.([0-9a-z]{1,3})\.([0-9a-z]{1,2})$/.exec(q)
    const id = KODY_VECI.get(m?.[1] ?? '')
    const f = KODY_FARIEB.get(m?.[3] ?? '')
    if (!m || !id || !f) continue
    nacitane.push({ id, r: Number(m[2]) as Otocenie, f: VECI[id].f.includes(f) ? f : VECI[id].f[0]!, s: m[4] === '1' && VECI[id].svetlo !== undefined, a: parseInt(m[5]!, 36) * 5, b: parseInt(m[6]!, 36) * 5, z: parseInt(m[7]!, 36) })
  }
  // Poradie kusov ostáva, ale každý sa skúša až po tom, na čom stojí.
  let izba: Izba = { velkost, vzor, nater, podlaha, kusy: [] }
  const dobre = new Set<Kus>()
  for (const k of [...nacitane].sort((p, q) => Number(VECI[p.id].kde === 'male') - Number(VECI[q.id].kde === 'male') || p.z - q.z).slice(0, NAJVIAC)) {
    if (!zmesti(izba, k)) continue
    izba = { ...izba, kusy: [...izba.kusy, k] }
    dobre.add(k)
  }
  return { ...izba, kusy: nacitane.filter((k) => dobre.has(k)) }
}
export { ID_VECI }
