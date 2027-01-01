// SPDX-License-Identifier: MPL-2.0
// Kreslenie dielne. Stena s drevom, svetlom a kriedovými nákresmi sa nakreslí raz na spodné plátno, dianie nad ňou každú
// snímku z hotových sprajtov. Jednotky sú jednotky steny, body displeja pozná len mierka.

import { nahodaZo } from '../nahoda'
import { DOMINO, DOSAH_VETRA, KOSIK, KROK, kosinus, type Pevna, type Scena, SIRKA, SIRKA_VETRA, sinus, SKLON_HOJDACKY, STOL, stupne, type Suciastka, type Svet, type Teleso, TVARY, zapnute } from './logika'
import { blana, drevo, DUB, kruh, lopatky, type MenoSprajtu, obdlznik, OKRUHY, ORECH, type Platno, prechod, skrutka, type Sprajty, zavity } from './sprajty'

/** Trám okolo steny a hrúbka stola pod ňou. */
export const RAM = 3.2
export const POHLAD = { sirka: SIRKA + RAM * 2, vyska: RAM + STOL + 8.4 } as const
const TAU = Math.PI * 2

/** Kriedové nákresy vynálezov; každý level ich má inde. */
function nakresy(k: Platno, zarodok: number, noc: boolean): void {
  const r = nahodaZo(zarodok * 131 + 7)
  k.save()
  k.strokeStyle = noc ? 'rgb(190 230 240 / 0.15)' : 'rgb(255 255 255 / 0.4)'
  k.lineWidth = 0.34
  k.lineCap = 'round'
  const ciara = (body: readonly (readonly [number, number])[]) => {
    k.beginPath()
    for (const [x, y] of body) k.lineTo(x, y)
    k.stroke()
  }
  const druhy = [
    () => {
      for (const [x, y, p, z] of [[0, 0, 10, 14], [14.2, 6.2, 5.6, 9]] as const) {
        k.beginPath()
        for (let i = 0; i <= z * 4; i++) {
          const [u, d] = [(i / (z * 4)) * TAU, i % 4 < 2 ? p : p * 0.84]
          k.lineTo(x + Math.cos(u) * d, y + Math.sin(u) * d)
        }
        k.stroke()
        k.beginPath()
        k.arc(x, y, p * 0.3, 0, TAU)
        k.stroke()
      }
    },
    () => {
      ciara(Array.from({ length: 13 }, (_, i) => [i * 2 - 12, i % 2 ? 4 : -4] as const))
      ciara([[-15, 0], [-12, -4]])
      ciara([[12, -4], [15, 0], [19, 0]])
      ciara([[17, -1.4], [19, 0], [17, 1.4]])
    },
    () => {
      k.setLineDash([1.6, 1.5])
      k.beginPath()
      k.moveTo(-16, 8)
      k.quadraticCurveTo(-7, -18, 1, 6)
      k.quadraticCurveTo(7, -7, 13, 8)
      k.stroke()
      k.setLineDash([])
      k.beginPath()
      k.arc(-16, 8, 2.4, 0, TAU)
      k.stroke()
      ciara([[10.5, 6], [13, 8], [14.4, 5.2]])
    },
    () => {
      ciara([[-12, 7], [12, 7], [12, -7], [-12, 7]])
      k.beginPath()
      k.arc(-12, 7, 7, -0.52, 0)
      k.stroke()
      ciara([[-12, 9.6], [12, 9.6]])
      ciara([[-12, 8.8], [-12, 10.4]])
      ciara([[12, 8.8], [12, 10.4]])
    },
  ]
  const miesta = [[20, 26], [76, 32], [26, 74], [74, 84], [44, 108]] as const
  miesta.forEach(([x, y], i) => {
    k.save()
    k.translate(x + (r() - 0.5) * 12, y + (r() - 0.5) * 12)
    k.rotate((r() - 0.5) * 0.5)
    druhy[(i + zarodok) % druhy.length]!()
    k.restore()
  })
  k.restore()
}

/** Každých päť levelov má stenu inej farby: deň hore a dole, noc hore a dole. */
const NATERY = [
  { den: ['#cfe8da', '#a5cfc2', '#7fb1a9'], noc: ['#2a6672', '#1b4d5e', '#133647'] },
  { den: ['#d8e8f6', '#abcbe6', '#7fa6cb'], noc: ['#335d96', '#234677', '#183057'] },
  { den: ['#e9def3', '#c9b7e0', '#9f8ac2'], noc: ['#5a4a92', '#413472', '#2b2250'] },
  { den: ['#eef0cd', '#cbd79f', '#9bb076'], noc: ['#4c7048', '#33543a', '#21382b'] },
] as const

