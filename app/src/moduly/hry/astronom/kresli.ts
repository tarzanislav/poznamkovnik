// SPDX-License-Identifier: MPL-2.0
// Kresba planét a Mesiaca na plátno. Povrch je zjednodušený, farby a znaky (pásy, škvrna, prstenec, čiapočky) sú pravdivé.

import { nahodaZo } from '../nahoda'
import { nacitajObrazok, obrazokHry } from '../obrazky'
import { zmenseny } from '../zmensi'
import { cos, type Planeta } from './obloha'

type Teleso = Planeta | 'slnko' | 'mesiac'
/** Svetlá, základná a tieňová farba. */
export const FARBY: Readonly<Record<Teleso, readonly [string, string, string]>> = {
  slnko: ['#fff6c8', '#ffd24a', '#ff9a1f'],
  merkur: ['#d9d2c8', '#a79f95', '#5f5850'],
  venusa: ['#fff1cf', '#e8c37a', '#9a6a2c'],
  zem: ['#9fd8ff', '#2f7fd0', '#103a70'],
  mars: ['#ffc09a', '#d8683c', '#7a2c18'],
  jupiter: ['#fff0da', '#dcb48a', '#7d5636'],
  saturn: ['#fff3cf', '#e6c98c', '#8d6d38'],
  uran: ['#e2fbfb', '#9adfe2', '#3f8f9c'],
  neptun: ['#b5d3ff', '#3f6fe0', '#16307f'],
  mesiac: ['#fbf8ee', '#d8d4c6', '#8f8b80'],
}

// ── Maľované telesá (hra-vesmir-….webp). Použijú sa, až keď sú všetky, aby sa na jednej obrazovke nemiešali s kreslenými. ──
const MALBY = new Map<Teleso | 'kometa' | 'dalekohlad' | 'obloha', HTMLImageElement>()
const PLATNA = new Set<() => void>()
/** Polomer gule k šírke obrázka; Saturn má v obrázku aj prstenec. */
const podiel = (p: Teleso) => (p === 'saturn' ? 0.304 : 0.485)
let nacitava = false
function nacitajMalby(): void {
  if (nacitava) return
  nacitava = true
  const mena = [...(Object.keys(FARBY) as Teleso[]), 'kometa', 'dalekohlad', 'obloha'] as const
  void Promise.all(mena.map(async (m) => [m, await nacitajObrazok(obrazokHry(m === 'obloha' ? m : `vesmir-${m}`))] as const)).then((o) => {
    if (o.some(([, v]) => !v)) return
    for (const [m, v] of o) MALBY.set(m, v!)
    for (const p of PLATNA) p()
  })
}
const mierka = (c: CanvasRenderingContext2D) => Math.hypot(c.getTransform().a, c.getTransform().b)
/** Najväčší polomer, pri ktorom obrázok ešte netreba zväčšovať. */
export const najviac = (c: CanvasRenderingContext2D, p: Teleso): number => {
  const m = MALBY.get(p)
  return m ? (m.naturalWidth * podiel(p)) / mierka(c) : Infinity
}
/** Kométa, ďalekohľad alebo obloha; `false`, kým nie sú načítané. */
export function kresliMalbu(c: CanvasRenderingContext2D, co: 'kometa' | 'dalekohlad', x: number, y: number, sirka: number): boolean {
  const m = MALBY.get(co)
  if (!m) return false
  c.drawImage(zmenseny(m, sirka * mierka(c)), x - sirka / 2, y - sirka / 2, sirka, sirka)
  return true
}
/** Maľovaná obloha cez celé plátno, kopce ostanú dole. */
export function kresliOblohu(c: CanvasRenderingContext2D, w: number, h: number): boolean {
  const m = MALBY.get('obloha')
  if (!m) return false
  const k = Math.max(w / m.naturalWidth, h / m.naturalHeight)
  c.drawImage(m, (w - m.naturalWidth * k) / 2, h - m.naturalHeight * k, m.naturalWidth * k, m.naturalHeight * k)
  return true
}
function gula(c: CanvasRenderingContext2D, p: Teleso, r: number): boolean {
  const m = MALBY.get(p)
  if (!m) return false
  const s = r / podiel(p)
  c.drawImage(zmenseny(m, s * mierka(c)), -s / 2, -s / 2, s, s)
  return true
}

