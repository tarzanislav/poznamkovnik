// SPDX-License-Identifier: MPL-2.0
//
// JEDINÉ miesto, kde sa rozhoduje, z akého jadra aplikácia berie dáta. Zostava má vždy skutočné jadro.
// Náhradu s ukážkovými dátami v pamäti dovolí len vývojový server na adrese ?ukazka; vtedy obrazovka
// stále ukazuje nápis „Ukážka, dáta sa neukladajú“.

import { otvorJadro as otvorSkutocne, type OtvorJadro, type StavZariadenia, type Zaciatok } from '@poznamkovnik/jadro'
import { pripravLoro } from './lib/loro'

const ukazka = import.meta.env.DEV ? new URLSearchParams(location.search).get('ukazka') : null

/** `true` = dáta sú len v pamäti. Nápis sa z tejto hodnoty riadi sám, vypnúť zvlášť sa nedá. */
export const UKAZKA: boolean = ukazka !== null

/**
 * Loro (WebAssembly, vyše 2 MB) sa sťahuje súbežne so zvyškom. Čaká sa naň až vtedy, keď má jadro čo
 * otvárať, takže prvá obrazovka na čistom zariadení sa ukáže hneď.
 */
const poLoro = (z: Zaciatok): Zaciatok => ({
  novyUcet: () => pripravLoro().then(() => z.novyUcet()),
  ukazQr: (kto) => pripravLoro().then(() => z.ukazQr(kto)),
  prijmiQr: (text, ucel, kto) => pripravLoro().then(() => z.prijmiQr(text, ucel, kto)),
  obnovZKodu: (kod) => pripravLoro().then(() => z.obnovZKodu(kod)),
})

export const otvorJadro: OtvorJadro = async (moznosti) => {
  const loro = pripravLoro()
  // Neúspech sa ohlási tam, kde sa na Loro čaká; tu nesmie ostať bez príjemcu.
  loro.catch(() => {})
  if (import.meta.env.DEV && UKAZKA) {
    await loro
    return otvorUkazku(moznosti)
  }
  const { uschova } = moznosti
  const stav = await otvorSkutocne({
    ...moznosti,
    uschova: {
      uloz: (nazov, bajty) => uschova.uloz(nazov, bajty),
      zmaz: (nazov) => uschova.zmaz(nazov),
      // Uložené tajomstvo znamená, že účet v zariadení je a jadro hneď začne otvárať dokumenty.
      nacitaj: async (nazov) => {
        const bajty = await uschova.nacitaj(nazov)
        if (bajty !== undefined) await pripravLoro()
        return bajty
      },
    },
  })
  return stav.stav === 'prazdne' ? { stav: 'prazdne', zaciatok: poLoro(stav.zaciatok) } : stav
}

/** Adresa ?ukazka=prazdne alebo ?ukazka=uz_otvorene ukáže prvé spustenie, resp. druhé okno; ?ukazka=spolocne tablet v kuchyni, ?ukazka=autor účet autora aplikácie. */
async function otvorUkazku({ platforma, nazovZariadenia }: Parameters<OtvorJadro>[0]): Promise<StavZariadenia> {
  const { otvorNahradu, ovladanieNahrady } = await import('@poznamkovnik/jadro/nahrada')
  const zaciatok = ukazka === 'prazdne' || ukazka === 'uz_otvorene' || ukazka === 'spolocne' || ukazka === 'autor' ? ukazka : 'ukazka'
  const stav = await otvorNahradu({ platforma, nazovZariadenia, zaciatok })
  // V konzole prehliadača: ukazka.nastavStav({ stav: 'pozastavene', caka: 3 })
  if (stav.stav === 'pripravene') Object.assign(globalThis, { ukazka: ovladanieNahrady(stav.jadro) })
  return stav
}
