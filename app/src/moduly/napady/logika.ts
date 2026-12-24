// SPDX-License-Identifier: MPL-2.0
// Nápady bez obrazovky: kedy ich pripomenúť a ako sa na tomto zariadení diktuje.

import type { Cas } from '@poznamkovnik/jadro'

export const PRIPOMENUTIA = ['tyzden', 'mesiac', 'prazdniny'] as const
export type Pripomenutie = (typeof PRIPOMENUTIA)[number]

/** Ráno, keď je čas niečo si premyslieť, nie v hodine, keď nápad vznikol. */
const RANO = 9

/** O týždeň, o mesiac alebo na najbližšie letné prázdniny (1. júla), vždy o 9:00 podľa hodín zariadenia. */
export function kedyPripomenut(co: Pripomenutie, teraz: Date): Cas {
  const [r, m, d] = [teraz.getFullYear(), teraz.getMonth(), teraz.getDate()]
  if (co === 'tyzden') return new Date(r, m, d + 7, RANO).getTime()
  // O mesiac od 31. januára je posledný februárový deň, nie marec.
  if (co === 'mesiac') return new Date(r, m + 1, Math.min(d, new Date(r, m + 2, 0).getDate()), RANO).getTime()
  const leto = new Date(r, 6, 1, RANO)
  return (leto > teraz ? leto : new Date(r + 1, 6, 1, RANO)).getTime()
}

// ─────────── diktovanie ───────────

export type SposobDiktovania = 'iphone' | 'android' | 'windows' | 'mac'

/**
 * Kde má toto zariadenie mikrofón na písanie hlasom; `undefined`, keď ho nemá. iPad sa v prehliadači hlási ako Mac, od neho
 * ho odlíši dotyková obrazovka.
 */
export function sposobDiktovania({ userAgent, maxTouchPoints }: Pick<Navigator, 'userAgent' | 'maxTouchPoints'>): SposobDiktovania | undefined {
  if (/iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1)) return 'iphone'
  if (/Android/.test(userAgent)) return 'android'
  if (/Windows NT/.test(userAgent)) return 'windows'
  return /Macintosh/.test(userAgent) ? 'mac' : undefined
}