export function nakresliStenu(p: HTMLCanvasElement, scena: Scena, cislo: number, mierka: number, noc: boolean, obraz: HTMLImageElement | undefined): void {
  const k = p.getContext('2d')!
  k.setTransform(mierka, 0, 0, mierka, RAM * mierka, RAM * mierka)
  const r = nahodaZo(cislo + 41)
  const [x0, w, h] = [-RAM, POHLAD.sirka, STOL + RAM]
  if (obraz) {
    const m = Math.max(w / obraz.naturalWidth, h / obraz.naturalHeight)
    k.fillStyle = noc ? '#173341' : '#9cc5bb'
    k.fillRect(x0, -RAM, w, h)
    k.globalAlpha = noc ? 0.4 : 1
    k.drawImage(obraz, x0 + (w - obraz.naturalWidth * m) / 2, -RAM + h - obraz.naturalHeight * m, obraz.naturalWidth * m, obraz.naturalHeight * m)
    k.globalAlpha = 1
  } else {
    // Natreté dosky: farba steny je studená, aby na nej drevo, mosadz a loptička žiarili.
    k.fillStyle = prechod(k, 0, 0, 30, STOL, NATERY[Math.floor(cislo / 5) % NATERY.length]![noc ? 'noc' : 'den'])
    k.fillRect(x0, -RAM, w, h)
    const dosiek = 8
    for (let i = 0; i < dosiek; i++) {
      const [x, s] = [(SIRKA / dosiek) * i, SIRKA / dosiek]
      k.fillStyle = r() < 0.5 ? `rgb(255 255 255 / ${r() * (noc ? 0.03 : 0.1)})` : `rgb(20 30 60 / ${r() * 0.06})`
      k.fillRect(x, 0, s, STOL)
      for (let j = 0; j < 9; j++) {
        k.strokeStyle = j % 2 ? `rgb(20 30 60 / ${0.05 + r() * 0.06})` : `rgb(255 255 255 / ${noc ? 0.03 : 0.1})`
        k.lineWidth = 0.14 + r() * 0.2
        const [lx, ly, d] = [x + 1 + r() * (s - 2), r() * STOL, 14 + r() * 40]
        k.beginPath()
        k.moveTo(lx, ly)
        k.bezierCurveTo(lx + r() - 0.5, ly + d * 0.3, lx + r() - 0.5, ly + d * 0.7, lx, ly + d)
        k.stroke()
      }
      if (i === 0) continue
      k.fillStyle = noc ? 'rgb(4 10 22 / 0.5)' : 'rgb(30 50 80 / 0.36)'
      k.fillRect(x - 0.2, 0, 0.4, STOL)
      k.fillStyle = noc ? 'rgb(160 220 230 / 0.1)' : 'rgb(255 255 255 / 0.5)'
      k.fillRect(x + 0.2, 0, 0.2, STOL)
      for (const y of [7, STOL - 8]) {
        k.fillStyle = noc ? 'rgb(5 12 28 / 0.5)' : 'rgb(40 64 90 / 0.36)'
        kruh(k, x + 1.5, y, 0.42)
      }
    }
    nakresy(k, cislo, noc)
  }
  // Cez deň dopadá svetlo z okna, v noci svieti lampa.
  if (noc) {
    const tma = k.createRadialGradient(34, 26, 20, 46, 50, 112)
    tma.addColorStop(0, 'rgb(4 8 26 / 0)')
    tma.addColorStop(1, 'rgb(4 8 26 / 0.62)')
    k.fillStyle = tma
    k.fillRect(x0, -RAM, w, h)
    // Lampa farbu steny rozsvieti, nezašpiní ju do siva.
    k.save()
    k.globalCompositeOperation = 'color-dodge'
    const g = k.createRadialGradient(26, -6, 0, 30, 18, 92)
    g.addColorStop(0, 'rgb(255 205 130 / 0.5)')
    g.addColorStop(0.35, 'rgb(225 160 95 / 0.27)')
    g.addColorStop(1, 'rgb(150 90 60 / 0)')
    k.fillStyle = g
    k.fillRect(x0, -RAM, w, h)
    k.restore()
  } else {
    k.save()
    k.beginPath()
    k.rect(0, 0, SIRKA, STOL)
    k.clip()
    k.transform(1, 0, -0.55, 1, 0, 0)
    for (const [x, s] of [[34, 15], [52, 15], [84, 9]] as const) {
      k.fillStyle = prechod(k, 0, 0, 0, STOL * 0.95, ['rgb(255 252 220 / 0.42)', 'rgb(255 248 205 / 0.2)', 'rgb(255 248 205 / 0)'])
      k.fillRect(x, -2, s, STOL)
    }
    k.restore()
    const g = k.createRadialGradient(30, 24, 20, 48, 60, 108)
    g.addColorStop(0, 'rgb(255 255 240 / 0.18)')
    g.addColorStop(0.55, 'rgb(30 50 90 / 0)')
    g.addColorStop(1, 'rgb(26 40 84 / 0.34)')
    k.fillStyle = g
    k.fillRect(x0, -RAM, w, h)
  }
  // Tieň trámov na stene a tmavšie miesto nad stolom.
  for (const [a, b, c, d, gx, gy] of [[0, 0, SIRKA, 5, 0, 5], [0, 0, 5, STOL, 5, 0], [0, STOL - 9, SIRKA, 9, 0, -9]] as const) {
    k.fillStyle = prechod(k, gx < 0 ? SIRKA : 0, gy < 0 ? STOL : 0, gx, gy < 0 ? STOL + gy : gy, ['rgb(10 24 34 / 0.34)', 'rgb(10 24 34 / 0)'])
    k.fillRect(a, b, c, d)
  }

  const sena = (x: number, y: number, sx: number, sy: number, u: number, i: number) => {
    k.save()
    k.translate(x, y)
    k.rotate(stupne(u))
    k.save()
    k.shadowColor = 'rgb(14 16 30 / 0.5)'
    k.shadowBlur = 2 * mierka
    k.shadowOffsetX = 1.2 * mierka
    k.shadowOffsetY = 2.1 * mierka
    k.fillStyle = '#6b4326'
    obdlznik(k, -sx / 2, -sy / 2, sx, sy, 0.7)
    k.fill()
    k.restore()
    drevo(k, -sx / 2, -sy / 2, sx, sy, ORECH, 20 + i, 0.7)
    const dalej = Math.max(sx, sy) / 2 - 2
    for (const s of Math.max(sx, sy) > 12 ? [-1, 1] : [0]) skrutka(k, sx >= sy ? s * dalej : 0, sx >= sy ? 0 : s * dalej, 0.75, i + s)
    k.restore()
  }
  scena.steny?.forEach(([x, y, sx, sy, u = 0], i) => sena(x, y, sx, sy, u, i))

  // Rám a stôl
  drevo(k, -RAM, -RAM, RAM, STOL + RAM, ORECH, 31, 0)
  drevo(k, SIRKA, -RAM, RAM, STOL + RAM, ORECH, 32, 0)
  drevo(k, -RAM, -RAM, POHLAD.sirka, RAM, ORECH, 33, 0)
  for (const x of [-RAM / 2, SIRKA + RAM / 2]) for (const y of [-RAM / 2, STOL / 2, STOL - 3]) skrutka(k, x, y, 0.8, x + y)
  drevo(k, -RAM, STOL, POHLAD.sirka, 3, ['#ffe2ab', '#eab46c', '#c98c48'], 34, 0)
  drevo(k, -RAM, STOL + 3, POHLAD.sirka, 6, DUB, 35, 0)
  k.fillStyle = prechod(k, 0, STOL + 3, 0, STOL + 8.4, ['rgb(60 24 4 / 0.6)', 'rgb(60 24 4 / 0.05)', 'rgb(60 24 4 / 0.3)'])
  k.fillRect(-RAM, STOL + 3, POHLAD.sirka, 6)
  if (noc) {
    k.fillStyle = prechod(k, 0, 0, SIRKA, STOL, ['rgb(10 14 40 / 0.16)', 'rgb(6 10 32 / 0.5)'])
    for (const [a, b, c, d] of [[-RAM, -RAM, RAM, h], [SIRKA, -RAM, RAM, h], [0, -RAM, SIRKA, RAM], [-RAM, STOL, POHLAD.sirka, 9]] as const) k.fillRect(a, b, c, d)
  }
}

