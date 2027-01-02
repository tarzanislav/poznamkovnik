// SPDX-License-Identifier: MPL-2.0
// Súperi pri kartách: zvieratká s menami a chvíľa na rozmyslenie, aby sa dalo sledovať, čo sa na stole deje.

import { pockaj } from '../pohyb'
import type { Hrac } from '../rozhranie'
import { htxt } from '../texty.svelte'

export const superi = (kolko: number): Hrac[] => (['liska', 'sova', 'medved'] as const).slice(0, kolko).map((z, i) => ({ meno: htxt().sedmove.mena[z], zviera: z, farba: [1, 2, 5][i]! }))

/** Kým `podmienka` platí, po chvíli urobí `krok`; zmena stavu alebo prestávka ho zruší. */
export function poChvili(podmienka: () => number | undefined, krok: () => void): void {
  $effect(() => {
    const ms = podmienka()
    if (ms === undefined) return
    let zrusene = false
    void pockaj(ms).then(() => zrusene || krok())
    return () => (zrusene = true)
  })
}
