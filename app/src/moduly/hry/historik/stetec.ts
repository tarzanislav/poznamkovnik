// SPDX-License-Identifier: MPL-2.0
// Štetec Historika: krátke slová na kreslenie do plátna. Svetlo ide zľava hore, každá vec stojí nohami na (0, 0) a rastie nahor
// do záporných y. Textúry (kameň, slama, šindeľ) majú zárodok, preto vyzerá tá istá vec vždy rovnako.

import { nahodaZo } from '../nahoda'

export type Vypln = string | CanvasGradient

const zasoba = new Map<string, string>()
/** Svetlejšia (k > 0, do tepla) alebo tmavšia (k < 0, do chladna) farba. */
export function sv(hex: string, k: number): string {
  const kluc = hex + k
  let v = zasoba.get(kluc)
  if (!v) {
    const n = parseInt(hex.slice(1), 16)
    const do_ = k > 0 ? [255, 246, 220] : [26, 28, 52]
    v = `#${[n >> 16, (n >> 8) & 255, n & 255].map((c, i) => Math.round(c + (do_[i]! - c) * Math.abs(k)).toString(16).padStart(2, '0')).join('')}`
    zasoba.set(kluc, v)
  }
  return v
}

export class Stetec {
  readonly c: CanvasRenderingContext2D
  constructor(c: CanvasRenderingContext2D) {
    this.c = c
    c.lineCap = 'round'
    c.lineJoin = 'round'
  }
  #prechod(g: CanvasGradient, f: readonly string[]): CanvasGradient {
    f.forEach((x, i) => g.addColorStop(f.length < 2 ? 0 : i / (f.length - 1), x))
    return g
  }
  /** Prechod zhora nadol, zľava doprava a od stredu von. */
  dole = (y0: number, y1: number, ...f: string[]): CanvasGradient => this.#prechod(this.c.createLinearGradient(0, y0, 0, y1), f)
  bok = (x0: number, x1: number, ...f: string[]): CanvasGradient => this.#prechod(this.c.createLinearGradient(x0, 0, x1, 0), f)
  stred = (x: number, y: number, r: number, ...f: string[]): CanvasGradient => this.#prechod(this.c.createRadialGradient(x - r * 0.3, y - r * 0.35, 0, x, y, r), f)

  /** Tvar zapísaný ako cesta SVG. */
  tvar(d: string, f?: Vypln, ciara?: string, hrubka = 1): this {
    const p = new Path2D(d)
    if (f) {
      this.c.fillStyle = f
      this.c.fill(p)
    }
    if (ciara) {
      this.c.strokeStyle = ciara
      this.c.lineWidth = hrubka
      this.c.stroke(p)
    }
    return this
  }
  ciara(d: string, f: string, hrubka = 1.5): this {
    return this.tvar(d, undefined, f, hrubka)
  }
  obd(x: number, y: number, w: number, h: number, f: Vypln, r = 0): this {
    this.c.fillStyle = f
    this.c.beginPath()
    if (r) this.c.roundRect(x, y, w, h, r)
    else this.c.rect(x, y, w, h)
    this.c.fill()
    return this
  }
  oval(x: number, y: number, rx: number, ry: number, f: Vypln, otoc = 0): this {
    this.c.fillStyle = f
    this.c.beginPath()
    this.c.ellipse(x, y, rx, ry, otoc, 0, 7)
    this.c.fill()
    return this
  }
  kruznica(x: number, y: number, r: number, f: string, hrubka = 1.5): this {
    this.c.strokeStyle = f
    this.c.lineWidth = hrubka
    this.c.beginPath()
    this.c.arc(x, y, r, 0, 7)
    this.c.stroke()
    return this
  }
  /** Skupina posunutá, zväčšená a otočená; záporná šírka ju preklopí. */
  sk(x: number, y: number, co: () => void, sx = 1, sy = Math.abs(sx), otoc = 0): this {
    this.c.save()
    this.c.translate(x, y)
    if (otoc) this.c.rotate(otoc)
    this.c.scale(sx, sy)
    co()
    this.c.restore()
    return this
  }
  orez(d: string, co: () => void): this {
    this.c.save()
    this.c.clip(new Path2D(d))
    co()
    this.c.restore()
    return this
  }
  sila(k: number, co: () => void): this {
    const pred = this.c.globalAlpha
    this.c.globalAlpha = pred * k
    co()
    this.c.globalAlpha = pred
    return this
  }
  /** Mäkký tieň na zemi, posunutý doprava od svetla. */
  tien(sirka: number, x = 0, vyska = Math.min(11, 3 + sirka * 0.05)): this {
    const { c } = this
    c.save()
    c.translate(x + sirka * 0.1, 0)
    c.scale(1, vyska / (sirka * 0.62))
    const g = c.createRadialGradient(0, 0, sirka * 0.12, 0, 0, sirka * 0.62)
    g.addColorStop(0, 'rgb(28 30 50 / 0.42)')
    g.addColorStop(0.6, 'rgb(28 30 50 / 0.22)')
    g.addColorStop(1, 'rgb(28 30 50 / 0)')
    c.fillStyle = g
    c.beginPath()
    c.arc(0, 0, sirka * 0.62, 0, 7)
    c.fill()
    c.restore()
    return this
  }

  // ── Textúry v obdĺžniku; tvar im dá orez. ──
  /** Múr z kameňov alebo tehál. */
  mur(x: number, y: number, w: number, h: number, farba: string, { rad = 7, zarodok = 1, rozdiel = 0.16, tehla = false } = {}): this {
    const r = nahodaZo(zarodok)
    this.obd(x, y, w, h, sv(farba, -0.22))
    const c = this.c
    c.save()
    c.beginPath()
    c.rect(x, y, w, h)
    c.clip()
    for (let j = 0; j * rad < h; j++) {
      let px = x - r() * rad * 1.6
      while (px < x + w) {
        const sirka = tehla ? rad * 2.1 : rad * (1.1 + r() * 1.3)
        const k = (r() - 0.45) * rozdiel * 2
        this.obd(px + 0.5, y + j * rad + 0.5, sirka - 1, rad - 1, sv(farba, k), tehla ? 0.6 : rad * 0.28)
        if (!tehla && r() > 0.5) this.obd(px + 1.2, y + j * rad + 1, sirka * 0.6, 1, 'rgb(255 250 230 / 0.28)', 0.5)
        px += sirka
      }
    }
    c.restore()
    return this
  }
  /** Zvislé alebo vodorovné dosky. */
  dosky(x: number, y: number, w: number, h: number, farba: string, { sirka = 7, zvislo = true, zarodok = 2 } = {}): this {
    const r = nahodaZo(zarodok)
    this.obd(x, y, w, h, sv(farba, -0.3))
    for (let i = 0; i * sirka < (zvislo ? w : h); i++) {
      const k = (r() - 0.5) * 0.24
      const d = Math.min(sirka - 0.8, (zvislo ? w : h) - i * sirka)
      if (zvislo) this.obd(x + i * sirka, y, d, h, sv(farba, k), 0.8).obd(x + i * sirka + 0.6, y, 0.8, h, 'rgb(255 240 205 / 0.22)')
      else this.obd(x, y + i * sirka, w, d, this.dole(y + i * sirka, y + (i + 1) * sirka, sv(farba, k + 0.16), sv(farba, k - 0.1)), sirka * 0.3)
    }
    return this
  }
  /** Slamená alebo trstinová strecha: husté ťahy po spáde. */
  slama(x: number, y: number, w: number, h: number, farba = '#c99a4e', zarodok = 3, sklon = 0): this {
    const r = nahodaZo(zarodok)
    this.obd(x, y, w, h, this.dole(y, y + h, sv(farba, 0.18), sv(farba, -0.28)))
    const n = Math.round((w * h) / 9)
    for (let i = 0; i < n; i++) {
      const [px, py, d] = [x + r() * w, y + r() * h, 5 + r() * 8]
      this.ciara(`M${px} ${py}l${sklon * d + (r() - 0.5) * 2} ${d}`, r() > 0.5 ? sv(farba, 0.34) : sv(farba, -0.34), 0.7)
    }
    return this
  }
  /** Šindle alebo škridly v radoch. */
  skridly(x: number, y: number, w: number, h: number, farba: string, { rad = 6, zarodok = 4, okruhle = true } = {}): this {
    const r = nahodaZo(zarodok)
    this.obd(x, y, w, h, sv(farba, -0.35))
    for (let j = Math.ceil(h / rad); j >= 0; j--) {
      const py = y + j * rad
      for (let i = -1; i * rad < w + rad; i++) {
        const px = x + i * rad + (j % 2 ? rad / 2 : 0)
        this.obd(px + 0.3, py - 1, rad - 0.6, rad * 1.1, sv(farba, (r() - 0.5) * 0.3 + 0.06 - (i * rad) / w * 0.16), okruhle ? [0, 0, rad * 0.45, rad * 0.45] as unknown as number : 0.6)
      }
    }
    return this
  }
}
