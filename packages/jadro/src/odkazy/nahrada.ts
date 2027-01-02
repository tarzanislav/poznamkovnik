// SPDX-License-Identifier: MPL-2.0
// Odkazy autorovi pre náhradu jadra: nič neposiela, stavy sa menia samy po chvíli.

import { Chyba } from '../chyby'
import type { MojOdkaz, Odkazy, OdkazOdCloveka } from '../rozhranie'
import { Hodnota } from '../sledovane'

interface Prostredie {
  teraz(): number
  pockaj(ms?: number): Promise<void>
  zapis<T>(urob: () => T): Promise<T>
}

export interface OvladanieOdkazov {
  /** Autor odpovedal na najnovší odkaz z tohto zariadenia. */
  odpovedAutora(text: string): void
  bezSiete(zapnute: boolean): void
}

const HODINA = 3_600_000

export function odkazyNahrady(p: Prostredie, s: { readonly ukazka: boolean; readonly autor: boolean }): Odkazy & { readonly ovladanie: OvladanieOdkazov } {
  let offline = false
  let poradie = 0
  const teraz = p.teraz()
  const moje = new Hodnota<readonly MojOdkaz[]>(
    s.ukazka
      ? [
          { id: 'moj-1', druh: 'napad', text: 'Hodilo by sa radiť nákup podľa obchodu, do ktorého idem.', vytvorene: teraz - 50 * HODINA, odoslane: teraz - 50 * HODINA, odpoved: { text: 'Ďakujem, dobrý nápad. Skúsim to pridať v januári.', prislo: teraz - 2 * HODINA, videna: false } },
          { id: 'moj-2', druh: 'pochvala', text: '', vytvorene: teraz - 90 * HODINA, odoslane: teraz - 90 * HODINA },
        ]
      : [],
    true,
  )
  const odLudi = new Hodnota<readonly OdkazOdCloveka[]>(
    [
      { id: 'od-1', druh: 'chyba', text: 'Keď otočím telefón, zoznam skočí na začiatok.\nStáva sa to len v nákupe.', udaje: 'Poznámkovník 0.1.0\nAndroid 16, Chrome 158\nJazyk: sk', prislo: teraz - HODINA, precitane: false, odpovedane: false, vybavene: false },
      { id: 'od-2', druh: 'napad', text: 'Mohli by sa dať zoznamy zdieľať aj so susedmi?', prislo: teraz - 20 * HODINA, precitane: false, odpovedane: false, vybavene: false },
      { id: 'od-3', druh: 'pochvala', text: 'Konečne nákup, ktorý vidíme obaja. Ďakujeme!', prislo: teraz - 30 * HODINA, precitane: true, odpovedane: true, odpoved: 'Teší ma to.', vybavene: false },
      { id: 'od-4', druh: 'chyba', text: 'Preklep na obrazovke Rodina.', prislo: teraz - 200 * HODINA, precitane: true, odpovedane: false, vybavene: true },
    ],
    true,
  )
  const novinky = new Hodnota(false, true)
  const prepocitaj = (): void =>
    novinky.nastav(moje.nahliadni().some((x) => x.odpoved?.videna === false) || (s.autor && odLudi.nahliadni().some((x) => !x.precitane && !x.vybavene)))
  moje.subscribe(prepocitaj)
  odLudi.subscribe(prepocitaj)

  const uprav = (id: string, zmena: Partial<OdkazOdCloveka>): Promise<void> => {
    if (!odLudi.nahliadni().some((x) => x.id === id)) return Promise.reject(new Chyba('nenajdene'))
    return p.zapis(() => odLudi.nastav(odLudi.nahliadni().map((x) => (x.id === id ? { ...x, ...zmena } : x))))
  }
  return {
    dostupne: true,
    moje,
    posli: async (o) => {
      if (o.text.trim() === '' && o.druh !== 'pochvala') throw new Chyba('neplatne')
      const id = `novy-${++poradie}`
      await p.zapis(() => moje.nastav([{ ...o, id, vytvorene: p.teraz() }, ...moje.nahliadni()]))
      if (offline) return 'caka'
      await p.pockaj()
      moje.nastav(moje.nahliadni().map((x) => (x.id === id ? { ...x, odoslane: p.teraz() } : x)))
      return 'odoslane'
    },
    zmaz: (id) => p.zapis(() => moje.nastav(moje.nahliadni().filter((x) => x.id !== id))),
    oznacVidene: async () => moje.nastav(moje.nahliadni().map((x) => (x.odpoved === undefined ? x : { ...x, odpoved: { ...x.odpoved, videna: true } }))),
    novinky,
    klucAutora: 'ukazka'.repeat(712).slice(0, 4_269),
    autor: s.autor
      ? {
          zoznam: odLudi,
          obnov: async () => {
            await p.pockaj()
            if (offline) throw new Chyba('offline')
          },
          precitaj: (id) => uprav(id, { precitane: true }),
          odpovedz: (id, text) => uprav(id, { odpoved: text, odpovedane: true, precitane: true }),
          vybav: (id) => uprav(id, { vybavene: true, precitane: true }),
          zmaz: (ids) => p.zapis(() => odLudi.nastav(odLudi.nahliadni().filter((x) => !ids.includes(x.id)))),
        }
      : undefined,
    ovladanie: {
      odpovedAutora: (text) => {
        const [prvy, ...ostatne] = moje.nahliadni()
        if (prvy !== undefined) moje.nastav([{ ...prvy, odpoved: { text, prislo: p.teraz(), videna: false } }, ...ostatne])
      },
      bezSiete: (zapnute) => void (offline = zapnute),
    },
  }
}
