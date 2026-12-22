// SPDX-License-Identifier: MPL-2.0
// Príprava hľadania vopred: texty poznámok sa prečítajú, kým človek nič nerobí, aby prvé hľadanie nečakalo.

import type { Jadro } from '@poznamkovnik/jadro'

/** Toľko po poslednom dotyku alebo klávese sa nečíta; človek nemá cítiť žiadne zdržanie. */
const POKOJ = 1000
const PRVY_RAZ = 1500
/** Po dočítaní zmien z iných zariadení sa doplní, čo pribudlo. */
const PO_ZMENACH = 4000

const pockaj = (ms: number) => new Promise<void>((s) => setTimeout(s, ms))
const volno = () => new Promise<void>((s) => (typeof requestIdleCallback === 'function' ? requestIdleCallback(() => s(), { timeout: 3000 }) : setTimeout(s, 30)))

/** Vráti funkciu, ktorá prípravu skončí. */
export function pripravujHladanie(jadro: Jadro): () => void {
  let koniec = false
  let bezi = false
  let znova = false
  let naposledy = 0
  let casovac: ReturnType<typeof setTimeout> | undefined
  const cinnost = () => (naposledy = Date.now())
  const druhy = ['pointerdown', 'keydown', 'input', 'wheel', 'touchmove'] as const
  for (const d of druhy) addEventListener(d, cinnost, { capture: true, passive: true })

  async function pokracuj(): Promise<boolean> {
    while (!koniec) {
      await volno()
      if (koniec) return false
      if (document.visibilityState === 'visible' && Date.now() - naposledy >= POKOJ) return true
      await pockaj(POKOJ / 2)
    }
    return false
  }
  async function priprav() {
    if (bezi) return void (znova = true)
    bezi = true
    do {
      znova = false
      // Je to len zrýchlenie; keď sa nepodarí, prečíta sa to pri hľadaní.
      await jadro.hladanie.priprav(pokracuj).catch(() => {})
    } while (znova && !koniec)
    bezi = false
  }
  function naplanuj(ms: number) {
    clearTimeout(casovac)
    casovac = setTimeout(() => void priprav(), ms)
  }

  naplanuj(PRVY_RAZ)
  let predtym: string | undefined
  const zrus = jadro.synchronizacia.stav.subscribe(({ stav }) => {
    if (stav === 'synchronizovane' && predtym !== undefined && predtym !== stav) naplanuj(PO_ZMENACH)
    predtym = stav
  })
  return () => {
    koniec = true
    clearTimeout(casovac)
    zrus()
    for (const d of druhy) removeEventListener(d, cinnost, { capture: true })
  }
}
