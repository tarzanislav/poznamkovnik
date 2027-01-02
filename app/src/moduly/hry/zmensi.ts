// SPDX-License-Identifier: MPL-2.0
// Maľovaný obrázok do plátna sa zmenší raz na veľkosť, v akej sa ukáže, a potom sa už len kopíruje. Po poloviciach, aby
// malý obrázok nebol zubatý.

const HOTOVE = new WeakMap<HTMLImageElement, Map<number, HTMLCanvasElement | HTMLImageElement>>()

/** Štvorcový obrázok s hranou `strana` bodov plátna; nad svoju veľkosť sa nezväčšuje, to spraví až `drawImage`. */
export function zmenseny(obr: HTMLImageElement, strana: number): HTMLCanvasElement | HTMLImageElement {
  const cielova = Math.max(1, Math.round(strana))
  if (cielova >= obr.naturalWidth) return obr
  let velkosti = HOTOVE.get(obr)
  if (!velkosti) HOTOVE.set(obr, (velkosti = new Map()))
  const je = velkosti.get(cielova)
  if (je) return je
  let z: HTMLCanvasElement | HTMLImageElement = obr
  let s = obr.naturalWidth
  do {
    s = Math.max(cielova, Math.ceil(s / 2))
    const p = document.createElement('canvas')
    p.width = p.height = s
    const c = p.getContext('2d')!
    c.imageSmoothingQuality = 'high'
    c.drawImage(z, 0, 0, s, s)
    z = p
  } while (s > cielova)
  // Pri zmene okna by sa veľkosti hromadili.
  if (velkosti.size > 12) velkosti.clear()
  velkosti.set(cielova, z)
  return z
}
