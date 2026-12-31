// SPDX-License-Identifier: MPL-2.0
// Kreslenie lúky a hada na plátno. Lúka sa nakreslí raz, had každú snímku.

import { cele, nahodaZo } from '../nahoda'
import type { Policko, StavHada } from './logika'

export interface Miera {
  /** Strana políčka v bodoch. */
  readonly d: number
  /** Šírka okraja (živý plot) okolo lúky. */
  readonly okraj: number
  readonly sirka: number
  readonly vyska: number
}

/** Najväčšie políčko, s ktorým sa lúka aj s okrajom zmestí. */
export function miera(sirka: number, vyska: number, s: Pick<StavHada, 'stlpcov' | 'riadkov'>): Miera {
  const d = Math.max(8, Math.min(sirka / (s.stlpcov + 1.6), vyska / (s.riadkov + 1.6)))
  return { d, okraj: d * 0.8, sirka: d * (s.stlpcov + 1.6), vyska: d * (s.riadkov + 1.6) }
}

const TAU = Math.PI * 2
const kruh = (k: CanvasRenderingContext2D, x: number, y: number, r: number) => {
  k.beginPath()
  k.arc(x, y, r, 0, TAU)
  k.fill()
}

function kvietok(k: CanvasRenderingContext2D, x: number, y: number, r: number, lupen: string, stred: string): void {
  k.fillStyle = lupen
  for (let i = 0; i < 6; i++) {
    const u = (i / 6) * TAU
    k.beginPath()
    k.ellipse(x + Math.cos(u) * r * 0.62, y + Math.sin(u) * r * 0.62, r * 0.46, r * 0.3, u, 0, TAU)
    k.fill()
  }
  k.fillStyle = stred
  kruh(k, x, y, r * 0.34)
}

