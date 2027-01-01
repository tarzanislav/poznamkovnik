// SPDX-License-Identifier: MPL-2.0
// Celá krajina Mestečka: ostrov s hlinou, trávnik podľa obdobia, potok s brehmi a vodopádom, lesy, skaly a stavby.

import { kresliBudovu, OS_MLYNA } from './budovy'
import { Izo, type K, kv } from './izo'
import { N, type Zem } from './krajina'
import { type Budova, type Obdobie, obdobie, type Stav } from './logika'

/** Rozmery plátna v šírkach políčka: miesto na veže hore a hlinu dole. */
export const SIRKA = N + 0.3
export const HORE = 1.15
export const VYSKA_SVETA = N / 2 + HORE + 0.8
const TRAVA: Readonly<Record<Obdobie, readonly [string, string]>> = { jar: ['#a3d86a', '#8ccb58'], leto: ['#8cc653', '#76b548'], jesen: ['#c9bd5c', '#b0a84e'], zima: ['#f4f8fc', '#e2eaf4'] }

/** Kde na plátne leží políčko; x a y sú v šírkach políčka. */
export const naPlatne = (a: number, b: number, z = 0): readonly [number, number] => [(a - b) / 2 + SIRKA / 2, (a + b) / 4 - z / 2 + HORE]
export function podBodom(x: number, y: number): number {
  const [p, q] = [(x - SIRKA / 2) * 2, (y - HORE) * 4]
  const [a, b] = [Math.floor((p + q) / 2), Math.floor((q - p) / 2)]
  return a >= 0 && b >= 0 && a < N && b < N ? b * N + a : -1
}

/** Spojí políčka jedného druhu do plochy so zaoblenými rohmi. */
function skvrna(k: K, z: readonly Zem[], co: Zem, o: number, r: number): void {
  const je = (x: number, y: number) => (x < 0 || y < 0 || x >= N || y >= N ? co === 'v' : z[y * N + x] === co)
  k.beginPath()
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    if (!je(x, y)) continue
    const [l, p, h, d] = [je(x - 1, y), je(x + 1, y), je(x, y - 1), je(x, y + 1)]
    const [x0, x1, y0, y1] = [x + (l ? 0 : o), x + 1 - (p ? 0 : o), y + (h ? 0 : o), y + 1 - (d ? 0 : o)]
    k.roundRect(x0, y0, x1 - x0, y1 - y0, [l || h ? 0 : r, p || h ? 0 : r, p || d ? 0 : r, l || d ? 0 : r])
    // Vnútorný roh: trávnik sa do zákruty zaoblí.
    for (const [q, s, a, b] of [[l, h, -1, -1], [p, h, 1, -1], [p, d, 1, 1], [l, d, -1, 1]] as const) {
      if (!q || !s || je(x + a, y + b)) continue
      const [cx, cy] = [a < 0 ? x : x + 1, b < 0 ? y : y + 1]
      const t = 0.2
      k.moveTo(cx, cy)
      k.lineTo(cx + a * t, cy - b * o)
      k.quadraticCurveTo(cx - a * o, cy - b * o, cx - a * o, cy + b * t)
      k.closePath()
    }
  }
}

