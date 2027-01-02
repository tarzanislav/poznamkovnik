// SPDX-License-Identifier: MPL-2.0
// Drobný život nad lúkou: cez deň motýle, v noci svetlušky. Len ozdoba, pri obmedzenom pohybe nie je.

const TAU = Math.PI * 2
const MOTYLE = [
  { a: '#ffb74a', b: '#fff0c2', f: 0.3, r: 0.36 },
  { a: '#8fb8ff', b: '#eef4ff', f: 2.6, r: 0.3 },
  { a: '#ff9cc0', b: '#ffe6f0', f: 4.7, r: 0.33 },
] as const

export function nakresliZivot(k: CanvasRenderingContext2D, t: number, w: number, h: number, d: number, noc: boolean): void {
  if (noc) {
    for (let i = 0; i < 9; i++) {
      const x = w * (0.5 + 0.46 * Math.sin(t * 0.11 + i * 2.4) * Math.cos(t * 0.05 + i))
      const y = h * (0.5 + 0.46 * Math.cos(t * 0.09 + i * 1.7))
      const jas = Math.max(0, Math.sin(t * 1.3 + i * 1.9)) ** 2
      if (jas < 0.02) continue
      const g = k.createRadialGradient(x, y, 0, x, y, d * 0.5)
      g.addColorStop(0, `rgb(240 255 170 / ${0.85 * jas})`)
      g.addColorStop(0.18, `rgb(214 255 130 / ${0.42 * jas})`)
      g.addColorStop(1, 'rgb(200 255 120 / 0)')
      k.fillStyle = g
      k.fillRect(x - d * 0.5, y - d * 0.5, d, d)
    }
    return
  }
  for (const m of MOTYLE) {
    const u = t * 0.16 + m.f
    const x = w * (0.5 + 0.52 * Math.sin(u * 1.3)) + Math.sin(t * 2.1 + m.f) * d * 0.4
    const y = h * (0.5 + 0.5 * Math.sin(u * 0.9 + m.f)) + Math.sin(t * 3.3 + m.f) * d * 0.3
    const smer = Math.cos(u * 1.3) > 0 ? 0.5 : -0.5
    const mav = 0.35 + 0.65 * Math.abs(Math.sin(t * 7 + m.f))
    k.save()
    k.fillStyle = 'rgb(20 60 30 / 0.14)'
    k.beginPath()
    k.ellipse(x + d * 0.22, y + d * 0.55, d * 0.22 * mav, d * 0.12, 0, 0, TAU)
    k.fill()
    k.translate(x, y)
    k.rotate(smer)
    for (const s of [-1, 1]) {
      k.save()
      k.scale(s * mav, 1)
      k.fillStyle = m.a
      k.beginPath()
      k.ellipse(d * m.r * 0.62, -d * 0.12, d * m.r * 0.62, d * m.r * 0.5, -0.5, 0, TAU)
      k.ellipse(d * m.r * 0.5, d * 0.13, d * m.r * 0.42, d * m.r * 0.36, 0.5, 0, TAU)
      k.fill()
      k.fillStyle = m.b
      k.beginPath()
      k.arc(d * m.r * 0.75, -d * 0.14, d * m.r * 0.2, 0, TAU)
      k.fill()
      k.restore()
    }
    k.strokeStyle = '#4a3527'
    k.lineCap = 'round'
    k.lineWidth = d * 0.07
    k.beginPath()
    k.moveTo(0, -d * 0.16)
    k.lineTo(0, d * 0.18)
    k.stroke()
    k.restore()
  }
}
