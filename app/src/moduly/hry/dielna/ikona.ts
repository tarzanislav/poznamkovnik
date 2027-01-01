// SPDX-License-Identifier: MPL-2.0
// Súčiastka na tlačidle v poličke a na mape: tá istá kresba ako na stene, zmenšená do plátna.

import { kresliSuciastku, POKOJ } from './kresli'
import { type Druh, type Suciastka, TVARY } from './logika'
import type { Obrazky } from './obrazky'
import { Sprajty } from './sprajty'
import { ZACIATOK } from './stroj'

/** Nakreslí súčiastku do stredu plátna tak, aby sa zmestila. */
export function nakresliIkonu(p: HTMLCanvasElement, druh: Druh, obrazky: Obrazky, uhol = ZACIATOK[druh]): void {
  const [w, h] = [p.clientWidth, p.clientHeight]
  if (w < 4 || h < 4) return
  const ostrost = Math.min(3, devicePixelRatio || 1)
  p.width = Math.round(w * ostrost)
  p.height = Math.round(h * ostrost)
  const { hw, hh } = TVARY[druh]
  const [sw, sh] = druh === 'rampa' ? [hw, hh + 3.4] : druh === 'balonik' ? [hw, hh + 3] : [hw, hh]
  const m = Math.min((p.width - 4 * ostrost) / (sw * 2 + 2), (p.height - 4 * ostrost) / (sh * 2 + 2), 5 * ostrost)
  const k = p.getContext('2d')!
  k.setTransform(m, 0, 0, m, p.width / 2, p.height / 2 - (druh === 'balonik' ? 3 * m : 0))
  const s: Suciastka = { druh, x: 0, y: 0, uhol }
  const sp = new Sprajty(m, obrazky)
  kresliSuciastku(k, sp, s, POKOJ, 0.6)
  kresliSuciastku(k, sp, s, POKOJ)
}
