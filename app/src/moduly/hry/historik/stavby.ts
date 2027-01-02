// SPDX-License-Identifier: MPL-2.0
// Stavby Historika od palisády po most. Priečelie je osvetlené, pravý bok v tieni; (0, 0) je stred päty stavby.

import { Stetec, sv } from './stetec'

export interface Vec {
  readonly w: number
  readonly h: number
  readonly k: (s: Stetec) => void
  /** Čo sa na veci hýbe (dym, plameň, vlajka); `t` sú sekundy. */
  readonly z?: (s: Stetec, t: number) => void
  /** Živá postava sa jemne pohupuje. */
  readonly zije?: boolean
}

const TMA = '#2a2230'
const okno = (s: Stetec, x: number, y: number, w: number, h: number, { ram = '#f4ecdc', sklo = ['#9cc4dc', '#3f6a8c'], kriz = true, oblu = false }: { ram?: string; sklo?: readonly [string, string]; kriz?: boolean; oblu?: boolean } = {}) => {
  const r = oblu ? w / 2 : 1
  s.c.save()
  s.obd(x - 1.6, y - 1.6, w + 3.2, h + 3.2, ram, oblu ? [r + 1.6, r + 1.6, 1, 1] as unknown as number : 1.4)
  s.obd(x, y, w, h, s.dole(y, y + h, ...sklo), oblu ? [r, r, 0, 0] as unknown as number : 0.6)
  if (kriz) s.obd(x + w / 2 - 0.6, y, 1.2, h, ram).obd(x, y + h * 0.42, w, 1.2, ram)
  s.obd(x - 2.4, y + h + 1, w + 4.8, 2, sv(ram, -0.25), 0.6)
  s.c.restore()
}
const dvere = (s: Stetec, x: number, w: number, h: number, farba = '#7a4a26', oblu = false, y = 0) => {
  const r = oblu ? w / 2 : 1
  s.obd(x - 2, y - h - 2, w + 4, h + 2, '#e8dcc4', oblu ? [r + 2, r + 2, 0, 0] as unknown as number : 1)
  s.c.save()
  s.c.beginPath()
  s.c.roundRect(x, y - h, w, h, oblu ? [r, r, 0, 0] : 0.6)
  s.c.clip()
  s.dosky(x, y - h, w, h, farba, { sirka: Math.max(3, w / 4) })
  s.c.restore()
  s.oval(x + w - 3, y - h * 0.45, 1, 1, '#efc75e')
}
/** Dom so štítom dopredu: priečelie `w`, steny `v`, štít `st`, bok do hĺbky `b`. */
function domStit(s: Stetec, { w, v, st, b, stena, strecha, presah = 5 }: { w: number; v: number; st: number; b: number; stena: (x: number, y: number, w: number, h: number) => void; strecha: (x: number, y: number, w: number, h: number) => void; presah?: number }): void {
  const [l, p] = [-w / 2 - b / 2, w / 2 - b / 2]
  const dv = b * 0.16
  s.tien(w + b, 0, 11)
  s.orez(`M${p} 0V${-v}L${p + b} ${-v - dv}V${-dv}Z`, () => (stena(p, -v - dv, b, v + dv + 1), s.obd(p, -v - dv, b, v + dv + 1, 'rgb(26 26 52 / 0.42)')))
  s.orez(`M${l} 0V${-v}L${(l + p) / 2} ${-v - st}L${p} ${-v}V0Z`, () => (stena(l, -v - st, w, v + st), s.obd(l, -v - st, w, v + st, s.bok(l, p, 'rgb(255 244 214 / 0.3)', 'rgb(60 50 80 / 0.12)'))))
  const [sx, sy] = [(l + p) / 2, -v - st]
  const k = presah / (w / 2)
  const strana = `M${sx} ${sy - 3}L${sx + b + 3} ${sy - dv - 3}L${p + b + presah} ${-v - dv + st * k}L${p + presah} ${-v + st * k}Z`
  s.orez(strana, () => (strecha(sx - 2, sy - dv - 6, w / 2 + b + presah + 6, st + dv + st * k + 10), s.obd(sx - 2, sy - dv - 6, w + b, st + dv + 30, s.bok(sx, p + b + 6, 'rgb(40 30 60 / 0.04)', 'rgb(30 24 54 / 0.34)'))))
  s.ciara(`M${l - presah} ${-v + st * k}L${sx} ${sy - 2}L${p + presah} ${-v + st * k}`, 'rgb(60 36 26 / 0.9)', 4.6).ciara(`M${l - presah} ${-v + st * k - 0.6}L${sx} ${sy - 2.8}`, 'rgb(255 226 170 / 0.55)', 1.4)
}
/** Dom strechou dopredu. */
function domSirka(s: Stetec, { w, v, st, b, stena, strecha, presah = 5, valba = 0 }: { w: number; v: number; st: number; b: number; stena: (x: number, y: number, w: number, h: number) => void; strecha: (x: number, y: number, w: number, h: number) => void; presah?: number; valba?: number }): void {
  const [l, p] = [-w / 2 - b / 2, w / 2 - b / 2]
  const dv = b * 0.16
  s.tien(w + b, 0, 11)
  s.orez(`M${p} 0V${-v}L${p + b / 2} ${-v - st - dv / 2}L${p + b} ${-v - dv}V${-dv}Z`, () => (stena(p, -v - st - dv, b, v + st + dv), s.obd(p, -v - st - dv, b, v + st + dv, 'rgb(26 26 52 / 0.42)')))
  s.orez(`M${l} 0V${-v}H${p}V0Z`, () => (stena(l, -v, w, v), s.obd(l, -v, w, v, s.bok(l, p, 'rgb(255 244 214 / 0.3)', 'rgb(60 50 80 / 0.1)')), s.obd(l, -v, w, 7, s.dole(-v, -v + 7, 'rgb(30 22 44 / 0.5)', 'rgb(30 22 44 / 0)'))))
  s.orez(`M${l - presah} ${-v + 4}L${l + b / 2 + valba} ${-v - st - dv / 2}H${p + b / 2 - valba + 2}L${p + presah} ${-v + 4}Z`, () => (strecha(l - presah, -v - st - dv, w + b, st + dv + 6), s.obd(l - presah, -v - st - dv, w + b, st + dv + 6, s.dole(-v - st, -v + 6, 'rgb(255 240 200 / 0.26)', 'rgb(30 20 50 / 0.2)'))))
  if (valba) s.orez(`M${p + b / 2 - valba} ${-v - st - dv / 2}L${p + presah} ${-v + 4}L${p + b + presah} ${-v - dv + 2}Z`, () => (strecha(p - valba, -v - st - dv, b + valba + presah + 4, st + dv + 8), s.obd(p - valba, -v - st - dv, b + valba + 20, st + 20, 'rgb(30 24 54 / 0.34)')))
  s.ciara(`M${l + b / 2 + valba} ${-v - st - dv / 2}H${p + b / 2 - valba + 1}`, 'rgb(70 40 28 / 0.7)', 2.6)
}
const komin = (s: Stetec, x: number, y: number, h = 16, w = 9) => s.mur(x, y - h, w, h, '#b96a4a', { rad: 3.4, tehla: true }).obd(x + w * 0.6, y - h, w * 0.4, h, 'rgb(30 20 50 / 0.3)').obd(x - 1.5, y - h - 2.5, w + 3, 3, '#e2cfb4', 0.6)
export const dym = (s: Stetec, t: number, x: number, y: number, sila = 1, farba = '236 234 240') => {
  for (let i = 0; i < 6; i++) {
    const f = (((t * 0.16 + i / 6) % 1) + 1) % 1
    s.oval(x + f * 22 * sila + Math.sin(t * 0.9 + i * 2) * 2.5, y - f * 46 * sila, (2.5 + f * 10) * sila, (2.2 + f * 8) * sila, `rgb(${farba} / ${0.5 * Math.sin(f * Math.PI)})`)
  }
}
export const plamen = (s: Stetec, t: number, x: number, y: number, k = 1) => {
  const g = s.c.createRadialGradient(x, y - 5 * k, 0, x, y - 5 * k, 20 * k)
  g.addColorStop(0, `rgb(255 190 90 / ${0.4 + Math.sin(t * 9) * 0.05})`)
  g.addColorStop(1, 'rgb(255 170 60 / 0)')
  s.oval(x, y - 5 * k, 20 * k, 18 * k, g)
  for (const [f, v, d] of [['#ff7a2c', 15, 0], ['#ffb43a', 11, 1.3], ['#fff0a8', 6.5, 2.4]] as const) {
    const q = Math.sin(t * 7 + d) * 1.6
    s.sk(x, y, () => s.tvar(`M${-v * 0.42} 0C${-v * 0.56} ${-v * 0.5} ${-v * 0.16 + q} ${-v * 0.6} ${q} ${-v - q * 0.7}C${v * 0.26 + q} ${-v * 0.62} ${v * 0.6} ${-v * 0.4} ${v * 0.42} 0Z`, f), k)
  }
}
/** Zástava na žrdi vpravo od (x, y), vlní sa; `co` kreslí jej plochu w × h. */
export function zastava(s: Stetec, t: number, x: number, y: number, w: number, h: number, co: (s: Stetec) => void): void {
  const n = 27
  const vlna = (q: number) => Math.sin(q * 5.5 - t * 3) * 2.2 * q
  for (let i = 0; i < n; i++) {
    const [a, b] = [i / n, (i + 1) / n]
    const sklon = (vlna(b) - vlna(a)) / (w / n)
    s.c.save()
    s.c.beginPath()
    s.c.rect(x + a * w - 0.3, y - 8, w / n + 0.6, h + 16)
    s.c.clip()
    s.c.transform(1, sklon, 0, 1, 0, y + vlna(a) - sklon * (x + a * w))
    s.c.translate(x, 0)
    co(s)
    s.c.restore()
  }
  // Záhyby: svetlo a tieň naraz cez celú látku, aby medzi pásikmi neboli vlásky.
  const g = s.c.createLinearGradient(x, 0, x + w, 0)
  for (let i = 0; i <= 12; i++) {
    const k = Math.cos((i / 12) * 5.5 - t * 3)
    g.addColorStop(i / 12, k > 0 ? `rgb(20 20 50 / ${0.17 * k})` : `rgb(255 255 255 / ${-0.2 * k})`)
  }
  s.c.fillStyle = g
  s.c.beginPath()
  for (let i = 0; i <= n; i++) s.c.lineTo(x + (i / n) * w, y + vlna(i / n))
  for (let i = n; i >= 0; i--) s.c.lineTo(x + (i / n) * w, y + h + vlna(i / n))
  s.c.fill()
}
export const zrd = (s: Stetec, h: number, x = 0) => s.obd(x - 1.6, -h, 3.2, h, s.bok(x - 1.6, x + 1.6, '#f2e6cf', '#8d7a5e'), 1).oval(x, -h - 2, 3, 3, s.stred(x, -h - 2, 3, '#fff2b8', '#d99c22'))

