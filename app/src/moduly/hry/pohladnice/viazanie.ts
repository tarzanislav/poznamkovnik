// SPDX-License-Identifier: MPL-2.0
// Kreslenie kytice a venca zo skladby. Každý druh kvetu v jednej farbe sa namaľuje raz a potom sa už len kladie.

import { nahodaZo } from '../nahoda'
import { druhKvetu, type Kvet, type Vetvicka } from './kvety'
import { farbaKusa, type Hustota, type Kus, kytica, type Ladenie, type Rastlina, STRED, UZOL, veniec } from './skladba'
import { ci, el, h, type Odtlacok, odtlac, Pero, poloz, ton } from './stetec'

const kvety = new Map<string, Odtlacok>()
/** Odtlačok kvetu; `bodov` je koľko bodov obrázka má jeho polomer. */
function odtlacok(druh: Kvet | Vetvicka, farba: string, bodov: number): Odtlacok {
  // Rozmery po stupňoch, aby sa pri jemnej zmene veľkosti nekreslilo odznova.
  const k = Math.max(0.3, Math.ceil((bodov / 50) * 4) / 4)
  const kluc = `${druh}${farba}${k}`
  let o = kvety.get(kluc)
  if (!o) {
    o = odtlac((s) => druhKvetu(druh).kresli(s, farba), k)
    if (kvety.size > 90) kvety.delete(kvety.keys().next().value!)
    kvety.set(kluc, o)
  }
  return o
}
/** Po odchode z aktivity nemajú obrázky čo zaberať pamäť. */
export const zabudniKvety = (): void => kvety.clear()
/** Jeden druh má vo väzbe len dve veľkosti obrázka, kusy medzi nimi sa zmenšia; inak by sa každý maľoval zvlášť. */
function polozKus(c: CanvasRenderingContext2D, k: number, kus: Kus, l: Ladenie, tien: number): void {
  const o = odtlacok(kus.druh, farbaKusa(kus.druh, kus.f, l), (kus.r > 28 ? 46 : kus.r > 15 ? 24 : 14) * k)
  poloz(c, o, kus.x, kus.y, kus.r / 50, kus.u, kus.zrkadlo, tien, 1)
}

export interface Vazba {
  readonly druhy: readonly Rastlina[]
  readonly hustota: Hustota
  readonly ladenie: Ladenie
  readonly zarodok: number
  /** Farba stuhy. */
  readonly stuha: string
}

export const STRED_PAPIERA = '#fffdf7'
/** Veniec v štvorci −100 až 100; `k` je počet bodov na jednotku. */
export function kresliVeniec(c: CanvasRenderingContext2D, k: number, v: Vazba): void {
  const s = new Pero(c, k)
  // Biely stred, na ktorom je text.
  c.save()
  c.shadowColor = 'rgba(70,40,60,.28)'
  c.shadowBlur = 5 * k
  c.shadowOffsetY = 2 * k
  s.f(el(0, 0, 76), STRED_PAPIERA)
  c.restore()
  s.f(el(0, 0, 76), ['#ffffff', STRED_PAPIERA, '#f8f1e6'])
  // Prútený kruh: niekoľko prepletených prútikov.
  const r = nahodaZo(v.zarodok ^ 77)
  for (let i = 0; i < 6; i++) {
    const [f, a, n, d] = [r() * 6.28, 1.6 + r() * 1.3, 3 + Math.floor(r() * 3), 73.5 + r() * 4.5]
    const b: number[] = []
    for (let j = 0; j < 40; j++) {
      const u = (j / 40) * Math.PI * 2
      const q = d + Math.sin(u * n + f) * a
      b.push(Math.cos(u) * q, Math.sin(u) * q)
    }
    s.s(h(...b), '#5f4030', 2.1, 0.9).s(h(...b), ton('#9b7150', r() * 0.1 - 0.05), 1.4).u(-0.25, -0.35, 0, 1, () => void s.s(h(...b), '#d3aa83', 0.45, 0.75))
  }
  for (const kus of veniec(v.zarodok, v.druhy, v.hustota)) polozKus(c, k, kus, v.ladenie, kus.druh in { cecina: 1, paprad: 1 } ? 0.28 : 0.42)
}

