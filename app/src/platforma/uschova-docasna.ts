// SPDX-License-Identifier: MPL-2.0
// Úschova v pamäti, kým jadro nevyvezie webovú úschovu (0003 §8). Nič neuloží natrvalo.

import type { Uschova } from '@poznamkovnik/jadro'

export function docasnaUschova(): Uschova {
  const obsah = new Map<string, Uint8Array>()
  return {
    uloz: async (nazov, bajty) => void obsah.set(nazov, bajty.slice()),
    nacitaj: async (nazov) => obsah.get(nazov)?.slice(),
    zmaz: async (nazov) => void obsah.delete(nazov),
  }
}
