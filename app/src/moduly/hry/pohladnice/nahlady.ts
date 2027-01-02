// SPDX-License-Identifier: MPL-2.0
// Náhľady (predlohy, moje pohľadnice, ponuky) sa kreslia, až keď ich vidno, a po jednom za obrázok, aby sa posúvanie nesekalo.

import { type Karta, sirka, type VlastnaNalepka } from './logika'
import { Kreslic } from './kresli'

/** Spoločná zásoba malých obrázkov; obrazovka má vlastnú. */
export const drobny = new Kreslic(420, 860, 12e6)

let rad: (() => void)[] = []
let bezi = false
function dalsi(): void {
  const t = performance.now()
  // Za jeden obrázok toľko práce, koľko sa zmestí do 10 ms, najmenej však jeden náhľad.
  do rad.shift()?.()
  while (rad.length > 0 && performance.now() - t < 10)
  if (rad.length > 0) requestAnimationFrame(dalsi)
  else bezi = false
}
function doRadu(co: () => void): void {
  rad.push(co)
  if (bezi) return
  bezi = true
  requestAnimationFrame(dalsi)
}

/** Nakreslí plátno, keď sa dostane na obrazovku; `kresli` dostane plátno s bodmi displeja. */
export function kedVidno(kresli: (c: CanvasRenderingContext2D, w: number, h: number) => void): (p: HTMLCanvasElement) => () => void {
  return (p) => {
    let zije = true
    const sprav = () => {
      if (!zije) return
      // Na malom obrázku dva body na bod stránky stačia a kreslí sa o polovicu kratšie.
      const o = Math.min(2, devicePixelRatio || 1)
      const [w, h] = [Math.round(p.clientWidth * o), Math.round(p.clientHeight * o)]
      if (w === 0 || h === 0) return
      p.width = w
      p.height = h
      kresli(p.getContext('2d')!, w, h)
    }
    const s = new IntersectionObserver(
      (z) => {
        if (!z.some((x) => x.isIntersecting)) return
        s.disconnect()
        doRadu(sprav)
      },
      { rootMargin: '200px 0px' },
    )
    s.observe(p)
    return () => {
      zije = false
      s.disconnect()
    }
  }
}

export const nahladKarty = (karta: Karta, vlastne: readonly VlastnaNalepka[]) =>
  kedVidno((c, w) => {
    drobny.vlastne = vlastne
    drobny.karta(c, karta, w / sirka(karta))
  })
