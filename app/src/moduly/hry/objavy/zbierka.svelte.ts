// SPDX-License-Identifier: MPL-2.0
// Zbierka objavov: čo človek v ktorej aktivite objavil. Je len v tomto zariadení. Id objavov sa po vydaní nemenia.

import { uklad } from '../ulozene'

type Objavy = Readonly<Record<string, readonly string[]>>

/** Čo nie je zoznam mien, sa zahodí. */
export function cisteObjavy(x: unknown): Objavy {
  if (!x || typeof x !== 'object' || Array.isArray(x)) return {}
  return Object.fromEntries(Object.entries(x).flatMap(([k, v]) => (Array.isArray(v) ? [[k, [...new Set(v.filter((i): i is string => typeof i === 'string' && i.length < 60))].slice(0, 500)]] : [])))
}

let objavy = $state.raw<Objavy>({})
const ulozene = uklad('m17.objavy', (x) => {
  const u = cisteObjavy(x)
  // Čo človek objavil, kým sa čítalo, sa pridá k tomu, čo už mal.
  objavy = { ...u, ...Object.fromEntries(Object.entries(objavy).map(([k, v]) => [k, [...new Set([...(u[k] ?? []), ...v])]])) }
})
export const pripravZbierku = ulozene.nacitaj

export const zbierka = {
  objavene: (aktivita: string): readonly string[] => objavy[aktivita] ?? [],
  ma: (aktivita: string, vec: string): boolean => objavy[aktivita]?.includes(vec) ?? false,
  /** Vráti `true`, keď je to nové. */
  objav(aktivita: string, vec: string): boolean {
    if (this.ma(aktivita, vec)) return false
    objavy = { ...objavy, [aktivita]: [...(objavy[aktivita] ?? []), vec] }
    void ulozene.uloz(() => objavy)
    return true
  },
}
