// SPDX-License-Identifier: MPL-2.0
// Kde človek pri varení je: odškrtnuté suroviny, počet porcií, krok a čítanie nahlas. Len v tomto zariadení a len na jedno varenie.

import { jadro } from '../../lib/app.svelte'

export const KLUC_VARENIA = 'm13.varenie'
/** Po tomto čase už ide o ďalšie varenie. */
const PLATI = 12 * 3_600_000

export interface StavVarenia {
  readonly kedy: number
  readonly odskrtnute?: readonly string[]
  readonly porcie?: number
  readonly krok?: number
  /** Číta sa každý krok sám? */
  readonly nahlas?: boolean
}
type Vsetky = Readonly<Record<string, StavVarenia>>

export const platne = (v: Vsetky, teraz: number): Vsetky => Object.fromEntries(Object.entries(v).filter(([, s]) => teraz - s.kedy < PLATI))

let vsetky = $state.raw<Vsetky>({})
let nacitane: object | undefined
let zapis: Promise<unknown> = Promise.resolve()

/** Načíta sa raz pre otvorené jadro; zmeny potom idú z pamäte, aby sa dve rýchle ťuknutia neprepísali. */
export function pripravVarenie(): void {
  const { nastavenia } = jadro()
  if (nacitane === nastavenia) return
  nacitane = nastavenia
  vsetky = {}
  void nastavenia.zariadenie<Vsetky>(KLUC_VARENIA, {}).pripravene().then((v) => (vsetky = { ...platne(v, Date.now()), ...vsetky }))
}

export const stavVarenia = (recept: string): StavVarenia | undefined => vsetky[recept]

export function zmenVarenie(recept: string, zmena: Partial<Omit<StavVarenia, 'kedy'>>): void {
  vsetky = platne({ ...vsetky, [recept]: { ...vsetky[recept], ...zmena, kedy: Date.now() } }, Date.now())
  const { nastavenia } = jadro()
  // Je to len pohodlie; neúspech zápisu varenie nezdrží.
  zapis = zapis.then(() => nastavenia.nastavZariadenie(KLUC_VARENIA, vsetky)).catch(() => {})
}
