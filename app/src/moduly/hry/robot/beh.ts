// SPDX-License-Identifier: MPL-2.0
// Celý beh programu sa spočíta naraz a obrazovka ho len prehráva; preto sa dá zastaviť, krokovať aj vrátiť.

import { ChybaKodu, type Krok, precitaj, VelaKrokov, type Veta, vykonaj } from './python'
import { chyba, type Chyba, jeNehoda, odtlacok, type Stav, type Udalost } from './svet'

export interface Beh {
  readonly kroky: readonly Krok[]
  readonly koniec:
    | { readonly druh: 'hotovo' }
    | { readonly druh: 'nehoda'; readonly co: Udalost }
    | { readonly druh: 'chyba'; readonly chyba: ChybaKodu }
    /** Bežal by stále dookola. */
    | { readonly druh: 'dookola' }
    /** Dobehol, ale úloha nie je splnená. */
    | { readonly druh: 'nesplnene'; readonly co: Chyba }
}

export function spusti(program: string | readonly Veta[], zaciatok: Stav): Beh {
  const kroky: Krok[] = []
  try {
    for (const k of vykonaj(typeof program === 'string' ? precitaj(program) : program, zaciatok)) kroky.push(k)
  } catch (ch) {
    if (ch instanceof ChybaKodu) return { kroky, koniec: { druh: 'chyba', chyba: ch } }
    if (ch instanceof VelaKrokov) return { kroky: poPrvyKruh(kroky), koniec: { druh: 'dookola' } }
    throw ch
  }
  const posledny = kroky.at(-1)
  if (jeNehoda(posledny?.udalost)) return { kroky, koniec: { druh: 'nehoda', co: posledny!.udalost! } }
  const co = chyba(posledny?.stav ?? zaciatok)
  return { kroky, koniec: co ? { druh: 'nesplnene', co } : { druh: 'hotovo' } }
}

/** Z nekonečného behu stačí ukázať, kým sa nezopakuje ten istý okamih, a ešte kúsok, aby bolo vidno, že je to kruh. */
function poPrvyKruh(kroky: readonly Krok[]): readonly Krok[] {
  const boli = new Map<string, number>()
  for (const [i, k] of kroky.entries()) {
    const kluc = `${k.riadok} ${odtlacok(k.stav)} ${JSON.stringify(k.premenne)}`
    const prvy = boli.get(kluc)
    if (prvy !== undefined) return kroky.slice(0, Math.min(kroky.length, Math.max(i + 1, Math.min(60, i + 2 * (i - prvy)))))
    boli.set(kluc, i)
  }
  return kroky.slice(0, 80)
}
