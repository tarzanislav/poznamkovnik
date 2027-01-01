// SPDX-License-Identifier: MPL-2.0
// Mahjong pre jedného: stavby vo vrstvách, voľné kamene a skladanie odzadu, vďaka ktorému sa každá hra dá rozobrať celá.
// Súradnice sú v poloviciach kameňa: kameň má 2 × 2 a vyššia vrstva môže ležať na pol kameňa posunutá.

import { cele, type Nahoda, zamiesaj } from '../nahoda'

export interface Miesto {
  readonly x: number
  readonly y: number
  readonly z: number
}
export interface Kamen extends Miesto {
  readonly obraz: number
}

/** Vrstva: posun v poloviciach kameňa a riadky, kde X je kameň. */
type Vrstva = readonly [ox: number, oy: number, riadky: string]
const STAVBY_ZDROJ = {
  kvet: [
    [0, 0, '..XXX../.XXXXX./XXXXXXX/XXXXXXX/XXXXXXX/.XXXXX./..XXX../...X...'],
    [0, 2, '..XXX../.XXXXX./.XXXXX./.XXXXX./..XXX..'],
    [0, 4, '..XXX../.XXXXX./..XXX..'],
    [5, 5, 'XX/XX'],
  ],
  srdce: [
    [0, 0, '.XX.XX./XXXXXXX/XXXXXXX/XXXXXXX/.XXXXX./..XXX../...X...'],
    [0, 2, '.XX.XX./.XXXXX./.XXXXX./..XXX../...X...'],
    [0, 4, '..XXX../..XXX../...X...'],
    [6, 5, 'X'],
  ],
  hrad: [
    [0, 0, 'XX...XX/XXX.XXX/XXXXXXX/XXXXXXX/XXXXXXX/XXX.XXX/XXX.XXX/XXX.XXX'],
    [1, 1, 'X....X/X....X/XXXXXX/XXXXXX/....../X....X/X....X'],
    [1, 2, 'X....X/....../.XXXX./....../....../X....X'],
    [6, 6, 'X'],
  ],
  pyramida: [
    [0, 0, 'XXXXXXX/XXXXXXX/XXXXXXX/XXXXXXX/XXXXXXX/XXXXXXX/XXXXXXX/XXXXXXX'],
    [2, 2, 'XXXXX/XXXXX/XXXXX/XXXXX/XXXXX/XXXXX'],
    [4, 4, 'XXX/XXX/XXX/XXX'],
    [6, 6, 'X/X'],
  ],
} as const satisfies Record<string, readonly Vrstva[]>
export type Stavba = keyof typeof STAVBY_ZDROJ
export const STAVBY = Object.keys(STAVBY_ZDROJ) as readonly Stavba[]

export const miesta = (s: Stavba): readonly Miesto[] =>
  STAVBY_ZDROJ[s].flatMap(([ox, oy, riadky], z) => riadky.split('/').flatMap((r, y) => [...r].flatMap((c, x) => (c === 'X' ? [{ x: ox + 2 * x, y: oy + 2 * y, z }] : []))))

const kryju = (a: number, b: number): boolean => Math.abs(a - b) < 2

/** Voľný kameň: nič na ňom neleží a má voľnú ľavú alebo pravú stranu. */
export function jeVolny(k: Miesto, ostatne: readonly Miesto[]): boolean {
  let vlavo = false
  let vpravo = false
  for (const o of ostatne) {
    if (o === k) continue
    if (o.z === k.z + 1 && kryju(o.x, k.x) && kryju(o.y, k.y)) return false
    if (o.z === k.z && kryju(o.y, k.y)) {
      if (o.x === k.x - 2) vlavo = true
      if (o.x === k.x + 2) vpravo = true
    }
  }
  return !(vlavo && vpravo)
}
export const volne = <T extends Miesto>(kamene: readonly T[]): T[] => kamene.filter((k) => jeVolny(k, kamene))

/** Všetky dvojice voľných rovnakých kameňov. */
export function dvojice<T extends Kamen>(kamene: readonly T[]): (readonly [T, T])[] {
  const v = volne(kamene)
  return v.flatMap((a, i) => v.slice(i + 1).filter((b) => b.obraz === a.obraz).map((b) => [a, b] as const))
}

