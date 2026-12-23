// SPDX-License-Identifier: MPL-2.0
//
// JEDINÉ miesto, kde sa rozhoduje, z akého jadra aplikácia berie dáta. Zostava má vždy skutočné jadro.
// Náhradu s ukážkovými dátami v pamäti dovolí len vývojový server na adrese ?ukazka; vtedy obrazovka
// stále ukazuje nápis „Ukážka, dáta sa neukladajú“.

import { nacitajCele, nacitajZalozenie, otvorJadro as otvorSkutocne, type OtvorJadro, type StavZariadenia } from '@poznamkovnik/jadro'
import { cesta } from './lib/cesta.svelte'
import { kniznica } from './lib/loro'
import { najdiModul, obrazovka } from './moduly/register'

const ukazka = import.meta.env.DEV ? new URLSearchParams(location.search).get('ukazka') : null

/** `true` = dáta sú len v pamäti. Nápis sa z tejto hodnoty riadi sám, vypnúť zvlášť sa nedá. */
export const UKAZKA: boolean = ukazka !== null

/** Sú súbory aplikácie v zariadení? Potom na poradí sťahovania nezáleží. */
const vZariadeni = (): boolean => !!navigator.serviceWorker?.controller || '__TAURI_INTERNALS__' in window

/** Obrazovka, na ktorej sa aplikácia otvorí. */
export const uvodnaObrazovka = async (): Promise<unknown> => obrazovka(najdiModul(cesta.teraz.modul))

/** Stiahne naraz všetko, čo treba na otvorenie účtu. Neúspech sa ohlási tam, kde sa na to naozaj čaká. */
const pripravVsetko = (): void => void Promise.all([kniznica.priprav(), nacitajCele(), uvodnaObrazovka()]).catch(() => {})

/** Kto aplikáciu už má, ten bude účet otvárať; nemusí sa čakať, čo povie úložisko. */
export function pripravVopred(): void {
  if (!UKAZKA && vZariadeni()) pripravVsetko()
}

export const otvorJadro: OtvorJadro = async (moznosti) => {
  if (import.meta.env.DEV && UKAZKA) {
    await kniznica.priprav()
    return otvorUkazku(moznosti)
  }
  const stav = await otvorSkutocne({ ...moznosti, kniznica })
  // Úplne prvé otvorenie: na pomalej sieti ide najprv to, na čo bude človek čakať po ťuknutí na „Začať písať“.
  if (stav.stav === 'prazdne') void nacitajZalozenie().catch(() => {}).then(pripravVsetko)
  if (stav.stav === 'rozbehnute') pripravVsetko()
  return stav
}

/** Adresa ?ukazka=prazdne alebo ?ukazka=uz_otvorene ukáže prvé spustenie, resp. druhé okno; ?ukazka=spolocne tablet v kuchyni, ?ukazka=autor účet autora aplikácie, ?ukazka=pomaly prvé spustenie, pri ktorom sa zvyšok aplikácie sťahuje štvrť minúty. */
async function otvorUkazku({ platforma, nazovZariadenia }: Parameters<OtvorJadro>[0]): Promise<StavZariadenia> {
  const { otvorNahradu, ovladanieNahrady } = await import('@poznamkovnik/jadro/nahrada')
  const pomaly = ukazka === 'pomaly'
  const zaciatok = pomaly ? 'prazdne' : ukazka === 'prazdne' || ukazka === 'uz_otvorene' || ukazka === 'spolocne' || ukazka === 'autor' ? ukazka : 'ukazka'
  const stav = await otvorNahradu({ platforma, nazovZariadenia, zaciatok, ...(pomaly ? { kniznica: 15_000 } : {}) })
  // V konzole prehliadača: ukazka.nastavStav({ stav: 'pozastavene', caka: 3 })
  if (stav.stav === 'pripravene') Object.assign(globalThis, { ukazka: ovladanieNahrady(stav.jadro) })
  return stav
}
