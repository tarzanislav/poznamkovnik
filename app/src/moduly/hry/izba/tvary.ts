// SPDX-License-Identifier: MPL-2.0
// Ako vyzerá každý kus nábytku. Súradnice sú v centimetroch: x zľava doprava, y od steny k človeku, z hore. Rozmery a kódy
// sú vo veci.ts, tvary skladá siet.ts a povrch dodá materialy.ts.

import { type Druh, type Kapsula, type Latka, type Prstenec, type RGB, Siet } from './siet'
import { type Farba, FARBY, type IdVeci } from './veci'

const zasoba = new Map<string, Latka>()
/** Ten istý materiál je vždy ten istý objekt. */
function m(d: Druh, f: RGB, g?: RGB, n?: number): Latka {
  const k = `${d}|${f.join()}|${g?.join() ?? ''}|${n ?? ''}`
  let l = zasoba.get(k)
  if (!l) zasoba.set(k, (l = { d, f, ...(g && { g }), ...(n !== undefined && { n }) }))
  return l
}
const { PI, cos, sin } = Math
const F = (i: Farba): RGB => FARBY[i].f
/** Svetlejší alebo tmavší odtieň. */
const od = (f: RGB, k: number): RGB => f.map((x) => Math.round(k > 1 ? x + (255 - x) * (k - 1) : x * k)) as unknown as RGB
const DUB = m('drevo', F('dub'))
const ORECH = m('drevo', F('orech'))
const BIELA = m('latka', [246, 243, 236])
const PORCELAN = m('lesk', [250, 249, 246])
const CHROM = m('kov', [206, 212, 218])
const MOSADZ = m('kov', [222, 180, 104])
const TMAVY = m('kov', [74, 74, 82])
const GUMA = m('farba', [52, 52, 58])
const HLINA = m('farba', [92, 68, 52])
const PLATNA = m('lesk', [232, 226, 214])

interface C {
  readonly id: Farba
  readonly f: RGB
  /** Drevo alebo náter podľa farby. */
  readonly D: Latka
  /** Čalúnenie v zvolenej farbe. */
  readonly L: Latka
  readonly noc: boolean
}
type V3 = readonly [number, number, number]

function nohy(s: Siet, l: Latka, x0: number, x1: number, y0: number, y1: number, h: number, r0 = 1.3, r1 = 2, sikmo = 0) {
  for (const [x, y, a, b] of [[x0, y0, -1, -1], [x1, y0, 1, -1], [x0, y1, -1, 1], [x1, y1, 1, 1]] as const) s.tr(l, [[x + a * sikmo, y + b * sikmo, 0], [x, y, h]], [r0, r1], 10)
}
/** Šev okolo vankúša. */
function sev(s: Siet, l: Latka, x0: number, x1: number, y0: number, y1: number, z: number, r: number, h = 0.55) {
  const b: V3[] = []
  for (let c = 0; c < 4; c++) for (let i = 0; i <= 3; i++) {
    const u = ((c + i / 3) * PI) / 2
    b.push([(c === 0 || c === 3 ? x1 - r : x0 + r) + cos(u) * r, (c < 2 ? y1 - r : y0 + r) + sin(u) * r, z])
  }
  b.push(b[0]!)
  s.tr(l, b, h, 5)
}
/** Dvierka s rámom a vpadnutou výplňou na prednej strane y. */
function dvierka(s: Siet, l: Latka, x0: number, x1: number, z0: number, z1: number, y: number, ram = 5) {
  s.kv(l, x0, x1, y - 1.2, y + 0.6, z0, z1, 0.4)
  for (const [a, b, c, d] of [[x0, x0 + ram, z0, z1], [x1 - ram, x1, z0, z1], [x0 + ram - 0.4, x1 - ram + 0.4, z0, z0 + ram], [x0 + ram - 0.4, x1 - ram + 0.4, z1 - ram, z1]] as const) s.kv(l, a, b, y - 1, y + 2, c, d, 0.5)
}
/** Päťcípa hviezda na zvislej ploche. */
function hviezda(s: Siet, l: Latka, x: number, y: number, z: number, r: number) {
  const q = (i: number, k: number): V3 => [x + sin((i * PI) / 5) * r * k, y, z + cos((i * PI) / 5) * r * k]
  for (let i = 0; i < 10; i += 2) s.plocha(l, [x, y, z], q(i + 1, 0.48), q(i, 1), q(i - 1, 0.48))
}
const knopka = (s: Siet, l: Latka, x: number, y: number, z: number, r = 1.5) => (s.tr(l, [[x, y - 1, z], [x, y + 1.4, z]], r * 0.5, 6), s.gula(l, x, y + 2, z, r, r, 10))
const madlo = (s: Siet, l: Latka, x0: number, x1: number, y: number, z: number, r = 0.7) => s.tr(l, [[x0, y - 1, z], [x0, y + 2, z], [x1, y + 2, z], [x1, y - 1, z]], r, 7)
const madloZ = (s: Siet, l: Latka, x: number, y: number, z0: number, z1: number, r = 0.8) => s.tr(l, [[x, y - 1, z0], [x, y + 2.4, z0], [x, y + 2.4, z1], [x, y - 1, z1]], r, 7)

/** Pohovka a kreslo: n vankúšov na sedenie, zaoblené opierky, šev po okraji. */
function pohovka(s: Siet, c: C, w: number, d: number, n: number) {
  const { L } = c
  const svetle = m('latka', od(c.f, 1.1))
  const tmava = m('latka', od(c.f, 0.8))
  nohy(s, DUB, 9, w - 9, 11, d - 10, 13, 1.5, 2.6, 1.5)
  s.kv(L, 5, w - 5, 9, d - 5, 11, 31, 3, 2)
  const ru = 17
  s.tam(0, 20, 20, 7, 0, 0, () => s.kv(L, 4, w - 4, -17, 1, -2, 61, 8, 3))
  for (const x of [1, w - ru - 1]) s.kv(L, x, x + ru, 6, d - 2, 12, 58, 7.5, 3)
  const sir = (w - 2 * ru - 3) / n
  for (let i = 0; i < n; i++) {
    const x = ru + 1.5 + i * sir
    s.kv(svetle, x + 0.4, x + sir - 0.4, 20, d - 0.5, 29, 45, 6, 3)
    sev(s, tmava, x + 1.6, x + sir - 1.6, 22, d - 1.2, 41.6, 5)
    s.tam(x + sir / 2, 27, 62, 12, 0, 0, () => {
      s.van(svetle, 0, 0, 0, sir / 2 - 0.6, 9.5, 20, 0.34, 0.5, 24)
      s.van(tmava, 0, 8.7, 2, 1.3, 1, 1.3, 1, 1, 8)
    })
  }
}
/** Posteľ: čelo, rám, matrac, vankúše a prikrývka s prehnutým okrajom. */
function postel(s: Siet, c: C, w: number, d: number, vankusov: number, celo: number) {
  const ram = vankusov > 1 ? ORECH : DUB
  const tmava = m('latka', od(c.f, 0.78))
  nohy(s, ram, 6, w - 6, 6, d - 6, 16, 1.8, 2.6)
  s.kv(ram, 1, w - 1, 2, d - 1, 14, 29, 1.6)
  if (vankusov > 1) {
    s.kv(m('latka', od(c.f, 0.92)), 0, w, 0.5, 9, 18, celo, 3.5, 3)
    for (let i = 1; i < 6; i++) s.tr(tmava, [[(w * i) / 6, 9, 30], [(w * i) / 6, 9, celo - 5]], 0.5, 5)
  } else {
    s.kv(ram, 0, w, 1, 5, 14, celo, 2, 2)
    s.kv(ram, 6, w - 6, 4, 6.4, 40, celo - 8, 1.2)
    s.kv(ram, 0, w, d - 4, d - 0.5, 14, 42, 2, 2)
  }
  s.kv(BIELA, 3, w - 3, 8, d - 5, 27, 46, 5, 3)
  const sir = (w - 10) / vankusov
  for (let i = 0; i < vankusov; i++) s.tam(5 + sir * (i + 0.5), 29, 51, 12, 0, 0, () => s.van(BIELA, 0, 0, 0, sir / 2 - 2, 17, 7, 0.32, 0.8, 24))
  // Prikrývka padá cez okraj, pri nohách je zložená deka.
  s.kv(m('latka', c.f, od(c.f, 1.5), vankusov > 1 ? 0 : 4), 0.5, w - 0.5, 54, d - 4.4, 22, 51, 6, 3)
  s.kv(m('latka', od(c.f, 1.62)), 0.2, w - 0.2, 50, 68, 23, 53, 5, 3)
  for (const y of [68]) s.tr(tmava, [[2, y, 52], [w / 2, y + 0.4, 52.3], [w - 2, y, 52]], 0.5, 5)
  s.kv(m('pletenie', vankusov > 1 ? [240, 226, 200] : od(c.f, 1.35), od(c.f, 0.82), 5), -0.2, w + 0.2, d - 62, d - 28, 20, 54, 4.5, 3)
  for (let i = 0; i < 9; i++) s.tr(m('latka', od(c.f, 1.4)), [[-0.2, d - 60 + i * 3.8, 21], [-0.4, d - 60 + i * 3.8 + 0.5, 15]], 0.5, 4)
  if (vankusov > 1) {
    s.tam(w / 2 - 20, 42, 59, 28, 0, -4, () => s.van(m('latka', od(c.f, 1.25), od(c.f, 0.85), 1), 0, 0, 0, 20, 7, 18, 0.34, 0.55, 22))
    s.tam(w / 2 + 21, 42, 59, 28, 0, 5, () => s.van(m('latka', F('horcica')), 0, 0, 0, 20, 7, 18, 0.34, 0.55, 22))
  }
}
/** Kniha na výšku aj poležiačky. */
const KNIHY: readonly RGB[] = [[196, 94, 78], [86, 124, 158], [222, 174, 92], [110, 146, 118], [236, 224, 202], [136, 104, 150], [70, 84, 112], [214, 142, 132], [92, 158, 154], [168, 118, 80]]
function rad(s: Siet, x0: number, x1: number, y0: number, y1: number, z: number, h: number, seed: number) {
  let x = x0
  for (let i = 0; x < x1 - 2.4; i++) {
    const q = (n: number) => (((seed * 31 + i * 17 + n * 7) * 7919) % 101) / 101
    const t = Math.min(x1 - x, 2.4 + q(1) * 2.6)
    const v = h * (0.72 + q(2) * 0.27)
    const l = m('kniha', KNIHY[(seed * 3 + i * 7 + Math.floor(q(3) * 3)) % 10]!)
    if (x + t > x1 - 4 && q(4) > 0.35) {
      s.tam(x + 0.5, 0, z, 0, -11, 0, () => s.kv(l, 0, t, y0, y1 - q(5) * 3, 0.4, v, 0.5))
      break
    }
    s.kv(l, x + 0.1, x + t - 0.1, y0, y1 - q(5) * 3, z, z + v, 0.5)
    x += t
  }
}
function crepnik(s: Siet, c: C, x: number, y: number, z: number, r: number, h: number, noha = false) {
  const l = m('lesk', c.f, od(c.f, 0.8), c.id === 'biela' || c.id === 'krem' ? 0 : 0)
  if (noha) {
    nohy(s, DUB, x - r * 0.62, x + r * 0.62, y - r * 0.62, y + r * 0.62, z + 12, 1.1, 1.5, 2)
    z += 9
  }
  s.rot(l, x, y, [[r * 0.62, z], [r * 0.72, z + 1], [r * 0.95, z + h * 0.7], [r, z + h - 2], [r, z + h], [r - 1.4, z + h], [r - 1.8, z + h - 3]], 28, true)
  s.rot(HLINA, x, y, [[r - 1.6, z + h - 3.4], [r * 0.5, z + h - 2.2], [0, z + h - 1.8]], 20)
  return z + h - 2.5
}
/** Kuchynská skrinka bez dvierok: sokel, telo a pracovná doska. */
function spodna(s: Siet, c: C, w: number, d = 60) {
  s.kv(m('farba', [66, 62, 64]), 1, w - 1, 2, d - 7, 0, 9, 0.4)
  s.kv(c.D, 0, w, 0, d - 3, 8, 86, 0.3)
  s.kv(m('drevo', [196, 146, 96]), 0, w, 0, d, 86, 90, 0.9, 2)
}
function kohutik(s: Siet, l: Latka, x: number, y: number, z: number, h: number, dl: number) {
  s.rot(l, x, y, [[2.6, z], [2.6, z + 1.5], [1.5, z + 2.4]], 14)
  const b: V3[] = [[x, y, z + 1], [x, y, z + h - dl / 2]]
  for (let i = 1; i <= 8; i++) b.push([x, y + dl / 2 - (cos((i / 8) * PI) * dl) / 2, z + h - dl / 2 + (sin((i / 8) * PI) * dl) / 2])
  b.push([x, y + dl, z + h - dl / 2 - 4])
  s.tr(l, b, 1.15, 9)
}
/** Lampové tienidlo: svieti zvnútra, hore a dole má obrubu. */
function tienidlo(s: Siet, f: RGB, x: number, y: number, z: number, r0: number, r1: number, h: number) {
  const l = m('svetlo', od(f, 1.45))
  s.rot(l, x, y, [[r0, z], [r1, z + h]], 30, true)
  s.rot(m('svetlo', [255, 240, 206]), x, y, [[r1 - 0.8, z + h], [r1 - 1.4, z + h - 1], [0, z + h - 2]], 24)
  for (const [r, q] of [[r0, z], [r1, z + h]] as const) s.obruc(m('latka', od(f, 0.82)), x, y, r, q, 0.7)
}
function pismenaKocky(s: Siet, x: number, y: number, z: number, a: number, f: RGB, rz: number) {
  s.tam(x, y, z, 0, 0, rz, () => {
    const [l, v] = [m('farba', f), m('farba', od(f, 1.62))]
    s.kv(l, -a, a, -a, a, 0, 2 * a, 1, 2)
    for (const r of [0, 90, 180, 270]) s.tam(0, 0, a, 0, 0, r, () => s.kv(v, -a * 0.66, a * 0.66, a - 1, a + 0.15, -a * 0.66, a * 0.66, 0.1))
    s.kv(v, -a * 0.66, a * 0.66, -a * 0.66, a * 0.66, 2 * a - 1, 2 * a + 0.15, 0.1)
  })
}

