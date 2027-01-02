// SPDX-License-Identifier: MPL-2.0
// Na čom stojí vták na karte: konárik, kmeň alebo kúsok zeme. V krajine to netreba, tam je všetko namaľované.

import { nahodaZo } from '../nahoda'
import { DRUHY } from './druhy'
import { konar } from './krajina'
import { dotyk } from './miesto'
import type { K } from './stetec'
import { domov, type IdVtaka, vtakId } from './vtaky'

const NA_ZEMI: readonly IdVtaka[] = ['drozd', 'vrabec', 'straka', 'skovranok', 'bocian', 'kacica', 'labut', 'volavka']
export function kresliPodstavec(k: K, id: IdVtaka): void {
  const n = nahodaZo(id.length * 97 + id.charCodeAt(0))
  const noha = DRUHY[id].nohy.at(-1)!
  const [x, y] = dotyk(id)
  if (noha.t === 'splh') {
    const s = id === 'datel' ? -1 : 1
    konar(k, [[x + s * 30, -30, 32], [x + s * 33, 120, 34], [x + s * 31, 280, 36]], '#8f7a62', n)
    return
  }
  if (NA_ZEMI.includes(id)) {
    const yy = Math.max(...DRUHY[id].nohy.map((q) => q.b[1])) + 3
    const voda = domov(vtakId(id)!) === 'voda'
    const g = k.createRadialGradient(0, 0, 0, 0, 0, 96)
    g.addColorStop(0, voda ? '#c8b07a' : '#7ba24a')
    g.addColorStop(0.7, voda ? '#d6c496' : '#9dbf62')
    g.addColorStop(1, 'rgba(190,205,140,0)')
    k.save()
    k.translate(x + 16, yy)
    k.scale(1, 0.16)
    k.fillStyle = g
    k.fillRect(-100, -100, 200, 200)
    k.restore()
    return
  }
  const r = noha.t === 'pazur' ? 9.5 : 6
  konar(k, [[10, y + r + 9, r * 0.5], [44, y + r + 3.5, r * 0.95], [x, y + r + 0.3, r], [x + 52, y + r - 0.5, r * 0.9], [204, y + r - 5, r * 0.62], [234, y + r - 12, r * 0.28]], id === 'orol' || id === 'sokol' || id === 'vyr' ? '#9a8e7e' : '#8a6a4e', n)
}
