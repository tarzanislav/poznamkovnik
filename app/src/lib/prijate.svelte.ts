// SPDX-License-Identifier: MPL-2.0
// Čo prišlo do aplikácie zvonku (zdieľanie, schránka, fotoaparát, pretiahnutie) a čaká na odpoveď „Kam to dáme?“ (0025).

import type { Prijate } from '../platforma/rozhranie'

let caka = $state.raw<readonly Prijate[]>([])

/** Druhé zdieľanie počká, kým sa vybaví prvé. */
export const prijmi = (co: Prijate): void => void (caka = [...caka, co])
export const prijate = {
  get teraz(): Prijate | undefined {
    return caka[0]
  },
  dalsie: (): void => void (caka = caka.slice(1)),
}
