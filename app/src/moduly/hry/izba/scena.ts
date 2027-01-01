// SPDX-License-Identifier: MPL-2.0
// Zo zapísanej izby urobí obraz: postaví steny a podlahu, drží v pamäti premietnuté kusy nábytku, nájde okná a lampy
// a skladá z toho plátno, obrázky do palety aj hotový obrázok na uloženie.

import { type Kus as KusPlatna, type Lampa, naraz, type Obdlznik, type Okno, Platno, type Pohlad, premietni, premietniPo, type Sprajt, tiene, type Tiene } from './kresli'
import { type Izba, type Kus, type Nater, type Podlaha, podorys, VELKOSTI, type Vzor, VYSKA } from './logika'
import { povrch } from './materialy'
import { naX, naY, otoc } from './pohlad'
import { type Latka, type RGB, Siet } from './siet'
import { tvar } from './tvary'
import { type Farba, type IdVeci, VECI } from './veci'

/** Farba steny a farba vzoru na nej. */
export const STENY: Readonly<Record<Nater, readonly [RGB, RGB]>> = {
  biela: [[247, 243, 235], [222, 208, 186]],
  krem: [[244, 230, 204], [226, 190, 138]],
  zelena: [[196, 212, 190], [232, 238, 222]],
  modra: [[188, 208, 224], [236, 242, 246]],
  ruzova: [[244, 212, 206], [252, 238, 232]],
  horcica: [[240, 208, 140], [252, 236, 200]],
  tehla: [[222, 158, 132], [244, 210, 190]],
  nocna: [[92, 112, 146], [228, 206, 150]],
}
const OBKLAD: Readonly<Record<Nater, RGB>> = { biela: [214, 170, 118], krem: [190, 138, 92], zelena: [214, 170, 118], modra: [244, 241, 234], ruzova: [248, 244, 238], horcica: [168, 116, 76], tehla: [150, 98, 66], nocna: [168, 116, 76] }
const CISLO_VZORU: Readonly<Record<Vzor, number>> = { hladka: 0, pasiky: 1, kvety: 2, hviezdy: 3, obluky: 4, listy: 5, obklad: 6, lamely: 7, kachlicky: 8, tehla: 9 }
export function latkaSteny(vzor: Vzor, nater: Nater): Latka {
  const [f, g] = STENY[nater]
  const n = CISLO_VZORU[vzor]
  // Kvety a vzory na svetlej stene potrebujú výraznejšiu farbu.
  const druha: RGB = vzor === 'obklad' || vzor === 'lamely' ? OBKLAD[nater] : vzor === 'kachlicky' ? (nater === 'biela' || nater === 'krem' ? [170, 200, 196] : [250, 248, 242]) : vzor === 'kvety' && (nater === 'biela' || nater === 'krem') ? [226, 142, 130] : vzor === 'tehla' ? [f[0] * 0.8, f[1] * 0.78, f[2] * 0.76] : g
  return { d: 'stena', f, g: druha, n }
}
export const PODLAHA: Readonly<Record<Podlaha, Latka>> = {
  dub: { d: 'podlaha', n: 0, f: [222, 184, 134] },
  orech: { d: 'podlaha', n: 0, f: [158, 108, 74] },
  biela: { d: 'podlaha', n: 0, f: [232, 222, 206] },
  stromcek: { d: 'podlaha', n: 1, f: [218, 176, 124] },
  stromcekorech: { d: 'podlaha', n: 1, f: [150, 102, 70] },
  dlazba: { d: 'podlaha', n: 2, f: [232, 226, 214] },
  sach: { d: 'podlaha', n: 3, f: [240, 236, 228], g: [104, 110, 118] },
  hexagon: { d: 'podlaha', n: 5, f: [206, 222, 220], g: [112, 162, 166] },
  terazzo: { d: 'podlaha', n: 6, f: [238, 232, 222] },
  krem: { d: 'podlaha', n: 4, f: [226, 208, 180] },
  modra: { d: 'podlaha', n: 4, f: [142, 168, 196] },
  zelena: { d: 'podlaha', n: 4, f: [158, 182, 148] },
}
/** Hrúbka stien. */
const HR = 9
const SPODOK = 13

