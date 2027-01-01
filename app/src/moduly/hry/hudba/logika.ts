// SPDX-License-Identifier: MPL-2.0
// Hudba: mriežka tónov po taktoch. Ladenie má päť tónov, ktoré spolu znejú vždy, preto sa pomýliť nedá.

import { cele, type Nahoda } from '../nahoda'

export const DOB = 8
export const TAKTOV = 4
export const KROKOV = DOB * TAKTOV

export const VRSTVY = ['melodia', 'basa', 'bicie'] as const
export type Vrstva = (typeof VRSTVY)[number]
/** Riadok 0 je hore: najvyšší tón, pri bicích činel. */
export const RIADKOV: Readonly<Record<Vrstva, number>> = { melodia: 8, basa: 5, bicie: 4 }

export const NASTROJE = ['marimba', 'skrinka', 'flauta', 'klavir'] as const
export type Nastroj = (typeof NASTROJE)[number]
export const NALADY = ['vesela', 'snova', 'vychodna'] as const
export type Nalada = (typeof NALADY)[number]
export const TEMPO = { od: 60, do: 168, krok: 4, bezne: 104 } as const

/** Každá vrstva má na krok jedno číslo, bit = riadok. Poradie bitov sa po vydaní nemení, sú v uložených piesňach. */
export interface Piesen {
  readonly v: 1
  readonly tempo: number
  readonly nastroj: Nastroj
  readonly melodia: readonly number[]
  readonly basa: readonly number[]
  readonly bicie: readonly number[]
}

const ticho = (): number[] => Array<number>(KROKOV).fill(0)
export const prazdna = (): Piesen => ({ v: 1, tempo: TEMPO.bezne, nastroj: 'marimba', melodia: ticho(), basa: ticho(), bicie: ticho() })

export const znie = (p: Piesen, vrstva: Vrstva, krok: number, riadok: number): boolean => ((p[vrstva][krok] ?? 0) >> riadok) % 2 === 1
export const jePrazdna = (p: Piesen): boolean => VRSTVY.every((v) => p[v].every((x) => x === 0))

export function nastavTon(p: Piesen, vrstva: Vrstva, krok: number, riadok: number, ma: boolean): Piesen {
  if (krok < 0 || krok >= KROKOV || riadok < 0 || riadok >= RIADKOV[vrstva] || znie(p, vrstva, krok, riadok) === ma) return p
  return { ...p, [vrstva]: p[vrstva].map((x, i) => (i === krok ? (ma ? x | (1 << riadok) : x & ~(1 << riadok)) : x)) }
}

const taktPrazdny = (p: Piesen, takt: number) => VRSTVY.every((v) => p[v].slice(takt * DOB, (takt + 1) * DOB).every((x) => x === 0))
/** Hrá sa po posledný takt, v ktorom niečo je; prázdny koniec by bol len dlhé ticho. */
export function kolkoTaktov(p: Piesen): number {
  for (let t = TAKTOV - 1; t > 0; t--) if (!taktPrazdny(p, t)) return t + 1
  return 1
}
/** Takt sa zopakuje v ďalšom; po poslednom nič. */
export function zopakuj(p: Piesen, takt: number): Piesen {
  if (takt < 0 || takt >= TAKTOV - 1) return p
  const kopia = (co: readonly number[]) => co.map((x, i) => (Math.floor(i / DOB) === takt + 1 ? co[i - DOB]! : x))
  return { ...p, melodia: kopia(p.melodia), basa: kopia(p.basa), bicie: kopia(p.bicie) }
}
export function zmazTakt(p: Piesen, takt: number): Piesen {
  const bez = (co: readonly number[]) => co.map((x, i) => (Math.floor(i / DOB) === takt ? 0 : x))
  return { ...p, melodia: bez(p.melodia), basa: bez(p.basa), bicie: bez(p.bicie) }
}

const LADENIE: Readonly<Record<Nalada, { readonly zaklad: number; readonly stupne: readonly number[] }>> = {
  vesela: { zaklad: 60, stupne: [0, 2, 4, 7, 9] },
  snova: { zaklad: 57, stupne: [0, 3, 5, 7, 10] },
  vychodna: { zaklad: 57, stupne: [0, 1, 5, 7, 8] },
}
/** Výška tónu v Hz. */
export function vyska(nalada: Nalada, vrstva: 'melodia' | 'basa', riadok: number): number {
  const { zaklad, stupne } = LADENIE[nalada]
  const i = RIADKOV[vrstva] - 1 - riadok
  return 440 * 2 ** ((zaklad - (vrstva === 'basa' ? 24 : 0) + 12 * Math.floor(i / 5) + stupne[i % 5]! - 69) / 12)
}
export const dlzkaKroku = (tempo: number): number => 30 / tempo

/** Pekná náhodná pesnička: dva motívy v poradí A A B A, melódia ide po susedných tónoch a končí na základnom. */
export function nahodna(p: Piesen, r: Nahoda): Piesen {
  const motiv = (vysoko: number): number[] => {
    let i = vysoko
    return Array.from({ length: DOB }, (_, d) => {
      const hra = d % 4 === 0 || r() < (d % 2 === 0 ? 0.72 : 0.38)
      i = Math.max(0, Math.min(7, i + [-2, -1, -1, 0, 1, 1, 2][cele(7, r)]!))
      return hra ? 1 << (7 - i) : 0
    })
  }
  const [a, b] = [motiv(2 + cele(3, r)), motiv(4 + cele(3, r))]
  const zaver = a.map((x, d) => (d > DOB - 4 ? 0 : d === DOB - 4 ? 1 << 7 : x))
  const basa = [0, 3, 2, 0].map((stupen, t) => Array.from({ length: DOB }, (_, d) => (d === 0 || d === 4 || (d === 7 && t < 3 && r() < 0.5) ? 1 << (4 - (d === 4 && stupen < 3 ? stupen + 1 : stupen)) : 0)))
  const husto = r() < 0.55
  const bicie = Array.from({ length: KROKOV }, (_, k) => {
    const d = k % DOB
    const fill = Math.floor(k / DOB) === TAKTOV - 1 && d >= 6
    return (d === 0 || d === 4 || (d === 3 && husto) ? 8 : 0) | (d === 2 || d === 6 || fill ? 4 : 0) | (d % 2 === 1 || husto ? 1 : 0) | (d === 7 && r() < 0.4 ? 2 : 0)
  })
  return { ...p, melodia: [...a, ...a, ...b, ...zaver], basa: basa.flat(), bicie }
}

/** Uloženú pieseň inej podoby hra odmietne a začne sa nová. */
export function jePiesen(x: unknown): x is Piesen {
  const p = x as Partial<Piesen> | undefined
  const rad = (v: Vrstva) => Array.isArray(p?.[v]) && p[v].length === KROKOV && p[v].every((n) => Number.isInteger(n) && n >= 0 && n < 1 << RIADKOV[v])
  return p?.v === 1 && typeof p.tempo === 'number' && p.tempo >= TEMPO.od && p.tempo <= TEMPO.do && NASTROJE.includes(p.nastroj!) && VRSTVY.every(rad)
}
