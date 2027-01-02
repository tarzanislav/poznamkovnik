// SPDX-License-Identifier: MPL-2.0
// Kresba jednotlivých stavieb Mestečka. Políčko je 0 až 1 na obe strany, pohľad je spredu na ľavú (b = 1) a pravú (a = 1) stenu.

import { Izo, kv, type Kvader, type Stena } from './izo'
import type { Budova, Druh } from './logika'

const STRECHY = ['#c8503a', '#b9653a', '#a8463f', '#5f7f98', '#7a8a4c'] as const
const OMIETKY = ['#f6e7c8', '#f3d9a8', '#f2cfc0', '#d9e6ea', '#e6e9cc'] as const
const DVERE = ['#3f7d74', '#9a4a34', '#3f5f96', '#7a4a8a', '#58803f'] as const

function plot(i: Izo, body: readonly (readonly [number, number])[], hex = '#f2ead8'): void {
  for (let n = 0; n < body.length - 1; n++) {
    const [[a0, b0], [a1, b1]] = [body[n]!, body[n + 1]!]
    const dlzka = Math.hypot(a1 - a0, b1 - b0)
    const k = i.rovina([a0, b0, 0.17], [(a1 - a0) / dlzka, (b1 - b0) / dlzka, 0], [0, 0, -1])
    const t = a0 === a1 ? 0.78 : 1
    k.fillStyle = i.f(hex, t * 0.88)
    for (const y of [0.045, 0.105]) k.fillRect(0, y, dlzka, 0.02)
    k.fillStyle = i.f(hex, t)
    const n2 = Math.round(dlzka / 0.055)
    for (let j = 0; j <= n2; j++) {
      const x = (j / n2) * dlzka
      k.beginPath()
      k.moveTo(x - 0.013, 0.17)
      k.lineTo(x - 0.013, 0.02)
      k.lineTo(x, 0)
      k.lineTo(x + 0.013, 0.02)
      k.lineTo(x + 0.013, 0.17)
      k.fill()
    }
  }
}
function zahon(i: Izo, a: number, b: number, n: number): void {
  const k = i.rovno(a, b, 0)
  for (let j = 0; j < 7; j++) {
    const [x, y] = [(i.h(n, j) - 0.5) * 0.14, (i.h(n, j + 20) - 0.5) * 0.07]
    k.fillStyle = i.f('#5f9a48', 0.9)
    k.beginPath()
    k.ellipse(x, y, 0.024, 0.016, 0, 0, 7)
    k.fill()
    if (i.obd === 'zima') continue
    k.fillStyle = i.f(['#f2648c', '#ffcf45', '#ffffff', '#b884ea'][Math.floor(i.h(n, j + 40) * 4)]!)
    k.beginPath()
    k.arc(x, y - 0.016, 0.0135, 0, 7)
    k.fill()
  }
}
function chodnik(i: Izo, a: number, b0: number, b1: number, sirka = 0.1): void {
  const k = i.zem()
  for (let n = 0; n * 0.07 < b1 - b0; n++) {
    k.fillStyle = i.f(i.obd === 'zima' ? '#dfe3ea' : '#dccba4', 0.94 + 0.12 * i.h(n, 77))
    k.beginPath()
    k.ellipse(a + (i.h(n, 78) - 0.5) * 0.03, b0 + n * 0.07 + 0.03, sirka / 2, 0.03, 0, 0, 7)
    k.fill()
  }
}
function sud(i: Izo, a: number, b: number, hex = '#a8713f'): void {
  i.valec(a, b, 0, 0.16, 0.065, 0.065, hex)
  const k = i.rovno(a, b, 0)
  k.strokeStyle = i.f('#5b5560', 0.9)
  k.lineWidth = 0.012
  for (const y of [-0.022, -0.056]) (k.beginPath(), k.ellipse(0, y, 0.046, 0.023, 0, 0.05, Math.PI - 0.05), k.stroke())
}
function poleno(i: Izo, a: number, b: number, z: number, dlzka: number): void {
  const k = i.rovina([a, b, z], [1, 0, 0], [0, 0, -1])
  const g = k.createLinearGradient(0, -0.035, 0, 0.035)
  g.addColorStop(0, i.f('#b07c4c', 1.1))
  g.addColorStop(1, i.f('#6f4527', 0.8))
  k.fillStyle = g
  k.fillRect(0, -0.035, dlzka, 0.07)
  const c = i.rovina([a + dlzka, b, z], [0, -1, 0], [0, 0, -1])
  for (const [r, f] of [[0.037, '#8a5a34'], [0.029, '#e5c392'], [0.014, '#c79a62']] as const) {
    c.fillStyle = i.f(f, 0.94)
    c.beginPath()
    c.arc(0, 0, r, 0, 7)
    c.fill()
  }
}