export function nakresliLuku(p: HTMLCanvasElement, s: Pick<StavHada, 'stlpcov' | 'riadkov' | 'volny'>, m: Miera, ostrost: number, noc: boolean, obraz: HTMLImageElement | undefined): void {
  const k = p.getContext('2d')!
  k.scale(ostrost, ostrost)
  const { d, okraj: o, sirka: w, vyska: h } = m
  const r = nahodaZo(s.stlpcov * 97 + s.riadkov)
  const medzi = (a: number, b: number) => a + r() * (b - a)
  const [lw, lh] = [s.stlpcov * d, s.riadkov * d]

  const trava = k.createLinearGradient(0, 0, w * 0.35, h)
  for (const [i, f] of (noc ? ['#317c5a', '#256851', '#194f45'] : ['#c5e985', '#a4d96c', '#86c65c']).entries()) trava.addColorStop(i / 2, f)
  k.fillStyle = trava
  k.fillRect(0, 0, w, h)
  if (obraz) {
    const mier = Math.max(w / obraz.naturalWidth, h / obraz.naturalHeight)
    k.globalAlpha = noc ? 0.45 : 1
    k.drawImage(obraz, (w - obraz.naturalWidth * mier) / 2, (h - obraz.naturalHeight * mier) / 2, obraz.naturalWidth * mier, obraz.naturalHeight * mier)
    k.globalAlpha = 1
  }

  // Pokosené štvorce: oko podľa nich vidí, kam had dôjde, a predsa je to stále tráva.
  for (let y = 0; y < s.riadkov; y++) {
    for (let x = 0; x < s.stlpcov; x++) {
      k.fillStyle = (x + y) % 2 ? (noc ? 'rgb(255 255 255 / 0.045)' : 'rgb(255 255 240 / 0.2)') : noc ? 'rgb(0 20 20 / 0.1)' : 'rgb(40 110 30 / 0.055)'
      k.beginPath()
      k.roundRect(o + x * d + 0.5, o + y * d + 0.5, d - 1, d - 1, d * 0.2)
      k.fill()
    }
  }
  // Steblá
  k.lineCap = 'round'
  for (let i = 0; i < (s.stlpcov * s.riadkov) * 1.5; i++) {
    const [x, y, v] = [medzi(0, w), medzi(0, h), medzi(0.14, 0.3) * d]
    k.strokeStyle = r() < 0.5 ? (noc ? 'rgb(160 220 180 / 0.13)' : 'rgb(70 140 50 / 0.22)') : noc ? 'rgb(10 40 35 / 0.22)' : 'rgb(255 255 215 / 0.42)'
    k.lineWidth = d * 0.035
    k.beginPath()
    for (const u of [-0.5, 0.05, 0.55]) {
      k.moveTo(x, y)
      k.quadraticCurveTo(x + u * v * 0.3, y - v * 0.6, x + u * v, y - v)
    }
    k.stroke()
  }
  // Kvety a ďatelina rastú len pri okraji, aby sa neplietli s ovocím.
  for (let i = 0; i < 26; i++) {
    const zvisle = r() < h / (w + h)
    const pri = medzi(0.25, 1) * d
    const [x, y] = zvisle ? [r() < 0.5 ? o + pri : w - o - pri, medzi(o, h - o)] : [medzi(o, w - o), r() < 0.5 ? o + pri : h - o - pri]
    if (i % 3 === 2) {
      k.fillStyle = noc ? 'rgb(120 190 140 / 0.35)' : 'rgb(70 150 60 / 0.4)'
      for (const u of [0, 2.1, 4.2]) kruh(k, x + Math.cos(u) * d * 0.09, y + Math.sin(u) * d * 0.09, d * 0.085)
    } else {
      k.globalAlpha = noc ? 0.55 : 0.92
      const [lupen, stred] = ([['#ffffff', '#ffc83d'], ['#ffe1ec', '#ff9db8'], ['#fff3b8', '#ffab2e'], ['#e3d9ff', '#a58bf0']] as const)[cele(4, r)]!
      kvietok(k, x, y, d * medzi(0.13, 0.2), lupen, stred)
      k.globalAlpha = 1
    }
  }
  const svetlo = k.createRadialGradient(w * 0.24, h * 0.14, 0, w * 0.3, h * 0.25, Math.max(w, h) * 0.95)
  svetlo.addColorStop(0, noc ? 'rgb(180 225 255 / 0.13)' : 'rgb(255 255 225 / 0.5)')
  svetlo.addColorStop(0.5, 'rgb(255 255 230 / 0)')
  svetlo.addColorStop(1, noc ? 'rgb(0 12 22 / 0.4)' : 'rgb(30 90 40 / 0.2)')
  k.fillStyle = svetlo
  k.fillRect(0, 0, w, h)

  if (s.volny) {
    // Otvorený okraj: lúka sa stráca vo svetle, dá sa cez ňu prejsť.
    k.lineWidth = o * 1.5
    k.strokeStyle = noc ? 'rgb(190 230 255 / 0.13)' : 'rgb(255 255 245 / 0.5)'
    k.beginPath()
    k.roundRect(0, 0, w, h, d * 0.8)
    k.stroke()
    k.setLineDash([d * 0.32, d * 0.68])
    k.lineDashOffset = -d * 0.34
    k.lineWidth = d * 0.1
    k.strokeStyle = noc ? 'rgb(225 245 255 / 0.55)' : 'rgb(255 255 255 / 0.95)'
    k.beginPath()
    k.rect(o, o, lw, lh)
    k.stroke()
    k.setLineDash([])
    return
  }
  // Tieň plota na tráve
  k.save()
  k.shadowColor = noc ? 'rgb(0 12 14 / 0.75)' : 'rgb(24 74 30 / 0.55)'
  k.shadowBlur = d * 0.5 * ostrost
  k.shadowOffsetX = d * 0.1 * ostrost
  k.shadowOffsetY = d * 0.16 * ostrost
  k.fillStyle = noc ? '#1d4a34' : '#2f7d3c'
  k.beginPath()
  k.rect(-d, -d, w + 2 * d, h + 2 * d)
  k.roundRect(o, o, lw, lh, d * 0.3)
  k.fill('evenodd')
  k.restore()
  // Kríky: tmavý spodok, listy a svetlé vrcholky
  const obvod: Policko[] = []
  for (let x = 0; x <= w; x += d * 0.4) obvod.push({ x, y: o * 0.45 }, { x, y: h - o * 0.45 })
  for (let y = 0; y <= h; y += d * 0.4) obvod.push({ x: o * 0.45, y }, { x: w - o * 0.45, y })
  const vrstvy = noc
    ? [['#1b4632', 0.46, 0], ['#2a6a45', 0.35, 0.07], ['#3f8a58', 0.2, 0.15], ['#6fb27a', 0.07, 0.2]] as const
    : [['#2c7a3a', 0.45, 0], ['#46a048', 0.34, 0.07], ['#74c255', 0.21, 0.15], ['#c2ec8b', 0.07, 0.2]] as const
  for (const [farba, polomer, posun] of vrstvy) {
    k.fillStyle = farba
    for (const b of obvod) kruh(k, b.x + medzi(-0.1, 0.1) * d - posun * d * 0.7, b.y + medzi(-0.1, 0.1) * d - posun * d, polomer * d * medzi(0.75, 1.1))
  }
  for (const b of obvod) {
    if (r() > 0.13) continue
    if (r() < 0.5) kvietok(k, b.x, b.y, d * 0.17, noc ? '#cfe0ea' : '#ffffff', '#ffc83d')
    else {
      k.fillStyle = noc ? '#b04455' : '#ec4a52'
      const dve = [[-0.1, 0.03], [0.12, 0.08], [0.02, -0.13]] as const
      for (const [x, y] of dve) kruh(k, b.x + x * d, b.y + y * d, d * 0.095)
      k.fillStyle = 'rgb(255 255 255 / 0.8)'
      for (const [x, y] of dve) kruh(k, b.x + (x - 0.03) * d, b.y + (y - 0.035) * d, d * 0.028)
    }
  }
}

