// SPDX-License-Identifier: MPL-2.0
// Nástenka je práve na tabuli alebo projektore (0025). Kým je, aplikácia neukazuje oznamy, pripomienky ani ponuku, nepípne a
// neotvorí rýchly zápis. Pripomienky počkajú a ukážu sa potom. Keď sa z nej otvorí časť aplikácie (0033), premieta sa ďalej:
// obrazovka ostáva celá, svieti a hore je pás „Späť na nástenku“.
import { zacniCinnost } from './pokoj'

/** Odkiaľ sa časť otvorila a kam sa má vrátiť. */
export interface Navrat {
  /** Nástenka v adrese. */
  readonly kluc: string
  /** Hĺbka histórie, v ktorej je tabuľa. */
  readonly hlbka: number
}

let ide = $state(false)
let vonku = $state.raw<Navrat>()
/** To isté bez sledovania: pri odchode tabule už musí byť nové, nie to spred zmeny. */
let navrat: Navrat | undefined
let ukonci: (() => void) | undefined

function nastavVonku(v: Navrat | undefined): void {
  vonku = navrat = v
}

export const premietanie = {
  get ide() {
    return ide
  },
  /** Otvorená časť aplikácie, kým tabuľa čaká pod ňou. */
  get vonku() {
    return vonku
  },
  /** Tabuľa je na obrazovke. `priprav` (celá obrazovka, svietenie) sa zavolá len na začiatku a vráti upratanie. */
  zacni(priprav: () => () => void): void {
    nastavVonku(undefined)
    if (ukonci) return
    ide = true
    const [cinnost, uprac] = [zacniCinnost('premieta'), priprav()]
    ukonci = () => {
      ukonci = undefined
      nastavVonku(undefined)
      ide = false
      cinnost()
      uprac()
    }
  },
  /** Tabuľa z obrazovky zmizla; keď nie kvôli otvorenej časti, premietanie sa skončilo. */
  odisla: (): void => void (navrat ?? ukonci?.()),
  otvor: (v: Navrat): void => nastavVonku(v),
  skonci: (): void => void ukonci?.(),
}
