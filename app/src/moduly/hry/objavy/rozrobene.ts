// SPDX-License-Identifier: MPL-2.0
// Čo človek práve robí v náučnej aktivite. Kto odbehne inam a vráti sa, nájde to, ako to nechal. Je to len v pamäti, kým je
// aplikácia otvorená; do zariadenia sa zapisuje až hotová vec.

const veci = new Map<string, unknown>()

export const rozrobene = {
  vezmi: <T>(kluc: string): T | undefined => veci.get(kluc) as T | undefined,
  /** `undefined` znamená hotové: nabudúce sa začne odznova. */
  nechaj(kluc: string, vec: unknown): void {
    if (vec === undefined) veci.delete(kluc)
    else veci.set(kluc, vec)
  },
}
