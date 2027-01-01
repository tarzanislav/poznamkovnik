// SPDX-License-Identifier: MPL-2.0
// Čo si Oddych pamätá v zariadení (postup, zbierka, rozrobené). Platí jedno pravidlo: kým nevieme, čo je uložené, nič sa
// cez to nezapíše. Zápis pred dočítaním alebo po nevydarenom čítaní by inak zahodil všetko, čo tam človek má.

import { jadro } from '../../lib/app.svelte'

const pockaj = (ms: number) => new Promise<void>((s) => setTimeout(s, ms))

/** Telefón úložisko občas na chvíľu nepustí, preto sa číta až tri razy; potom je to chyba, nie prázdno. */
export async function precitaj(kluc: string): Promise<unknown> {
  for (const ms of [120, 600]) {
    try {
      return await jadro().nastavenia.nacitajZariadenie<unknown>(kluc, null)
    } catch {
      await pockaj(ms)
    }
  }
  return jadro().nastavenia.nacitajZariadenie<unknown>(kluc, null)
}
export const zapis = (kluc: string, x: unknown): Promise<void> => jadro().nastavenia.nastavZariadenie(kluc, x).catch(() => {})

export interface Uklad {
  nacitaj(): Promise<void>
  /** Stav sa zoberie až pri zápise, teda aj s tým, čo sa medzitým dočítalo. */
  uloz(stav: () => unknown): Promise<void>
}
/** `prijmi` dostane uložené raz, hneď ako sa prečíta, a spojí ho s tým, čo človek medzitým stihol. */
export function uklad(kluc: string, prijmi: (ulozene: unknown) => void): Uklad {
  let zname = false
  let cita: Promise<void> | undefined
  const nacitaj = () =>
    (cita ??= precitaj(kluc).then(
      (x) => {
        prijmi(x)
        zname = true
      },
      () => void (cita = undefined),
    ))
  return {
    nacitaj,
    async uloz(stav) {
      if (!zname) await nacitaj()
      if (zname) await zapis(kluc, stav())
    },
  }
}
