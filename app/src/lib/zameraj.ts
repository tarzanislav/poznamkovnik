// SPDX-License-Identifier: MPL-2.0
// Kam patrí fokus, keď zmizne to, na čom bol. Bez toho by čítačka mlčala a klávesnica začínala od začiatku stránky.

import { tick } from 'svelte'

/** Nadpis alebo oblasť, ktorá sama nie je ovládací prvok; čítačka ju prečíta a Tab pokračuje od nej. */
export function zameraj(prvok: HTMLElement): void {
  if (!prvok.matches('button, a, input, textarea, select')) {
    prvok.tabIndex = -1
    prvok.dataset.zamerane = ''
  }
  prvok.focus({ preventScroll: true })
}

/** Fokus, ktorý ostal na tele stránky alebo na prvku, čo už nevidno. */
export const strateny = (): boolean => {
  const kde = document.activeElement
  return !kde || kde === document.body || !kde.checkVisibility()
}

/** `use:nadpisKroku`: nový krok na tej istej obrazovke sa po prekreslení ohlási svojím nadpisom. */
export function nadpisKroku(prvok: HTMLElement): void {
  void tick().then(() => strateny() && zameraj(prvok))
}
