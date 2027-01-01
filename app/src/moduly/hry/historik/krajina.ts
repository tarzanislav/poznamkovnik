// SPDX-License-Identifier: MPL-2.0
// Krajina Rieky času: nebo, hory, kopce, stromy, rieka a počasie. Každá zastávka má svoju náladu a medzi nimi sa farby
// plynulo menia. Veci sú raz nakreslené do zásobníka, preto posúvanie nesekne ani na lacnom telefóne.

import { nahodaZo } from '../nahoda'
import { kluc, type Obdobie, type Umiestnenie, type Zastavka, ZASTAVKY } from './logika'
import { type MenoVeci, vec } from './predmety'
import { holy, smrek, strom } from './stavby'
import { Stetec } from './stetec'

export const ROZSTUP = 480
/** Brehy rieky v bodoch sveta; y = 0 je zem, na ktorej stoja stavby. */
const BREH = 58
const DNO = 110

type F3 = readonly [number, number, number]
interface Nalada {
  readonly nebo: readonly [F3, F3, F3]
  readonly kopce: readonly [F3, F3, F3]
  readonly trava: readonly [F3, F3]
  readonly voda: readonly [F3, F3]
  /** Poloha slnka v podiele obrazu a jeho farba. */
  readonly slnko: readonly [number, number, number, number, number]
  /** Závoj cez celý svet: farba a sila. */
  readonly zavoj: readonly [number, number, number, number]
  readonly oblaky: number
  readonly sneh: number
}
const h = (x: string): F3 => [parseInt(x.slice(0, 2), 16), parseInt(x.slice(2, 4), 16), parseInt(x.slice(4, 6), 16)]
const n = (nebo: string, kopce: string, trava: string, voda: string, slnko: Nalada['slnko'], zavoj: Nalada['zavoj'] = [0, 0, 0, 0], oblaky = 0.9, sneh = 0): Nalada => {
  const f = (s: string) => s.split(' ').map(h)
  return { nebo: f(nebo) as unknown as Nalada['nebo'], kopce: f(kopce) as unknown as Nalada['kopce'], trava: f(trava) as unknown as Nalada['trava'], voda: f(voda) as unknown as Nalada['voda'], slnko, zavoj, oblaky, sneh }
}
const LETO = '8fb0c8 7da88c 5f9a56'
const JESEN = 'a8a4b8 c49a62 b07a3c'
const JAR = '9cbcd4 92be8c 74ac5c'
const ZIMA = 'b4c4dc c8d6e8 dfe8f4'
const NALADY: Readonly<Record<string, Nalada>> = {
  kelti: n('5fa8dc a8d4ec fbe7c0', LETO, '9cc460 5f8f3c', '7cc0d8 2f7a9c', [0.2, 0.2, 255, 244, 200]),
  samo: n('6a94c4 d8c4b4 fbc98a', JESEN, 'c8b054 8a7a34', '9cb4c4 3f6f8c', [0.78, 0.34, 255, 214, 150], [120, 60, 20, 0.06]),
  morava: n('58b0e4 b4e0f0 f4f2d8', JAR, 'a8d468 5f9a40', '84ccdc 2f84a4', [0.26, 0.16, 255, 250, 214]),
  hrady: n('4f9cd8 9cd0ec fdeec4', LETO, '94c058 5a8a3a', '78bcd8 2c7498', [0.72, 0.17, 255, 246, 206]),
  karol: n('4a8cc8 c4cce0 fdd8a4', LETO, 'a4c060 648c3e', '8cb8cc 33708f', [0.2, 0.3, 255, 226, 160], [140, 80, 20, 0.05]),
  husiti: n('7890b4 d0bcb0 f0b878', JESEN, 'bca650 7c6c30', '94a8b4 3c6480', [0.8, 0.36, 255, 200, 130], [110, 50, 20, 0.08], 1),
  pevnosti: n('4c98dc a8d4f0 fdf0cc', LETO, 'b4c464 7a9440', '78b8d4 2c7094', [0.3, 0.15, 255, 248, 214]),
  bane: n('7ca4cc c4d8ec f4e8e4', ZIMA, 'f4f8ff c0cfe6', 'a4c4d8 4a7896', [0.74, 0.28, 255, 240, 220], [60, 80, 140, 0.05], 0.9, 1),
  terezia: n('64b4e8 bce4f4 fbf0dc', JAR, 'acd86c 629e42', '88d0e0 3488a8', [0.24, 0.17, 255, 250, 220]),
  obrodenie: n('5a98d0 ccd8dc fde0a0', LETO, 'b8c858 6c9038', '84bcc8 30728c', [0.76, 0.28, 255, 232, 160], [140, 90, 10, 0.05]),
  para: n('7c9cbc d4c4b4 f4c088', JESEN, 'c0a854 7e6c34', '98acb4 3e667e', [0.2, 0.32, 255, 210, 150], [100, 60, 30, 0.07], 1),
  republika: n('5c9cd8 b8d8ec fbe4b4', JESEN, 'ccb85c 8c8038', '88bcd0 36769a', [0.7, 0.2, 255, 240, 190]),
  vojna: n('3c4a70 6c7898 a8a4b4', '6a7898 8c9ab8 a8b8d4', 'cdd8ec 8fa2c4', '6a84a4 2c4464', [0.72, 0.24, 220, 226, 240], [20, 28, 70, 0.3], 0.5, 1),
  osmasedem: n('7488a0 a8b4bc d4ccbc', '8c9cac 88a08c 748c64', '9cac64 667a42', '8ca0ac 40607a', [0.3, 0.22, 240, 236, 220], [50, 56, 80, 0.14], 1),
  november: n('1c2450 4a4478 c07a78', '4a5080 5c5470 5f5048', '8c8050 544a34', '5a6088 222c54', [0.8, 0.2, 255, 246, 220], [20, 20, 70, 0.3], 0.3),
  dvastaty: n('5ca4dc c0dcf0 fce4cc', ZIMA, 'f2f7ff bccce4', 'a0c8dc 42789c', [0.5, 0.3, 255, 236, 200], [60, 80, 140, 0.03], 0.8, 1),
  europa: n('48a4e4 a4dcf4 f4f6dc', JAR, 'a4d85c 5c9c3c', '7cc8e0 2a80a8', [0.24, 0.15, 255, 250, 216]),
}
const zmes = (a: F3, b: F3, k: number): F3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]
const rgb = (f: F3, a = 1) => `rgb(${f.map(Math.round).join(' ')} / ${a})`
const miesaj = <T extends readonly F3[]>(a: T, b: T, k: number) => a.map((x, i) => zmes(x, b[i]!, k)) as unknown as T
function nalada(p: number): Nalada {
  const i = Math.max(0, Math.min(ZASTAVKY.length - 1, Math.floor(p)))
  const a = NALADY[ZASTAVKY[i]!.id]!
  const b = NALADY[ZASTAVKY[Math.min(ZASTAVKY.length - 1, i + 1)]!.id]!
  const q = Math.max(0, Math.min(1, (p - i - 0.18) / 0.64))
  const k = q * q * (3 - 2 * q)
  const c = (x: number, y: number) => x + (y - x) * k
  return { nebo: miesaj(a.nebo, b.nebo, k), kopce: miesaj(a.kopce, b.kopce, k), trava: miesaj(a.trava, b.trava, k), voda: miesaj(a.voda, b.voda, k), slnko: a.slnko.map((x, j) => c(x, b.slnko[j]!)) as unknown as Nalada['slnko'], zavoj: a.zavoj.map((x, j) => (j === 3 ? c(x, b.zavoj[3]) : a.zavoj[3] === 0 ? b.zavoj[j]! : b.zavoj[3] === 0 ? x : c(x, b.zavoj[j]!))) as unknown as Nalada['zavoj'], oblaky: c(a.oblaky, b.oblaky), sneh: c(a.sneh, b.sneh) }
}

