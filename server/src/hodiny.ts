// SPDX-License-Identifier: AGPL-3.0-only
let zdroj: () => number = Date.now

/** Čas UTC v ms. Všetok kód servera sa pýta na čas len tu. */
export const teraz = (): number => zdroj()

/** Len testy: posunuté hodiny. Vydaný Worker túto funkciu nikde nevolá. */
export function nastavHodiny(novy: () => number): void {
  zdroj = novy
}

const DEN = 86_400_000
/** Poradové číslo dňa UTC; denné limity Cloudflare sa nulujú o polnoci UTC. */
export const denUtc = (cas: number): number => Math.floor(cas / DEN)
export const najblizsiaPolnoc = (cas: number): number => (denUtc(cas) + 1) * DEN