const kruhD = (c: CanvasRenderingContext2D, x: number, y: number, r: number) => (c.beginPath(), c.arc(x, y, Math.max(0, r), 0, 7))

function povrch(c: CanvasRenderingContext2D, p: Teleso, r: number): void {
  const n = nahodaZo(p.length * 7919 + p.charCodeAt(0))
  const skvrny = (kolko: number, farba: string, od: number, po: number, splosti = 0.6) => {
    c.fillStyle = farba
    for (let i = 0; i < kolko; i++) {
      c.beginPath()
      c.ellipse((n() * 2 - 1) * r, (n() * 2 - 1) * r * 0.85, (od + n() * (po - od)) * r, (od + n() * (po - od)) * r * splosti, n() * 3, 0, 7)
      c.fill()
    }
  }
  const pasy = (farby: readonly (readonly [number, number, string])[]) => {
    for (const [y, h, f] of farby) {
      c.fillStyle = f
      c.beginPath()
      c.moveTo(-r, y * r)
      for (let i = 0; i <= 12; i++) c.lineTo((-1 + i / 6) * r, (y + Math.sin(i * 1.7 + y * 9) * 0.018) * r)
      for (let i = 12; i >= 0; i--) c.lineTo((-1 + i / 6) * r, (y + h + Math.sin(i * 1.3 + y * 5) * 0.018) * r)
      c.fill()
    }
  }
  if (p === 'merkur' || p === 'mesiac') {
    if (p === 'mesiac') {
      // Tmavé mora na privrátenej strane: poloha a veľkosť približne ako naozaj, sever je hore.
      for (const [x, y, q, sila] of [[-0.3, -0.42, 0.36, 0.5], [-0.62, -0.02, 0.38, 0.42], [-0.5, 0.3, 0.24, 0.34], [-0.18, 0.36, 0.26, 0.34], [0.2, -0.38, 0.23, 0.5], [0.38, -0.12, 0.29, 0.52], [0.72, -0.3, 0.14, 0.52], [0.66, 0.1, 0.2, 0.4], [0.44, 0.24, 0.15, 0.36], [0.02, -0.72, 0.16, 0.2], [-0.32, 0.46, 0.14, 0.34]] as const) {
        const g = c.createRadialGradient(x * r, y * r, 0, x * r, y * r, q * r)
        g.addColorStop(0, `rgb(96 99 108 / ${sila})`)
        g.addColorStop(0.62, `rgb(104 106 112 / ${sila * 0.8})`)
        g.addColorStop(1, 'rgb(110 112 116 / 0)')
        c.fillStyle = g
        kruhD(c, x * r, y * r, q * r)
        c.fill()
      }
      for (const [x, y, q] of [[-0.1, 0.72, 0.5], [-0.34, -0.14, 0.2], [-0.66, -0.34, 0.12]] as const) {
        const g = c.createRadialGradient(x * r, y * r, 0, x * r, y * r, q * r)
        g.addColorStop(0, 'rgb(255 254 246 / 0.95)')
        g.addColorStop(0.16, 'rgb(255 253 242 / 0.45)')
        g.addColorStop(1, 'rgb(255 253 242 / 0)')
        c.fillStyle = g
        kruhD(c, x * r, y * r, q * r)
        c.fill()
      }
    }
    for (let i = 0; i < (p === 'mesiac' ? 26 : 18); i++) {
      const [x, y, q] = [(n() * 2 - 1) * r * 0.95, (p === 'mesiac' ? 0.1 + n() * 0.85 : n() * 2 - 1) * r, (0.02 + n() * (p === 'mesiac' ? 0.035 : 0.08)) * r]
      c.fillStyle = 'rgb(70 62 54 / 0.24)'
      kruhD(c, x, y, q)
      c.fill()
      c.fillStyle = 'rgb(255 250 240 / 0.34)'
      kruhD(c, x + q * 0.3, y + q * 0.3, q * 0.7)
      c.fill()
    }
  } else if (p === 'venusa') pasy([[-0.7, 0.16, '#fff8e266'], [-0.32, 0.12, '#b9823c33'], [-0.05, 0.2, '#fff8e255'], [0.34, 0.14, '#b9823c33'], [0.62, 0.14, '#fff8e255']])
  else if (p === 'zem') {
    c.fillStyle = '#4fae5c'
    for (const b of [[[-0.75, -0.5], [-0.3, -0.72], [-0.05, -0.42], [-0.28, -0.12], [-0.52, 0.02], [-0.72, -0.2]], [[-0.35, 0.12], [-0.08, 0.22], [-0.12, 0.56], [-0.3, 0.82], [-0.44, 0.4]], [[0.22, -0.62], [0.72, -0.66], [0.98, -0.3], [0.7, -0.05], [0.42, -0.14], [0.2, -0.34]], [[0.26, -0.08], [0.6, 0.04], [0.58, 0.42], [0.38, 0.62], [0.24, 0.26]]]) {
      c.beginPath()
      b.forEach(([x, y], i) => {
        const [x2, y2] = b[(i + 1) % b.length]!
        const [mx, my] = [((x! + x2!) / 2) * r, ((y! + y2!) / 2) * r]
        if (i === 0) c.moveTo(((b.at(-1)![0]! + x!) / 2) * r, ((b.at(-1)![1]! + y!) / 2) * r)
        c.quadraticCurveTo(x! * r, y! * r, mx, my)
      })
      c.fill()
    }
    c.fillStyle = '#ffffff'
    for (const [x, y, a, b] of [[0, -0.97, 0.5, 0.16], [0, 1, 0.56, 0.18]] as const) (c.beginPath(), c.ellipse(x * r, y * r, a * r, b * r, 0, 0, 7), c.fill())
    skvrny(8, 'rgb(255 255 255 / 0.55)', 0.1, 0.34, 0.26)
  } else if (p === 'mars') {
    skvrny(7, 'rgb(110 40 24 / 0.32)', 0.12, 0.4, 0.5)
    c.fillStyle = '#fff6f0'
    for (const [y, a] of [[-0.97, 0.34], [0.99, 0.26]] as const) (c.beginPath(), c.ellipse(0, y * r, a * r, 0.13 * r, 0, 0, 7), c.fill())
  } else if (p === 'jupiter') {
    pasy([[-0.86, 0.14, '#a9795088'], [-0.5, 0.2, '#b9703eaa'], [-0.16, 0.1, '#fff6e6aa'], [0.06, 0.18, '#a8623aaa'], [0.38, 0.1, '#fff6e688'], [0.6, 0.12, '#a9795088']])
    c.fillStyle = '#c9543a'
    c.beginPath()
    c.ellipse(0.36 * r, 0.32 * r, 0.22 * r, 0.13 * r, 0, 0, 7)
    c.fill()
    c.strokeStyle = '#fbe3cf'
    c.lineWidth = Math.max(0.5, r * 0.035)
    c.stroke()
  } else if (p === 'saturn') pasy([[-0.74, 0.14, '#b08d5055'], [-0.36, 0.14, '#fff8e288'], [-0.08, 0.14, '#b08d5055'], [0.26, 0.12, '#fff8e266'], [0.54, 0.14, '#b08d5055']])
  else if (p === 'uran') pasy([[-0.5, 0.2, '#ffffff33'], [0.3, 0.2, '#4fb0bb22']])
  else if (p === 'neptun') {
    pasy([[-0.55, 0.14, '#ffffff22'], [0.28, 0.16, '#14307f44']])
    c.fillStyle = '#1b3a9a99'
    c.beginPath()
    c.ellipse(-0.25 * r, 0.05 * r, 0.24 * r, 0.12 * r, 0.1, 0, 7)
    c.fill()
  }
}

