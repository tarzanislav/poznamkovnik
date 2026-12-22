// SPDX-License-Identifier: MPL-2.0

/**
 * iPhone pri otvorenej klávesnici nezmenší stránku, len ju odsunie. Skutočnú viditeľnú výšku
 * dávame do --vyska, aby pole na písanie a lišta ostali nad klávesnicou.
 */
export function sledujVysku(): void {
  const okno = window.visualViewport
  if (!okno) return
  const koren = document.documentElement
  const zmena = () => {
    // Priblíženie dvoma prstami tiež zmenšuje viditeľnú výšku; vtedy nič nemeníme.
    if (okno.scale > 1.05) return
    const klavesnica = window.innerHeight - okno.height > 140
    koren.style.setProperty('--vyska', `${Math.round(okno.height)}px`)
    koren.toggleAttribute('data-klavesnica', klavesnica)
    if (klavesnica) window.scrollTo(0, 0)
  }
  okno.addEventListener('resize', zmena)
  zmena()
}
