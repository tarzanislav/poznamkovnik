// SPDX-License-Identifier: MPL-2.0
// Papier pohľadnice: farba, vzor, rám, trhaný pás. Jednotky sú jednotky pohľadnice, k je počet bodov obrázka na jednu.

import { nahodaZo } from '../nahoda'
import { VETVICKY } from './kvety'
import { PAPIERE, type Papier, type Vzor } from './logika'
import { zubky } from './nalepky'
import { ci, el, hv, jas, lu, m, ob, odtlac, Pero, poloz, SRDCE, ton } from './stetec'

const tmavy = (f: string) => jas(f) < 0.25
/** Roztrúsené miesta: mriežka s náhodným posunom, aby vzor nebol strojový ani hlúčkovaný. */
function mriezka(w: number, v: number, krok: number, co: (x: number, y: number, r: () => number, i: number) => void, posun = 0.3): void {
  const r = nahodaZo(Math.round(krok * 13))
  let i = 0
  for (let y = -krok / 2, j = 0; y < v + krok; y += krok * 0.86, j++) for (let x = (j % 2) * (krok / 2) - krok / 2; x < w + krok; x += krok) co(x + (r() - 0.5) * krok * posun, y + (r() - 0.5) * krok * posun, r, i++)
}
const os = (u: number, d: number): readonly [number, number] => [Math.sin((u * Math.PI) / 180) * d, -Math.cos((u * Math.PI) / 180) * d]

export function kresliVzor(s: Pero, w: number, v: number, f: string, vzor: Vzor): void {
  const t = tmavy(f) ? ton(f, 0.07) : ton(f, -0.05)
  const svetla = tmavy(f) ? ton(f, 0.2) : ton(f, 0.5)
  if (vzor === 'bodky') mriezka(w, v, 66, (x, y) => s.f(el(x, y, 9.5), svetla, tmavy(f) ? 0.6 : 0.95), 0)
  if (vzor === 'pasiky') for (let x = 0; x < w; x += 72) (s.f(ob(x, 0, 36, v), t, 0.62), s.f(ob(x + 52, 0, 4, v), t, 0.62))
  if (vzor === 'kocky') {
    for (let x = 0; x < w; x += 96) s.f(ob(x, 0, 48, v), t, 0.5)
    for (let y = 0; y < v; y += 96) s.f(ob(0, y, w, 48), t, 0.5)
  }
  if (vzor === 'luce') {
    const [cx, cy, d] = [w / 2, v * 0.44, Math.hypot(w, v)]
    for (let i = 0; i < 24; i += 2) {
      const [a, b] = [os(i * 15, d), os(i * 15 + 15, d)]
      s.f(m(cx, cy, cx + a[0], cy + a[1], cx + b[0], cy + b[1]), t, 0.5)
    }
  }
  if (vzor === 'kvietky')
    mriezka(w, v, 104, (x, y, r, i) => {
      if (i % 3 === 2) {
        const u = r() * 360
        for (const q of [-32, 32]) s.f(lu(u + q, 0, 21, 6, 0.6, 1.5, x, y), t)
        return
      }
      const z = 9 + r() * 4
      const g = i % 3 ? svetla : t
      for (let j = 0; j < 5; j++) s.f(el(x + os(j * 72 + i * 20, z)[0], y + os(j * 72 + i * 20, z)[1], z * 0.72), g, i % 3 ? 0.95 : 1)
      s.f(el(x, y, z * 0.48), i % 3 ? ton(f, tmavy(f) ? 0.1 : -0.13) : svetla)
    })
  if (vzor === 'listky')
    mriezka(w, v, 128, (x, y, r) => {
      const u = r() * 360
      s.u(x, y, u, 1, () => {
        s.s(ci(0, 30, 2, 0, 0, -30), t, 3)
        for (let j = 0; j < 4; j++) for (const q of [-1, 1]) s.f(lu(q * 48, 0, 20 - j * 2, 5.4, 0.6, 1.4, 1, 20 - j * 15), t)
        s.f(lu(0, 0, 17, 5, 0.6, 1.4, 0, -26), t)
      })
    })
  if (vzor === 'srdiecka') mriezka(w, v, 92, (x, y, r, i) => s.u(x, y, r() * 50 - 25, 0.25 + r() * 0.1, () => void s.f(SRDCE, i % 2 ? t : svetla, 0.95)))
  if (vzor === 'hviezdicky') mriezka(w, v, 88, (x, y, r, i) => (i % 4 === 3 ? s.f(el(x, y, 4.5), svetla, 0.9) : s.f(hv(x, y, 5, 13 + r() * 7, 6 + r() * 2, r() * 72), i % 2 ? t : svetla, 0.95)))
  if (vzor === 'vlocky')
    mriezka(w, v, 132, (x, y, r, i) => {
      if (i % 3 === 1) return void s.f(el(x, y, 6), svetla, 0.85)
      const z = 20 + r() * 14
      s.u(x, y, r() * 60, 1, () => {
        for (let j = 0; j < 6; j++) {
          const q = j * 60
          s.s(ci(0, 0, ...os(q, z)), svetla, 3.4, 0.9)
          for (const p of [-1, 1]) s.s(ci(...os(q, z * 0.55), os(q, z * 0.55)[0] + os(q + p * 52, z * 0.34)[0], os(q, z * 0.55)[1] + os(q + p * 52, z * 0.34)[1]), svetla, 2.8, 0.9)
        }
      })
    })
}

