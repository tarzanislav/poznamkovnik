// SPDX-License-Identifier: MPL-2.0
// Pôdorys: tá istá izba nakreslená zhora ako nákres. Čiary nájde v rozdieloch výšok nábytku, preto má každá vec svoj
// skutočný tvar; k väčším kusom pripíše rozmery v centimetroch.

import { natoc, vypln } from './kresli'
import { type Izba, podorys, VELKOSTI } from './logika'
import { tvar } from './tvary'
import { FARBY, VECI } from './veci'

const CIARA = '#3a3c52'
const PAPIER = '#fffaf0'
const STENA = 12

/** `nadpis` a rozmery sa píšu len na veľký obrázok; malý náhľad ostane bez textu. */
export function nakresliPodorys(izba: Izba, w: number, h: number, nadpis?: string): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const k = c.getContext('2d')!
  const { a: A, b: B } = VELKOSTI[izba.velkost]
  k.fillStyle = PAPIER
  k.fillRect(0, 0, w, h)
  const [okraj, hore] = nadpis ? [w * 0.085, h * 0.135] : [w * 0.05, h * 0.05]
  const R = Math.min((w - 2 * okraj) / (A + 2 * STENA), (h - hore - okraj) / (B + 2 * STENA))
  const [x0, y0] = [Math.round((w - A * R) / 2), Math.round(hore + (h - hore - okraj - B * R) / 2)]
  const jed = Math.min(w, h) / 1000
  const [W, H] = [Math.round(A * R), Math.round(B * R)]

  // Podlaha so štvorcovou sieťou po pol metri.
  k.fillStyle = '#fffdf8'
  k.fillRect(x0, y0, W, H)
  k.strokeStyle = 'rgb(86 120 170 / 0.16)'
  k.lineWidth = Math.max(1, 1.4 * jed)
  k.beginPath()
  for (let a = 50; a < A; a += 50) (k.moveTo(x0 + a * R, y0), k.lineTo(x0 + a * R, y0 + H))
  for (let b = 50; b < B; b += 50) (k.moveTo(x0, y0 + b * R), k.lineTo(x0 + W, y0 + b * R))
  k.stroke()

  // Nábytok zhora: najvyšší bod nad každým miestom a číslo kusa, ktorému patrí.
  const vyska = new Float32Array(W * H).fill(-1)
  const kto = new Uint8Array(W * H)
  const poradie = izba.kusy.map((q, i) => [q, i] as const).sort(([p], [q]) => Number(VECI[q.id].kde === 'koberec') - Number(VECI[p.id].kde === 'koberec'))
  const pred = new Float32Array(W * H)
  for (const [q, i] of poradie) {
    const v = VECI[q.id]
    if (v.kde === 'stena' && v.r[1] < 15) continue
    const s = tvar(q.id, q.f)
    const { b } = natoc(s, q.r, v.r[0], v.r[1])
    const N = b.length / 3
    const [X, Y, Z] = [new Float32Array(N), new Float32Array(N), new Float32Array(N)]
    for (let j = 0; j < N; j++) ((X[j] = (q.a + b[j * 3]!) * R), (Y[j] = (q.b + b[j * 3 + 1]!) * R), (Z[j] = b[j * 3 + 2]! + q.z))
    pred.set(vyska)
    vypln(X, Y, Z, s.t, undefined, W, H, vyska)
    for (let o = 0; o < vyska.length; o++) if (vyska[o] !== pred[o]) kto[o] = i + 1
  }
  const farby = izba.kusy.map((q) => {
    const f = VECI[q.id].s === 'rastliny' ? ([120, 166, 112] as const) : FARBY[q.f].f
    const t = VECI[q.id].kde === 'koberec' ? 0.7 : 0.5
    return f.map((x) => x + (255 - x) * t)
  })
  const d = new ImageData(W, H)
  const o = new Uint32Array(d.data.buffer)
  const r = Math.max(1, Math.round(R * 0.5))
  // Šikmá plocha nie je hrana: čím hrubší je nákres, tým väčší rozdiel výšok medzi bodmi je v poriadku.
  const [prahS, prahO] = [0.7 + (2.5 * r) / R, (0.8 * r) / R]
  const na = (x: number, y: number) => Math.min(H - 1, Math.max(0, y)) * W + Math.min(W - 1, Math.max(0, x))
  for (let y = 0, i = 0; y < H; y++) {
    for (let x = 0; x < W; x++, i++) {
      const n = kto[i]!
      const z = vyska[i]!
      const [p, q, s, t] = [na(x - r, y), na(x + r, y), na(x, y - r), na(x, y + r)]
      const skok = Math.max(Math.abs(vyska[p]! - z), Math.abs(vyska[q]! - z), Math.abs(vyska[s]! - z), Math.abs(vyska[t]! - z))
      const hrana = kto[p] !== n || kto[q] !== n || kto[s] !== n || kto[t] !== n
      const ohyb = Math.abs(vyska[p]! + vyska[q]! - 2 * z) + Math.abs(vyska[s]! + vyska[t]! - 2 * z)
      const ciara = hrana ? 0.95 : Math.min(0.7, Math.max(0, skok - prahS) * 0.3 + Math.max(0, ohyb - prahO) * 0.3)
      if (!n && ciara < 0.05) continue
      const f = n ? farby[n - 1]! : [255, 253, 248]
      // Svetlo zľava zhora aj na nákrese: sklon k nemu je svetlejší.
      const sv = n ? Math.max(0.86, Math.min(1.08, 1 + ((z - vyska[p]!) + (z - vyska[s]!)) * 0.02)) : 1
      const m = (j: number, c0: number) => Math.min(255, Math.round(f[j]! * sv * (1 - ciara) + c0 * ciara))
      o[i] = (0xff000000 | (m(2, 82) << 16) | (m(1, 60) << 8) | m(0, 58)) >>> 0
    }
  }
  const plocha = document.createElement('canvas')
  plocha.width = W
  plocha.height = H
  plocha.getContext('2d')!.putImageData(d, 0, 0)
  k.save()
  k.shadowColor = 'rgb(60 50 80 / 0.28)'
  k.shadowBlur = 9 * jed
  k.shadowOffsetX = 3 * jed
  k.shadowOffsetY = 4 * jed
  k.drawImage(plocha, x0, y0)
  k.restore()

  // Steny okolo; vpredu sú len naznačené, lebo ich v izbe nevidno.
  const S = STENA * R
  k.fillStyle = CIARA
  k.fillRect(x0 - S, y0 - S, W + S, S)
  k.fillRect(x0 - S, y0 - S, S, H + S)
  k.strokeStyle = CIARA
  k.lineWidth = Math.max(1.2, 3 * jed)
  k.setLineDash([14 * jed, 10 * jed])
  k.strokeRect(x0 - S, y0 - S, W + S, H + S)
  k.setLineDash([])
  // Okná a dvere v stene.
  for (const q of izba.kusy) {
    const v = VECI[q.id]
    if (!v.sklo && q.id !== 'dvere') continue
    k.save()
    k.translate(x0, y0)
    if (q.r === 1) k.transform(0, 1, 1, 0, 0, 0)
    const [u, sir] = [(q.r ? q.b : q.a) * R, v.r[0] * R]
    k.fillStyle = PAPIER
    k.fillRect(u, -S, sir, S)
    k.strokeStyle = CIARA
    k.lineWidth = Math.max(1, 2.4 * jed)
    if (v.sklo) {
      k.fillStyle = '#cfe6f2'
      k.fillRect(u, -S * 0.68, sir, S * 0.36)
      k.strokeRect(u, -S, sir, S)
      k.strokeRect(u, -S * 0.68, sir, S * 0.36)
    } else {
      // Krídlo dverí otvorené dnu a oblúk, ktorý opíše.
      k.beginPath()
      k.moveTo(u, 0)
      k.lineTo(u, sir)
      k.arc(u, 0, sir, Math.PI / 2, 0, true)
      k.stroke()
    }
    k.restore()
  }
  if (!nadpis) return c

  // ── rozmery ──
  const pismo = getComputedStyle(document.body).fontFamily || 'sans-serif'
  const text = (s: string, x: number, y: number, vel: number, tucne: number, otocene = false) => {
    k.save()
    k.translate(x, y)
    if (otocene) k.rotate(-Math.PI / 2)
    k.font = `${tucne} ${Math.round(vel)}px ${pismo}`
    k.textAlign = 'center'
    k.textBaseline = 'middle'
    k.fillStyle = CIARA
    k.fillText(s, 0, 0)
    k.restore()
  }
  const kota = (xa: number, ya: number, xb: number, yb: number, s: string) => {
    k.strokeStyle = CIARA
    k.lineWidth = 2 * jed
    const [dx, dy] = xa === xb ? [9 * jed, 0] : [0, 9 * jed]
    k.beginPath()
    k.moveTo(xa, ya)
    k.lineTo(xb, yb)
    for (const [x, y] of [[xa, ya], [xb, yb]] as const) (k.moveTo(x - dx, y - dy), k.lineTo(x + dx, y + dy))
    k.stroke()
    const [mx, my] = [(xa + xb) / 2, (ya + yb) / 2]
    k.fillStyle = PAPIER
    if (xa === xb) k.fillRect(mx - 14 * jed, my - 62 * jed, 28 * jed, 124 * jed)
    else k.fillRect(mx - 62 * jed, my - 14 * jed, 124 * jed, 28 * jed)
    text(s, mx, my, 27 * jed, 640, xa === xb)
  }
  kota(x0, y0 - S - 30 * jed, x0 + W, y0 - S - 30 * jed, `${A} cm`)
  kota(x0 - S - 30 * jed, y0, x0 - S - 30 * jed, y0 + H, `${B} cm`)
  text(nadpis, w / 2, hore * 0.36, 44 * jed, 720)
  const hotove: (readonly [number, number, number, number])[] = []
  const vel = 21 * jed
  k.font = `640 ${Math.round(vel)}px ${pismo}`
  for (const q of [...izba.kusy].sort((p, r) => VECI[r.id].r[0] * VECI[r.id].r[1] - VECI[p.id].r[0] * VECI[p.id].r[1])) {
    const v = VECI[q.id]
    if (v.kde === 'stena' || v.kde === 'male' || v.r[0] * v.r[1] < 1600) continue
    const [sa, sb] = podorys(q)
    const s = `${sa} × ${sb}`
    const [tw, th] = [k.measureText(s).width + 16 * jed, vel * 1.5]
    // Koberec má rozmer pri okraji, aby ho neskryl stôl.
    const [X, Y] = [x0 + (q.a + sa / 2) * R, y0 + (v.kde === 'koberec' ? q.b + sb - 11 : q.b + sb / 2) * R]
    // Rozmer musí mať na čom ležať; úzky a dlhý kus ho má pozdĺž.
    const zvislo = sa * R < tw * 1.1
    if (zvislo && sb * R < tw * 1.1) continue
    const [lw, lh] = zvislo ? [th, tw] : [tw, th]
    const m = [X - lw / 2, Y - lh / 2, X + lw / 2, Y + lh / 2] as const
    if (hotove.some((n) => m[0] < n[2] && n[0] < m[2] && m[1] < n[3] && n[1] < m[3])) continue
    hotove.push(m)
    k.fillStyle = '#fffdf8'
    k.beginPath()
    k.roundRect(m[0], m[1], lw, lh, th / 2)
    k.fill()
    k.strokeStyle = 'rgb(58 60 82 / 0.3)'
    k.lineWidth = 1.2 * jed
    k.stroke()
    text(s, X, Y + 1, vel, 640, zvislo)
  }
  return c
}
