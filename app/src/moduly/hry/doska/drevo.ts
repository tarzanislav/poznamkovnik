// SPDX-License-Identifier: MPL-2.0
// Drevo nakreslené v kóde: letokruhy, lesk a hrany. Každá doska má vlastný zárodok, takže vyzerá stále rovnako.

import { nahodaZo } from '../nahoda'

export interface Drevo {
  readonly zaklad: string
  /** Farba letokruhov. */
  readonly zrno: string
  readonly sila: number
}
export const JAVOR: Drevo = { zaklad: '#f0dfbd', zrno: '#b98d55', sila: 0.3 }
/** Zelené morené drevo: svetlé aj hnedé figúrky z neho vystúpia. */
export const MORENE: Drevo = { zaklad: '#86a283', zrno: '#3f5f4a', sila: 0.32 }
export const ORECH: Drevo = { zaklad: '#7d4f30', zrno: '#3c2010', sila: 0.5 }
export const BUK: Drevo = { zaklad: '#e2b678', zrno: '#a06a30', sila: 0.34 }
export const TEAK: Drevo = { zaklad: '#a8693c', zrno: '#5e3214', sila: 0.4 }

type K = CanvasRenderingContext2D

/** Plocha dreva; `zvislo` otočí letokruhy, `mierka` je šírka jedného letokruhu v bodoch. */
export function drevo(k: K, x: number, y: number, w: number, h: number, d: Drevo, zarodok: number, zvislo = false, mierka = 5): void {
  const r = nahodaZo(zarodok)
  k.save()
  k.beginPath()
  k.rect(x, y, w, h)
  k.clip()
  k.fillStyle = d.zaklad
  k.fillRect(x, y, w, h)
  k.translate(x, y)
  if (zvislo) k.transform(0, 1, 1, 0, 0, 0)
  const [dlzka, sirka] = zvislo ? [h, w] : [w, h]
  // Veľké mäkké pásy: jedna doska nie je všade rovnako svetlá.
  for (let i = 0; i < 3; i++) {
    const [s, y0] = [sirka * (0.2 + r() * 0.4), r() * sirka]
    const g = k.createLinearGradient(0, y0 - s, 0, y0 + s)
    const c = r() < 0.5 ? '255,244,220' : '60,30,10'
    g.addColorStop(0, `rgba(${c},0)`)
    g.addColorStop(0.5, `rgba(${c},${0.05 + r() * 0.05})`)
    g.addColorStop(1, `rgba(${c},0)`)
    k.fillStyle = g
    k.fillRect(0, y0 - s, dlzka, 2 * s)
  }
  // Letokruhy: vlnovky, ktoré sa držia pri sebe, s jedným oblúkom okolo stredu.
  const [stred, oblast, f1, f2, faza] = [r() * sirka, dlzka * (0.3 + r() * 0.5), 1.5 + r() * 2, 5 + r() * 4, r() * 6]
  k.strokeStyle = d.zrno
  k.lineCap = 'round'
  for (let y0 = -mierka * 2; y0 < sirka + mierka * 2; y0 += mierka * (0.45 + r() * 1.1)) {
    const blizko = Math.exp(-(((y0 - stred) / (sirka * 0.32 + 6)) ** 2))
    k.globalAlpha = d.sila * (0.22 + r() * 0.6)
    k.lineWidth = Math.max(0.5, mierka * (0.08 + r() * 0.2))
    k.beginPath()
    for (let i = 0; i <= 14; i++) {
      const t = i / 14
      const vlna = Math.sin(t * f1 * 3 + faza) * mierka * 0.5 + Math.sin(t * f2 * 3 + y0) * mierka * 0.14
      const oko = Math.exp(-(((t * dlzka - oblast) / (dlzka * 0.24)) ** 2)) * blizko * mierka * 1.5 * Math.sign(y0 - stred || 1)
      k.lineTo(t * dlzka, y0 + vlna + oko)
    }
    k.stroke()
  }
  // Póry.
  k.globalAlpha = d.sila * 0.5
  k.lineWidth = 0.7
  for (let i = 0, n = Math.min(160, (dlzka * sirka) / 260); i < n; i++) {
    const [px, py] = [r() * dlzka, r() * sirka]
    k.beginPath()
    k.moveTo(px, py)
    k.lineTo(px + 2 + r() * mierka * 1.6, py + (r() - 0.5) * 0.6)
    k.stroke()
  }
  k.restore()
}

