// SPDX-License-Identifier: MPL-2.0
// Čo sa v module dá urobiť: z termínu a z návrhu vznikne obyčajná pripomienka, zvolí sa kraj, návrh sa skryje.

import type { Datum } from '@poznamkovnik/jadro'
import { jadro, skus } from '../../lib/app.svelte'
import { chod } from '../../lib/cesta.svelte'
import { oznamSoSpat } from '../../lib/toasty.svelte'
import { ptxt } from '../pripomienky/texty.svelte'
import { pridajPripomienku, slovom } from '../pripomienky/ukony'
import { type Oblast, zlozOblast } from './skola'
import { utxt } from './texty.svelte'

/** Ktoré návrhy človek na tomto zariadení nechce vidieť. */
export const KLUC_SKRYTE = 'ucitel.skryte'
const DEN = 1440
/** Na skúšky sa treba pripraviť: týždeň a deň vopred. */
export const PREDSTIHY_TERMINU: readonly number[] = [7 * DEN, DEN]

/** Názvy, z ktorých pripomienka práve vzniká: druhé ťuknutie by vyrobilo ďalšiu. */
const vznika = new Set<string>()

/** Celodenná pripomienka len pre mňa; v ozname je Vrátiť aj Otvoriť. */
export async function pripomen(nazov: string, datum: Datum, predstihy: readonly number[] = [0]): Promise<void> {
  // Nezlomiteľné medzery sú pre obrazovku, do záznamu nepatria.
  const cisty = nazov.replaceAll('\u00a0', ' ')
  if (vznika.has(cisty)) return
  vznika.add(cisty)
  const p = await pridajPripomienku({ nazov: cisty, termin: { datum }, predstihy }, 'ja').finally(() => vznika.delete(cisty))
  if (p) oznamSoSpat(ptxt().zapis.ulozene(slovom(p.termin)), { vrat: async () => void (await jadro().priestor(p.priestor)!.pripomienky.zmaz(p.id)) }, 'pridane', p.id, () => chod('pripomienky', p.id))
}

/** Platí na všetkých mojich zariadeniach, preto sa vyberá raz. */
export const zvolOblast = (o: Oblast): Promise<void | undefined> => skus(() => jadro().nastavenia.upravUcet({ oblast_skoly: zlozOblast(o) }))

export async function skryNavrh(id: string, skryte: readonly string[]): Promise<void> {
  const uloz = (h: readonly string[]) => jadro().nastavenia.nastavZariadenie<readonly string[]>(KLUC_SKRYTE, h)
  const ok = await skus(() => uloz([...skryte.filter((x) => x !== id), id]).then(() => true))
  if (ok) oznamSoSpat(utxt().navrhy.skryte, { vrat: () => uloz(skryte) }, 'pridane')
}
