// SPDX-License-Identifier: MPL-2.0
// Pravidlá Mestečka: čo stavba stojí a dáva, čo sa stane za mesiac, kedy dom vyrastie a dvanásť úloh. Nič sa nedá prehrať.

import { N, novaKrajina, okolie, pocet, STRED, type Zem } from './krajina'

export const SUROVINY = ['drevo', 'kamen', 'jedlo', 'mince'] as const
export type Surovina = (typeof SUROVINY)[number]
export type Kolko = Partial<Readonly<Record<Surovina, number>>>

interface Popis {
  /** Písmeno v uložení, natrvalo. */
  readonly kod: string
  readonly cena: Kolko
  readonly ludia: number
  /** Po ktorej úlohe sa dá stavať. */
  readonly od: number
  readonly raz?: true
}
export const STAVBY = {
  namestie: { kod: 'n', cena: {}, ludia: 0, od: 99, raz: true },
  dom: { kod: 'd', cena: { drevo: 6 }, ludia: 0, od: 0 },
  drevorubac: { kod: 'r', cena: { drevo: 4 }, ludia: 1, od: 0 },
  pole: { kod: 'p', cena: { drevo: 3 }, ludia: 1, od: 0 },
  rybar: { kod: 'y', cena: { drevo: 6 }, ludia: 1, od: 0 },
  studna: { kod: 's', cena: { drevo: 2, kamen: 5 }, ludia: 0, od: 4 },
  lom: { kod: 'l', cena: { drevo: 8 }, ludia: 2, od: 3 },
  mlyn: { kod: 'm', cena: { drevo: 10, kamen: 8 }, ludia: 1, od: 5 },
  trh: { kod: 't', cena: { drevo: 14, kamen: 12 }, ludia: 2, od: 5 },
  park: { kod: 'k', cena: { drevo: 8, mince: 12 }, ludia: 0, od: 7 },
  skola: { kod: 'o', cena: { drevo: 20, kamen: 25, mince: 20 }, ludia: 2, od: 7 },
  radnica: { kod: 'a', cena: { drevo: 40, kamen: 50, mince: 40 }, ludia: 3, od: 10, raz: true },
  hrad: { kod: 'h', cena: { drevo: 80, kamen: 150, mince: 120 }, ludia: 6, od: 11, raz: true },
} as const satisfies Readonly<Record<string, Popis>>
export type Druh = keyof typeof STAVBY
export const popis = (d: Druh): Popis => STAVBY[d]
export const DRUHY = (Object.keys(STAVBY) as Druh[]).filter((d) => d !== 'namestie')

/** Koľko ľudí býva v domčeku, dome a veľkom dome. */
export const MIESTA = [4, 7, 12] as const
export type Uroven = 0 | 1 | 2
export interface Budova {
  readonly druh: Druh
  readonly uroven: Uroven
}
export interface Stav {
  readonly zem: readonly Zem[]
  readonly budovy: readonly (Budova | undefined)[]
  /** 0 je marec prvého roku. */
  readonly mesiac: number
  readonly sklad: Readonly<Record<Surovina, number>>
  readonly ludia: number
  /** Koľko úloh je splnených. */
  readonly uloha: number
}
export const novy = (zarodok: number): Stav => {
  const zem = novaKrajina(zarodok)
  return { zem, budovy: zem.map((_, i) => (i === STRED ? { druh: 'namestie', uroven: 0 } : undefined)), mesiac: 0, sklad: { drevo: 24, kamen: 0, jedlo: 14, mince: 0 }, ludia: 3, uloha: 0 }
}

// ── Ročné obdobia ──
export const OBDOBIA = ['jar', 'leto', 'jesen', 'zima'] as const
export type Obdobie = (typeof OBDOBIA)[number]
export const obdobie = (mesiac: number): Obdobie => OBDOBIA[Math.floor((mesiac % 12) / 3)]!
/** Mesiac v kalendári, 0 je január. */
export const vKalendari = (mesiac: number): number => (mesiac + 2) % 12
const URODA: Readonly<Record<Obdobie, number>> = { jar: 1, leto: 3, jesen: 4, zima: 0 }

// ── Čo stavba dáva ──
const kde = (s: Stav, d: Druh): readonly number[] => s.budovy.flatMap((b, i) => (b?.druh === d ? [i] : []))
export const kolko = (s: Stav, d: Druh): number => kde(s, d).length
const vOkoli = (s: Stav, i: number, d: Druh, r: number): number => okolie(i, r).filter((j) => s.budovy[j]?.druh === d).length

