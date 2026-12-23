// SPDX-License-Identifier: MPL-2.0
// Časti aplikácie, ktoré pri otvorení netreba, sa načítajú, keď má zariadenie chvíľu voľno. Prvé ťuknutie na ne
// potom nečaká na čítanie ani na prípravu kódu.

const volno = () => new Promise<void>((s) => (typeof requestIdleCallback === 'function' ? requestIdleCallback(() => s(), { timeout: 5000 }) : setTimeout(s, 200)))

/** Jedna po druhej, aby medzi nimi stihlo zareagovať ťuknutie. Neúspech nevadí, časť sa načíta pri použití. */
export async function nacitajVopred(casti: readonly (() => Promise<unknown>)[], odklad = 1500): Promise<void> {
  await new Promise((s) => setTimeout(s, odklad))
  for (const cast of casti) {
    await volno()
    await cast().catch(() => {})
  }
}
