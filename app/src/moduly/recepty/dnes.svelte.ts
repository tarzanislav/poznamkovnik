// SPDX-License-Identifier: MPL-2.0
import type { Datum } from '@poznamkovnik/jadro'
import { denSuboru } from '../../lib/cas'

/** Dnešný dátum; po polnoci a po návrate do aplikácie sa zmení sám. Volať len pri vzniku komponentu. */
export function sledujDnes(): { readonly dnes: Datum } {
  let dnes = $state(denSuboru(new Date()))
  $effect(() => {
    const over = () => (dnes = denSuboru(new Date()))
    const casovac = setInterval(over, 60_000)
    document.addEventListener('visibilitychange', over)
    return () => {
      clearInterval(casovac)
      document.removeEventListener('visibilitychange', over)
    }
  })
  return {
    get dnes() {
      return dnes
    },
  }
}
