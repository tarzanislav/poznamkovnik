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

const DOTYKY = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'visibilitychange'] as const
/**
 * Slučka živej kresby. Po minúte bez dotyku zaspí, aby odložený telefón nemíňal batériu, a prvý dotyk ju zobudí; `bdi` ju
 * nenechá zaspať, kým niečo naozaj beží. Vráti upratanie.
 */
export function zivaSlucka(krok: (teraz: number) => void, bdi?: () => boolean, pokoj = 60_000): () => void {
  let dotyk = performance.now()
  const dalej = (teraz: number): void => {
    ramec = performance.now() - dotyk < pokoj || bdi?.() ? requestAnimationFrame(dalej) : 0
    krok(teraz)
  }
  let ramec = requestAnimationFrame(dalej)
  const zobud = (): void => {
    dotyk = performance.now()
    ramec ||= requestAnimationFrame(dalej)
  }
  for (const d of DOTYKY) addEventListener(d, zobud, { passive: true, capture: true })
  return () => {
    cancelAnimationFrame(ramec)
    for (const d of DOTYKY) removeEventListener(d, zobud, { capture: true })
  }
}

/** Stále animácie zo štýlov (kývanie, obláčiky) po minúte bez dotyku zastanú a prvým dotykom idú ďalej. */
export function uspavaj(prvok: HTMLElement, pokoj = 60_000): () => void {
  let zastavene: Animation[] = []
  const uspi = (): void => {
    zastavene = prvok.getAnimations({ subtree: true }).filter((a) => a.playState === 'running' && a.effect?.getTiming().iterations === Infinity)
    for (const a of zastavene) a.pause()
  }
  let casovac = setTimeout(uspi, pokoj)
  const zobud = (): void => {
    clearTimeout(casovac)
    casovac = setTimeout(uspi, pokoj)
    for (const a of zastavene) if (a.playState === 'paused') a.play()
    zastavene = []
  }
  for (const d of DOTYKY) addEventListener(d, zobud, { passive: true, capture: true })
  return () => {
    clearTimeout(casovac)
    for (const d of DOTYKY) removeEventListener(d, zobud, { capture: true })
  }
}

/** Krátke zavibrovanie telefónu pri dôležitom okamihu. */
export const zavibruj = (vzor: number | number[]): void => void navigator.vibrate?.(vzor)
