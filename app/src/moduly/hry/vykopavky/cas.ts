// SPDX-License-Identifier: MPL-2.0
// Dávny čas slovom: „pred 150 mil. rokov“. Čísla sa zaokrúhľujú, aby nepredstierali presnosť.

import { vzhlad } from '../../../lib/vzhlad.svelte'
import { htxt } from '../texty.svelte'

export function kedy(vek: number): string {
  const t = htxt().vykopavky
  const cislo = (x: number, miest: number) => new Intl.NumberFormat(vzhlad.teraz.jazyk, { maximumFractionDigits: miest }).format(x)
  if (vek < 0.0005) return t.dnes
  if (vek < 1) return t.tis(cislo(Number((vek * 1000).toPrecision(2)), 1))
  if (vek < 1000) return t.mil(cislo(Number(vek.toPrecision(vek < 10 ? 2 : 3)), 1))
  return t.mld(cislo(vek / 1000, 1))
}