/** Hladký papier so svetlom zľava hore; kraft má vlákna. */
function plocha(s: Pero, w: number, v: number, f: string, kraft: boolean): void {
  s.f(ob(0, 0, w, v), [ton(f, 0.014), f, ton(f, -0.016)])
  if (!kraft) return
  const r = nahodaZo(41)
  for (let i = 0; i < 520; i++) {
    const [x, y, u, d] = [r() * w, r() * v, r() * 6.28, 8 + r() * 26]
    s.s(ci(x, y, x + Math.cos(u) * d * 0.5 + r() * 4, y + Math.sin(u) * d * 0.5, x + Math.cos(u) * d, y + Math.sin(u) * d), r() < 0.5 ? ton(f, -0.09) : ton(f, 0.07), 0.8 + r() * 1.2, 0.35)
  }
}

/** Trhaný okraj zľava doprava vo výške `y`: drobné zúbky na pomalej vlne. */
function trh(w: number, y: number, zarodok: number, posun: number): number[] {
  const r = nahodaZo(zarodok)
  const b: number[] = []
  let q = 0
  for (let x = -20; x <= w + 20; x += 13 + r() * 12) {
    q = q * 0.62 + (r() - 0.5) * 20
    b.push(x, y + Math.sin(x / 190 + zarodok) * 9 + q + posun + (r() - 0.5) * 5)
  }
  return b
}
const otoc = (b: readonly number[]): number[] => {
  const v: number[] = []
  for (let i = b.length - 2; i >= 0; i -= 2) v.push(b[i]!, b[i + 1]!)
  return v
}
function trhany(s: Pero, w: number, v: number, p: Papier, rozsah: readonly [number, number, number, number]): void {
  if (p.t === 'ziadny') return
  const [x0, y0, x1, y1] = rozsah
  const vys = y1 - y0
  const f = PAPIERE[p.tf]
  const c = s.c
  const [od, po] = p.t === 'dole' ? [y0 + vys * 0.62, y1 + 80] : p.t === 'hore' ? [y0 - 80, y0 + vys * 0.36] : [y0 + vys * 0.31, y0 + vys * 0.69]
  const horna = (d: number) => (p.t === 'hore' ? [-40, od, w + 40, od] : trh(w, od, 3, -d))
  const dolna = (d: number) => (p.t === 'dole' ? [-40, po, w + 40, po] : trh(w, po, 8, d))
  const tvar = (d: number) => m(...horna(d), ...otoc(dolna(d)))
  c.save()
  c.beginPath()
  c.rect(x0, y0, x1 - x0, y1 - y0)
  c.clip()
  // Biele jadro papiera presahuje farebnú vrstvu, tak ako pri skutočnom roztrhnutí.
  c.save()
  c.shadowColor = 'rgba(50,28,50,.36)'
  c.shadowBlur = 16 * s.k
  c.shadowOffsetY = (p.t === 'dole' ? -3 : 5) * s.k
  s.f(tvar(11), '#fffdf8')
  c.restore()
  s.v(tvar(0), () => {
    plocha(s, w, v, f, p.tf === 'kraft')
    kresliVzor(s, w, v, f, p.tv)
  })
  c.restore()
}

/** Vlnitý okraj: obdĺžnik, ktorého strany sú z oblúčikov. */
function oblucky(x: number, y: number, w: number, v: number, krok: number): string {
  const [nx, ny] = [Math.round(w / krok), Math.round(v / krok)]
  const [kx, ky] = [w / nx, v / ny]
  let d = `M${x} ${y}`
  const vlna = (a: number, b: number, dx: number, dy: number, n: number, vx: number, vy: number) => {
    const q = Math.hypot(dx, dy) * 0.62
    for (let i = 0; i < n; i++) d += `C${a + dx * i + vx * q} ${b + dy * i + vy * q} ${a + dx * (i + 1) + vx * q} ${b + dy * (i + 1) + vy * q} ${a + dx * (i + 1)} ${b + dy * (i + 1)}`
  }
  vlna(x, y, kx, 0, nx, 0, -1)
  vlna(x + w, y, 0, ky, ny, 1, 0)
  vlna(x + w, y + v, -kx, 0, nx, 0, 1)
  vlna(x, y + v, 0, -ky, ny, -1, 0)
  return d + 'Z'
}

