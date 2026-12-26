// SPDX-License-Identifier: MPL-2.0
// Čím sa aplikácia otvorí. Rozhoduje sa skôr, než sa otvorí jadro, preto je to v localStorage ako rozbehnutý nákup.
//
// Nové zariadenie sa otvára Prehľadom. Kto Poznámkovník používal už predtým, má tu prázdno: otvára sa mu ako doteraz
// poznámkami a raz uvidí kartu „Nové“.

const KLUC = 'poznamkovnik-start'

function precitaj(): string | null {
  try {
    return localStorage.getItem(KLUC)
  } catch {
    // Kde je úložisko zakázané, nedá sa nič zapamätať a karta by sa ukazovala stále.
    return 'poznamky'
  }
}

let volba = $state(precitaj())

export const start = {
  /** Prehľad je prvá obrazovka po otvorení a prvý na lište (lib/lista.svelte.ts). */
  get prehladom(): boolean {
    return volba === 'prehlad'
  },
  /** Človek o Prehľade ešte nevie. */
  get nove(): boolean {
    return volba === null
  },
  nastav(prehladom: boolean): void {
    volba = prehladom ? 'prehlad' : 'poznamky'
    try {
      localStorage.setItem(KLUC, volba)
    } catch {
      // Bez úložiska sa aplikácia len otvorí na poznámkach.
    }
  },
}
