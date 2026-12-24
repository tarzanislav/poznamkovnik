// SPDX-License-Identifier: MPL-2.0
// Čítanie kroku nahlas hlasom zariadenia; čím sa číta, vie platforma (0012).

import type { Jazyk } from '../../texty/jazyky'
import { platforma } from '../../platforma'

let hovori = $state(false)
let poradie = 0
export const citanie = {
  get hovori(): boolean {
    return hovori
  },
}
export const vieCitat = (): boolean => platforma.hlas !== undefined

export function zastavCitanie(): void {
  poradie++
  hovori = false
  platforma.hlas?.zastav()
}

/** Tlačidlo sa zmení hneď: hlas telefónu sa prvý raz spúšťa aj sekundu a človek má vedieť, že sa niečo deje. */
export async function citaj(text: string, jazyk: Jazyk): Promise<'cita' | 'bez_hlasu' | 'nejde'> {
  const moje = ++poradie
  const skoncilo = () => {
    if (moje === poradie) hovori = false
  }
  hovori = true
  const vysledok = await platforma.hlas!.citaj(text, jazyk, skoncilo).catch(() => undefined)
  if (vysledok || moje !== poradie) return 'cita'
  hovori = false
  return vysledok === false ? 'bez_hlasu' : 'nejde'
}
