// SPDX-License-Identifier: MPL-2.0
import type { Sviatok } from '@poznamkovnik/jadro'
import type { TextyPrehladu } from '../../texty/prehlad/sk'

/** „štátny sviatok, bez voľna“. Cez víkend sa o práci nehovorí, voľno je aj tak. */
export function popisSviatku(s: Sviatok, t: TextyPrehladu): string {
  const vikend = [0, 6].includes(new Date(`${s.datum}T12:00:00`).getDay())
  return [s.statny && t.statny, s.volno ? t.volno : !vikend && t.bezVolna].filter(Boolean).join(', ')
}
