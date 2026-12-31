// SPDX-License-Identifier: MPL-2.0
import type { Datum, IdClena, Karticka, Novy, Priestor } from '@poznamkovnik/jadro'
import { jadro, skus } from '../../../lib/app.svelte'
import { denSuboru } from '../../../lib/cas'
import { nazovDlazdice } from '../../../lib/dlazdice'
import { cesticka, type IdVyzvy, inaUloha, riadkyUloh, symbolVyzvy, VLASTNA, vyberNalepku } from '../../../lib/vyzvy'
import { pridajKarticku } from '../ukony'
import { obsahVyzvy, vtxt } from './texty.svelte'

/** V tomto zariadení: Id kartičky → deň, keď som v nej naposledy nalepil nálepku alebo povedal „Dnes nie“. Do rodiny to nejde. */
export const KLUC_DNES = 'm16.vyzvy'
export type Naposledy = Readonly<Record<string, Datum>>

/** Zapamätajú sa len dnešné, aby záznam nerástol. */
export async function dnesStaci(karticka: string, dnes: Datum = denSuboru(new Date())): Promise<void> {
  const { nastavenia } = jadro()
  const bolo = await nastavenia.zariadenie<Naposledy>(KLUC_DNES, {}).pripravene()
  await nastavenia.nastavZariadenie(KLUC_DNES, { ...Object.fromEntries(Object.entries(bolo ?? {}).filter(([, d]) => d === dnes)), [karticka]: dnes }).catch(() => {})
}

/** Vráti nálepku, ktorá pribudla; `undefined`, keď sa neuložila a človek už vie prečo. */
export async function spln(p: Priestor, k: Karticka, kto: IdClena, miesto: string): Promise<string | undefined> {
  // Platí deň, keď človek ťukol, nie ten, keď sa to uložilo.
  const dnes = denSuboru(new Date())
  const nalepka = vyberNalepku(cesticka(k, kto).map((m) => m.nalepka))
  const ulozena = await skus(async () => {
    await p.nastenky.nalep(k.id, kto, miesto, nalepka)
    return nalepka
  })
  if (ulozena && kto === p.nastenky.ja) await dnesStaci(k.id, dnes)
  return ulozena
}

export async function vymenUlohu(p: Priestor, k: Karticka, kto: IdClena, miesto: string): Promise<void> {
  const ina = inaUloha(k, kto, miesto)
  if (ina !== undefined) await skus(() => p.nastenky.vymenUlohu(k.id, kto, miesto, ina === miesto ? null : ina))
}

/** Názov, text a symbol sú aj pre verziu, ktorá výzvy nepozná: ukáže ich ako oznam. */
export const zacni = (p: Priestor, nastenka: string, id: IdVyzvy): Promise<Karticka | undefined> =>
  pridajKarticku(p, nastenka, { druh: 'vyzva', vyzva: id, nazov: vtxt().naKarticke(obsahVyzvy(id)!.nazov), text: vtxt().starsia, ...symbolVyzvy(id) } as Omit<Novy<Karticka>, 'nastenka' | 'poradie'>)

export const vlastnaZTextu = (nazov: string, ulohy: string): { readonly nazov: string; readonly text: string } => ({ nazov: nazovDlazdice(nazov), text: riadkyUloh(ulohy).join('\n') })
export const zacniVlastnu = (p: Priestor, nastenka: string, co: { readonly nazov: string; readonly text: string }): Promise<Karticka | undefined> =>
  pridajKarticku(p, nastenka, { druh: 'vyzva', vyzva: VLASTNA, ...co, ...symbolVyzvy(VLASTNA) } as Omit<Novy<Karticka>, 'nastenka' | 'poradie'>)