function dom(i: Izo, u: number): void {
  const h = Math.floor(i.h(1) * 1000)
  const os = h % 2 ? 'a' : 'b'
  const [stit, odkvap]: readonly [Stena, Stena] = os === 'a' ? ['p', 'l'] : ['l', 'p']
  const strecha = STRECHY[h % 5]!
  const mur = OMIETKY[(h >> 2) % 5]!
  const dv = DVERE[(h >> 3) % 5]!
  if (u === 0) {
    const q = os === 'a' ? kv(0.2, 0.74, 0.24, 0.66, 0, 0.42) : kv(0.24, 0.66, 0.2, 0.74, 0, 0.42)
    i.tien(q, 0.62)
    chodnik(i, os === 'a' ? 0.34 : 0.45, 0.72, 0.98)
    i.komin(os === 'a' ? 0.36 : 0.4, os === 'a' ? 0.4 : 0.36, 0.5, 0.86)
    i.kvader(q, mur, undefined, null)
    i.kvader({ ...q, z1: 0.07 }, '#a79c90', i.kamen('#aaa093', 0.07), null)
    i.dvere('l', q, os === 'a' ? 0.08 : 0.15, 0.12, 0.27, dv)
    if (os === 'a') i.okno('l', q, 0.31, 0.11, 0.13, 0.15)
    i.okno('p', q, os === 'a' ? 0.14 : 0.09, 0.11, 0.13, 0.15)
    if (os === 'b') i.okno('p', q, 0.33, 0.11, 0.13, 0.15)
    i.sedlova(q, 0.38, strecha, mur, os)
    zahon(i, 0.84, 0.42, 3)
    zahon(i, 0.62, 0.84, 4)
    return
  }
  if (u === 1) {
    const q = os === 'a' ? kv(0.14, 0.78, 0.2, 0.7, 0, 0.44) : kv(0.2, 0.7, 0.14, 0.78, 0, 0.44)
    const v: Kvader = { ...q, a0: q.a0 - 0.02, a1: q.a1 + 0.02, b0: q.b0 - 0.02, b1: q.b1 + 0.02, z0: 0.44, z1: 0.84 }
    i.tien(q, 1)
    chodnik(i, os === 'a' ? 0.45 : 0.44, 0.78, 1)
    i.komin(os === 'a' ? 0.3 : 0.4, os === 'a' ? 0.4 : 0.3, 0.95, 1.34)
    i.kvader(q, mur, undefined, null)
    i.kvader({ ...q, z1: 0.1 }, '#a79c90', i.kamen('#aaa093', 0.08), null)
    i.dvere('l', q, os === 'a' ? 0.25 : 0.18, 0.14, 0.31, dv)
    i.okno('l', q, 0.05, 0.12, 0.12, 0.16)
    i.okno('l', q, (os === 'a' ? 0.64 : 0.5) - 0.17, 0.12, 0.12, 0.16)
    for (const x of os === 'a' ? [0.07, 0.3] : [0.08, 0.27, 0.46]) i.okno('p', q, x, 0.12, 0.12, 0.16)
    i.kvader(v, '#f8eed8', i.hrazdenie(), null)
    for (const x of os === 'a' ? [0.09, 0.28, 0.47] : [0.09, 0.33]) i.okno('l', v, x, 0.1, 0.12, 0.17)
    for (const x of os === 'a' ? [0.09, 0.33] : [0.09, 0.28, 0.47]) i.okno('p', v, x, 0.1, 0.12, 0.17)
    i.sedlova(v, 0.46, strecha, '#f8eed8', os, 0.055, 7)
    i.okno(stit, { ...v, z0: 0.84, z1: 1.14 }, (stit === 'p' ? v.b1 - v.b0 : v.a1 - v.a0) / 2 - 0.045, 0.1, 0.09, 0.13, '#6b4226', true)
    zahon(i, 0.9, 0.5, 5)
    zahon(i, 0.2, 0.9, 6)
    return
  }
  // Veľký dom: dve podlažia, vikier a rohová vežička.
  const q = kv(0.1, 0.84, 0.14, 0.74, 0, 0.98)
  i.tien(q, 1.35)
  i.komin(0.26, 0.38, 1.1, 1.62)
  i.komin(0.6, 0.38, 1.1, 1.62)
  i.kvader(q, mur, undefined, null)
  i.kvader({ ...q, z1: 0.42 }, '#d9c6a4', i.kamen('#d5c19c', 0.105), null)
  i.kvader({ ...q, a0: q.a0 - 0.015, a1: q.a1 + 0.015, b0: q.b0 - 0.015, b1: q.b1 + 0.015, z0: 0.42, z1: 0.47 }, '#fff8ea', undefined, '#fff8ea')
  i.dvere('l', q, 0.3, 0.15, 0.32, dv)
  for (const x of [0.08, 0.54]) i.okno('l', q, x, 0.64, 0.13, 0.18, '#fffaf0', true)
  for (const x of [0.08, 0.25, 0.42]) i.okno('p', q, x, 0.64, 0.1, 0.18, '#fffaf0', true)
  for (const x of [0.07, 0.24, 0.41, 0.56]) i.okno('l', q, x, 0.14, 0.1, 0.24)
  for (const x of [0.08, 0.25, 0.42]) i.okno('p', q, x, 0.14, 0.1, 0.24)
  i.sedlova(q, 0.5, strecha, mur, 'a', 0.05, 7)
  i.okno('p', { ...q, z0: 0.98, z1: 1.32 }, 0.25, 0.14, 0.1, 0.14, '#fffaf0', true)
  // Vikier na ľavej strane strechy.
  const w = kv(0.36, 0.54, 0.5, 0.68, 1.02, 1.24)
  i.kvader(w, mur, undefined, null)
  i.okno('l', w, 0.045, 0.045, 0.09, 0.13)
  i.sedlova(w, 0.14, strecha, mur, 'b', 0.025, 3)
  // Okrúhla vežička na prednom rohu.
  i.valec(0.84, 0.74, 0, 1.16, 0.125, 0.125, mur, false)
  const k = i.rovno(0.84, 0.74, 0)
  for (const y of [-0.5, -0.23]) {
    k.fillStyle = i.f('#fffaf0')
    k.beginPath()
    k.roundRect(-0.045, y - 0.01, 0.062, 0.12, [0.03, 0.03, 0.005, 0.005])
    k.fill()
    k.fillStyle = i.noc ? '#ffd47c' : i.f('#6d9cc0')
    k.beginPath()
    k.roundRect(-0.036, y, 0.044, 0.1, [0.022, 0.022, 0.004, 0.004])
    k.fill()
  }
  i.kuzel(0.84, 0.74, 1.16, 0.46, 0.17, strecha)
  i.vlajka(0.84, 0.74, 1.6, 0.14, '#ffce4a')
  zahon(i, 0.28, 0.93, 7)
}