/** Vydutie na tele po zjedenom ovocí: koľko políčok od hlavy a aké veľké. */
export interface Hltok {
  kde: number
}

interface Bod {
  x: number
  y: number
  /** vzdialenosť od hlavy v políčkach */
  s: number
}

/** Stredová čiara hada v políčkach, bez skoku pri prechode cez okraj, zákruty zaoblené. */
export function stredova(s: StavHada, p: number, hustota = 0.2): Bod[] {
  const blizko = (a: number, b: number, n: number) => (a - b > 1.5 ? a - n : a - b < -1.5 ? a + n : a)
  const body: { x: number; y: number }[] = []
  let pred = s.telo[0]!
  for (const t of [...s.telo, s.predChvost]) {
    pred = body.length === 0 ? t : { x: blizko(t.x, pred.x, s.stlpcov), y: blizko(t.y, pred.y, s.riadkov) }
    body.push(pred)
  }
  const n = body.length
  const med = (a: { x: number; y: number }, b: { x: number; y: number }, q: number) => ({ x: a.x + (b.x - a.x) * q, y: a.y + (b.y - a.y) * q })
  // Hlava ide z predošlého políčka do nového, chvost dobieha.
  body[0] = med(body[1]!, body[0]!, p)
  body[n - 1] = med(body[n - 1]!, body[n - 2]!, p)
  const von: Bod[] = [{ ...body[0]!, s: 0 }]
  const pridaj = (b: { x: number; y: number }) => {
    const z = von.at(-1)!
    const l = Math.hypot(b.x - z.x, b.y - z.y)
    if (l < 0.001) return
    // Drobné úseky, aby sa farba na veľkej obrazovke prelievala bez pruhov.
    const n = Math.ceil(l / hustota)
    for (let i = 1; i <= n; i++) von.push({ x: z.x + ((b.x - z.x) * i) / n, y: z.y + ((b.y - z.y) * i) / n, s: z.s + (l * i) / n })
  }
  for (let i = 1; i < n - 1; i++) {
    const [a, c, b] = [med(body[i - 1]!, body[i]!, i === 1 ? 0.35 : 0.5), body[i]!, med(body[i]!, body[i + 1]!, 0.5)]
    pridaj(a)
    // Kvadratická krivka cez stred políčka
    for (const q of [0.25, 0.5, 0.75, 1]) pridaj(med(med(a, c, q), med(c, b, q), q))
  }
  pridaj(body[n - 1]!)
  return von
}

const farbaTela = (q: number, svetlo: number): string => `hsl(${88 + q * 96} ${60 - q * 4}% ${52 - q * 12 + svetlo}%)`

export interface VolbyHada {
  readonly hltky: readonly Hltok[]
  /** 0 zavretá, 1 dokorán */
  readonly papula: number
  readonly jazyk: number
  readonly zmurk: boolean
  readonly spi: boolean
  /** Uhol hlavy v radiánoch, 0 = vpravo. */
  readonly uhol: number
  /** Kam sa pozerá. */
  readonly pohlad: number
  readonly obrazHlavy: HTMLImageElement | undefined
}

