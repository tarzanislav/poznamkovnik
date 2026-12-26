// SPDX-License-Identifier: MPL-2.0
// Časti aplikácie, ktoré pri otvorení netreba, sa načítajú, keď má zariadenie chvíľu voľno. Prvé ťuknutie na ne
// potom nečaká na čítanie ani na prípravu kódu.

import { naposledyDotyk } from './pokoj'

/** Toľko po poslednom dotyku alebo klávese sa nič nenačítava: príprava kódu by zdržala písmená aj ich uloženie. */
const POKOJ = 1000

const pockaj = (ms: number) => new Promise<void>((s) => setTimeout(s, ms))
const volno = () => new Promise<void>((s) => (typeof requestIdleCallback === 'function' ? requestIdleCallback(() => s(), { timeout: 5000 }) : setTimeout(s, 200)))

/** Jedna po druhej, aby medzi nimi stihlo zareagovať ťuknutie. Neúspech nevadí, časť sa načíta pri použití. */
export async function nacitajVopred(casti: readonly (() => Promise<unknown>)[], odklad = 1500): Promise<void> {
  await pockaj(odklad)
  for (const cast of casti) {
    await volno()
    while (Date.now() - naposledyDotyk() < POKOJ) {
      await pockaj(POKOJ / 2)
      await volno()
    }
    await cast().catch(() => {})
  }
}
