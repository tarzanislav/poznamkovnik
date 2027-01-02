// SPDX-License-Identifier: MPL-2.0
//
// Čo sa pri odkaze, nástenke a kartičke nesmie zapísať; rovnaké v jadre aj v jeho náhrade.

import { Chyba } from '../chyby'
import { objekt } from '../dokumenty/hodnoty'
import { DRUHY_KARTICIEK, DRUHY_PRIPNUTYCH, type Odkaz, type PriebehVyzvy, TYPY_KODOV, VLASTNA_VYZVA } from '../rozhranie'
import { adresaOdkazu } from './adresa'

export const NAJDLHSI_NAZOV_KARTICKY = 120
export const NAJDLHSI_TEXT_KARTICKY = 2000
export const NAJVIAC_ODKAZOV = 40

type Surovy = Readonly<Record<string, unknown>>

const zle = (co: string): never => {
  throw new Chyba('neplatne', co)
}
const chyba = (h: unknown): boolean => h === undefined || h === null
const jeAdresa = (h: unknown): boolean => typeof h === 'string' && adresaOdkazu(h) === h
const jeText = (h: unknown, najviac: number): h is string => typeof h === 'string' && h.length <= najviac
export const jeMenoSymbolu = (h: unknown): h is string => typeof h === 'string' && /^[a-z0-9][a-z0-9-]{0,39}$/u.test(h)
export const jeFarba = (h: unknown): h is number => Number.isInteger(h) && (h as number) >= 0 && (h as number) <= 7

/** Adresa obrazovky: časti z písmen, číslic a pomlčiek. Nič, čo by vedelo odísť z aplikácie alebo niesť text. */
export const jeAdresaCasti = (h: unknown): h is string => typeof h === 'string' && h.length <= 120 && /^[a-z][a-z0-9_-]*(?:\/[A-Za-z0-9_-]+){0,3}$/u.test(h)

function overVzhlad(z: Surovy): void {
  if (!chyba(z['symbol']) && !jeMenoSymbolu(z['symbol'])) zle('symbol')
  if (!chyba(z['farba']) && !jeFarba(z['farba'])) zle('farba')
  if (!chyba(z['poradie']) && !jeText(z['poradie'], 200)) zle('poradie')
}

/** Id člena je z identity zariadenia, nie z klávesnice; mapa s kľúčom `__proto__` z neho nevznikne. */
const jeClen = (h: unknown): h is string => typeof h === 'string' && /^[\da-z-]{1,100}$/iu.test(h)
export function overPriebeh(clen: unknown, miesto: unknown, hodnota: unknown): void {
  if (!jeClen(clen)) zle('clen')
  if (!jeMenoSymbolu(miesto)) zle('miesto')
  if (hodnota !== null && !jeMenoSymbolu(hodnota)) zle('hodnota')
}
/** Priebeh z dokumentu: čo nemá správny tvar, sa neukáže. */
export function priebeh(h: unknown): PriebehVyzvy | undefined {
  const clenovia = Object.entries(objekt(h)).flatMap(([clen, co]) => {
    const miesta = Object.entries(objekt(co)).filter((x): x is [string, string] => jeMenoSymbolu(x[0]) && jeMenoSymbolu(x[1]))
    return jeClen(clen) && miesta.length > 0 ? [[clen, Object.fromEntries(miesta)] as const] : []
  })
  return clenovia.length === 0 ? undefined : Object.fromEntries(clenovia)
}

export function overOdkaz(o: Omit<Odkaz, 'id'>): void {
  if (!jeText(o.nazov, NAJDLHSI_NAZOV_KARTICKY)) zle('nazov')
  if (!jeAdresa(o.adresa)) zle('adresa')
  overVzhlad(o as unknown as Surovy)
}

export function overNastenku(z: Surovy, nova: boolean): void {
  if ((nova || z['nazov'] !== undefined) && !jeText(z['nazov'] ?? '', NAJDLHSI_NAZOV_KARTICKY)) zle('nazov')
  overVzhlad(z)
}

/** Pri zmene sa overuje len to, čo prišlo; druh kartičky sa po založení nemení. */
export function overKarticku(z: Surovy, nova: boolean): void {
  const { druh, nazov, text, adresa } = z
  if (nova ? !(DRUHY_KARTICIEK as readonly unknown[]).includes(druh) : druh !== undefined) zle('druh')
  if ((nova || nazov !== undefined) && !jeText(nazov, NAJDLHSI_NAZOV_KARTICKY)) zle('nazov')
  if ((nova || z['nastenka'] !== undefined) && (!jeText(z['nastenka'], 100) || z['nastenka'] === '')) zle('nastenka')
  if (!chyba(text) && !jeText(text, NAJDLHSI_TEXT_KARTICKY)) zle('text')
  if (nova ? druh === 'odkaz' : !chyba(adresa)) if (!jeAdresa(adresa)) zle('adresa')
  if (nova && druh === 'kod' && (chyba(text) || text === '')) zle('text')
  if (nova ? druh === 'kod' : !chyba(z['typ_kodu'])) if (!(TYPY_KODOV as readonly unknown[]).includes(z['typ_kodu'])) zle('typ_kodu')
  if (nova && druh === 'vec' && (!(DRUHY_PRIPNUTYCH as readonly unknown[]).includes(z['vec_druh']) || !jeText(z['vec_id'], 100) || z['vec_id'] === '')) zle('vec')
  if (!chyba(z['vec_kde']) && z['vec_kde'] !== 'rodina') zle('vec_kde')
  // Fotku ukáže len kartička, ktorá si ju vypýtala; iná vec než poznámka ju nemá.
  if (!chyba(z['fotka']) && (!jeText(z['fotka'], 100) || z['fotka'] === '' || (nova && z['vec_druh'] !== 'poznamka'))) zle('fotka')
  // Koho pochvala chváli, sa po založení nemení na nikoho; obrázok môže byť aj z novšej verzie.
  if (nova ? druh === 'pochvala' : z['komu'] !== undefined) if (!jeText(z['komu'], 100) || z['komu'] === '') zle('komu')
  if (nova ? druh === 'pochvala' : z['pochvala'] !== undefined) if (!jeMenoSymbolu(z['pochvala'])) zle('pochvala')
  // Ktorá výzva to je, sa po založení nemení; vlastná má úlohy v texte.
  if (nova ? druh === 'vyzva' : z['vyzva'] !== undefined) if (!jeMenoSymbolu(z['vyzva'])) zle('vyzva')
  if (nova ? druh === 'cast' : z['cast'] !== undefined) if (!jeAdresaCasti(z['cast'])) zle('cast')
  if (nova && z['vyzva'] === VLASTNA_VYZVA && (chyba(text) || text === '')) zle('text')
  if (!chyba(z['do']) && !/^\d{4}-\d{2}-\d{2}$/u.test(String(z['do']))) zle('do')
  overVzhlad(z)
}
