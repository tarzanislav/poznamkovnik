// SPDX-License-Identifier: MPL-2.0

/** Tvar podľa počtu, rovnaký pre slovenčinu aj češtinu: 1 položka, 2–4 položky, 5+ a 0 položiek. */
export function tvar(pocet: number, jeden: string, dva: string, vela: string): string {
  if (pocet === 1) return jeden
  if (pocet >= 2 && pocet <= 4) return dva
  return vela
}

/** To isté aj s číslom: „3 položky“. */
export function sPoctom(pocet: number, jeden: string, dva: string, vela: string): string {
  return `${pocet} ${tvar(pocet, jeden, dva, vela)}`
}
