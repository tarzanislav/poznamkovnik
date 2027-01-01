// SPDX-License-Identifier: MPL-2.0
// Iskry, hviezdičky a konfety nad celou hrou. Jedno plátno, ktoré kreslí, len kým v ňom niečo letí; dotyky prepúšťa.
// Pri obmedzenom pohybe nerobí nič.

import { malyPohyb } from './pohyb'

type Tvar = 'iskra' | 'hviezda' | 'bublina' | 'lupen' | 'konfeta'
interface Castica {
  x: number
  y: number
  vx: number
  vy: number
  tiaz: number
  odpor: number
  velkost: number
  otocenie: number
  tocenie: number
  zije: number
  dlho: number
  farba: string
  tvar: Tvar
}
interface Kruh {
  x: number
  y: number
  od: number
  do: number
  zije: number
  dlho: number
  farba: string
}

export const FARBY_OSLAVY = ['#ffcf4d', '#ff8f86', '#7ecb8f', '#79b8f3', '#c9a2f2', '#ffa95c'] as const
const ZLATE = ['#fff3c4', '#ffd76a', '#ffb52e'] as const

let platno: HTMLCanvasElement | undefined
let k: CanvasRenderingContext2D | null = null
let ostrost = 1
let bezi = 0
let naposledy = 0
let castice: Castica[] = []
let kruhy: Kruh[] = []

/** Obal hry pripojí plátno pri otvorení a pri odchode ho odpojí. */
export function pripojIskry(p: HTMLCanvasElement): () => void {
  platno = p
  k = p.getContext('2d')
  const zmer = () => {
    ostrost = Math.min(2, devicePixelRatio || 1)
    p.width = Math.round(p.clientWidth * ostrost)
    p.height = Math.round(p.clientHeight * ostrost)
  }
  const strazca = new ResizeObserver(zmer)
  strazca.observe(p)
  zmer()
  return () => {
    strazca.disconnect()
    cancelAnimationFrame(bezi)
    bezi = 0
    castice = []
    kruhy = []
    platno = undefined
    k = null
  }
}

/** Kto odíde na inú obrazovku, konfety za ním neletia. */
export function zhasni(): void {
  castice = []
  kruhy = []
}

function spusti(): void {
  if (bezi || !platno) return
  naposledy = performance.now()
  bezi = requestAnimationFrame(snimka)
}

function hviezda(c: CanvasRenderingContext2D, r: number): void {
  c.beginPath()
  for (let i = 0; i < 10; i++) {
    const u = (i * Math.PI) / 5 - Math.PI / 2
    const d = i % 2 ? r * 0.46 : r
    c.lineTo(Math.cos(u) * d, Math.sin(u) * d)
  }
  c.closePath()
  c.fill()
}

function snimka(teraz: number): void {
  if (!k || !platno) return void (bezi = 0)
  const dt = Math.min(0.04, (teraz - naposledy) / 1000)
  naposledy = teraz
  k.setTransform(ostrost, 0, 0, ostrost, 0, 0)
  k.clearRect(0, 0, platno.clientWidth, platno.clientHeight)
  kruhy = kruhy.filter((o) => (o.zije += dt) < o.dlho)
  for (const o of kruhy) {
    const p = o.zije / o.dlho
    const von = 1 - (1 - p) ** 3
    k.globalAlpha = (1 - p) * 0.75
    k.lineWidth = 5 * (1 - p) + 0.5
    k.strokeStyle = o.farba
    k.beginPath()
    k.arc(o.x, o.y, Math.max(0, o.od + (o.do - o.od) * von), 0, 7)
    k.stroke()
  }
  castice = castice.filter((c) => (c.zije += dt) < c.dlho && c.y < platno!.clientHeight + 40)
  for (const c of castice) {
    if (c.zije < 0) continue
    const brzda = Math.exp(-c.odpor * dt)
    c.vx *= brzda
    c.vy = c.vy * brzda + c.tiaz * dt
    c.x += c.vx * dt
    c.y += c.vy * dt
    c.otocenie += c.tocenie * dt
    const p = c.zije / c.dlho
    k.globalAlpha = p > 0.65 ? (1 - p) / 0.35 : 1
    k.fillStyle = c.farba
    k.save()
    k.translate(c.x, c.y)
    if (c.tvar === 'konfeta' || c.tvar === 'lupen') {
      k.rotate(c.otocenie)
      // Papierik sa vo vzduchu prevracia, preto sa zužuje a rozširuje.
      k.scale(1, Math.cos(c.otocenie * 2.3 + c.velkost))
      if (c.tvar === 'lupen') {
        k.beginPath()
        k.ellipse(0, 0, c.velkost, c.velkost * 0.55, 0, 0, 7)
        k.fill()
      } else k.fillRect(-c.velkost / 2, -c.velkost * 0.32, c.velkost, c.velkost * 0.64)
    } else if (c.tvar === 'hviezda') {
      k.rotate(c.otocenie)
      hviezda(k, c.velkost * (1 - p * 0.5))
    } else if (c.tvar === 'bublina') {
      k.beginPath()
      k.arc(0, 0, c.velkost * (1 - p * 0.6), 0, 7)
      k.fill()
    } else {
      // Iskra je čiarka v smere letu.
      const d = Math.hypot(c.vx, c.vy) || 1
      const dlzka = Math.min(16, 3 + d * 0.035) * (1 - p * 0.6)
      k.lineCap = 'round'
      k.lineWidth = c.velkost * (1 - p * 0.7)
      k.strokeStyle = c.farba
      k.beginPath()
      k.moveTo(0, 0)
      k.lineTo((-c.vx / d) * dlzka, (-c.vy / d) * dlzka)
      k.stroke()
    }
    k.restore()
  }
  k.globalAlpha = 1
  if (castice.length + kruhy.length > 0) bezi = requestAnimationFrame(snimka)
  else {
    bezi = 0
    k.clearRect(0, 0, platno.clientWidth, platno.clientHeight)
  }
}

