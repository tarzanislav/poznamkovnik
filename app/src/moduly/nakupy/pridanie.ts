// SPDX-License-Identifier: MPL-2.0
// Zápis na zoznam cez jadro. Používa ho obrazovka nákupov aj rýchly zápis.

import type { NovaPolozka, Priestor, Vratitelne } from '@poznamkovnik/jadro'
import { jadro } from '../../lib/app.svelte'
import { planPridania, zapamatajCaste, type CasteVeci } from './logika'

export const KLUC_CASTYCH = 'm5.caste'

export interface VysledokPridania extends Vratitelne {
  readonly pridane: number
  /** Názvy vecí, ktoré už na zozname čakali a nič sa na nich nezmenilo. */
  readonly uzBoli: readonly string[]
}

/** Kam ide rýchly zápis: zoznam zvolený v nastaveniach, inak rodinný, inak môj. */
export function predvolenyZoznam(): { readonly priestor: Priestor; readonly zoznam: string } | undefined {
  const j = jadro()
  const zvoleny = j.nastavenia.ucet.hodnota().predvoleny_zoznam
  const zPriestoru = zvoleny && j.priestor(zvoleny.priestor)
  if (zvoleny && zPriestoru) return { priestor: zPriestoru, zoznam: zvoleny.zoznam }
  const priestor = j.rodina.priestor.hodnota() ?? j.sukromny
  return priestor && { priestor, zoznam: priestor.zoznamy.predvoleny.hodnota() }
}

export async function pridajNaZoznam(priestor: Priestor, zoznam: string, pisane: readonly NovaPolozka[], zdroj?: string): Promise<VysledokPridania> {
  const z = priestor.zoznamy
  const plan = planPridania(await z.polozky(zoznam).pripravene(), pisane)
  const spat: (() => Promise<unknown>)[] = []
  if (plan.nove.length > 0) {
    const v = await z.pridajPolozky(zoznam, plan.nove, zdroj)
    spat.push(() => v.vrat())
  }
  for (const { polozka: p, zmena, vratit } of plan.existujuce) {
    if (zmena) {
      await z.upravPolozku(zoznam, p.id, zmena)
      spat.push(() => z.upravPolozku(zoznam, p.id, { mnozstvo: p.mnozstvo ?? null, jednotka: p.jednotka ?? null }))
    }
    if (vratit) {
      await z.odskrtni(zoznam, p.id, false)
      spat.push(() => z.odskrtni(zoznam, p.id, true))
    }
  }
  // Pamäť častých vecí je len pohodlie; jej zlyhanie nesmie pokaziť pridanie.
  const n = jadro().nastavenia
  void n
    .zariadenie<CasteVeci>(KLUC_CASTYCH, {})
    .pripravene()
    .then((caste) => n.nastavZariadenie(KLUC_CASTYCH, zapamatajCaste(caste, pisane.map((p) => p.nazov), Date.now())))
    .catch(() => {})
  return {
    pridane: plan.nove.length + plan.existujuce.filter((e) => e.vratit || e.zmena).length,
    uzBoli: plan.existujuce.filter((e) => !e.vratit && !e.zmena).map((e) => e.polozka.nazov),
    vrat: async () => {
      for (const krok of spat.reverse()) await krok()
    },
  }
}
