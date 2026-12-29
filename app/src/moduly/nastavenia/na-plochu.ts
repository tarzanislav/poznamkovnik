// SPDX-License-Identifier: MPL-2.0
import { txt } from '../../lib/vzhlad.svelte'
import type { Instalacia } from '../../platforma'

/** Presné kroky na pridanie na plochu v tomto prehliadači. */
export function krokyNaPlochu(instalacia: Instalacia): readonly string[] {
  const t = txt().nastavenia
  switch (instalacia) {
    case 'navod_iphone':
      return t.naPlochuIphone
    case 'navod_samsung':
      return t.naPlochuSamsung
    case 'navod_pocitac':
      return t.naPlochuPocitac
    case 'navod_mac':
      return t.naPlochuMac
    default:
      return t.naPlochuAndroid
  }
}
