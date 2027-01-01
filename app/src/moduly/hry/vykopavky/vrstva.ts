// SPDX-License-Identifier: MPL-2.0
// Zem nakreslená do plátna: pásy usadenín, kamene, praskliny. Kreslí sa raz pre dané rozmery; z rovnakého zárodku rovnako.

import { nahodaZo } from '../nahoda'
import type { Textura } from './data'

type K = CanvasRenderingContext2D
type Farby = readonly [string, string, string]
const TAU = Math.PI * 2

function kamen(k: K, x: number, y: number, r: number, f: Farby, n: () => number, sila = 1): void {
  const b = Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * TAU; const d = r * (0.78 + n() * 0.34); return [x + Math.cos(a) * d * 1.25, y + Math.sin(a) * d * 0.85] as const })
  const cesta = () => {
    k.beginPath()
    b.forEach(([px, py], i) => { const [qx, qy] = b[(i + 1) % 8]!; if (i === 0) k.moveTo((px + qx) / 2, (py + qy) / 2); else k.quadraticCurveTo(px, py, (px + qx) / 2, (py + qy) / 2) })
    k.quadraticCurveTo(b[0]![0], b[0]![1], (b[0]![0] + b[1]![0]) / 2, (b[0]![1] + b[1]![1]) / 2)
    k.closePath()
  }
  k.save()
  k.translate(r * 0.14, r * 0.2)
  k.globalAlpha = 0.34 * sila
  k.fillStyle = '#1a0f06'
  cesta()
  k.fill()
  k.restore()
  k.save()
  k.globalAlpha = sila
  const g = k.createLinearGradient(x - r, y - r, x + r * 0.8, y + r)
  g.addColorStop(0, f[0])
  g.addColorStop(0.45, f[1])
  g.addColorStop(1, f[2])
  k.fillStyle = g
  cesta()
  k.fill()
  k.globalAlpha = 0.45 * sila
  k.strokeStyle = '#fff4dc'
  k.lineWidth = Math.max(1, r * 0.07)
  k.beginPath()
  k.arc(x - r * 0.05, y, r * 0.78, Math.PI * 1.05, Math.PI * 1.55)
  k.stroke()
  k.restore()
}
/** Zvlnená čiara zľava doprava. */
function vlna(k: K, w: number, y: number, v: number, faza: number): void {
  for (let x = -10; x <= w + 14; x += 14) {
    const yy = y + Math.sin(x * 0.011 + faza) * v + Math.sin(x * 0.031 + faza * 2.3) * v * 0.36
    if (x === -10) k.lineTo(x, yy)
    else k.lineTo(x, yy)
  }
}
const STVRT: readonly Farby[] = [['#e9dcc2', '#b7a488', '#7c6a52'], ['#d3cfc6', '#99968e', '#63605a'], ['#dfb48c', '#a8764e', '#6c4729']]

/** Zrnitosť: jemné svetlé a tmavé bodky. */
function zrno(k: K, w: number, h: number, kolko: number, n: () => number, sila = 1): void {
  for (let i = 0; i < kolko; i++) {
    k.fillStyle = i % 2 ? `rgba(255,246,222,${0.1 * sila + n() * 0.16 * sila})` : `rgba(34,18,6,${0.07 * sila + n() * 0.15 * sila})`
    const r = 0.5 + n() * 1.2
    k.fillRect(n() * w, n() * h, r, r)
  }
}

/** Piesok alebo hlina na odmetanie. */
export function kresliPiesok(k: K, w: number, h: number, f: Farby, zarodok: number): void {
  const n = nahodaZo(zarodok)
  const g = k.createLinearGradient(0, 0, w * 0.4, h)
  g.addColorStop(0, f[0])
  g.addColorStop(1, f[1])
  k.fillStyle = g
  k.fillRect(0, 0, w, h)
  for (let i = 0; i < 26; i++) {
    const [x, y, r] = [n() * w, n() * h, 20 + n() * 60]
    const s = k.createRadialGradient(x, y, 0, x, y, r)
    s.addColorStop(0, i % 2 ? 'rgba(255,244,214,0.2)' : 'rgba(50,26,8,0.13)')
    s.addColorStop(1, 'rgba(0,0,0,0)')
    k.fillStyle = s
    k.fillRect(x - r, y - r, r * 2, r * 2)
  }
  // drobné vlnky po vetre
  for (let y = 6; y < h; y += 13) {
    const faza = n() * 9
    for (const [o, farba] of [[0, 'rgba(60,32,10,0.12)'], [2, 'rgba(255,246,222,0.2)']] as const) {
      k.beginPath()
      k.strokeStyle = farba
      k.lineWidth = 1.5
      vlna(k, w, y + o, 3, faza)
      k.stroke()
    }
  }
  zrno(k, w, h, Math.round((w * h) / 26), n, 1.5)
  for (let i = 0; i < (w * h) / 5200; i++) kamen(k, n() * w, n() * h, 1.6 + n() * 3.4, STVRT[i % 3]!, n)
}

