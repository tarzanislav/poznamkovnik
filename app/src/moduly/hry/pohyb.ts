// SPDX-License-Identifier: MPL-2.0
// Kto má v zariadení zapnutý obmedzený pohyb, tomu sa nič netrasie, neletí a neblýska.

const obmedzeny = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : undefined
export const malyPohyb = (): boolean => obmedzeny?.matches === true

/** Animácia prvku; pri obmedzenom pohybe sa neurobí a hneď je hotovo. */
export async function animuj(prvok: Element | null | undefined, kroky: Keyframe[], volby: KeyframeAnimationOptions): Promise<void> {
  if (!prvok || malyPohyb()) return
  // Zrušená animácia (hra sa zavrela uprostred letu) nie je chyba.
  await prvok.animate(kroky, { easing: 'cubic-bezier(0.2, 0.75, 0.25, 1)', ...volby }).finished.catch(() => {})
}

export const pockaj = (ms: number): Promise<void> => new Promise((s) => setTimeout(s, malyPohyb() ? 0 : ms))

/** Krátke zavibrovanie telefónu pri dôležitom okamihu. */
export const zavibruj = (vzor: number | number[]): void => void navigator.vibrate?.(vzor)