/** Maľovaná planéta so svetlom zo smeru `svetlo`; kým obrázky nie sú, kreslená. */
export function kresliPlanetu(c: CanvasRenderingContext2D, p: Teleso, x: number, y: number, r: number, svetlo = -2.3): void {
  if (!MALBY.has(p)) return kresliTeleso(c, p, x, y, r, svetlo)
  c.save()
  c.translate(x, y)
  if (p === 'slnko') ziarSlnka(c, r)
  gula(c, p, r)
  if (p !== 'slnko') {
    const [lx, ly] = [Math.cos(svetlo), Math.sin(svetlo)]
    const s = c.createRadialGradient(lx * r * 0.55, ly * r * 0.55, r * 0.35, lx * r * 0.35, ly * r * 0.35, r * 1.5)
    s.addColorStop(0, 'rgb(0 0 0 / 0)')
    s.addColorStop(0.55, 'rgb(6 10 30 / 0.1)')
    s.addColorStop(1, 'rgb(6 10 30 / 0.74)')
    c.fillStyle = s
    kruhD(c, 0, 0, r * 1.005)
    c.fill()
  }
  c.restore()
}
function ziarSlnka(c: CanvasRenderingContext2D, r: number): void {
  for (const [k, al] of [[3.4, 0.1], [2.3, 0.18], [1.5, 0.4]] as const) {
    const g = c.createRadialGradient(0, 0, r * 0.7, 0, 0, r * k)
    g.addColorStop(0, `rgb(255 190 70 / ${al})`)
    g.addColorStop(1, 'rgb(255 170 50 / 0)')
    c.fillStyle = g
    kruhD(c, 0, 0, r * k)
    c.fill()
  }
}

