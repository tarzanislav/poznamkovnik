// SPDX-License-Identifier: MPL-2.0
import { poskodene } from './chyba'

/** 16 bajtov ako 32 malých hexadecimálnych znakov. */
export type IdHex = string

/** Okruh na sieti: 0 `vsetci`, 1 `dospeli` (0002 §3). */
export type CisloOkruhu = 0 | 1
export const OKRUH = { vsetci: 0, dospeli: 1 } as const

export type RolaClena = 'hlavny' | 'dospely' | 'dieta' | 'zariadenie'
export type DruhPriestoruNaSieti = 'sukromny' | 'rodina'
export type PlatformaZariadenia = 'windows' | 'android' | 'web'
/** `povys` je prechod rodiny na ochranu 2; v zázname sú nové karty všetkých členov (0026 §4.2). */
export type UkonClenstva = 'pridaj' | 'zmen_rolu' | 'odober' | 'povys'
/** 1: Ed25519 a X25519. 2: k nim aj ML-DSA-65 a ML-KEM-768, platia len spolu (0026). */
export type Ochrana = 1 | 2

function cislovanie<T extends string>(nazov: string, cisla: Readonly<Record<T, number>>) {
  const naspat = new Map<number, T>()
  for (const k of Object.keys(cisla) as T[]) naspat.set(cisla[k], k)
  return {
    naCislo: (h: T): number => {
      if (!Object.hasOwn(cisla, h)) throw poskodene(nazov)
      return cisla[h]
    },
    zCisla: (n: number): T => {
      const h = naspat.get(n)
      if (h === undefined) throw poskodene(nazov)
      return h
    },
  }
}

/** Číslo 5 je vyhradené pre rolu `host` (0001 §2.2). */
export const ROLA = cislovanie<RolaClena>('neznáma rola', { hlavny: 1, dospely: 2, dieta: 3, zariadenie: 4 })
/** Číslo 3 je vyhradené pre druh `zoznam` (0001 §2.1). */
export const DRUH_PRIESTORU = cislovanie<DruhPriestoruNaSieti>('neznámy druh priestoru', { sukromny: 1, rodina: 2 })
export const PLATFORMA = cislovanie<PlatformaZariadenia>('neznáma platforma', { windows: 1, android: 2, web: 3 })
export const UKON = cislovanie<UkonClenstva>('neznámy úkon', { pridaj: 1, zmen_rolu: 2, odober: 3, povys: 4 })

export function overOkruh(n: number): CisloOkruhu {
  if (n !== 0 && n !== 1) throw poskodene('neznámy okruh')
  return n
}

/** Má rola právo na okruh? (0001 §2.2) */
export const maPravoNaOkruh = (rola: RolaClena, okruh: CisloOkruhu): boolean =>
  okruh === 0 || rola === 'hlavny' || rola === 'dospely'
