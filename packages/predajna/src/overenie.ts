// SPDX-License-Identifier: MPL-2.0
// Prísne čítanie neznámych údajov: čo nie je vymenované, má zlý typ alebo prekročí strop, zhodí celok aj s miestom chyby.
// Ten istý overovač číta náš obsah aj doplnok od učiteľa (0034, Dopĺňanie).

import { ano, type Dovod, jeDen, nie, type Vysledok } from './zaklad'

class Zle extends Error {
  readonly dovod: Dovod
  readonly kde: string
  constructor(dovod: Dovod, kde: string) {
    super(`${dovod} ${kde}`)
    this.dovod = dovod
    this.kde = kde
  }
}
export interface Citac<T> {
  readonly volitelne?: true
  (x: unknown, kde: string): T
}
type Tvar<T> = { readonly [K in keyof T]-?: Citac<T[K]> }

export const cislo = (od: number, po: number): Citac<number> => (x, kde) => {
  if (typeof x !== 'number' || !Number.isSafeInteger(x) || Object.is(x, -0)) throw new Zle('zly_typ', kde)
  if (x < od || x > po) throw new Zle('mimo_rozsahu', kde)
  return x
}
export const vzor = (r: RegExp): Citac<string> => (x, kde) => {
  if (typeof x !== 'string') throw new Zle('zly_typ', kde)
  if (!r.test(x)) throw new Zle('zly_text', kde)
  return x
}
/** Značky, riadiace a neviditeľné znaky, adresy: nič z toho do názvu tovaru nepatrí a mohlo by niekoho pomýliť. */
const NEPATRI = /[<>\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]|:\/\/|\b(?:https?|javascript|data|file|mailto|blob):|\bwww\.|[a-z0-9]\.(?:sk|cz|com|net|org|eu|io|app|dev|info)\b/iu
/** Text, ktorý číta človek. */
export const text = (najviac: number): Citac<string> => (x, kde) => {
  if (typeof x !== 'string') throw new Zle('zly_typ', kde)
  if (x.trim() === '' || x.length > najviac || NEPATRI.test(x)) throw new Zle('zly_text', kde)
  return x
}
export const den: Citac<string> = (x, kde) => {
  if (typeof x !== 'string' || !jeDen(x)) throw new Zle('zly_typ', kde)
  return x
}
export const jednoZ = <const T extends string | number | boolean>(...moznosti: readonly T[]): Citac<T> => (x, kde) => {
  if (!moznosti.includes(x as T)) throw new Zle('mimo_rozsahu', kde)
  return x as T
}
export const aleboNic = <T>(c: Citac<T>): Citac<T | null> => (x, kde) => (x === null ? null : c(x, kde))
export const volitelne = <T>(c: Citac<T>): Citac<T | undefined> => Object.assign((x: unknown, kde: string) => c(x, kde), { volitelne: true as const })
export const zoznam = <T>(c: Citac<T>, najviac: number, najmenej = 0): Citac<readonly T[]> => (x, kde) => {
  if (!Array.isArray(x)) throw new Zle('zly_typ', kde)
  if (x.length > najviac) throw new Zle('privela', kde)
  if (x.length < najmenej) throw new Zle('mimo_rozsahu', kde)
  return x.map((y, i) => c(y, `${kde}[${i}]`))
}
export const objekt = <T extends object>(tvar: Tvar<T>): Citac<T> => (x, kde) => {
  if (typeof x !== 'object' || x === null || Array.isArray(x)) throw new Zle('zly_typ', kde)
  const [von, pod] = [{} as Record<string, unknown>, kde === '' ? '' : `${kde}.`]
  for (const k of Object.keys(x)) if (!Object.hasOwn(tvar, k)) throw new Zle('nezname_pole', pod + k)
  for (const k of Object.keys(tvar)) {
    const c = tvar[k as keyof T] as Citac<unknown>
    if (Object.hasOwn(x, k)) von[k] = c((x as Record<string, unknown>)[k], pod + k)
    else if (!c.volitelne) throw new Zle('chyba_pole', pod + k)
  }
  return von as T
}
/** Číslo tvaru obsahu: novší tvar staršia aplikácia nečíta a povie, že treba novšiu verziu. */
export const TVAR = 1
export const tvar: Citac<1> = (x, kde) => {
  if (x === TVAR) return TVAR
  throw new Zle(typeof x === 'number' && Number.isSafeInteger(x) && x > TVAR ? 'novsi_tvar' : 'zly_tvar', kde)
}
/** Dodatočná podmienka na už prečítanú vec. */
export const over = <T>(c: Citac<T>, podmienka: (x: T) => readonly [Dovod, string] | undefined): Citac<T> => (x, kde) => {
  const von = c(x, kde)
  const chyba = podmienka(von)
  if (chyba) throw new Zle(chyba[0], `${kde}.${chyba[1]}`)
  return von
}

/** Jediné miesto, kde sa chyba čítania mení na výsledok. Novší tvar sa pozná skôr, než sa odmietnu jeho neznáme polia. */
export function precitaj<T>(c: Citac<T>, x: unknown): Vysledok<T> {
  try {
    if (typeof x === 'object' && x !== null && Object.hasOwn(x, 'tvar')) tvar((x as { tvar: unknown }).tvar, 'tvar')
    return ano(c(x, ''))
  } catch (e) {
    if (e instanceof Zle) return nie(e.dovod, e.kde)
    throw e
  }
}
