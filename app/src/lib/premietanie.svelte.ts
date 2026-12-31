// SPDX-License-Identifier: MPL-2.0
// Nástenka je práve na tabuli alebo projektore (0025). Kým je, aplikácia neukazuje oznamy, pripomienky ani ponuku.
let ide = $state(false)
export const premietanie = {
  get ide() {
    return ide
  },
  zacni(): () => void {
    ide = true
    return () => (ide = false)
  },
}