/** Čo sa práve hýbe na jednej súčiastke: čas od stlačenia a jeho sila. */
export interface Pohyb {
  readonly od: number
  readonly sila: number
}
/** Doznievanie pružiny: 1 hneď po údere, potom zakmitá a stíchne. */
const kmit = (t: number, rychlost: number, utlm: number): number => (t < 0 || t > 1.2 ? 0 : Math.cos(t * rychlost) * Math.exp(-t * utlm))

export interface StavKresby {
  /** Sekundy od spustenia, z krokov fyziky. */
  readonly cas: number
  readonly bezi: boolean
  readonly pohyb?: Pohyb | undefined
  readonly zapnute: boolean
  /** Sekundy od zapnutia okruhu. */
  readonly odZapnutia: number
  readonly hojdacka?: number | undefined
  readonly kocky?: readonly number[] | undefined
}
export const POKOJ: StavKresby = { cas: 0, bezi: false, zapnute: false, odZapnutia: 0 }

/** Súčiastka v ktoromkoľvek okamihu; `tien` nakreslí len jej tieň. */
export function kresliSuciastku(k: Platno, sp: Sprajty, s: Pevna, st: StavKresby, tien: boolean | number = false): void {
  const { druh, x, y } = s
  // Rampa vyzerá po polobrate rovnako; kreslí sa tak, aby svetlo ostalo hore.
  const u = druh === 'pas' || druh === 'hojdacka' ? 0 : stupne(druh === 'rampa' && s.uhol > 90 ? s.uhol - 180 : s.uhol)
  const daleko = tien === true ? 1 : Number(tien)
  const daj = (meno: MenoSprajtu, mx = 0, my = 0, uhol = u, sx = 1, sy = 1) => {
    const [c, d] = [Math.cos(u), Math.sin(u)]
    const [px, py] = [x + mx * c - my * d, y + mx * d + my * c]
    if (tien) sp.tien(k, meno, px, py, uhol, daleko)
    else sp.kresli(k, meno, px, py, uhol, sx, sy)
  }
  const vnutri = (kresli: () => void) => {
    if (tien) return
    k.save()
    k.translate(x, y)
    k.rotate(u)
    kresli()
    k.restore()
  }
  const t = st.pohyb ? st.cas - st.pohyb.od : 9
  if (druh === 'rampa') daj('rampa')
  else if (druh === 'pruzina') {
    const p = kmit(t, 34, 7) * 2.6
    if (tien) daj('pruzina')
    else if (sp.daj('pruzina').maObrazok) daj('pruzina', 0, p / 2, u, 1, 1 - p / 10)
    else {
      daj('pruzinaSpodok')
      vnutri(() => zavity(k, -3.2 + p, 3))
      daj('pruzinaVrch', 0, -4 + p)
    }
  } else if (druh === 'trampolina') {
    const p = kmit(t, 30, 5.5) * 2.1 * (st.pohyb?.sila ?? 0)
    if (tien) daj('trampolina')
    else if (sp.daj('trampolina').maObrazok) daj('trampolina', 0, p / 2, u, 1, 1 - p / 6)
    else {
      daj('trampolinaRam')
      vnutri(() => blana(k, p))
    }
  } else if (druh === 'pas') {
    const smer = s.uhol === 180 ? -1 : 1
    const posun = st.bezi && st.zapnute ? st.odZapnutia * 36 * smer : 0
    vnutri(() => {
      k.lineCap = 'butt'
      k.fillStyle = prechod(k, 0, -2, 0, 2, ['#3f8f88', '#226a68', '#124545'])
      k.fillRect(-11, -1.7, 22, 3.4)
      k.fillStyle = 'rgb(255 244 210 / 0.9)'
      for (let i = 0; i < 4; i++) {
        const sx = ((((i * 4 + posun * 0.35) % 16) + 16) % 16) - 8
        k.globalAlpha = Math.min(1, (8 - Math.abs(sx)) / 2.5) * 0.95
        k.beginPath()
        for (const [a, b] of [[-1, -1], [0.2, -1], [1.2, 0], [0.2, 1], [-1, 1], [0, 0]] as const) k.lineTo(sx + a * smer, b)
        k.fill()
      }
      k.globalAlpha = 1
    })
    for (const strana of [-11, 11]) daj('koleso', strana, 0, posun / 3)
    vnutri(() => {
      const obvod = () => {
        k.beginPath()
        k.roundRect(-13.6, -2.6, 27.2, 5.2, 2.6)
      }
      obvod()
      k.lineWidth = 0.95
      k.strokeStyle = '#2c2a33'
      k.stroke()
      k.lineWidth = 0.34
      k.strokeStyle = '#77727f'
      k.setLineDash([0.7, 1.1])
      k.lineDashOffset = -posun
      obvod()
      k.stroke()
      k.setLineDash([])
    })
    if (tien) for (const sx of [-7, 0, 7]) daj('koleso', sx, 0, 0)
  } else if (druh === 'vetrak') {
    if (tien || sp.daj('vetrak').maObrazok) daj('vetrak', st.bezi && st.zapnute && !tien ? Math.sin(st.cas * 90) * 0.06 : 0)
    else {
      const rozbeh = st.bezi && st.zapnute ? Math.min(1, st.odZapnutia / 0.4) : 0
      daj('vetrakTelo')
      vnutri(() => lopatky(k, 0.9 + st.odZapnutia * 26 * rozbeh, rozbeh))
      daj('vetrakKos')
    }
  } else if (druh === 'domino') {
    daj('zakladna', 0, DOMINO.zakladna)
    for (let j = 0; j < DOMINO.kolko; j++) {
      const uhol = st.kocky?.[j] ?? 0
      const hrana = uhol < 0 ? -DOMINO.sirka / 2 : DOMINO.sirka / 2
      const [c, d] = [Math.cos(uhol), Math.sin(uhol)]
      const meno = sp.obrazky.has('kocka') ? 'kocka' : (['kocka', 'kocka1', 'kocka2', 'kocka3', 'kocka4'] as const)[j]!
      daj(meno, (j - 2) * DOMINO.rozostup + hrana - hrana * c + (DOMINO.vyska / 2) * d, DOMINO.zakladna - 0.9 - hrana * d - (DOMINO.vyska / 2) * c, uhol)
    }
  } else if (druh === 'hojdacka') {
    const uhol = st.hojdacka ?? (s.uhol === 180 ? SKLON_HOJDACKY : -SKLON_HOJDACKY)
    daj('stojan', 0, 4)
    daj('doska', 0, 0, uhol)
    vnutri(() => skrutka(k, 0, 0, 1.05, uhol))
  } else if (druh === 'balonik') {
    daj('balonik')
    spagat(k, x, y, st.cas, tien !== false)
  } else {
    const modre = (s.okruh ?? 0) === 1
    if (tien) daj('tlacidlo')
    else if (sp.daj('tlacidlo').maObrazok) daj('tlacidlo', 0, st.zapnute ? 0.5 : 0, u, 1, st.zapnute ? 0.72 : 1)
    else {
      daj(st.zapnute ? 'gombikZap' : modre ? 'gombik1' : 'gombik', 0, st.zapnute ? 1.3 : 0)
      daj('patka')
    }
  }
}

