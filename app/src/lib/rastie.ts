// SPDX-License-Identifier: MPL-2.0

/**
 * Pole, ktoré rastie s textom. Robí to CSS (`field-sizing: content`), ale Safari ho pozná až od verzie 26.2;
 * na staršom iPhone by z dlhého názvu poznámky bolo vidieť len prvý riadok.
 */
export function rastie(pole: HTMLTextAreaElement, _text: string): { update(text: string): void; destroy(): void } | undefined {
  if (CSS.supports('field-sizing', 'content')) return
  const uprav = () => {
    pole.style.height = 'auto'
    if (pole.scrollHeight > 0) pole.style.height = `${pole.scrollHeight}px`
  }
  // Pri zmene šírky (otočenie telefónu, dočítané písmo) sa riadky zalomia inak.
  let sirka = 0
  const strazca = new ResizeObserver(() => {
    if (pole.clientWidth === sirka) return
    sirka = pole.clientWidth
    uprav()
  })
  strazca.observe(pole)
  void document.fonts?.ready.then(uprav)
  // Hodnotu zapisuje bind:value v tom istom prekreslení.
  return { update: () => queueMicrotask(uprav), destroy: () => strazca.disconnect() }
}
