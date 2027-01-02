// SPDX-License-Identifier: MPL-2.0
// Skladanie látky: kus látky je stoh mnohouholníkov a prehnutie jeho časť preklopí cez čiaru. Každý ďalší krok vznikne
// z predošlého výpočtom, preto sedia rozmery, poradie vrstiev aj to, ktorá strana je navrchu.

import { type Bod, svetlejsia, tmavsia, type Tvar } from '../kroky/tvary'

export interface Vrstva {
  readonly body: readonly Bod[]
  /** Navrchu je rub. */
  readonly rub: boolean
  /** Kde je potlač, ak ju táto vrstva má na líci. */
  readonly znak?: Bod
}
export type Latka = readonly Vrstva[]

const strana = (b: Bod, p: Bod, q: Bod): number => (q[0] - p[0]) * (b[1] - p[1]) - (q[1] - p[1]) * (b[0] - p[0])
/** Časť mnohouholníka na jednej strane priamky `pq`. */
export function odrez(body: readonly Bod[], p: Bod, q: Bod, s: 1 | -1): Bod[] {
  const von: Bod[] = []
  body.forEach((a, i) => {
    const b = body[(i + 1) % body.length]!
    const [da, db] = [strana(a, p, q) * s, strana(b, p, q) * s]
    if (da >= -1e-6) von.push(a)
    if ((da > 1e-6 && db < -1e-6) || (da < -1e-6 && db > 1e-6)) von.push([a[0] + ((b[0] - a[0]) * da) / (da - db), a[1] + ((b[1] - a[1]) * da) / (da - db)])
  })
  return von
}
export function preklop(b: Bod, p: Bod, q: Bod): Bod {
  const [dx, dy] = [q[0] - p[0], q[1] - p[1]]
  const t = ((b[0] - p[0]) * dx + (b[1] - p[1]) * dy) / (dx * dx + dy * dy)
  return [2 * (p[0] + t * dx) - b[0], 2 * (p[1] + t * dy) - b[1]]
}
export const obsahPlochy = (b: readonly Bod[]): number => Math.abs(b.reduce((s, x, i) => s + x[0] * b[(i + 1) % b.length]![1] - b[(i + 1) % b.length]![0] * x[1], 0)) / 2

/**
 * Prehne látku cez priamku `p`–`q`. Hýbe sa časť na strane `s`; `vrch` je, koľko horných vrstiev sa prehne (inak všetky),
 * `dozadu` prehne časť pod stoh.
 */
export function prehni(l: Latka, p: Bod, q: Bod, s: 1 | -1, o: { readonly vrch?: number; readonly dozadu?: boolean } = {}): Latka {
  const od = l.length - (o.vrch ?? l.length)
  const ostava: Vrstva[] = []
  const ide: Vrstva[] = []
  l.forEach((v, i) => {
    if (i < od) return ostava.push(v)
    const hybe = odrez(v.body, p, q, s)
    const stoji = odrez(v.body, p, q, s === 1 ? -1 : 1)
    const znakIde = v.znak !== undefined && strana(v.znak, p, q) * s > 0
    if (obsahPlochy(stoji) > 1) ostava.push({ body: stoji, rub: v.rub, ...(v.znak && !znakIde ? { znak: v.znak } : {}) })
    if (obsahPlochy(hybe) > 1) ide.push({ body: hybe.map((b) => preklop(b, p, q)), rub: !v.rub, ...(v.znak && znakIde ? { znak: preklop(v.znak, p, q) } : {}) })
    return 0
  })
  return o.dozadu ? [...ide.reverse(), ...ostava] : [...ostava, ...ide.reverse()]
}
/** Celý stoh otočí naopak okolo zvislej osi `x`. */
export const otoc = (l: Latka, x: number): Latka => [...l].reverse().map((v) => ({ body: v.body.map((b): Bod => [2 * x - b[0], b[1]]), rub: !v.rub, ...(v.znak ? { znak: [2 * x - v.znak[0], v.znak[1]] as Bod } : {}) }))
/** Posunie a zväčší celý stoh. */
export const umiestni = (l: Latka, dx: number, dy: number, k = 1, stred: Bod = [160, 110]): Latka => {
  const f = (b: Bod): Bod => [stred[0] + (b[0] - stred[0]) * k + dx, stred[1] + (b[1] - stred[1]) * k + dy]
  return l.map((v) => ({ ...v, body: v.body.map(f), ...(v.znak ? { znak: f(v.znak) } : {}) }))
}

const HVIEZDA = 'M0-12 3.5-4 12-3.5 5.5 2 7.5 10.5 0 6-7.5 10.5-5.5 2-12-3.5-3.5-4Z'
/** Kresba stohu: každá vrstva má tenký tieň, preto vidno, koľko ich je. */
export function latka(l: Latka, lic: string, rub: string, potlac = '#ffd257'): Tvar[] {
  return l.flatMap((v): Tvar[] => {
    const f = v.rub ? rub : lic
    const d = `M${v.body.map((b) => `${Math.round(b[0] * 10) / 10} ${Math.round(b[1] * 10) / 10}`).join('L')}Z`
    return [
      { d, f: '#1b1633', o: 0.2, m: 'translate(2 3)' }, { d, f, s: tmavsia(f, 0.35), w: 1.8 },
      ...(v.znak && !v.rub ? [{ d: HVIEZDA, f: potlac, s: svetlejsia(potlac), w: 1.5, m: `translate(${v.znak[0].toFixed(1)} ${v.znak[1].toFixed(1)}) scale(1.35)` }] : []),
    ]
  })
}
/** Čiarkovaná čiara prehnutia. */
export const ohyb = (p: Bod, q: Bod): Tvar[] => [{ d: `M${p[0]} ${p[1]}L${q[0]} ${q[1]}`, s: '#ffffff', w: 5, o: 0.9 }, { d: `M${p[0]} ${p[1]}L${q[0]} ${q[1]}`, s: '#df3b45', w: 2.6, c: '8 7' }]
