// SPDX-License-Identifier: MPL-2.0
// Pôdorys: tá istá izba nakreslená zhora ako nákres s rozmermi v centimetroch.

import { type Izba, VELKOSTI } from './logika'

export function nakresliPodorys(izba: Izba, w: number, h: number, nadpis?: string): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  void [izba, VELKOSTI, nadpis]
  return c
}