const OMIETKA = '#f3e6cb'
const biela = (f = OMIETKA) => (s: Stetec) => (x: number, y: number, w: number, h: number) => void s.obd(x, y, w, h, s.dole(y, y + h, sv(f, 0.3), sv(f, -0.1))).obd(x, y + h - 7, w, 7, sv(f, -0.28))

export const STAVBY = {
  // ── Kelti a Slovania ──
  brana: { w: 190, h: 120, k: (s) => {
    s.tien(180, 0, 12)
    for (const strana of [-1, 1]) s.sk(strana * 62, 0, () => {
      s.mur(-33, -40, 66, 40, '#a89a86', { rad: 8, zarodok: 5 + strana })
      for (let i = 0; i < 6; i++) s.obd(-31 + i * 11.5, -42, 5, 42, s.bok(-31 + i * 11.5, -26 + i * 11.5, '#a87a4c', '#5b3c22'), 1)
      for (let i = 0; i < 9; i++) s.tvar(`M${-33 + i * 7.5}-40V-60l3.600-6 3.600 6V-40Z`, s.bok(-33 + i * 7.5, -26 + i * 7.5, '#c2915a', '#6b4526'))
    })
    s.obd(-32, -70, 64, 70, '#3a2a20')
    for (const x of [-32, 24]) s.obd(x, -84, 9, 84, s.bok(x, x + 9, '#c59660', '#5f3d22'), 1.5)
    s.tvar('M-23 0V-56H24V0L16-3V-50H-15V-3Z', '#4d3420').dosky(-23, -52, 18, 52, '#9a6a3c', { sirka: 5 }).tvar('M-5-52 2-48V-1L-5 0Z', '#5b3c22')
    s.dosky(-38, -84, 76, 24, '#a8743f', { sirka: 6, zvislo: false })
    for (let i = 0; i < 8; i++) s.obd(-38 + i * 9.9, -93, 6.5, 12, s.bok(-38 + i * 9.9, -31 + i * 9.9, '#cf9d64', '#7a5230'), 1)
    for (const x of [-34, 30]) s.obd(x, -106, 4, 24, '#7a5230')
    s.orez('M-46-98 -24-118H26L46-98Z', () => s.slama(-46, -120, 92, 24, '#c4964c'))
    s.ciara('M-24-118H26', '#7a5226', 3)
  } },
  keltdom: { w: 126, h: 92, k: (s) => domSirka(s, { w: 84, v: 30, st: 46, b: 26, presah: 10, valba: 10, stena: (x, y, w, h) => (s.obd(x, y, w, h, s.dole(y, y + h, '#dcb98a', '#a67e50')), [0, 1, 2, 3, 4, 5].forEach((i) => s.obd(x + (i * w) / 5 - 2, y, 4, h, '#6d4828')), s.obd(x + w * 0.42, y + 6, w * 0.17, h, TMA)), strecha: (x, y, w, h) => void s.slama(x, y, w, h) }), z: (s, t) => dym(s, t, 2, -78, 0.8) },
  zemnica: { w: 118, h: 74, k: (s) => {
    domStit(s, { w: 64, v: 9, st: 46, b: 40, presah: 14, stena: (x, y, w, h) => void s.dosky(x, y, w, h, '#a4733f', { sirka: 6, zvislo: false, zarodok: 9 }), strecha: (x, y, w, h) => void s.slama(x, y, w, h, '#bf9450', 8, 0.5) })
    s.tvar('M-30 0V-26C-30-31-11-31-11-26V0Z', '#2c2018').tvar('M-32 2-30-27H-27V2ZM-14 2V-27H-10V2Z', '#7b5330').tvar('M-34 4C-28-2-14-2-7 4Z', '#6d5636')
    s.ciara('M-24-60C-20-56-14-52-9-46', '#f0cf8c', 1)
  }, z: (s, t) => dym(s, t, 6, -58, 0.7) },
  kostolik: { w: 158, h: 118, k: (s) => {
    s.sk(46, 0, () => domSirka(s, { w: 34, v: 32, st: 20, b: 18, presah: 3, stena: biela()(s), strecha: (x, y, w, h) => void s.skridly(x, y, w, h, '#8d5b38', { rad: 5, okruhle: false }) }))
    okno(s, 38, -22, 5, 11, { oblu: true, kriz: false, sklo: ['#4a3a30', '#2a2230'] })
    s.sk(-16, 0, () => domStit(s, { w: 50, v: 48, st: 34, b: 44, stena: biela()(s), strecha: (x, y, w, h) => void s.skridly(x, y, w, h, '#96603a', { rad: 5.5, okruhle: false }) }))
    dvere(s, -44, 14, 25, '#7a4a26', true)
    okno(s, -40, -57, 6, 12, { oblu: true, kriz: false, sklo: ['#4a3a30', '#2a2230'] })
    for (const x of [-8, 12]) s.tvar(`M${x} -22V-33C${x}-37 ${x + 5}-38 ${x + 5}-34V-23Z`, '#241c2c')
    s.obd(-38.5, -104, 3, 20, '#e0b548', 0.8).obd(-43, -99, 12, 3, '#e0b548', 0.8)
  } },
  rotunda: { w: 92, h: 118, k: (s) => {
    s.tien(84, 0, 9)
    s.orez('M18 0V-34C18-38 42-38 42-34V0Z', () => (s.mur(18, -38, 24, 38, '#d8c49c', { rad: 6 }), s.obd(18, -38, 24, 38, s.bok(18, 42, 'rgb(30 24 54 / 0.1)', 'rgb(30 24 54 / 0.5)'))))
    s.tvar('M16-35C22-50 38-50 44-35Z', s.bok(16, 44, '#a0553a', '#4f2520'))
    s.orez('M-38 0V-56C-38-61 26-61 26-56V0Z', () => (s.mur(-38, -61, 64, 61, '#e2cfa6', { rad: 7, zarodok: 11 }), s.obd(-38, -61, 64, 61, s.bok(-38, 26, 'rgb(255 246 214 / 0.35)', 'rgb(255 246 214 / 0.05)', 'rgb(30 24 54 / 0.42)'))))
    s.orez('M-42-55C-34-64-16-82-6-88 4-82 22-64 30-55 14-50-26-50-42-55Z', () => (s.skridly(-42, -90, 74, 42, '#b25c3c', { rad: 6 }), s.obd(-42, -90, 74, 42, s.bok(-42, 30, 'rgb(255 236 190 / 0.25)', 'rgb(30 20 50 / 0.45)'))))
    s.mur(-13, -100, 14, 16, '#e2cfa6', { rad: 4 }).obd(-9, -97, 6, 9, TMA, 3).tvar('M-16-99-6-112 4-99Z', s.bok(-16, 4, '#c0684a', '#5f2c22')).ciara('M-6-112V-121M-9-118H-3', '#e6bc4c', 1.800)
    dvere(s, -14, 13, 24, '#6d4424', true)
    for (const x of [-31, 11]) s.obd(x, -42, 5, 12, TMA, 2.5)
  } },
  hrad: { w: 250, h: 210, k: (s) => {
    s.tien(240, 0, 12)
    s.tvar('M-122 0C-116-18-104-22-98-44-92-62-80-60-72-76-58-90-40-84-20-92 6-96 30-88 52-88 70-84 80-66 92-58 104-46 106-22 122 0Z', s.dole(-96, 0, '#f1e8d6', '#cdbf9f', '#8f9a68'))
    s.ciara('M-96-34C-84-40-82-54-70-58M-60-30C-52-44-44-50-40-70M-12-20C-8-44 2-60 0-80M34-22C40-40 52-48 54-74M72-20C78-34 88-38 90-50', 'rgb(110 96 84 / 0.5)', 2)
    s.tvar('M-122 0C-100-12-70-8-40-13-10-7 20-15 54-9 80-15 104-7 122 0Z', '#7f9a52')
    for (const [x, y, q] of [[-88, -10, 8], [-64, -13, 6], [66, -13, 8], [86, -8, 7], [10, -11, 6]] as const) s.oval(x, y, q * 1.3, q, s.stred(x, y, q, '#a8c46a', '#5f8440'))
    // dolný múr
    s.mur(-84, -92, 86, 30, '#d9c9a6', { zarodok: 21 })
    for (let i = 0; i < 9; i++) s.mur(-84 + i * 10, -99, 6, 8, '#d9c9a6', { rad: 4, zarodok: i })
    s.obd(-84, -92, 86, 30, s.dole(-92, -62, 'rgb(255 246 214 / 0.2)', 'rgb(40 30 60 / 0.25)'))
    s.obd(-52, -80, 12, 20, TMA, [6, 6, 0, 0] as unknown as number)
    // palác
    s.sk(52, -84, () => {
      domSirka(s, { w: 54, v: 46, st: 24, b: 22, stena: (x, y, w, h) => void s.mur(x, y, w, h, '#e3d3ae', { zarodok: 31 }), strecha: (x, y, w, h) => void s.skridly(x, y, w, h, '#b4583a') })
      for (const x of [-30, -14, 2]) okno(s, x, -36, 6, 13, { oblu: true, kriz: false, sklo: ['#5a4a44', '#2a2230'] })
    })
    // veža
    s.mur(-22, -174, 36, 92, '#e0cfa8', { zarodok: 41 }).obd(-22, -174, 36, 92, s.bok(-22, 14, 'rgb(255 246 214 / 0.38)', 'rgb(255 246 214 / 0)', 'rgb(30 24 54 / 0.45)'))
    s.obd(-26, -178, 44, 8, s.bok(-26, 18, '#efe2c2', '#8f826e'), 1)
    for (let i = 0; i < 5; i++) s.obd(-26 + i * 9.4, -187, 6, 10, s.bok(-26, 18, '#efe2c2', '#9a8d78'), 0.6)
    for (const y of [-160, -132, -108]) s.obd(-6, y, 4.5, 12, TMA, 2)
    s.obd(-5.200, -208, 2, 24, '#8a6a42')
  }, z: (s, t) => zastava(s, t, -3.4, -207, 24, 13, (q) => q.obd(0, 0, 24, 13, '#d4453a')) },
  mesto: { w: 210, h: 150, k: (s) => {
    s.tien(205, 0, 12)
    for (const [x, h, f, st, z] of [[-62, 74, '#f0d9a4', '#b4543a', 3], [66, 66, '#e9b892', '#a84a36', 5], [34, 84, '#e6e0cc', '#8f5038', 7]] as const) {
      s.orez(`M${x - 20} 0V${-h}L${x} ${-h - 30} ${x + 20} ${-h}V0Z`, () => s.obd(x - 20, -h - 34, 40, h + 34, s.bok(x - 20, x + 20, sv(f, 0.2), sv(f, -0.2))))
      s.ciara(`M${x - 23} ${-h + 3}L${x} ${-h - 32} ${x + 23} ${-h + 3}`, st, 5)
      for (const [dx, dy] of [[-10, 16], [4, 16], [-3, -12]] as const) okno(s, x + dx - 1, -h + dy, 7, 11, { kriz: z !== 7 })
    }
    s.mur(-102, -46, 204, 46, '#cdb894', { zarodok: 12 })
    for (let i = 0; i < 17; i++) s.mur(-102 + i * 12.2, -54, 7.5, 9, '#cdb894', { rad: 4.5, zarodok: i + 50 })
    s.obd(-102, -46, 204, 46, s.dole(-46, 0, 'rgb(255 246 214 / 0.25)', 'rgb(40 30 60 / 0.28)'))
    s.mur(-30, -92, 48, 92, '#dcc8a0', { zarodok: 14 }).obd(-30, -92, 48, 92, s.bok(-30, 18, 'rgb(255 246 214 / 0.35)', 'rgb(30 24 54 / 0.36)'))
    s.orez('M-36-90 -16-132H4L24-90Z', () => (s.skridly(-36, -134, 60, 46, '#b4543a'), s.obd(-36, -134, 60, 46, s.bok(-36, 24, 'rgb(255 236 190 / 0.28)', 'rgb(30 20 50 / 0.4)'))))
    s.ciara('M-16-133V-142M4-133V-142', '#d9a93c', 1.800)
    s.obd(-20, -46, 28, 46, '#2c2230', [14, 14, 0, 0] as unknown as number).obd(-18, -43, 24, 43, '#55402c', [12, 12, 0, 0] as unknown as number)
    for (const x of [-14, -8, -2, 4]) s.obd(x, -43, 1.400, 26, '#1e1820')
    for (const y of [-38, -30, -22]) s.obd(-18, y, 24, 1.400, '#1e1820')
    for (const x of [-22, 4]) okno(s, x, -74, 6, 12, { kriz: false, sklo: ['#4a3a40', '#241c2c'] })
  } },
  most: { w: 290, h: 168, k: (s) => {
    s.tien(280, 0, 10)
    // mostecká veža
    s.mur(-136, -126, 46, 126, '#b9a684', { zarodok: 61, rad: 8 }).obd(-136, -126, 46, 126, s.bok(-136, -90, 'rgb(255 246 214 / 0.34)', 'rgb(30 24 54 / 0.42)'))
    s.orez('M-140-124 -122-160H-104L-86-124Z', () => (s.skridly(-140, -162, 54, 40, '#56617a', { okruhle: false }), s.obd(-140, -162, 54, 40, s.bok(-140, -86, 'rgb(255 246 230 / 0.3)', 'rgb(20 16 44 / 0.4)'))))
    for (const x of [-138, -91]) s.mur(x - 1, -134, 7, 12, '#b9a684', { rad: 4 }).tvar(`M${x - 3}-134 ${x + 2.5}-152 ${x + 8}-134Z`, '#4a546c')
    s.ciara('M-122-160V-168M-104-160V-168', '#e3b74c', 1.800)
    s.obd(-125, -66, 24, 30, '#2f2838', [12, 12, 0, 0] as unknown as number)
    for (const x of [-126, -108]) okno(s, x, -106, 8, 17, { oblu: true, kriz: true, sklo: ['#6a5a58', '#2f2838'], ram: '#e9dcc0' })
    for (const [x, f] of [[-121, '#c23b34'], [-110, '#3d68a8']] as const) s.tvar(`M${x}-84h8v6q-1 6-4 8-3-2-4-8Z`, f, '#efe3c8', 1)
    // most
    s.tvar('M-96 0V-40C-60-46 70-46 146-36V0Z', '#8d7c64')
    s.orez('M-96 2V-44C-60-50 70-50 146-40V2ZM-82 2V-10C-82-30-46-30-46-10V2ZM-34 2V-12C-34-32 4-32 4-12V2ZM16 2V-12C16-32 54-32 54-12V2ZM66 2V-10C66-28 102-28 102-10V2ZM114 2V-8C114-22 138-22 138-8V2Z', () => {
      s.c.clip(new Path2D('M-96 2V-44C-60-50 70-50 146-40V2ZM-82 2V-10C-82-30-46-30-46-10V2ZM-34 2V-12C-34-32 4-32 4-12V2ZM16 2V-12C16-32 54-32 54-12V2ZM66 2V-10C66-28 102-28 102-10V2ZM114 2V-8C114-22 138-22 138-8V2Z'), 'evenodd')
      s.mur(-98, -52, 246, 54, '#cbb58e', { zarodok: 71, rad: 6.5 }).obd(-98, -52, 246, 54, s.dole(-50, 0, 'rgb(255 246 214 / 0.3)', 'rgb(50 36 60 / 0.3)'))
    })
    for (const [x, y] of [[-40, 4], [10, 4], [60, 4], [108, 4]] as const) s.tvar(`M${x - 7} ${y}L${x - 5}-14 ${x}-20 ${x + 5}-14 ${x + 7} ${y}Z`, s.bok(x - 7, x + 7, '#e0cda6', '#85735a'))
    s.ciara('M-96-46C-60-52 70-52 146-42', '#e9dabb', 4)
  } },
  // ── Novovek ──
  bastion: { w: 230, h: 108, k: (s) => {
    s.tien(225, 0, 12)
    s.tvar('M-112 0-104-46H-20L0-52 20-46H104L112 0Z', '#8f4f36')
    s.orez('M-112 0-104-46H-14L4 0Z', () => (s.mur(-112, -48, 120, 48, '#c47a54', { rad: 4.6, tehla: true, zarodok: 81 }), s.obd(-112, -48, 120, 48, s.dole(-48, 0, 'rgb(255 240 205 / 0.25)', 'rgb(50 24 44 / 0.2)'))))
    s.orez('M4 0-14-46H104L112 0Z', () => (s.mur(-14, -48, 128, 48, '#b06a48', { rad: 4.6, tehla: true, zarodok: 82 }), s.obd(-14, -48, 128, 48, 'rgb(36 20 54 / 0.34)')))
    s.ciara('M-104-46H-14L104-46', '#f0dfc0', 4.5).ciara('M-112-1-104-45M4-1-14-45M112-1 104-45', '#e7d2ac', 3.4)
    s.tvar('M-104-48C-60-60 50-60 104-48Z', s.dole(-58, -46, '#a9c66c', '#6f9146'))
    for (const [x, o] of [[-72, -1], [-40, -1], [40, 1], [72, 1]] as const) s.tvar(`M${x - 8}-44h16l-2-8h-12Z`, '#3a2a30').sk(x, -50, () => s.obd(-2, -4, 17, 6, s.dole(-4, 2, '#8b95a4', '#39414f'), 2).oval(0, 2, 4, 4, '#7a4f2c').oval(0, 2, 1.500, 1.500, '#3a2414'), o)
    s.sk(0, -52, () => domSirka(s, { w: 44, v: 22, st: 16, b: 16, stena: biela('#f0dfbd')(s), strecha: (x, y, w, h) => void s.skridly(x, y, w, h, '#b9573a', { rad: 5 }) }))
    for (const x of [-22, -8, 6]) okno(s, x, -68, 6, 8)
    zrd(s, 104, -30)
  }, z: (s, t) => zastava(s, t, -28, -103, 30, 17, (q) => q.obd(0, 0, 30, 8.5, '#d9a92e').obd(0, 8.500, 30, 8.500, '#26222c')) },
  dommartin: { w: 168, h: 216, k: (s) => {
    s.tien(160, 0, 12)
    s.sk(30, 0, () => domSirka(s, { w: 84, v: 56, st: 52, b: 22, stena: (x, y, w, h) => void s.mur(x, y, w, h, '#dccba8', { zarodok: 91 }), strecha: (x, y, w, h) => void s.skridly(x, y, w, h, '#a24e36', { rad: 6 }) }))
    for (const x of [-10, 10, 30, 50]) okno(s, x - 1, -44, 8, 28, { oblu: true, sklo: ['#8fb3cc', '#3a4f78'], ram: '#efe4cb' })
    for (const x of [-16, 4, 24, 44, 62]) s.tvar(`M${x}-0V-50l4-5 3 5V0Z`, s.bok(x, x + 7, '#f2e6cc', '#a6977c'))
    s.mur(-72, -124, 42, 124, '#e2d2ae', { zarodok: 95 }).obd(-72, -124, 42, 124, s.bok(-72, -30, 'rgb(255 246 214 / 0.38)', 'rgb(30 24 54 / 0.4)'))
    for (const y of [-88, -50]) s.obd(-74, y, 46, 3, '#f2e6cc')
    dvere(s, -59, 16, 30, '#5e3a22', true)
    okno(s, -57, -80, 12, 24, { oblu: true, sklo: ['#8fb3cc', '#3a4f78'] })
    okno(s, -57, -116, 12, 20, { oblu: true, kriz: false, sklo: ['#4a3a40', '#241c2c'] })
    s.obd(-76, -128, 50, 6, '#e9dabb', 1)
    s.tvar('M-74-127C-72-142-64-146-58-150L-51-188-44-150C-38-146-30-142-28-127Z', s.bok(-74, -28, '#8fc0a8', '#5a9684', '#2e5a58'))
    // vankúš a koruna na hrote veže
    s.obd(-59, -193, 16, 5, '#e9c04c', 2).tvar('M-58-193-59-204-54.500-199-51-206-47.500-199-43-204-44-193Z', s.bok(-59, -43, '#fff0b0', '#e6b032', '#a8690e')).oval(-51, -207.500, 1.800, 1.800, '#ffe9a0')
  } },
  vartovka: { w: 84, h: 142, k: (s) => {
    s.tien(70, 0, 9)
    s.tvar('M-42 0C-30-10 26-12 42 0Z', '#86a255')
    s.mur(-24, -66, 42, 62, '#cdbb98', { zarodok: 101 }).obd(-24, -66, 42, 62, s.bok(-24, 18, 'rgb(255 246 214 / 0.35)', 'rgb(30 24 54 / 0.42)'))
    dvere(s, -12, 12, 22, '#6d4424', false, -5)
    s.obd(-6, -50, 6, 9, TMA)
    s.dosky(-30, -92, 54, 26, '#a4733f', { sirka: 6 }).obd(-30, -92, 54, 26, s.bok(-30, 24, 'rgb(255 240 200 / 0.2)', 'rgb(30 20 50 / 0.4)'))
    s.obd(-20, -86, 12, 10, TMA).obd(4, -86, 12, 10, TMA)
    s.orez('M-36-91 -14-116H8L30-91Z', () => s.skridly(-36, -118, 66, 30, '#8a5a38', { okruhle: false, rad: 5 }))
    s.ciara('M34-4V-110M28-4V-40', '#6d4828', 4).tvar('M26-110H42L39-98H29Z', '#4a3a34')
  }, z: (s, t) => (plamen(s, t, 34, -108, 1.1), dym(s, t, 34, -122, 0.7, '90 84 96')) },
  gapel: { w: 190, h: 134, k: (s) => {
    s.tien(180, 0, 12)
    s.tvar('M-92 0C-70-16 40-18 92 0Z', '#a58d6a')
    for (const x of [-70, -44, 6, 32]) s.obd(x, -52, 6, 52, s.bok(x, x + 6, '#b98552', '#5f3d22'))
    s.obd(-21, -96, 9, 94, s.bok(-21, -12, '#c9986a', '#5b3920')).oval(-16.500, -50, 24, 8, '#4a3020').oval(-16.500, -54, 24, 8, s.stred(-16, -54, 24, '#c08a54', '#7a5230'))
    for (let i = 0; i < 4; i++) s.ciara(`M-40 ${-51 + i * 2.4}C-30 ${-44 + i * 2.4}-2 ${-44 + i * 2.4} 7 ${-51 + i * 2.4}`, '#e0c38a', 1.300)
    s.ciara('M-16-20H34', '#7a5230', 5)
    s.orez('M-86-48 -17-128 52-48C20-40-50-40-86-48Z', () => (s.skridly(-88, -130, 142, 92, '#a07a50', { okruhle: false, rad: 7 }), s.obd(-88, -130, 142, 92, s.bok(-86, 52, 'rgb(255 240 200 / 0.34)', 'rgb(255 240 200 / 0)', 'rgb(30 20 50 / 0.45)'))))
    s.ciara('M-17-128V-136', '#7a5230', 3)
    // šachta s kladkou
    s.obd(58, -8, 34, 8, '#3a2c28').ciara('M62-4 75-76 88-4M66-28H84', '#7f5531', 5).kruznica(75, -72, 10, '#5b3c22', 3).kruznica(75, -72, 6, '#caa06a', 1.200).ciara('M10-50 68-79M75-62V-16', '#e0c38a', 1.400)
    s.obd(68, -24, 14, 12, '#8a5a34', 1.500)
  } },
  skola: { w: 168, h: 132, k: (s) => {
    domSirka(s, { w: 124, v: 50, st: 38, b: 28, valba: 16, stena: biela('#f6dfa6')(s), strecha: (x, y, w, h) => void s.skridly(x, y, w, h, '#b4583a') })
    for (const x of [-64, -42, 14, 34]) okno(s, x, -40, 11, 19, { sklo: ['#a8cfe2', '#4f7c9a'], ram: '#ffffff' })
    dvere(s, -18, 18, 32, '#5f7f4a', true)
    s.obd(-24, -3, 30, 3, '#cdbfa4', 1)
    s.obd(-16, -102, 22, 18, '#f6dfa6').obd(-10, -99, 10, 15, '#5b4630', [5, 5, 0, 0] as unknown as number).tvar('M-20-101-5-120 10-101Z', s.bok(-20, 10, '#c96a48', '#6b2f24')).tvar('M-9-88C-8-96-2-96-1-88Z', '#f0c450').ciara('M-5-120V-127', '#e3b74c', 2)
  } },
  drevenica: { w: 128, h: 104, k: (s) => {
    domStit(s, { w: 62, v: 36, st: 42, b: 44, presah: 7, stena: (x, y, w, h) => void s.dosky(x, y, w, h, '#a8764a', { sirka: 6.5, zvislo: false, zarodok: 12 }), strecha: (x, y, w, h) => void s.skridly(x, y, w, h, '#8a6a4c', { okruhle: false, rad: 6 }) })
    for (const x of [-46, -14]) okno(s, x, -28, 9, 12, { ram: '#ffffff' })
    dvere(s, -32, 13, 25, '#5f7f8c')
    s.ciara('M-50-34l4-4 4 4 4-4 4 4 4-4 4 4 4-4 4 4 4-4 4 4 4-4 4 4 4-4 4 4 4-4', '#ffffff', 1.3).ciara('M-27-50l4-5 4 5 4-5 4 5M-23-58l4-5 4 5', '#ffffff', 1.3)
    s.obd(-25, -61, 7, 8, '#3a2c34', 1)
    komin(s, 14, -66, 14, 8)
  }, z: (s, t) => dym(s, t, 18, -84, 0.7) },
  divadlo: { w: 178, h: 132, k: (s) => {
    s.tien(170, 0, 12)
    s.obd(-82, -70, 150, 70, s.bok(-82, 68, '#fbf1da', '#e9d6b0', '#c4ab86')).tvar('M68 0V-70L84-74V-4Z', '#8d7a68')
    s.orez('M-78-76C-72-104-56-122-36-126H22C42-122 58-104 64-76Z', () => s.obd(-80, -128, 146, 54, s.bok(-78, 64, '#8fa8c8', '#5b76a2', '#33466e')))
    s.ciara('M-78-77C-72-104-56-122-36-126H22C42-122 58-104 64-77', '#f0c450', 3.600).ciara('M-50-78C-46-100-40-116-30-125M-7-78V-126M36-78C32-100 26-116 16-125', 'rgb(240 200 90 / 0.7)', 1.600)
    s.obd(-86, -78, 158, 9, s.dole(-78, -69, '#fff6df', '#cdb790'), 1).obd(-86, -40, 156, 4, '#fff6df')
    for (let i = 0; i < 5; i++) {
      const x = -58 + i * 24
      s.obd(x, -35, 15, 35, '#4a3c50', [7.5, 7.5, 0, 0] as unknown as number).obd(x + 1.5, -33, 12, 33, s.dole(-33, 0, '#ffd78a', '#a86a34'), [6, 6, 0, 0] as unknown as number)
      s.obd(x, -65, 15, 23, '#4a3c50', [7.5, 7.5, 0, 0] as unknown as number).obd(x + 1.5, -63, 12, 21, s.dole(-63, -42, '#a8c4dc', '#4f6a90'), [6, 6, 0, 0] as unknown as number)
      s.obd(x - 6.400, -69, 4, 69, s.bok(x - 6, x - 2, '#fffaf0', '#c4b092'))
    }
    for (const x of [-64, 50]) s.obd(x - 6, -90, 12, 12, '#f2e4c6').sk(x, -90, () => s.tvar('M-6 0C-8-8-3-10-2-13-4-18 4-18 2-13 4-10 8-8 6 0Z', s.bok(-7, 7, '#9fd0b6', '#3f7a6a')))
  } },
  tovaren: { w: 176, h: 158, k: (s) => {
    s.tien(170, 0, 12)
    for (const [x, h] of [[-60, 138], [-34, 118]] as const) s.orez(`M${x - 8} 0L${x - 5} ${-h}H${x + 5}L${x + 8} 0Z`, () => s.mur(x - 9, -h, 18, h, '#b5634a', { rad: 4, tehla: true, zarodok: x }).obd(x - 9, -h, 18, h, s.bok(x - 9, x + 9, 'rgb(255 236 200 / 0.3)', 'rgb(30 16 50 / 0.45)'))).obd(x - 7, -h - 3, 14, 5, '#e6d2b0', 1)
    s.mur(-80, -58, 148, 58, '#c0714f', { rad: 4.4, tehla: true, zarodok: 111 }).obd(-80, -58, 148, 58, s.bok(-80, 68, 'rgb(255 240 205 / 0.25)', 'rgb(40 20 50 / 0.28)'))
    for (let i = 0; i < 4; i++) s.tvar(`M${-80 + i * 37}-58V-82L${-43 + i * 37}-58Z`, s.bok(-80 + i * 37, -43 + i * 37, '#8b95aa', '#4e5870')).ciara(`M${-80 + i * 37}-58V-82`, '#e6d2b0', 2.400)
    for (let i = 0; i < 6; i++) okno(s, -72 + i * 23.500, -44, 14, 24, { sklo: ['#ffe6a8', '#c98a3e'], ram: '#e9d8b8', oblu: true })
  }, z: (s, t) => (dym(s, t, -60, -142, 1.1, '150 146 158'), dym(s, t + 2, -34, -122, 0.9, '170 166 176')) },
  // ── 20. a 21. storočie ──
  radnica: { w: 176, h: 172, k: (s) => {
    s.tien(168, 0, 12)
    for (const [x, w, h, f] of [[-58, 52, 72, '#f2c98a'], [52, 56, 78, '#cfdcc4']] as const) {
      s.obd(x - w / 2, -h, w, h, s.bok(x - w / 2, x + w / 2, sv(f, 0.25), sv(f, -0.12)))
      s.orez(`M${x - w / 2 - 4} ${-h + 2}L${x - w / 2 + 8} ${-h - 24}H${x + w / 2 - 8}L${x + w / 2 + 4} ${-h + 2}Z`, () => s.skridly(x - w / 2 - 4, -h - 26, w + 8, 30, '#a84e38'))
      for (let i = 0; i < 3; i++) for (const y of [-h + 10, -h + 36]) okno(s, x - w / 2 + 6 + i * (w / 3), y, 9, 16, { ram: '#fffaf0' })
      s.obd(x - w / 2, -h + 30, w, 2, '#fffaf0')
    }
    s.obd(-28, -104, 54, 104, s.bok(-28, 26, '#fdf0d4', '#e9cf9c', '#c9a878')).obd(-31, -106, 60, 5, '#fffaf0', 1).obd(-28, -52, 54, 3, '#fffaf0')
    for (const x of [-22, -5, 12]) okno(s, x, -94, 9, 19, { oblu: true, ram: '#fffaf0' })
    for (const x of [-22, 12]) okno(s, x, -42, 9, 17, { ram: '#fffaf0' })
    dvere(s, -9, 16, 32, '#6a4a30', true)
    s.obd(-12, -140, 22, 34, s.bok(-12, 10, '#fdf0d4', '#c9a878')).oval(-1, -124, 8, 8, '#fffdf4').kruznica(-1, -124, 8, '#8f6a3a', 1.600).ciara('M-1-124V-130M-1-124H3', '#2c2430', 1.400)
    s.tvar('M-16-140C-12-152-4-152-1-166 2-152 10-152 14-140Z', s.bok(-16, 14, '#93c6ae', '#35685e'))
  } },
  zvonica: { w: 74, h: 142, k: (s) => {
    s.tien(64, 0, 8)
    s.orez('M-28 0-18-74H14L24 0Z', () => (s.dosky(-30, -76, 58, 76, '#8a5f3c', { sirka: 6 }), s.obd(-30, -76, 58, 76, s.bok(-28, 24, 'rgb(255 240 205 / 0.3)', 'rgb(24 20 54 / 0.45)'))))
    for (const x of [-20, 10]) s.obd(x, -98, 5, 26, '#6d4828')
    s.obd(-24, -76, 44, 4, '#a4733f')
    s.orez('M-32-96 -2-132 28-96Z', () => (s.skridly(-32, -134, 60, 40, '#6f5a50', { okruhle: false, rad: 5 }), s.obd(-32, -134, 60, 40, s.bok(-32, 28, 'rgb(255 240 210 / 0.25)', 'rgb(20 16 50 / 0.4)'))))
    s.ciara('M-2-132V-142M-6-138H2', '#e0c27a', 1.800)
    dvere(s, -9, 14, 26, '#5b3c22')
  }, z: (s, t) => s.sk(-2, -95, () => s.tvar('M-2 0H2C3 4 6 8 7 14H-7C-6 8-3 4-2 0Z', s.bok(-7, 7, '#ffe9a0', '#d9a02e', '#8a5a14')).oval(0, 15.500, 2, 2, '#6d4a1c'), 1, 1, Math.sin(t * 1.6) * 0.2) },
  zemlanka: { w: 150, h: 88, k: (s) => {
    s.tien(140, 0, 10)
    s.tvar('M-74 0C-66-34-30-58 4-58 42-58 68-30 76 0Z', s.dole(-58, 0, '#f4f8ff', '#c3d2ea', '#8b9cc0'))
    s.tvar('M-34 0V-34L-4-50 28-34V0Z', '#4a3628')
    s.orez('M-32 0V-33L-4-47 26-33V0Z', () => s.dosky(-34, -48, 62, 48, '#8f6540', { sirka: 7, zvislo: false }))
    s.obd(-13, -28, 18, 28, '#241c24').obd(-16, -30, 24, 4, '#6d4828', 1)
    s.tvar('M-42-32C-30-44-16-54-4-56 10-54 24-44 36-32L28-31-4-47-34-31Z', s.dole(-56, -30, '#ffffff', '#cfdcf0'))
    s.obd(36, -66, 6, 16, '#4c4a54')
    for (const [x, h] of [[-62, 66], [62, 78]] as const) smrek(s, x, h, true)
  }, z: (s, t) => dym(s, t, 39, -68, 0.6, '200 206 222') },
  panelak: { w: 168, h: 176, k: (s) => {
    s.tien(160, 0, 12)
    s.tvar('M58 0V-158L82-164V-6Z', '#7d8494').obd(-76, -158, 134, 158, s.bok(-76, 58, '#f0ece2', '#d8d3ca'))
    s.obd(-20, -170, 30, 12, '#c4c2c0').tvar('M10-158V-170L16-172V-160Z', '#7d8494')
    for (let j = 0; j < 7; j++) for (let i = 0; i < 6; i++) {
      const [x, y] = [-70 + i * 21.6, -150 + j * 21]
      if (i === 2 || i === 5) s.obd(x - 1, y + 7, 18, 10, ['#e58a5c', '#e9b94e', '#7fae8c', '#6f9cc4'][(j + i) % 4]!, 0.8).obd(x + 1, y - 2, 14, 9, '#55708c')
      else okno(s, x, y, 14, 11, { ram: '#ffffff', kriz: false, sklo: (i * 3 + j * 5) % 7 === 0 ? ['#ffe39a', '#e5a84e'] : ['#a9c6dc', '#55779a'] })
      if (i === 5) s.obd(x - 2, y + 17, 20, 1.4, 'rgb(60 60 80 / 0.25)')
    }
    for (let j = 1; j < 8; j++) s.obd(-76, -158 + j * 21 - 1.500, 134, 0.8, 'rgb(90 90 110 / 0.28)')
    s.obd(-8, -20, 18, 20, '#4b5668').obd(-12, -24, 26, 4, '#e9e4da')
  } },
  hrady: { w: 280, h: 128, k: (s) => {
    // vľavo Pražský hrad s katedrálou, vpravo Bratislavský hrad; obrysy na obzore
    s.tvar('M-140 4C-130-34-96-42-66-42-36-42-10-26 2 4Z', s.dole(-42, 4, '#ffffff', '#d5e0f0', '#c0cfe4'))
    s.obd(-122, -62, 108, 22, s.dole(-62, -40, '#fdf0d6', '#dcc8a4')).tvar('M-124-61-118-70H-18L-12-61Z', '#c0664a')
    for (let i = 0; i < 12; i++) s.obd(-118 + i * 8.700, -56, 3.500, 6, '#7c8ba0')
    s.obd(-88, -84, 46, 24, '#cfc4b0').tvar('M-90-83-84-96H-46L-40-83Z', '#6f86a0')
    for (const [x, h] of [[-92, 116], [-82, 116], [-58, 124]] as const) s.obd(x, -h + 22, 8, h - 62, s.bok(x, x + 8, '#e6dcc6', '#9c8f7e')).tvar(`M${x - 1} ${-h + 23}L${x + 4} ${-h} ${x + 9} ${-h + 23}Z`, '#5b7390')
    s.tvar('M10 4C22-30 50-42 84-42 118-42 134-26 142 4Z', s.dole(-42, 4, '#ffffff', '#d5e0f0', '#c0cfe4'))
    for (const x of [-116, -30, 30, 126]) smrek(s, x, 30, true)
    s.obd(44, -82, 74, 42, s.bok(44, 118, '#ffffff', '#f2ead8', '#cfc4b0')).orez('M40-81 50-96H112L122-81Z', () => s.skridly(40, -98, 84, 18, '#c05a40', { rad: 4 }))
    for (const x of [40, 110]) s.obd(x, -98, 13, 58, s.bok(x, x + 13, '#ffffff', '#cfc4b0')).tvar(`M${x - 2}-97 ${x + 6.5}-112 ${x + 15}-97Z`, s.bok(x - 2, x + 15, '#cf6a4c', '#7c3326'))
    for (let i = 0; i < 6; i++) for (const y of [-74, -58]) s.obd(57 + i * 8.800, y, 4, 7, '#7c8ba0')
  } },
  mosteu: { w: 300, h: 150, k: (s) => {
    s.tien(280, 0, 8)
    for (const x of [-96, 84]) s.tvar(`M${x - 8} 4L${x - 3}-30H${x + 7}L${x + 12} 4Z`, s.bok(x - 8, x + 12, '#e9eef4', '#8c98aa'))
    for (let i = 0; i < 9; i++) s.ciara(`M-4 ${-140 + i * 7}L${-132 + i * 12.5}-36M8 ${-140 + i * 7}L${140 - i * 12.5}-36`, 'rgb(240 246 255 / 0.95)', 1)
    s.tvar('M-20 4-4-144H8L24 4H13L4-60H0L-9 4Z', s.bok(-20, 24, '#ffffff', '#dfe6ee', '#8c9ab0'))
    s.tvar('M-150-30C-80-40 80-40 150-30V-22C80-31-80-31-150-22Z', s.dole(-40, -22, '#f7fafd', '#8592a8')).ciara('M-150-32C-80-42 80-42 150-32', '#5f6c84', 1.600)
    for (const [x, f] of [[-70, '#e8574c'], [42, '#3f86d6'], [104, '#f2b632']] as const) s.sk(x, -38.500 + Math.abs(x) * 0.022, () => s.tvar('M-10 0V-4C-8-5-6-5-4-9H4C6-5 9-5 10-3V0Z', f).tvar('M-4-5-2.600-8H3L5-5Z', '#d3ecf8').oval(-5, 0, 2.200, 2.200, '#232833').oval(5.500, 0, 2.200, 2.200, '#232833'))
  } },
} satisfies Record<string, Vec>