const LIST: readonly [RGB, RGB] = [[74, 142, 82], [50, 112, 66]]
const TVARY: Readonly<Record<IdVeci, (s: Siet, c: C) => void>> = {
  // ─────────── sedenie ───────────
  stolicka(s, { L, f }) {
    for (const x of [6, 34]) {
      s.tr(DUB, [[x + (x < 20 ? -1.5 : 1.5), 37, 0], [x, 35, 43]], [1.2, 1.9], 10)
      s.tr(DUB, [[x + (x < 20 ? -1.5 : 1.5), 2.5, 0], [x, 6, 30], [x, 6.4, 46], [x, 4, 66], [x, 1.8, 83]], [1.3, 1.5], 10)
    }
    s.kv(DUB, 7, 33, 5, 7, 36, 41, 0.6)
    s.kv(DUB, 7, 33, 34, 36, 36, 41, 0.6)
    s.kv(DUB, 2.5, 37.5, 4, 38.5, 41, 44.4, 1.6, 2)
    s.kv(L, 4, 36, 7.5, 37, 43.5, 49, 2.6, 3)
    sev(s, m('latka', od(f, 0.78)), 4.6, 35.4, 8, 36.4, 46.4, 3, 0.45)
    s.tam(0, 3, 73, 7, 0, 0, () => s.kv(DUB, 3.5, 36.5, -1.4, 1.4, -7, 9, 1.3, 2))
    s.tam(0, 4.8, 57, 7, 0, 0, () => s.kv(DUB, 5, 35, -1, 1, -2, 2.4, 0.9, 2))
  },
  kreslo: (s, c) => pohovka(s, c, 80, 80, 1),
  pohovka: (s, c) => pohovka(s, c, 210, 90, 3),
  dvojka: (s, c) => pohovka(s, c, 150, 90, 2),
  puf(s, { f }) {
    const [l, t] = [m('latka', f), m('latka', od(f, 0.9))]
    s.van(t, 25, 25, 18, 21, 21, 16.4, 1, 0.6, 24)
    for (let i = 0; i < 20; i++) {
      const u = (i * 18 * PI) / 180
      const b = Array.from({ length: 11 }, (_, k): V3 => {
        const v = -1.3 + (k / 10) * 2.75
        const r = 20.5 * Math.max(0.02, cos(v)) ** 0.5
        return [25 + cos(u) * r, 25 + sin(u) * r, 18.6 + Math.sign(v) * Math.abs(sin(v)) ** 0.75 * 15.4]
      })
      s.tr(i % 2 ? l : t, b, [3.9, 2.4], 8)
    }
    s.van(t, 25, 25, 35.4, 4.6, 4.6, 1.9, 1, 1, 14)
  },
  vak(s, { f }) {
    // Šesť dielov zošitých dohora, vpredu preliačené miesto na sedenie.
    s.telo(m('latka', f, od(f, 0.7), 7), [[22, 50, 15, 58, 50, 15, 20, 20], [23, 30, 16, 57, 30, 16, 21, 21], [28, 20, 32, 52, 20, 32, 18, 18], [35, 17, 47, 45, 17, 47, 13, 13], [40, 17, 60, 40, 17, 61, 5, 4]], 5, 2.2)
    s.van(m('latka', od(f, 0.8)), 40, 16.6, 65.4, 4.4, 4.4, 1.5, 1, 1, 14)
  },
  kancelarska(s, { L, f }) {
    for (let i = 0; i < 5; i++) {
      const u = (i * 72 + 90) * (PI / 180)
      s.tr(TMAVY, [[30, 30, 9], [30 + cos(u) * 24, 30 + sin(u) * 24, 7]], [2.4, 1.6], 8)
      s.tam(30 + cos(u) * 25, 30 + sin(u) * 25, 3.2, 0, 90, i * 72, () => s.rot(GUMA, 0, 0, [[3.2, -2], [3.2, 2]], 14))
    }
    s.tr(CHROM, [[30, 30, 8], [30, 30, 42]], 2.2, 12)
    s.kv(TMAVY, 20, 40, 20, 40, 40, 44, 1.5)
    s.kv(L, 7, 53, 9, 54, 43, 52, 4.4, 3)
    sev(s, m('latka', od(f, 0.75)), 8, 52, 10, 53.4, 48.4, 8, 0.5)
    s.tr(TMAVY, [[30, 12, 43], [30, 3, 46], [30, 3, 62]], 2, 8)
    s.tam(30, 7, 78, 9, 0, 0, () => (s.van(L, 0, 0, 0, 22, 4.6, 24, 0.5, 0.45, 26), sev(s, m('latka', od(f, 0.75)), 0, 0, 0, 0, 0, 0, 0.01)))
    for (const x of [4.5, 55.5]) (s.tr(TMAVY, [[x < 30 ? 9 : 51, 26, 44], [x, 26, 48], [x, 26, 63]], 1.4, 8), s.kv(GUMA, x - 3, x + 3, 15, 41, 62, 66, 1.8, 2))
  },
  barova(s, { L, f }) {
    nohy(s, DUB, 12, 28, 12, 28, 71, 1.3, 1.9, 7)
    s.obruc(MOSADZ, 20, 20, 17.2, 26, 0.9)
    s.rot(DUB, 20, 20, [[16, 69], [17, 70], [17, 72]], 28)
    s.van(L, 20, 20, 74.4, 17.4, 17.4, 4, 1, 0.55, 30)
    s.obruc(m('latka', od(f, 0.75)), 20, 20, 17.3, 74.2, 0.5)
  },
  hojdacie(s, { L, f }) {
    for (const x of [9, 51]) {
      s.tr(DUB, Array.from({ length: 11 }, (_, i) => [x, 4 + i * 8.2, 1.6 + ((i - 5.4) / 5) ** 2 * 7] as const), 1.7, 8)
      s.tr(DUB, [[x, 26, 3.4], [x, 24, 36]], [1.5, 1.8], 8)
      s.tr(DUB, [[x, 64, 3], [x, 66, 58]], [1.5, 1.8], 8)
      s.tr(DUB, [[x, 15, 60], [x, 40, 59], [x, 72, 60]], [1.8, 2.4], 8)
      s.tr(DUB, [[x, 26, 33], [x, 16, 60], [x, 6, 93]], [1.9, 1.5], 8)
    }
    s.kv(DUB, 9, 51, 24, 66, 33, 37, 1.4)
    s.tam(30, 46, 41, 4, 0, 0, () => (s.kv(L, -21, 21, -22, 22, -4, 6, 4.6, 3), sev(s, m('latka', od(f, 0.8)), -20.4, 20.4, -21.4, 21.4, 1.5, 4, 0.5)))
    s.tam(30, 17, 68, 16, 0, 0, () => (s.kv(L, -20, 20, -3, 6, -22, 27, 4.4, 3), s.van(m('latka', F('horcica')), 0, 11, -8, 15, 5, 14, 0.36, 0.55, 20)))
  },
  // ─────────── spanie ───────────
  postel: (s, c) => postel(s, c, 100, 200, 1, 88),
  manzelska: (s, c) => postel(s, c, 170, 210, 2, 104),
  poschodova(s, { f }) {
    const P = DUB
    for (const x of [3, 97]) for (const y of [4, 196]) s.kv(P, x - 3, x + 3, y - 3.4, y + 3.4, 0, 170, 1.2)
    for (const [z, n] of [[26, 0], [122, 1]] as const) {
      const g = n ? od(f, 1.1) : f
      for (const x of [2.2, 97.8]) s.kv(P, x - 1.8, x + 1.8, 4, 196, z, z + 15, 1)
      for (const y of [3, 197]) s.kv(P, 4, 96, y - 1.6, y + 1.6, z, z + 15, 1)
      s.kv(BIELA, 4.5, 95.5, 6, 194, z + 6, z + 19, 4, 3)
      s.tam(50, 25, z + 23, 10, 0, 0, () => s.van(BIELA, 0, 0, 0, 34, 15, 6, 0.32, 0.8, 22))
      s.kv(m('latka', g, od(g, 1.5), n ? 4 : 1), 4, 96, 48, 193.6, z + 8, z + 24, 5, 3)
      s.kv(m('latka', od(g, 1.6)), 3.8, 96.2, 46, 60, z + 9, z + 25.4, 4, 3)
      for (const q of [z + 26, z + 36]) s.kv(P, 4, 96, 1.6, 4, q, q + 6, 0.8)
    }
    // Zábradlie hornej postele a rebrík.
    for (const z of [146, 158]) (s.kv(P, 0.8, 3.2, 6, 194, z, z + 6, 0.9), s.kv(P, 96.8, 99.2, 6, 138, z, z + 6, 0.9), s.kv(P, 4, 96, 195.6, 198, z, z + 6, 0.9))
    s.kv(P, 96, 99.6, 137, 141, 130, 166, 0.9)
    for (const y of [143, 185]) s.kv(P, 97, 100, y, y + 4, 0, 164, 1)
    for (let i = 0; i < 5; i++) s.kv(m('farba', f), 97.4, 99.8, 146, 186, 20 + i * 24, 24 + i * 24, 0.9)
  },
  postielka(s, { D }) {
    for (const x of [3, 67]) for (const y of [3, 127]) (s.kv(D, x - 2.6, x + 2.6, y - 2.6, y + 2.6, 0, 88, 1.2, 2), s.gula(D, x, y, 90, 2.8, 2.8, 12))
    for (const z of [26, 78]) {
      for (const x of [3, 67]) s.kv(D, x - 1.7, x + 1.7, 4, 126, z, z + 5, 1.2, 2)
      for (const y of [3, 127]) s.kv(D, 4, 66, y - 1.7, y + 1.7, z, z + 5, 1.2, 2)
    }
    for (let i = 1; i < 14; i++) for (const x of [3, 67]) s.tr(D, [[x, 3 + i * 8.86, 29], [x, 3 + i * 8.86, 80]], 1, 7)
    for (let i = 1; i < 7; i++) for (const y of [3, 127]) s.tr(D, [[3 + i * 9.14, y, 29], [3 + i * 9.14, y, 80]], 1, 7)
    s.kv(BIELA, 5, 65, 5, 125, 30, 43, 4, 3)
    s.van(m('latka', [250, 236, 214], F('horcica'), 4), 35, 21, 45.5, 22, 12, 4.5, 0.34, 0.8, 20)
    s.kv(m('pletenie', [246, 206, 168], [250, 240, 224], 5), 4.6, 65.4, 56, 124, 34, 46, 4, 3)
  },
  stan(s, { f }) {
    const T: Latka = { ...m('latka', od(f, 1.3), od(f, 0.95), 1), obe: true }
    const vrch: V3 = [60, 60, 148]
    const rohy: V3[] = [[8, 112, 0], [112, 112, 0], [112, 8, 0], [8, 8, 0]]
    for (const [x, y] of rohy) s.tr(DUB, [[x, y, 0], [60 - (x - 60) * 0.14, 60 - (y - 60) * 0.14, 168]], 1.5, 8)
    const naTyci = (r: V3, t: number, k = 1): V3 => [60 + (r[0] - 60) * (1 - t) * k, 60 + (r[1] - 60) * (1 - t) * k, r[2] + (vrch[2] - r[2]) * t]
    for (let i = 0; i < 4; i++) {
      const [a, b] = [rohy[i]!, rohy[(i + 1) % 4]!]
      if (i === 0) {
        // Predná strana je odhrnutá, vidno dnu.
        const st: V3 = [60, 112, 0]
        const h = naTyci(st, 0.62)
        for (const [r, k] of [[a, -1], [b, 1]] as const) {
          s.plocha(T, r, [60 + k * 27, 112, 0.5], h, naTyci(r, 0.62))
          s.plocha(T, naTyci(r, 0.62), h, naTyci(st, 0.94), naTyci(r, 0.94))
          s.tr(m('latka', od(f, 0.9)), [[60 + k * 27, 112.6, 0.5], [60 + k * 10, 92, 58], [h[0], h[1] + 0.6, h[2]]], 1.1, 6)
        }
        s.van(m('latka', od(f, 0.85)), 60, 78, 8, 28, 20, 7, 0.4, 0.7, 20)
        s.van(m('latka', od(f, 1.55), f, 4), 40, 66, 18, 15, 7, 13, 0.36, 0.6, 18)
      } else s.plocha(T, a, b, naTyci(b, 0.94), naTyci(a, 0.94))
    }
    for (let i = 0; i < 4; i++) {
      const [a, b] = [rohy[i]!, rohy[(i + 1) % 4]!].map((r) => naTyci(r, 0.62, 1.04)) as [V3, V3]
      for (let j = 0; j < 5; j++) {
        const q = (t: number, z: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + z]
        s.plocha(m('latka', KNIHY[(j + i) % 4]!), q((j + 0.1) / 5, 0), q((j + 0.9) / 5, 0), q((j + 0.52) / 5, -8), q((j + 0.48) / 5, -8))
      }
    }
  },
  // ─────────── stoly ───────────
  stol(s, { D }) {
    for (const x of [7, 113]) for (const y of [7, 73]) s.tr(D, [[x, y, 0], [x, y, 71]], [1.9, 3.1], 12)
    for (const y of [7, 73]) s.kv(D, 8, 112, y - 1, y + 1, 62, 70, 0.5)
    for (const x of [7, 113]) s.kv(D, x - 1, x + 1, 8, 72, 62, 70, 0.5)
    for (let i = 0; i < 4; i++) s.kv(D, 0.6, 119.4, i * 20 + (i ? 0.15 : 0.6), i * 20 + (i < 3 ? 19.85 : 19.4), 70, 74.6, 0.8, 2)
  },
  okruhly(s, { D }) {
    s.rot(D, 50, 50, [[16, 0], [17, 1.5], [15, 4], [6, 8], [4, 14], [4, 52], [6, 62], [17, 69]], 26)
    s.rot(D, 50, 50, [[47, 70], [49.4, 71], [50, 72.6], [49.4, 74.4], [48, 75]], 44)
  },
  pisaci(s, { D }) {
    s.kv(D, 82, 117, 3, 56, 8, 71, 0.6)
    for (const [z0, z1] of [[10, 34], [36, 52], [54, 69]] as const) (s.kv(D, 83.5, 115.5, 54, 58, z0, z1, 0.9, 2), knopka(s, MOSADZ, 99.5, 58, (z0 + z1) / 2))
    for (const x of [86, 113]) for (const y of [7, 52]) s.tr(D, [[x, y, 0], [x, y, 9]], [1.4, 2.2], 8)
    for (const y of [6, 54]) s.tr(D, [[5, y, 0], [7, y, 71]], [1.6, 2.6], 10)
    s.kv(D, 5.6, 8, 7, 53, 62, 70, 0.6)
    s.kv(D, 6, 84, 3, 5, 56, 71, 0.6)
    s.kv(D, 14, 78, 52, 55.5, 61, 70, 0.8)
    knopka(s, MOSADZ, 46, 55.5, 65.5, 1.3)
    s.kv(D, 0.5, 119.5, 0.5, 59.5, 71, 75, 1.4, 2)
  },
  konferencny(s, { D }) {
    for (const [x, y] of [[14, 11], [86, 11], [14, 49], [86, 49]] as const) s.tr(D, [[x + (x < 50 ? -4 : 4), y + (y < 30 ? -4 : 4), 0], [x, y, 38]], [1.4, 2.4], 10)
    s.lo(D, 50, 30, [[40, 20, 12, 15], [40.6, 20.6, 12, 16], [40, 20, 12, 17]], 28)
    s.lo(D, 50, 30, [[48, 28, 22, 37.4], [49.6, 29.6, 23, 39], [49.6, 29.6, 23, 40.6], [48.6, 28.6, 22.4, 41.8]], 36)
    s.tam(34, 28, 17, 0, 0, 12, () => (s.kv(m('kniha', KNIHY[1]!), -12, 12, -9, 9, 0, 2.6, 0.5), s.kv(m('kniha', KNIHY[7]!), -11, 10, -8, 8, 2.6, 4.8, 0.5)))
  },
  nocny(s, { D }) {
    nohy(s, D, 5, 35, 5, 34, 14, 1.2, 2, 1)
    s.kv(D, 1, 39, 1, 36, 12, 47, 0.8)
    for (const [z0, z1] of [[14, 29], [31, 45]] as const) (s.kv(D, 3, 37, 34, 38, z0, z1, 0.9, 2), knopka(s, MOSADZ, 20, 38, (z0 + z1) / 2))
    s.kv(D, 0, 40, 0, 39, 46.6, 50, 1.2, 2)
  },
  prirucny(s, { D, id }) {
    const t = id === 'dub' || id === 'orech' ? D : m('kov', F(id))
    for (let i = 0; i < 3; i++) {
      const u = ((i * 120 + 90) * PI) / 180
      s.tr(DUB, [[20 + cos(u) * 17, 20 + sin(u) * 17, 0], [20 + cos(u) * 8, 20 + sin(u) * 8, 51]], [1.2, 1.7], 9)
    }
    s.rot(t, 20, 20, [[18, 50], [19.6, 51], [19.9, 54.4], [19, 54.4], [18.6, 52.4], [0, 52.3]], 34)
  },
  // ─────────── skrine a police ───────────
  skrina(s, { D }) {
    for (const x of [7, 93]) for (const y of [8, 50]) s.tr(D, [[x, y, 0], [x, y, 12]], [2, 3.2], 10)
    s.kv(D, 1, 99, 1, 54, 10, 196, 0.8)
    s.kv(D, 0, 100, 0, 58, 194, 200, 1.6, 2)
    s.kv(D, 0.4, 99.6, 0.4, 56.5, 10, 15, 1)
    for (const [a, b] of [[2.4, 49.6], [50.4, 97.6]] as const) {
      dvierka(s, D, a, b, 44, 193, 55, 6)
      s.kv(D, a + 6, b - 6, 54, 56.6, 116, 121, 0.5)
    }
    for (const x of [44.5, 55.5]) madloZ(s, MOSADZ, x, 57, 104, 122)
    for (const [a, b] of [[2.4, 49.6], [50.4, 97.6]] as const) (s.kv(D, a, b, 54, 57, 17, 42, 0.9, 2), madlo(s, MOSADZ, (a + b) / 2 - 7, (a + b) / 2 + 7, 57, 31))
  },
  komoda(s, { D }) {
    nohy(s, D, 8, 92, 8, 42, 16, 1.5, 2.6, 1.5)
    s.kv(D, 1, 99, 1, 45, 14, 79, 0.8)
    s.kv(D, 0, 100, 0, 48.5, 78, 82, 1.3, 2)
    for (const [z0, z1] of [[16, 36], [37.6, 57.6], [59.2, 76.6]] as const) for (const [a, b] of [[3, 49.2], [50.8, 97]] as const) (s.kv(D, a, b, 43, 47.4, z0, z1, 1, 2), knopka(s, MOSADZ, (a + b) / 2, 47.4, (z0 + z1) / 2, 1.7))
  },
  kniznica(s, { D }) {
    s.kv(D, 0, 80, 0.5, 2, 2, 198, 0.3)
    for (const x of [0, 77]) s.kv(D, x, x + 3, 0, 29.5, 0, 200, 0.7)
    const z = [5, 46, 82, 118, 154]
    for (const q of z) s.kv(D, 2.6, 77.4, 1, 28.5, q - 3, q, 0.6)
    s.kv(D, 0, 80, 0, 29.5, 196.6, 200, 0.8)
    s.kv(D, 3, 77, 24, 27, 0, 3, 0.4)
    rad(s, 4, 52, 6, 26, 5, 34, 1)
    s.kv(m('kosik', [206, 164, 112]), 54, 76, 5, 27, 5, 27, 1.6, 2)
    rad(s, 30, 76, 6, 25, 46, 30, 2)
    s.rot(m('lesk', [104, 158, 156]), 16, 16, [[5, 46], [8, 50], [8.4, 56], [4, 64], [3.2, 70], [4.4, 72]], 22)
    rad(s, 4, 46, 6, 25, 82, 29, 3)
    for (let i = 0; i < 3; i++) s.kv(m('kniha', KNIHY[(i * 3 + 4) % 10]!), 52 + i, 74 - i, 7, 24 - i, 82 + i * 4, 86 + i * 4, 0.5)
    s.rot(m('lesk', [240, 236, 226]), 63, 16, [[3, 94], [4.6, 95], [5, 100], [4.6, 100]], 18)
    for (let i = 0; i < 9; i++) s.list(m('list', ...LIST), 63, 16, 99, i * 40, 62 - (i % 3) * 14, 9, 3.4, 40, 0.7, 4)
    rad(s, 24, 76, 6, 25, 118, 29, 4)
    s.tam(13, 16, 118, 0, 0, 12, () => (s.kv(DUB, -7, 7, -1, 1, 0, 18, 0.5), s.plocha(m('obraz', [0, 0, 0], undefined, 3), [-5.4, 1.1, 1.6], [5.4, 1.1, 1.6], [5.4, 1.1, 16.4], [-5.4, 1.1, 16.4])))
    rad(s, 4, 60, 6, 25, 154, 32, 5)
    s.gula(m('lesk', [226, 174, 92]), 69, 16, 160, 6, 6, 18)
  },
  tvskrinka(s, { D }) {
    nohy(s, D, 10, 150, 8, 32, 15, 1.4, 2.4, 1.5)
    s.kv(D, 1, 159, 1, 36, 13, 43, 0.8)
    s.kv(D, 0, 160, 0, 38.5, 42, 46, 1.2, 2)
    for (const [a, b] of [[3, 53], [107, 157]] as const) {
      s.kv(D, a, b, 34, 37, 15, 41.4, 0.7)
      s.kv(m('kosik', [222, 188, 138]), a + 4, b - 4, 36, 37.6, 18.6, 37.8, 0.3)
      knopka(s, MOSADZ, a < 50 ? b - 2 : a + 2, 37, 28, 1.1)
    }
    s.kv(m('farba', [58, 50, 48]), 55, 105, 30, 36.3, 15, 41.4, 0.2)
    s.kv(D, 55, 105, 30, 37, 27.4, 29.4, 0.4)
    rad(s, 57, 76, 32, 37.4, 29.4, 11, 7)
    s.kv(m('farba', [44, 46, 54]), 80, 102, 31, 37, 15.2, 20, 0.8)
    s.kv(m('farba', [236, 232, 224]), 60, 74, 31, 37, 15.2, 22, 1.4)
  },
  regal(s, { D, f }) {
    s.kv(D, 1, 79, 0.5, 2, 1, 79, 0.3)
    for (const x of [0, 38.4, 76.8]) s.kv(D, x, x + 3.2, 0, 38.8, 1, 79, 0.6)
    for (const z of [0, 38.4, 76.8]) s.kv(D, 0, 80, 0, 39, z, z + 3.2, 0.8)
    const kos = (x: number, z: number, l: Latka) => (s.kv(l, x + 1, x + 34, 6, 38.4, z + 0.4, z + 29, 2.4, 2), s.tam(x + 17.5, 38.4, z + 21, 0, 0, 0, () => s.tr(DUB, [[-5, 0, 0], [-5, 1.6, 0], [5, 1.6, 0], [5, 0, 0]], 0.9, 6)))
    kos(3.2, 3.2, m('kosik', [214, 174, 122]))
    kos(41.6, 41.6, m('latka', od(f, f[0] > 230 ? 0.82 : 1.5), [250, 246, 238], 2))
    rad(s, 44, 74, 10, 34, 3.2, 31, 8)
    s.telo(m('srst', F('hneda'), [236, 204, 164]), mackoKapsuly.map(([a, b, c, d, e, g, r, q, n]) => [a * 0.62 + 20, b * 0.62 + 24, c * 0.62 + 41.8, d * 0.62 + 20, e * 0.62 + 24, g * 0.62 + 41.8, r * 0.62, q * 0.62, n ?? 0] as const), 1.1, 1.3)
  },
  truhlica(s, { D, f }) {
    const t = f[0] > 225 && f[2] > 200 ? od(f, 0.9) : od(f, 1.3)
    s.kv(D, 2, 78, 2, 46, 3, 36, 1.6, 2)
    for (const x of [2, 74]) s.kv(m('farba', t), x - 0.6, x + 4.6, 1.4, 47, 0, 37, 1.2)
    s.kv(m('farba', t), 0, 80, 0, 49, 36, 42, 2.4, 3)
    s.kv(D, 3, 77, 3, 46, 41, 45.6, 2.2, 3)
    s.kv(MOSADZ, 36, 44, 46, 49.6, 30, 40, 1, 2)
    for (const x of [20, 60]) hviezda(s, m('farba', od(f, 1.72)), x, 46.5, 20, 8)
  },
  vesiak(s, { D }) {
    for (let i = 0; i < 4; i++) {
      const u = ((i * 90 + 45) * PI) / 180
      s.tr(D, [[25 + cos(u) * 22, 25 + sin(u) * 22, 1], [25 + cos(u) * 12, 25 + sin(u) * 12, 9], [25, 25, 16]], [1.5, 1.9], 8)
      const v = (i * 90 * PI) / 180
      s.tr(D, [[25, 25, 150], [25 + cos(v) * 13, 25 + sin(v) * 13, 156], [25 + cos(v) * 17, 25 + sin(v) * 17, 165]], [1.5, 1.2], 8)
      s.gula(D, 25 + cos(v) * 17, 25 + sin(v) * 17, 166, 2, 2, 10)
    }
    s.tr(D, [[25, 25, 4], [25, 25, 172]], [2.4, 2], 12)
    s.gula(D, 25, 25, 173, 3, 3, 14)
    // Kabát a klobúk.
    s.telo(m('latka', F('modra')), [[41, 25, 158, 41, 25, 130, 5, 8.5], [41, 25, 130, 41, 25, 86, 8.5, 10], [41, 34, 150, 41, 36, 110, 4, 4.4], [41, 16, 150, 41, 14, 110, 4, 4.4]], 2.6, 2)
    s.tr(m('latka', F('horcica')), [[25, 42, 166], [27, 46, 150], [26, 45, 104]], [2.6, 3.4], 8)
    s.tam(9, 25, 168, 0, -18, 0, () => s.rot(m('kosik', [226, 192, 138], F('tehla'), 0), 0, 0, [[14, 0], [14, 1], [7.6, 2], [7, 9], [4, 11.5], [0, 12]], 26))
  },
  // ─────────── kuchyňa ───────────
  skrinka(s, c) {
    spodna(s, c, 60)
    dvierka(s, c.D, 1, 59, 11, 84, 57, 6)
    madloZ(s, MOSADZ, 52, 58.4, 60, 74)
    s.tam(22, 26, 90, 0, 0, 18, () => s.kv(DUB, -11, 11, -15, 15, 0, 2, 0.8, 2))
  },
  zasuvky(s, c) {
    spodna(s, c, 60)
    for (const [z0, z1] of [[11, 40], [41.4, 63], [64.4, 84]] as const) (s.kv(c.D, 1, 59, 55, 58.6, z0, z1, 0.9, 2), madlo(s, MOSADZ, 21, 39, 58.6, z1 - 6))
  },
  drez(s, c) {
    spodna(s, c, 80)
    for (const [a, b] of [[1, 39.6], [40.4, 79]] as const) dvierka(s, c.D, a, b, 11, 84, 57, 5.5)
    for (const x of [35, 45]) madloZ(s, MOSADZ, x, 58.4, 62, 75)
    s.lo(PORCELAN, 33, 36, [[24, 18, 5, 89.8], [24.4, 18.4, 5.4, 91], [23.6, 17.6, 5, 91.6], [21.6, 15.6, 4, 91.4], [20.6, 14.6, 4, 90.2]], 24, true)
    s.lo(m('lesk', [214, 216, 218]), 33, 36, [[20.8, 14.8, 4, 90.4], [0, 0, 0, 90.3]], 24)
    s.rot(CHROM, 33, 36, [[2.6, 90.5], [2.6, 90.8], [1, 90.9]], 14)
    kohutik(s, CHROM, 33, 13, 90, 32, 17)
    s.tr(CHROM, [[42, 13, 90], [42, 13, 95], [46, 14, 97]], 1, 8)
    s.rot(m('lesk', [246, 200, 120]), 68, 12, [[3, 90], [3.4, 91], [3.4, 102], [1.4, 104], [1.4, 107]], 16)
    s.tr(CHROM, [[68, 12, 106], [68, 12, 110], [68, 16, 110]], 0.7, 6)
  },
  sporak(s, c) {
    const L = m('lesk', c.f)
    s.kv(m('farba', [66, 62, 64]), 1, 59, 2, 53, 0, 9, 0.4)
    s.kv(L, 0, 60, 0, 57, 8, 88, 1, 2)
    s.kv(m('lesk', [44, 46, 54]), 0, 60, 0.5, 58, 88, 90.4, 0.9, 2)
    for (const [x, y, r] of [[17, 18, 9], [43, 18, 7], [17, 41, 7], [43, 41, 9]] as const) {
      s.rot(m('farba', [30, 30, 36]), x, y, [[r, 90.3], [r, 91], [r - 2, 91.3], [0, 91.2]], 24)
      for (const q of [0, 90]) s.tam(x, y, 92, 0, 0, q + 45, () => s.kv(TMAVY, -r - 1.6, r + 1.6, -0.6, 0.6, -0.7, 0.7, 0.4))
    }
    s.kv(L, 1.5, 58.5, 55, 59, 76, 87, 0.9, 2)
    for (let i = 0; i < 5; i++) s.tam(9 + i * 10.5, 59, 81.5, -90, 0, 0, () => s.rot(i === 2 ? m('lesk', [64, 66, 74]) : CHROM, 0, 0, [[2.5, -0.5], [2.5, 0.8], [1.9, 2]], 14))
    s.kv(L, 2, 58, 55, 58.6, 24, 74, 1.4, 2)
    s.kv(m('lesk', [52, 50, 58]), 9, 51, 58, 59, 32, 62, 1.6, 2)
    s.kv(m('svetlo', [224, 156, 92]), 14, 46, 58.6, 59.1, 36, 38, 0.2)
    madlo(s, CHROM, 8, 52, 58.4, 68.5, 1)
    s.kv(L, 2, 58, 55, 58.4, 10, 22.4, 1.2, 2)
    s.tr(m('latka', F('tehla')), [[30, 62, 68], [30, 62.4, 48]], [5, 5.4], 8)
  },
  chladnicka(s, c) {
    const L = m('lesk', c.f)
    for (const x of [10, 60]) for (const y of [10, 56]) s.rot(GUMA, x, y, [[3, 0], [3, 6]], 12)
    s.kv(L, 1, 69, 1, 60, 4, 185, 8, 4)
    s.kv(L, 1.6, 68.4, 56, 66, 6, 122, 6, 4)
    s.kv(L, 1.6, 68.4, 56, 66, 123.6, 184, 6, 4)
    madloZ(s, CHROM, 10, 66.5, 90, 114, 1.5)
    madloZ(s, CHROM, 10, 66.5, 130, 148, 1.5)
    s.kv(CHROM, 27, 43, 65, 67, 168, 172, 0.9, 2)
    // Magnetky a lístok.
    s.tam(44, 66.2, 96, 0, 6, 0, () => s.kv(m('farba', [252, 250, 240]), -7, 7, -0.4, 0.5, -9, 9, 0.2))
    for (const [x, z, f] of [[44, 104, F('tehla')], [54, 78, F('horcica')], [33, 84, F('modra')]] as const) s.gula(m('lesk', f), x, 66.8, z, 1.9, 1.9, 10)
  },
  ostrovcek(s, c) {
    s.kv(m('farba', [66, 62, 64]), 4, 136, 4, 46, 0, 9, 0.4)
    s.kv(c.D, 2, 138, 2, 50, 8, 85, 0.8)
    for (let i = 0; i < 3; i++) dvierka(s, c.D, 3.5 + i * 44.6, 47 + i * 44.6, 11, 83, 50.6, 6)
    for (const x of [5, 135]) s.kv(c.D, x - 2.5, x + 2.5, 70, 75, 0, 85, 0.8)
    s.kv(c.D, 6, 134, 71, 74, 76, 85, 0.6)
    s.kv(m('drevo', [196, 146, 96]), 0, 140, 0, 80, 85, 90, 1.4, 2)
  },
  horna(s, c) {
    s.kv(c.D, 0, 60, 0, 34, 0, 70, 0.4)
    dvierka(s, c.D, 1, 29.7, 1, 69, 35.4, 4.5)
    dvierka(s, c.D, 30.3, 59, 1, 69, 35.4, 4.5)
    for (const x of [26, 34]) madloZ(s, MOSADZ, x, 37, 6, 17)
  },
  digestor(s, c) {
    const L = c.id === 'siva' ? m('kov', [196, 200, 206]) : m('lesk', c.f)
    s.kv(L, 1, 59, 0, 48, 0, 7, 0.8, 2)
    s.lo(L, 30, 24, [[29, 24, 1, 7], [13, 13, 1, 26, 0, -10]], 8)
    s.kv(L, 17, 43, 1, 27, 25, 80, 0.6)
    for (let i = 0; i < 4; i++) s.gula(TMAVY, 22 + i * 5.3, 48.4, 3.4, 1.1, 1.1, 8)
    s.kv(m('kov', [222, 180, 104]), 1.4, 58.6, 47, 48.8, 5.4, 6.8, 0.3)
  },
  // ─────────── kúpeľňa ───────────
  vana(s, c) {
    const von = m('lesk', c.f)
    for (const x of [30, 140]) for (const y of [20, 60]) (s.gula(MOSADZ, x, y, 3, 3, 3, 12), s.tr(MOSADZ, [[x, y, 4], [x + (x < 80 ? 4 : -4), y + (y < 40 ? 4 : -4), 14]], [1.6, 3], 8))
    s.lo(von, 85, 40, [[58, 24, -1, 9], [66, 29, -1, 14], [76, 35, -1, 32], [80, 37, -1, 54]], 44, true)
    s.lo(PORCELAN, 85, 40, [[80, 37, -1, 54], [83.4, 39.4, -1, 55.4], [84, 39.8, -1, 57.4], [82, 38.6, -1, 58.8], [79, 36.4, -1, 58], [76, 34, -1, 46]], 44, true)
    s.lo(m('lesk', [166, 216, 228]), 85, 40, [[77, 34.6, -1, 48.5], [0, 0, 0, 48.6]], 40)
    // Pena.
    const pena = m('farba', [252, 254, 255])
    for (let i = 0; i < 34; i++) {
      const u = i * 2.4
      const r = Math.sqrt((i + 0.5) / 34)
      s.gula(pena, 52 + cos(u) * r * 30, 40 + sin(u) * r * 24, 48.6 + (1 - r) * 4, 5.4 - r * 2 + (i % 3) * 0.6, 4, 10)
    }
    s.tr(MOSADZ, [[164, 40, 56], [164, 40, 76], [161, 40, 80], [152, 40, 80], [149, 40, 77], [149, 40, 73]], 1.5, 9)
    for (const y of [33, 47]) (s.tr(MOSADZ, [[164, 40, 66], [164, y, 66]], 1.1, 7), s.gula(PORCELAN, 164, y, 66, 2.2, 2.2, 10))
    s.van(m('lesk', F('horcica')), 110, 34, 50, 5, 4, 3.4, 1, 1, 12)
    s.gula(m('lesk', F('horcica')), 113.4, 35.4, 55, 2.8, 2.8, 12)
    s.tr(m('farba', F('tehla')), [[115.4, 36.2, 54.8], [117.6, 37, 54.6]], [1.2, 0.8], 6)
  },
  sprcha(s, c) {
    s.lo(PORCELAN, 45, 45, [[45, 45, 6, 0], [45, 45, 6, 8], [44, 44, 6, 9.6], [41, 41, 5, 9.4], [39.6, 39.6, 5, 5.4], [0, 0, 0, 4.6]], 24, true)
    s.rot(CHROM, 45, 45, [[4, 5], [4, 5.6], [1, 5.8]], 16)
    const tyc: V3[] = [[3, 88, 9], [3, 88, 200], [88, 88, 200], [88, 3, 200], [88, 3, 9]]
    s.tr(CHROM, tyc, 1.2, 8)
    s.tr(CHROM, [[3, 3, 9], [3, 3, 200]], 1.2, 8)
    s.tr(CHROM, [[3, 88, 200], [3, 3, 200], [88, 3, 200]], 1.2, 8)
    s.tr(CHROM, [[12, 8, 90], [12, 8, 206], [14, 12, 211], [30, 30, 211]], 1.4, 9)
    s.rot(CHROM, 30, 30, [[11, 205.4], [11, 206.8], [3, 209], [1.4, 212]], 26)
    s.kv(CHROM, 8, 16, 5, 11, 104, 110, 1.6, 2)
    // Záves v riaske, napoly odhrnutý.
    const L = m('latka', od(c.f, 1.4), c.f, 2)
    const zaves = (od_: V3, do_: V3, n: number) => {
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n
        const [x, y] = [od_[0] + (do_[0] - od_[0]) * t, od_[1] + (do_[1] - od_[1]) * t]
        const k = (i % 2 ? 1 : -1) * 1
        s.tr(L, [[x + (od_[0] === do_[0] ? k : 0), y + (od_[1] === do_[1] ? k : 0), 14], [x, y, 110], [x, y, 197]], [3.5, 2.6], 8)
        if (i % 2) s.tam(x, y, 200, 0, 90, od_[0] === do_[0] ? 90 : 0, () => s.rot(MOSADZ, 0, 0, [[1.8, -0.6], [2.4, 0], [1.8, 0.6]], 10))
      }
    }
    zaves([88, 10, 0], [88, 88, 0], 15)
    zaves([66, 88, 0], [88, 88, 0], 5)
  },
  umyvadlo(s, { D }) {
    nohy(s, D, 6, 74, 6, 42, 16, 1.5, 2.4, 1)
    s.kv(D, 1, 79, 1, 46, 14, 80, 0.8)
    for (const [a, b] of [[2.4, 39.6], [40.4, 77.6]] as const) dvierka(s, D, a, b, 16, 78, 46.6, 5)
    for (const x of [36, 44]) knopka(s, MOSADZ, x, 48, 50, 1.5)
    s.kv(PLATNA, 0, 80, 0, 50, 80, 84, 1.2, 2)
    s.lo(PORCELAN, 42, 27, [[13, 10, -1, 83.6], [19, 14, -1, 88], [22, 17, -1, 95], [22.4, 17.4, -1, 96], [21, 16, -1, 96.2], [17, 12.6, -1, 90], [10, 7, -1, 86.6], [0, 0, 0, 86.2]], 36)
    s.rot(CHROM, 42, 27, [[1.8, 86.6], [1.8, 87], [0.5, 87.2]], 12)
    s.tr(MOSADZ, [[42, 6, 84], [42, 6, 108], [42, 9, 111], [42, 17, 111], [42, 19.4, 108]], 1.3, 9)
    s.tr(MOSADZ, [[42, 6, 104], [48, 6, 106]], 0.8, 6)
    s.rot(m('lesk', F('tyrkys')), 10, 14, [[3, 84], [3.6, 85], [3.6, 94], [1.4, 96], [1.4, 99]], 16)
    s.rot(m('lesk', [246, 240, 230]), 11, 33, [[3.4, 84], [3.6, 92], [3, 92], [3, 88]], 16, true)
    for (const [a, f] of [[-20, F('tehla')], [24, F('modra')]] as const) s.tam(11, 33, 88, 0, a, 30, () => (s.tr(m('farba', f), [[0, 0, 0], [0, 0, 12]], 0.5, 5), s.kv(m('farba', [250, 250, 250]), -0.9, 0.9, -0.6, 1.1, 9, 12.4, 0.4)))
  },
  wc(s, { D }) {
    s.lo(PORCELAN, 20, 44, [[11, 17, -1, 0], [11.4, 17.4, -1, 2], [9.6, 15, -1, 12], [11, 17, -1, 24], [17, 23, -1, 36, 0, 1], [18, 24.4, -1, 39.6, 0, 1]], 36)
    s.kv(PORCELAN, 10, 30, 8, 32, 0, 39, 3, 3)
    s.lo(D, 20, 45, [[18.4, 24.8, -1, 40], [19, 25, -1, 41.4], [18.6, 24.8, -1, 43.2], [17, 23.4, -1, 44.2], [0, 0, 0, 44.6]], 36)
    s.kv(PORCELAN, 1.5, 38.5, 1, 21, 39, 76, 3.4, 3)
    s.kv(PORCELAN, 0.6, 39.4, 0.4, 22, 75, 79.6, 1.8, 3)
    s.rot(CHROM, 20, 11, [[3, 79.4], [3, 80.4], [0, 80.8]], 16)
  },
  pracka(s, c) {
    const L = m('lesk', c.f)
    s.kv(L, 0.5, 59.5, 0.5, 56, 2, 85.6, 1.8, 2)
    s.kv(m('lesk', od(c.f, c.f[0] > 200 ? 0.88 : 1.2)), 2, 58, 54, 57.4, 71, 83.6, 1, 2)
    s.kv(m('obrazovka', [0, 0, 0], undefined, 0), 32, 48, 57, 58, 74, 80.6, 0.6)
    s.tam(21, 57.4, 77.4, -90, 0, 0, () => s.rot(CHROM, 0, 0, [[3.6, -0.5], [3.6, 1.4], [2.8, 2.2]], 20))
    for (const x of [52, 55.4]) s.gula(m('lesk', x > 53 ? F('tehla') : F('zelena')), x, 57.5, 77.4, 1, 1, 8)
    s.tam(30, 56, 38, -90, 0, 0, () => {
      s.rot(CHROM, 0, 0, [[22, -0.4], [22.4, 1], [21, 3], [18, 3.4], [16.6, 1.6]], 40, true)
      s.rot(m('lesk', [96, 132, 152]), 0, 0, [[17, 1.4], [13, 3], [6, 3.9], [0, 4.1]], 32)
    })
    s.kv(L, 46, 56, 55, 57, 5, 13, 0.8)
  },
  kos(s, c) {
    const L = m('kosik', c.id === 'dub' ? [214, 172, 118] : c.f)
    s.lo(L, 20, 20, [[14.6, 14.6, 6, 0], [15.4, 15.4, 6, 1], [18, 18, 7, 48], [18.4, 18.4, 7, 49]], 28)
    s.lo(m('kosik', od(c.id === 'dub' ? [214, 172, 118] : c.f, 0.9)), 20, 20, [[19, 19, 7.4, 49.4], [19.4, 19.4, 7.6, 51], [19, 19, 7.4, 53.6], [15, 15, 6, 56], [0, 0, 0, 57]], 28)
    s.tr(DUB, [[15, 20, 56], [15, 20, 59.4], [25, 20, 59.4], [25, 20, 56]], 0.9, 7)
    s.tam(13, 37.4, 48, 0, 0, 0, () => s.van(BIELA, 0, 0, -4, 6, 2, 8, 0.5, 0.8, 14))
  },
  rebrik(s, c) {
    for (const x of [3, 47]) (s.tr(CHROM, [[x, 5, 1], [x, 5, 119]], 1.5, 10), s.tr(CHROM, [[x, 0, 14], [x, 5, 14]], 1, 6), s.tr(CHROM, [[x, 0, 106], [x, 5, 106]], 1, 6))
    for (let i = 0; i < 11; i++) s.tr(CHROM, [[3, 5, 6 + i * 10.8 + (i > 7 ? 1 : 0)], [47, 5, 6 + i * 10.8 + (i > 7 ? 1 : 0)]], 1.05, 8)
    const [a, b] = [m('latka', c.f, od(c.f, 1.5), 1), m('latka', [248, 244, 236], c.f, 5)]
    s.kv(a, 7, 43, 2.6, 8.4, 74, 104.6, 2.6, 3)
    s.kv(b, 10, 40, 2.4, 8, 22, 51.4, 2.6, 3)
  },
  zrkadlo(s, { D }) {
    s.tam(30, 0, 40, -90, 0, 0, () => {
      s.lo(D, 0, 0, [[28.6, 38.6, 24, 0], [30, 40, 25, 1], [30, 40, 25, 2.6], [28.4, 38.4, 24, 3.6], [27, 37, 23, 3], [26.6, 36.6, 22.6, 1.6]], 40, true)
    })
    const Z = m('zrkadlo', [0, 0, 0])
    // Sklo je z pásov, aby malo zaoblené rohy.
    for (let i = 0; i < 24; i++) {
      const [z0, z1] = [-36.6 + (i * 73.2) / 24, -36.6 + ((i + 1) * 73.2) / 24]
      const sir = (z: number) => 26.6 - 22.6 + Math.sqrt(Math.max(0, 22.6 ** 2 - Math.max(0, Math.abs(z) - 14) ** 2))
      const q = (x: number, z: number): V3 => [30 + x, 1.8, 40 + z]
      s.plochaUV(Z, q(-sir(z0), z0), q(sir(z0), z0), q(sir(z1), z1), q(-sir(z1), z1), (p) => [(p[0] - 3) / 54, (p[2] - 3) / 74])
    }
  },
  // ─────────── svetlá ───────────
  stojaca(s, { f }) {
    for (let i = 0; i < 3; i++) {
      const u = ((i * 120 + 90) * PI) / 180
      s.tr(DUB, [[20 + cos(u) * 18, 20 + sin(u) * 18, 0], [20 + cos(u) * 2.4, 20 + sin(u) * 2.4, 116]], [1.2, 1.7], 9)
    }
    s.rot(MOSADZ, 20, 20, [[3.4, 110], [4, 112], [4, 117], [1.4, 119], [1.4, 124]], 16)
    tienidlo(s, f, 20, 20, 122, 19, 13, 30)
    s.tr(MOSADZ, [[20, 20, 150], [20, 20, 156]], [1, 1.3], 8)
  },
  oblukova(s, { f }) {
    s.rot(m('lesk', [66, 64, 70]), 104, 15, [[13, 0], [14, 1], [14, 4], [12.6, 5.4], [0, 5.6]], 32)
    const b: V3[] = [[104, 15, 4], [104, 15, 110]]
    for (let i = 1; i <= 14; i++) b.push([104 - 41 * (1 - cos((i / 14) * PI)), 15, 110 + sin((i / 14) * PI) * 84 + (i / 14) * 58])
    s.tr(MOSADZ, b, 1.1, 9)
    s.rot(m('lesk', f), 22, 15, [[14.6, 152], [15, 153], [13.6, 160], [9, 166], [2.4, 169], [1.4, 171]], 30)
  },
  stolova(s, { f }) {
    s.rot(m('lesk', od(f, 0.9)), 10, 10, [[5, 0], [6, 0.8], [6.4, 4], [7, 9], [5, 15], [2, 18], [1.4, 20]], 24)
    s.rot(MOSADZ, 10, 10, [[1.2, 19], [1.2, 24]], 10)
    tienidlo(s, [244, 226, 194], 10, 10, 22.5, 9.6, 6.4, 16)
  },
  mesiac(s, { f }) {
    for (let i = 0; i < 3; i++) {
      const u = ((i * 120 + 30) * PI) / 180
      s.tr(DUB, [[10 + cos(u) * 7.4, 10 + sin(u) * 7.4, 0], [10 - cos(u) * 4, 10 - sin(u) * 4, 6.5]], 0.8, 7)
    }
    s.gula(m('svetlo', od(f, 1.5)), 10, 10, 14, 9.4, 9.4, 30)
    for (const [a, b, r] of [[40, 30, 2.4], [90, 10, 1.7], [70, 52, 1.5], [20, -6, 1.6], [110, 44, 1.2]] as const) {
      const [u, v] = [(a * PI) / 180, (b * PI) / 180]
      s.tam(10 + cos(u) * cos(v) * 9.1, 10 + sin(u) * cos(v) * 9.1, 14 + sin(v) * 9.1, 0, 90 - b, a, () => s.van(m('svetlo', od(f, 1.15)), 0, 0, 0, r, r, 0.5, 1, 1, 12))
    }
  },
  nastenna(s, { f }) {
    s.tam(10, 0, 9, -90, 0, 0, () => s.rot(MOSADZ, 0, 0, [[4.4, 0], [4.4, 1.4], [3, 2.2], [0, 2.4]], 20))
    s.tr(MOSADZ, [[10, 1, 9], [10, 7, 8], [10, 11, 10], [10, 11, 14]], 0.9, 8)
    tienidlo(s, f, 10, 11, 12, 8.6, 5.6, 14)
  },
  retaz(s, { f }) {
    const b = Array.from({ length: 33 }, (_, i) => [i * 5, 2.4, 36 - sin(((i % 16) / 16) * PI) * (i < 32 ? 22 : 0)] as const)
    s.tr(m('farba', [70, 92, 70]), b, 0.5, 5)
    for (const x of [0.8, 80, 159.2]) s.gula(MOSADZ, x, 2, 36, 1.5, 1.5, 10)
    b.forEach(([x, , z], i) => {
      if (i % 2 === 0 || i === 32) return
      s.tr(TMAVY, [[x, 2.6, z], [x, 3, z - 2]], 0.8, 6)
      s.gula(m('svetlo', i % 4 === 1 ? [255, 236, 186] : od(f, 1.4)), x, 3, z - 4.4, 2, 2.8, 12)
    })
  },
  // ─────────── rastliny ───────────
  monstera(s, c) {
    const z = crepnik(s, c, 30, 30, 0, 15, 26, true)
    for (let i = 0; i < 15; i++) {
      const [u, h] = [(i * 137.5 * PI) / 180, 24 + ((i * 7) % 15) * 3.3]
      const r = 6 + (i % 4) * 4 + (44 - Math.abs(h - 46)) * 0.1
      const p: V3 = [30 + cos(u) * r * 0.9, 30 + sin(u) * r * 0.9, z + h]
      s.tr(m('farba', [88, 140, 84]), [[30 + cos(u) * 2, 30 + sin(u) * 2, z], [30 + cos(u) * r * 0.45, 30 + sin(u) * r * 0.45, z + h * 0.7], p], [0.9, 0.6], 6)
      s.list(m('list', LIST[0], LIST[1]), ...p, i * 137.5, 26 - (i % 5) * 9, 21 - (i % 3) * 2, 19 - (i % 3) * 2, 62, 0.58, 8)
    }
  },
  palma(s, c) {
    const z = crepnik(s, c, 30, 30, 0, 15, 30)
    s.tr(m('drevo', [150, 112, 76]), [[30, 30, z - 2], [31, 29, z + 34], [30, 31, z + 72]], [3.4, 2.4], 10)
    for (let i = 0; i < 12; i++) s.rot(m('farba', [122, 88, 58]), 30 + sin(i) * 0.5, 30 + cos(i) * 0.4, [[3.5 - i * 0.07, z + 4 + i * 5.6], [2.8 - i * 0.06, z + 5.8 + i * 5.6]], 12)
    for (let i = 0; i < 17; i++) {
      const az = i * 137.5
      const el = 66 - (i % 6) * 15
      const dl = 44 - (i % 3) * 5
      // Každá vetva má listy po oboch stranách.
      const body: V3[] = []
      let [x, y, q] = [30, 31, z + 72]
      for (let t = 0; t <= 8; t++) {
        const e = ((el - 92 * (t / 8) ** 1.6) * PI) / 180
        body.push([x, y, q])
        x += (cos((az * PI) / 180) * cos(e) * dl) / 9
        y += (sin((az * PI) / 180) * cos(e) * dl) / 9
        q += (sin(e) * dl) / 9
      }
      s.tr(m('farba', [104, 150, 86]), body, [0.9, 0.3], 5)
      for (let t = 1; t < 9; t++) for (const k of [-1, 1]) s.list(m('list', [92, 160, 88], [66, 130, 74]), ...body[t]!, az + k * (58 - t * 4), 10 - t * 5, 15 - Math.abs(t - 4) * 1.7, 2.7, 46, 0.8, 4)
    }
  },
  fikus(s, c) {
    const z = crepnik(s, c, 30, 30, 0, 15, 28)
    for (const [a, b] of [[0, 0], [130, 1], [240, 2]] as const) s.tr(m('drevo', [142, 104, 72]), [[30 + cos(a) * 3, 30 + sin(a) * 3, z - 2], [30 - cos(a + b) * 2, 30 - sin(a + b) * 2, z + 40], [30 + cos(a) * 7, 30 + sin(a) * 7, z + 82]], [1.9, 1.1], 8)
    s.van(m('farba', [58, 108, 70]), 30, 30, z + 90, 10, 10, 22, 1, 1, 16)
    for (let i = 0; i < 120; i++) {
      const v = 1 - (2 * (i + 0.5)) / 120
      const r = Math.sqrt(1 - v * v)
      const u = i * 2.39996
      const k = 0.74 + ((i * 37) % 10) * 0.03
      s.list(m('list', i % 3 ? [88, 152, 92] : [116, 172, 100], [62, 124, 74]), 30 + cos(u) * r * 21 * k, 30 + sin(u) * r * 21 * k, z + 90 + v * 32 * k, (u * 180) / PI + ((i * 53) % 50) - 25, v * 46 - 34, 12.5, 7, 50, 0.72, 4)
    }
  },
  kaktus(s, c) {
    const z = crepnik(s, c, 15, 15, 0, 10, 16)
    const K = m('lesk', [92, 150, 104], [70, 124, 86], 1)
    const Z = m('farba', [92, 152, 104])
    const rebra = (x: number, y: number, r: number, h0: number, h1: number) => {
      for (let i = 0; i < 9; i++) {
        const u = (i * 40 * PI) / 180
        s.tr(Z, [[x + cos(u) * r * 0.56, y + sin(u) * r * 0.56, h0], [x + cos(u) * r * 0.62, y + sin(u) * r * 0.62, (h0 + h1) / 2], [x + cos(u) * r * 0.34, y + sin(u) * r * 0.34, h1]], r * 0.45, 7)
      }
    }
    void K
    rebra(15, 15, 6.4, z - 1, z + 42)
    s.tr(Z, [[18, 15, z + 15], [25, 15, z + 17], [25.6, 15, z + 30]], [2.8, 2.6], 9)
    s.tr(Z, [[12, 15, z + 22], [5.4, 15, z + 24], [5, 15, z + 34]], [2.5, 2.3], 9)
    for (const [x, y, q] of [[15, 15, z + 43], [25.6, 15, z + 31], [13, 17.6, z + 41.6]] as const) for (let i = 0; i < 6; i++) s.list(m('list', [240, 130, 150], [250, 200, 206]), x, y, q - 0.6, i * 60, 50, 4.4, 2.6, 30, 0.7, 4)
  },
  sukulent(s, c) {
    const z = crepnik(s, c, 10, 10, 0, 7, 8)
    for (let k = 0; k < 4; k++) for (let i = 0; i < 9 - k * 1.5; i++) s.list(m('list', [132, 180, 150], [204, 152, 160]), 10, 10, z + 0.6 + k * 1.1, (i * 360) / (9 - k * 1.5) + k * 21, 14 + k * 20, 8.4 - k * 1.5, 5 - k * 0.5, -40, 0.62, 4)
  },
  kvety(s, c) {
    s.rot(m('lesk', [214, 230, 232]), 10, 10, [[4, 0], [5.4, 1], [6.4, 7], [5, 13], [3.4, 17], [4.4, 19.6], [3.8, 19.6], [3, 17]], 24, true)
    for (let i = 0; i < 9; i++) {
      const u = (i * 137.5 * PI) / 180
      const [r, h] = [i === 0 ? 0 : 3 + (i % 3) * 2, 38 - (i % 4) * 3.6 + (i === 0 ? 3 : 0)]
      const [x, y] = [10 + cos(u) * r, 10 + sin(u) * r]
      s.tr(m('farba', [96, 146, 88]), [[10, 10, 15], [10 + cos(u) * r * 0.5, 10 + sin(u) * r * 0.5, 26], [x, y, h]], 0.4, 5)
      if (i % 2) s.list(m('list', ...LIST), 10 + cos(u) * r * 0.4, 10 + sin(u) * r * 0.4, 24, i * 137.5 + 40, 40, 9, 3.4, 60, 0.7, 4)
      const P = m('list', i % 3 === 2 ? [250, 244, 236] : c.f, od(c.f, i % 3 === 2 ? 1.5 : 1.35))
      for (let k = 0; k < 7; k++) s.list(P, x, y, h, k * 51 + i * 20, 34, 4.8, 3.2, 24, 0.62, 3)
      for (let k = 0; k < 5; k++) s.list(P, x, y, h + 0.3, k * 72 + i * 9, 62, 3.6, 2.6, 24, 0.62, 3)
      s.gula(m('farba', F('horcica')), x, y, h + 1, 1.3, 1, 8)
    }
  },
  visiaca(s, c) {
    s.kv(DUB, 6, 24, 0, 1.6, 74, 88, 0.6)
    s.tr(MOSADZ, [[15, 1, 84], [15, 14, 85], [15, 15, 82]], 0.8, 6)
    for (const a of [0, 120, 240]) s.tr(m('latka', [226, 208, 176]), [[15, 15, 83], [15 + cos((a * PI) / 180) * 8.6, 15 + sin((a * PI) / 180) * 8.6, 64]], 0.45, 5)
    const z = crepnik(s, c, 15, 15, 50, 9, 14)
    for (let i = 0; i < 13; i++) {
      const u = ((i * 137.5) * PI) / 180
      const dl = 24 + ((i * 7) % 10) * 3.4
      const b: V3[] = []
      for (let t = 0; t <= 7; t++) {
        const q = Math.min(1, t / 2)
        b.push([15 + cos(u) * (4 + q * 7), Math.max(1.4, 15 + sin(u) * (4 + q * 7)), z + 2 + sin(q * PI) * 2.5 - (Math.max(0, t - 1) / 6) * dl])
      }
      s.tr(m('farba', [104, 156, 96]), b, 0.4, 4)
      b.forEach((p, t) => t > 0 && s.list(m('list', t % 2 ? [110, 168, 104] : [84, 148, 90], [170, 204, 140]), ...p, (u * 180) / PI + (t % 2 ? 50 : -50), -8, 6.6, 4.6, 50, 0.6, 3))
    }
    for (let i = 0; i < 12; i++) s.list(m('list', [110, 168, 104], [170, 204, 140]), 15, 15, z + 1, i * 30, 50 - (i % 3) * 16, 10, 5, 70, 0.6, 4)
  },
  // ─────────── koberce ───────────
  velky: (s, c) => (s.koberec(c.f, od(c.f, c.f[0] > 220 ? 0.7 : 1.62), 0, 100, 70), strapce(s, c.f, 200, 140, 1)),
  kruhovy: (s, c) => s.koberec(c.f, od(c.f, c.f[0] > 232 ? 0.76 : 1.6), 1, 80, 80, true),
  huna(s, c) {
    const l = m('huna', c.f)
    const P: Prstenec[] = [[66, 41, -1, 0.3], [68, 43, -1, 1.6], [66, 41, -1, 3.4], [52, 31, -1, 4], [0, 0, 0, 4]]
    s.lo(l, 70, 45, P, 40)
    for (let i = 0; i < 90; i++) {
      const u = (i / 90) * 2 * PI
      s.list(l, 70 + cos(u) * 65, 45 + sin(u) * 40, 2.4, (u * 180) / PI + ((i * 37) % 30) - 15, 4, 5.5 + (i % 4), 4, 24, 0.5, 2)
    }
  },
  behun: (s, c) => (s.tam(0, 200, 0, 0, 0, -90, () => s.koberec(c.f, od(c.f, c.f[0] > 220 ? 0.74 : 1.6), 3, 100, 40)), strapce(s, c.f, 80, 200, 0)),
  predlozka(s, c) {
    s.lo(m('huna', c.f), 35, 25, [[34, 24, 7, 0], [35, 25, 8, 1], [34, 24, 7, 2.6], [30, 20, 5, 3], [0, 0, 0, 3]], 24)
    s.lo(m('huna', od(c.f, 1.4)), 35, 25, [[28, 18, 4, 2.9], [27.6, 17.6, 4, 3.3], [25, 15, 3, 3.3], [24.6, 14.6, 3, 2.9]], 24, true)
  },
  duha(s, c) {
    const l: Latka = { ...m('koberec', c.f, undefined, 4), roz: [88, 48] }
    // Polkruh z pásov.
    for (let i = 0; i < 30; i++) {
      const [y0, y1] = [(i / 30) * 96, ((i + 1) / 30) * 96]
      const x = (y: number) => 88 * Math.sqrt(Math.max(0, 1 - ((96 - y) / 96) ** 2))
      s.plochaUV(l, [90 - x(y1), 2 + y1, 1.4], [90 + x(y1), 2 + y1, 1.4], [90 + x(y0), 2 + y0, 1.4], [90 - x(y0), 2 + y0, 1.4], () => [0, 0], [90, 56])
    }
    s.kv(m('huna', od(c.f, 0.88)), 2, 178, 97, 99, 0, 1.5, 0.5)
  },
  // ─────────── na stenu ───────────
  okno: (s, c) => okno(s, c, 120, 130, 1),
  velkeokno: (s, c) => okno(s, c, 180, 180, 2),
  zavesy(s, c) {
    s.tr(MOSADZ, [[1, 7, 231], [199, 7, 231]], 1.3, 10)
    for (const x of [1.6, 198.4]) s.gula(MOSADZ, x, 7, 231, 3, 3, 14)
    for (const x of [44, 156]) s.tr(MOSADZ, [[x, 0, 231], [x, 7, 231]], 0.9, 6)
    const L = m('latka', c.f)
    for (const x0 of [3, 161]) {
      // Riasy: hladká vlnovka, dole trochu širšia.
      const n = 40
      for (let i = 0; i < n; i++) {
        const t = [i / n, (i + 1) / n]
        const q = (e: number, z: number, k: number): V3 => [x0 + 18 + (t[e]! - 0.5) * 36 * k, 6 + sin(t[e]! * PI * 9) * 3.6, z]
        s.hladka(L, [q(0, 1, 1.06), q(1, 1, 1.06), q(1, 120, 0.94), q(0, 120, 0.94), q(1, 227, 1), q(0, 227, 1)], (t[0]! + t[1]!) / 2, n)
      }
      for (let i = 0; i < 6; i++) s.tam(x0 + 3 + i * 6, 7, 230, 0, 90, 0, () => s.rot(MOSADZ, 0, 0, [[1.9, -0.5], [2.5, 0], [1.9, 0.5]], 10))
    }
  },
  dvere(s, { D }) {
    for (const x of [0, 82]) s.kv(D, x, x + 8, 0, 5, 0, 206, 1)
    s.kv(D, 0, 90, 0, 5.4, 198, 206, 1)
    s.kv(D, 8, 82, 0, 2, 0.6, 198, 0.3)
    const vypln = (x0: number, x1: number, z0: number, z1: number) => {
      s.kv(D, x0, x1, 1.4, 3, z0, z1, 0.5)
      s.kv(D, x0 + 4, x1 - 4, 2, 4, z0 + 4, z1 - 4, 1.4, 2)
    }
    for (const [x0, x1] of [[14, 43], [47, 76]] as const) (vypln(x0, x1, 14, 84), vypln(x0, x1, 98, 190))
    s.kv(MOSADZ, 73, 78.6, 1.6, 2.8, 92, 110, 0.6)
    s.tr(MOSADZ, [[76, 2, 104], [76, 7, 104], [64, 7, 104]], 1, 8)
  },
  obraz(s, c) {
    s.kv(DUB, 0, 80, 0, 3.4, 0, 60, 0.8)
    s.kv(m('farba', [252, 250, 244]), 3, 77, 2, 3.7, 3, 57, 0.2)
    s.plocha(m('obraz', c.f, undefined, { tehla: 0, modra: 3, nocna: 4, zelena: 5, krem: 1, ruzova: 2 }[c.id as string] ?? 0), [8, 3.8, 8], [72, 3.8, 8], [72, 3.8, 52], [8, 3.8, 52])
  },
  plagat(s, c) {
    s.kv(m('farba', [66, 64, 70]), 0, 50, 0, 2.2, 0, 70, 0.4)
    s.plocha(m('obraz', c.f, undefined, { zelena: 5, ruzova: 6, krem: 1, modra: 3, nocna: 4, tehla: 0 }[c.id as string] ?? 5), [1.4, 2.4, 1.4], [48.6, 2.4, 1.4], [48.6, 2.4, 68.6], [1.4, 2.4, 68.6])
  },
  trojica(s, { D }) {
    for (const [i, n] of [[0, 5], [1, 2], [2, 1]] as const) {
      const [x, z] = [i * 38, i === 1 ? 5 : 2]
      s.kv(D, x, x + 34, 0, 3, z, z + 44, 0.7)
      s.kv(m('farba', [252, 250, 244]), x + 2.4, x + 31.6, 2, 3.3, z + 2.4, z + 41.6, 0.2)
      s.plocha(m('obraz', [0, 0, 0], undefined, n), [x + 6, 3.4, z + 7], [x + 28, 3.4, z + 7], [x + 28, 3.4, z + 37], [x + 6, 3.4, z + 37])
    }
  },
  hodiny(s, { D }) {
    s.tam(20, 0, 20, -90, 0, 0, () => {
      s.rot(D, 0, 0, [[17.6, 0], [18.6, 1], [18.6, 3.6], [17.6, 4.6], [16.2, 4], [15.8, 2.6]], 44, true)
      s.rot(m('farba', [253, 251, 245]), 0, 0, [[16, 2.6], [0, 2.7]], 36)
      for (let i = 0; i < 12; i++) s.tam(0, 0, 2.8, 0, 0, i * 30, () => s.kv(TMAVY, 13.6 - (i % 3 ? 1.6 : 3.4), 13.8, -0.45, 0.45, 0, 0.4, 0.1))
    })
    for (const [u, dl, r] of [[150, 9, 0.8], [30, 13, 0.55]] as const) s.tr(TMAVY, [[20, 3.6, 20], [20 + cos((u * PI) / 180) * dl, 3.6, 20 + sin((u * PI) / 180) * dl]], r, 6)
    s.gula(MOSADZ, 20, 3.8, 20, 1.3, 1.3, 10)
  },
  polica(s, { D }) {
    s.kv(D, 0, 80, 0, 20, 8.4, 12, 1, 2)
    for (const x of [14, 66]) (s.kv(MOSADZ, x - 1, x + 1, 0, 1.2, 0, 9, 0.4), s.tr(MOSADZ, [[x, 1, 1], [x, 9, 3], [x, 16, 8.4]], 0.9, 7))
  },
  nastenka(s, { D }) {
    s.kv(D, 0, 90, 0, 3, 0, 60, 0.8)
    s.kv(m('huna', [214, 168, 116]), 3, 87, 1.6, 3.3, 3, 57, 0.2)
    const papier = (x: number, z: number, w: number, h: number, f: RGB, a: number, n?: number) =>
      s.tam(x, 3.4, z, 0, a, 0, () => {
        s.kv(m('farba', f), -w / 2, w / 2, 0, 0.5, -h / 2, h / 2, 0.15)
        if (n !== undefined) s.plocha(m('obraz', [0, 0, 0], undefined, n), [-w / 2 + 1.4, 0.7, -h / 2 + 3], [w / 2 - 1.4, 0.7, -h / 2 + 3], [w / 2 - 1.4, 0.7, h / 2 - 1.4], [-w / 2 + 1.4, 0.7, h / 2 - 1.4])
        s.gula(m('lesk', F('tehla')), 0, 1, h / 2 - 2.4, 1.2, 1.2, 8)
      })
    papier(18, 40, 20, 22, [252, 250, 244], 4, 3)
    papier(44, 42, 15, 15, [252, 224, 128], -3)
    papier(70, 38, 22, 26, [252, 250, 244], -4, 0)
    papier(20, 15, 16, 14, [186, 218, 232], -5)
    papier(46, 17, 20, 20, [252, 250, 244], 3, 6)
    papier(73, 13, 15, 13, [196, 224, 190], 5)
  },
  vlajocky(s, c) {
    const z = (x: number) => 28 - sin((x / 160) * PI) * 12
    s.tr(m('farba', [236, 228, 214]), Array.from({ length: 17 }, (_, i) => [i * 10, 1.4, z(i * 10)] as const), 0.6, 5)
    const farby = [c.f, F('tehla'), F('krem'), F('tyrkys'), F('ruzova'), F('zelena')]
    for (let i = 0; i < 10; i++) {
      const [x0, x1] = [4 + i * 15.4, 16 + i * 15.4]
      s.plocha(m('latka', farby[i % 6]!, [255, 252, 244], i % 2 ? 2 : 0), [x0, 1.6, z(x0)], [(x0 + x1) / 2 - 0.3, 2, z((x0 + x1) / 2) - 15], [(x0 + x1) / 2 + 0.3, 2, z((x0 + x1) / 2) - 15], [x1, 1.6, z(x1)])
    }
  },
  // ─────────── drobnosti ───────────
  knihy(s, c) {
    const f = [c.f, KNIHY[4]!, KNIHY[6]!, KNIHY[2]!]
    f.forEach((g, i) =>
      s.tam(15, 10, i * 3.2, 0, 0, [4, -7, 9, -2][i]!, () => {
        const [w, d] = [13 - i * 1.1, 8.8 - i * 0.6]
        s.kv(m('farba', [250, 244, 230]), -w + 0.6, w - 0.6, -d + 0.4, d - 0.6, 0.5, 2.7, 0.2)
        s.kv(m('kniha', g), -w, w, -d, d, 0, 0.6, 0.2)
        s.kv(m('kniha', g), -w, w, -d, d, 2.6, 3.2, 0.25)
        s.kv(m('kniha', g), -w, w, d - 0.9, d, 0, 3.2, 0.4)
      }),
    )
  },
  televizor(s, c) {
    const L = m('farba', c.f)
    s.kv(L, 1, 109, 7, 11, 7, 69, 1, 2)
    s.plocha(m('obrazovka', [0, 0, 0], undefined, 0), [2.6, 11.2, 9], [107.4, 11.2, 9], [107.4, 11.2, 67.4], [2.6, 11.2, 67.4])
    s.kv(L, 28, 82, 6, 8.4, 20, 54, 1.4)
    for (const x of [26, 84]) s.tr(L, [[x, 1, 0.8], [x, 9, 8], [x, 18, 0.8]], 0.8, 7)
  },
  pocitac(s, c) {
    const L = m('farba', c.f)
    s.kv(L, 7, 53, 7, 9.6, 14, 44, 1, 2)
    s.plocha(m('obrazovka', [0, 0, 0], undefined, 1), [8.4, 9.8, 15.6], [51.6, 9.8, 15.6], [51.6, 9.8, 42.6], [8.4, 9.8, 42.6])
    s.tr(CHROM, [[30, 6, 0.5], [30, 6, 22]], 1.5, 10)
    s.lo(CHROM, 30, 8, [[10, 6, 2, 0], [10, 6, 2, 1], [9.4, 5.4, 2, 1.4]], 16)
    s.kv(m('farba', [240, 240, 240]), 10, 42, 17, 28, 0, 1.6, 0.7)
    for (let r = 0; r < 4; r++) for (let i = 0; i < 12; i++) s.kv(m('farba', r === 3 && i > 2 && i < 8 ? [206, 212, 220] : [252, 252, 252]), 11 + i * 2.55, 13 + i * 2.55, 18 + r * 2.4, 20 + r * 2.4, 1.4, 2.3, 0.3)
    s.van(m('lesk', [244, 244, 246]), 49, 23, 1.3, 3, 4.4, 1.6, 1, 0.8, 14)
  },
  notebook(s, c) {
    const L = m('kov', c.f)
    s.kv(L, 0.5, 29.5, 8, 28.5, 0, 1.8, 0.7, 2)
    s.kv(m('farba', [56, 58, 66]), 3, 27, 10.4, 19.6, 1.4, 2, 0.2)
    s.kv(m('farba', od(c.f, 0.8)), 11, 19, 21, 27, 1.4, 1.95, 0.2)
    s.tam(0, 8.4, 1.6, 16, 0, 0, () => {
      s.kv(L, 0.5, 29.5, -1, 0.2, 0, 21, 0.5)
      s.plocha(m('obrazovka', [0, 0, 0], undefined, 1), [1.6, 0.4, 1.4], [28.4, 0.4, 1.4], [28.4, 0.4, 19.8], [1.6, 0.4, 19.8])
    })
  },
  caj(s, c) {
    const L = m('lesk', c.f, [255, 253, 246], 2)
    s.lo(DUB, 15, 10, [[14, 9, 4, 0], [14.8, 9.8, 5, 1], [14.8, 9.8, 5, 2.2], [14, 9, 4, 2.2], [13.6, 8.6, 4, 1.2], [0, 0, 0, 1.2]], 24)
    s.rot(L, 10.6, 9, [[3, 1.4], [5.4, 3], [6.2, 6.4], [5, 9.6], [3.2, 11]], 24)
    s.rot(m('lesk', c.f), 10.6, 9, [[3.4, 11], [2.4, 12.2], [0.6, 12.7], [0.9, 14], [0, 14.4]], 18)
    s.tr(m('lesk', c.f), [[15.6, 9.6, 5], [18.4, 10, 7.4], [19.6, 10, 10.4]], [1.4, 0.8], 8)
    s.tr(m('lesk', c.f), [[5.6, 9, 9], [2, 9, 9], [1.6, 9, 5], [5, 9, 4]], 0.7, 7)
    s.rot(L, 24, 13.4, [[1.6, 1.3], [2.8, 2.2], [3.3, 6], [2.9, 6], [2.5, 4.6]], 18)
    s.rot(m('lesk', [150, 88, 48]), 24, 13.4, [[2.9, 5], [0, 5.1]], 14)
    s.tr(L, [[27, 13.4, 5.2], [29, 13.4, 4.4], [27, 13.4, 2.8]], 0.45, 6)
  },
  ovocie(s, c) {
    const l = c.id === 'dub' ? DUB : m('lesk', c.f)
    s.rot(l, 15, 15, [[5, 0], [5.4, 1], [9, 3], [13, 7.4], [13.6, 8.6], [12.8, 8.6], [8, 4.4], [0, 3]], 32)
    const J = (x: number, y: number, z: number, f: RGB, r = 3.9) => (s.van(m('lesk', f), x, y, z, r, r, r * 0.94, 1, 0.92, 18), s.tr(HLINA, [[x, y, z + r * 0.8], [x + 0.4, y, z + r + 1.2]], 0.3, 4))
    J(10.6, 12, 8.4, [206, 66, 58])
    J(18.6, 11, 8.4, [150, 184, 78])
    J(15, 19, 8.6, [236, 150, 62], 4.1)
    J(14.6, 13.6, 13, [214, 84, 66], 3.7)
    for (const a of [0, 1, 2]) s.tr(m('lesk', [244, 206, 84]), [[20 + a, 15 + a * 1.6, 7.6], [23 + a * 0.6, 18 + a, 10.4], [22 + a * 0.3, 22 + a * 0.5, 12.6], [18, 24, 13]], [1.5, 1], 8)
  },
  hrniec(s, c) {
    const L = m('lesk', c.f)
    s.rot(L, 15, 15, [[9.4, 0], [10.6, 1], [11, 3], [11, 11.6], [11.6, 12]], 32)
    s.rot(L, 15, 15, [[11.8, 12], [11.8, 12.8], [8, 15], [3, 16.2], [0, 16.4]], 32)
    s.rot(MOSADZ, 15, 15, [[1.4, 16], [1.2, 17.6], [2.2, 18.6], [1.6, 19.8], [0, 20]], 16)
    for (const k of [-1, 1]) s.tr(L, [[15 + k * 10.6, 12, 9.6], [15 + k * 14, 12, 10], [15 + k * 14, 18, 10], [15 + k * 10.6, 18, 9.6]], 1, 8)
  },
  fotka(s, { D }) {
    s.tam(10, 4.6, 0, 12, 0, 0, () => {
      s.kv(D, -8.6, 8.6, -0.8, 1, 0, 22, 0.6)
      s.kv(m('farba', [252, 250, 244]), -6.8, 6.8, 0.6, 1.2, 1.8, 20.2, 0.1)
      s.plocha(m('obraz', [0, 0, 0], undefined, 0), [-5.2, 1.3, 3.6], [5.2, 1.3, 3.6], [5.2, 1.3, 18.4], [-5.2, 1.3, 18.4])
    })
    s.tr(D, [[10, 0.4, 0.5], [10, 2, 13]], 0.6, 5)
  },
  vankus(s, c) {
    s.tam(20, 10, 17, 20, 0, 0, () => {
      s.van(m('latka', c.f, od(c.f, c.f[0] > 220 && c.f[2] > 180 ? 0.78 : 1.5), c.id === 'horcica' || c.id === 'modra' ? 3 : c.id === 'ruzova' ? 2 : 6), 0, 0, 0, 19, 7, 17.4, 0.36, 0.52, 28)
      for (const x of [-18.4, 18.4]) for (const z of [-16.8, 16.8]) s.gula(m('latka', od(c.f, 0.75)), x * 0.9, 0, z * 0.9, 1.7, 1.7, 8)
    })
  },
  medved(s, c) {
    s.telo(m('srst', c.f, od(c.f, c.f[0] > 220 ? 0.84 : 1.55)), mackoKapsuly, 1.5, 1.2)
    for (const x of [11, 19]) s.gula(m('lesk', [38, 32, 34]), x, 20.4, 31, 1, 1.1, 10)
    s.van(m('lesk', [52, 38, 36]), 15, 23, 29.2, 1.5, 0.9, 1.1, 1, 1, 10)
    s.tam(15, 19.6, 20.6, 0, 0, 0, () => (s.van(m('latka', F('tehla')), -3, 0, 0, 2.9, 1.1, 2, 0.8, 1, 12), s.van(m('latka', F('tehla')), 3, 0, 0, 2.9, 1.1, 2, 0.8, 1, 12), s.gula(m('latka', od(F('tehla'), 0.8)), 0, 0.6, 0, 1.3, 1.3, 8)))
  },
  kocky(s, c) {
    pismenaKocky(s, 7, 11, 0, 4.6, c.f, 12)
    pismenaKocky(s, 18, 9.6, 0, 4.6, F('tyrkys'), -8)
    pismenaKocky(s, 12.4, 10, 9.3, 4.4, F('horcica'), 28)
    pismenaKocky(s, 26, 14.4, 0, 3, F('ruzova'), 40)
  },
  lopta(s, c) {
    s.telo({ ...m('srst', c.f, [252, 248, 238]), n: 2 }, [[15, 15, 13.4, 15, 15.01, 13.4, 13.2, 13.2]], 1, 1.5)
  },
  vlacik(s, c) {
    const kolesa = (x: number) => { for (const y of [5, 15]) s.tam(x, y, 2.6, 90, 0, 0, () => s.rot(m('farba', F('horcica')), 0, 0, [[2.6, -1], [2.6, 1], [1, 1.3]], 16)) }
    for (const x of [5, 12, 22, 28, 38, 45]) kolesa(x)
    s.kv(m('farba', c.f), 1, 16, 6, 14, 3, 6, 0.8)
    s.tam(0, 10, 9, 0, 90, 0, () => s.rot(m('farba', c.f), 0, 0, [[0, 0.4], [3.4, 1], [3.8, 2], [3.8, 10]], 20))
    s.rot(TMAVY, 4.4, 10, [[1.2, 11.6], [1.1, 15], [2, 17.4], [1.4, 17.4]], 14)
    s.kv(m('farba', F('modra')), 9.6, 16.4, 5.4, 14.6, 5, 15.4, 0.8, 2)
    s.kv(m('farba', od(c.f, 0.9)), 8.8, 17.2, 4.6, 15.4, 15, 17, 0.9, 2)
    for (const [x, f] of [[19, F('zelena')], [35, F('ruzova')]] as const) {
      s.kv(m('farba', f), x, x + 13, 5.6, 14.4, 3, 8, 0.8, 2)
      s.tr(TMAVY, [[x - 3.4, 10, 4], [x + 0.5, 10, 4]], 0.6, 5)
      for (let i = 0; i < 4; i++) s.gula(m('farba', KNIHY[(i * 3 + (x > 30 ? 1 : 2)) % 10]!), x + 3 + (i % 2) * 6.6, 8 + (i >> 1) * 4, 9.4, 2.5, 2.5, 12)
    }
  },
  globus(s, { D }) {
    s.rot(D, 10, 10, [[6, 0], [6.6, 1], [6, 2.4], [2, 3.6], [1.2, 5], [1.2, 9]], 24)
    s.tr(MOSADZ, Array.from({ length: 12 }, (_, i) => { const u = ((-112 + i * 18.4) * PI) / 180; return [10 + cos(u) * 10 * 0.95, 10, 19.6 + sin(u) * 10.8] as const }), 0.7, 7)
    s.telo({ ...m('srst', [110, 172, 204], [136, 176, 112]), n: 3 }, [[10, 10, 19.6, 10, 10.01, 19.6, 9, 9]], 1, 1.2)
  },
  radio(s, c) {
    s.kv(m('lesk', c.f), 1, 29, 4, 16, 1.4, 18, 3, 3)
    for (const x of [5, 25]) s.tr(DUB, [[x, 10, 0], [x, 10, 2]], 1, 7)
    s.kv(m('kosik', [240, 228, 202]), 3.6, 17, 15.4, 16.5, 4, 15.4, 0.8, 2)
    s.kv(m('farba', [252, 246, 226]), 18.6, 27, 15.4, 16.4, 10.4, 15.2, 0.7, 2)
    s.tam(22.8, 16, 6.6, -90, 0, 0, () => s.rot(MOSADZ, 0, 0, [[2.6, -0.3], [2.6, 1], [1.9, 1.7]], 18))
    s.tr(MOSADZ, [[7, 10, 17], [7, 10, 21], [23, 10, 21], [23, 10, 17]], 0.6, 7)
  },
  gitara(s, { D, f, id }) {
    for (const k of [-1, 1]) s.tr(TMAVY, [[20 + k * 13, 34, 0.8], [20 + k * 7, 20, 18], [20 + k * 5, 14, 46]], 1, 7)
    s.tr(TMAVY, [[20, 4, 0.8], [20, 13, 46]], 1, 7)
    s.tam(20, 23, 10, 12, 0, 0, () => {
      const telo = id === 'dub' || id === 'orech' ? D : m('lesk', f)
      const bok = id === 'dub' ? ORECH : m('farba', od(f, 0.72))
      // Obrys odspodu: spodné brucho, pás, horné brucho.
      const obrys = [[0, 0], [5.6, 0.7], [9.6, 2.6], [12.6, 6], [14.2, 10.4], [14, 15], [12.2, 19.4], [9.8, 23.2], [8.8, 26.6], [9.4, 30], [10.6, 33.6], [10.8, 37.4], [9.4, 41], [6.4, 43.6], [3, 44.6], [0, 44.8]] as const
      const uv = () => [3, 2] as const
      for (let i = 0; i < obrys.length - 1; i++) {
        const [[w0, z0], [w1, z1]] = [obrys[i]!, obrys[i + 1]!]
        s.plochaUV(telo, [-w0, 4, z0], [w0, 4, z0], [w1, 4, z1], [-w1, 4, z1], uv)
        s.plochaUV(bok, [w0, -4, z0], [-w0, -4, z0], [-w1, -4, z1], [w1, -4, z1], uv)
        s.plochaUV(bok, [w0, 4, z0], [w0, -4, z0], [w1, -4, z1], [w1, 4, z1], uv)
        s.plochaUV(bok, [-w0, -4, z0], [-w0, 4, z0], [-w1, 4, z1], [-w1, -4, z1], uv)
      }
      s.tam(0, 4.1, 27, -90, 0, 0, () => s.rot(m('farba', [46, 34, 30]), 0, 0, [[5, 0], [5, 0.25]], 24))
      s.kv(ORECH, -6, 6, 4, 5.4, 9.6, 12, 0.5)
      s.kv(ORECH, -2.4, 2.4, 2.6, 5, 33, 82, 0.6)
      s.kv(DUB, -3.4, 3.4, 1.6, 4, 81, 93, 0.8)
      for (let i = 0; i < 6; i++) (s.tr(CHROM, [[-1.8 + i * 0.72, 5.6, 11], [-1.8 + i * 0.72, 5.4, 83]], 0.14, 4), s.gula(CHROM, i % 2 ? 4.4 : -4.4, 3, 83.4 + (i >> 1) * 3.4, 1, 1, 8))
    })
  },
  // ─────────── zvieratká ───────────
  macka(s, x) {
    const c = srst(x)
    const b = c.f[0] > 225 ? od(c.f, 0.86) : od(c.f, 1.72)
    s.telo({ ...m('srst', c.f, c.id === 'cierna' ? [250, 246, 240] : b), n: c.id === 'tehla' || c.id === 'siva' ? 1 : 0 }, [
      [10, 10, 7.4, 10, 15, 17, 6.8, 4.6], [10, 18.4, 7, 10, 17.4, 14, 3.4, 3.2, 1], [7.4, 20, 9, 7.4, 21.6, 1.6, 1.9, 1.9, 0.2], [12.6, 20, 9, 12.6, 21.6, 1.6, 1.9, 1.9, 0.2], [7.3, 22.4, 1.5, 7.3, 23, 1.5, 1.7, 1.7, 1], [12.7, 22.4, 1.5, 12.7, 23, 1.5, 1.7, 1.7, 1],
      [4.8, 12, 4, 4.6, 17, 2, 4, 2], [15.2, 12, 4, 15.4, 17, 2, 4, 2], [10, 16.4, 24.4, 10, 17.4, 24.2, 5.7, 5.2], [10, 21.6, 22.6, 10, 22, 22.4, 2.2, 2, 1],
      [6.6, 15.4, 28, 5.5, 15, 32.6, 2, 0.5], [13.4, 15.4, 28, 14.5, 15, 32.6, 2, 0.5], [10, 5, 3, 3, 5, 2.6, 2.3, 2.1], [3, 5, 2.6, 0.9, 13, 2.2, 2.1, 1.9], [0.9, 13, 2.2, 2.6, 19, 2.4, 1.9, 1.5, 0.8],
    ], 0.95, 0.9)
    oci(s, [7.6, 12.4], 22.1, 25.3, 1.15, [126, 170, 96])
    s.gula(m('lesk', [226, 132, 130]), 10, 24, 23.3, 0.7, 0.55, 8)
    fuzy(s, 10, 23, 22.2, 6)
  },
  spiaca(s, x) {
    const c = srst(x)
    const b = c.f[0] > 225 ? od(c.f, 0.86) : od(c.f, 1.6)
    const K: Kapsula[] = [
      [13, 15, 7.4, 25, 13, 7.6, 9, 8.4], [11.6, 23, 6, 14, 27, 5.6, 7.6, 6.4], [28, 18, 7, 28.4, 22, 7, 6.6, 5.4], [26.6, 28, 7.6, 27, 29.6, 7.2, 5.3, 4.9], [28, 33.8, 5.6, 28.2, 34.4, 5.4, 2.2, 2, 1],
      [23.2, 27.4, 11, 22.2, 27, 15, 1.9, 0.5], [30.4, 26.6, 11, 31.6, 25.8, 15, 1.9, 0.5], [17, 30, 3, 21.4, 33.4, 2.6, 3, 2.4, 0.7],
      [5, 20, 4, 3.6, 28, 2.6, 2.8, 2.4], [3.6, 28, 2.6, 9, 34.6, 2.4, 2.4, 2.2, 0.1], [9, 34.6, 2.4, 16.4, 36.6, 2.4, 2.2, 1.7, 1],
    ]
    s.telo({ ...m('srst', c.f, c.id === 'cierna' ? [250, 246, 240] : b), n: c.id === 'tehla' || c.id === 'siva' ? 1 : 0 }, K, 1, 1.05)
    for (const x of [24.6, 30]) s.tr(TMAVY, [[x - 1.3, 34 - Math.abs(x - 27.4) * 0.3, 9], [x, 34.5 - Math.abs(x - 27.4) * 0.3, 8.3], [x + 1.3, 34 - Math.abs(x - 27.4) * 0.3, 9]], 0.3, 4)
    s.gula(m('lesk', [226, 132, 130]), 28.2, 36.3, 6.3, 0.75, 0.6, 8)
  },
  pes(s, x) {
    const c = srst(x)
    const b = c.f[0] > 225 ? od(c.f, 0.88) : od(c.f, 1.7)
    s.telo(m('srst', c.f, c.id === 'cierna' ? [214, 158, 104] : b), [
      [15, 15, 13, 15, 27, 26, 9.4, 7.4], [15, 30, 17, 15, 30, 27, 5.6, 5.4, 1], [10.6, 32, 20, 10.6, 34.6, 2.6, 3.2, 2.6, 0.1], [19.4, 32, 20, 19.4, 34.6, 2.6, 3.2, 2.6, 0.1], [10.5, 36, 2.3, 10.5, 37.4, 2.3, 2.4, 2.4, 1], [19.5, 36, 2.3, 19.5, 37.4, 2.3, 2.4, 2.4, 1],
      [6.6, 15, 7, 6.4, 23, 2.8, 5.6, 2.8], [23.4, 15, 7, 23.6, 23, 2.8, 5.6, 2.8], [15, 28, 30, 15, 29, 39, 5.4, 5.8], [15, 29, 41, 15, 31.6, 41.4, 7.6, 7], [15, 36, 38.6, 15, 41.6, 37.8, 3.9, 3.1, 1],
      [8.4, 28, 46, 5.8, 29.6, 34, 2.6, 3.2, -0.3], [21.6, 28, 46, 24.2, 29.6, 34, 2.6, 3.2, -0.3], [15, 8, 9, 15, 1.6, 17, 2.6, 1.3],
    ], 1.3, 1.25)
    oci(s, [11.9, 18.1], 37.3, 43, 1.25, [96, 60, 40])
    s.van(m('lesk', [44, 36, 38]), 15, 44.6, 39.4, 1.9, 1.2, 1.4, 1, 0.9, 12)
    s.van(m('lesk', [228, 128, 128]), 15, 43, 34.2, 1.6, 1.4, 1, 1, 0.9, 10)
    s.tam(15, 28.4, 32.6, -14, 0, 0, () => s.rot(m('latka', F('tehla')), 0, 0, [[6, 0], [7, 0.6], [7, 2.4], [6, 3]], 24, true))
    s.gula(MOSADZ, 15, 36, 30.6, 1.5, 1.5, 10)
  },
  zajac(s, c) {
    const b = c.f[0] > 225 ? [255, 252, 246] as RGB : od(c.f, 1.6)
    s.telo(m('srst', c.f, b), [
      [10, 9.6, 8, 10, 15, 8.6, 7.6, 6], [10, 19, 13, 10, 20, 13.4, 5, 4.8], [10, 24, 11.4, 10, 24.4, 11.4, 2.2, 2, 1], [8, 17, 17, 7, 12.6, 28.6, 1.7, 1.5], [12, 17, 17, 13, 12.6, 28.6, 1.7, 1.5], [7.4, 20, 5, 7.4, 22.4, 1.5, 2, 1.7, 0.6], [12.6, 20, 5, 12.6, 22.4, 1.5, 2, 1.7, 0.6],
      [4.4, 11, 4, 4.4, 16.6, 1.8, 3.9, 1.9], [15.6, 11, 4, 15.6, 16.6, 1.8, 3.9, 1.9], [10, 2.4, 7, 10, 2.3, 7, 2.8, 2.8, 1],
    ], 0.9, 0.9)
    for (const [x, k] of [[7.1, -1], [12.9, 1]] as const) s.list(m('farba', [240, 176, 178]), x - k * 0.1, 15.6, 19.6, 90 + k * 4, 107, 9, 2, -4, 0.6, 4)
    oci(s, [6.8, 13.2], 23, 14.9, 1.05, [70, 48, 44])
    s.gula(m('lesk', [226, 132, 130]), 10, 26.3, 12.4, 0.7, 0.5, 8)
  },
  akvarium(s, c) {
    const R = c.id === 'dub' || c.id === 'orech' ? c.D : m('farba', c.f)
    for (const z of [0, 36.4]) s.kv(R, 0, 60, 0, 30, z, z + 3.6, 0.8)
    s.kv(m('svetlo', [176, 228, 232], [72, 158, 190]), 1.4, 58.6, 1.4, 28.6, 3.4, 33.4, 0.4)
    s.kv(m('svetlo', [226, 242, 244]), 1.4, 58.6, 1.4, 28.6, 33.4, 36.6, 0.2)
    // Čo vidno cez sklo, leží tesne pred ním.
    for (let q = 0; q < 4; q++) {
      const bok = q & 1
      const na = (u: number, z: number): V3 => (q === 0 ? [u, 28.9, z] : q === 1 ? [58.9, 28.6 - u, z] : q === 2 ? [60 - u, 1.1, z] : [1.1, 1.4 + u, z])
      const k = q > 1 ? -1 : 1
      for (let i = 0; i < (bok ? 9 : 19); i++) s.van(m('svetlo', i % 2 ? [232, 204, 150] : [214, 182, 128]), ...na(2.6 + i * 3, 5.2), 1.9, 1.9, 1.6 + (i % 3) * 0.3, 1, 1, 8)
      const ryba = (u: number, z: number, f: RGB, sm: number) => {
        s.van(m('svetlo', f), ...na(u, z), bok ? 0.5 : 3, bok ? 3 : 0.5, 1.9, 1, 1, 14)
        s.plocha(m('svetlo', od(f, 0.9)), na(u - sm * 2.4, z), na(u - sm * 5, z - sm * 2), na(u - sm * 4.4, z), na(u - sm * 5, z + sm * 2))
        s.gula(m('farba', [30, 30, 40]), ...na(u + sm * 1.7, z + 0.5), 0.55, 0.55, 6)
      }
      if (bok) ryba(15, 20, [248, 150, 84], -k)
      else (ryba(17, 23, [248, 150, 84], k), ryba(38, 15, [250, 214, 96], -k), ryba(46, 27, [236, 120, 140], k))
      for (const u of bok ? [5, 22] : [7, 28, 52]) for (let j = 0; j < 3; j++) s.tr(m('svetlo', j % 2 ? [92, 168, 108] : [70, 146, 96]), [na(u + j * 1.5, 5), na(u + j * 1.5 + sin(j * 2) * 1.4, 12), na(u + j * 1.5 - 0.8, 18 + j * 3)], [0.8, 0.3], 5)
    }
  },
  pelech(s, c) {
    s.lo(m('latka', c.f), 35, 30, [[32, 27, 20, 0], [34.6, 29.6, 22, 4], [35, 30, 22, 9], [33.6, 28.6, 21, 14.6], [30, 25, 18, 17], [26.6, 21.6, 15, 14], [25.4, 20.4, 14, 8]], 36)
    s.van(m('huna', [250, 244, 232]), 35, 30, 6, 27, 22, 3.6, 0.7, 0.7, 28)
    s.lo(m('latka', od(c.f, 0.78)), 35, 30, [[34.6, 29.6, 22, 6], [35.4, 30.2, 22.4, 6.6], [34.9, 29.8, 22, 7.2]], 36, true)
  },
}
/** Ryšavá srsť je hnedšia než tehlová farba nábytku. */
const srst = (c: C): C => (c.id === 'tehla' ? { ...c, f: [224, 144, 84] } : c)
const mackoKapsuly: readonly Kapsula[] = [
  [15, 12.6, 9, 15, 13, 16, 8.4, 6.8], [15, 17.4, 11, 15, 17, 15, 4.6, 4.4, 1], [15, 13.6, 28, 15, 14.6, 28.4, 8, 7.8], [15, 20, 27.4, 15, 20.6, 27.4, 3.4, 3.1, 1], [8.6, 12.6, 34.6, 8, 12.4, 35.4, 2.9, 2.8], [21.4, 12.6, 34.6, 22, 12.4, 35.4, 2.9, 2.8], [8.5, 14.3, 35, 8.4, 14.6, 35.2, 1.7, 1.6, 1], [21.5, 14.3, 35, 21.6, 14.6, 35.2, 1.7, 1.6, 1],
  [8.4, 13, 17.6, 4, 18.6, 11.6, 3.4, 3.1], [21.6, 13, 17.6, 26, 18.6, 11.6, 3.4, 3.1], [9.4, 16, 4.4, 6.6, 24.6, 4.2, 4.2, 4], [20.6, 16, 4.4, 23.4, 24.6, 4.2, 4.2, 4], [6.2, 27.6, 4.4, 6.1, 28, 4.4, 2.6, 2.4, 1], [23.8, 27.6, 4.4, 23.9, 28, 4.4, 2.6, 2.4, 1],
]
function oci(s: Siet, x: readonly number[], y: number, z: number, r: number, f: RGB) {
  for (const a of x) {
    s.van(m('lesk', f), a, y, z, r, 0.6, r * 1.1, 1, 1, 12)
    s.van(m('lesk', [26, 22, 26]), a, y + 0.35, z, r * 0.62, 0.5, r * 0.84, 1, 1, 10)
    s.gula(m('farba', [255, 255, 255]), a + r * 0.28, y + 0.8, z + r * 0.34, r * 0.24, r * 0.24, 6)
  }
}
function fuzy(s: Siet, x: number, y: number, z: number, dl: number) {
  for (const k of [-1, 1]) for (const a of [-0.2, 0.1, 0.4]) s.tr(m('farba', [250, 248, 244]), [[x + k * 1.6, y, z], [x + k * dl, y - 0.6, z + a * 4]], 0.16, 4)
}
function strapce(s: Siet, f: RGB, w: number, d: number, naBokoch: number) {
  const l = m('latka', od(f, f[0] > 220 ? 0.86 : 1.5))
  const n = Math.round((naBokoch ? d : w) / 4)
  for (let i = 0; i < n; i++) for (const k of [0, 1]) {
    const t = 2 + (i * ((naBokoch ? d : w) - 4)) / (n - 1)
    if (naBokoch) s.tr(l, [[k ? w - 3.4 : 3.4, t, 1], [k ? w - 0.4 : 0.4, t + ((i * 7) % 3) * 0.4, 0.5]], 0.5, 4)
    else s.tr(l, [[t, k ? d - 3.4 : 3.4, 1], [t + ((i * 7) % 3) * 0.4, k ? d - 0.4 : 0.4, 0.5]], 0.5, 4)
  }
}
/** Okno: rám s priečkami, výhľad, parapet s kvetináčom. */
function okno(s: Siet, c: C, w: number, h: number, kridel: number) {
  const { D } = c
  s.plocha(m('vyhlad', [0, 0, 0]), [6, 0.6, 7], [w - 6, 0.6, 7], [w - 6, 0.6, h - 6], [6, 0.6, h - 6])
  for (const [a, b, e, f] of [[2, 8, 3, h - 1], [w - 8, w - 2, 3, h - 1], [2, w - 2, h - 7, h - 1], [2, w - 2, 3, 9]] as const) s.kv(D, a, b, 0, 4.4, e, f, 0.9, 2)
  const st = w / 2
  s.kv(D, st - 2.6, st + 2.6, 0, 3.6, 8, h - 6, 0.9, 2)
  const pz = 9 + (h - 16) * 0.68
  s.kv(D, 7, w - 7, 0, 2.8, pz - 1.6, pz + 1.6, 0.7, 2)
  if (kridel > 1) for (const x of [w * 0.27, w * 0.73]) s.kv(D, x - 1.4, x + 1.4, 0, 2.6, 8, h - 6, 0.6, 2)
  s.kv(D, 0, w, 0, 9.6, 0.4, 4, 1.2, 2)
  s.tr(MOSADZ, [[st + 1, 3.4, h * 0.44], [st + 1, 5.6, h * 0.44], [st + 1, 5.6, h * 0.44 - 7]], 0.7, 7)
}

const SIETE = new Map<string, Siet>()
/** Sieť kusa v danej farbe; drží sa v pamäti, lebo ten istý tvar treba na obrázok aj na tiene. */
export function tvar(id: IdVeci, farba: Farba): Siet {
  const kluc = `${id}|${farba}`
  let s = SIETE.get(kluc)
  if (!s) {
    const f = F(farba)
    s = new Siet()
    TVARY[id](s, { id: farba, f, D: m(farba === 'dub' || farba === 'orech' ? 'drevo' : 'farba', f), L: m('latka', f), noc: false })
    if (SIETE.size > 90) SIETE.delete(SIETE.keys().next().value!)
    SIETE.set(kluc, s)
  }
  return s
}