function ostrov(i: Izo, z: readonly Zem[]): void {
  const { k, m, noc, obd } = i
  i.na(0, 0)
  // Tieň pod ostrovom.
  i.zrus()
  const [tx, ty] = i.P(N, N, -1.05)
  const t = k.createRadialGradient(0, 0, m * 1.5, 0, 0, m * N * 0.5)
  t.addColorStop(0, noc ? 'rgb(2 4 20 / 0.45)' : 'rgb(50 60 90 / 0.26)')
  t.addColorStop(1, 'rgb(50 60 90 / 0)')
  k.setTransform(1, 0, 0, 0.22, tx, ty - m * 0.72)
  k.fillStyle = t
  k.fillRect(-m * N, -m * N, 2 * m * N, 2 * m * N)
  // Hlina s vrstvami, spodok je zubatý.
  for (const s of ['l', 'p'] as const) {
    const r = s === 'l' ? i.rovina([0, N, 0], [1, 0, 0], [0, 0, -1]) : i.rovina([N, N, 0], [0, -1, 0], [0, 0, -1])
    const q = s === 'l' ? 1 : 0.74
    r.save()
    r.beginPath()
    r.moveTo(0, -0.02)
    r.lineTo(N, -0.02)
    for (let x = N * 3; x >= 0; x--) r.lineTo(x / 3, 0.84 + i.h(x, s === 'l' ? 1 : 2) * 0.3 + Math.sin(x / 2.6) * 0.07)
    r.closePath()
    r.clip()
    const g = r.createLinearGradient(0, 0, 0, 1.2)
    g.addColorStop(0, i.f('#a8744a', q))
    g.addColorStop(0.5, i.f('#8a5b3a', q))
    g.addColorStop(1, i.f('#64412d', q))
    r.fillStyle = g
    r.fillRect(0, -0.1, N, 1.5)
    for (let n = 0; n < 60; n++) {
      const [x, y] = [i.h(n, 5, q * 9) * N, 0.2 + i.h(n, 6, q * 9) * 0.85]
      r.fillStyle = i.f(n % 3 ? '#c39a70' : '#7a5238', q * 0.96, 0.75)
      r.beginPath()
      r.ellipse(x, y, 0.05 + i.h(n, 7) * 0.07, 0.035 + i.h(n, 8) * 0.03, 0, 0, 7)
      r.fill()
    }
    // Trávový lem previsá cez hranu.
    r.fillStyle = i.f(TRAVA[obd][1], q * (obd === 'zima' ? 1 : 0.88))
    r.beginPath()
    r.moveTo(0, -0.03)
    for (let x = 0; x < N * 5; x++) r.quadraticCurveTo((x + 0.5) / 5, 0.16 + i.h(x, 9, q * 9) * 0.14, (x + 1) / 5, 0.07)
    r.lineTo(N, -0.03)
    r.fill()
    r.restore()
    // Potok padá cez okraj.
    for (let x = 0; x < N; x++) {
      if (z[s === 'l' ? (N - 1) * N + x : (N - 1 - x) * N + N - 1] !== 'v') continue
      const sused = (d: number) => x + d >= 0 && x + d < N && z[s === 'l' ? (N - 1) * N + x + d : (N - 1 - x - d) * N + N - 1] === 'v'
      if (s === 'p' && !sused(0)) continue
      const [x0, x1] = [x + (sused(-1) ? 0 : 0.13), x + 1 - (sused(1) ? 0 : 0.13)]
      const v = r.createLinearGradient(0, 0.1, 0, 1.25)
      v.addColorStop(0, i.f(obd === 'zima' ? '#a9d4ea' : '#4fb0dc', q))
      v.addColorStop(0.6, i.f(obd === 'zima' ? '#d9eef8' : '#8fd3ee', q, 0.95))
      v.addColorStop(1, i.f('#ffffff', 1, 0))
      r.fillStyle = v
      r.fillRect(x0, 0.06, x1 - x0, 1.25)
      r.strokeStyle = i.f('#ffffff', 1, 0.5)
      r.lineWidth = 0.018
      for (let n = 0; n < 6; n++) {
        const xx = x0 + ((n + 0.5) / 6) * (x1 - x0)
        r.beginPath()
        r.moveTo(xx, 0.12 + i.h(n, x) * 0.2)
        r.lineTo(xx, 0.55 + i.h(n, x, 3) * 0.4)
        r.stroke()
      }
    }
  }
}