function miestnost(izba: Izba): Siet {
  const s = new Siet()
  const { a: A, b: B } = VELKOSTI[izba.velkost]
  const [rez, sokel, zaklad]: Latka[] = [{ d: 'farba', f: [250, 246, 238] }, { d: 'farba', f: [250, 247, 240] }, { d: 'farba', f: [222, 206, 184] }]
  s.kv(zaklad!, -HR, A, -HR, B, -SPODOK, -0.1, 1)
  s.kv(rez!, -HR, A, -HR, -0.1, -0.1, VYSKA, 0.8)
  s.kv(rez!, -HR, -0.1, -HR, B, -0.1, VYSKA, 0.8)
  const stena = latkaSteny(izba.vzor, izba.nater)
  s.plocha(stena, [0, 0, 0], [A, 0, 0], [A, 0, VYSKA - 0.5], [0, 0, VYSKA - 0.5])
  s.plocha(stena, [0, B, 0], [0, 0, 0], [0, 0, VYSKA - 0.5], [0, B, VYSKA - 0.5])
  s.plocha(PODLAHA[izba.podlaha], [0, B, 0], [A, B, 0], [A, 0, 0], [0, 0, 0])
  s.kv(sokel!, 0, A, 0, 1.7, 0, 9, 0.9, 2)
  s.kv(sokel!, 0, 1.7, 0, B, 0, 9, 0.9, 2)
  return s
}

/** Najväčšia mierka, pri ktorej sa izba zmestí do plochy, a kde bude jej zadný roh. */
export function umiestni(izba: Pick<Izba, 'velkost'>, w: number, h: number, okraj: number): Pohlad {
  const { a: A, b: B } = VELKOSTI[izba.velkost]
  const [x0, x1, y0, y1] = [naX(-HR, B), naX(A, -HR), naY(-HR, -HR, VYSKA), naY(A, B, -SPODOK)]
  const m = Math.min((w - 2 * okraj) / (x1 - x0), (h - 2 * okraj) / (y1 - y0))
  return { m, x0: (w - (x0 + x1) * m) / 2, y0: (h - (y0 + y1) * m) / 2 }
}

const TIENE = new Map<string, Tiene>()
function tieneKusa(k: Kus): Tiene | undefined {
  const v = VECI[k.id]
  // Koberec leží na zemi, tieň nemá; okno a obraz netienia, aby nezakryli svoje slnko.
  if (v.kde === 'koberec' || v.sklo) return undefined
  const kluc = `${k.id}|${k.r}`
  let t = TIENE.get(kluc)
  if (!t) TIENE.set(kluc, (t = tiene(tvar(k.id, k.f), k.r, v.r[0], v.r[1])))
  return t
}
const FARBA_SVETLA: Partial<Record<IdVeci, readonly [number, number, number]>> = { akvarium: [0.5, 0.85, 1], mesiac: [1, 0.78, 0.5] }
const SVETLA: readonly [number, number, number] = [1.12, 0.74, 0.37]

/** Drží premietnuté kusy jednej mierky; pri zmene veľkosti plátna sa začne znova. */
export class Kresliar {
  private readonly sprajty = new Map<string, Sprajt>()
  private zaklad: { readonly kluc: string; readonly sprajt: Sprajt } | undefined
  constructor(readonly m: number) {}

  private kluc(k: Kus, noc: boolean) {
    return `${k.id}|${k.r}|${k.f}|${noc && VECI[k.id].sklo ? 1 : 0}`
  }
  sprajt(k: Kus, noc: boolean): Sprajt {
    const kluc = this.kluc(k, noc)
    let s = this.sprajty.get(kluc)
    if (!s) {
      const [w, d] = VECI[k.id].r
      s = premietni(tvar(k.id, k.f), k.r, w, d, this.m, noc)
      if (this.sprajty.size > 130) this.sprajty.delete(this.sprajty.keys().next().value!)
      this.sprajty.set(kluc, s)
    }
    return s
  }
  private *podklad(izba: Izba, p: Pohlad, w: number, h: number): Generator<undefined, Sprajt> {
    const vyrez = [Math.floor(-p.x0), Math.floor(-p.y0), Math.ceil(w - p.x0), Math.ceil(h - p.y0)] as const
    const kluc = [izba.velkost, izba.vzor, izba.nater, izba.podlaha, ...vyrez].join()
    if (this.zaklad?.kluc !== kluc) this.zaklad = { kluc, sprajt: yield* premietniPo(miestnost(izba), 0, 0, 0, this.m, false, vyrez) }
    return this.zaklad.sprajt
  }
  /** Pripraví, čo stihne do času `dokedy`; `true`, keď je hotové všetko. */
  priprav(izba: Izba, noc: boolean, dokedy: number): boolean {
    for (const k of izba.kusy) {
      if (this.sprajty.has(this.kluc(k, noc))) continue
      if (performance.now() > dokedy) return false
      this.sprajt(k, noc)
      tieneKusa(k)
    }
    return true
  }

