// SPDX-License-Identifier: MPL-2.0
// Ostrov z políčok a robot na ňom. Čisté funkcie: stav sa nemení, každý príkaz vráti nový.
//
// Mapa je zoznam riadkov, znak na políčko:
//   medzera voda · . tráva · = most · T strom · R skala · o kaluž · s súčiastka, 2–9 kopa súčiastok · k kľúč
//   B zatvorená brána, b otvorená · D debna · C cieľ s vlajkou · N nabíjačka (tiež cieľ) · ^ > v < robot na tráve

/** 0 hore, 1 vpravo, 2 dole, 3 vľavo; otočenie doprava je +1. */
export type Smer = 0 | 1 | 2 | 3
export const VPRED: readonly (readonly [number, number])[] = [[0, -1], [1, 0], [0, 1], [-1, 0]]

export interface Stav {
  readonly stlpcov: number
  /** Celý ostrov v jednom reťazci; čo robot zoberie alebo otvorí, zmení sa v ňom. */
  readonly zem: string
  readonly x: number
  readonly y: number
  readonly smer: Smer
  /** Súčiastky, ktoré robot nesie. */
  readonly ma: number
  readonly kluce: number
  readonly vDebne: number
}

const SMERY = '^>v<'
export function zMapy(mapa: readonly string[], podRobotom = '.'): Stav {
  const stlpcov = Math.max(...mapa.map((r) => r.length))
  const zem = mapa.map((r) => r.padEnd(stlpcov)).join('')
  const i = [...zem].findIndex((z) => SMERY.includes(z))
  return { stlpcov, zem: zem.slice(0, i) + podRobotom + zem.slice(i + 1), x: i % stlpcov, y: Math.floor(i / stlpcov), smer: SMERY.indexOf(zem[i]!) as Smer, ma: 0, kluce: 0, vDebne: 0 }
}

export const riadkov = (s: Stav): number => s.zem.length / s.stlpcov
export const policko = (s: Stav, x: number, y: number): string => (x < 0 || y < 0 || x >= s.stlpcov || y >= riadkov(s) ? ' ' : s.zem[y * s.stlpcov + x]!)
export const jeVoda = (z: string): boolean => z === ' '
export const kusov = (z: string): number => (z === 's' ? 1 : /[2-9]/.test(z) ? Number(z) : 0)
const jeCiel = (z: string) => z === 'C' || z === 'N'
const daSa = (z: string) => !' ToRBD'.includes(z)
const vedla = (s: Stav, otocenie: number): string => {
  const [dx, dy] = VPRED[(s.smer + otocenie) % 4]!
  return policko(s, s.x + dx, s.y + dy)
}

export const PRIKAZY = ['forward', 'turn_left', 'turn_right', 'take', 'drop', 'open_gate'] as const
export type Prikaz = (typeof PRIKAZY)[number]
export const SENZORY = ['path_ahead', 'path_left', 'path_right', 'item_here', 'at_goal', 'gate_ahead', 'gears'] as const
export type Senzor = (typeof SENZORY)[number]

/** Čo sa stalo. Druhý riadok je nehoda: robot ostane stáť a program sa skončí. */
export type Udalost =
  | 'krok' | 'otoc' | 'vezmi' | 'kluc' | 'vloz' | 'otvor'
  | 'voda' | 'kaluz' | 'naraz' | 'nicTu' | 'nicMas' | 'bezDebny' | 'bezBrany' | 'bezKluca'
const NEHODY: ReadonlySet<Udalost> = new Set(['voda', 'kaluz', 'naraz', 'nicTu', 'nicMas', 'bezDebny', 'bezBrany', 'bezKluca'])
export const jeNehoda = (u: Udalost | undefined): boolean => u !== undefined && NEHODY.has(u)

const prepis = (s: Stav, x: number, y: number, z: string): string => {
  const i = y * s.stlpcov + x
  return s.zem.slice(0, i) + z + s.zem.slice(i + 1)
}

export function urob(s: Stav, p: Prikaz): readonly [Stav, Udalost] {
  const [dx, dy] = VPRED[s.smer]!
  const [x, y] = [s.x + dx, s.y + dy]
  const pred = policko(s, x, y)
  const tu = policko(s, s.x, s.y)
  switch (p) {
    case 'turn_left': return [{ ...s, smer: ((s.smer + 3) % 4) as Smer }, 'otoc']
    case 'turn_right': return [{ ...s, smer: ((s.smer + 1) % 4) as Smer }, 'otoc']
    case 'forward':
      if (jeVoda(pred)) return [{ ...s, x, y }, 'voda']
      if (pred === 'o') return [{ ...s, x, y }, 'kaluz']
      return daSa(pred) ? [{ ...s, x, y }, 'krok'] : [s, 'naraz']
    case 'take': {
      if (tu === 'k') return [{ ...s, kluce: s.kluce + 1, zem: prepis(s, s.x, s.y, '.') }, 'kluc']
      const n = kusov(tu)
      return n === 0 ? [s, 'nicTu'] : [{ ...s, ma: s.ma + 1, zem: prepis(s, s.x, s.y, n === 1 ? '.' : n === 2 ? 's' : String(n - 1)) }, 'vezmi']
    }
    case 'drop':
      if (pred !== 'D') return [s, 'bezDebny']
      return s.ma === 0 ? [s, 'nicMas'] : [{ ...s, ma: s.ma - 1, vDebne: s.vDebne + 1 }, 'vloz']
    case 'open_gate':
      if (pred !== 'B') return [s, 'bezBrany']
      return s.kluce === 0 ? [s, 'bezKluca'] : [{ ...s, kluce: s.kluce - 1, zem: prepis(s, x, y, 'b') }, 'otvor']
  }
}

export function zisti(s: Stav, co: Senzor): boolean | number {
  const tu = policko(s, s.x, s.y)
  switch (co) {
    case 'path_ahead': return daSa(vedla(s, 0))
    case 'path_right': return daSa(vedla(s, 1))
    case 'path_left': return daSa(vedla(s, 3))
    case 'item_here': return tu === 'k' || kusov(tu) > 0
    case 'at_goal': return jeCiel(tu)
    case 'gate_ahead': return vedla(s, 0) === 'B'
    case 'gears': return s.ma
  }
}

export type Chyba = 'suciastky' | 'debna' | 'ciel'
/** Čo po skončení programu ešte nie je hotové; `undefined` je splnená úloha. */
export function chyba(s: Stav): Chyba | undefined {
  if ([...s.zem].some((z) => kusov(z) > 0)) return 'suciastky'
  if (s.zem.includes('D') && s.ma > 0) return 'debna'
  return /[CN]/.test(s.zem) && !jeCiel(policko(s, s.x, s.y)) ? 'ciel' : undefined
}
export const odtlacok = (s: Stav): string => `${s.x},${s.y},${s.smer},${s.ma},${s.kluce},${s.zem}`