// ── Zásobník kresieb ──
interface Sprajt {
  readonly platno: HTMLCanvasElement
  readonly x: number
  readonly y: number
  readonly w: number
  readonly h: number
}
const zasobnik = new Map<string, Sprajt>()
let bodov = 0
function doZasoby(meno: string, mierka: number, w: number, v: number, co: (s: Stetec) => void): Sprajt {
  const k = `${meno}|${mierka.toFixed(3)}`
  let s = zasobnik.get(k)
  if (!s) {
    if (bodov > 14e6) {
      zasobnik.clear()
      bodov = 0
    }
    const platno = document.createElement('canvas')
    platno.width = Math.ceil(w * mierka)
    platno.height = Math.ceil((v + 22) * mierka)
    const c = platno.getContext('2d')!
    c.scale(mierka, mierka)
    c.translate(w / 2, v)
    co(new Stetec(c))
    s = { platno, x: -w / 2, y: -v, w, h: v + 22 }
    bodov += platno.width * platno.height
    zasobnik.set(k, s)
  }
  return s
}
/** Nehybná časť veci; hýbe sa len to, čo kreslí jej `z`. */
export function kresliVec(c: CanvasRenderingContext2D, meno: MenoVeci, mierka: number): void {
  const v = vec(meno)
  const s = doZasoby(meno, mierka, v.w + 56, v.h + 16, v.k)
  c.drawImage(s.platno, s.x, s.y, s.platno.width / mierka, s.platno.height / mierka)
}
/** Uvoľní pamäť pri odchode. */
export const zahodZasobu = (): void => {
  zasobnik.clear()
  bodov = 0
}

