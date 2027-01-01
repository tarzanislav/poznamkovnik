// SPDX-License-Identifier: MPL-2.0
// Čo poletuje vzduchom: v zime sneh, na jeseň lístie, na jar lupienky a v lete semienka a motýle.

import { nahodaZo } from '../nahoda'
import type { K } from './stetec'
import type { Obdobie, Prostredie } from './vtaky'

const CASTICE = (() => {
  const n = nahodaZo(77)
  return Array.from({ length: 46 }, () => ({ x: n(), y: n(), r: n(), f: n() * 7 }))
})()

export function kresliVzduch(k: K, o: Obdobie, p: Prostredie, w: number, h: number, t: number): void {
  const kolko = { jar: p === 'zahrada' || p === 'les' ? 16 : 7, leto: 12, jesen: p === 'hory' ? 8 : 16, zima: 46 }[o]
  for (let i = 0; i < kolko; i++) {
    const c = CASTICE[i]!
    const pad = o === 'zima' ? 24 + c.r * 22 : o === 'leto' ? 4 : 17 + c.r * 11
    const x = (((c.x * w + Math.sin(t * 0.6 + c.f) * 16 + t * (o === 'leto' ? 9 : 6)) % w) + w) % w
    const y = (c.y * h + t * pad) % h
    k.save()
    k.translate(x, y)
    if (o === 'zima') {
      k.fillStyle = 'rgba(255,255,255,0.9)'
      k.beginPath()
      k.arc(0, 0, 0.9 + c.r * 1.7, 0, 7)
      k.fill()
    } else if (o === 'leto' && i < 3 && p !== 'hory') {
      // motýľ
      const m = Math.abs(Math.sin(t * 9 + c.f))
      k.rotate(Math.sin(t + c.f) * 0.5)
      k.fillStyle = ['#f6d33c', '#ffffff', '#f08a3a'][i]!
      for (const s of [-1, 1]) {
        k.beginPath()
        k.ellipse(s * 2.8 * m, -1.1, 2.9 * m + 0.3, 3.4, s * 0.4, 0, 7)
        k.ellipse(s * 2 * m, 2.1, 2 * m + 0.3, 2.2, s * -0.3, 0, 7)
        k.fill()
      }
      k.fillStyle = '#33251c'
      k.fillRect(-0.45, -2.8, 0.9, 6)
    } else if (o === 'leto') {
      k.fillStyle = 'rgba(255,252,236,0.75)'
      k.beginPath()
      k.arc(0, 0, 0.8 + c.r * 0.7, 0, 7)
      k.fill()
    } else {
      k.rotate(t * (0.7 + c.r) + c.f)
      k.scale(1, 0.35 + 0.65 * Math.abs(Math.sin(t * 1.6 + c.f)))
      k.fillStyle = o === 'jar' ? (i % 2 ? '#fff2f6' : '#f9cfdf') : ['#e08a2c', '#c9541f', '#f2bd48'][i % 3]!
      k.beginPath()
      k.ellipse(0, 0, o === 'jar' ? 2.5 : 4.2, o === 'jar' ? 1.8 : 2.1, 0, 0, 7)
      k.fill()
    }
    k.restore()
  }
}