function namestie(i: Izo): void {
  const k = i.zem()
  for (let y = 0; y < 9; y++) for (let x = 0; x < 9; x++) {
    k.fillStyle = i.f(i.obd === 'zima' ? '#e3e7ee' : '#d8c7a6', 0.9 + 0.18 * i.h(x, y, 3))
    k.beginPath()
    k.roundRect(0.05 + x * 0.1, 0.05 + y * 0.1, 0.09, 0.09, 0.022)
    k.fill()
  }
  // Lipa s lavičkou a fontána.
  i.tienStromu(0.3, 0.3, 1.5)
  i.listnac(0.3, 0.3, 1.25, 9)
  i.tien(kv(0.5, 0.8, 0.5, 0.8, 0, 0), 0.22)
  i.valec(0.64, 0.64, 0, 0.12, 0.2, 0.2, '#cfc6bb')
  const c = i.rovno(0.64, 0.64, 0.12)
  c.fillStyle = i.f(i.obd === 'zima' ? '#d6ebf7' : '#58b4dc')
  c.beginPath()
  c.ellipse(0, 0, 0.115, 0.057, 0, 0, 7)
  c.fill()
  i.valec(0.64, 0.64, 0.12, 0.34, 0.035, 0.03, '#d8d0c5')
  i.valec(0.64, 0.64, 0.34, 0.38, 0.06, 0.1, '#d8d0c5')
  if (i.obd !== 'zima') {
    const v = i.rovno(0.64, 0.64, 0.38)
    v.strokeStyle = i.f('#dff4ff', 1, 0.85)
    v.lineWidth = 0.012
    v.lineCap = 'round'
    for (const x of [-0.1, -0.055, 0.055, 0.1]) {
      v.beginPath()
      v.moveTo(0, -0.05)
      v.quadraticCurveTo(x * 0.7, -0.13, x, 0.11)
      v.stroke()
    }
  }
}

function drevorubac(i: Izo): void {
  const q = kv(0.16, 0.62, 0.16, 0.56, 0, 0.4)
  i.tien(q, 0.6)
  i.komin(0.28, 0.3, 0.5, 0.82, '#8f8a86')
  i.kvader(q, '#9a6a3e', i.brvna(), null)
  i.dvere('l', q, 0.07, 0.13, 0.28, '#6b4226', false)
  i.okno('l', q, 0.28, 0.1, 0.12, 0.13, '#e5c392')
  i.okno('p', q, 0.13, 0.1, 0.13, 0.13, '#e5c392')
  i.sedlova(q, 0.34, '#6f7f4a', '#a8774a', 'a')
  i.tien(kv(0.5, 0.92, 0.7, 0.86, 0, 0), 0.14)
  for (const [b, z] of [[0.7, 0.035], [0.77, 0.035], [0.84, 0.035], [0.735, 0.1], [0.805, 0.1], [0.77, 0.165]] as const) poleno(i, 0.5, b, z, 0.36)
  // Peň so sekerou.
  i.valec(0.26, 0.8, 0, 0.09, 0.06, 0.055, '#b98a58')
  const k = i.rovno(0.26, 0.8, 0.09)
  k.strokeStyle = i.f('#8a5a34')
  k.lineWidth = 0.02
  k.lineCap = 'round'
  k.beginPath()
  k.moveTo(0.012, -0.03)
  k.lineTo(0.1, -0.15)
  k.stroke()
  k.fillStyle = i.f('#c9d2da')
  k.beginPath()
  k.moveTo(-0.012, 0.004)
  k.lineTo(0.0, -0.07)
  k.lineTo(0.052, -0.05)
  k.lineTo(0.034, 0.0)
  k.fill()
}

