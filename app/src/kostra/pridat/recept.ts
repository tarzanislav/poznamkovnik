// SPDX-License-Identifier: MPL-2.0
// Recept z odkazu, z celého textu alebo z fotky. Texty a rozoberanie receptov sa sťahujú, až keď ho človek vyberie.

import type { NovyRecept } from '@poznamkovnik/jadro'
import { jadro, skus } from '../../lib/app.svelte'
import { chod } from '../../lib/cesta.svelte'
import { nazovDlazdice } from '../../lib/dlazdice'
import { oznamSoSpat } from '../../lib/toasty.svelte'
import { nacitajPridanie } from '../../moduly/poznamky/fotky/nacitaj'
import { rozoberSuroviny } from '../../moduly/recepty/suroviny'
import { krokyZTextu, rozdelText } from '../../moduly/recepty/text-receptu'
import { pripravTexty, rtxt } from '../../moduly/recepty/texty.svelte'
import { priradId } from '../../moduly/recepty/uprava'
import { pdtxt } from './texty.svelte'
import type { Vec } from './veci'

const PORCIE = 4

export async function doReceptov(vec: Vec): Promise<boolean> {
  await pripravTexty()
  const kam = (jadro().rodina.priestor.hodnota() ?? jadro().sukromny)!.recepty
  const r = vec.druh === 'text' ? rozdelText(vec.text) : undefined
  const odkaz = vec.druh === 'odkaz' && vec.odkaz.adresa.startsWith('http') ? vec.odkaz.adresa : r?.odkaz
  const novy = {
    nazov: nazovDlazdice(vec.druh === 'odkaz' ? vec.odkaz.nazov : (r?.nazov ?? vec.text)) || rtxt().zapis.bezNazvu,
    porcie: r?.porcie ?? PORCIE,
    suroviny: priradId([], rozoberSuroviny(r?.suroviny.join('\n') ?? ''), (s) => s.nazov),
    kroky: priradId([], krokyZTextu(r?.kroky.join('\n\n') ?? '').map((text): NovyRecept['kroky'][number] => ({ text })), (k) => k.text),
    stitky: [],
    jedla_dna: [],
    ...(odkaz ? { zdroj_odkaz: odkaz } : {}),
  }
  const recept = await skus(() => kam.vytvor(novy))
  if (!recept) return false
  if (vec.druh === 'fotka' && (await (await nacitajPridanie())(vec.fotky.slice(0, 1), recept, undefined, 'recept')) === 0) {
    await kam.zmaz(recept.id).catch(() => {})
    return false
  }
  oznamSoSpat(pdtxt().hotovo.recept, { vrat: async () => void (await kam.zmaz(recept.id)) }, 'pridane', recept.id, () => chod('recepty', recept.id, 'upravit'), pdtxt().upravit)
  return true
}
