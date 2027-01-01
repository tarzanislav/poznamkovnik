// SPDX-License-Identifier: MPL-2.0
// Kresba výjavov hry Čo sem nepatrí: pozadie miestnosti alebo krajiny a veci z logika.ts na ňom. Nehybné sa kreslí raz.

import { nahodaZo } from '../nahoda'
import { kopovity } from './krajina'
import { type Miestnost, SIRKA_VYJAVU as W, type VecVyjavu, VYSKA_VYJAVU as H, type Vyjav } from './logika'
import { vec } from './predmety'
import { strom } from './stavby'
import { Stetec, sv } from './stetec'

const nebo = (s: Stetec, ...f: string[]) => s.obd(0, 0, W, 270, s.dole(0, 260, ...f))
function slnko(s: Stetec, x: number, y: number, f = '255 246 206'): void {
  const g = s.c.createRadialGradient(x, y, 0, x, y, 190)
  g.addColorStop(0, `rgb(${f} / 0.95)`)
  g.addColorStop(0.12, `rgb(${f} / 0.5)`)
  g.addColorStop(1, `rgb(${f} / 0)`)
  s.obd(x - 190, y - 190, 380, 380, g).oval(x, y, 17, 17, '#fffbe6')
}
function oblaky(s: Stetec, ...kde: readonly (readonly [number, number, number])[]): void {
  kde.forEach(([x, y, k], j) => s.sk(x, y, () => kopovity(s, nahodaZo(j + 9), 1), k))
}
function kopec(s: Stetec, y: number, v: number, f: string, z: number): void {
  let d = `M0 ${H}`
  for (let x = 0; x <= W; x += 8) d += `L${x} ${y - (Math.sin(x * 0.011 + z) * 0.6 + Math.sin(x * 0.027 + z * 2) * 0.4) * v}`
  s.tvar(`${d}L${W} ${H}Z`, s.dole(y - v, y + 60, sv(f, 0.18), f))
}
function trava(s: Stetec, y: number, f: string, kvety = true): void {
  s.obd(0, y, W, H - y, s.dole(y, H, sv(f, 0.2), f, sv(f, -0.24)))
  const r = nahodaZo(31)
  for (let i = 0; i < 190; i++) {
    const [x, q] = [r() * W, y + 6 + r() ** 0.8 * (H - y - 8)]
    const k = 0.6 + ((q - y) / (H - y)) * 0.8
    s.ciara(`M${x} ${q}l${-2 * k} ${-5 * k}M${x} ${q}v${-6.5 * k}M${x} ${q}l${2.3 * k} ${-4.6 * k}`, sv(f, r() > 0.5 ? 0.26 : -0.22), 1.1 * k)
    if (kvety && i % 9 === 0) s.oval(x + 1, q - 7 * k, 2 * k, 2 * k, ['#fff6e0', '#f0a0b4', '#ffd75e'][i % 3]!)
  }
}
/** Cesta alebo dvor, ktorý sa dopredu rozširuje. */
const dvor = (s: Stetec, x: number, y: number, s1: number, s2: number, f: string) => s.tvar(`M${x - s1} ${y}C${x - s1 * 1.4} ${y + 60} ${x - s2} ${H - 60} ${x - s2} ${H}H${x + s2}C${x + s2} ${H - 60} ${x + s1 * 1.4} ${y + 60} ${x + s1} ${y}Z`, s.dole(y, H, sv(f, 0.24), f))
function dlazba(s: Stetec, y: number, f: string, kamen = 1): void {
  s.obd(0, y, W, H - y, sv(f, -0.3))
  const r = nahodaZo(17)
  let [py, rad] = [y, 0]
  while (py < H) {
    const k = 0.45 + ((py - y) / (H - y)) * 1.05
    const [v, sir] = [9 * k * kamen, 21 * k * kamen]
    for (let x = -sir + (rad % 2 ? sir / 2 : 0); x < W; x += sir) s.obd(x + 0.7 * k, py + 0.6 * k, sir - 1.4 * k, v - 1.2 * k, sv(f, (r() - 0.5) * 0.26 + 0.06), 2.6 * k)
    py += v
    rad++
  }
  s.obd(0, y, W, 60, s.dole(y, y + 60, 'rgb(255 244 214 / 0.3)', 'rgb(255 244 214 / 0)')).obd(0, H - 70, W, 70, s.dole(H - 70, H, 'rgb(40 30 60 / 0)', 'rgb(40 30 60 / 0.24)'))
}
const okno = (s: Stetec, x: number, y: number, w: number, h: number, vonku: () => void, ram = '#fdf6e6') => {
  s.obd(x - 7, y - 7, w + 14, h + 14, sv(ram, -0.3), 3).obd(x - 6, y - 7, w + 12, h + 12, ram, 3)
  s.c.save()
  s.c.beginPath()
  s.c.rect(x, y, w, h)
  s.c.clip()
  vonku()
  s.c.restore()
  s.obd(x + w / 2 - 2, y, 4, h, ram).obd(x, y + h * 0.36, w, 4, ram).obd(x - 10, y + h + 6, w + 20, 8, s.dole(y + h + 6, y + h + 14, sv(ram, 0.2), sv(ram, -0.25)), 2)
}
const luc = (s: Stetec, d: string) => s.tvar(d, s.dole(40, 420, 'rgb(255 244 200 / 0.42)', 'rgb(255 244 200 / 0)'))
function podlaha(s: Stetec, y: number, f: string): void {
  s.obd(0, y, W, H - y, s.dole(y, H, sv(f, -0.1), sv(f, 0.12)))
  const r = nahodaZo(5)
  for (let i = -16; i < 17; i++) {
    const [a, b] = [W / 2 + i * 26, W / 2 + i * 58]
    s.tvar(`M${a} ${y}L${b} ${H}H${b + 58}L${a + 26} ${y}Z`, sv(f, (r() - 0.5) * 0.2)).ciara(`M${a} ${y}L${b} ${H}`, sv(f, -0.4), 1.2)
  }
  s.obd(0, y, W, 24, s.dole(y, y + 24, 'rgb(40 24 30 / 0.4)', 'rgb(40 24 30 / 0)'))
}

