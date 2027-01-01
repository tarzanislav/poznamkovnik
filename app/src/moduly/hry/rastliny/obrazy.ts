// SPDX-License-Identifier: MPL-2.0
// Kresby ako obrázky: text SVG sa raz zmení na adresu v pamäti a použije sa v <img> aj v plátne. Maľovaný obrázok
// hra-rastliny-<čo>-<id>.webp kresbu nahradí na tom istom mieste, ak raz príde.

import { obrazokHry } from '../obrazky'
import { BYLINY, type IdByliny } from './byliny'
import { type IdDruhu, druhId } from './data'
import { HUBA, type IdHuby } from './huby'
import { Kres } from './kresba'
import { type IdStromu, KONARIK, KORA, LIST, PLOD } from './stromy'

export type Co = 'druh' | 'list' | 'kora' | 'plod'
const hotove = new Map<string, string>()

export function zoSvg(kluc: string, w: number, h: number, co: (k: Kres) => void): string {
  let u = hotove.get(kluc)
  if (!u) {
    const k = new Kres('k')
    co(k)
    u = URL.createObjectURL(new Blob([`<svg xmlns="http://www.w3.org/2000/svg" width="${w * 2}" height="${h * 2}" viewBox="0 0 ${w} ${h}">${k.hotovo()}</svg>`], { type: 'image/svg+xml' }))
    hotove.set(kluc, u)
  }
  return u
}
export function obraz(co: Co, id: IdDruhu): string {
  const maluj = obrazokHry(`rastliny-${co}-${id}`)
  if (maluj) return maluj
  if (co !== 'druh') return zoSvg(`${co}-${id}`, 200, 200, { list: LIST, kora: KORA, plod: PLOD }[co][id as IdStromu])
  const d = druhId(id)
  return zoSvg(`druh-${id}`, 300, 400, d === 'huba' ? HUBA[id as IdHuby] : d === 'strom' ? KONARIK[id as IdStromu] : BYLINY[id as IdByliny])
}
/** Kresba prevedená do plátna presnej veľkosti, aby sa pri pohybe neprepočítavala. */
export async function raster(adresa: string, w: number, h: number): Promise<HTMLCanvasElement> {
  const o = new Image()
  o.src = adresa
  await o.decode()
  const p = document.createElement('canvas')
  p.width = Math.max(1, Math.round(w))
  p.height = Math.max(1, Math.round(h))
  const k = p.getContext('2d')!
  k.imageSmoothingQuality = 'high'
  k.drawImage(o, 0, 0, p.width, p.height)
  return p
}