function spagat(k: Platno, x: number, y: number, cas: number, tien: boolean): void {
  k.strokeStyle = tien ? 'rgb(22 14 30 / 0.18)' : 'rgb(255 250 240 / 0.9)'
  k.lineWidth = 0.32
  const [a, b] = [Math.sin(cas * 5) * 1.3, Math.sin(cas * 5 + 1.4) * 1.1]
  const o = tien ? 1.4 : 0
  k.beginPath()
  k.moveTo(x + o, y + 6 + o)
  k.bezierCurveTo(x + a + o, y + 8.5 + o, x - b + o, y + 10 + o, x + b * 0.6 + o, y + 12.5 + o)
  k.stroke()
}

/** Smietka alebo obláčik prachu. */
interface Prach {
  x: number
  y: number
  vx: number
  vy: number
  r: number
  zije: number
  dlho: number
  farba: string
}

/** Oživenie, ktoré fyziku neovplyvňuje: stlačenie loptičky, stopa, prach. */
export class Ozivenie {
  readonly pohyby = new Map<number, Pohyb>()
  readonly stlacenia: ({ nx: number; ny: number; od: number; sila: number } | undefined)[] = []
  stopa: { x: number; y: number }[] = []
  prach: Prach[] = []
  kosik = -9

  udalosti(svet: Svet, jemne: boolean): void {
    const cas = svet.krokov * KROK
    for (const e of svet.udalosti) {
      if (e.co === 'naraz') this.stlacenia[e.kto] = { nx: e.nx, ny: e.ny, od: cas, sila: e.sila }
      else if (e.co === 'pruzina' || e.co === 'trampolina') {
        this.pohyby.set(e.kto, { od: cas, sila: e.sila })
        this.stlacenia[0] = { nx: e.nx, ny: e.ny, od: cas, sila: e.sila * 0.8 }
      } else if (e.co === 'kosik') this.kosik = cas
      if (!jemne || e.co === 'kosik' || (e.co === 'naraz' && e.sila < 0.25)) continue
      const kolko = e.co === 'domino' ? 2 : 3 + Math.round(e.sila * 6)
      for (let i = 0; i < kolko; i++) {
        const u = (i / kolko - 0.5) * 2.6
        const [c, s] = [Math.cos(u), Math.sin(u)]
        const v = 9 + e.sila * 18 * ((i * 7) % 5) * 0.25
        this.prach.push({ x: e.x, y: e.y, vx: (e.nx * c - e.ny * s) * v, vy: (e.nx * s + e.ny * c) * v, r: 0.6 + ((i * 3) % 4) * 0.25, zije: 0, dlho: 0.35 + ((i * 5) % 4) * 0.08, farba: e.co === 'pruzina' || e.co === 'trampolina' ? '255 236 170' : '255 250 238' })
      }
    }
  }
  zi(dt: number, l: Teleso): void {
    this.stopa.push({ x: l.x, y: l.y })
    if (this.stopa.length > 34) this.stopa.shift()
    for (const p of this.prach) {
      p.zije += dt
      p.x += p.vx * dt
      p.y += p.vy * dt
      p.vx *= 0.93
      p.vy = p.vy * 0.93 - 0.06
    }
    this.prach = this.prach.filter((p) => p.zije < p.dlho)
  }
}

