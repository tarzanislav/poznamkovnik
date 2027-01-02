// SPDX-License-Identifier: MPL-2.0
// Cena: z nákupnej na predajnú a späť. Prirážka je z nákupnej ceny, marža z predajnej bez DPH; to isté rozpätie je preto
// v percentách prirážky vždy väčšie. Percentá rozpätia sú v desatinách (25,0 % = 250), aby netreba desatinné čísla.

import { danZ } from './dph'
import { nadol, podiel } from './zaklad'

export interface RozpisCeny {
  /** Bez DPH. */
  readonly nakup: number
  readonly rozpatie: number
  /** Predajná cena bez DPH. */
  readonly zaklad: number
  readonly dan: number
  /** Predajná cena s DPH, tá na cenovke. */
  readonly cena: number
  /** V desatinách percenta. */
  readonly prirazka: number
  readonly marza: number
}
const CELOK = 1000
/** Rozloží hotovú predajnú cenu. */
export function rozpisCeny(nakup: number, cena: number, dph: number): RozpisCeny {
  const dan = danZ(cena, dph)
  const zaklad = cena - dan
  const rozpatie = zaklad - nakup
  return { nakup, rozpatie, zaklad, dan, cena, prirazka: podiel(rozpatie * CELOK, nakup), marza: zaklad === 0 ? 0 : podiel(rozpatie * CELOK, zaklad) }
}
/** Predajná cena z prirážky v celých percentách; zaokrúhli sa raz, až na konci. */
export const cenaZPrirazky = (nakup: number, prirazka: number, dph: number): number => podiel(nakup * (100 + prirazka) * (100 + dph), 10_000)
/** Predajná cena z marže v celých percentách (menej ako 100). */
export const cenaZMarze = (nakup: number, marza: number, dph: number): number => podiel(nakup * (100 + dph), 100 - marza)
/** Marža, ktorá zodpovedá prirážke, a naopak; oboje v desatinách percenta. */
export const marzaZPrirazky = (prirazka: number): number => podiel(prirazka * CELOK, CELOK + prirazka)
export const prirazkaZMarze = (marza: number): number => podiel(marza * CELOK, CELOK - marza)

/** Zľava v celých percentách; nadol, aby cenovka nesľubovala viac, než zákazník dostane. */
export const percentoZlavy = (nova: number, povodna: number): number => (nova >= povodna ? 0 : nadol((povodna - nova) * 100, povodna))
