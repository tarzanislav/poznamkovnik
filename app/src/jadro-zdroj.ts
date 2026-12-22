// SPDX-License-Identifier: MPL-2.0
//
// JEDINÉ miesto, kde sa rozhoduje, z akého jadra aplikácia berie dáta.
// Kým nie je hotové skutočné jadro, beží náhrada v pamäti a obrazovka stále ukazuje
// nápis „Ukážka, dáta sa neukladajú“. Prepnutie = vyvezené `otvorJadro` a UKAZKA = false.

import type { OtvorJadro } from '@poznamkovnik/jadro'
import { otvorNahradu, ovladanieNahrady } from '@poznamkovnik/jadro/nahrada'
import { pripravLoro } from './lib/loro'

/** `true` = dáta sú len v pamäti. Nápis sa z tejto hodnoty riadi sám, vypnúť zvlášť sa nedá. */
export const UKAZKA: boolean = true

export const otvorJadro: OtvorJadro = async ({ platforma, nazovZariadenia }) => {
  await pripravLoro()
  // Adresa ?ukazka=prazdne alebo ?ukazka=uz_otvorene ukáže prvé spustenie, resp. druhé okno.
  const co = new URLSearchParams(location.search).get('ukazka')
  const zaciatok = co === 'prazdne' || co === 'uz_otvorene' ? co : 'ukazka'
  const stav = await otvorNahradu({ platforma, nazovZariadenia, zaciatok })
  // V konzole prehliadača: ukazka.nastavStav({ stav: 'pozastavene', caka: 3 })
  if (stav.stav === 'pripravene') Object.assign(globalThis, { ukazka: ovladanieNahrady(stav.jadro) })
  return stav
}