export function nakresliHada(k: CanvasRenderingContext2D, s: StavHada, m: Miera, p: number, v: VolbyHada): void {
  const { d, okraj: o } = m
  const os = stredova(s, p, Math.min(0.25, 5 / d))
  const dlzka = os.at(-1)!.s
  const polomer = (q: number): number => {
    const odChvosta = dlzka - q
    const zuzenie = Math.min(1, 0.34 + 0.66 * (1 - (1 - Math.min(1, odChvosta / 2.4)) ** 2))
    let r = 0.4 * zuzenie
    for (const h of v.hltky) r += 0.13 * Math.exp(-(((q - h.kde) / 0.55) ** 2)) * zuzenie
    return r * d
  }
  // Telo, ktoré prešlo cez okraj, treba nakresliť aj na druhej strane.
  const [x0, x1, y0, y1] = [Math.min(...os.map((b) => b.x)), Math.max(...os.map((b) => b.x)), Math.min(...os.map((b) => b.y)), Math.max(...os.map((b) => b.y))]
  k.save()
  if (s.volny) {
    k.beginPath()
    k.rect(o - d * 0.12, o - d * 0.12, s.stlpcov * d + d * 0.24, s.riadkov * d + d * 0.24)
    k.clip()
  }
  k.lineCap = 'round'
  k.lineJoin = 'round'
  for (let kx = Math.ceil((-0.6 - x1) / s.stlpcov); kx * s.stlpcov + x0 < s.stlpcov - 0.4; kx++) {
    for (let ky = Math.ceil((-0.6 - y1) / s.riadkov); ky * s.riadkov + y0 < s.riadkov - 0.4; ky++) {
      k.save()
      k.translate(o + (kx * s.stlpcov + 0.5) * d, o + (ky * s.riadkov + 0.5) * d)
      telo(k, os, d, dlzka, polomer)
      hlava(k, os[0]!, d, v)
      k.restore()
    }
  }
  k.restore()
}

/** Toľko odtieňov má telo; viac oko nerozozná a každý je jeden ťah štetcom. */
const ODTIENOV = 44

function telo(k: CanvasRenderingContext2D, os: readonly Bod[], d: number, dlzka: number, polomer: (q: number) => number): void {
  /** Susedné body s rovnakou farbou a hrúbkou sa kreslia jedným ťahom, aby stíhal aj lacný telefón. */
  const vrstva = (svetlo: number, sirka: (r: number) => number, posun = 0, farba?: string) => {
    let pred = ''
    let otvorene = false
    for (let i = os.length - 1; i > 0; i--) {
      const [a, b] = [os[i]!, os[i - 1]!]
      const r = polomer(a.s)
      const [krok, w] = [Math.round((a.s / dlzka) * ODTIENOV), Math.round(sirka(r) * 2) / 2]
      const [dx, dy] = [-r * posun * 0.74, -r * posun]
      const kluc = `${farba ? 0 : krok} ${w}`
      if (kluc !== pred) {
        if (otvorene) k.stroke()
        k.strokeStyle = farba ?? farbaTela(krok / ODTIENOV, svetlo)
        k.lineWidth = Math.max(0.5, w)
        k.beginPath()
        k.moveTo(a.x * d + dx, a.y * d + dy)
        pred = kluc
        otvorene = true
      }
      k.lineTo(b.x * d + dx, b.y * d + dy)
    }
    if (otvorene) k.stroke()
  }
  // Tieň na tráve naraz, aby sa úseky v ňom neprekrývali.
  k.strokeStyle = 'rgb(16 52 28 / 0.13)'
  k.beginPath()
  for (const [i, b] of os.entries()) {
    if (dlzka - b.s < 0.7) break
    k[i ? 'lineTo' : 'moveTo'](b.x * d + d * 0.06, b.y * d + d * 0.16)
  }
  for (const sirka of [0.86, 0.68]) {
    k.lineWidth = d * sirka
    k.stroke()
  }
  vrstva(-19, (r) => r * 2 + d * 0.075)
  vrstva(0, (r) => r * 2)
  // Svetlejší chrbát a na ňom úzky odlesk robia z čiary valec.
  vrstva(9, (r) => r * 1.15, 0.2)
  // Vzor: dvojice svetlých bodiek na každom políčku
  let dalsia = 0.9
  for (let i = 1; i < os.length; i++) {
    const [a, b] = [os[i - 1]!, os[i]!]
    while (dalsia <= b.s && dlzka - dalsia > 0.7) {
      const q = (dalsia - a.s) / (b.s - a.s || 1)
      const [x, y] = [a.x + (b.x - a.x) * q, a.y + (b.y - a.y) * q]
      const l = Math.hypot(b.x - a.x, b.y - a.y) || 1
      const [nx, ny] = [-(b.y - a.y) / l, (b.x - a.x) / l]
      const r = polomer(dalsia)
      k.fillStyle = farbaTela(dalsia / dlzka, -13)
      for (const strana of [-0.42, 0.42]) kruh(k, x * d + nx * r * strana, y * d + ny * r * strana, r * 0.17)
      dalsia += 0.5
    }
  }
  vrstva(0, (r) => r * 0.24, 0.46, 'rgb(255 255 255 / 0.3)')
}

