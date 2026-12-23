// SPDX-License-Identifier: MPL-2.0
// Dlhý zoznam po častiach: hneď sa vykreslí len toľko riadkov, koľko človek vidí, a ďalšie tesne predtým,
// než k nim príde. Tisíce riadkov naraz by na slabšom telefóne zdržali otvorenie aj každé písmeno.

import { tick } from 'svelte'

/** Koľko obrazoviek dopredu sa zoznam doplní. */
const VOPRED = 3
/** Dopĺňa sa po málo riadkoch, aby sa jeden snímok pri posúvaní nezdržal. */
const KROK = 12

export interface Postupne {
  /** Koľko prvých riadkov vykresliť. */
  readonly kolko: number
  /** Naspäť na začiatok, napr. po zmene filtra. */
  readonly odZaciatku: () => void
  /** `use:` na prvku hneď za posledným riadkom; vykreslí sa, len kým nie je zoznam celý. */
  readonly koniec: (prvok: HTMLElement) => { destroy: () => void }
}

export function postupne(prvych: number, zaciatok = prvych): Postupne {
  let kolko = $state(Math.max(prvych, zaciatok))
  return {
    get kolko() {
      return kolko
    },
    odZaciatku: () => (kolko = prvych),
    koniec(prvok) {
      const okno = prvok.closest<HTMLElement>('.posun')
      let zije = true
      // Vzdialenosť sa počíta od okraja posúvaného prvku; bez `root` by sa rozšírilo len okno prehliadača.
      const pozoruj = new IntersectionObserver(
        async ([z]) => {
          if (!z?.isIntersecting) return
          kolko += KROK
          await tick()
          // Rýchle posunutie môže preskočiť celú dávku; nové pozorovanie povie znova, či koniec ešte vidno.
          if (!zije || !prvok.isConnected) return
          pozoruj.unobserve(prvok)
          pozoruj.observe(prvok)
        },
        { root: okno, rootMargin: `0px 0px ${VOPRED * 100}% 0px` },
      )
      pozoruj.observe(prvok)
      return {
        destroy: () => {
          zije = false
          pozoruj.disconnect()
        },
      }
    },
  }
}
