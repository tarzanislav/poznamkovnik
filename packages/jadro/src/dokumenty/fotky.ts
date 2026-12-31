// SPDX-License-Identifier: MPL-2.0
//
// Koľko miesta smú na serveri zabrať fotky (0017). Text poznámok a nákupy majú vždy prednosť.

import type { KvotaPriestoru, RiadokDokumentu } from '../ulozisko/databaza'
import { cislo, objekt } from './hodnoty'
import { DOKUMENT_FOTKY } from './projekcie'

/** Čo k fotke pridá dokument, obálka a stránka databázy na serveri (merané: 60 000 B zaberie 61 850 B). */
export const REZIA_FOTKY = 2_000
/** Podiel kvóty priestoru, ktorý smú zabrať fotky. Druhá polovica patrí textom. */
export const PODIEL_FOTIEK = 0.5
/** Toľko kvóty musí ostať voľné, aby sa fotka ešte poslala. */
export const REZERVA_TEXTU = 0.2

export const jeFotka = (r: RiadokDokumentu): boolean => r.druh === DOKUMENT_FOTKY
export const velkostFotky = (r: RiadokDokumentu): number => cislo(objekt(r.hlavicka)['bajty']) + REZIA_FOTKY
/** Koľko bajtov fotiek sa na server ešte zmestí tak, aby textom ostala rezerva. */
export const volneNaServeri = (k: KvotaPriestoru): number => k.zmeny_max * (1 - REZERVA_TEXTU) - k.zmeny

/** Fotky v poradí, v akom ich niekto pridal; množina v dokumente poradie nemá. Staršie čas nemajú a sú prvé. */
export function podlaPridania(fotky: readonly string[], info: Readonly<Record<string, unknown>>): string[] {
  const kedy = (id: string): number => cislo(objekt(info[id])['pridane'])
  return [...fotky].sort((a, b) => kedy(a) - kedy(b) || (a < b ? -1 : 1))
}