/** Stuha zviazaná do mašle, stred uzla v (x, y). */
function masla(s: Pero, x: number, y: number, v: number, f: string): void {
  s.u(x, y, 0, v, () => {
    s.z(() => {
      s.t('M-1 2C4 16 5 30 13 50L19 41L28 44C19 30 13 16 5 0Z', [ton(f, 0.05), ton(f, -0.04), ton(f, -0.12)], 1)
      s.s(ci(3, 6, 9, 24, 18, 41), ton(f, 0.15), 0.8, 0.5)
    })
    s.z(() => {
      s.t('M0 0C8 -17 26 -25 36 -17C43 -8 40 11 30 15C19 17 8 9 0 0Z', [ton(f, 0.1), f, ton(f, -0.11)], 1)
      s.f('M5 0C13 -8 23 -12 30 -7C33 0 29 7 23 8C15 7 9 4 5 0Z', [ton(f, -0.2), ton(f, -0.1)], 0.85)
      s.s(ci(5, -4, 14, -12, 26, -15, 33, -12), ton(f, 0.2), 1, 0.6).s(ci(3, 2, 10, 6, 18, 9), ton(f, -0.18), 0.7, 0.5)
    })
    s.t('M-7 -7C-3 -9 3 -9 7 -7C9 -3 9 4 7 8C3 10 -3 10 -7 8C-9 4 -9 -3 -7 -7Z', [ton(f, 0.11), f, ton(f, -0.1)], 1, 1.3)
    s.s(ci(-3, -7, -1.5, 0, -3, 8), ton(f, -0.16), 0.7, 0.6).s(ci(3, -7, 2, 0, 3.5, 8), ton(f, -0.16), 0.7, 0.6)
  })
}

export function kresliKyticu(c: CanvasRenderingContext2D, k: number, v: Vazba): void {
  const s = new Pero(c, k)
  const r = nahodaZo(v.zarodok ^ 5)
  const { vzadu, kvety: hlavy, vpredu } = kytica(v.zarodok, v.druhy, v.hustota)
  // Stonky: nad uzlom idú ku kvetom, pod ním sa prekrížia a rozbehnú.
  const pole = [...hlavy].sort((a, b) => a.x - b.x)
  const n = Math.max(7, Math.min(12, pole.length))
  const stonka = (i: number) => {
    const q = (i / (n - 1)) * 2 - 1
    const zelena = ton('#6f9c55', r() * 0.1 - 0.06)
    const koniec = 91 + r() * 7 - Math.abs(q) * 5
    s.st(ci(q * 30, 8, q * 8, UZOL.y - 12, -q * 3.5, UZOL.y + 4, -q * 19 + r() * 3, koniec), zelena, 2.9)
    s.f(el(-q * 19.5 + 1, koniec, 1.5, 0.8, -q * 10), '#d7e6bd')
    if (i % 3 === 1) s.t(h(-q * 9, 66, -q * 15 - 5, 70, -q * 20 - (q > 0 ? 8 : -8), 79, -q * 15, 77), [ton(zelena, 0.08), zelena], 0.8, 0.7)
  }
  for (let i = 0; i < n; i += 2) stonka(i)
  for (let i = 1; i < n; i += 2) stonka(i)
  for (const kus of vzadu) polozKus(c, k, kus, v.ladenie, 0.3)
  for (const kus of vpredu.slice(0, 6)) polozKus(c, k, kus, v.ladenie, 0.3)
  for (const kus of hlavy) polozKus(c, k, kus, v.ladenie, 0.5)
  for (const kus of vpredu.slice(6)) polozKus(c, k, kus, v.ladenie, 0.36)
  // Obviazanie a mašľa.
  s.t(`M-8.500 ${UZOL.y - 9}C-5 ${UZOL.y - 7} 5 ${UZOL.y - 7} 8.500 ${UZOL.y - 9}C7.500 ${UZOL.y} 7.500 ${UZOL.y + 4} 9 ${UZOL.y + 12}C5 ${UZOL.y + 14} -5 ${UZOL.y + 14} -9 ${UZOL.y + 12}C-7.500 ${UZOL.y + 4} -7.500 ${UZOL.y} -8.500 ${UZOL.y - 9}Z`, [ton(v.stuha, 0.05), v.stuha, ton(v.stuha, -0.12)], 1)
  masla(s, 0, UZOL.y + 1, 0.74, v.stuha)
}
