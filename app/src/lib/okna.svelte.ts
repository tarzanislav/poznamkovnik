// SPDX-License-Identifier: MPL-2.0
// Otvorené okná (prvky/Okno.svelte) v poradí, v akom ležia na sebe. Kým je okno otvorené, zvyšok stránky je
// za ním nedostupný aj pre čítačku, preto sa oznamy presunú do najvrchnejšieho okna (prvky/Toasty.svelte).

import { untrack } from 'svelte'

let otvorene = $state.raw<readonly HTMLElement[]>([])

export const vrchneOkno = (): HTMLElement | undefined => otvorene.at(-1)

/** Vrátenú funkciu zavolaj, keď sa okno zatvorí. */
export function pridajOkno(okno: HTMLElement): () => void {
  untrack(() => (otvorene = [...otvorene, okno]))
  return () => untrack(() => (otvorene = otvorene.filter((o) => o !== okno)))
}