/**
 * Poradie, v akom sa dá stavba rozobrať po dvoch. Berie radšej z vyšších vrstiev a z dlhých radov, aby na konci neostal
 * stĺpik, z ktorého sa po dvoch brať nedá. `undefined` = tieto miesta sa rozobrať nedajú.
 */
export function rozober(co: readonly Miesto[], r: Nahoda, pokusov = 60): Miesto[] | undefined {
  for (let i = 0; i < pokusov; i++) {
    let ostava = [...co]
    const poradie: Miesto[] = []
    while (ostava.length > 0) {
      const v = zamiesaj(volne(ostava), r)
      if (v.length < 2) break
      // Náhodne, ale z dvoch kandidátov vyhrá vyšší: hra je pestrá a neuviazne.
      const vezmi = () => {
        const [a, b] = [cele(v.length, r), cele(v.length, r)]
        return v.splice(v[a]!.z >= v[b]!.z ? a : b, 1)[0]!
      }
      const dva = [vezmi(), vezmi()]
      poradie.push(...dva)
      ostava = ostava.filter((k) => !dva.includes(k))
    }
    if (ostava.length === 0) return poradie
  }
  return undefined
}

/** Obrázky po dvojiciach: najprv každý raz, potom sa opakujú. */
export function dvojiceObrazkov(kolko: number, obrazkov: number, r: Nahoda): number[] {
  const v: number[] = []
  while (v.length < kolko) v.push(...zamiesaj(Array.from({ length: obrazkov }, (_, i) => i), r))
  return zamiesaj(v.slice(0, kolko), r)
}

const poukladaj = (poradie: readonly Miesto[], obrazky: readonly number[]): Kamen[] => poradie.map((m, i) => ({ ...m, obraz: obrazky[i >> 1]! }))

/** Nová hra: kamene sa kladú v opačnom poradí, než sa dajú brať, preto má vždy riešenie. */
export function novaStavba(s: Stavba, obrazkov: number, r: Nahoda): Kamen[] {
  const m = miesta(s)
  for (;;) {
    const poradie = rozober(m, r)
    if (poradie) return poukladaj(poradie, dvojiceObrazkov(m.length / 2, obrazkov, r))
  }
}

/**
 * Zamieša, čo ostalo, zasa tak, aby sa to dalo dohrať. Keď sa na terajších miestach dohrať nedá (dva kamene na sebe),
 * presunie ich na iné miesta tej istej stavby.
 */
export function premiesaj(kamene: readonly Kamen[], s: Stavba, r: Nahoda): Kamen[] {
  const obrazky = zamiesaj([...new Set(kamene.map((k) => k.obraz))].flatMap((o) => Array<number>(kamene.filter((k) => k.obraz === o).length / 2).fill(o)), r)
  const tu = kamene.map(({ x, y, z }) => ({ x, y, z }))
  const poradie = rozober(tu, r)
  if (poradie) return poukladaj(poradie, obrazky)
  for (;;) {
    const cela = rozober(miesta(s), r)
    // Koniec poradia je to, čo by zo stavby ostalo naposledy, a to sa dohrať dá vždy.
    if (cela) return poukladaj(cela.slice(-kamene.length), obrazky)
  }
}

export interface StavMahjongu {
  readonly stavba: Stavba
  readonly kamene: readonly Kamen[]
  /** Vzaté dvojice od posledného miešania, na krok späť. */
  readonly vzate: readonly (readonly [Kamen, Kamen])[]
  /** Koľkokrát si človek dal ukázať dvojicu. */
  readonly pomoci?: number
}
export function platny(s: unknown, obrazkov: number): s is StavMahjongu {
  const h = s as Partial<StavMahjongu> | null | undefined
  const kamen = (k: Partial<Kamen> | undefined) => !!k && [k.x, k.y, k.z, k.obraz].every((n) => Number.isInteger(n) && n! >= 0) && k.obraz! < obrazkov
  return !!h && STAVBY.includes(h.stavba!) && Array.isArray(h.kamene) && h.kamene.length > 0 && h.kamene.length % 2 === 0 && h.kamene.every(kamen) && Array.isArray(h.vzate) && h.vzate.every((d) => Array.isArray(d) && d.length === 2 && d.every(kamen))
}
