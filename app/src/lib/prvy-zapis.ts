// SPDX-License-Identifier: MPL-2.0
// Čo si človek napísal, kým sa pri prvom otvorení ešte len sťahoval zvyšok aplikácie. Text je v nastaveniach zariadenia,
// lebo dokument poznámky bez knižnice Loro nevznikne.

import type { Jadro, Poznamka } from '@poznamkovnik/jadro'
import { zRychlehoZapisu } from '../moduly/poznamky/logika'

export const KLUC_PRVEHO = 'm0.prvy_zapis'
/** Rozpísaný text okna „Rýchly zápis“ (kostra/OknoZapisu.svelte). */
export const KLUC_ZAPISU = 'm0.rozpisane'

/** Z textu urobí poznámku. Text zmizne až po nej; pád medzi tým ho nechá aj ako rozpísaný. */
export async function ulozAkoPoznamku(jadro: Jadro, text: string): Promise<Poznamka> {
  const kam = jadro.sukromny ?? jadro.rodina.priestor.hodnota()
  const p = await kam!.poznamky.vytvor({ ...zRychlehoZapisu(text), zdroj: 'rucne' })
  await jadro.nastavenia.nastavZariadenie(KLUC_PRVEHO, '')
  return p
}

/**
 * Text, z ktorého poznámka nevznikla (človek aplikáciu zavrel skôr), pokračuje v okne „Rýchly zápis“. Vráti, či nejaký
 * bol. Po páde uprostred sa zopakuje a nič nezdvojí.
 */
export async function presunDoZapisu(jadro: Jadro): Promise<boolean> {
  const { nastavenia } = jadro
  const text = await nastavenia.zariadenie(KLUC_PRVEHO, '').pripravene()
  if (!text.trim()) return false
  const uz = await nastavenia.zariadenie(KLUC_ZAPISU, '').pripravene()
  if (uz !== text && !uz.endsWith(`\n${text}`)) await nastavenia.nastavZariadenie(KLUC_ZAPISU, [uz, text].filter(Boolean).join('\n'))
  await nastavenia.nastavZariadenie(KLUC_PRVEHO, '')
  return true
}
