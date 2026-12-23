// SPDX-License-Identifier: MPL-2.0
import { type Darcek, type DenRoka, dniRoka, type Osoba, type PlanDarcekov, type Prilezitost } from '@poznamkovnik/jadro'
import { jadro } from '../../lib/app.svelte'
import { sleduj } from '../../lib/sleduj.svelte'

/** Osoby, príležitosti a darčeky z môjho priestoru a dni, ktoré z nich vychádzajú. Volať len pri vzniku komponentu. */
export function sledujLudi(zapnute = true) {
  const ludia = () => (zapnute ? jadro().sukromny?.ludia : undefined)
  const osoby = sleduj<readonly Osoba[]>(() => ludia()?.osoby.vsetky)
  const prilezitosti = sleduj<readonly Prilezitost[]>(() => ludia()?.prilezitosti.vsetky)
  const darceky = sleduj<readonly Darcek[]>(() => ludia()?.darceky.vsetky)
  const plany = sleduj<readonly PlanDarcekov[]>(() => ludia()?.plany.vsetky)
  const nastavenia = sleduj(() => jadro().nastavenia.ucet)
  const zaznamy = $derived({ osoby: osoby.hodnota ?? [], prilezitosti: prilezitosti.hodnota ?? [], darceky: darceky.hodnota ?? [] })
  const dni = $derived<readonly DenRoka[]>(nastavenia.hodnota ? dniRoka(zaznamy, nastavenia.hodnota) : [])
  return {
    get osoby() {
      return zaznamy.osoby
    },
    get prilezitosti() {
      return zaznamy.prilezitosti
    },
    get darceky() {
      return zaznamy.darceky
    },
    /** Od najnovšieho. */
    get plany() {
      return (plany.hodnota ?? []).toSorted((a, b) => b.vytvorene - a.vytvorene || (a.id < b.id ? 1 : -1))
    },
    get dni() {
      return dni
    },
    get nacitane() {
      return osoby.nacitane && prilezitosti.nacitane && darceky.nacitane && plany.nacitane && nastavenia.nacitane
    },
  }
}
export type SledovaniLudia = ReturnType<typeof sledujLudi>