const POZADIE: Readonly<Record<Miestnost, (s: Stetec) => void>> = {
  hradisko: (s) => {
    nebo(s, '#58b0e4', '#b4e0f0', '#f4f2d8')
    slnko(s, 110, 62)
    oblaky(s, [250, 78, 0.9], [470, 56, 0.72], [590, 112, 0.6])
    kopec(s, 210, 26, '#9cc0c8', 1)
    kopec(s, 226, 18, '#8cbc84', 3)
    trava(s, 244, '#8cbf54')
    for (const [x, v, d] of [[20, 96, 1], [214, 88, 2], [402, 84, 3], [628, 104, 4]] as const) s.sk(x, 256, () => strom(s, 0, v, ['#8cc454', '#a8d05c', '#f4bccc', '#7cb84c'][d - 1]!, d))
    dvor(s, 300, 258, 40, 210, '#d9bd88')
  },
  trh: (s) => {
    nebo(s, '#4f9cd8', '#a4d4ec', '#fdeec4')
    slnko(s, 540, 50)
    oblaky(s, [110, 62, 0.9], [330, 44, 0.66])
    kopec(s, 200, 20, '#9cb8a8', 2)
    dlazba(s, 216, '#c9b394')
  },
  trieda: (s) => {
    s.obd(0, 0, W, 300, s.dole(0, 300, '#f6e6bc', '#ecd29c')).obd(0, 216, W, 84, s.dole(216, 300, '#a8c0a0', '#84a080')).obd(0, 212, W, 6, '#6f8a6c')
    for (let i = 0; i < 5; i++) s.obd(i * 150 - 10, 0, 22, 26, s.bok(i * 150 - 10, i * 150 + 12, '#a8764a', '#6d4828'))
    s.obd(0, 20, W, 14, s.dole(20, 34, '#b98552', '#7a5230'))
    okno(s, 450, 62, 92, 118, () => (s.obd(440, 50, 120, 140, s.dole(50, 190, '#8cc8ec', '#f4f2d8')), s.sk(480, 186, () => strom(s, 0, 96, '#8cc454', 2)), s.sk(530, 190, () => strom(s, 0, 74, '#a8d05c', 3))))
    podlaha(s, 292, '#b98552')
    luc(s, 'M450 66H542L430 440H240Z')
    s.obd(584, 90, 44, 210, '#8a5f3c', 2).obd(588, 94, 36, 96, '#4f2f18').obd(588, 196, 36, 100, s.bok(588, 624, '#b07a4a', '#7a4f2c'), 1)
    for (let j = 0; j < 3; j++) for (let i = 0; i < 6; i++) s.obd(590 + i * 5.6, 100 + j * 31, 4.8, 24, ['#a8352c', '#35628f', '#c98a3e', '#4f7f56', '#6d4a7a'][(i + j) % 5]!, 0.5)
  },
  dedina: (s) => {
    nebo(s, '#5a9ed8', '#bcdcec', '#fdeac0')
    slnko(s, 86, 54)
    oblaky(s, [226, 70, 0.9], [610, 90, 0.62], [380, 46, 0.5])
    kopec(s, 186, 30, '#94b4b4', 1.4)
    kopec(s, 214, 16, '#84b070', 4)
    // násyp železnice
    s.tvar(`M150 222L200 206H640V230H150Z`, s.dole(206, 230, '#a8946c', '#7f9a52')).ciara('M192 207H640', '#5f5a5c', 2)
    for (let i = 0; i < 45; i++) s.obd(196 + i * 10, 207, 5, 2.4, '#6d4828')
    trava(s, 226, '#94c058')
    dvor(s, 330, 262, 22, 240, '#dcc090')
  },
  ulica: (s) => {
    nebo(s, '#5c9cd8', '#b8d8ec', '#fbe4b4')
    slnko(s, 480, 48, '255 240 196')
    oblaky(s, [90, 50, 0.8], [330, 56, 0.66])
    s.obd(0, 268, W, 24, s.dole(268, 292, '#e0d2b8', '#c4b498')).obd(0, 290, W, 5, '#9a8c78')
    dlazba(s, 295, '#a89c94', 0.9)
    for (const y of [338, 346]) s.obd(0, y, W, 2.4, '#5f6470').obd(0, y - 0.8, W, 0.9, '#dfe6ec')
    s.ciara('M0 222H640', 'rgb(60 66 80 / 0.7)', 1.2)
  },
  obyvacka: (s) => {
    s.obd(0, 0, W, 316, s.dole(0, 316, '#f4e2b4', '#e6c684'))
    for (let j = 0; j < 6; j++) for (let i = 0; i < 13; i++) {
      const [x, y] = [i * 52 + (j % 2 ? 26 : 0), j * 52 + 20]
      s.oval(x, y, 15, 15, 'rgb(226 140 62 / 0.42)').oval(x, y, 9.5, 9.5, 'rgb(250 226 168 / 0.9)').oval(x, y, 4.5, 4.5, 'rgb(168 92 46 / 0.55)')
    }
    okno(s, 350, 44, 176, 128, () => {
      s.obd(340, 30, 200, 150, s.dole(30, 180, '#8cc0e4', '#f4e8cc'))
      s.sk(392, 196, () => vec('panelak').k(s), 0.8)
      s.sk(486, 190, () => vec('panelak').k(s), 0.62)
      for (const x of [356, 440, 520]) s.sk(x, 182, () => strom(s, 0, 42, '#7fb04a', 2))
    }, '#ffffff')
    for (const [x, o] of [[336, 1], [540, -1]] as const) s.sk(x, 30, () => s.tvar('M-16 0H34C30 60 14 110 4 170H-16Z', s.bok(-16, 34, '#e8884a', '#c05f2c', '#e8884a')).ciara('M-6 4C-6 60-8 120-10 168M6 4C6 60 2 110-2 168M18 4C16 50 10 100 4 150', 'rgb(120 50 20 / 0.4)', 1.6), o)
    s.obd(318, 24, 240, 7, s.dole(24, 31, '#c9935a', '#7a4f26'), 3.5)
    podlaha(s, 308, '#a8743f')
    s.oval(330, 398, 290, 42, '#a8402f').oval(330, 397, 278, 37, '#d8693c').oval(330, 397, 236, 29, '#f0b45a').oval(330, 397, 196, 22, '#c85034').oval(330, 397, 120, 13, '#f4d08a')
    luc(s, 'M352 48H520L470 440H170Z')
  },
}

