// SPDX-License-Identifier: MPL-2.0
// Dielňa počasia: z teploty, vlhkosti, pohybu vzduchu a vetra vyjde, čo sa bude diať. Pravidlá sú zjednodušené, ale idú
// správnym smerom: oblak vznikne, keď vzduch stúpa a ochladí sa, hmla a rosa, keď stojí.

export interface Nastavenie {
  /** °C pri zemi, −15 až 35 */
  readonly teplota: number
  /** vlhkosť vzduchu v percentách, 10 až 100 */
  readonly vlhkost: number
  /** vzduch stojí, stúpa pomaly, stúpa prudko */
  readonly stupa: number
  /** bezvetrie, slabý, silný, víchrica */
  readonly vietor: number
  readonly noc: boolean
}
export const JAVY = ['jasno', 'kopy', 'zamracene', 'dazd', 'sneh', 'hmla', 'rosa', 'inovat', 'dazdSoSnehom', 'duha', 'burka', 'krupy', 'fujavica'] as const
export type Jav = (typeof JAVY)[number]

export function jav({ teplota: t, vlhkost: v, stupa, vietor, noc }: Nastavenie): Jav {
  if (stupa === 0) {
    if (v >= 95 && vietor <= 1) return 'hmla'
    if (noc && v >= 70 && vietor <= 1) return t > 0 ? 'rosa' : 'inovat'
    return 'jasno'
  }
  const sneh = (): Jav => (vietor === 3 ? 'fujavica' : 'sneh')
  if (stupa === 1) {
    if (v < 45) return 'jasno'
    if (v < 78) return 'zamracene'
    return t <= 0 ? sneh() : t <= 3 ? 'dazdSoSnehom' : 'dazd'
  }
  if (v < 35) return 'jasno'
  if (v < 60) return 'kopy'
  if (t >= 20) return v >= 82 ? 'krupy' : 'burka'
  if (t > 3) return noc ? 'dazd' : 'duha'
  return sneh()
}

/** Teplota, pri ktorej sa para začne meniť na kvapky (Magnusov vzorec). */
export function rosnyBod(t: number, v: number): number {
  const g = Math.log(v / 100) + (17.62 * t) / (243.12 + t)
  return (243.12 * g) / (17.62 - g)
}
/** Ako vysoko sa stúpajúci vzduch začne zrážať na oblak: 125 metrov na každý stupeň rozdielu. */
export const zakladna = (t: number, v: number): number => Math.max(0, Math.round((125 * (t - rosnyBod(t, v))) / 50) * 50)

export interface UlohaPocasia {
  readonly id: Exclude<Jav, 'jasno'>
  readonly od: Nastavenie
}
const n = (teplota: number, vlhkost: number, stupa: number, vietor: number, noc = false): Nastavenie => ({ teplota, vlhkost, stupa, vietor, noc })
/** Od ľahkých po tie, kde treba nastaviť viac vecí naraz. */
export const ULOHY_M: readonly UlohaPocasia[] = [
  { id: 'dazd', od: n(16, 50, 1, 1) },
  { id: 'sneh', od: n(12, 88, 1, 0) },
  { id: 'kopy', od: n(24, 20, 0, 1) },
  { id: 'hmla', od: n(8, 60, 1, 0) },
  { id: 'burka', od: n(12, 30, 1, 1) },
  { id: 'rosa', od: n(14, 50, 0, 2) },
  { id: 'duha', od: n(28, 40, 0, 1, true) },
  { id: 'zamracene', od: n(10, 95, 0, 0) },
  { id: 'inovat', od: n(6, 90, 1, 1) },
  { id: 'dazdSoSnehom', od: n(18, 30, 2, 1) },
  { id: 'fujavica', od: n(4, 40, 1, 0) },
  { id: 'krupy', od: n(2, 50, 0, 0) },
]
export const MENO_ULOH: readonly string[] = ULOHY_M.map((u) => u.id)
