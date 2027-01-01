// SPDX-License-Identifier: MPL-2.0
// Plátno v rozlíšení displeja (strop 3). Prekreslí sa na požiadanie; keď sa má hýbať, asi 30-krát za sekundu, len kým ho vidno a
// kým sa človek aspoň raz za minútu dotkne obrazovky, aby odložený telefón nemíňal batériu.

import { malyPohyb } from '../pohyb'

export function pripojPlatno(p: HTMLCanvasElement, kresli: (c: CanvasRenderingContext2D, w: number, h: number, cas: number, ostrost: number) => void, zive = false): { readonly znova: () => void; readonly zrus: () => void } {
  const c = p.getContext('2d')!
  let ramec = 0
  let naposledy = 0
  let treba = true
  let vidno = true
  let dotyk = performance.now()
  const hybeSa = () => zive && vidno && !malyPohyb() && !document.hidden && performance.now() - dotyk < 60_000
  const krok = (cas: number) => {
    ramec = 0
    if (treba || cas - naposledy > 31) {
      const [w, h, m] = [p.clientWidth, p.clientHeight, Math.min(3, devicePixelRatio || 1, Math.sqrt(4e6 / Math.max(1, p.clientWidth * p.clientHeight)))]
      if (w > 0 && h > 0) {
        if (p.width !== Math.round(w * m) || p.height !== Math.round(h * m)) ((p.width = Math.round(w * m)), (p.height = Math.round(h * m)))
        c.setTransform(m, 0, 0, m, 0, 0)
        c.clearRect(0, 0, w, h)
        kresli(c, w, h, cas / 1000, m)
      }
      treba = false
      naposledy = cas
    }
    if (hybeSa()) dalej()
  }
  const dalej = () => void (ramec ||= requestAnimationFrame(krok))
  const znova = () => {
    treba = true
    dalej()
  }
  const o = new ResizeObserver(znova)
  o.observe(p)
  const v = new IntersectionObserver((e) => ((vidno = e.at(-1)!.isIntersecting), vidno && znova()))
  v.observe(p)
  document.addEventListener('visibilitychange', znova)
  const zobud = () => {
    const spalo = performance.now() - dotyk >= 60_000
    dotyk = performance.now()
    if (spalo) znova()
  }
  const UDALOSTI = ['pointerdown', 'pointermove', 'keydown', 'wheel'] as const
  if (zive) for (const u of UDALOSTI) addEventListener(u, zobud, { passive: true })
  znova()
  return { znova, zrus: () => (o.disconnect(), v.disconnect(), document.removeEventListener('visibilitychange', znova), UDALOSTI.forEach((u) => removeEventListener(u, zobud)), cancelAnimationFrame(ramec)) }
}