const KONFETY = ['#ee6f7d', '#f6c03a', '#62b0e8', '#8fc24f', '#b18be0', '#ff9c5b'] as const
export function kresliPapier(c: CanvasRenderingContext2D, k: number, w: number, v: number, p: Papier): void {
  const s = new Pero(c, k)
  const f = PAPIERE[p.f]
  plocha(s, w, v, f, p.f === 'kraft')
  kresliVzor(s, w, v, f, p.v)
  const tien = (d: string, farba: string | readonly string[]) => {
    c.save()
    c.shadowColor = 'rgba(50,28,50,.3)'
    c.shadowBlur = 20 * k
    c.shadowOffsetY = 6 * k
    s.f(d, ton(f, -0.03))
    c.restore()
    s.f(d, farba)
  }
  const papier = ['#ffffff', '#fffdf8', '#fbf6ec']
  let vnutri: readonly [number, number, number, number] = [0, 0, w, v]
  if (p.r === 'okno' || p.r === 'vlnky' || p.r === 'znamka') {
    const o = p.r === 'okno' ? 58 : p.r === 'vlnky' ? 78 : 54
    vnutri = [o, o, w - o, v - o]
    if (p.r === 'znamka') {
      c.save()
      c.translate(w / 2, v / 2)
      tien(zubky(w / 2 - o, v / 2 - o, 42, 13.5), papier)
      c.restore()
    } else tien(p.r === 'okno' ? ob(o, o, w - 2 * o, v - 2 * o, 12) : oblucky(o, o, w - 2 * o, v - 2 * o, 56), papier)
    if (p.r !== 'okno') {
      const q = o + 30
      s.s(ob(q, q, w - 2 * q, v - 2 * q, 8), tmavy(f) ? f : ton(f, -0.16), 2.6, 0.75)
    }
  }
  trhany(s, w, v, p, vnutri)
  if (p.r === 'linka') {
    const g = tmavy(f) ? '#f1d9a4' : ton(f, -0.3)
    s.s(ob(40, 40, w - 80, v - 80, 18), g, 4.5, 0.9).s(ob(54, 54, w - 108, v - 108, 10), g, 1.8, 0.8)
  }
  if (p.r === 'konfety') {
    const r = nahodaZo(19)
    for (let i = 0; i < 150; i++) {
      // Hustejšie pri okraji, stred ostáva voľný.
      const q = r() ** 1.9 * 150
      const strana = r() * (w + v)
      const [x, y] = strana < w ? [strana, r() < 0.6 ? q : v - q] : [r() < 0.5 ? q : w - q, strana - w]
      const g = KONFETY[i % KONFETY.length]!
      s.u(x, y, r() * 360, 1, () => {
        if (i % 5 === 0) s.t(hv(0, 0, 5, 17, 7.6), g, 0.8, 0)
        else if (i % 5 === 1) s.t(el(0, 0, 9), g, 0.8, 0)
        else if (i % 5 === 2) s.s(ci(-16, 4, -6, -8, 5, 7, 16, -5), g, 5.5)
        else s.t(ob(-6, -12, 12, 24, 2), g, 0.8, 0)
      })
    }
  }
  if (p.r === 'vetvicky') {
    const o = odtlac((q) => VETVICKY.oliva.kresli(q, tmavy(f) ? '#a9c79c' : VETVICKY.oliva.farba), Math.max(1, 3.6 * k))
    const j = odtlac((q) => VETVICKY.jarny.kresli(q, tmavy(f) ? '#9fc98b' : VETVICKY.jarny.farba), Math.max(1, 3 * k))
    for (const [x, y, u] of [[0, 0, 0], [w, v, 180]] as const) {
      c.save()
      c.translate(x, y)
      c.rotate((u * Math.PI) / 180)
      poloz(c, o, 186, 62, 3.6, 98, false, 0.3, 2)
      poloz(c, o, 62, 186, 3.6, 172, true, 0.3, 2)
      poloz(c, j, 120, 118, 2.9, 136, false, 0.3, 2)
      poloz(c, o, 300, 40, 2.3, 84, true, 0.3, 2)
      poloz(c, o, 40, 300, 2.3, 186, false, 0.3, 2)
      c.restore()
    }
  }
}
