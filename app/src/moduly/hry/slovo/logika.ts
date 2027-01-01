// SPDX-License-Identifier: MPL-2.0
// Uhádni slovo: päť písmen na šesť pokusov. Háda sa bez dĺžňov, mäkčeňov a prehlások: klávesnica má 26 (po rusky 32)
// veľkých tlačidiel namiesto štyridsiatich malých a nikto neprehrá preto, že si zmýlil „i“ a „í“. Správny tvar sa ukáže na
// konci. Ruské й ostáva písmenom (má vlastný kláves), ё sa píše ako е. Uzná sa každý pokus, aj keď také slovo nie je.

import type { Jazyk } from '../../../texty/jazyky'
import { cele, type Nahoda } from '../nahoda'
import { SLOVA } from './slova'

export const DLZKA = 5
export const POKUSOV = 6

/** Veľké písmená bez znamienok; rozklad й na и a oblúčik sa vráti späť. */
export const zaklad = (slovo: string): string => slovo.toUpperCase().normalize('NFD').replace(/(?!\u0306)\p{M}/gu, '').normalize('NFC')

export type Farba = 'mimo' | 'inde' | 'sedi'
/** Zafarbenie pokusu; písmeno, ktoré je v slove raz, sa zafarbí len raz. */
export function zafarbi(pokus: string, slovo: string): Farba[] {
  const [p, s] = [[...pokus], [...zaklad(slovo)]]
  const ostalo = s.filter((z, i) => z !== p[i])
  return p.map((z, i) => {
    if (z === s[i]) return 'sedi'
    const kde = ostalo.indexOf(z)
    if (kde < 0) return 'mimo'
    ostalo.splice(kde, 1)
    return 'inde'
  })
}

/** Čo už človek vie o každom písmene; správne miesto má prednosť. */
export function pismena(pokusy: readonly string[], slovo: string): Readonly<Record<string, Farba>> {
  const v: Record<string, Farba> = {}
  const vaha: Record<Farba, number> = { mimo: 0, inde: 1, sedi: 2 }
  for (const p of pokusy) zafarbi(p, slovo).forEach((f, i) => (vaha[f] >= vaha[v[p[i]!] ?? 'mimo'] && (v[p[i]!] = f)))
  return v
}

const ROZLOZENIE: Readonly<Record<Jazyk, readonly string[]>> = {
  sk: ['QWERTZUIOP', 'ASDFGHJKL', 'YXCVBNM'],
  cs: ['QWERTZUIOP', 'ASDFGHJKL', 'YXCVBNM'],
  de: ['QWERTZUIOP', 'ASDFGHJKL', 'YXCVBNM'],
  en: ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'],
  ru: ['ЙЦУКЕНГШЩЗХЪ', 'ФЫВАПРОЛДЖЭ', 'ЯЧСМИТЬБЮ'],
}
export const klavesnica = (j: Jazyk): readonly string[] => ROZLOZENIE[j]

export interface StavSlova {
  readonly jazyk: Jazyk
  readonly slovo: string
  readonly pokusy: readonly string[]
  /** Koľko písmen si dal človek ukázať. */
  readonly pomoci: number
}
export const slova = (j: Jazyk): readonly string[] => SLOVA[j].split(' ')
export function noveSlovo(j: Jazyk, r: Nahoda): StavSlova {
  const s = slova(j)
  return { jazyk: j, slovo: s[cele(s.length, r)]!, pokusy: [], pomoci: 0 }
}
export function platny(x: unknown): x is StavSlova {
  const u = x as StavSlova | undefined
  return (
    typeof u === 'object' && u !== null && u.jazyk in ROZLOZENIE && typeof u.slovo === 'string' && [...u.slovo].length === DLZKA && typeof u.pomoci === 'number' &&
    Array.isArray(u.pokusy) && u.pokusy.length < POKUSOV && u.pokusy.every((p) => typeof p === 'string' && [...p].length === DLZKA && p !== zaklad(u.slovo))
  )
}
/** Miesto, ktoré človek ešte neuhádol; prvé zľava. */
export function pomocnePismeno(u: StavSlova): number | undefined {
  const s = [...zaklad(u.slovo)]
  const i = s.findIndex((z, j) => !u.pokusy.some((p) => p[j] === z))
  return i < 0 ? undefined : i
}
