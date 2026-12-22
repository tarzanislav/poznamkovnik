// SPDX-License-Identifier: MPL-2.0
//
// Obálka: jediný tvar, v akom obsah opustí zariadenie (0002 §3).

import {
  aadObalky,
  type Bajty,
  bajtyNaText,
  type HlavickaObalky,
  type IdHex,
  kodujBezPodpisu,
  LIMITY,
  NAJDLHSI_SIFROTEXT,
  type PlnaObalka,
  pripojPodpis,
  textNaBajty,
  textObalky,
  textPrijatejObalky,
  velke,
} from '@poznamkovnik/protokol'
import { desifruj, DLZKA_NONCE, DLZKA_ZNACKY, nahodne, overPodpis, podpis, sifruj } from './primitiva'

/** Najdlhší otvorený text, ktorý sa zmestí do jednej obálky. */
export const NAJDLHSI_TEXT = NAJDLHSI_SIFROTEXT - DLZKA_ZNACKY

export function zabal(
  priestor: IdHex,
  hlavicka: HlavickaObalky,
  klucOkruhu: Uint8Array,
  zariadenieTajny: Uint8Array,
  text: Uint8Array,
): Bajty {
  if (text.length > NAJDLHSI_TEXT) throw velke('obsah je väčší než jedna obálka')
  const nonce = nahodne(DLZKA_NONCE)
  const sifrotext = sifruj(klucOkruhu, nonce, text, aadObalky(priestor, hlavicka))
  const bezPodpisu = kodujBezPodpisu(hlavicka, nonce, sifrotext)
  return pripojPodpis(bezPodpisu, podpis(zariadenieTajny, textObalky(priestor, bezPodpisu)))
}

/** Otvorí obálku; pri akejkoľvek zmene hlavičky, priestoru, nonce alebo obsahu vyhodí `ChybaSifry`. */
export function otvor(priestor: IdHex, obalka: PlnaObalka, klucOkruhu: Uint8Array): Bajty {
  return desifruj(klucOkruhu, obalka.nonce, obalka.sifrotext, aadObalky(priestor, obalka))
}

/** Podpis zariadenia; klienti ho v prvej verzii neoverujú (0002 §3, N2), overuje ho server. */
export const overPodpisObalky = (priestor: IdHex, bajty: Uint8Array, zarPodpisPk: Uint8Array): boolean =>
  overPodpis(zarPodpisPk, textPrijatejObalky(priestor, bajty), bajty.subarray(bajty.length - 64))

export interface ObsahNahrobku {
  readonly zmazane: number
  readonly prilohy: readonly string[]
}

export const kodujNahrobok = (o: ObsahNahrobku): Bajty =>
  textNaBajty(JSON.stringify({ zmazane: o.zmazane, prilohy: o.prilohy.slice(0, LIMITY.prilohNaDokument) }))

/** Neznáme polia ignoruje; dôkazom zmazania je už to, že sa obálka dala otvoriť. */
export function dekodujNahrobok(text: Uint8Array): ObsahNahrobku {
  const j: unknown = JSON.parse(bajtyNaText(text))
  if (typeof j !== 'object' || j === null) throw new Error('náhrobok')
  const { zmazane, prilohy } = j as { zmazane?: unknown; prilohy?: unknown }
  if (typeof zmazane !== 'number' || !Number.isFinite(zmazane)) throw new Error('náhrobok')
  return { zmazane, prilohy: Array.isArray(prilohy) ? prilohy.filter((x) => typeof x === 'string') : [] }
}
