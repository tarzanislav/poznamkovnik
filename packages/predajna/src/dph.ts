// SPDX-License-Identifier: MPL-2.0
// DPH z cien s daňou: daň sa vyráta zo súčtu sadzby a základ je zvyšok, takže základ a daň vždy dajú presne sumu.

import { podiel, sucetZ } from './zaklad'

export interface RiadokDph {
  /** Percentá; 0 je mimo DPH. */
  readonly sadzba: number
  readonly zaklad: number
  readonly dan: number
  readonly spolu: number
}
export const danZ = (spolu: number, sadzba: number): number => podiel(spolu * sadzba, 100 + sadzba)

/** Rozpis od najvyššej sadzby; sadzba, ktorá sa na doklade nevyskytla, v ňom nie je. */
export function rozpisDph(polozky: readonly { readonly suma: number; readonly sadzba: number }[]): RiadokDph[] {
  const podla = new Map<number, number>()
  for (const p of polozky) podla.set(p.sadzba, (podla.get(p.sadzba) ?? 0) + p.suma)
  return [...podla].sort((a, b) => b[0] - a[0]).map(([sadzba, spolu]) => {
    const dan = danZ(spolu, sadzba)
    return { sadzba, zaklad: spolu - dan, dan, spolu }
  })
}
/** Denný rozpis je súčet dokladov, nie nový výpočet: inak by sa líšil o centy od toho, čo je na dokladoch. */
export function spojDph(rozpisy: readonly (readonly RiadokDph[])[]): RiadokDph[] {
  const vsetky = rozpisy.flat()
  return [...new Set(vsetky.map((r) => r.sadzba))].sort((a, b) => b - a).map((sadzba) => {
    const tie = vsetky.filter((r) => r.sadzba === sadzba)
    return { sadzba, zaklad: sucetZ(tie, (r) => r.zaklad), dan: sucetZ(tie, (r) => r.dan), spolu: sucetZ(tie, (r) => r.spolu) }
  })
}