/** Čo by stavba na políčku dala za mesiac, keby v nej mal kto robiť. */
export function vynos(s: Stav, i: number, d: Druh, o: Obdobie = obdobie(s.mesiac)): Kolko {
  if (d === 'namestie') return { drevo: 2, jedlo: 2 }
  if (d === 'drevorubac') return { drevo: Math.min(5, pocet(s.zem, i, 's')) }
  if (d === 'lom') return { kamen: Math.min(5, pocet(s.zem, i, 'k')) }
  if (d === 'pole') return { jedlo: URODA[o] + (o !== 'zima' && pocet(s.zem, i, 'v') > 0 ? 1 : 0) }
  if (d === 'rybar') return { jedlo: Math.min(3, pocet(s.zem, i, 'v')) }
  if (d === 'mlyn') return { jedlo: o === 'zima' ? 0 : vOkoli(s, i, 'pole', 1) }
  if (d === 'trh') return { mince: okolie(i, 2).reduce((n, j) => n + (s.budovy[j]?.druh === 'dom' ? (s.budovy[j].uroven === 2 ? 2 : 1) : 0), 0) }
  return {}
}
/** Čo domu v okolí chýba, aby vyrástol. */
export function chybaDomu(s: Stav, i: number): readonly Druh[] {
  const b = s.budovy[i]
  if (b?.druh !== 'dom' || b.uroven === 2) return []
  return (b.uroven === 0 ? (['studna', 'trh'] as const) : (['park', 'skola'] as const)).filter((d) => vOkoli(s, i, d, 2) === 0)
}
/** Číslo, ktoré sa pri stavaní ukáže nad políčkom: výnos, alebo koľkým domom stavba pomôže. */
export function prinos(s: Stav, i: number, d: Druh): number {
  if (d === 'dom') return vOkoli(s, i, 'studna', 2) + vOkoli(s, i, 'trh', 2) + vOkoli(s, i, 'park', 2) + vOkoli(s, i, 'skola', 2)
  if (d === 'studna' || d === 'park' || d === 'skola') return vOkoli(s, i, 'dom', 2)
  const v = vynos(s, i, d, 'jesen')
  return SUROVINY.reduce((n, q) => n + (v[q] ?? 0), 0)
}

const PORADIE_PRACE: readonly Druh[] = ['pole', 'rybar', 'drevorubac', 'lom', 'mlyn', 'trh', 'skola', 'radnica', 'hrad']
export interface Prehlad {
  readonly miest: number
  /** Koľko ľudí by mestečko zamestnalo. */
  readonly prace: number
  /** Stavby, v ktorých nemá kto robiť. */
  readonly stoja: ReadonlySet<number>
  readonly prijem: Readonly<Record<Surovina, number>>
  readonly jedia: number
  readonly kuria: number
  /** O koľko sa sklad za tento mesiac zmení. */
  readonly zmena: Readonly<Record<Surovina, number>>
}
export function prehlad(s: Stav): Prehlad {
  let volni = s.ludia
  let prace = 0
  const stoja = new Set<number>()
  const prijem = { drevo: 0, kamen: 0, jedlo: 0, mince: 0 }
  const pridaj = (i: number, d: Druh) => {
    const v = vynos(s, i, d)
    for (const q of SUROVINY) prijem[q] += v[q] ?? 0
  }
  for (const i of kde(s, 'namestie')) pridaj(i, 'namestie')
  for (const d of PORADIE_PRACE) for (const i of kde(s, d)) {
    const l = popis(d).ludia
    prace += l
    if (volni >= l) ((volni -= l), pridaj(i, d))
    else stoja.add(i)
  }
  const domy = kde(s, 'dom')
  const miest = 3 + domy.reduce((n, i) => n + MIESTA[s.budovy[i]!.uroven], 0)
  const jedia = Math.ceil(s.ludia / 3)
  const kuria = obdobie(s.mesiac) === 'zima' ? Math.ceil(domy.length / 2) : 0
  return { miest, prace, stoja, prijem, jedia, kuria, zmena: { ...prijem, jedlo: prijem.jedlo - jedia, drevo: prijem.drevo - kuria } }
}