function hlava(k: CanvasRenderingContext2D, h: Bod, d: number, v: VolbyHada): void {
  k.save()
  k.translate(h.x * d, h.y * d)
  if (v.obrazHlavy) {
    k.rotate(v.uhol + Math.PI / 2)
    const q = d * 1.5
    k.drawImage(v.obrazHlavy, -q / 2, -q * 0.56, q, q)
    k.restore()
    return
  }
  k.rotate(v.uhol)
  if (v.jazyk > 0) {
    const l = d * (0.42 + 0.34 * v.jazyk)
    k.strokeStyle = '#e5405c'
    k.lineWidth = d * 0.065
    k.beginPath()
    k.moveTo(d * 0.3, 0)
    k.lineTo(l, 0)
    k.lineTo(l + d * 0.12, -d * 0.09)
    k.moveTo(l, 0)
    k.lineTo(l + d * 0.12, d * 0.09)
    k.stroke()
  }
  const [rx, ry] = [d * 0.52, d * 0.46]
  k.fillStyle = 'rgb(16 52 28 / 0.24)'
  k.save()
  k.rotate(-v.uhol)
  k.translate(d * 0.06, d * 0.17)
  k.rotate(v.uhol)
  k.beginPath()
  k.ellipse(d * 0.05, 0, rx, ry, 0, 0, TAU)
  k.fill()
  k.restore()
  // Svetlo ide vždy zhora, aj keď sa hlava otáča.
  const [sx, sy] = [Math.cos(-v.uhol - 2.2) * d * 0.2, Math.sin(-v.uhol - 2.2) * d * 0.2]
  const f = k.createRadialGradient(sx, sy, d * 0.04, 0, 0, d * 0.62)
  f.addColorStop(0, '#d2f095')
  f.addColorStop(0.5, '#8bcb4a')
  f.addColorStop(1, '#4a9438')
  k.fillStyle = f
  k.strokeStyle = '#3b7a2c'
  k.lineWidth = d * 0.04
  k.beginPath()
  k.ellipse(d * 0.05, 0, rx, ry, 0, 0, TAU)
  k.fill()
  k.stroke()
  if (v.papula > 0.02) {
    k.fillStyle = '#7c1b33'
    k.beginPath()
    k.ellipse(d * 0.42, 0, d * 0.17 * v.papula, d * 0.31 * v.papula, 0, 0, TAU)
    k.fill()
    k.fillStyle = '#f2788d'
    k.beginPath()
    k.ellipse(d * 0.38, 0, d * 0.1 * v.papula, d * 0.17 * v.papula, 0, 0, TAU)
    k.fill()
  } else {
    k.fillStyle = 'rgb(30 90 45 / 0.75)'
    for (const y of [-0.09, 0.09]) kruh(k, d * 0.45, y * d, d * 0.026)
  }
  k.fillStyle = 'rgb(255 130 130 / 0.42)'
  for (const y of [-0.33, 0.33]) kruh(k, d * 0.24, y * d, d * 0.085)
  for (const y of [-1, 1]) {
    const [ox, oy] = [d * 0.05, y * d * 0.25]
    if (v.spi || v.zmurk) {
      k.strokeStyle = '#1d3b28'
      k.lineWidth = d * 0.055
      k.beginPath()
      k.arc(ox, oy, d * 0.12, v.spi ? 1.9 : 1.7, v.spi ? 4.4 : 4.6)
      k.stroke()
      continue
    }
    k.fillStyle = 'rgb(20 60 30 / 0.35)'
    kruh(k, ox + d * 0.01, oy, d * 0.185)
    k.fillStyle = '#ffffff'
    kruh(k, ox, oy, d * 0.17)
    const u = v.pohlad - v.uhol
    const [zx, zy] = [ox + Math.cos(u) * d * 0.06, oy + Math.sin(u) * d * 0.06]
    k.fillStyle = '#1f2a36'
    kruh(k, zx, zy, d * 0.105)
    k.fillStyle = '#ffffff'
    const b = -v.uhol - 2.2
    kruh(k, zx + Math.cos(b) * d * 0.045, zy + Math.sin(b) * d * 0.045, d * 0.036)
  }
  k.restore()
}
