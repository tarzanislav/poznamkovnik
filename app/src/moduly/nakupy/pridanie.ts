// SPDX-License-Identifier: MPL-2.0
// Zápis na zoznam cez jadro. Používa ho obrazovka nákupov aj rýchly zápis.

import type { NovaPolozka, Polozka, Priestor, Vratitelne } from '@poznamkovnik/jadro'
import { jadro } from '../../lib/app.svelte'
import { novoKupene, planPridania, zapamatajCaste, type CasteVeci, type Naucene } from './logika'

export const KLUC_CASTYCH = 'm5.caste'
const KLUC_NAUCENYCH = 'm5.naucene'

/** Zápisy do pamäte častých vecí idú po jednom; dva naraz by sa navzájom prepísali. */
let pamatam: Promise<unknown> = Promise.resolve()
function zapamatajNazvy(nazvy: readonly string[]): void {
  const n = jadro().nastavenia
  // Pamäť je len pohodlie; jej zlyhanie nesmie pokaziť pridanie ani nákup.
  pamatam = pamatam
    .then(() => n.zariadenie<CasteVeci>(KLUC_CASTYCH, {}).pripravene())
    .then((caste) => n.nastavZariadenie(KLUC_CASTYCH, zapamatajCaste(caste, nazvy, Date.now())))
    .catch(() => {})
}

/** Návrhy sa učia aj z toho, čo kúpili ostatní z rodiny, nielen z toho, čo sa napísalo tu. */
export async function naucSaKupene(zoznam: string, polozky: readonly Polozka[]): Promise<void> {
  const n = jadro().nastavenia
  const v = novoKupene(await n.zariadenie<Naucene>(KLUC_NAUCENYCH, {}).pripravene(), zoznam, polozky)
  if (v.nazvy.length === 0) return
  await n.nastavZariadenie(KLUC_NAUCENYCH, v.naucene)
  zapamatajNazvy(v.nazvy)
}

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
  zapamatajNazvy(pisane.map((p) => p.nazov))
  return {
    pridane: plan.nove.length + plan.existujuce.filter((e) => e.vratit || e.zmena).length,
    uzBoli: plan.existujuce.filter((e) => !e.vratit && !e.zmena).map((e) => e.polozka.nazov),
    vrat: async () => {
      for (const krok of spat.reverse()) await krok()
    },
  }
}
