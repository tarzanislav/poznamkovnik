// SPDX-License-Identifier: MPL-2.0
// Obsah predajne pripravený na prácu. Čo v ňom nesedí, predajňu neotvorí, lebo zle naučená cena alebo sadzba je horšia
// než nijaká; obsah stráži skúška balíka predajna.
import { citajDodavatelov, citajPravidla, citajTovar, citajUlohy, type Dovod, type Obchod, type Predajna, pripravPredajnu, type Cinnost, type Kontrola, type Rec, type Vysledok } from '@poznamkovnik/predajna'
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

const nazvy: Readonly<Record<string, string>> = slova.tovar
const dovody: Readonly<Record<string, string>> = slova.dovody
export const nazovTovaru = (o: Predajna, id: string): string => o.tovar.get(id)?.nazov ?? nazvy[id] ?? id
const reci: Readonly<Record<string, string>> = (slova as { reci?: Record<string, string> }).reci ?? {}
export const vetaRec = (r: Rec): string => reci[r] ?? r
export const vetaPreco = (c: { readonly dovod: Dovod } | { readonly veta: string }): string => ('veta' in c ? c.veta : (dovody[c.dovod] ?? c.dovod))

const { kontroly, cinnosti } = slova as unknown as { readonly kontroly?: Readonly<Record<string, { readonly dobre: string; readonly zle: string }>>; readonly cinnosti?: Readonly<Record<string, string>> }
export const vetaKontroly = (k: Kontrola, dobre: boolean): string => kontroly?.[k]?.[dobre ? 'dobre' : 'zle'] ?? k
export const vetaCinnosti = (c: Cinnost): string => cinnosti?.[c] ?? c
