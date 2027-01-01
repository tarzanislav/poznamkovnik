// SPDX-License-Identifier: MPL-2.0
// Voľná mandala bez plátna: súmernosť, vyhladenie ťahu, história a uloženie. Papier má stred v bode 0, 0 a polovicu strany
// STRANA, body sú celé čísla, takže kresba zaberie málo miesta a na každom displeji je rovnaká.

import { DUHA, SADY, type Sada, V_SADE } from '../tvorive/farby'

export const STRANA = 1000
export const LUCE = [6, 8, 12, 16] as const
/** Hrúbka čiary v jednotkách papiera. */
export const HRUBKY = [7, 15, 30, 58] as const
/** Koľko bodov unesie jedna kresba; je to asi 150 kB v zariadení a hodiny kreslenia. */
export const NAJVIAC_BODOV = 24_000
/** Body bližšie než toto sa vynechajú, oko rozdiel nevidí. */
const KROK = 9
/** Po akej dĺžke ťahu sa dúha raz otočí. */
export const DLZKA_DUHY = 1500

export interface Tah {
  readonly lucov: number
  readonly zrkadlo: boolean
  /** 1 až 36 alebo DUHA */
  readonly farba: number
  readonly hrubka: number
  /** x, y, x, y… */
  readonly body: readonly number[]
}

/** Otočenie a prevrátenie jednej kópie: x' = a·x + c·y, y' = b·x + d·y. */
export type Kopia = readonly [a: number, b: number, c: number, d: number]

/** Kópie ťahu okolo stredu; so zrkadlom je v každom lúči aj prevrátená. Os zrkadla je zvislá. */
export function kopie(lucov: number, zrkadlo: boolean): readonly Kopia[] {
  return Array.from({ length: lucov }, (_, i) => {
    const [s, k] = [Math.sin((i * 2 * Math.PI) / lucov), Math.cos((i * 2 * Math.PI) / lucov)]
    const otocena: Kopia = [k, s, -s, k]
    return zrkadlo ? [otocena, [-k, -s, -s, k] as Kopia] : [otocena]
  }).flat()
}

/** Zbiera body pod prstom: drobné chvenie ruky vyhladí a husté body vynechá. */
export class Zberac {
  readonly body: number[] = []
  #x = 0
  #y = 0
  /** Vráti `true`, keď pribudol bod. */
  pridaj(x: number, y: number): boolean {
    const prvy = this.body.length === 0
    this.#x = prvy ? x : this.#x + (x - this.#x) * 0.55
    this.#y = prvy ? y : this.#y + (y - this.#y) * 0.55
    return this.#zapis(this.#x, this.#y, prvy ? 0 : KROK)
  }
  /** Ťah sa skončí presne tam, kde sa prst zdvihol. */
  ukonci(x: number, y: number): boolean {
    return this.body.length > 0 && this.#zapis(x, y, 3)
  }
  #zapis(x: number, y: number, krok: number): boolean {
    const [px, py] = this.body.slice(-2)
    if (krok > 0 && Math.hypot(x - px!, y - py!) < krok) return false
    this.body.push(Math.round(x), Math.round(y))
    return true
  }
}

/** Hladký kúsok čiary: z bodu do bodu cez riadiaci bod (kvadratická krivka). `cesta` je dĺžka ťahu po jeho koniec. */
export interface Usek { readonly x0: number; readonly y0: number; readonly rx: number; readonly ry: number; readonly x1: number; readonly y1: number; readonly cesta: number }

/**
 * Úseky ťahu: krivka ide stredmi medzi bodmi a body ju len priťahujú, preto nemá zlomy. Úsek číslo n závisí len od bodov
 * po n + 1, takže pri kreslení stačí dokresliť nové a hotový ťah vyzerá rovnako ako pri kreslení. Posledný polúsek
 * k zdvihnutému prstu pridá `koniec`.
 */
export function useky(body: readonly number[], od = 0, koniec = true, cesta = 0): Usek[] {
  const n = body.length / 2
  const b = (i: number): [number, number] => [body[i * 2]!, body[i * 2 + 1]!]
  const stred = (i: number): [number, number] => (i === 0 ? b(0) : [(b(i - 1)[0] + b(i)[0]) / 2, (b(i - 1)[1] + b(i)[1]) / 2])
  const von: Usek[] = []
  const pridaj = ([x0, y0]: [number, number], [rx, ry]: [number, number], [x1, y1]: [number, number]) => {
    cesta += Math.hypot(rx - x0, ry - y0) + Math.hypot(x1 - rx, y1 - ry)
    von.push({ x0, y0, rx, ry, x1, y1, cesta })
  }
  for (let i = od; i < n - 1; i++) pridaj(stred(i), b(i), stred(i + 1))
  if (koniec) pridaj(stred(n - 1), b(n - 1), b(n - 1))
  return von
}