// ── Stavanie ──
export const staciNa = (s: Stav, d: Druh): boolean => SUROVINY.every((q) => s.sklad[q] >= (popis(d).cena[q] ?? 0))
export const odomknuta = (s: Stav, d: Druh): boolean => s.uloha >= popis(d).od
export const mozeStat = (s: Stav, i: number, d: Druh): boolean =>
  !s.budovy[i] && (s.zem[i] === 'l' || s.zem[i] === 's') && (d !== 'rybar' || pocet(s.zem, i, 'v') > 0) && (!popis(d).raz || kolko(s, d) === 0)
/** Drevo, ktoré ostane z vyrúbaného lesa. */
export const Z_LESA = 3
const pripocitaj = (a: Stav['sklad'], b: Kolko, k: number): Stav['sklad'] => Object.fromEntries(SUROVINY.map((q) => [q, a[q] + k * (b[q] ?? 0)])) as unknown as Stav['sklad']
export function postav(s: Stav, i: number, d: Druh): Stav | undefined {
  if (!odomknuta(s, d) || !staciNa(s, d) || !mozeStat(s, i, d)) return
  const les = s.zem[i] === 's'
  return splnUlohy({
    ...s,
    zem: les ? s.zem.with(i, 'l') : s.zem,
    budovy: s.budovy.with(i, { druh: d, uroven: 0 }),
    sklad: pripocitaj(pripocitaj(s.sklad, popis(d).cena, -1), { drevo: les ? Z_LESA : 0 }, 1),
  })
}
/** Zbúraná stavba vráti polovicu materiálu. */
export function zburaj(s: Stav, i: number): Stav | undefined {
  const b = s.budovy[i]
  if (!b || b.druh === 'namestie') return
  const c = popis(b.druh).cena
  const t = { ...s, budovy: s.budovy.with(i, undefined), sklad: pripocitaj(s.sklad, Object.fromEntries(SUROVINY.map((q) => [q, Math.floor((c[q] ?? 0) / 2)])), 1) }
  return { ...t, ludia: Math.min(t.ludia, prehlad(t).miest) }
}

export interface Udalosti {
  readonly prijmy: readonly { readonly i: number; readonly co: Surovina; readonly kolko: number }[]
  readonly vyrastli: readonly number[]
  readonly prisli: number
  /** Čo počas mesiaca chýbalo. */
  readonly chyba: readonly ('jedlo' | 'drevo')[]
}
/** Nechá prejsť mesiac. Keď niečo chýba, noví ľudia neprídu a domy nerastú; nikto neodíde a nič sa nezbúra. */
export function dalsiMesiac(s: Stav): { readonly stav: Stav; readonly udalosti: Udalosti } {
  const p = prehlad(s)
  const prijmy = s.budovy.flatMap((b, i) => (b && !p.stoja.has(i) ? SUROVINY.flatMap((co) => ((vynos(s, i, b.druh)[co] ?? 0) > 0 ? [{ i, co, kolko: vynos(s, i, b.druh)[co]! }] : [])) : []))
  const po = pripocitaj(s.sklad, p.zmena, 1)
  const chyba = (['jedlo', 'drevo'] as const).filter((q) => po[q] < 0)
  const sklad = Object.fromEntries(SUROVINY.map((q) => [q, Math.max(0, po[q])])) as unknown as Stav['sklad']
  const vyrastli = chyba.length ? [] : s.budovy.flatMap((b, i) => (b?.druh === 'dom' && b.uroven < 2 && chybaDomu(s, i).length === 0 ? [i] : [])).slice(0, 2)
  const budovy = s.budovy.map((b, i) => (b && vyrastli.includes(i) ? { ...b, uroven: (b.uroven + 1) as Uroven } : b))
  const t: Stav = { ...s, mesiac: s.mesiac + 1, sklad, budovy }
  const prisli = chyba.length ? 0 : Math.max(0, Math.min(prehlad(t).miest - s.ludia, 1 + Math.floor(s.ludia / 15)))
  return { stav: splnUlohy({ ...t, ludia: s.ludia + prisli }), udalosti: { prijmy, vyrastli, prisli, chyba } }
}