const vlna = (x: number, z: number) => Math.sin(x * 0.011 + z) * 0.55 + Math.sin(x * 0.027 + z * 2.3) * 0.28 + Math.sin(x * 0.061 + z * 4.1) * 0.12
const hreben = (x: number) => {
  const a = Math.abs(((x * 0.0071 + 1000.3) % 1) - 0.5) * 2
  const b = Math.abs(((x * 0.0173 + 1000.7) % 1) - 0.5) * 2
  const e = Math.abs(((x * 0.043 + 1000.1) % 1) - 0.5) * 2
  return a * 0.6 + b * 0.28 + e * 0.12
}
interface Strom {
  readonly x: number
  readonly y: number
  readonly v: number
  readonly druh: number
}
const STROMY: readonly Strom[] = (() => {
  const r = nahodaZo(1918)
  return Array.from({ length: ZASTAVKY.length * 4 + 8 }, (_, i) => {
    const od = (i - 4) * (ROZSTUP / 4)
    return { x: od + r() * 90 - ROZSTUP / 2, y: -18 - r() * 16, v: 74 + r() * 58, druh: Math.floor(r() * 5) }
  })
})()
/** Strom alebo krík podľa ročného obdobia miesta, na ktorom stojí. */
function kresliStrom(c: CanvasRenderingContext2D, o: Obdobie, druh: number, v: number, mierka: number): void {
  const V = 132
  const meno = `strom-${o}-${druh}`
  const s = doZasoby(meno, mierka, 130, V + 6, (q) => {
    if (druh === 4 || (o === 'zima' && druh === 2)) smrek(q, 0, V, o === 'zima')
    else if (o === 'zima') holy(q, 0, V * 0.82, true)
    else strom(q, 0, V, { jar: ['#a8d05c', '#8cc454', '#f4bccc', '#98cc64'], leto: ['#7fb04a', '#6aa04a', '#8cb850', '#5f9a54'], jesen: ['#e0963c', '#cc6a34', '#e0b840', '#b8a844'] }[o][druh]!, druh + 1)
  })
  const k = v / V
  c.save()
  c.scale(k, k)
  c.drawImage(s.platno, s.x, s.y, s.platno.width / mierka, s.platno.height / mierka)
  c.restore()
}
/** Kopovitý oblak: rovná spodná strana v tieni, hore niekoľko osvetlených kôp. */
export function kopovity(s: Stetec, r: () => number, k: number): void {
  const kopy = [[-38, -9, 12], [34, -8, 11], [-20, -19, 17], [18, -17, 16], [-2, -27, 20], [30, -12, 9], [-46, -5, 7], [44, -4, 7]].map(([x, y, q]) => [x! * k, y! - r() * 5, q! + r() * 4] as const)
  const telo = 'M-54-6C-54 3-40 4 0 4S56 3 56-5 40-14 0-14-54-14-54-6Z'
  s.sk(0, 0, () => s.tvar(telo, 'rgb(168 188 216 / 0.95)'), k, 1)
  for (const [x, y, q] of kopy) s.oval(x, y + 2.5, q, q * 0.9, s.dole(y - q, y + q, '#eef4fc', '#b8cae4'))
  for (const [x, y, q] of kopy) {
    const g = s.c.createRadialGradient(x - q * 0.35, y - q * 0.4, 0, x - q * 0.1, y - q * 0.1, q)
    g.addColorStop(0, '#ffffff')
    g.addColorStop(0.55, 'rgb(255 255 255 / 0.92)')
    g.addColorStop(1, 'rgb(255 255 255 / 0)')
    s.oval(x, y, q, q, g)
  }
}
const oblak = (i: number) => (s: Stetec) => {
  const r = nahodaZo(40 + i)
  kopovity(s, r, 1 + i * 0.16)
}