function pole(i: Izo): void {
  const k = i.zem()
  const { obd } = i
  const [a0, a1, b0, b1] = [0.05, 0.95, 0.06, 0.94]
  k.fillStyle = i.f(obd === 'zima' ? '#d9dde6' : '#8a5f3c')
  k.beginPath()
  k.roundRect(a0, b0, a1 - a0, b1 - b0, 0.05)
  k.fill()
  const n = 8
  for (let j = 0; j < n; j++) {
    const b = b0 + 0.055 + (j * (b1 - b0 - 0.1)) / (n - 1)
    k.fillStyle = i.f(obd === 'zima' ? '#f6f9fd' : '#a87649', 1.02)
    k.beginPath()
    k.roundRect(a0 + 0.03, b - 0.045, a1 - a0 - 0.06, 0.052, 0.02)
    k.fill()
    k.fillStyle = 'rgb(40 20 20 / 0.16)'
    k.fillRect(a0 + 0.03, b + 0.01, a1 - a0 - 0.06, 0.022)
  }
  if (obd === 'zima') {
    plot(i, [[0.03, 0.97], [0.97, 0.97], [0.97, 0.03]], '#b98d5f')
    return
  }
  const rad = obd === 'jar' ? { v: 0.05, f: ['#7cc04e', '#92d05c'] } : obd === 'leto' ? { v: 0.13, f: ['#8fbf3f', '#b9cc47', '#a5c544'] } : { v: 0.15, f: ['#e6b53c', '#f2c84f', '#d99f2f'] }
  for (let j = 0; j < n; j++) {
    const b = b0 + 0.045 + (j * (b1 - b0 - 0.1)) / (n - 1)
    for (let s = 0; s < 22; s++) {
      const a = a0 + 0.05 + (s / 21) * (a1 - a0 - 0.1)
      // Na jeseň je predný roh pokosený a stoja na ňom snopy.
      if (obd === 'jesen' && a > 0.56 && b > 0.56) continue
      const c = i.rovno(a, b, 0)
      const r = i.h(j, s)
      const v = rad.v * (0.85 + r * 0.3)
      c.strokeStyle = i.f(rad.f[Math.floor(r * rad.f.length)]!, obd === 'jesen' ? 0.94 : 0.9)
      c.lineWidth = 0.011
      c.lineCap = 'round'
      c.beginPath()
      for (const x of [-0.016, 0, 0.016]) (c.moveTo(x * 0.3, 0), c.quadraticCurveTo(x * 0.6, -v * 0.6, x * 1.3, -v))
      c.stroke()
      if (obd === 'jesen') {
        c.fillStyle = i.f('#ffdf7a')
        c.beginPath()
        c.ellipse(0, -v, 0.009, 0.022, 0.1, 0, 7)
        c.fill()
      }
    }
  }
  if (obd === 'jesen')
    for (const [a, b] of [[0.68, 0.7], [0.84, 0.68], [0.72, 0.86]] as const) {
      i.tienStromu(a, b, 0.5)
      const c = i.rovno(a, b, 0)
      const g = c.createLinearGradient(-0.06, 0, 0.06, 0)
      g.addColorStop(0, i.f('#f7d367'))
      g.addColorStop(1, i.f('#c48a2a'))
      c.fillStyle = g
      c.beginPath()
      c.moveTo(-0.055, 0.01)
      c.quadraticCurveTo(-0.02, -0.06, -0.06, -0.15)
      c.quadraticCurveTo(0, -0.2, 0.06, -0.15)
      c.quadraticCurveTo(0.02, -0.06, 0.055, 0.01)
      c.quadraticCurveTo(0, 0.035, -0.055, 0.01)
      c.fill()
      c.fillStyle = i.f('#a8642a')
      c.fillRect(-0.032, -0.085, 0.064, 0.016)
    }
}

function rybar(i: Izo): void {
  const q = kv(0.16, 0.6, 0.18, 0.56, 0.06, 0.44)
  i.tien(q, 0.55)
  i.kvader(kv(0.1, 0.68, 0.12, 0.66, 0, 0.06), '#b98d5f', undefined, '#cfa474')
  i.komin(0.3, 0.3, 0.52, 0.82, '#8f8a86')
  i.kvader(q, '#7fa9b8', i.brvna('#82adbb', 0.06), null)
  i.dvere('l', q, 0.07, 0.13, 0.27, '#f2e3c2', false)
  i.okno('l', q, 0.27, 0.1, 0.11, 0.13)
  i.okno('p', q, 0.12, 0.1, 0.13, 0.13)
  i.sedlova(q, 0.32, '#c8503a', '#8fb6c3', 'a')
  sud(i, 0.82, 0.3)
  // Loďka na suchu.
  i.tienStromu(0.62, 0.84, 1.1)
  const k = i.rovno(0.58, 0.84, 0)
  k.fillStyle = i.f('#8a4f2e', 0.8)
  k.beginPath()
  k.moveTo(-0.2, -0.075)
  k.quadraticCurveTo(0, -0.005, 0.2, -0.085)
  k.quadraticCurveTo(0.13, 0.055, 0.02, 0.055)
  k.quadraticCurveTo(-0.12, 0.05, -0.2, -0.075)
  k.fill()
  k.fillStyle = i.f('#5a331f')
  k.beginPath()
  k.moveTo(-0.2, -0.075)
  k.quadraticCurveTo(0, -0.1, 0.2, -0.085)
  k.quadraticCurveTo(0, -0.005, -0.2, -0.075)
  k.fill()
  k.strokeStyle = i.f('#e9d3a8')
  k.lineWidth = 0.014
  k.beginPath()
  k.moveTo(-0.2, -0.075)
  k.quadraticCurveTo(0, -0.005, 0.2, -0.085)
  k.moveTo(-0.1, -0.068)
  k.lineTo(-0.08, -0.046)
  k.moveTo(0.06, -0.075)
  k.lineTo(0.08, -0.05)
  k.stroke()
  // Sieť na kolíkoch.
  const s = i.rovina([0.3, 0.78, 0.3], [-0.7, 0.3, 0], [0, 0, -1])
  s.strokeStyle = i.f('#8a6a48')
  s.lineWidth = 0.02
  s.beginPath()
  for (const x of [0, 0.3]) (s.moveTo(x, 0), s.lineTo(x, 0.3))
  s.stroke()
  s.strokeStyle = i.f('#e8ecdf', 1, 0.8)
  s.lineWidth = 0.006
  s.beginPath()
  for (let j = 0; j <= 6; j++) (s.moveTo(j * 0.05, 0.02 + Math.sin(j / 2) * 0.01), s.lineTo(Math.min(0.3, j * 0.05 + 0.02), 0.24))
  for (let j = 0; j <= 4; j++) (s.moveTo(0, 0.03 + j * 0.05), s.quadraticCurveTo(0.15, 0.06 + j * 0.05, 0.3, 0.03 + j * 0.05))
  s.stroke()
}