/** Kresba a čo sa dá vrátiť. Nemenná, aby sa dala uložiť aj porovnať. */
export interface Kresba {
  readonly tahy: readonly Tah[]
  readonly vratene: readonly Tah[]
}
export const PRAZDNA: Kresba = { tahy: [], vratene: [] }
export const pridajTah = (k: Kresba, t: Tah): Kresba => ({ tahy: [...k.tahy, t], vratene: [] })
export const vrat = (k: Kresba): Kresba => (k.tahy.length === 0 ? k : { tahy: k.tahy.slice(0, -1), vratene: [...k.vratene, k.tahy.at(-1)!] })
export const znova = (k: Kresba): Kresba => (k.vratene.length === 0 ? k : { tahy: [...k.tahy, k.vratene.at(-1)!], vratene: k.vratene.slice(0, -1) })
export const bodov = (k: Pick<Kresba, 'tahy'>): number => k.tahy.reduce((s, t) => s + t.body.length / 2, 0)

// ───────── Uloženie ─────────

export interface Nastavenie {
  readonly lucov: number
  readonly zrkadlo: boolean
  readonly noc: boolean
  readonly sada: Sada
  readonly farba: number
  readonly hrubka: number
}
export const ZACIATOK: Nastavenie = { lucov: 12, zrkadlo: true, noc: false, sada: 'ziarive', farba: 11, hrubka: 1 }

/** Ťah je rad čísel: lúče (záporné = bez zrkadla), farba, hrúbka, prvý bod a potom už len posuny. */
export const zbalTah = (t: Tah): number[] => [t.zrkadlo ? t.lucov : -t.lucov, t.farba, t.hrubka, ...t.body.map((v, i) => (i < 2 ? v : v - t.body[i - 2]!))]

export function rozbalTah(x: unknown): Tah | undefined {
  if (!Array.isArray(x) || x.length < 5 || x.length % 2 === 0 || !x.every((v) => Number.isInteger(v))) return undefined
  const [l, f, h, ...posuny] = x as number[]
  if (!(LUCE as readonly number[]).includes(Math.abs(l!)) || f! < 1 || f! > DUHA || HRUBKY[h!] === undefined) return undefined
  const body: number[] = []
  for (const [i, v] of posuny.entries()) body.push(i < 2 ? v : body[i - 2]! + v)
  return body.every((v) => Math.abs(v) <= STRANA * 4) ? { lucov: Math.abs(l!), zrkadlo: l! > 0, farba: f!, hrubka: h!, body } : undefined
}

export const zbal = (k: Kresba, n: Nastavenie): unknown => ({ n, t: k.tahy.map(zbalTah) })

/** Čo nesedí (iná verzia, poškodený záznam), sa vynechá a zvyšok kresby ostane. */
export function rozbal(x: unknown): { readonly kresba: Kresba; readonly nastavenie: Nastavenie } {
  const o = (typeof x === 'object' && x !== null ? x : {}) as { n?: Partial<Nastavenie>; t?: unknown }
  const n = o.n ?? {}
  const celeMedzi = (v: unknown, od: number, po: number): v is number => Number.isInteger(v) && (v as number) >= od && (v as number) <= po
  return {
    kresba: { tahy: (Array.isArray(o.t) ? o.t : []).flatMap((t) => rozbalTah(t) ?? []), vratene: [] },
    nastavenie: {
      lucov: (LUCE as readonly unknown[]).includes(n.lucov) ? n.lucov! : ZACIATOK.lucov,
      zrkadlo: typeof n.zrkadlo === 'boolean' ? n.zrkadlo : ZACIATOK.zrkadlo,
      noc: n.noc === true,
      sada: SADY.includes(n.sada as Sada) ? n.sada! : ZACIATOK.sada,
      farba: celeMedzi(n.farba, 1, SADY.length * V_SADE) || n.farba === DUHA ? n.farba! : ZACIATOK.farba,
      hrubka: celeMedzi(n.hrubka, 0, HRUBKY.length - 1) ? n.hrubka! : ZACIATOK.hrubka,
    },
  }
}
