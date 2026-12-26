// SPDX-License-Identifier: MPL-2.0
// Dátumy modulu slovom. Skladajú sa z lib/cas a z mien dní, ktoré majú pripomienky.

import type { Datum } from '@poznamkovnik/jadro'
import { datum as sRokom, denSlovne } from '../../lib/cas'
import type { TextyPripomienok } from '../../texty/pripomienky/sk'
import type { Obdobie } from './skola'
import { oDni } from './skola'

type Jazyk = Parameters<typeof denSlovne>[1]

/** „utorok 9. marca“ */
export const denSMenom = (d: Datum, j: Jazyk, t: Pick<TextyPripomienok, 'cas'>): string => `${t.cas.dni[(new Date(Date.parse(d)).getUTCDay() + 6) % 7]} ${denSlovne(d, j)}`
/** „9. marca“, „15. – 19. februára“, „23. decembra – 7. januára“; v oboch jazykoch modulu rovnako. */
export const rozsah = (od: Datum, po: Datum, j: Jazyk): string => (od === po ? denSlovne(od, j) : `${od.slice(0, 7) === po.slice(0, 7) ? `${Number(od.slice(8))}.` : denSlovne(od, j)}\u00a0– ${denSlovne(po, j)}`)
export const trvanie = (o: Pick<Obdobie, 'od' | 'do'>, j: Jazyk): string => rozsah(o.od, o.do, j)
/** „dnes“, „zajtra“, „o 12 dní“ */
export const oKolko = (dnes: Datum, d: Datum, t: Pick<TextyPripomienok, 'cas'>): string => t.cas.ostava(oDni(dnes, d))
/** „23. 10. 2026“ */
export const overeneDna = (d: Datum, j: Jazyk): string => sRokom(new Date(`${d}T12:00:00`).getTime(), j)