/** Planéta s povrchom, svetlom zo smeru `svetlo` (uhol v radiánoch) a pri Saturne s prstencom. */
export function kresliTeleso(c: CanvasRenderingContext2D, p: Teleso, x: number, y: number, r: number, svetlo = -2.3): void {
  const [a, b, t] = FARBY[p]
  c.save()
  c.translate(x, y)
  if (p === 'slnko') ziarSlnka(c, r)
  const prstenec = (predok: boolean) => {
    c.save()
    c.rotate(-0.32)
    for (const [k, h, f] of [[1.45, 0.16, '#b99a62'], [1.72, 0.26, '#eedcae'], [2.08, 0.2, '#cdb27c']] as const) {
      c.strokeStyle = f
      c.lineWidth = r * h
      c.beginPath()
      c.ellipse(0, 0, r * k, r * k * 0.3, 0, predok ? 0 : Math.PI, predok ? Math.PI : Math.PI * 2)
      c.stroke()
    }
    c.restore()
  }
  if (p === 'saturn') prstenec(false)
  c.save()
  kruhD(c, 0, 0, r)
  c.clip()
  const [lx, ly] = [Math.cos(svetlo), Math.sin(svetlo)]
  const g = c.createRadialGradient(lx * r * 0.4, ly * r * 0.4, r * 0.1, 0, 0, r * 1.15)
  g.addColorStop(0, a)
  g.addColorStop(0.55, b)
  g.addColorStop(1, p === 'slnko' ? t : b)
  c.fillStyle = g
  c.fillRect(-r, -r, 2 * r, 2 * r)
  if (p !== 'slnko') {
    povrch(c, p, r)
    // Tieň odvrátenej strany a lesk.
    const s = c.createRadialGradient(lx * r * 0.55, ly * r * 0.55, r * 0.35, lx * r * 0.35, ly * r * 0.35, r * 1.5)
    s.addColorStop(0, 'rgb(0 0 0 / 0)')
    s.addColorStop(0.55, 'rgb(6 10 30 / 0.16)')
    s.addColorStop(1, 'rgb(6 10 30 / 0.86)')
    c.fillStyle = s
    c.fillRect(-r, -r, 2 * r, 2 * r)
    const h = c.createRadialGradient(lx * r * 0.5, ly * r * 0.5, 0, lx * r * 0.5, ly * r * 0.5, r * 0.6)
    h.addColorStop(0, 'rgb(255 255 255 / 0.4)')
    h.addColorStop(1, 'rgb(255 255 255 / 0)')
    c.fillStyle = h
    c.fillRect(-r, -r, 2 * r, 2 * r)
  }
  c.restore()
  if (p === 'saturn') prstenec(true)
  c.restore()
}