/** Rám zo štyroch dosiek so zrezanými rohmi, s hranou a drážkou okolo hracej plochy. */
export function ram(k: K, strana: number, vyska: number, hrubka: number, d: Drevo, zarodok = 5): void {
  const [w, h, b] = [strana, vyska, hrubka]
  const diely: readonly [readonly (readonly [number, number])[], number, number, number, number, boolean][] = [
    [[[0, 0], [w, 0], [w - b, b], [b, b]], 0, 0, w, b, false],
    [[[0, h], [w, h], [w - b, h - b], [b, h - b]], 0, h - b, w, b, false],
    [[[0, 0], [b, b], [b, h - b], [0, h]], 0, 0, b, h, true],
    [[[w, 0], [w - b, b], [w - b, h - b], [w, h]], w - b, 0, b, h, true],
  ]
  diely.forEach(([body, x, y, sw, sh, zvislo], i) => {
    k.save()
    k.beginPath()
    for (const [px, py] of body) k.lineTo(px, py)
    k.closePath()
    k.clip()
    drevo(k, x, y, sw, sh, d, zarodok + i, zvislo, Math.max(3.5, b * 0.3))
    // Svetlo prichádza zľava zhora.
    k.fillStyle = ['rgba(255,235,200,0.16)', 'rgba(20,8,0,0.2)', 'rgba(255,235,200,0.08)', 'rgba(20,8,0,0.12)'][i]!
    k.fillRect(x, y, sw, sh)
    k.restore()
  })
  k.strokeStyle = 'rgba(30,12,2,0.4)'
  k.lineWidth = 0.8
  k.beginPath()
  for (const [ax, ay, bx, by] of [[0, 0, b, b], [w, 0, w - b, b], [0, h, b, h - b], [w, h, w - b, h - b]] as const) {
    k.moveTo(ax, ay)
    k.lineTo(bx, by)
  }
  k.stroke()
}

/** Vnútorná hrana: hracia plocha je o kúsok nižšie ako rám, preto naň hore a vľavo padá tieň. */
export function drazka(k: K, x: number, y: number, w: number, h: number, hlbka: number): void {
  k.strokeStyle = 'rgba(28,12,3,0.75)'
  k.lineWidth = Math.max(1, hlbka * 0.22)
  k.strokeRect(x, y, w, h)
  for (const [gx, gy, gw, gh, dx, dy] of [[x, y, w, hlbka, 0, 1], [x, y, hlbka, h, 1, 0]] as const) {
    const g = k.createLinearGradient(gx, gy, gx + dx * hlbka, gy + dy * hlbka)
    g.addColorStop(0, 'rgba(20,10,0,0.42)')
    g.addColorStop(1, 'rgba(20,10,0,0)')
    k.fillStyle = g
    k.fillRect(gx, gy, gw, gh)
  }
}

/** Lesk laku cez celú plochu. */
export function lak(k: K, w: number, h: number, sila = 1): void {
  const g = k.createRadialGradient(w * 0.2, h * 0.08, 0, w * 0.2, h * 0.08, Math.hypot(w, h))
  g.addColorStop(0, `rgba(255,250,235,${0.26 * sila})`)
  g.addColorStop(0.42, 'rgba(255,250,235,0)')
  g.addColorStop(1, `rgba(20,8,0,${0.2 * sila})`)
  k.fillStyle = g
  k.fillRect(0, 0, w, h)
}

/** Plátno, ktoré sa prekreslí pri zmene veľkosti; kreslí sa v bodoch obrazovky. */
export function platno(kresli: (k: K, w: number, h: number) => void) {
  return (p: HTMLCanvasElement) => {
    const k = p.getContext('2d')!
    let [w, h] = [0, 0]
    const zmer = () => {
      const [nw, nh] = [p.clientWidth, p.clientHeight]
      if (nw === 0 || (nw === w && nh === h)) return
      ;[w, h] = [nw, nh]
      const o = Math.min(3, devicePixelRatio || 1)
      p.width = Math.round(w * o)
      p.height = Math.round(h * o)
      k.setTransform(o, 0, 0, o, 0, 0)
      kresli(k, w, h)
    }
    const s = new ResizeObserver(zmer)
    s.observe(p)
    zmer()
    return () => s.disconnect()
  }
}