/** Dno jamy a stena náleziska: kameň v tmavšej farbe vrstvy. */
export function kresliVrstvu(k: K, w: number, h: number, f: Farby, t: Textura, zarodok: number): void {
  const n = nahodaZo(zarodok)
  const g = k.createLinearGradient(0, 0, 0, h)
  g.addColorStop(0, f[0])
  g.addColorStop(0.35, f[1])
  g.addColorStop(1, f[2])
  k.fillStyle = g
  k.fillRect(0, 0, w, h)
  // usadené pásy
  const krok = t === 'lupok' ? 15 : t === 'vapenec' ? 62 : t === 'zula' || t === 'lava' ? 84 : 36
  let y = krok * 0.6
  while (y < h + krok) {
    const v = krok * (0.14 + n() * 0.14)
    const faza = n() * 12
    const hr = krok * (0.5 + n() * 0.5)
    k.beginPath()
    vlna(k, w, y, v, faza)
    k.lineTo(w + 14, y + hr)
    k.lineTo(-10, y + hr)
    k.closePath()
    const p = k.createLinearGradient(0, y - v, 0, y + hr)
    const svetly = n() > 0.5
    p.addColorStop(0, svetly ? 'rgba(255,246,222,0.2)' : 'rgba(28,14,4,0.2)')
    p.addColorStop(1, 'rgba(0,0,0,0)')
    k.fillStyle = p
    k.fill()
    for (const [o, farba, s] of [[0, 'rgba(24,12,4,0.3)', 1.7], [2, 'rgba(255,246,222,0.26)', 1.3]] as const) {
      k.beginPath()
      vlna(k, w, y + o, v, faza)
      k.strokeStyle = farba
      k.lineWidth = s
      k.stroke()
    }
    y += krok * (0.7 + n() * 0.6)
  }
  zrno(k, w, h, Math.round((w * h) / (t === 'zula' ? 34 : 60)), n)
  if (t === 'piesok' || t === 'hlina') for (let i = 0; i < (w * h) / 6200; i++) kamen(k, n() * w, n() * h, 2.5 + n() ** 3 * 16, STVRT[Math.floor(n() * 3)]!, n, 0.9)
  if (t === 'hlina') {
    // korienky
    for (let i = 0; i < w / 34; i++) {
      let [x, yy, u, s] = [n() * w, 0, Math.PI / 2, 2.6 + n() * 2]
      const dlho = 10 + n() * 22
      for (let j = 0; j < dlho; j++) {
        u += (n() - 0.5) * 0.8
        u += (Math.PI / 2 - u) * 0.16
        const [nx, ny] = [x + Math.cos(u) * 7, yy + Math.sin(u) * 7]
        k.beginPath()
        k.moveTo(x, yy)
        k.lineTo(nx, ny)
        k.strokeStyle = 'rgba(232,206,160,0.5)'
        k.lineWidth = s
        k.lineCap = 'round'
        k.stroke()
        ;[x, yy, s] = [nx, ny, s * 0.94]
      }
    }
  }
  if (t === 'vapenec') {
    // zvislé škáry medzi lavicami
    for (let i = 0; i < (w * h) / 9000; i++) {
      const [x, yy, d] = [n() * w, n() * h, 16 + n() * 34]
      for (const [o, farba] of [[0, 'rgba(24,12,4,0.3)'], [1.6, 'rgba(255,250,236,0.34)']] as const) {
        k.beginPath()
        k.moveTo(x + o, yy)
        k.lineTo(x + 3 + o, yy + d * 0.5)
        k.lineTo(x - 2 + o, yy + d)
        k.strokeStyle = farba
        k.lineWidth = 1.5
        k.stroke()
      }
    }
    for (let i = 0; i < (w * h) / 16000; i++) {
      // úlomky lastúr
      const [x, yy, r] = [n() * w, n() * h, 4 + n() * 5]
      k.strokeStyle = 'rgba(255,252,240,0.6)'
      k.lineWidth = 1.3
      for (let j = 0; j < 4; j++) {
        k.beginPath()
        k.arc(x, yy, r * (0.35 + j * 0.22), Math.PI * 1.05, Math.PI * 1.95)
        k.stroke()
      }
    }
  }
  if (t === 'uhlie') {
    for (let i = 0; i < h / 70; i++) {
      const yy = n() * h
      const v = 10 + n() * 18
      const faza = n() * 10
      k.beginPath()
      vlna(k, w, yy, 5, faza)
      k.lineTo(w + 14, yy + v)
      k.lineTo(-10, yy + v)
      k.closePath()
      const p = k.createLinearGradient(0, yy, 0, yy + v)
      p.addColorStop(0, '#3c434d')
      p.addColorStop(0.3, '#15181d')
      p.addColorStop(1, '#0b0d10')
      k.fillStyle = p
      k.fill()
      for (let j = 0; j < w / 22; j++) {
        k.fillStyle = `rgba(190,212,236,${0.1 + n() * 0.3})`
        const [x, yy2] = [n() * w, yy + 4 + n() * (v - 6)]
        k.beginPath()
        k.moveTo(x, yy2)
        k.lineTo(x + 8, yy2 - 3)
        k.lineTo(x + 11, yy2 + 1)
        k.closePath()
        k.fill()
      }
    }
  }
  if (t === 'zula') {
    for (let i = 0; i < (w * h) / 420; i++) {
      const r = 1.4 + n() * 4
      k.fillStyle = ['rgba(255,238,226,0.26)', 'rgba(28,12,16,0.28)', 'rgba(255,206,196,0.24)', 'rgba(70,40,60,0.24)'][i % 4]!
      const [x, yy] = [n() * w, n() * h]
      k.beginPath()
      k.moveTo(x - r, yy)
      k.lineTo(x - r * 0.2, yy - r * 0.9)
      k.lineTo(x + r, yy - r * 0.2)
      k.lineTo(x + r * 0.3, yy + r)
      k.closePath()
      k.fill()
    }
    for (let i = 0; i < 3; i++) {
      // žila kremeňa
      const faza = n() * 9
      k.beginPath()
      const yy = n() * h
      for (let x = -10; x <= w + 14; x += 16) k.lineTo(x, yy + Math.sin(x * 0.02 + faza) * 22 + x * 0.18)
      k.strokeStyle = 'rgba(255,246,240,0.3)'
      k.lineWidth = 3 + n() * 5
      k.stroke()
    }
  }
  if (t === 'lava') {
    // žeravé praskliny
    for (let i = 0; i < (w * h) / 15000; i++) {
      let [x, yy, u] = [n() * w, h * (0.2 + n() * 0.8), n() * TAU]
      const b: (readonly [number, number])[] = [[x, yy]]
      for (let j = 0; j < 9; j++) {
        u += (n() - 0.5) * 1.5
        ;[x, yy] = [x + Math.cos(u) * 17, yy + Math.sin(u) * 12]
        b.push([x, yy])
      }
      for (const [s, farba] of [[13, 'rgba(255,90,20,0.16)'], [7, 'rgba(255,110,30,0.34)'], [3, '#ff8a34'], [1.3, '#ffe28a']] as const) {
        k.beginPath()
        b.forEach(([px, py], j) => (j ? k.lineTo(px, py) : k.moveTo(px, py)))
        k.strokeStyle = farba
        k.lineWidth = s
        k.lineJoin = 'round'
        k.lineCap = 'round'
        k.stroke()
      }
    }
    const z = k.createLinearGradient(0, h * 0.6, 0, h)
    z.addColorStop(0, 'rgba(255,110,30,0)')
    z.addColorStop(1, 'rgba(255,110,30,0.5)')
    k.fillStyle = z
    k.fillRect(0, h * 0.6, w, h * 0.4)
  }
}
