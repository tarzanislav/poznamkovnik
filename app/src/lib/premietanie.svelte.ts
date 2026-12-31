// SPDX-License-Identifier: MPL-2.0
// Nástenka je práve na tabuli alebo projektore (0025). Kým je, aplikácia neukazuje oznamy, pripomienky ani ponuku, nepípne a
// neotvorí rýchly zápis. Pripomienky počkajú a ukážu sa potom.
import { zacniCinnost } from './pokoj'

let ide = $state(false)
export const premietanie = {
  get ide() {
    return ide
  },
  zacni(): () => void {
    ide = true
    const koniec = zacniCinnost('premieta')
    return () => {
      ide = false
      koniec()
    }
  },
}