  /** Namaľuje izbu na plátno. Kusy v `okrem` a tie, ktoré ešte nie sú pripravené, vynechá. */
  *maluj(platno: Platno, p: Pohlad, izba: Izba, noc: boolean, okrem: ReadonlySet<number> = new Set(), oblast?: Obdlznik): Generator<undefined, void> {
    const kusy: KusPlatna[] = []
    const lampy: Lampa[] = []
    const okna: Okno[] = []
    izba.kusy.forEach((k, i) => {
      if (okrem.has(i)) return
      const s = this.sprajty.get(this.kluc(k, noc))
      if (!s) return
      const v = VECI[k.id]
      const t = tieneKusa(k)
      kusy.push({ cislo: i + 1, sprajt: s, tiene: t, a: k.a, b: k.b, z: k.z, ...(v.svetlo && { svieti: k.s }) })
      if (v.sklo) {
        const od = k.r ? k.b : k.a
        okna.push({ lava: k.r === 1, u0: od + v.sklo[0], u1: od + v.sklo[1], z0: k.z + v.sklo[2], z1: k.z + v.sklo[3] })
      }
      if (v.svetlo && k.s)
        for (const [x, y, z, sila, r, bok] of v.svetlo) {
          const [a, b] = otoc(x, y, k.r, v.r[0], v.r[1])
          lampy.push({ a: k.a + a, b: k.b + b, z: k.z + z, sila: noc ? sila : sila * 0.16, r, bok, farba: FARBA_SVETLA[k.id] ?? SVETLA })
        }
    })
    const { a: sirka, b: dlzka } = VELKOSTI[izba.velkost]
    yield* platno.maluj(p, yield* this.podklad(izba, p, platno.w, platno.h), { sirka, dlzka, vyska: VYSKA, kusy, lampy, okna, noc }, oblast)
  }
  /** Časť plátna, kam siaha kus aj s tieňom. */
  oblast(p: Pohlad, k: Kus): Obdlznik {
    const [w, d] = podorys(k)
    const h = VECI[k.id].r[2]
    const o = 38 + h * 0.62
    const [x0, x1] = [naX(k.a, k.b + d) - o, naX(k.a + w, k.b) + o]
    const [y0, y1] = [naY(k.a, k.b, k.z + h) - o, naY(k.a + w, k.b + d, k.z) + o + k.z * 0.6]
    return [Math.floor(p.x0 + x0 * p.m), Math.floor(p.y0 + y0 * p.m), Math.ceil(p.x0 + x1 * p.m), Math.ceil(p.y0 + y1 * p.m)]
  }
}

/** Mäkká žiara okolo zapnutých lámp, priamo do plátna. */
export function ziara(k: CanvasRenderingContext2D, p: Pohlad, izba: Izba, okrem: ReadonlySet<number> = new Set()): void {
  k.save()
  k.globalCompositeOperation = 'lighter'
  izba.kusy.forEach((q, i) => {
    const v = VECI[q.id]
    if (!v.svetlo || !q.s || okrem.has(i)) return
    for (const [x, y, z, sila] of v.svetlo) {
      const [a, b] = otoc(x, y, q.r, v.r[0], v.r[1])
      const [X, Y] = [p.x0 + naX(q.a + a, q.b + b) * p.m, p.y0 + naY(q.a + a, q.b + b, q.z + z) * p.m]
      const r = (34 + 30 * sila) * p.m
      const f = (FARBA_SVETLA[q.id] ?? [1, 0.68, 0.34]).map((c) => Math.round(c * 255)).join()
      const g = k.createRadialGradient(X, Y, 0, X, Y, r)
      g.addColorStop(0, `rgba(${f},0.2)`)
      g.addColorStop(0.35, `rgba(${f},0.1)`)
      g.addColorStop(1, `rgba(${f},0)`)
      k.fillStyle = g
      k.fillRect(X - r, Y - r, 2 * r, 2 * r)
    }
  })
  k.restore()
}