export interface Snimka {
  readonly scena: Scena
  readonly svet: Svet
  /** Koľko z ďalšieho kroku už uplynulo; medzi krokmi sa poloha dopočíta. */
  readonly alfa: number
  readonly bezi: boolean
  readonly ozivenie: Ozivenie
  /** Označená súčiastka; má okolo seba obrys a rúčku na otáčanie. */
  readonly vybrana: Suciastka | undefined
  readonly duch: Suciastka | undefined
  /** Kam by dopadla práve nesená súčiastka. */
  readonly pristatie: Suciastka | undefined
  readonly hodiny: number
  readonly noc: boolean
  /** 2 = všetko, 0 = len to podstatné. */
  readonly jakost: number
  readonly pokoj: boolean
  /** Telesá, ktoré pred spustením drží klieštik. */
  readonly drzane: readonly number[]
}

const medzi = (a: number, b: number, t: number) => a + (b - a) * t

/** Kábel od tlačidla k tomu, čo zapne; po stlačení ním prebehne svetlo. */
function kable(k: Platno, { svet, bezi, noc }: Snimka): void {
  for (const b of svet.tlacidla) {
    const stlacene = svet.okruhy.get(b.okruh) ?? -1
    const od = bezi && stlacene >= 0 ? (svet.krokov - stlacene) * KROK : -1
    const ciele = [
      ...svet.suciastky.flatMap((s) => (s.druh === 'vetrak' ? [[s.x - kosinus(stupne(s.uhol)) * 4, s.y - sinus(stupne(s.uhol)) * 4, s.okruh ?? 0]] : s.druh === 'pas' ? [[s.x, s.y + 1.5, s.okruh ?? 0]] : [])),
      ...svet.dvierka.map((d) => [d.x - d.sirka / 2, d.y, d.okruh ?? 0]),
    ]
    for (const [cx, cy, okruh] of ciele as [number, number, number][]) {
      if (okruh !== b.okruh) continue
      const [zx, zy] = [b.x - b.s * 1.5, b.y + b.c * 1.5]
      const previs = 7 + Math.abs(cx - zx) * 0.12
      const cesta = () => {
        k.beginPath()
        k.moveTo(zx, zy)
        k.bezierCurveTo(medzi(zx, cx, 0.04), medzi(zy, cy, 0.5) + previs, medzi(zx, cx, 0.45), Math.max(zy, cy) + previs * 0.7, cx, cy)
      }
      k.lineCap = 'round'
      k.strokeStyle = 'rgb(20 16 34 / 0.24)'
      k.lineWidth = 0.9
      k.save()
      k.translate(0.7, 1.1)
      cesta()
      k.stroke()
      k.restore()
      for (const [hrubka, farba] of [[0.85, okruh === 1 ? '#1c3f78' : '#7a1e2a'], [0.42, okruh === 1 ? '#5fa4e8' : '#ec6a5e']] as const) {
        k.lineWidth = hrubka
        k.strokeStyle = farba
        cesta()
        k.stroke()
      }
      if (od < 0) continue
      k.globalAlpha = Math.max(noc ? 0.5 : 0.32, 1 - od * 1.4)
      k.lineWidth = 0.6
      k.strokeStyle = '#fff3a8'
      cesta()
      k.stroke()
      k.globalAlpha = 1
    }
  }
}

