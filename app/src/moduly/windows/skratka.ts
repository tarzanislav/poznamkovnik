// SPDX-License-Identifier: MPL-2.0
// Skratka, ktorá odkiaľkoľvek otvorí rýchly zápis: čo sa smie zvoliť a ako sa volá.

import type { Skratka } from '../../platforma'

/** Ctrl + Shift + medzerník. */
export const PREDVOLENA: Skratka = { ctrl: true, alt: false, shift: true, kod: 32 }
/** Skratka, alebo `null`, keď ju človek vypol. Platí pre toto zariadenie (0001 §6). */
export const KLUC_SKRATKY = 'm12.skratka'

const [MEDZERNIK, F1, F11] = [32, 112, 122]
const jeZnak = (kod: number): boolean => (kod >= 48 && kod <= 57) || (kod >= 65 && kod <= 90)

/** Rovnaké pravidlo má obal (src-tauri/src/windows/system.rs): Shift, k nemu Ctrl alebo Alt a jeden kláves. */
export const jePlatna = ({ ctrl, alt, shift, kod }: Skratka): boolean => shift && (ctrl || alt) && (jeZnak(kod) || kod === MEDZERNIK || (kod >= F1 && kod <= F11))

/** Stlačené klávesy; `undefined`, kým sú stlačené len Ctrl, Alt, Shift alebo Windows. */
export function zKlavesov(e: Pick<KeyboardEvent, 'ctrlKey' | 'altKey' | 'shiftKey' | 'keyCode' | 'key'>): Skratka | undefined {
  return ['Control', 'Alt', 'AltGraph', 'Shift', 'Meta'].includes(e.key) ? undefined : { ctrl: e.ctrlKey, alt: e.altKey, shift: e.shiftKey, kod: e.keyCode }
}

/** Časti názvu tak, ako sú na klávesnici. */
export function klavesy({ ctrl, alt, shift, kod }: Skratka, medzernik: string, nemecky: boolean): readonly string[] {
  const posledny = kod === MEDZERNIK ? medzernik : kod >= F1 && kod <= F11 ? `F${kod - F1 + 1}` : String.fromCharCode(kod)
  return [...(ctrl ? [nemecky ? 'Strg' : 'Ctrl'] : []), ...(alt ? ['Alt'] : []), ...(shift ? [nemecky ? 'Umschalt' : 'Shift'] : []), posledny]
}