/** Zopár kusov bez izby na priehľadnom plátne: do palety a pod prst. `x` a `y` je miesto rohu prvého kusa na plátne. */
export interface Vyrez {
  readonly platno: HTMLCanvasElement
  readonly x: number
  readonly y: number
}
export function vyrez(veci: readonly Kus[], sprajt: (k: Kus) => Sprajt, m: number, K: number): Vyrez {
  const [prvy] = veci as [Kus]
  const s = veci.map((k) => {
    const q = sprajt(k)
    const [a, b, z] = [k.a - prvy.a, k.b - prvy.b, k.z - prvy.z]
    return { k, q, a, b, z, cislo: 1, x: Math.round(naX(a, b) * m) + q.x, y: Math.round(naY(a, b, z) * m) + q.y }
  })
  const [x0, y0] = [Math.min(...s.map((q) => q.x)) - 2, Math.min(...s.map((q) => q.y)) - 2]
  const [w, h] = [Math.max(...s.map((q) => q.x + q.q.w)) + 2 - x0, Math.max(...s.map((q) => q.y + q.q.h)) + 2 - y0]
  const p = { m, x0: -x0, y0: -y0 }
  const P = new Platno(w, h, K)
  const [sirka, dlzka] = podorys(prvy)
  // Rozmer v premietaní sa ráta okolo prvého kusa, preto sú tu aj záporné miesta.
  const kusy = s.map(({ k, q, a, b, z, cislo }) => ({ cislo, sprajt: q, tiene: tieneKusa(k), a, b, z, ...(VECI[k.id].svetlo && { svieti: k.s }) }))
  naraz(P.maluj(p, undefined, { sirka, dlzka, vyska: VYSKA, kusy, lampy: [], okna: [], noc: false }))
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  c.getContext('2d')!.putImageData(P.obraz, 0, 0)
  return { platno: c, x: -x0, y: -y0 }
}

const IKONY = new Map<string, HTMLCanvasElement>()
/** Obrázok veci do palety, najviac w × h bodov. Drobnosti sú väčšie, než sú oproti skrini naozaj, aby ich bolo vidieť. */
export function ikona(id: IdVeci, f: Farba, w: number, h: number): HTMLCanvasElement {
  const kluc = `${id}|${f}|${w}|${h}`
  let c = IKONY.get(kluc)
  if (!c) {
    const [x, y, z] = VECI[id].r
    const r = VECI[id].kde === 'stena' || x < y ? 1 : 0
    const m = Math.min((w - 6) / ((x + y) * Math.SQRT1_2), (h - 6) / ((x + y) * Math.SQRT1_2 * 0.5878 + z * 0.809))
    const [w1, d1] = [x, y]
    c = vyrez([{ id, f, r, a: 0, b: 0, z: 0, s: true }], (k) => premietni(tvar(k.id, k.f), k.r, w1, d1, m, false), m, 2).platno
    IKONY.set(kluc, c)
  }
  return c
}

