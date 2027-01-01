// SPDX-License-Identifier: MPL-2.0
// Plátno v rozlíšení displeja (strop 3). Prekreslí sa na požiadanie; keď sa má hýbať, asi 30-krát za sekundu a len kým ho vidno.

import { malyPohyb } from '../pohyb'

export function pripojPlatno(p: HTMLCanvasElement, kresli: (c: CanvasRenderingContext2D, w: number, h: number, cas: number, ostrost: number) => void, zive = false): { readonly znova: () => void; readonly zrus: () => void } {
  const c = p.getContext('2d')!
  let ramec = 0
  let naposledy = 0
  let treba = true
  let vidno = true
  const hybeSa = () => zive && vidno && !malyPohyb() && !document.hidden
  const krok = (cas: number) => {
    ramec = 0
    if (treba || cas - naposledy > 31) {
      const [w, h, m] = [p.clientWidth, p.clientHeight, Math.min(3, devicePixelRatio || 1)]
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
  znova()
  return { znova, zrus: () => (o.disconnect(), v.disconnect(), document.removeEventListener('visibilitychange', znova), cancelAnimationFrame(ramec)) }
}
