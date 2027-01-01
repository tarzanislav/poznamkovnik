// SPDX-License-Identifier: MPL-2.0

import { malyPohyb } from '../pohyb'

/** Tlačidlo, ktoré sa objavilo až po odpovedi: dostane zameranie a na nízkej obrazovke sa k nemu obsah posunie. */
export function ukazDalej(b: HTMLElement): void {
  b.focus({ preventScroll: true })
  b.scrollIntoView({ block: 'nearest', behavior: malyPohyb() ? 'auto' : 'smooth' })
}