/** Obrys kusa na zvýraznenie vybraného; okraj je `r` bodov na každú stranu. */
export function obrys(s: Sprajt, r: number, farby: readonly (readonly [string, number])[]): HTMLCanvasElement {
  const maska = document.createElement('canvas')
  maska.width = s.w
  maska.height = s.h
  const d = new ImageData(s.w, s.h)
  const o = new Uint32Array(d.data.buffer)
  for (let i = 0; i < o.length; i++) if (s.farba[i]) o[i] = 0xffffffff
  maska.getContext('2d')!.putImageData(d, 0, 0)
  const c = document.createElement('canvas')
  c.width = s.w + 2 * r
  c.height = s.h + 2 * r
  const k = c.getContext('2d')!
  for (const [f, hr] of farby) {
    const t = document.createElement('canvas')
    t.width = c.width
    t.height = c.height
    const q = t.getContext('2d')!
    for (let i = 0; i < 20; i++) q.drawImage(maska, r + Math.cos((i * Math.PI) / 10) * hr, r + Math.sin((i * Math.PI) / 10) * hr)
    q.globalCompositeOperation = 'source-in'
    q.fillStyle = f
    q.fillRect(0, 0, t.width, t.height)
    k.drawImage(t, 0, 0)
  }
  k.globalCompositeOperation = 'destination-out'
  k.drawImage(maska, r, r)
  return c
}

/** Vzorka steny alebo podlahy do palety; `mier` je bodov na centimeter. */
export function vzorka(l: Latka, w: number, h: number, mier: number): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const d = new ImageData(w, h)
  const o = new Uint32Array(d.data.buffer)
  const stena = l.d === 'stena'
  // Obklad a kachličky siahajú len do pol steny, vzorka ukáže ich horný okraj.
  const z0 = stena && (l.n === 6 || l.n === 8) ? (l.n === 6 ? 76 : 112) : 8
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) o[y * w + x] = (povrch(l, 3 + x / mier, stena ? 0 : y / mier, z0 + (h - y) / mier, 0, stena ? 1 : 0, stena ? 0 : 1, 0, 0, mier, false) | 0xff000000) >>> 0
  c.getContext('2d')!.putImageData(d, 0, 0)
  return c
}

/** Pozadie za izbou: mäkký prechod, tieň pod podlahou a v noci hviezdy. */
export function pozadie(k: CanvasRenderingContext2D, w: number, h: number, p: Pohlad, izba: Pick<Izba, 'velkost'>, noc: boolean): void {
  const g = k.createRadialGradient(w * 0.38, h * 0.2, 0, w * 0.5, h * 0.5, Math.hypot(w, h) * 0.62)
  for (const [t, f] of noc ? ([[0, '#3a4378'], [0.55, '#262c58'], [1, '#171a3a']] as const) : ([[0, '#fff8ea'], [0.55, '#f6e6cd'], [1, '#e6cdaf']] as const)) g.addColorStop(t, f)
  k.fillStyle = g
  k.fillRect(0, 0, w, h)
  const { a: A, b: B } = VELKOSTI[izba.velkost]
  const [sx, sy] = [p.x0 + naX(A / 2, B / 2) * p.m, p.y0 + naY(A / 2, B / 2, -44) * p.m]
  const [rx, ry] = [(A + B) * 0.7071 * 0.56 * p.m, (A + B) * 0.7071 * 0.34 * p.m]
  k.save()
  k.translate(sx, sy)
  k.scale(1, ry / rx)
  const t = k.createRadialGradient(0, 0, rx * 0.45, 0, 0, rx)
  t.addColorStop(0, noc ? 'rgb(6 8 28 / 0.6)' : 'rgb(92 60 40 / 0.34)')
  t.addColorStop(1, noc ? 'rgb(6 8 28 / 0)' : 'rgb(92 60 40 / 0)')
  k.fillStyle = t
  k.fillRect(-rx, -rx, 2 * rx, 2 * rx)
  k.restore()
}

/** Celá izba na nové plátno: náhľad aj obrázok na uloženie. */
export function celaIzba(izba: Izba, noc: boolean, w: number, h: number, K: number, okraj = w * 0.045): HTMLCanvasElement {
  const p = umiestni(izba, w, h, okraj)
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const k = c.getContext('2d')!
  pozadie(k, w, h, p, izba, noc)
  const platno = new Platno(w, h, K)
  const kr = new Kresliar(p.m)
  kr.priprav(izba, noc, Infinity)
  naraz(kr.maluj(platno, p, izba, noc))
  const o = document.createElement('canvas')
  o.width = w
  o.height = h
  o.getContext('2d')!.putImageData(platno.obraz, 0, 0)
  k.drawImage(o, 0, 0)
  if (noc) ziara(k, p, izba)
  return c
}
