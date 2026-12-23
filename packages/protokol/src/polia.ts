// SPDX-License-Identifier: MPL-2.0
//
// Prísny popis hlavičiek JSON. Neznáme, chýbajúce alebo zle typované pole je chyba.
// Bajty sú v JSON ako base64url, Id a stopy ako hex; v programe sú bajty `Uint8Array`.

import { type Bajty, naB64, zB64 } from './bajty'
import { poskodene } from './chyba'

export interface Pole<T> {
  readonly nepovinne?: boolean
  doJson(hodnota: T): unknown
  zJson(json: unknown): T
}

/** Pole, ktorého zápis v JSON je rovnaký ako v programe; kontroluje sa v oboch smeroch. */
function overene<T>(nazov: string, plati: (j: unknown) => boolean): Pole<T> {
  const over = (j: unknown): T => {
    if (!plati(j)) throw poskodene(nazov)
    return j as T
  }
  return { doJson: over, zJson: over }
}

export const cislo = (najviac = Number.MAX_SAFE_INTEGER, najmenej = 0): Pole<number> =>
  overene('číslo', (j) => Number.isSafeInteger(j) && !Object.is(j, -0) && (j as number) >= najmenej && (j as number) <= najviac)
export const u32 = cislo(0xffffffff)
export const anoNie: Pole<boolean> = overene('áno/nie', (j) => typeof j === 'boolean')
export const hex = (bajtov: number): Pole<string> =>
  overene('hex', (j) => typeof j === 'string' && j.length === bajtov * 2 && /^[0-9a-f]*$/.test(j))
export const id = hex(16)
export const vzor = (r: RegExp, najviac: number): Pole<string> =>
  overene('text', (j) => typeof j === 'string' && j.length <= najviac && r.test(j))
export const jedno = <const T extends string | number>(...moznosti: readonly T[]): Pole<T> =>
  overene('hodnota mimo výčtu', (j) => moznosti.some((m) => Object.is(m, j)))

export const bajty = (dlzka: number): Pole<Uint8Array> => ({
  doJson: (h) => {
    if (h.length !== dlzka) throw poskodene('dĺžka bajtov')
    return naB64(h)
  },
  zJson: (j): Bajty => {
    if (typeof j !== 'string' || j.length > dlzka * 2) throw poskodene('bajty')
    return zB64(j, dlzka)
  },
})

export const nepovinne = <T>(p: Pole<T>): Pole<T | undefined> => ({
  nepovinne: true,
  doJson: (h) => (h === undefined ? undefined : p.doJson(h)),
  zJson: (j) => p.zJson(j),
})
export const aleboNic = <T>(p: Pole<T>): Pole<T | null> => ({
  doJson: (h) => (h === null ? null : p.doJson(h)),
  zJson: (j) => (j === null ? null : p.zJson(j)),
})
export const zoznam = <T>(p: Pole<T>, najviac: number): Pole<readonly T[]> => {
  const over = (h: unknown): readonly unknown[] => {
    if (!Array.isArray(h) || h.length > najviac) throw poskodene('zoznam')
    return h
  }
  return { doJson: (h) => over(h).map((x) => p.doJson(x as T)), zJson: (j) => over(j).map((x) => p.zJson(x)) }
}
/** Mapa s kľúčmi Id; vracia objekt bez prototypu. */
export const mapaId = <T>(p: Pole<T>, najviac: number): Pole<Readonly<Record<string, T>>> => {
  const prejdi = (h: unknown, f: (x: never) => unknown): Record<string, unknown> => {
    if (!jeObjekt(h) || Object.keys(h).length > najviac) throw poskodene('mapa')
    const von: Record<string, unknown> = Object.create(null)
    for (const k of Object.keys(h)) von[id.zJson(k)] = f(h[k] as never)
    return von
  }
  return {
    doJson: (h) => prejdi(h, p.doJson as (x: never) => unknown),
    zJson: (j) => prejdi(j, p.zJson as (x: never) => unknown) as Record<string, T>,
  }
}

export type Tvar<T> = { readonly [K in keyof T]-?: Pole<T[K]> }

export const objekt = <T extends object>(tvar: Tvar<T>): Pole<T> => {
  const mena = Object.keys(tvar) as (keyof T & string)[]
  return {
    doJson: (h) => {
      const von: Record<string, unknown> = {}
      for (const m of mena) {
        const p = tvar[m] as Pole<unknown>
        const hodnota = h[m]
        if (hodnota === undefined && !p.nepovinne) throw poskodene(`chýba pole ${m}`)
        if (hodnota !== undefined) von[m] = p.doJson(hodnota)
      }
      return von
    },
    zJson: (j) => {
      if (!jeObjekt(j)) throw poskodene('objekt')
      const von: Record<string, unknown> = {}
      for (const k of Object.keys(j)) if (!Object.hasOwn(tvar, k)) throw poskodene('neznáme pole')
      for (const m of mena) {
        const p = tvar[m] as Pole<unknown>
        if (Object.hasOwn(j, m)) von[m] = p.zJson(j[m])
        else if (!p.nepovinne) throw poskodene(`chýba pole ${m}`)
      }
      return von as T
    },
  }
}

const jeObjekt = (j: unknown): j is Record<string, unknown> => typeof j === 'object' && j !== null && !Array.isArray(j)
