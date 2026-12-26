// SPDX-License-Identifier: MPL-2.0
//
// Čo sa pri osobách, príležitostiach a darčekoch nesmie zapísať; rovnaké v jadre aj v jeho náhrade.

import { Chyba } from '../chyby'
import { STAVY_DARCEKA } from '../rozhranie'
import { jeDenVRoku } from './dni'

type Zmena = Readonly<Record<string, unknown>>

/** Najviac toľko dní vopred; dlhšie si zariadenie nepamätá, čo už zaznelo. */
export const NAJSKOR_VOPRED = 30

const zle = (co: string): never => {
  throw new Chyba('neplatne', co)
}
/** `null` a `undefined` pole vyprázdnia alebo nechajú tak; to smie každé nepovinné. */
const je = (h: unknown): boolean => h !== undefined && h !== null
const cele = (h: unknown, od: number, po: number): boolean => Number.isInteger(h) && (h as number) >= od && (h as number) <= po
const kroky = (h: unknown): boolean => Array.isArray(h) && h.length <= 10 && h.every((x) => cele(x, 0, NAJSKOR_VOPRED))
export const jeRok = (h: unknown): h is number => cele(h, 1900, 2199)
export const jeSuma = (h: unknown): h is number => cele(h, 0, 1_000_000_000)

function povinne(z: Zmena, nova: boolean, polia: readonly string[]): void {
  for (const p of polia) if ((nova || z[p] !== undefined) && (typeof z[p] !== 'string' || z[p].trim() === '')) zle(p)
}
const krokyV = (z: Zmena, polia: readonly string[]): void => {
  for (const p of polia) if (je(z[p]) && !kroky(z[p])) zle(p)
}

export function overOsobu(z: Zmena, nova: boolean): void {
  povinne(z, nova, ['meno'])
  for (const p of ['narodeniny', 'meniny']) if (je(z[p]) && !jeDenVRoku(z[p])) zle(p)
  if (je(z['meniny_rucne']) && !(Array.isArray(z['meniny_rucne']) && z['meniny_rucne'].every(jeDenVRoku))) zle('meniny_rucne')
  if (je(z['rok_narodenia']) && !jeRok(z['rok_narodenia'])) zle('rok_narodenia')
  if (je(z['krajina_menin']) && z['krajina_menin'] !== 'SK' && z['krajina_menin'] !== 'CZ') zle('krajina_menin')
  krokyV(z, ['kroky_dni', 'kroky_menin'])
}

export function overPrilezitost(z: Zmena, nova: boolean): void {
  povinne(z, nova, ['nazov', 'druh'])
  if ((nova || z['den'] !== undefined) && !jeDenVRoku(z['den'])) zle('den')
  if (je(z['rok']) && !jeRok(z['rok'])) zle('rok')
  krokyV(z, ['kroky_dni'])
}

const overCenu = (z: Zmena, suma: string): void => {
  if (je(z[suma]) && !jeSuma(z[suma])) zle(suma)
  if (je(z['mena']) && z['mena'] !== 'EUR' && z['mena'] !== 'CZK') zle('mena')
}

export function overDarcek(z: Zmena, nova: boolean): void {
  povinne(z, nova, ['nazov', 'osoba'])
  if ((nova || z['stav'] !== undefined) && !(STAVY_DARCEKA as readonly unknown[]).includes(z['stav'])) zle('stav')
  if (je(z['rok']) && !jeRok(z['rok'])) zle('rok')
  overCenu(z, 'cena')
}

export function overPlan(z: Zmena, nova: boolean): void {
  povinne(z, nova, ['sezona'])
  overCenu(z, 'rozpocet')
}