// ── Stromy ──
export function strom(s: Stetec, x: number, h: number, farba = '#7fa84a', zarodok = 1): void {
  s.sk(x, 0, () => {
    s.tien(h * 0.6, 0, 6).tvar(`M-3.500 0C-2-${h * 0.2}-3-${h * 0.3}-6-${h * 0.5}L0-${h * 0.42} 6-${h * 0.55}C3-${h * 0.3} 2.500-${h * 0.2} 4 0Z`, s.bok(-5, 5, '#9a744c', '#4b3424'))
    const q = h * 0.2
    for (const [dx, dy, r] of [[0.9, -0.5, 0.95], [-0.95, -0.52, 0.95], [0.1, -0.5, 1.15], [0.55, -0.74, 0.9], [-0.5, -0.78, 0.95], [0.05, -0.88, 0.85]] as const) {
      const [px, py, pr] = [dx * q * (1 + Math.sin(zarodok * 7 + dx * 9) * 0.14), dy * h, r * q]
      s.oval(px, py, pr * 1.12, pr, s.stred(px, py, pr * 1.15, sv(farba, 0.36), farba, sv(farba, -0.34)))
    }
    for (let i = 0; i < 14; i++) {
      const u = i * 2.4 + zarodok
      s.oval(Math.cos(u) * q * (0.3 + (i % 5) * 0.2), -h * 0.68 + Math.sin(u) * q * (0.2 + (i % 4) * 0.22), 2.2, 1.5, i % 3 ? sv(farba, 0.44) : sv(farba, -0.24), u)
    }
  })
}
export function holy(s: Stetec, x: number, h: number, sneh = false): void {
  s.sk(x, 0, () => {
    s.tien(h * 0.4, 0, 5)
    const vetva = (px: number, py: number, d: number, u: number, w: number) => {
      const [kx, ky] = [px + Math.sin(u) * d, py - Math.cos(u) * d]
      s.ciara(`M${px} ${py}L${kx} ${ky}`, w > 2 ? '#5b463c' : '#705a50', w)
      if (sneh && w < 3) s.ciara(`M${px} ${py - w * 0.5}L${kx} ${ky - w * 0.5}`, 'rgb(255 255 255 / 0.85)', w * 0.55)
      if (d > h * 0.09) for (const q of [-0.5, 0.42]) vetva(kx, ky, d * 0.7, u + q, w * 0.62)
    }
    vetva(0, 0, h * 0.34, 0.03, 5)
  })
}
export function smrek(s: Stetec, x: number, h: number, sneh = false): void {
  s.sk(x, 0, () => {
    s.tien(h * 0.36, 0, 5).obd(-2.500, -h * 0.14, 5, h * 0.14, '#5b4030')
    for (let i = 0; i < 4; i++) {
      const [y, w] = [-h * (0.1 + i * 0.2), h * (0.25 - i * 0.05)]
      const d = `M${-w} ${y}C${-w * 0.5} ${y - h * 0.05} ${-w * 0.25} ${y - h * 0.2} 0 ${y - h * 0.34}C${w * 0.25} ${y - h * 0.2} ${w * 0.5} ${y - h * 0.05} ${w} ${y}C${w * 0.5} ${y + h * 0.035} ${-w * 0.5} ${y + h * 0.035} ${-w} ${y}Z`
      s.tvar(d, s.bok(-w, w, '#5f9466', '#2f6450', '#173a3c'))
      if (sneh) s.tvar(`M${-w * 0.96} ${y - 1}C${-w * 0.5} ${y - h * 0.06} ${-w * 0.25} ${y - h * 0.2} 0 ${y - h * 0.34}C${w * 0.2} ${y - h * 0.22} ${w * 0.3} ${y - h * 0.12} ${w * 0.5} ${y - h * 0.05}C${w * 0.1} ${y - h * 0.1} ${-w * 0.3} ${y - h * 0.02} ${-w * 0.96} ${y - 1}Z`, 'rgb(246 250 255 / 0.92)')
    }
  })
}
