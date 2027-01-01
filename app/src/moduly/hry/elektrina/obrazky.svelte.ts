// SPDX-License-Identifier: MPL-2.0
// Maľované súčiastky. Na dosku prídu, až keď sú načítané všetky, aby sa nemiešali s kreslenými v kóde.

import { nacitajObrazok, obrazokHry } from '../obrazky'

const MENA = ['bateria', 'ziarovka', 'ziarovka-svieti', 'vypinac-podlozka', 'prepinac-podlozka', 'paka-zapnuta', 'paka-vypnuta', 'paka-modra', 'odpor', 'led', 'led-svieti', 'motor', 'vrtula', 'bzuciak', 'poistka'] as const
export const MALBA = Object.fromEntries(MENA.map((m) => [m, obrazokHry(`obvod-${m}`)])) as Readonly<Record<(typeof MENA)[number], string | undefined>>
export const malba = $state({ je: false })

let nacitava = false
export function pripravMalbu(): void {
  if (nacitava) return
  nacitava = true
  void Promise.all(MENA.map((m) => nacitajObrazok(MALBA[m]))).then((o) => (malba.je = o.every(Boolean)))
}
