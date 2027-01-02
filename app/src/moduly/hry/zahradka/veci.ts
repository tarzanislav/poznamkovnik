// SPDX-License-Identifier: MPL-2.0
// Čo som dokončil v posledných dňoch. Nič sa nezapisuje pri dokončení: záhrada si to prečíta z vecí samých, až keď ju
// niekto otvorí. Preto tá istá vec nikdy nedá dve kvapky a ostatné časti aplikácie o záhradke nevedia.

import type { Priestor } from '@poznamkovnik/jadro'
import { jadro } from '../../../lib/app.svelte'
import { denSuboru } from '../../../lib/cas'
import { KLUC_NAKUPU, type StopaNakupu } from '../../../lib/stopa-nakupu'
import { odKedy, odtlacok, type Udalost, zKarticiek, zNakupu, zPripomienok, zTerminov } from './logika'

/** Ukazovať riadok na Prehľade? `''` = človek ešte nič nezasadil. */
export const KLUC_RIADKU = 'm17.zahradka-prehlad'
export type Riadok = '' | 'ano' | 'nie'

async function zPriestoru(p: Priestor, od: number): Promise<readonly Udalost[]> {
  const { ja } = p.nastenky
  const [pripomienky, terminy, karticky, zoznamy] = await Promise.all([p.pripomienky.vsetky.pripravene(), p.terminy.vsetky.pripravene(), p.nastenky.karticky.vsetky.pripravene(), p.zoznamy.hlavicky.vsetky.pripravene()])
  const nakupy = await Promise.all(zoznamy.filter((z) => z.pocetOdskrtnutych > 0 && z.upravene >= od).map(async (z) => zNakupu(z.id, await p.zoznamy.polozky(z.id).pripravene(), ja)))
  return [...zPripomienok(pripomienky, ja), ...zTerminov(terminy, ja), ...zKarticiek(karticky, ja), ...nakupy.flat()]
}

export async function udalosti(rodina: Priestor | undefined): Promise<readonly Udalost[]> {
  const { sukromny, nastavenia } = jadro()
  if (!sukromny) return []
  const od = new Date(`${odKedy(denSuboru(new Date()))}T00:00:00`).getTime()
  const stopa = await nastavenia.nacitajZariadenie<StopaNakupu>(KLUC_NAKUPU, {}).catch(() => ({}) as StopaNakupu)
  const zoStopy = Object.entries(stopa).map(([co, den]) => ({ den, odtlacok: odtlacok(co) }))
  // Jedna časť, ktorá sa neprečíta, nesmie zobrať kvapky z ostatných.
  const casti = await Promise.all([sukromny, ...(rodina ? [rodina] : [])].map((p) => zPriestoru(p, od).catch(() => [])))
  return [...casti.flat(), ...zoStopy]
}

/** Zavolá `f` krátko po tom, ako sa niečo z týchto vecí zmení: pochvala príde, aj keď sa človek na záhradu práve pozerá. */
export function priZmeneVeci(rodina: Priestor | undefined, f: () => void): () => void {
  let caka: ReturnType<typeof setTimeout> | undefined
  const zmena = () => {
    clearTimeout(caka)
    caka = setTimeout(f, 250)
  }
  const { sukromny } = jadro()
  const zrus = [sukromny, rodina].flatMap((p) => (p ? [p.pripomienky.vsetky, p.terminy.vsetky, p.nastenky.karticky.vsetky, p.zoznamy.hlavicky.vsetky].map((h) => h.subscribe(zmena)) : []))
  return () => {
    clearTimeout(caka)
    for (const z of zrus) z()
  }
}