/** Prúd vzduchu: pred spustením naznačený, za behu letia pásiky a smietky. */
function prud(k: Platno, s: Pevna, ide: boolean, bezi: boolean, cas: number, jakost: number): void {
  k.save()
  k.translate(s.x, s.y)
  k.rotate(stupne(s.uhol))
  const g = k.createLinearGradient(4, 0, 4 + DOSAH_VETRA, 0)
  g.addColorStop(0, `rgb(255 255 255 / ${ide ? 0.26 : 0.17})`)
  g.addColorStop(1, 'rgb(255 255 255 / 0)')
  k.fillStyle = g
  k.beginPath()
  k.moveTo(4, -5)
  k.lineTo(4 + DOSAH_VETRA, -SIRKA_VETRA - 1.5)
  k.lineTo(4 + DOSAH_VETRA, SIRKA_VETRA + 1.5)
  k.lineTo(4, 5)
  k.fill()
  k.lineCap = 'round'
  if (!bezi) {
    k.strokeStyle = 'rgb(255 255 255 / 0.55)'
    k.lineWidth = 0.6
    for (const x of [14, 22, 30]) {
      k.globalAlpha = 1 - x / 42
      k.beginPath()
      k.moveTo(x - 1.6, -2.8)
      k.lineTo(x + 0.8, 0)
      k.lineTo(x - 1.6, 2.8)
      k.stroke()
    }
  } else if (ide) {
    const n = jakost > 1 ? 16 : 8
    for (let i = 0; i < n; i++) {
      const [pas, rychlost] = [((i * 0.618) % 1) * 2 - 1, 0.75 + ((i * 0.37) % 1) * 0.7]
      const p = (cas * rychlost * 1.5 + i * 0.291) % 1
      const x = 5 + p * DOSAH_VETRA
      const y = pas * (4.6 + p * 4.6) + Math.sin(cas * 7 + i) * 0.5
      const jas = Math.sin(p * Math.PI)
      k.globalAlpha = jas * 0.75
      if (i % 3 === 0) {
        k.fillStyle = i % 2 ? '#fff6d8' : '#ffe0a0'
        kruh(k, x, y, 0.42 + (i % 4) * 0.12)
      } else {
        k.strokeStyle = '#ffffff'
        k.lineWidth = 0.34
        k.beginPath()
        k.moveTo(x - 3 - jas * 4, y - pas * 0.5)
        k.quadraticCurveTo(x - 2, y + Math.sin(cas * 9 + i) * 0.7, x + 1.4, y)
        k.stroke()
      }
    }
  }
  k.restore()
  k.globalAlpha = 1
}

const SPRAJT_TELESA = { lopta: 'lopta', zavazie: 'zavazie' } as const

function telesoNaPlatno(k: Platno, sp: Sprajty, sn: Snimka, i: number): void {
  const t = sn.svet.telesa[i]!
  const [x, y, u] = sn.bezi ? [medzi(t.px, t.x, sn.alfa), medzi(t.py, t.y, sn.alfa), medzi(t.puhol, t.uhol, sn.alfa)] : [t.x, t.y, t.uhol]
  const cas = sn.svet.krokov * KROK
  if (t.druh === 'balonik') {
    sp.tien(k, 'balonik', x, y, 0, 1.3)
    spagat(k, x, y, sn.bezi ? cas : 0.2, false)
    return sp.kresli(k, 'balonik', x, y, Math.max(-0.35, Math.min(0.35, t.vx * 0.008)))
  }
  sp.tien(k, SPRAJT_TELESA[t.druh], x, y, 0, 1)
  // Pri náraze sa loptička na okamih splošti v smere nárazu a vráti sa.
  const s = sn.ozivenie.stlacenia[i]
  const p = s && !sn.pokoj && t.druh === 'lopta' ? kmit(cas - s.od, 30, 13) * 0.3 * s.sila : 0
  k.save()
  k.translate(x, y)
  if (s && p !== 0) {
    const smer = Math.atan2(s.ny, s.nx)
    k.translate(-s.nx * p * t.r, -s.ny * p * t.r)
    k.rotate(smer)
    k.scale(1 - p, 1 + p * 0.7)
    k.rotate(-smer)
  }
  sp.kresli(k, SPRAJT_TELESA[t.druh], 0, 0, u)
  const m = t.r / 3.2
  if (!sp.daj(SPRAJT_TELESA[t.druh]).maObrazok) sp.kresli(k, 'lesk', 0, 0, 0, m, m)
  k.restore()
}

