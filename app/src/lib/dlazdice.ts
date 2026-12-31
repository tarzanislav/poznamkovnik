// SPDX-License-Identifier: MPL-2.0
// Čo odkaz a súbor dostanú samy, kým to človek nezmení: názov, symbol a farbu. Stránka odkazu sa pritom neotvára.

import { adresaOdkazu, kamVedieOdkaz, NAJDLHSI_NAZOV_KARTICKY } from '@poznamkovnik/jadro/nastenka'
import { TEXTY_DLAZDIC, type TextyDlazdic } from '../texty/dlazdice'
import { sNezlomitelnymi } from '../texty/medzery'
import type { Jazyk } from '../texty/jazyky'
import { farbaPodla, symbolOdkazu } from './symboly'

const hotove = new Map<Jazyk, TextyDlazdic>()
/** Texty dlaždíc v jazyku; volať v `$derived` s `vzhlad.teraz.jazyk`. */
export function textyDlazdic(jazyk: Jazyk): TextyDlazdic {
  if (!hotove.has(jazyk)) hotove.set(jazyk, sNezlomitelnymi(TEXTY_DLAZDIC[jazyk], jazyk))
  return hotove.get(jazyk)!
}

/** „https://www.edupage.org/x“ → „Edupage“; e-mail a telefón ostanú celé. */
export function nazovZAdresy(adresa: string): string {
  const kam = kamVedieOdkaz(adresa)
  if (!/^https?:/u.test(adresa) || /^[\d.:[\]]+$/u.test(kam)) return kam
  const casti = kam.split(':')[0]!.split('.')
  const meno = casti.length > 2 && !['co', 'com', 'gov', 'edu', 'org'].includes(casti.at(-2)!) ? casti.at(-2)! : casti.length > 2 ? casti.at(-3)! : casti[0]!
  return meno.charAt(0).toUpperCase() + meno.slice(1)
}

const bezKonca = (t: string): string => (t.length <= NAJDLHSI_NAZOV_KARTICKY ? t : `${t.slice(0, NAJDLHSI_NAZOV_KARTICKY - 1).trimEnd()}…`)
export const nazovDlazdice = (t: string): string => bezKonca(t.replace(/\s+/gu, ' ').trim())

export interface NovyOdkaz {
  readonly adresa: string
  readonly nazov: string
  readonly symbol: string
  readonly farba: number
}
/** Odkaz z vloženého textu. Zvyšok textu je jeho názov: „Rozvrh https://…“. `undefined`, keď v ňom adresa nie je. */
export function odkazZTextu(text: string): NovyOdkaz | undefined {
  const t = text.trim()
  let adresa = adresaOdkazu(t)
  let nazov = ''
  if (adresa === undefined) {
    const slovo = /https?:\/\/\S+/iu.exec(t)?.[0].replace(/[.,;)\]}>"']+$/u, '')
    adresa = slovo && adresaOdkazu(slovo)
    if (slovo) nazov = t.replace(slovo, ' ').replace(/[\s:;,.–-]+$/u, '')
  }
  if (!adresa) return undefined
  const meno = nazovDlazdice(nazov) || nazovDlazdice(nazovZAdresy(adresa))
  return { adresa, nazov: meno, symbol: symbolOdkazu(meno, adresa), farba: farbaPodla(kamVedieOdkaz(adresa)) }
}

/** „Pisomka_7B_final2.docx“ → „Pisomka 7B“. */
export function nazovSuboru(meno: string, pripona: string): string {
  const bez = pripona && meno.toLowerCase().endsWith(`.${pripona.toLowerCase()}`) ? meno.slice(0, -pripona.length - 1) : meno
  const pekny = bez
    .replace(/[_+]+/gu, ' ')
    .replace(/\s*(?:[-(]?\s*(?:final|fin|kopia|kópia|kopie|copy|upravene|upravené|nove|nové)\s*\d*\s*\)?)+$/iu, '')
    .trim()
  return nazovDlazdice(pekny || bez)
}

/** Napísal človek do poľa na riadok adresu? „kup.mlieko“ ňou nie je, hoci by sa otvoriť dala. */
export const jeZjavnaAdresa = (text: string): boolean => {
  const t = text.trim()
  return (/^(?:https?:\/\/|www\.)/iu.test(t) || /^[\p{L}\p{N}.-]+\.(?:sk|cz|com|org|net|eu|de|at|ru|info|app|io|edu|pl|hu|uk|it|fr|es|nl|be|ch|tv|ai|dev|gov|online|page|school)(?:[/?#]\S*)?$/iu.test(t)) && adresaOdkazu(t) !== undefined
}
