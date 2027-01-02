// SPDX-License-Identifier: MPL-2.0
// Pravidlá, ktoré sú v zákone (0032): každé číslo je v obsah/predajna/pravidla.json s dňom overenia a zdrojom, v kóde nie.
// Čo overené nie je, sa použiť nedá; funkcia to povie a predajňa taký tovar nepredá.

import { aleboNic, type Citac, cislo, den, jednoZ, objekt, precitaj, text, tvar, zoznam } from './overenie'
import { ano, type Den, nie, type Vysledok } from './zaklad'

/** Čo musí vypísať každý doklad. */
export const UDAJE_DOKLADU = ['kod_pokladnice', 'qr', 'cislo', 'cas', 'tovar', 'sadzby', 'zaokruhlenie', 'spolu'] as const

/** Hodnota pravidla; `null` len tam, kde ju ešte nepoznáme. */
const HODNOTY = {
  dph_sadzby: zoznam(cislo(1, 100), 5, 1),
  dph_sladkosti: cislo(1, 100),
  hotovost_krok: cislo(1, 100),
  bezhotovostne_nad: cislo(0, 100_000),
  udaje_dokladu: zoznam(jednoZ(...UDAJE_DOKLADU), UDAJE_DOKLADU.length, 1),
  zaloha_plast: cislo(1, 1000),
  zaloha_plech: cislo(1, 1000),
  zaloha_sklo: aleboNic(cislo(1, 1000)),
  mrazene_najviac: cislo(-40, 0),
  mrazene_odchylka: cislo(0, 10),
  chladene_podla_obalu: jednoZ(true),
  zlava_dni: cislo(1, 365),
  reklamacia_dni: cislo(1, 365),
  vek_alkohol_tabak: cislo(1, 30),
  vek_energeticke: cislo(1, 30),
} satisfies Record<string, Citac<unknown>>
export type IdPravidla = keyof typeof HODNOTY
export type HodnotaPravidla<K extends IdPravidla> = ReturnType<(typeof HODNOTY)[K]>
export const ID_PRAVIDIEL = Object.keys(HODNOTY) as readonly IdPravidla[]

export interface Pravidlo<K extends IdPravidla = IdPravidla> {
  readonly id: K
  readonly hodnota: HodnotaPravidla<K>
  /** Deň overenia; `null` = treba ešte overiť. */
  readonly overene: Den | null
  readonly zdroj: string
}
export type Pravidla = { readonly [K in IdPravidla]?: Pravidlo<K> }

export function citajPravidla(json: unknown): Vysledok<Pravidla> {
  const riadok: Citac<Pravidlo> = (x, kde) => {
    const meno = objekt({ id: jednoZ(...ID_PRAVIDIEL), hodnota: (h: unknown) => h, overene: aleboNic(den), zdroj: text(200) })(x, kde)
    return { ...meno, hodnota: HODNOTY[meno.id](meno.hodnota, `${kde}.hodnota`) } as Pravidlo
  }
  const v = precitaj(objekt({ tvar, pravidla: zoznam(riadok, 100) }), json)
  if (!v.ok) return v
  const von: Record<string, Pravidlo> = {}
  for (const p of v.hodnota.pravidla) {
    if (von[p.id]) return nie('id_obsadene', p.id)
    von[p.id] = p
  }
  return ano(von as Pravidla)
}

/** Hodnota pravidla, len ak je overené. */
export function pravidlo<K extends IdPravidla>(p: Pravidla, k: K): Vysledok<NonNullable<HodnotaPravidla<K>>> {
  const r = p[k] as Pravidlo<K> | undefined
  if (!r) return nie('pravidlo_chyba', k)
  return r.overene === null || r.hodnota === null ? nie('pravidlo_neoverene', k) : ano(r.hodnota as NonNullable<HodnotaPravidla<K>>)
}
