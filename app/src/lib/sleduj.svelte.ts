// SPDX-License-Identifier: MPL-2.0

import type { Sledovane } from '@poznamkovnik/jadro'
import { tick, untrack } from 'svelte'
import { davkuj } from './davkuj'

export interface Sledovana<T> {
  readonly hodnota: T | undefined
  /** `false`, kým jadro hodnotu ešte len číta; prázdny zoznam vtedy neznamená „nič tu nie je“. */
  readonly nacitane: boolean
}

/**
 * Sleduje hodnotu z jadra v komponente. Zdroj je funkcia, takže sa sledovanie samo prepne,
 * keď sa zmení napr. vybraný zoznam. Volať len pri vzniku komponentu.
 */
export function sleduj<T>(zdroj: () => Sledovane<T> | undefined): Sledovana<T> {
  let hodnota = $state.raw<T | undefined>()
  let nacitane = $state(false)
  $effect.pre(() => {
    const s = zdroj()
    return untrack(() => {
      if (!s) {
        hodnota = undefined
        nacitane = true
        return
      }
      nacitane = false
      return s.subscribe((h) => {
        hodnota = h
        nacitane = s.nacitane()
      })
    })
  })
  return {
    get hodnota() {
      return hodnota
    },
    get nacitane() {
      return nacitane
    },
  }
}

/** Zlúči rovnakú zbierku z viacerých priestorov (moje a rodinné) do jedného zoznamu. */
export function sledujVsetky<T>(zdroje: () => readonly Sledovane<readonly T[]>[]): {
  readonly hodnota: readonly T[]
  readonly nacitane: boolean
} {
  let casti = $state.raw<readonly (readonly T[])[]>([])
  let nacitane = $state(false)
  $effect.pre(() => {
    const zoznam = zdroje()
    return untrack(() => {
      const kopia: (readonly T[])[] = zoznam.map(() => [])
      const hotove = zoznam.map(() => false)
      const ukaz = () => {
        casti = [...kopia]
        nacitane = hotove.every(Boolean)
      }
      const davka = davkuj(() => {
        ukaz()
        return tick()
      })
      let prihlasuje = true
      const zrusenia = zoznam.map((s, i) =>
        s.subscribe((h) => {
          kopia[i] = h
          hotove[i] = s.nacitane()
          if (prihlasuje) return
          // Dokončenie načítania sa neodkladá; dovtedy obrazovka nevie, čo má vybrať.
          if (!nacitane && hotove.every(Boolean)) ukaz()
          else davka.ohlas()
        }),
      )
      // Čo jadro povie hneď pri prihlásení, je na obrazovke bez čakania.
      prihlasuje = false
      ukaz()
      return () => {
        davka.zrus()
        zrusenia.forEach((zrus) => zrus())
      }
    })
  })
  const spolu = $derived(casti.flat())
  return {
    get hodnota() {
      return spolu
    },
    get nacitane() {
      return nacitane
    },
  }
}