function studna(i: Izo): void {
  const k = i.zem()
  for (let n = 0; n < 26; n++) {
    const [u, r] = [i.h(n, 1) * 6.28, 0.16 + i.h(n, 2) * 0.2]
    k.fillStyle = i.f(i.obd === 'zima' ? '#e3e7ee' : '#cbbd9f', 0.9 + 0.2 * i.h(n, 3))
    k.beginPath()
    k.ellipse(0.5 + Math.cos(u) * r, 0.5 + Math.sin(u) * r, 0.05, 0.04, u, 0, 7)
    k.fill()
  }
  i.tien(kv(0.34, 0.66, 0.34, 0.66, 0, 0), 0.5)
  const zad = i.rovno(0.5, 0.5, 0)
  zad.fillStyle = i.f('#7a5233', 0.8)
  zad.fillRect(-0.012 - 0.1, -0.4, 0.024, 0.32)
  i.valec(0.5, 0.5, 0, 0.24, 0.2, 0.2, '#b5aa9c')
  const c = i.rovno(0.5, 0.5, 0)
  c.strokeStyle = i.f('#857b70', 1, 0.7)
  c.lineWidth = 0.008
  for (const y of [-0.028, -0.066]) (c.beginPath(), c.ellipse(0, y, 0.141, 0.07, 0, 0.05, Math.PI - 0.05), c.stroke())
  for (const [x, y] of [[-0.09, 0.03], [-0.03, 0.05], [0.04, 0.045], [0.1, 0.02], [-0.06, 0.005], [0.01, 0.02], [0.07, 0.01]] as const) (c.beginPath(), c.moveTo(x, y), c.lineTo(x, y - 0.03), c.stroke())
  const v = i.rovno(0.5, 0.5, 0.24)
  v.fillStyle = i.f('#3a3a52')
  v.beginPath()
  v.ellipse(0, 0, 0.1, 0.05, 0, 0, 7)
  v.fill()
  v.fillStyle = i.f('#3f8fc0')
  v.beginPath()
  v.ellipse(0, 0.014, 0.085, 0.035, 0, 0, 7)
  v.fill()
  // Rumpál s vedrom a strieška.
  const d = i.rovno(0.5, 0.5, 0)
  d.fillStyle = i.f('#8a5f3c')
  d.fillRect(0.1, -0.4, 0.024, 0.34)
  d.fillRect(-0.12, -0.33, 0.25, 0.022)
  d.strokeStyle = i.f('#e9dcc2')
  d.lineWidth = 0.008
  d.beginPath()
  d.moveTo(0, -0.31)
  d.lineTo(0, -0.22)
  d.stroke()
  d.fillStyle = i.f('#a8713f')
  d.beginPath()
  d.moveTo(-0.035, -0.22)
  d.lineTo(0.035, -0.22)
  d.lineTo(0.027, -0.155)
  d.lineTo(-0.027, -0.155)
  d.fill()
  i.sedlova(kv(0.36, 0.64, 0.36, 0.64, 0.7, 0.72), 0.24, '#c8503a', '#8a5f3c', 'a', 0.05, 4)
}

function lom(i: Izo): void {
  const k = i.zem()
  k.fillStyle = i.f(i.obd === 'zima' ? '#dfe3ea' : '#b8ab96')
  k.beginPath()
  k.roundRect(0.06, 0.06, 0.88, 0.88, 0.14)
  k.fill()
  i.skala(0.28, 0.26, 0.2, 0.34, 1)
  i.skala(0.56, 0.2, 0.17, 0.26, 2)
  i.skala(0.2, 0.5, 0.14, 0.2, 3)
  i.tien(kv(0.58, 0.9, 0.56, 0.84, 0, 0), 0.26)
  const kocka = (a: number, b: number, z: number, s: number) => i.kvader(kv(a, a + s, b, b + s, z, z + s * 0.9), '#d3cbbf', i.kamen('#d6cfc3', s * 0.9), '#e4ded3')
  kocka(0.6, 0.56, 0, 0.14)
  kocka(0.76, 0.6, 0, 0.13)
  kocka(0.64, 0.72, 0, 0.14)
  kocka(0.68, 0.62, 0.125, 0.13)
  // Drevený žeriav.
  const c = i.rovno(0.44, 0.62, 0)
  c.strokeStyle = i.f('#8a5f3c')
  c.lineCap = 'round'
  c.lineWidth = 0.032
  c.beginPath()
  c.moveTo(0, 0.02)
  c.lineTo(0, -0.5)
  c.stroke()
  c.lineWidth = 0.022
  c.beginPath()
  c.moveTo(-0.14, -0.38)
  c.lineTo(0.24, -0.52)
  c.moveTo(0, -0.26)
  c.lineTo(0.12, -0.47)
  c.moveTo(-0.08, 0.02)
  c.lineTo(0, -0.14)
  c.lineTo(0.08, 0.03)
  c.stroke()
  c.strokeStyle = i.f('#efe3c8')
  c.lineWidth = 0.009
  c.beginPath()
  c.moveTo(0.23, -0.52)
  c.lineTo(0.23, -0.33)
  c.moveTo(-0.14, -0.38)
  c.lineTo(-0.1, -0.12)
  c.stroke()
  c.fillStyle = i.f('#cfc6b9', 1.05)
  c.fillRect(0.185, -0.33, 0.09, 0.07)
  c.fillStyle = i.f('#a39a90', 0.9)
  c.fillRect(0.245, -0.33, 0.03, 0.07)
}

