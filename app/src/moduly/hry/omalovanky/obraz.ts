// SPDX-License-Identifier: MPL-2.0
// Ako vyzerajú čiary a nevyfarbené plôšky a hotová omaľovánka ako obrázok.

import { farba, papier } from '../tvorive/farby'
import { type Mandala, PAPIER, type Vyplne } from './vzory'

export const CIARY = {
  den: { ciara: '#3d3456', prazdna: '#ffffff', hrubka: 9 },
  noc: { ciara: '#191630', prazdna: '#3b3760', hrubka: 13 },
} as const

export function obrazOmalovanky(m: Mandala, v: Vyplne, noc: boolean, strana = 2048): HTMLCanvasElement {
  const p = document.createElement('canvas')
  p.width = p.height = strana
  const c = p.getContext('2d')!
  const s = CIARY[noc ? 'noc' : 'den']
  c.fillStyle = papier(noc)
  c.fillRect(0, 0, strana, strana)
  c.setTransform(strana / (2 * PAPIER), 0, 0, strana / (2 * PAPIER), strana / 2, strana / 2)
  c.lineJoin = 'round'
  c.lineWidth = s.hrubka
  c.strokeStyle = s.ciara
  for (const [i, plocha] of m.plosky.entries()) {
    const d = new Path2D(plocha.d)
    c.fillStyle = v[i] ? farba(v[i]!, noc) : s.prazdna
    c.fill(d)
    c.stroke(d)
  }
  return p
}