/** Mosadzný klieštik drží loptičku, kým sa stroj nespustí. */
function kliestik(k: Platno, x: number, y: number, r: number, otvorene: number): void {
  k.save()
  // Po pustení sa stiahne dozadu, aby neprekážal očiam.
  k.globalAlpha = 1 - otvorene * 0.45
  k.lineCap = 'round'
  for (const s of [-1, 1]) {
    k.save()
    k.translate(x, y - r - 2.4)
    k.scale(1 - otvorene * 0.22, 1 - otvorene * 0.22)
    k.rotate(-s * otvorene * 0.4)
    for (const [hrubka, farba] of [[1.15, '#7a4f14'], [0.72, '#e9bd5a'], [0.24, '#fff4cc']] as const) {
      k.strokeStyle = farba
      k.lineWidth = hrubka
      k.beginPath()
      k.moveTo(0, 0)
      k.bezierCurveTo(s * (r + 1.6), 0.6, s * (r + 1.9), r * 1.4, s * (r * 0.72), r * 1.95 + 1.9)
      k.stroke()
    }
    k.restore()
  }
  skrutka(k, x, y - r - 2.4, 1.25, 0.8)
  k.restore()
}

export function nakresliDianie(k: Platno, sp: Sprajty, mierka: number, sn: Snimka): void {
  const { svet, scena, ozivenie: oz, bezi, hodiny } = sn
  k.setTransform(1, 0, 0, 1, 0, 0)
  k.clearRect(0, 0, k.canvas.width, k.canvas.height)
  k.setTransform(mierka, 0, 0, mierka, RAM * mierka, RAM * mierka)
  const cas = (svet.krokov + sn.alfa) * KROK
  const stav = (i: number): StavKresby => {
    const s = svet.suciastky[i]!
    const okruh = s.okruh ?? 0
    const od = svet.okruhy.get(okruh) ?? 0
    const h = s.druh === 'hojdacka' ? svet.hojdacky.find((x) => x.suciastka === i) : undefined
    return {
      cas: bezi ? cas : 0, bezi, pohyb: oz.pohyby.get(i), zapnute: bezi && zapnute(svet, okruh),
      odZapnutia: bezi && od >= 0 ? cas - od * KROK : 0,
      hojdacka: h && medzi(h.puhol, h.uhol, sn.alfa),
      kocky: s.druh === 'domino' ? svet.kocky.filter((x) => x.suciastka === i).map((x) => medzi(x.puhol, x.uhol, sn.alfa)) : undefined,
    }
  }
  // Balónik je za behu teleso, kreslí sa medzi loptičkami.
  const vsetky = [...svet.suciastky.keys()].filter((i) => svet.suciastky[i]!.druh !== 'balonik')

  kable(k, sn)
  for (const i of vsetky) if (svet.suciastky[i]!.druh === 'vetrak') prud(k, svet.suciastky[i]!, zapnute(svet, svet.suciastky[i]!.okruh), bezi, cas, sn.pokoj ? 0 : sn.jakost)
  for (const i of vsetky) kresliSuciastku(k, sp, svet.suciastky[i]!, stav(i), true)
  const [kx, ky] = scena.kosik
  sp.tien(k, 'kosikZad', kx, ky - KOSIK.v / 2, 0, 1.1)
  const skok = bezi && !sn.pokoj ? kmit(cas - oz.kosik, 22, 6) * 0.07 : 0
  const maKosik = sp.daj('kosik').maObrazok
  if (!maKosik) sp.kresli(k, 'kosikZad', kx, ky - (KOSIK.v / 2) * (1 - skok), 0, 1 + skok, 1 - skok)

  if (sn.duch) {
    k.save()
    k.globalAlpha = 0.42 + (sn.pokoj ? 0.1 : Math.sin(hodiny * 4) * 0.12)
    kresliSuciastku(k, sp, sn.duch, POKOJ)
    k.restore()
    obrys(k, sn.duch, '#fff3a8', 0.55, [1.6, 1.3], sn.pokoj ? 0 : hodiny * 4)
  }
  for (const i of vsetky) kresliSuciastku(k, sp, svet.suciastky[i]!, stav(i))

  for (const d of svet.dvierka) {
    const od = svet.okruhy.get(d.okruh ?? 0) ?? -1
    const p = bezi && od >= 0 ? Math.min(1, (cas - od * KROK) / 0.28) : 0
    const otvor = (1 - (1 - p) ** 2) * 1.5
    const farby = OKRUHY[d.okruh ?? 0]!
    for (const s of [-1, 1]) {
      k.save()
      k.translate(d.x, d.y)
      k.rotate(stupne(d.uhol ?? 0))
      k.translate((s * d.sirka) / 2, 0)
      k.rotate(-s * otvor)
      const m = d.sirka / 16
      if (p === 0) sp.tien(k, 'kridlo', (-s * d.sirka) / 4, 0, 0, 0.8)
      sp.kresli(k, 'kridlo', (-s * d.sirka) / 4, 0, 0, m, 1)
      k.restore()
      k.fillStyle = 'rgb(30 20 20 / 0.45)'
      kruh(k, d.x + (s * d.sirka) / 2 + 0.2, d.y + 0.3, 1.25)
      k.fillStyle = prechod(k, 0, d.y - 1, 0, d.y + 1, p > 0 ? ['#e8ffd0', '#55c05a'] : farby)
      kruh(k, d.x + (s * d.sirka) / 2, d.y, 1.05)
    }
  }

  if (bezi && !sn.pokoj && sn.jakost > 0) {
    const { stopa } = oz
    k.lineCap = 'round'
    for (let i = 1; i < stopa.length; i++) {
      const q = i / stopa.length
      const [a, b] = [stopa[i - 1]!, stopa[i]!]
      k.strokeStyle = `rgb(255 ${Math.round(150 + q * 90)} ${Math.round(110 + q * 60)} / ${q * q * 0.55})`
      k.lineWidth = q * 4.4
      k.beginPath()
      k.moveTo(a.x, a.y)
      k.lineTo(b.x, b.y)
      k.stroke()
    }
  }
  for (let i = svet.telesa.length - 1; i >= 0; i--) telesoNaPlatno(k, sp, sn, i)
  for (const i of sn.drzane) {
    const t = svet.telesa[i]!
    const [x, y] = i === 0 ? scena.lopta : scena.zavazia![i - 1]!
    kliestik(k, x, y, t.r, bezi ? Math.min(1, cas / 0.12) : 0)
  }
  sp.kresli(k, maKosik ? 'kosik' : 'kosikPred', kx, ky - (KOSIK.v / 2) * (1 - skok), 0, 1 + skok, 1 - skok)
  for (const p of oz.prach) {
    const q = p.zije / p.dlho
    k.fillStyle = `rgb(${p.farba} / ${(1 - q) * 0.75})`
    kruh(k, p.x, p.y, p.r * (0.6 + q * 1.5))
  }
  if (sn.vybrana && !bezi) vyber(k, sn.vybrana, mierka)
  if (sn.pristatie) {
    k.save()
    k.globalAlpha = 0.5
    kresliSuciastku(k, sp, sn.pristatie, POKOJ)
    k.restore()
    obrys(k, sn.pristatie, '#ffffff', 0.5, [1.4, 1.2], 0)
  }
}