/** Mesiac pri danej fáze (0 nov, 180 spln); pri dorastaní svieti pravá strana. `natocenie` je v radiánoch.
 * Maľovaný je len na úvode medzi maľovanými planétami; vo fázach a na oblohe ostáva kreslený, lebo má moria na svojom mieste. */
export function kresliMesiac(c: CanvasRenderingContext2D, x: number, y: number, r: number, faza: number, natocenie = 0, malovany = false): void {
  c.save()
  c.translate(x, y)
  const ziara = c.createRadialGradient(0, 0, r * 0.8, 0, 0, r * 2.6)
  ziara.addColorStop(0, `rgb(240 236 210 / ${0.05 + 0.32 * (1 - cos(faza))})`)
  ziara.addColorStop(1, 'rgb(240 236 210 / 0)')
  c.fillStyle = ziara
  kruhD(c, 0, 0, r * 2.6)
  c.fill()
  if (!malovany || !gula(c, 'mesiac', r)) kresliTeleso(c, 'mesiac', 0, 0, r, -2)
  c.rotate(natocenie)
  const f = ((faza % 360) + 360) % 360
  const dorasta = f <= 180
  if (!dorasta) c.scale(-1, 1)
  // Tieň zakrýva ľavú polovicu a k nej alebo od nej časť elipsy.
  const k = cos(dorasta ? f : 360 - f)
  c.beginPath()
  c.arc(0, 0, r * 1.012, Math.PI / 2, Math.PI * 1.5)
  c.ellipse(0, 0, Math.abs(k) * r * 1.012, r * 1.012, 0, -Math.PI / 2, Math.PI / 2, k < 0)
  c.fillStyle = 'rgb(14 20 42 / 0.93)'
  c.fill()
  c.restore()
}

/** Plátno v rozlíšení displeja, ktoré sa prekreslí len na požiadanie. Vráti funkciu na prekreslenie a upratanie. */
export function pripojPlatno(p: HTMLCanvasElement, kresli: (c: CanvasRenderingContext2D, w: number, h: number) => void): { readonly znova: () => void; readonly zrus: () => void } {
  const c = p.getContext('2d')!
  let ramec = 0
  const znova = () => {
    ramec ||= requestAnimationFrame(() => {
      ramec = 0
      const [w, h, m] = [p.clientWidth, p.clientHeight, Math.min(3, devicePixelRatio || 1)]
      if (w === 0 || h === 0) return
      if (p.width !== Math.round(w * m) || p.height !== Math.round(h * m)) ((p.width = Math.round(w * m)), (p.height = Math.round(h * m)))
      c.setTransform(m, 0, 0, m, 0, 0)
      c.clearRect(0, 0, w, h)
      kresli(c, w, h)
    })
  }
  const o = new ResizeObserver(znova)
  o.observe(p)
  PLATNA.add(znova)
  nacitajMalby()
  znova()
  return { znova, zrus: () => (o.disconnect(), PLATNA.delete(znova), cancelAnimationFrame(ramec)) }
}