/** Kde má mlyn os lopatiek; točia sa vo vrstve nad mapou. */
export const OS_MLYNA = [0.46, 0.74, 0.9] as const
function mlyn(i: Izo): void {
  i.tien(kv(0.28, 0.66, 0.28, 0.66, 0, 0), 1.2)
  i.valec(0.46, 0.46, 0, 0.16, 0.3, 0.28, '#b5aa9c')
  i.valec(0.46, 0.46, 0.16, 0.96, 0.265, 0.185, '#fbf3e2')
  const k = i.rovno(0.46, 0.46, 0)
  k.fillStyle = i.f('#8a5a34')
  k.beginPath()
  k.roundRect(-0.052, -0.1, 0.1, 0.2, [0.05, 0.05, 0, 0])
  k.fill()
  for (const [x, y] of [[0.085, -0.22], [-0.1, -0.24]] as const) {
    k.fillStyle = i.f('#8a5a34', x > 0 ? 0.8 : 1)
    k.beginPath()
    k.roundRect(x - 0.03, y - 0.012, 0.06, 0.084, 0.01)
    k.fill()
    k.fillStyle = i.noc ? '#ffd47c' : i.f('#7fb0d2')
    k.fillRect(x - 0.02, y - 0.002, 0.04, 0.064)
  }
  i.kuzel(0.46, 0.46, 0.94, 0.36, 0.26, '#a8463f')
  const s = i.rovno(0.78, 0.78, 0)
  for (const [x, y] of [[0, 0], [0.07, 0.02], [0.03, -0.045]] as const) {
    s.fillStyle = i.f('#ead9b4', y ? 1 : 0.92)
    s.beginPath()
    s.ellipse(x, y - 0.02, 0.042, 0.036, 0, 0, 7)
    s.fill()
    s.fillStyle = i.f('#c9b083')
    s.fillRect(x - 0.012, y - 0.066, 0.024, 0.016)
  }
}

function trh(i: Izo): void {
  const k = i.zem()
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
    k.fillStyle = i.f(i.obd === 'zima' ? '#e3e7ee' : '#d2c0a0', 0.9 + 0.18 * i.h(x, y, 4))
    k.beginPath()
    k.roundRect(0.07 + x * 0.108, 0.07 + y * 0.108, 0.098, 0.098, 0.024)
    k.fill()
  }
  const stanok = (a: number, b: number, f: string, tovar: readonly string[]) => {
    const q = kv(a, a + 0.32, b, b + 0.2, 0, 0.17)
    i.tien(q, 0.44)
    for (const [x, y] of [[a + 0.01, b + 0.01], [a + 0.31, b + 0.01]] as const) {
      const c = i.rovno(x, y, 0)
      c.fillStyle = i.f('#8a5f3c')
      c.fillRect(-0.01, -0.27, 0.02, 0.27)
    }
    i.kvader(q, '#a8774a', i.brvna('#b07e4f', 0.06), '#c99a68')
    for (let j = 0; j < 14; j++) {
      const c = i.rovno(a + 0.04 + (j % 7) * 0.042, b + 0.06 + Math.floor(j / 7) * 0.07, 0.19)
      i.gula(0, 0, 0.02, tovar[Math.floor(j / 3) % tovar.length]!)
      void c
    }
    for (const [x, y] of [[a + 0.01, b + 0.19], [a + 0.31, b + 0.19]] as const) {
      const c = i.rovno(x, y, 0)
      c.fillStyle = i.f('#9a6a3e')
      c.fillRect(-0.01, -0.23, 0.02, 0.23)
    }
    // Pruhovaná plachta sklonená dopredu.
    const c = i.rovina([a - 0.03, b - 0.02, 0.6], [0.38, 0, 0], [0, 0.26, -0.15])
    for (let j = 0; j < 8; j++) {
      c.fillStyle = i.f(j % 2 ? '#fffaf0' : f, 1.04)
      c.fillRect(j / 8, 0, 1 / 8 + 0.004, 1)
    }
    const l = i.rovina([a - 0.03, b + 0.24, 0.45], [0.38, 0, 0], [0, 0, -0.07])
    for (let j = 0; j < 8; j++) {
      l.fillStyle = i.f(j % 2 ? '#fffaf0' : f, 0.86)
      l.beginPath()
      l.roundRect(j / 8, 0, 1 / 8 + 0.004, 1, [0, 0, 1 / 16, 1 / 16])
      l.fill()
    }
    if (i.obd === 'zima') {
      const z = i.rovina([a - 0.03, b - 0.02, 0.61], [0.38, 0, 0], [0, 0.26, -0.15])
      z.fillStyle = i.f('#ffffff', 1, 0.85)
      z.beginPath()
      z.roundRect(0, 0, 1, 0.55, [0, 0, 0.2, 0.2])
      z.fill()
    }
  }
  stanok(0.13, 0.16, '#d8483f', ['#e03c3c', '#f0a030', '#86b83c'])
  stanok(0.55, 0.3, '#2f8f86', ['#f2d054', '#c8713a', '#e8c48a'])
  stanok(0.2, 0.64, '#e0a02c', ['#7a4a9a', '#d6405f', '#5fa04a'])
  sud(i, 0.72, 0.76)
  sud(i, 0.84, 0.68, '#96663a')
  i.zrus()
}

