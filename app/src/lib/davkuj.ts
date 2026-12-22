// SPDX-License-Identifier: MPL-2.0

/**
 * Spája rýchlo idúce zmeny do jedného prekreslenia. Prvá zmena sa ukáže hneď, ďalšie najskôr
 * `pokoj` ms po dokončení predošlého prekreslenia. Na novom zariadení tak tisíc poznámok, ktoré
 * prichádzajú jedna po druhej, neprekresľuje celý zoznam tisíckrát.
 *
 * `prekresli` má zmenu ukázať a splniť sa, keď je na obrazovke.
 */
export function davkuj(prekresli: () => Promise<unknown>, pokoj = 250): { readonly ohlas: () => void; readonly zrus: () => void } {
  let stav: 'pokoj' | 'zaneprazdnene' | 'caka' | 'koniec' = 'pokoj'
  let casovac: ReturnType<typeof setTimeout> | undefined
  const spusti = () => {
    stav = 'zaneprazdnene'
    void prekresli().then(() => {
      if (stav === 'koniec') return
      casovac = setTimeout(() => {
        if (stav === 'caka') spusti()
        else if (stav === 'zaneprazdnene') stav = 'pokoj'
      }, pokoj)
    })
  }
  return {
    ohlas() {
      if (stav === 'pokoj') spusti()
      else if (stav === 'zaneprazdnene') stav = 'caka'
    },
    zrus() {
      stav = 'koniec'
      clearTimeout(casovac)
    },
  }
}
