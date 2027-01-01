// SPDX-License-Identifier: MPL-2.0
// Kto po nákupe zoznam vyprázdni, zmaže aj to, z čoho Záhradka (0030) pozná hotový nákup. Preto si zariadenie na pár dní
// zapamätá, z ktorého zoznamu a kedy nákup bol. Nikam sa to neposiela.

import type { Datum, IdClena, Polozka } from '@poznamkovnik/jadro'
import { jadro } from './app.svelte'
import { denSuboru } from './cas'

export const KLUC_NAKUPU = 'm17.nakupy'
/** `<Id zoznamu>|nakup|<deň>` → deň */
export type StopaNakupu = Readonly<Record<string, Datum>>

export async function poznacNakup(zoznam: string, kupene: readonly Pick<Polozka, 'odskrtol' | 'odskrtnute_kedy'>[], ja: IdClena): Promise<void> {
  const dni = new Set(kupene.filter((p) => p.odskrtol === ja && p.odskrtnute_kedy !== undefined).map((p) => denSuboru(new Date(p.odskrtnute_kedy!))))
  if (dni.size === 0) return
  const { nastavenia } = jadro()
  const od = denSuboru(new Date(Date.now() - 8 * 86_400_000))
  const bolo = await nastavenia.nacitajZariadenie<StopaNakupu>(KLUC_NAKUPU, {})
  await nastavenia.nastavZariadenie(KLUC_NAKUPU, { ...Object.fromEntries(Object.entries(bolo).filter(([, d]) => d >= od)), ...Object.fromEntries([...dni].map((d) => [`${zoznam}|nakup|${d}`, d])) })
}
