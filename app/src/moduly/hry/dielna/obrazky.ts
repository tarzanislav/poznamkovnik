// SPDX-License-Identifier: MPL-2.0
// Jediné miesto, kde sa kresby v kóde vymenia za maľované obrázky: stačí položiť hra-<meno>.webp medzi obrázky. Obrázok je
// videný presne zboku a má priehľadné pozadie; prázdny okraj sa orezáva sám a vrch sadne na hranu, od ktorej sa loptička
// naozaj odráža. Čo ešte nie je, to sa kreslí v kóde (sprajty.ts).

import { nacitajObrazok, obrazokHry } from '../obrazky'
import type { MenoSprajtu } from './sprajty'

/** Sprajt → meno súboru `hra-<meno>.webp`. */
const SUBORY: Partial<Readonly<Record<MenoSprajtu, string>>> = {
  lopta: 'lopticka', rampa: 'rampa', pruzina: 'pruzina', trampolina: 'trampolina', koleso: 'koleso', vetrak: 'vetrak',
  kocka: 'kocka', balonik: 'balonik', tlacidlo: 'tlacidlo', kosik: 'kosik', doska: 'raketka', kladka: 'kladka',
}
export const POZADIE = 'dielna'

export interface Orezany {
  readonly o: HTMLImageElement
  /** Kde v obrázku naozaj niečo je. */
  readonly x: number
  readonly y: number
  readonly w: number
  readonly h: number
}

function orez(o: HTMLImageElement): Orezany {
  const [p, strana] = [document.createElement('canvas'), 96]
  p.width = p.height = strana
  const k = p.getContext('2d', { willReadFrequently: true })!
  k.drawImage(o, 0, 0, strana, strana)
  const { data } = k.getImageData(0, 0, strana, strana)
  let [x0, y0, x1, y1] = [strana, strana, -1, -1]
  for (let i = 0; i < strana * strana; i++) {
    if (data[i * 4 + 3]! < 40) continue
    const [x, y] = [i % strana, Math.floor(i / strana)]
    x0 = Math.min(x0, x)
    x1 = Math.max(x1, x)
    y0 = Math.min(y0, y)
    y1 = Math.max(y1, y)
  }
  if (x1 < 0) [x0, y0, x1, y1] = [0, 0, strana - 1, strana - 1]
  const [mx, my] = [o.naturalWidth / strana, o.naturalHeight / strana]
  return { o, x: x0 * mx, y: y0 * my, w: (x1 - x0 + 1) * mx, h: (y1 - y0 + 1) * my }
}

export type Obrazky = ReadonlyMap<string, Orezany>
export async function nacitajObrazkyDielne(): Promise<{ readonly sprajty: Obrazky; readonly pozadie: HTMLImageElement | undefined }> {
  const sprajty = new Map<string, Orezany>()
  const [pozadie] = await Promise.all([
    nacitajObrazok(obrazokHry(POZADIE)),
    ...Object.entries(SUBORY).map(async ([sprajt, subor]) => {
      const o = await nacitajObrazok(obrazokHry(subor))
      if (o) sprajty.set(sprajt, orez(o))
    }),
  ])
  return { sprajty, pozadie }
}
