// SPDX-License-Identifier: MPL-2.0
//
// Pravidelné platby (0013): kedy je ktorá splatná. Opakovanie je uložené rovnako ako pri pripomienkach (RRULE), ale deň,
// ktorý v mesiaci nie je, tu znamená posledný deň mesiaca: nájom splatný 31. sa platí aj vo februári.

import { datumZoDna, denZ, denZDatumu, dniMesiaca, rozlozDen } from '../pripomienky/cas'
import { pravidloNaText, pravidloZTextu } from '../pripomienky/opakovanie'
import type { Datum, Opakovanie, PravidelnaPlatba } from '../rozhranie'

/** Koľko dní vopred sa platba ozve, keď si človek nezvolí inak. */
export const KROKY_PLATBY: readonly number[] = [3]
const NAJDALEJ = 2199

/** Raz za `mesiacov` v deň, ktorý má `splatnost`. */
export const opakovaniePlatby = (mesiacov: number, splatnost: Datum): Opakovanie => pravidloNaText({ kazde: 'mesiac', interval: mesiacov, dniMesiaca: [Number(splatnost.slice(8))] })

type Rytmus = Pick<PravidelnaPlatba, 'dalsia' | 'opakovanie'>

/** Koľko mesiacov je medzi platbami a na ktorý deň pripadajú; `undefined` pri pravidle z novšej verzie. */
function rytmus({ dalsia, opakovanie }: Rytmus): { readonly mesiacov: number; readonly den: number } | undefined {
  const p = pravidloZTextu(opakovanie)
  if (p === undefined || (p.kazde !== 'mesiac' && p.kazde !== 'rok') || p.koniec !== undefined || p.poradia !== undefined || p.mesiace !== undefined || (p.dniMesiaca?.length ?? 1) !== 1) return undefined
  const den = p.dniMesiaca?.[0] ?? Number(dalsia.slice(8))
  return { mesiacov: p.kazde === 'rok' ? p.interval * 12 : p.interval, den: den === -1 ? 31 : den }
}
export const mesiacovPlatby = (p: Rytmus): number | undefined => rytmus(p)?.mesiacov

/** Dni splatnosti od najbližšej nezaplatenej. Pri pravidle, ktorému táto verzia nerozumie, len tá. */
export function* splatnosti(p: Rytmus): Generator<Datum> {
  const prvy = denZDatumu(p.dalsia)
  if (prvy === undefined) return
  yield p.dalsia
  const r = rytmus(p)
  if (r === undefined) return
  const z = rozlozDen(prvy)
  for (let m = z.mesiac - 1 + r.mesiacov; ; m += r.mesiacov) {
    const [rok, mesiac] = [z.rok + Math.floor(m / 12), (m % 12) + 1]
    if (rok > NAJDALEJ) return
    yield datumZoDna(denZ(rok, mesiac, Math.min(r.den, dniMesiaca(rok, mesiac))))
  }
}

/** Splatnosť po najbližšej nezaplatenej; `undefined`, keď ju táto verzia nevie určiť. */
export function dalsiaSplatnost(p: Rytmus): Datum | undefined {
  const [, dalsia] = [splatnosti(p)].flatMap((g) => [g.next().value, g.next().value]) as (Datum | undefined)[]
  return dalsia
}
