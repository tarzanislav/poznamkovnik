// SPDX-License-Identifier: MPL-2.0
// Obsah predajne pripravený na prácu. Čo v ňom nesedí, predajňu neotvorí, lebo zle naučená cena alebo sadzba je horšia
// než nijaká; obsah stráži skúška balíka predajna.
import { citajPravidla, citajTovar, type Dovod, type Predajna, pripravPredajnu, type Vysledok } from '@poznamkovnik/predajna'
import pravidla from '../../../../../obsah/predajna/pravidla.json'
import slova from '../../../../../obsah/predajna/texty-sk.json'
import tovar from '../../../../../obsah/predajna/tovar.json'

const maBytDobre = <T>(v: Vysledok<T>): T => {
  if (!v.ok) throw new Error(`Obsah predajne: ${v.dovod} ${v.kde ?? ''}`)
  return v.hodnota
}
export const otvorPredajnu = (): Predajna => maBytDobre(pripravPredajnu(maBytDobre(citajTovar(tovar)), maBytDobre(citajPravidla(pravidla))))

const nazvy: Readonly<Record<string, string>> = slova.tovar
const dovody: Readonly<Record<string, string>> = slova.dovody
export const nazovTovaru = (o: Predajna, id: string): string => o.tovar.get(id)?.nazov ?? nazvy[id] ?? id
export const vetaPreco = (d: Dovod): string => dovody[d] ?? d
