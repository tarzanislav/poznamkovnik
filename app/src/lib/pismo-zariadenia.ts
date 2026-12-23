// SPDX-License-Identifier: MPL-2.0

const NAJVIAC = 2
/** Veľkosť základného textu iPhonu pri bežnom nastavení. */
const BEZNA = 17

/** Koľkokrát má človek v iPhone väčší text, než je bežné. Menší než bežný nerobíme, kratší text by bol zle čitateľný. */
export const zvacsenieZariadenia = (velkost: number): number => (Number.isFinite(velkost) ? Math.min(NAJVIAC, Math.max(1, velkost / BEZNA)) : 1)

/**
 * Android zväčší text v aplikácii sám, iPhone nie: veľkosť z Nastavení prezradí len písmo -apple-system-body.
 * Kto má v telefóne veľké písmo, má ho potom aj tu a nemusí ho hľadať v nastaveniach aplikácie.
 */
export function sledujPismoZariadenia(): void {
  // Podmienka na dotyk vynechá Mac, kde to isté písmo znamená 13 bodov a s nastavením textu nesúvisí.
  if (!CSS.supports('font', '-apple-system-body') || !CSS.supports('-webkit-touch-callout', 'none')) return
  const zmeraj = () => {
    const skuska = document.createElement('span')
    skuska.style.font = '-apple-system-body'
    document.body.append(skuska)
    document.documentElement.style.setProperty('--pismo-zariadenia', String(zvacsenieZariadenia(parseFloat(getComputedStyle(skuska).fontSize))))
    skuska.remove()
  }
  zmeraj()
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && zmeraj())
}