// ── Úlohy ──
export interface Uloha {
  readonly id: string
  readonly ciel: number
  readonly mam: (s: Stav) => number
  readonly odmena: Kolko
}
const spolu = (s: Stav, d: Druh, q: Surovina): number => kde(s, d).reduce((n, i) => n + (vynos(s, i, d, 'jesen')[q] ?? 0), 0)
const najviac = (s: Stav, d: Druh): number => Math.max(0, ...kde(s, d).map((i) => prinos(s, i, d)))
const urovne = (s: Stav, u: number): number => s.budovy.filter((b) => b?.druh === 'dom' && b.uroven >= u).length
export const ULOHY: readonly Uloha[] = [
  { id: 'domy', ciel: 2, mam: (s) => kolko(s, 'dom'), odmena: { drevo: 6 } },
  { id: 'les', ciel: 3, mam: (s) => spolu(s, 'drevorubac', 'drevo'), odmena: { jedlo: 6 } },
  { id: 'jedlo', ciel: 2, mam: (s) => kolko(s, 'pole') + kolko(s, 'rybar'), odmena: { drevo: 8 } },
  { id: 'kamen', ciel: 3, mam: (s) => spolu(s, 'lom', 'kamen'), odmena: { kamen: 6 } },
  { id: 'studna', ciel: 2, mam: (s) => najviac(s, 'studna'), odmena: { drevo: 10 } },
  { id: 'trh', ciel: 3, mam: (s) => najviac(s, 'trh'), odmena: { mince: 6 } },
  { id: 'rast', ciel: 1, mam: (s) => urovne(s, 1), odmena: { kamen: 10 } },
  { id: 'zima', ciel: 40, mam: (s) => s.sklad.jedlo, odmena: { mince: 8 } },
  { id: 'ludia', ciel: 30, mam: (s) => s.ludia, odmena: { drevo: 15 } },
  { id: 'velky', ciel: 1, mam: (s) => urovne(s, 2), odmena: { kamen: 20 } },
  { id: 'radnica', ciel: 1, mam: (s) => kolko(s, 'radnica'), odmena: { drevo: 20, kamen: 20 } },
  { id: 'hrad', ciel: 1, mam: (s) => kolko(s, 'hrad'), odmena: {} },
]
export function splnUlohy(s: Stav): Stav {
  let t = s
  while (t.uloha < ULOHY.length && ULOHY[t.uloha]!.mam(t) >= ULOHY[t.uloha]!.ciel) t = { ...t, sklad: pripocitaj(t.sklad, ULOHY[t.uloha]!.odmena, 1), uloha: t.uloha + 1 }
  return t
}
export const hotovo = (s: Stav): boolean => s.uloha >= ULOHY.length

// ── Uloženie ──
const PODLA_KODU = Object.fromEntries((Object.keys(STAVBY) as Druh[]).map((d) => [popis(d).kod, d])) as Readonly<Record<string, Druh>>
/** Mapa je text: zem malým písmenom, na nej stavba veľkým, pri dome aj číslo úrovne. */
export const zbal = (s: Stav): unknown => ({
  v: 1,
  mapa: s.zem.map((z, i) => z + (s.budovy[i] ? popis(s.budovy[i].druh).kod.toUpperCase() + (s.budovy[i].uroven || '') : '')).join(''),
  mesiac: s.mesiac,
  sklad: s.sklad,
  ludia: s.ludia,
  uloha: s.uloha,
})
export function rozbal(x: unknown): Stav | undefined {
  const o = x as { mapa?: unknown; mesiac?: unknown; sklad?: Partial<Record<Surovina, unknown>>; ludia?: unknown; uloha?: unknown } | null
  if (!o || typeof o !== 'object' || typeof o.mapa !== 'string' || o.mapa.length > 400) return
  const polia = [...o.mapa.matchAll(/([lskv])(?:([A-Z])([12])?)?/g)]
  if (polia.length !== N * N || polia.map((p) => p[0]).join('') !== o.mapa) return
  const budovy = polia.map((p): Budova | undefined => {
    const d = p[2] ? PODLA_KODU[p[2].toLowerCase()] : undefined
    return d && (p[1] === 'l') ? { druh: d, uroven: (d === 'dom' ? Number(p[3] ?? 0) : 0) as Uroven } : undefined
  })
  if (budovy[STRED]?.druh !== 'namestie') return
  const cislo = (q: unknown, naj: number): number => (typeof q === 'number' && Number.isFinite(q) ? Math.max(0, Math.min(naj, Math.floor(q))) : 0)
  return {
    zem: polia.map((p) => p[1] as Zem),
    budovy,
    mesiac: cislo(o.mesiac, 100_000),
    sklad: Object.fromEntries(SUROVINY.map((q) => [q, cislo(o.sklad?.[q], 1_000_000)])) as unknown as Stav['sklad'],
    ludia: cislo(o.ludia, 2000),
    uloha: cislo(o.uloha, ULOHY.length),
  }
}
