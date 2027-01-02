// SPDX-License-Identifier: MPL-2.0
// Obsah predajne pripravený na prácu. Čo v ňom nesedí, predajňu neotvorí, lebo zle naučená cena alebo sadzba je horšia
// než nijaká; obsah stráži skúška balíka predajna.
import { citajDodavatelov, citajPravidla, citajTovar, citajUlohy, type Dovod, type Obchod, type Predajna, pripravPredajnu, type Kontrola, type Rec, type Vysledok } from '@poznamkovnik/predajna'
import dodavatelia from '../../../../../obsah/predajna/dodavatelia.json'
import pravidla from '../../../../../obsah/predajna/pravidla.json'
import slova from '../../../../../obsah/predajna/texty-sk.json'
import tovar from '../../../../../obsah/predajna/tovar.json'
import ulohy from '../../../../../obsah/predajna/ulohy.json'

const maBytDobre = <T>(v: Vysledok<T>): T => {
  if (!v.ok) throw new Error(`Obsah predajne: ${v.dovod} ${v.kde ?? ''}`)
  return v.hodnota
}
export const otvorPredajnu = (): Predajna => maBytDobre(pripravPredajnu(maBytDobre(citajTovar(tovar)), maBytDobre(citajPravidla(pravidla))))
/** Všetko, z čoho sa skladajú úlohy. */
export const obchod = (predajna: Predajna): Obchod => ({ predajna, dodavatelia: maBytDobre(citajDodavatelov(dodavatelia)), ulohy: maBytDobre(citajUlohy(ulohy)) })

/** Slová obsahu po skupinách: stanice, príčiny, kroky… Čo v nich chýba, ukáže sa svojím Id, nie prázdnym miestom. */
type Skupina = 'skladovanie' | 'datumy' | 'pohyby' | 'priciny' | 'rozhodnutia' | 'priklady' | 'stanice' | 'poruchy' | 'cinnosti' | 'kroky' | 'nebezpecenstva' | 'zariadenia' | 'tovar' | 'dovody' | 'reci'
export const slovo = (skupina: Skupina, id: string): string => (slova[skupina] as Readonly<Record<string, string>>)[id] ?? id
export const situacia = (id: string): { readonly nazov: string; readonly povie: string } => (slova.situacie as Readonly<Record<string, { nazov: string; povie: string }>>)[id] ?? { nazov: id, povie: '' }

export const nazovTovaru = (o: Predajna, id: string): string => o.tovar.get(id)?.nazov ?? slovo('tovar', id)
export const vetaRec = (r: Rec): string => slovo('reci', r)
export const vetaPreco = (c: { readonly dovod: Dovod } | { readonly veta: string }): string => ('veta' in c ? c.veta : slovo('dovody', c.dovod))
export const vetaKontroly = (k: Kontrola, dobre: boolean): string => slova.kontroly[k][dobre ? 'dobre' : 'zle']
