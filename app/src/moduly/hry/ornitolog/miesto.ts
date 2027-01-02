// SPDX-License-Identifier: MPL-2.0
// Prevedie vtáka zo života v krajine (scena.ts) na kresbu: kde má nohy, ako je veľký a ako sa práve hýbe.

import { DRUHY } from './druhy'
import { type ZivyVtak, velkostVKrajine } from './scena'
import { type Bod, type K, PLOCHA } from './stetec'
import { kresliLetiaceho, kresliSediaceho } from './vtak'
import type { IdVtaka } from './vtaky'

/** Bod, ktorým sa vták dotýka konára, kmeňa alebo hladiny; v súradniciach kresby. */
export function dotyk(id: IdVtaka): Bod {
  const d = DRUHY[id]
  if (id === 'kacica') return [126, 169]
  if (id === 'labut') return [132, 184]
  const [a, b] = [d.nohy[0]!, d.nohy.at(-1)!]
  const x = (a.b[0] + b.b[0]) / 2
  const y = (a.b[1] + b.b[1]) / 2
  if (b.t === 'splh') {
    const u = ((d.natoc ?? 0) / 180) * Math.PI
    const [dx, dy] = [x - PLOCHA / 2, y - 140]
    return [PLOCHA / 2 + dx * Math.cos(u) - dy * Math.sin(u), 140 + dx * Math.sin(u) + dy * Math.cos(u)]
  }
  return [x - b.s * 1.4, Math.max(a.b[1], b.b[1]) + b.s * (b.t === 'pazur' ? 1.1 : 0.7)]
}
/** Šírka kresby bez okrajov; z nej sa ráta mierka. */
const SIRKA = 185
/** Plachtiaci dravec má krídla trikrát dlhšie než telo; v diaľke je menší, aby sa do výhľadu zmestil celý. */
export const mierka = (z: ZivyVtak): number => (velkostVKrajine(z.v) * z.mier * (z.cinnost === 'kruzi' && z.plachti ? 0.56 : 1)) / SIRKA

/** `zvacsenie` je, koľko bodov displeja má jedna jednotka krajiny: podľa toho sa vyberie jemnosť listov. */
export function kresliZiveho(k: K, z: ZivyVtak, zvacsenie: number, tiene: boolean): void {
  const m = mierka(z)
  const { id } = z.v
  const jemne = m * zvacsenie
  k.save()
  k.translate(z.x, z.y)
  if (z.cinnost === 'kruzi' || z.cinnost === 'let') {
    k.scale(z.doprava ? -m : m, m)
    k.rotate((z.telo / 180) * Math.PI)
    kresliLetiaceho(k, id, jemne, z.mach, z.plachti)
    k.restore()
    return
  }
  const [dx, dy] = dotyk(id)
  if (tiene && z.cinnost !== 'plava' && DRUHY[id].nohy[0]!.t !== 'splh') {
    const g = k.createRadialGradient(0, 0, 0, 0, 0, 62 * m)
    g.addColorStop(0, 'rgba(20,24,16,0.34)')
    g.addColorStop(1, 'rgba(20,24,16,0)')
    k.save()
    k.scale(1, 0.2)
    k.fillStyle = g
    k.fillRect(-70 * m, -70 * m, 140 * m, 140 * m)
    k.restore()
  }
  const telo = (): void => {
    k.save()
    k.scale(z.doprava ? -m : m, m)
    k.translate(-dx, -dy)
    kresliSediaceho(k, id, jemne, { hlava: z.hlava, telo: z.telo, posun: [z.posunX, z.posunY], bezNoh: z.cinnost === 'plava' })
    k.restore()
  }
  if (z.cinnost === 'plava') {
    const s = 130 * m
    // odraz, potom telo nad hladinou a kruhy okolo
    k.save()
    k.beginPath()
    k.rect(-s * 2, 0, s * 4, s)
    k.clip()
    k.globalAlpha = 0.24
    k.scale(1, -0.7)
    telo()
    k.restore()
    k.save()
    k.beginPath()
    k.rect(-s * 2, -s * 1.8, s * 4, s * 1.8 + 0.6)
    k.clip()
    telo()
    k.restore()
    k.lineCap = 'round'
    for (let i = 0; i < 3; i++) {
      const r = s * (0.5 + i * 0.15 + 0.03 * Math.sin(z.faza * 2 + i))
      k.beginPath()
      k.ellipse(0, 0.4 + i * 0.7, r, r * 0.09, 0, 0.1, Math.PI - 0.1)
      k.strokeStyle = `rgba(255,255,255,${0.62 - i * 0.17})`
      k.lineWidth = 0.9
      k.stroke()
    }
  } else telo()
  k.restore()
}