const poradie = (v: Vyjav): readonly VecVyjavu[] => [...v.veci].sort((a, b) => (a.z ?? a.y ?? 0) - (b.z ?? b.y ?? 0))

export function kresliNehybne(c: CanvasRenderingContext2D, v: Vyjav): void {
  const s = new Stetec(c)
  POZADIE[v.id](s)
  for (const x of poradie(v)) s.sk(x.x, x.y ?? 0, () => vec(x.vec).k(s), x.otoc ? -(x.k ?? 1) : (x.k ?? 1), x.k ?? 1)
  s.obd(0, 0, W, H, s.bok(0, W, 'rgb(255 240 200 / 0.1)', 'rgb(255 240 200 / 0)', 'rgb(40 30 80 / 0.1)'))
}
export function kresliHybne(c: CanvasRenderingContext2D, v: Vyjav, t: number): void {
  const s = new Stetec(c)
  for (const x of v.veci) {
    const q = vec(x.vec)
    if (q.z) s.sk(x.x, x.y ?? 0, () => q.z!(s, t), x.otoc ? -(x.k ?? 1) : (x.k ?? 1), x.k ?? 1)
  }
}
export function kresliNajdene(c: CanvasRenderingContext2D, x: VecVyjavu, od: number): void {
  const s = new Stetec(c)
  const q = vec(x.vec)
  const k = x.k ?? 1
  const [y, rx, ry] = [(x.y ?? 0) - (q.h * k) / 2, Math.min((q.w * k) / 2 + 12, 130), Math.min((q.h * k) / 2 + 12, 130)]
  const a = Math.min(1, od / 0.45)
  c.save()
  c.lineCap = 'round'
  for (const [f, w] of [['rgb(60 30 10 / 0.45)', 8], ['#ffc93d', 5], ['#fff6cc', 1.8]] as const) {
    c.strokeStyle = f
    c.lineWidth = w
    c.beginPath()
    c.ellipse(x.x, y, rx, ry, -0.08, -2, -2 + a * 6.2)
    c.stroke()
  }
  c.restore()
  if (a >= 1) s.sk(x.x + rx * 0.72, y - ry * 0.74, () => s.oval(0, 1.5, 12, 12, 'rgb(30 20 50 / 0.35)').oval(0, 0, 12, 12, s.stred(0, 0, 13, '#8fe0a8', '#2f9e62', '#1c6b40')).kruznica(0, 0, 12, '#ffffff', 2).ciara('M-5 .5-1.500 4.500 5.500-4', '#ffffff', 3))
}
/** Najvrchnejšia vec pod prstom. */
export const podPrstom = (v: Vyjav, x: number, y: number): VecVyjavu | undefined =>
  poradie(v).toReversed().find((q) => {
    const [d, k] = [vec(q.vec), q.k ?? 1]
    const [w, h] = [Math.max(44, d.w * k), Math.max(44, d.h * k)]
    return Math.abs(x - q.x) < w / 2 && y < (q.y ?? 0) + 6 && y > (q.y ?? 0) - h
  })
