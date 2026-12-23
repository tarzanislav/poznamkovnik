// SPDX-License-Identifier: MPL-2.0
// Kalendár menín (obsah/meniny, zdroj a licencia v obsah/meniny/LICENSE).

import type { Datum, Krajina } from '@poznamkovnik/jadro'
import cz from '../../../../obsah/meniny/cz.json'
import sk from '../../../../obsah/meniny/sk.json'

export const KALENDARE: Readonly<Partial<Record<Krajina, Readonly<Record<string, string>>>>> = { SK: sk, CZ: cz }

/** „Nadežda, Naďa“; prázdne, keď v ten deň nemá meniny nikto alebo kalendár krajiny nemáme. */
export const meniny = (krajina: Krajina, datum: Datum): string => KALENDARE[krajina]?.[datum.slice(5)] ?? ''