function obrys(k: Platno, s: Suciastka, farba: string, hrubka: number, ciarky: number[], posun: number): void {
  const { hw, hh } = TVARY[s.druh]
  k.save()
  k.translate(s.x, s.y)
  if (TVARY[s.druh].po !== 180) k.rotate(stupne(s.uhol))
  obdlznik(k, -hw - 1.5, -hh - 1.5, hw * 2 + 3, hh * 2 + 3, 2)
  k.setLineDash(ciarky)
  k.lineDashOffset = -posun
  k.lineCap = 'round'
  k.strokeStyle = 'rgb(20 30 50 / 0.35)'
  k.lineWidth = hrubka * 2
  k.stroke()
  k.strokeStyle = farba
  k.lineWidth = hrubka
  k.stroke()
  k.restore()
}

/** Miesto mosadznej rúčky, ktorou sa vybraná súčiastka otáča; nesmie vyjsť zo steny. */
export function rucka(s: Suciastka): readonly [number, number] | undefined {
  const { hw, hh, po, poloh } = TVARY[s.druh]
  if (po === 0 || poloh < 3) return undefined
  const u = stupne(s.uhol)
  const [c, d] = [Math.cos(u), Math.sin(u)]
  const miesta = hw > hh * 1.5 ? [[hw + 6, 0], [-hw - 6, 0]] : [[0, -hh - 7], [0, hh + 7]]
  const body = miesta.map(([x, y]) => [s.x + x! * c - y! * d, s.y + x! * d + y! * c] as const)
  return body.find(([x, y]) => x > 2 && x < SIRKA - 2 && y > 2 && y < STOL - 2) ?? body[0]
}

function vyber(k: Platno, s: Suciastka, mierka: number): void {
  obrys(k, s, '#ffffff', 0.55, [], 0)
  const r = rucka(s)
  if (!r) return
  k.strokeStyle = 'rgb(255 255 255 / 0.75)'
  k.lineWidth = 0.45
  k.setLineDash([1, 1])
  k.beginPath()
  k.moveTo(s.x, s.y)
  k.lineTo(...r)
  k.stroke()
  k.setLineDash([])
  // Rúčka má na každom displeji aspoň veľkosť prsta.
  const v = Math.max(2.6, Math.min(4, (11 / mierka) * (devicePixelRatio || 1)))
  k.fillStyle = 'rgb(16 12 30 / 0.35)'
  kruh(k, r[0] + 0.5, r[1] + 0.9, v)
  k.fillStyle = prechod(k, r[0], r[1] - v, r[0], r[1] + v, ['#fff6cf', '#f0c565', '#a8701c'])
  kruh(k, r[0], r[1], v)
  k.strokeStyle = '#5b3507'
  k.lineWidth = v * 0.17
  k.lineCap = 'round'
  k.beginPath()
  k.arc(r[0], r[1], v * 0.52, -2.4, 1.9)
  k.stroke()
  k.beginPath()
  k.moveTo(r[0] - v * 0.7, r[1] + v * 0.28)
  k.lineTo(r[0] - v * 0.18, r[1] + v * 0.5)
  k.lineTo(r[0] - v * 0.24, r[1] + v * 0.95)
  k.stroke()
}