function zem(i: Izo, s: Stav): void {
  const { k, obd } = i
  const z = s.zem
  i.na(0, 0)
  const g0 = i.zem()
  const g = g0.createLinearGradient(0, 0, N, N)
  g.addColorStop(0, i.f(TRAVA[obd][0], 1.04))
  g.addColorStop(1, i.f(TRAVA[obd][1]))
  k.fillStyle = g
  k.fillRect(0, 0, N, N)
  // Mäkké svetlejšie a tmavšie miesta, aby tráva nebola jednoliata.
  k.save()
  k.beginPath()
  k.rect(0, 0, N, N)
  k.clip()
  for (let n = 0; n < 26; n++) {
    const [x, y, r] = [i.h(n, 1) * N, i.h(n, 2) * N, 0.6 + i.h(n, 3) * 1.1]
    const f = k.createRadialGradient(x, y, 0, x, y, r)
    f.addColorStop(0, n % 2 ? 'rgb(255 255 255 / 0.13)' : obd === 'zima' ? 'rgb(90 120 180 / 0.1)' : 'rgb(20 80 40 / 0.1)')
    f.addColorStop(1, 'rgb(255 255 255 / 0)')
    k.fillStyle = f
    k.fillRect(x - r, y - r, 2 * r, 2 * r)
  }
  // Lesná a skalnatá pôda.
  skvrna(k, z, 's', 0.02, 0.34)
  k.fillStyle = i.f(obd === 'zima' ? '#d3dfe8' : obd === 'jesen' ? '#a08a3f' : '#5f9f45', 1, 0.75)
  k.fill()
  skvrna(k, z, 'k', 0.05, 0.3)
  k.fillStyle = i.f(obd === 'zima' ? '#dfe4ec' : '#b3a994', 1, 0.95)
  k.fill()
  // Koryto: breh, tieň pod ním a voda o kúsok nižšie.
  skvrna(k, z, 'v', 0.07, 0.36)
  k.fillStyle = i.f(obd === 'zima' ? '#ffffff' : '#e3cf98', 1, 0.9)
  k.fill()
  skvrna(k, z, 'v', 0.13, 0.34)
  k.save()
  k.clip()
  k.fillStyle = i.f('#7a5a3c', 0.8)
  k.fillRect(0, 0, N, N)
  i.rovina([0, 0, -0.14], [1, 0, 0], [0, 1, 0])
  const v = k.createLinearGradient(0, 0, N, N)
  v.addColorStop(0, i.f(obd === 'zima' ? '#cfe6f3' : '#6cc4e8'))
  v.addColorStop(1, i.f(obd === 'zima' ? '#9fcbe3' : '#3a9ccd'))
  k.fillStyle = v
  k.fillRect(-1, -1, N + 2, N + 2)
  k.lineCap = 'round'
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (z[y * N + x] === 'v') for (let n = 0; n < 3; n++) {
    k.strokeStyle = i.f('#ffffff', 1, obd === 'zima' ? 0.55 : 0.34)
    k.lineWidth = 0.022
    const [a, b] = [x + 0.25 + i.h(x, y, n) * 0.5, y + 0.15 + i.h(x, y, n + 9) * 0.7]
    k.beginPath()
    k.moveTo(a, b)
    k.quadraticCurveTo(a + 0.05, b + 0.09, a - 0.01, b + 0.17)
    k.stroke()
  }
  k.restore()
  k.restore()
  // Trsy, kvety, lístie alebo stopy v snehu.
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    if (z[y * N + x] !== 'l' || (s.budovy[y * N + x] && s.budovy[y * N + x]!.druh !== 'dom')) continue
    i.na(x, y)
    for (let n = 0; n < 5; n++) {
      const [a, b, q] = [0.08 + i.h(n, 21) * 0.84, 0.08 + i.h(n, 22) * 0.84, i.h(n, 23)]
      const c = i.rovno(a, b, 0)
      if (obd === 'zima') {
        if (q > 0.35) continue
        c.fillStyle = i.f('#c5d3e6', 1, 0.6)
        c.beginPath()
        c.ellipse(0, 0, 0.05, 0.016, 0.3, 0, 7)
        c.fill()
      } else if (obd !== 'jesen' && q > 0.62) {
        for (const d of [-0.02, 0.018]) {
          c.fillStyle = i.f(['#ffffff', '#ffd84f', '#f59ac0'][Math.floor(q * 37) % 3]!)
          c.beginPath()
          c.arc(d, d * 0.6, 0.014, 0, 7)
          c.fill()
        }
      } else if (obd === 'jesen' && q > 0.5) {
        c.fillStyle = i.f(['#d9702c', '#c0452c', '#e5b135'][Math.floor(q * 41) % 3]!, 1, 0.9)
        c.beginPath()
        c.ellipse(0, 0, 0.022, 0.011, q * 6, 0, 7)
        c.fill()
      } else {
        c.strokeStyle = i.f(obd === 'jesen' ? '#8f8a3a' : '#5b9f3c', 1, 0.75)
        c.lineWidth = 0.01
        c.lineCap = 'round'
        c.beginPath()
        for (const d of [-0.022, 0, 0.022]) (c.moveTo(d * 0.4, 0), c.quadraticCurveTo(d * 0.6, -0.03, d, -0.045))
        c.stroke()
      }
    }
  }
}

