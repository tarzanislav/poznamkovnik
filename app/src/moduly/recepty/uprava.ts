// SPDX-License-Identifier: MPL-2.0
// Text z polí ↔ suroviny a kroky s ich Id. Recept môže medzitým upraviť aj niekto iný; uložením sa mu nič neprepíše.

import type { NovyRecept } from '@poznamkovnik/jadro'
import { sCastou, zvolenaCast } from './kategorie'

/** Obsah bez `id`, na porovnanie. */
const obsah = (x: { readonly id?: string }): string => {
  const { id: _, ...zvysok } = x
  return JSON.stringify(Object.entries(zvysok).filter(([, h]) => h !== undefined).sort(([a], [b]) => (a < b ? -1 : 1)))
}

/**
 * Riadkom z poľa vráti Id prvkov, ktorými boli: najprv podľa celého obsahu, potom podľa mena (zmenilo sa množstvo) a nakoniec
 * podľa miesta (zmenilo sa meno). Čo ostane, je nové a Id dostane tu, aby ďalšie uloženie aj vrátenie vedelo, že je moje.
 */
export function priradId<T extends { readonly id?: string }>(povodne: readonly (T & { readonly id: string })[], nove: readonly T[], meno: (x: T) => string): readonly (T & { readonly id: string })[] {
  const volne = new Set(povodne)
  const v: ((T & { readonly id: string }) | undefined)[] = nove.map(() => undefined)
  const skus = (sedi: (stary: T & { readonly id: string }, novy: T, i: number) => boolean): void =>
    nove.forEach((n, i) => {
      if (v[i] !== undefined) return
      for (const s of volne) {
        if (!sedi(s, n, i)) continue
        volne.delete(s)
        v[i] = { ...n, id: s.id }
        return
      }
    })
  skus((s, n) => obsah(s) === obsah(n))
  skus((s, n) => meno(s) === meno(n))
  skus((s, _, i) => povodne[i] === s && povodne.length === nove.length)
  return v.map((x, i) => x ?? { ...nove[i]!, id: crypto.randomUUID() })
}

/**
 * Spojí moju úpravu s tým, čo je v recepte teraz. `povodne` je, čo som mal pred sebou, keď som začal písať.
 *  - čoho som sa nedotkol, platí tak, ako je teraz;
 *  - čo medzitým pribudlo inde, ostane za svojím susedom;
 *  - čo medzitým niekto odstránil a ja som to nemenil, sa nevráti.
 */
export function spoj<T extends { readonly id?: string }>(povodne: readonly T[], moje: readonly T[], teraz: readonly T[]): readonly T[] {
  const predtym = new Map(povodne.map((x) => [x.id, x]))
  const dnes = new Map(teraz.map((x) => [x.id, x]))
  const v = moje.flatMap((m): T[] => {
    const p = m.id === undefined ? undefined : predtym.get(m.id)
    // Čo som zmenil a niekto medzitým odstránil, sa vráti v mojom znení.
    if (p === undefined || obsah(p) !== obsah(m)) return [m]
    const d = dnes.get(m.id)
    return d === undefined ? [] : [d]
  })
  teraz.forEach((x, i) => {
    if (predtym.has(x.id)) return
    const pred = teraz.slice(0, i).reverse().find((y) => v.some((z) => z.id === y.id))
    v.splice(pred === undefined ? 0 : v.findIndex((z) => z.id === pred.id) + 1, 0, x)
  })
  return v
}

/** Zmenil sa zoznam? Uloženie bez zmeny nemá nič poslať. */
export const rovnake = (a: readonly { readonly id?: string }[], b: readonly { readonly id?: string }[]): boolean => a.length === b.length && a.every((x, i) => x.id === b[i]!.id && obsah(x) === obsah(b[i]!))

type Polia = Pick<NovyRecept, 'nazov' | 'porcie' | 'suroviny' | 'kroky' | 'stitky' | 'zdroj_odkaz'>

/**
 * Čo zapísať, aby sa recept `dnes` zmenil tak, ako ja z `z` na `na`. Uloženie ide z toho, čo som mal pred sebou, na to, čo je v
 * poliach; vrátenie presne opačne. Čoho som sa nedotkol, ostane pri oboch tak, ako je. Keď netreba nič, vráti `undefined`.
 */
export function zmenaReceptu(z: Polia, na: Polia, dnes: Polia): Partial<NovyRecept> | undefined {
  const zmena: Record<string, unknown> = {}
  for (const p of ['nazov', 'porcie', 'zdroj_odkaz'] as const) if (na[p] !== z[p] && na[p] !== dnes[p]) zmena[p] = na[p]
  for (const p of ['suroviny', 'kroky'] as const) {
    const v = spoj<{ readonly id?: string }>(z[p], na[p], dnes[p])
    if (!rovnake(v, dnes[p])) zmena[p] = v
  }
  // Zo štítkov je moja len časť zoznamu; ostatné v poli nechám tak.
  const cast = zvolenaCast(na.stitky)
  if (cast !== zvolenaCast(z.stitky) && cast !== zvolenaCast(dnes.stitky)) zmena['stitky'] = sCastou(dnes.stitky, cast)
  return Object.keys(zmena).length === 0 ? undefined : (zmena as Partial<NovyRecept>)
}