function park(i: Izo): void {
  const k = i.zem()
  k.fillStyle = i.f(i.obd === 'zima' ? '#eef3f8' : '#8fca63', 1.02)
  k.beginPath()
  k.roundRect(0.04, 0.04, 0.92, 0.92, 0.12)
  k.fill()
  k.strokeStyle = i.f(i.obd === 'zima' ? '#d5dae3' : '#ead9b0')
  k.lineWidth = 0.1
  k.lineCap = 'round'
  k.beginPath()
  k.moveTo(0.1, 0.94)
  k.quadraticCurveTo(0.3, 0.7, 0.3, 0.5)
  k.ellipse(0.55, 0.5, 0.25, 0.25, 0, Math.PI, Math.PI * 3)
  k.stroke()
  const g = k.createRadialGradient(0.5, 0.45, 0.02, 0.55, 0.5, 0.2)
  g.addColorStop(0, i.f(i.obd === 'zima' ? '#eaf6fc' : '#9ddcf2'))
  g.addColorStop(1, i.f(i.obd === 'zima' ? '#bcdcee' : '#3f9fcb'))
  k.fillStyle = i.f('#c9bfae')
  k.beginPath()
  k.arc(0.55, 0.5, 0.18, 0, 7)
  k.fill()
  k.fillStyle = g
  k.beginPath()
  k.arc(0.555, 0.51, 0.155, 0, 7)
  k.fill()
  i.tienStromu(0.16, 0.16, 1)
  i.listnac(0.16, 0.16, 0.95, 1)
  i.tienStromu(0.86, 0.14, 0.9)
  i.ihlicnan(0.86, 0.14, 0.95, 2)
  // Kačka alebo snehuliak.
  if (i.obd === 'zima') {
    i.rovno(0.84, 0.84, 0)
    i.gula(0, -0.035, 0.06, '#ffffff')
    i.gula(0, -0.115, 0.044, '#ffffff')
    i.gula(0, -0.175, 0.032, '#ffffff')
    const c = i.k
    c.fillStyle = '#f08a2c'
    c.fillRect(-0.02, -0.176, 0.02, 0.008)
    c.fillStyle = i.f('#2f2b3a')
    c.fillRect(-0.03, -0.212, 0.06, 0.01)
    c.fillRect(-0.019, -0.246, 0.038, 0.036)
  } else {
    const c = i.rovno(0.56, 0.5, 0)
    c.fillStyle = i.f('#ffffff')
    c.beginPath()
    c.ellipse(0, -0.012, 0.034, 0.018, 0, 0, 7)
    c.ellipse(-0.026, -0.036, 0.013, 0.013, 0, 0, 7)
    c.fill()
    c.fillStyle = i.f('#f2982c')
    c.fillRect(-0.05, -0.037, 0.014, 0.007)
  }
  // Lavička.
  i.kvader(kv(0.12, 0.34, 0.8, 0.86, 0.07, 0.09), '#b07a48', undefined, '#c48d58')
  i.kvader(kv(0.12, 0.34, 0.79, 0.805, 0.1, 0.19), '#b07a48')
  zahon(i, 0.88, 0.52, 8)
  zahon(i, 0.62, 0.9, 9)
}

function hodiny(i: Izo, s: Stena, q: Kvader, u: number, v: number, r: number): void {
  const [k] = i.stena(s, q)
  const t = s === 'l' ? 1 : 0.84
  for (const [p, f] of [[r * 1.18, '#8a5a34'], [r, '#fffdf4']] as const) {
    k.fillStyle = p === r && i.noc ? '#ffe9ae' : i.f(f, t)
    k.beginPath()
    k.arc(u, v, p, 0, 7)
    k.fill()
  }
  k.strokeStyle = i.noc ? '#4a3420' : i.f('#3a3040')
  k.lineWidth = r * 0.16
  k.lineCap = 'round'
  k.beginPath()
  k.moveTo(u, v - r * 0.68)
  k.lineTo(u, v)
  k.lineTo(u + r * 0.46, v + r * 0.2)
  k.stroke()
}

function skola(i: Izo): void {
  const q = kv(0.1, 0.86, 0.2, 0.7, 0, 0.62)
  i.tien(q, 0.95)
  chodnik(i, 0.48, 0.78, 1, 0.14)
  i.kvader(q, '#f2c564', undefined, null)
  i.kvader({ ...q, z1: 0.09 }, '#b8a890', i.kamen('#b8a890', 0.08), null)
  for (const x of [0.06, 0.18, 0.52, 0.64]) i.okno('l', q, x, 0.16, 0.085, 0.26)
  for (const x of [0.06, 0.21, 0.36]) i.okno('p', q, x, 0.16, 0.09, 0.26)
  i.sedlova(q, 0.34, '#b04a3c', '#f2c564', 'a', 0.05, 6)
  // Stredná časť so vstupom, hodinami a zvončekom.
  const s = kv(0.37, 0.6, 0.5, 0.76, 0, 0.9)
  i.kvader(s, '#f7d27c', undefined, null)
  i.dvere('l', s, 0.05, 0.13, 0.32, '#3f7d74')
  hodiny(i, 'l', s, 0.115, 0.22, 0.062)
  i.sedlova(s, 0.2, '#b04a3c', '#f7d27c', 'b', 0.035, 4)
  const w = kv(0.43, 0.54, 0.55, 0.66, 1.02, 1.2)
  i.kvader(w, '#fffaf0', undefined, '#fffaf0')
  i.okno('l', w, 0.03, 0.03, 0.05, 0.12, '#fffaf0', true)
  i.ihlan(w, 0.2, '#b04a3c', 0.03)
  i.vlajka(0.12, 0.9, 0, 0.5, '#3f7fd0')
  zahon(i, 0.7, 0.88, 10)
}