const medzi = (a: number, b: number) => a + Math.random() * (b - a)

/** Body sú v súradniciach okna (clientX, clientY). */
export function vybuch(x: number, y: number, { farby = ZLATE as readonly string[], pocet = 14, sila = 190, tvar = 'iskra' as Tvar, velkost = 3, kruh = true } = {}): void {
  if (malyPohyb() || !platno) return
  const o = platno.getBoundingClientRect()
  for (let i = 0; i < pocet; i++) {
    const u = (i / pocet) * Math.PI * 2 + medzi(-0.25, 0.25)
    const s = sila * medzi(0.45, 1.1)
    castice.push({ x: x - o.left, y: y - o.top, vx: Math.cos(u) * s, vy: Math.sin(u) * s, tiaz: tvar === 'iskra' ? 160 : 260, odpor: 2.6, velkost: velkost * medzi(0.7, 1.3), otocenie: medzi(0, 6), tocenie: medzi(-7, 7), zije: 0, dlho: medzi(0.35, 0.75), farba: farby[i % farby.length]!, tvar: tvar === 'iskra' && i % 4 === 0 ? 'hviezda' : tvar })
  }
  if (kruh) kruhy.push({ x: x - o.left, y: y - o.top, od: 6, do: sila * 0.24, zije: 0, dlho: 0.42, farba: farby[0]! })
  spusti()
}
/** Iskry zo stredu prvku. */
export function vybuchZ(prvok: Element | null | undefined, volby?: Parameters<typeof vybuch>[2]): void {
  if (!prvok) return
  const r = prvok.getBoundingClientRect()
  vybuch(r.left + r.width / 2, r.top + r.height / 2, volby)
}

/** Oslava: dva výstrely zo strán a jemný dážď zhora. */
export function konfety(farby: readonly string[] = FARBY_OSLAVY): void {
  if (malyPohyb() || !platno) return
  const [w, h] = [platno.clientWidth, platno.clientHeight]
  const nova = (x: number, y: number, vx: number, vy: number, zije: number) =>
    castice.push({ x, y, vx, vy, tiaz: 420, odpor: 1.5, velkost: medzi(7, 13), otocenie: medzi(0, 6), tocenie: medzi(-6, 6), zije, dlho: medzi(2.2, 3.6), farba: farby[Math.floor(Math.random() * farby.length)]!, tvar: Math.random() < 0.3 ? 'lupen' : 'konfeta' })
  const n = Math.round(Math.min(90, w / 7))
  for (let i = 0; i < n; i++) {
    const strana = i % 2
    nova(strana ? w + 6 : -6, h * 0.62, (strana ? -1 : 1) * medzi(260, 900), -medzi(420, 980), -medzi(0, 0.18))
  }
  for (let i = 0; i < n; i++) nova(medzi(0, w), -20, medzi(-60, 60), medzi(40, 160), -medzi(0.2, 1.5))
  spusti()
}
