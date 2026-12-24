// SPDX-License-Identifier: MPL-2.0
//
// Čo sa do rozpočtu nesmie zapísať a čo sa s ním stane po „Zaplatené“; rovnaké v jadre aj v jeho náhrade. Text chyby nikdy
// nenesie sumu ani poznámku.

import { Chyba } from '../chyby'
import { jeSuma } from '../dni/zaznamy'
import { denZDatumu } from '../pripomienky/cas'
import type { Datum, Id, IdClena, Novy, PravidelnaPlatba, Transakcia } from '../rozhranie'
import { mesiacovPlatby } from './platby'

type Zmena = Readonly<Record<string, unknown>>

/** Každý rok je zvlášť dokument, preto má dátum rozumné hranice. */
export const [PRVY_ROK, POSLEDNY_ROK] = [2000, 2099]
/** Najviac toľko dní vopred; dlhšie si zariadenie nepamätá, čo už zaznelo. */
const NAJSKOR_VOPRED = 30

const zle = (co: string): never => {
  throw new Chyba('neplatne', co)
}
/** `null` pole vyprázdni, `undefined` ho nechá tak; to smie každé nepovinné. */
const je = (h: unknown): boolean => h !== undefined && h !== null
const kladna = (h: unknown): boolean => jeSuma(h) && h > 0
const povinne = (z: Zmena, nova: boolean, pole: string, plati: (h: unknown) => boolean): void => {
  if ((nova || z[pole] !== undefined) && !plati(z[pole])) zle(pole)
}
const nepovinne = (z: Zmena, pole: string, plati: (h: unknown) => boolean): void => {
  if (je(z[pole]) && !plati(z[pole])) zle(pole)
}
const jeText = (h: unknown): boolean => typeof h === 'string'
const jeNazov = (h: unknown): boolean => typeof h === 'string' && h.trim() !== ''
export const jeMena = (h: unknown): h is 'EUR' | 'CZK' => h === 'EUR' || h === 'CZK'
export const jeDatumRozpoctu = (h: unknown): h is Datum => denZDatumu(h) !== undefined && Number((h as string).slice(0, 4)) >= PRVY_ROK && Number((h as string).slice(0, 4)) <= POSLEDNY_ROK
export const DRUHY_TRANSAKCIE = ['prijem', 'vydavok', 'vratka'] as const

export function overRozpocet(z: Zmena): void {
  nepovinne(z, 'nazov', jeText)
  nepovinne(z, 'mena', jeMena)
  nepovinne(z, 'zaciatok_mesiaca', (h) => Number.isInteger(h) && (h as number) >= 1 && (h as number) <= 28)
}

export function overKategoriu(z: Zmena, nova: boolean): void {
  // Vstavaná kategória názov nemá, pri nej sa mení len limit.
  if (nova || z['nazov'] !== undefined) povinne(z, nova, 'nazov', jeNazov)
  povinne(z, nova, 'druh', (h) => h === 'prijem' || h === 'vydavok')
  nepovinne(z, 'limit', kladna)
}

export function overTransakciu(z: Zmena, nova: boolean): void {
  povinne(z, nova, 'datum', jeDatumRozpoctu)
  povinne(z, nova, 'suma', kladna)
  povinne(z, nova, 'druh', (h) => (DRUHY_TRANSAKCIE as readonly unknown[]).includes(h))
  nepovinne(z, 'mena', jeMena)
  for (const p of ['kategoria', 'poznamka', 'platil', 'pravidelna']) nepovinne(z, p, jeText)
}

export function overPlatbu(z: Zmena, nova: boolean): void {
  povinne(z, nova, 'nazov', jeNazov)
  povinne(z, nova, 'suma', kladna)
  povinne(z, nova, 'dalsia', jeDatumRozpoctu)
  povinne(z, nova, 'opakovanie', (h) => typeof h === 'string' && mesiacovPlatby({ dalsia: '2026-01-01', opakovanie: h }) !== undefined)
  nepovinne(z, 'mena', jeMena)
  nepovinne(z, 'kategoria', jeText)
  nepovinne(z, 'kroky', (h) => Array.isArray(h) && h.length <= 10 && h.every((x) => Number.isInteger(x) && x >= 0 && x <= NAJSKOR_VOPRED))
}

/**
 * Pod akým Id sa zapíše „Zaplatené“. Mesiac a nie deň: keď jeden zaplatí a druhý bez internetu najprv posunie splatnosť o pár
 * dní, je to stále ten istý nájom. Kto naozaj platí v jednom mesiaci druhý raz, dostane Id podľa dňa. Pri opakovaní, ktoré táto
 * verzia nepozná (raz za týždeň), môže byť v mesiaci platieb viac, preto len podľa dňa.
 */
export const idVydavkov = (p: Pick<PravidelnaPlatba, 'id' | 'dalsia' | 'opakovanie'>): readonly Id[] => {
  const podlaDna = `${p.id}:${p.dalsia}`
  return mesiacovPlatby(p) === undefined ? [podlaDna] : [`${p.id}:${p.dalsia.slice(0, 7)}`, podlaDna]
}

/**
 * Výdavok zo „Zaplatené“. Platí ku dňu splatnosti, aby nájom na január patril do januára, aj keď ho niekto odklikol v decembri.
 * `zapisane` sú dni výdavkov, ktoré pod `idVydavkov` už sú; `uzJe`, keď túto splatnosť už zapísal ten druhý.
 */
export function vydavokZPlatby(p: PravidelnaPlatba, ja: IdClena, zapisane: ReadonlyMap<Id, Datum>): { readonly vydavok: Novy<Transakcia> & { readonly id: Id }; readonly uzJe: boolean } {
  const ids = idVydavkov(p)
  const zapisany = ids.find((id) => zapisane.get(id) === p.dalsia)
  const id = zapisany ?? ids.find((x) => !zapisane.has(x)) ?? ids.at(-1)!
  return {
    uzJe: zapisane.has(id),
    vydavok: {
      id, datum: p.dalsia, suma: p.suma, druh: 'vydavok', poznamka: p.nazov, platil: ja, pravidelna: p.id,
      ...(p.mena === undefined ? {} : { mena: p.mena }),
      ...(p.kategoria === undefined ? {} : { kategoria: p.kategoria }),
    },
  }
}
