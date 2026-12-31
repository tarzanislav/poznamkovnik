// SPDX-License-Identifier: MPL-2.0
// Dni a týždne jedálnička. Týždeň sa začína pondelkom vo všetkých jazykoch, lebo tak je uložený (0001 §3).

import type { Datum, JedloDna, JedloVPlane, Recept } from '@poznamkovnik/jadro'

const DEN = 86_400_000
const zUtc = (ms: number): Datum => new Date(ms).toISOString().slice(0, 10)
const naUtc = (d: Datum): number => Date.parse(`${d}T00:00:00Z`)

export const posun = (datum: Datum, dni: number): Datum => zUtc(naUtc(datum) + dni * DEN)
export const pondelok = (datum: Datum): Datum => posun(datum, -((new Date(naUtc(datum)).getUTCDay() + 6) % 7))
export const dniTyzdna = (prvy: Datum): readonly Datum[] => Array.from({ length: 7 }, (_, i) => posun(prvy, i))
export const jeDatum = (t: string | undefined): t is Datum => t !== undefined && /^\d{4}-\d\d-\d\d$/.test(t) && !Number.isNaN(naUtc(t)) && zUtc(naUtc(t)) === t

/** Ktorý jedálniček mal človek naposledy pred sebou, kým je aplikácia otvorená; z nástenky ten, ktorý je na kartičke. */
export const planNaposledy: { ktory: 'rodina' | 'ja' } = { ktory: 'rodina' }

/** „pondelok“ */
export const menoDna = (datum: Datum, kod: string): string => new Intl.DateTimeFormat(kod, { weekday: 'long', timeZone: 'UTC' }).format(naUtc(datum))
/** „28. 12.“ */
export const kratkyDatum = (datum: Datum, kod: string): string => new Intl.DateTimeFormat(kod, { day: 'numeric', month: kod.startsWith('en') ? 'short' : 'numeric', timeZone: 'UTC' }).format(naUtc(datum))
/** „28. 12. – 3. 1.“ */
export const rozsahTyzdna = (prvy: Datum, kod: string): string => `${kratkyDatum(prvy, kod)} – ${kratkyDatum(posun(prvy, 6), kod)}`

/** Čo sa v okne ponúka. Desiata a olovrant sa ukážu, len keď ich v jedálničku niekto má. */
export const JEDLA: readonly JedloDna[] = ['ranajky', 'obed', 'vecera', 'ine']
/** Prvé voľné miesto dňa: obed, potom večera. */
export const volneJedlo = (obsadene: readonly JedloDna[]): JedloDna | undefined => (['obed', 'vecera', 'ranajky', 'ine'] as const).find((j) => !obsadene.includes(j))

/** Čo sa má ukázať: dnešný názov receptu, inak ten, čo mal, keď ho sem niekto dal, alebo napísané jedlo. */
export const nazovJedla = (j: JedloVPlane, recept: Pick<Recept, 'nazov'> | undefined): string => recept?.nazov || j.nazov || j.poznamka || ''
/** Poznámka pod názvom; jedlo bez receptu ju má ako názov. */
export const poznamkaJedla = (j: JedloVPlane): string | undefined => (j.recept === undefined ? undefined : j.poznamka)
