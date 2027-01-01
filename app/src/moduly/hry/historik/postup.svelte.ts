// SPDX-License-Identifier: MPL-2.0
// Postup v Historikovi: hviezdy kôl, rekord hry bez konca a hotové výjavy. Len v tomto zariadení.

import { uklad } from '../ulozene'
import { KOLA, VYJAVY } from './logika'

interface Postup {
  readonly kola: Readonly<Record<string, number>>
  readonly rekord: number
  readonly vyjavy: readonly string[]
}
let stav = $state.raw<Postup>({ kola: {}, rekord: 0, vyjavy: [] })

/** Čo nie je postup, sa zahodí. */
export function cistyPostup(x: unknown): Postup {
  const o = (x && typeof x === 'object' ? x : {}) as { kola?: unknown; rekord?: unknown; vyjavy?: unknown }
  return {
    kola: Object.fromEntries(Object.entries(o.kola && typeof o.kola === 'object' ? o.kola : {}).filter(([k, h]) => KOLA.some((q) => q.id === k) && [1, 2, 3].includes(h as number))) as Record<string, number>,
    rekord: Number.isInteger(o.rekord) && (o.rekord as number) > 0 ? Math.min(999, o.rekord as number) : 0,
    vyjavy: Array.isArray(o.vyjavy) ? VYJAVY.map((v) => v.id as string).filter((v) => (o.vyjavy as unknown[]).includes(v)) : [],
  }
}
const ulozene = uklad('m17.historik', (x) => {
  const u = cistyPostup(x)
  const kola = { ...u.kola }
  for (const [k, h] of Object.entries(stav.kola)) kola[k] = Math.max(h, kola[k] ?? 0)
  stav = { kola, rekord: Math.max(u.rekord, stav.rekord), vyjavy: [...new Set([...u.vyjavy, ...stav.vyjavy])] }
})
const zapis = (x: Postup) => {
  stav = x
  void ulozene.uloz(() => stav)
}
export const postup = {
  priprav: ulozene.nacitaj,
  get kola() {
    return stav.kola
  },
  get rekord() {
    return stav.rekord
  },
  get vyjavy() {
    return stav.vyjavy
  },
  kolo(id: string, h: number): void {
    if (h > (stav.kola[id] ?? 0)) zapis({ ...stav, kola: { ...stav.kola, [id]: h } })
  },
  /** Vráti `true`, keď je to nový rekord. */
  bezKonca(n: number): boolean {
    if (n <= stav.rekord) return false
    zapis({ ...stav, rekord: n })
    return true
  },
  vyjav(id: string): void {
    if (!stav.vyjavy.includes(id)) zapis({ ...stav, vyjavy: [...stav.vyjavy, id] })
  },
}