function radnica(i: Izo): void {
  const q = kv(0.08, 0.86, 0.16, 0.72, 0, 0.84)
  i.tien(q, 1.3)
  i.kvader(q, '#f4ead6', undefined, null)
  i.kvader({ ...q, z1: 0.36 }, '#dcc9a8', i.kamen('#dac6a2', 0.09), null)
  // Podlubie.
  const [k] = i.stena('l', q)
  for (const x of [0.04, 0.19, 0.49, 0.64]) {
    k.fillStyle = i.noc ? '#c8813a' : i.f('#5d4a58')
    k.beginPath()
    k.roundRect(x, 0.56, 0.1, 0.28, [0.05, 0.05, 0, 0])
    k.fill()
  }
  for (const x of [0.05, 0.2, 0.5, 0.65]) i.okno('l', q, x, 0.16, 0.085, 0.22, '#fffaf0', true)
  for (const x of [0.07, 0.235, 0.4]) (i.okno('p', q, x, 0.16, 0.09, 0.22, '#fffaf0', true), i.okno('p', q, x, 0.57, 0.09, 0.17))
  i.sedlova(q, 0.44, '#4f7f6a', '#f4ead6', 'a', 0.05, 7)
  const v = kv(0.36, 0.6, 0.52, 0.76, 0, 1.52)
  i.kvader(v, '#f8f0df', undefined, '#f8f0df')
  i.kvader({ ...v, z1: 0.36 }, '#dcc9a8', i.kamen('#dac6a2', 0.09), null)
  i.dvere('l', v, 0.05, 0.14, 0.32, '#8a4a34')
  i.okno('l', v, 0.075, 0.72, 0.09, 0.2, '#fffaf0', true)
  i.okno('p', v, 0.075, 0.72, 0.09, 0.2, '#fffaf0', true)
  hodiny(i, 'l', v, 0.12, 0.26, 0.082)
  hodiny(i, 'p', v, 0.12, 0.26, 0.082)
  i.kvader({ ...v, a0: v.a0 - 0.02, a1: v.a1 + 0.02, b0: v.b0 - 0.02, b1: v.b1 + 0.02, z0: 1.52, z1: 1.57 }, '#dcc9a8', undefined, '#e9dcc2')
  i.ihlan({ ...v, z1: 1.57 }, 0.52, '#4f7f6a', 0.02)
  i.vlajka(0.48, 0.64, 2.06, 0.16, '#d8483f')
  zahon(i, 0.14, 0.9, 11)
  zahon(i, 0.78, 0.9, 12)
}

function hrad(i: Izo): void {
  const mur = '#d6cdbf'
  const veza = (a: number, b: number, h: number, r: number, f: string) => {
    i.valec(a, b, 0, h, r, r, mur)
    const k = i.rovno(a, b, 0)
    k.strokeStyle = i.f('#8f8578', 1, 0.5)
    k.lineWidth = 0.006
    for (let z = 0.1; z < h; z += 0.1) (k.beginPath(), k.ellipse(0, -z / 2, r * 0.707, r * 0.354, 0, 0.1, Math.PI - 0.1), k.stroke())
    k.fillStyle = i.noc ? '#ffd47c' : i.f('#4a3f58')
    k.beginPath()
    k.roundRect(-0.03, -h / 2 + 0.05, 0.03, 0.085, [0.015, 0.015, 0, 0])
    k.fill()
    i.valec(a, b, h, h + 0.1, r * 1.16, r * 1.2, mur)
    i.kuzel(a, b, h + 0.1, 0.5, r * 1.22, f)
  }
  const cimburie = (q: Kvader) => {
    for (let n = 0; n < Math.round((q.a1 - q.a0) / 0.09); n++) i.kvader(kv(q.a0 + n * 0.09, q.a0 + n * 0.09 + 0.05, q.b1 - 0.04, q.b1, q.z1, q.z1 + 0.08), mur)
    for (let n = Math.round((q.b1 - q.b0) / 0.09) - 1; n >= 0; n--) i.kvader(kv(q.a1 - 0.04, q.a1, q.b0 + n * 0.09, q.b0 + n * 0.09 + 0.05, q.z1, q.z1 + 0.08), mur)
  }
  i.tien(kv(0.06, 0.94, 0.06, 0.94, 0, 0), 1.3)
  veza(0.14, 0.14, 1.05, 0.12, '#3f6f9f')
  // Palác v strede.
  const p = kv(0.26, 0.66, 0.22, 0.6, 0, 1.3)
  i.kvader(p, mur, i.kamen(mur, 0.1), null)
  for (const x of [0.06, 0.17, 0.28]) (i.okno('l', p, x, 0.2, 0.065, 0.2, '#efe6d6', true), i.okno('p', p, x, 0.2, 0.065, 0.2, '#efe6d6', true))
  i.sedlova(p, 0.5, '#3f6f9f', mur, 'b', 0.04, 7)
  i.vlajka(0.46, 0.6, 1.78, 0.2, '#e0b030')
  veza(0.14, 0.84, 0.9, 0.115, '#c8503a')
  veza(0.84, 0.14, 0.9, 0.115, '#c8503a')
  // Predné hradby s bránou.
  const l = kv(0.14, 0.86, 0.76, 0.84, 0, 0.5)
  const r = kv(0.76, 0.84, 0.14, 0.86, 0, 0.5)
  i.kvader(r, mur, i.kamen(mur, 0.085))
  i.kvader(l, mur, i.kamen(mur, 0.085))
  cimburie({ ...l, a1: 0.8 })
  cimburie({ ...r, b1: 0.8 })
  i.dvere('l', l, 0.28, 0.18, 0.36, '#7a4f33')
  const [k] = i.stena('l', l)
  k.strokeStyle = i.f('#4a3a30', 1, 0.7)
  k.lineWidth = 0.008
  k.beginPath()
  for (const x of [0.32, 0.37, 0.42]) (k.moveTo(x, 0.16), k.lineTo(x, 0.5))
  for (const y of [0.25, 0.34, 0.43]) (k.moveTo(0.28, y), k.lineTo(0.46, y))
  k.stroke()
  veza(0.84, 0.84, 1.0, 0.125, '#3f6f9f')
  i.vlajka(0.84, 0.84, 1.58, 0.16, '#d8483f')
}

const KRESBY: Readonly<Record<Exclude<Druh, 'dom'>, (i: Izo) => void>> = { namestie, drevorubac, pole, rybar, studna, lom, mlyn, trh, park, skola, radnica, hrad }
export function kresliBudovu(i: Izo, b: Budova): void {
  if (b.druh === 'dom') dom(i, b.uroven)
  else KRESBY[b.druh](i)
}