/** Čo má nad mapou ožiť: dym z komínov, lopatky mlynov a svetlá okien. */
export interface Zive {
  readonly dym: readonly (readonly [number, number])[]
  readonly mlyny: readonly number[]
}
export function kresliSvet(k: K, s: Stav, m: number, noc: boolean): Zive {
  const i = new Izo(k, m, (SIRKA / 2) * m, HORE * m, noc, obdobie(s.mesiac))
  i.zrus()
  k.clearRect(0, 0, k.canvas.width, k.canvas.height)
  k.lineJoin = 'round'
  ostrov(i, s.zem)
  zem(i, s)
  // Najprv tiene stromov a skál, potom všetko zozadu dopredu.
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    i.na(x, y)
    if (s.zem[y * N + x] === 's') for (const [a, b, v] of stromy(i)) i.tienStromu(a, b, v)
    if (s.zem[y * N + x] === 'k') i.tien(kv(0.2, 0.8, 0.2, 0.8, 0, 0), 0.5, 0.8)
  }
  for (let c = 0; c < 2 * N - 1; c++) for (let x = Math.max(0, c - N + 1); x <= Math.min(N - 1, c); x++) {
    const y = c - x
    const j = y * N + x
    i.na(x, y)
    if (s.zem[j] === 's') for (const [a, b, v, n] of stromy(i)) i.h(n, 50) < 0.5 ? i.ihlicnan(a, b, v, n) : i.listnac(a, b, v, n)
    else if (s.zem[j] === 'k') {
      i.skala(0.36, 0.34, 0.3, 0.52 + i.h(4) * 0.16, 1)
      i.skala(0.7, 0.46, 0.22, 0.34 + i.h(5) * 0.12, 2)
      i.skala(0.42, 0.74, 0.2, 0.22 + i.h(6) * 0.1, 3)
    }
    if (s.budovy[j]) kresliBudovu(i, s.budovy[j])
  }
  // Teplé svetlo z okien.
  if (noc) {
    i.zrus()
    k.globalCompositeOperation = 'lighter'
    for (const [x, y, r] of i.svetla) {
      const q = k.createRadialGradient(x, y, 0, x, y, r * m)
      q.addColorStop(0, 'rgb(255 176 74 / 0.085)')
      q.addColorStop(1, 'rgb(255 140 40 / 0)')
      k.fillStyle = q
      k.fillRect(x - r * m, y - r * m, 2 * r * m, 2 * r * m)
    }
    k.globalCompositeOperation = 'source-over'
  }
  i.zrus()
  return { dym: i.dym.map(([x, y]) => [x / m, y / m] as const), mlyny: s.budovy.flatMap((b, j) => (b?.druh === 'mlyn' ? [j] : [])) }
}
/** Stromy na jednom políčku lesa: miesto, veľkosť a číslo, odzadu. */
function stromy(i: Izo): readonly (readonly [number, number, number, number])[] {
  return ([[0.28, 0.24], [0.74, 0.3], [0.3, 0.72], [0.72, 0.76]] as const).map(([a, b], n) => [a + (i.h(n, 61) - 0.5) * 0.16, b + (i.h(n, 62) - 0.5) * 0.16, 0.74 + i.h(n, 63) * 0.26, n] as const).sort((p, q) => p[0] + p[1] - q[0] - q[1])
}

/** Štyri lopatky v rovine ľavej steny mlyna. */
export function kresliLopatky(k: K, j: number, m: number, uhol: number, noc: boolean): void {
  const i = new Izo(k, m, (SIRKA / 2) * m, HORE * m, noc, 'leto').na(j % N, Math.floor(j / N))
  lopatky(i, uhol)
  i.zrus()
}
function lopatky(i: Izo, uhol: number): void {
  const { k } = i
  i.rovina(OS_MLYNA, [1, 0, 0], [0, 0, -1])
  k.rotate(uhol)
  for (let n = 0; n < 4; n++) {
    k.rotate(Math.PI / 2)
    k.fillStyle = i.f('#8a5f3c')
    k.fillRect(-0.011, -0.44, 0.022, 0.44)
    k.fillStyle = i.f('#fffaf0', 1, 0.96)
    k.fillRect(0.011, -0.43, 0.1, 0.33)
    k.strokeStyle = i.f('#b98d5f')
    k.lineWidth = 0.008
    k.beginPath()
    for (let y = 0; y < 6; y++) (k.moveTo(0.011, -0.43 + y * 0.066), k.lineTo(0.111, -0.43 + y * 0.066))
    k.moveTo(0.06, -0.43)
    k.lineTo(0.06, -0.1)
    k.stroke()
  }
  k.fillStyle = i.f('#6b4226')
  k.beginPath()
  k.arc(0, 0, 0.034, 0, 7)
  k.fill()
}

/** Aká veľká je stavba v ponuke, aby sa do okienka 5 : 4 zmestila celá. */
const MIERKA: Partial<Record<Budova['druh'], number>> = { hrad: 0.6, radnica: 0.55, skola: 0.74, mlyn: 0.8, park: 0.8, namestie: 0.72 }
export function kresliUkazku(p: HTMLCanvasElement, b: Budova, obd: Obdobie): void {
  const k = p.getContext('2d')!
  const m = p.width * 0.97 * (b.druh === 'dom' ? [0.97, 0.8, 0.62][b.uroven]! : (MIERKA[b.druh] ?? 0.97))
  const i = new Izo(k, m, p.width / 2, p.height - m * 0.5 - p.height * 0.02, false, obd).na(0, 0)
  i.zrus()
  k.clearRect(0, 0, p.width, p.height)
  const z = i.zem()
  z.fillStyle = i.f(TRAVA[obd][0])
  z.beginPath()
  z.roundRect(0.02, 0.02, 0.96, 0.96, 0.16)
  z.fill()
  kresliBudovu(i, b)
  if (b.druh === 'mlyn') lopatky(i, 0.4)
  i.zrus()
}
