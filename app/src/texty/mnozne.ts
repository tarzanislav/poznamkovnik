// SPDX-License-Identifier: MPL-2.0
// Množné čísla. Každý jazyk má vlastnú funkciu s toľkými tvarmi, koľko ich naozaj má;
// že sa zhodujú s Intl.PluralRules, stráži test/texty.test.ts.

/** Slovenčina a čeština: 1 položka, 2–4 položky, 5+ a 0 položiek. */
export function tvar(pocet: number, jeden: string, dva: string, vela: string): string {
  if (pocet === 1) return jeden
  if (pocet >= 2 && pocet <= 4) return dva
  return vela
}

/** To isté aj s číslom: „3 položky“. */
export function sPoctom(pocet: number, jeden: string, dva: string, vela: string): string {
  return `${pocet} ${tvar(pocet, jeden, dva, vela)}`
}

/** Angličtina a nemčina: 1 note, 2 notes, 0 notes. */
export function tvarDvoch(pocet: number, jeden: string, viac: string): string {
  return pocet === 1 ? jeden : viac
}

/** Ruština: 1, 21, 31 заметка; 2–4, 22–24 заметки; 0, 5–20, 25 заметок. */
export function tvarRu(pocet: number, jeden: string, dva: string, vela: string): string {
  const desiatky = pocet % 100
  const jednotky = pocet % 10
  if (desiatky >= 11 && desiatky <= 14) return vela
  if (jednotky === 1) return jeden
  return jednotky >= 2 && jednotky <= 4 ? dva : vela
}