export const mierkaSveta = (w: number, v: number): number => Math.max(v / 540, Math.min(v / 344, w / 336))

export interface Pohlad {
  /** Stred obrazu v bodoch sveta; zastávka i je na i × ROZSTUP. */
  readonly x: number
  readonly cas: number
  readonly pohyb: boolean
  readonly objavene: (k: string) => boolean
  readonly vybrane?: string | undefined
  /** Koľko sekúnd je vec vybraná; prvú chvíľu poskočí. */
  readonly vybraneOd?: number
  readonly ostrost: number
}
export const poradie = (z: Zastavka): readonly Umiestnenie[] => [...z.veci].sort((a, b) => (a.y ?? 0) - (b.y ?? 0))

export function kresliRieku(c: CanvasRenderingContext2D, w: number, v: number, p: Pohlad): void {
  const m = mierkaSveta(w, v)
  const [W, H] = [w / m, v / m]
  const hore = DNO - H
  const q = p.x / ROZSTUP
  const nal = nalada(q)
  const s = new Stetec(c)
  const t = p.pohyb ? p.cas : 0.8
  const hustota = m * p.ostrost
  c.save()
  c.scale(m, m)
  c.translate(0, -hore)
  // nebo a slnko
  s.obd(0, hore, W, H, s.dole(hore, 10, ...nal.nebo.map((x) => rgb(x))))
  const [sx, sy] = [nal.slnko[0] * W, hore + nal.slnko[1] * (H - 130)]
  const farbaSlnka = [nal.slnko[2], nal.slnko[3], nal.slnko[4]] as F3
  const g = c.createRadialGradient(sx, sy, 0, sx, sy, 170)
  g.addColorStop(0, rgb(farbaSlnka, 0.85))
  g.addColorStop(0.14, rgb(farbaSlnka, 0.42))
  g.addColorStop(1, rgb(farbaSlnka, 0))
  s.obd(0, hore, W, H, g).oval(sx, sy, 17, 17, rgb(zmes(farbaSlnka, [255, 255, 255], 0.55)))
  // hviezdy v tme
  if (nal.zavoj[3] > 0.2) {
    const r = nahodaZo(68)
    for (let i = 0; i < 60; i++) s.sila((nal.zavoj[3] - 0.2) * 7 * (0.4 + r() * 0.6), () => s.oval(r() * W, hore + r() * (H - 190), 0.8, 0.8, '#f4f0e0'))
  }
  // oblaky
  for (let i = 0; i < 7; i++) {
    const sirka = 7 * 190
    const x = ((((i * 190 - p.x * 0.07 + t * 2.2) % sirka) + sirka) % sirka) - 190
    if (x > W + 90) continue
    const o = doZasoby(`oblak-${i % 3}`, hustota, 170, 74, oblak(i % 3))
    const k = 0.62 + (i % 4) * 0.16
    s.sila(nal.oblaky * 0.9, () => s.sk(x, hore + 64 + ((i * 53) % 90) * Math.min(1, H / 480), () => c.drawImage(o.platno, o.x, o.y, o.w, o.h), k))
  }
  // vtáky v lete a na jar
  if (nal.sneh < 0.4 && nal.zavoj[3] < 0.2) for (let i = 0; i < 4; i++) {
    const x = ((((i * 47 + t * 13 - p.x * 0.2) % (W + 200)) + W + 200) % (W + 200)) - 60
    const y = hore + H * 0.3 + Math.sin(t * 0.7 + i) * 5 + i * 8
    const k = Math.sin(t * 6 + i * 1.7) * 3.4
    s.ciara(`M${x - 6} ${y - k}Q${x - 2} ${y - 3} ${x} ${y}Q${x + 2} ${y - 3} ${x + 6} ${y - k}`, 'rgb(60 66 92 / 0.6)', 1.3)
  }
  // hory so snehom
  const pas = (rychlost: number, y: number, vyska: number, f: (x: number) => number, farba: CanvasGradient | string, krok = 5) => {
    c.beginPath()
    c.moveTo(-2, DNO)
    for (let x = -4; x <= W + krok; x += krok) c.lineTo(x, y - f(x + p.x * rychlost) * vyska)
    c.lineTo(W + 4, DNO)
    c.fillStyle = farba
    c.fill()
  }
  const hory = nal.kopce[0]
  const vysoko = 104 + Math.max(0, Math.min(64, (H - 360) * 0.34))
  const fh = (x: number) => hreben(x) + 0.05 * Math.sin(x * 0.2)
  pas(0.12, -44, vysoko, fh, s.dole(-44 - vysoko, -40, rgb(zmes(hory, [255, 255, 255], 0.12)), rgb(zmes(hory, nal.nebo[2], 0.5))), 4)
  c.save()
  c.beginPath()
  c.moveTo(0, hore)
  for (let x = -6; x <= W + 6; x += 3) {
    const q_ = x + p.x * 0.12
    const zub = Math.abs(((q_ / 13) % 1 + 1) % 1 - 0.5) * 11 + Math.abs(((q_ / 31) % 1 + 1) % 1 - 0.5) * 15
    c.lineTo(x, -44 - (0.66 - nal.sneh * 0.26) * vysoko + zub - 8)
  }
  c.lineTo(W, hore)
  c.clip()
  pas(0.12, -44, vysoko, fh, rgb([246, 250, 255], 0.88), 4)
  c.restore()
  // kopce
  pas(0.3, -44, 34, (x) => vlna(x, 1) + 0.5, s.dole(-84, -20, rgb(nal.kopce[1]), rgb(zmes(nal.kopce[1], nal.kopce[2], 0.5))))
  const les = zmes(nal.kopce[1], nal.sneh > 0.5 ? [110, 140, 170] : [40, 80, 70], 0.34)
  c.fillStyle = rgb(les)
  for (let i = Math.floor((p.x * 0.3) / 9) - 1; i * 9 - p.x * 0.3 < W + 10; i++) {
    const husto = Math.sin(i * 0.21) + Math.sin(i * 0.077 + 2)
    if (husto < 0.5) continue
    const [x, y] = [i * 9 - p.x * 0.3, -44 - (vlna(i * 9, 1) + 0.5) * 34 + 3]
    const k = 7 + ((i * 7919) % 5)
    c.beginPath()
    c.moveTo(x - 4.5, y)
    c.lineTo(x, y - k * 1.6)
    c.lineTo(x + 4.5, y)
    c.fill()
  }
  pas(0.6, -24, 26, (x) => vlna(x * 1.3, 3) + 0.35, s.dole(-52, 0, rgb(zmes(nal.kopce[2], [255, 250, 210], 0.14)), rgb(nal.kopce[2])))
  // zem
  pas(1, -19, 6, (x) => vlna(x * 1.6, 5), s.dole(-24, BREH, rgb(nal.trava[0]), rgb(zmes(nal.trava[0], nal.trava[1], 0.5)), rgb(nal.trava[1])), 8)
  // cesta popri rieke
  const cesta = zmes([222, 196, 148], [244, 248, 255], nal.sneh * 0.75)
  c.beginPath()
  for (let x = -8; x <= W + 8; x += 8) c.lineTo(x, 13 + vlna((x + p.x - W / 2) * 2, 8) * 3)
  for (let x = W + 8; x >= -8; x -= 8) c.lineTo(x, 39 + vlna((x + p.x - W / 2) * 2, 9) * 3)
  c.fillStyle = s.dole(10, 42, rgb(cesta, 0.35), rgb(cesta, 0.95), rgb(zmes(cesta, [120, 90, 60], 0.2), 0.6))
  c.fill()
  const lavy = p.x - W / 2
  // steblá a kvety
  for (let i = Math.floor(lavy / 11); i * 11 < lavy + W + 11; i++) {
    const r = Math.abs(Math.sin(i * 127.1) * 43758.5453) % 1
    const r2 = Math.abs(Math.sin(i * 311.7) * 12543.123) % 1
    const [x, y] = [i * 11 + r * 9 - lavy, r2 > 0.5 ? 45 + r * 9 : -12 + r * 18]
    if (nal.sneh > 0.5) s.oval(x, y, 6 + r * 5, 1.4, 'rgb(255 255 255 / 0.6)')
    else {
      s.ciara(`M${x} ${y}l-2-5M${x} ${y}v-6.500M${x} ${y}l2.300-4.600`, rgb(zmes(nal.trava[1], [255, 255, 190], r * 0.3), 0.85), 1.1)
      if (r > 0.66) s.oval(x + 1, y - 7, 1.9, 1.9, ['#fff6e0', '#f0a0b4', '#ffd75e', '#b4a0f0'][Math.floor(r2 * 4)]!)
    }
  }
  const obdobie = (x: number) => ZASTAVKY[Math.max(0, Math.min(ZASTAVKY.length - 1, Math.round(x / ROZSTUP)))]!
  for (const d of STROMY) {
    const x = d.x - lavy
    if (x < -70 || x > W + 70) continue
    const z = obdobie(d.x)
    s.sk(x, d.y, () => kresliStrom(c, z.obdobie, d.druh, d.v, hustota))
  }
  // veci zastávok
  const zive: (() => void)[] = []
  const znacky: (() => void)[] = []
  const prva = Math.max(0, Math.floor((lavy - 300) / ROZSTUP))
  for (let i = prva; i < ZASTAVKY.length && i * ROZSTUP < lavy + W + 320; i++) {
    const z = ZASTAVKY[i]!
    for (const x of poradie(z)) {
      const px = i * ROZSTUP + x.x - lavy
      const v_ = vec(x.vec)
      const k = x.k ?? 1
      if (px < -v_.w * k || px > W + v_.w * k) continue
      const meno = x.id && kluc(z, x)
      const jeVybrana = meno !== undefined && meno === p.vybrane
      const od = p.vybraneOd ?? 9
      const skok = jeVybrana && p.pohyb && od < 0.5 ? Math.sin((od / 0.5) * Math.PI) * 7 : 0
      const vo_vzduchu = (x.y ?? 0) < -60
      const dych = v_.zije && p.pohyb ? Math.sin(t * 1.7 + x.x) * 0.006 : 0
      const py = (x.y ?? 0) - skok + (vo_vzduchu ? Math.sin(t * 0.9) * 5 : 0)
      const kresli = (co: () => void) => s.sk(px, py, co, x.otoc ? -k : k, k * (1 + dych))
      if (jeVybrana) {
        const r = Math.max(46, v_.h * k * 0.72)
        const z_ = c.createRadialGradient(px, py - v_.h * k * 0.45, r * 0.2, px, py - v_.h * k * 0.45, r * 1.25)
        z_.addColorStop(0, 'rgb(255 246 190 / 0.85)')
        z_.addColorStop(1, 'rgb(255 240 170 / 0)')
        s.obd(px - r * 1.3, py - v_.h * k * 0.45 - r * 1.3, r * 2.6, r * 2.6, z_)
      }
      kresli(() => kresliVec(c, x.vec, hustota))
      if (v_.z) zive.push(() => kresli(() => v_.z!(s, t)))
      if (meno && !p.objavene(meno) && !jeVybrana) znacky.push(() => {
        const puls = p.pohyb ? (t * 0.7 + i * 0.3 + x.x * 0.01 + 9) % 1 : 0.4
        const zx = px + (x.bod ?? 0)
        const y = Math.max(hore + 14, Math.min(py - v_.h * k - 11, 0)) + (p.pohyb ? Math.sin(t * 2 + x.x) * 1.5 : 0)
        s.sila(1 - puls, () => s.kruznica(zx, y, 6.5 + puls * 10, z.ticha ? '#ffffff' : '#ffe28a', 2))
        s.oval(zx, y + 1, 7.4, 7.4, 'rgb(30 24 60 / 0.35)').oval(zx, y, 7, 7, s.stred(zx, y, 8, '#fffbe6', z.ticha ? '#e4eaf4' : '#ffd24a', z.ticha ? '#9aa8c0' : '#dd9312')).kruznica(zx, y, 7, '#ffffff', 1.4).oval(zx, y, 2.2, 2.2, '#ffffff')
      })
    }
  }
  // rieka
  const breh = (x: number) => BREH + vlna((x + lavy) * 2.1, 6) * 2.6
  c.beginPath()
  for (let x = -6; x <= W + 6; x += 6) c.lineTo(x, breh(x) - 3.5)
  c.lineTo(W + 6, DNO + 2)
  c.lineTo(-6, DNO + 2)
  c.fillStyle = rgb(zmes(cesta, [110, 84, 60], 0.42))
  c.fill()
  c.beginPath()
  for (let x = -6; x <= W + 6; x += 6) c.lineTo(x, breh(x) + 1)
  c.lineTo(W + 6, DNO + 2)
  c.lineTo(-6, DNO + 2)
  c.fillStyle = s.dole(BREH, DNO, rgb(zmes(nal.voda[0], nal.nebo[2], 0.35)), rgb(nal.voda[0]), rgb(nal.voda[1]))
  c.fill()
  for (let j = 0; j < 7; j++) {
    const y = BREH + 7 + j * 6.6
    for (let i = Math.floor((lavy * 1.02) / 46) - 1; i * 46 < lavy * 1.02 + W + 60; i++) {
      const r = Math.abs(Math.sin(i * 91.7 + j * 47.3) * 1543.7) % 1
      const a = 0.5 + 0.5 * Math.sin(t * (1 + r) + i * 2 + j)
      const x = i * 46 + r * 40 + Math.sin(t * 0.5 + j) * 7 - lavy * 1.02
      s.sila(a * 0.55, () => s.obd(x, y, 9 + r * 22, 1.5 + j * 0.1, rgb(zmes(nal.nebo[2], [255, 255, 255], 0.5)), 1))
    }
  }
  // loď pláva s človekom a mení sa podľa doby
  const l = obdobie(p.x)
  const blizko = Math.abs(p.x / ROZSTUP - Math.round(p.x / ROZSTUP))
  const lod = vec(l.lod)
  s.sila(Math.min(1, (0.5 - blizko) * 9), () => s.sk(W * 0.5 + Math.sin(t * 0.3) * 5, DNO - 17 + Math.sin(t * 1.3) * 1.4, () => {
    kresliVec(c, l.lod, hustota)
    lod.z?.(s, t)
  }, Math.min(0.82, 50 / lod.h), Math.min(0.82, 50 / lod.h), Math.sin(t * 1.1) * 0.014))
  s.sila(0.5, () => s.ciara(`M${W / 2 - 44} ${DNO - 9}q10-3 20 0t20 0t20 0t20 0`, '#ffffff', 1.6))
  // závoj večera alebo zimy a až potom svetlá
  if (nal.zavoj[3] > 0.005) s.obd(0, hore, W, H, `rgb(${nal.zavoj.slice(0, 3).map(Math.round).join(' ')} / ${nal.zavoj[3]})`)
  for (const x of zive) x()
  // počasie
  const pocasie = obdobie(p.x)
  if (p.pohyb) for (let i = 0; i < 26; i++) {
    const r = Math.abs(Math.sin(i * 78.233) * 43758.5) % 1
    const r2 = Math.abs(Math.sin(i * 39.425) * 24634.6) % 1
    const x = ((((r * W + Math.sin(t * (0.5 + r2) + i) * 16 - p.x * 0.5 + t * 6) % W) + W) % W)
    const y = hore + ((r2 * H + t * (pocasie.obdobie === 'zima' ? 24 + r * 16 : 17 + r * 12)) % H)
    if (pocasie.obdobie === 'zima') s.sila(Math.min(1, nal.sneh * 1.2), () => s.oval(x, y, 1.2 + r * 1.3, 1.2 + r * 1.3, 'rgb(255 255 255 / 0.85)'))
    else if (pocasie.obdobie !== 'leto' && i < 9) s.sk(x, y, () => s.oval(0, 0, 3.2, 1.9, pocasie.obdobie === 'jar' ? '#fbd0dc' : ['#e0963c', '#cc6a34', '#e0b840'][i % 3]!), 1, 1, t * (1 + r) + i)
  }
  for (const x of znacky) x()
  // trstina v popredí
  const tr = lavy * 1.35
  for (let i = Math.floor(tr / 210) - 1; i * 210 < tr + W + 60; i++) {
    const r = Math.abs(Math.sin(i * 57.3) * 9731.7) % 1
    const x = i * 210 + r * 120 - tr
    const f = nal.sneh > 0.5 ? '#8c8468' : rgb(zmes(nal.trava[1], [20, 50, 40], 0.45))
    for (let j = 0; j < 7; j++) {
      const [dx, v1] = [j * 4.5 - 13, 30 + ((j * 37 + i * 13) % 22)]
      const ohyb = dx * 0.5 + Math.sin(t * 1.2 + j + i) * 2
      s.ciara(`M${x + dx} ${DNO + 3}Q${x + dx} ${DNO - v1 * 0.5} ${x + dx + ohyb} ${DNO - v1}`, f, 2)
      if (j % 3 === 1) s.sk(x + dx + ohyb, DNO - v1, () => s.obd(-1.8, -9, 3.6, 11, '#7a4f2c', 1.8))
    }
  }
  c.restore()
}
