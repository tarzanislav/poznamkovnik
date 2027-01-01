// SPDX-License-Identifier: MPL-2.0
// Program z kociek: úpravy, riadky na obrazovku a ten istý program v Pythone a JavaScripte. Vykonáva sa vždy text v Pythone
// (python.ts), preto to, čo človek vidí vedľa kociek, je naozaj to, čo robot robí.

import { precitaj, type Veta, type Vyraz } from './python'

export const DRUHY = ['dopredu', 'vlavo', 'vpravo', 'vezmi', 'vloz', 'otvor', 'opakuj', 'kym', 'ak', 'akinak', 'zavolaj', 'nula', 'plus'] as const
/** Čo je na poličke. „akinak“ je to isté čo „ak“, len už má aj druhú vetvu. */
export type Druh = (typeof DRUHY)[number]
export const PODMIENKY = ['volno', 'prekazka', 'vlavo', 'vpravo', 'vec', 'nieciel', 'brana', 'mam'] as const
export type Podmienka = (typeof PODMIENKY)[number]

export interface Blok {
  readonly id: number
  readonly druh: Exclude<Druh, 'akinak'>
  /** Koľkokrát, alebo podľa počítadla n. */
  readonly krat?: number | 'n'
  readonly ked?: Podmienka
  readonly telo?: readonly Blok[]
  readonly inak?: readonly Blok[]
}
export interface Program {
  readonly hlavny: readonly Blok[]
  /** Telo vlastného príkazu. */
  readonly vlastny: readonly Blok[]
}
export const PRAZDNY: Program = { hlavny: [], vlastny: [] }

/** Miesto medzi blokmi: v ktorom zozname a pred ktorým poradím. */
export interface Miesto {
  readonly kde: 'hlavny' | 'vlastny' | number
  readonly inak?: true
  readonly i: number
}

const PRIKAZ: Partial<Readonly<Record<Druh, readonly [string, string]>>> = {
  dopredu: ['forward', 'forward'], vlavo: ['turn_left', 'turnLeft'], vpravo: ['turn_right', 'turnRight'], vezmi: ['take', 'take'], vloz: ['drop', 'drop'], otvor: ['open_gate', 'openGate'], zavolaj: ['my_move', 'myMove'],
}
const KED: Readonly<Record<Podmienka, readonly [string, string]>> = {
  volno: ['path_ahead()', 'pathAhead()'], prekazka: ['not path_ahead()', '!pathAhead()'], vlavo: ['path_left()', 'pathLeft()'], vpravo: ['path_right()', 'pathRight()'],
  vec: ['item_here()', 'itemHere()'], nieciel: ['not at_goal()', '!atGoal()'], brana: ['gate_ahead()', 'gateAhead()'], mam: ['gears() > 0', 'gears() > 0'],
}

let dalsieId = 1
export const novyBlok = (d: Druh, ked: Podmienka = 'volno'): Blok => {
  const id = dalsieId++
  if (d === 'opakuj') return { id, druh: d, krat: 3, telo: [] }
  if (d === 'kym' || d === 'ak') return { id, druh: d, ked, telo: [] }
  if (d === 'akinak') return { id, druh: 'ak', ked, telo: [], inak: [] }
  return { id, druh: d }
}

// ───────── Úpravy ─────────

type Uprava = (zoznam: readonly Blok[]) => readonly Blok[]
function vZozname(p: Program, kde: Miesto['kde'], inak: boolean, co: Uprava): Program {
  if (typeof kde !== 'number') return { ...p, [kde]: co(p[kde]) }
  const prejdi: Uprava = (z) => z.map((b) => {
    if (b.id === kde) return inak ? { ...b, inak: co(b.inak ?? []) } : { ...b, telo: co(b.telo ?? []) }
    return { ...b, ...(b.telo ? { telo: prejdi(b.telo) } : {}), ...(b.inak ? { inak: prejdi(b.inak) } : {}) }
  })
  return { hlavny: prejdi(p.hlavny), vlastny: prejdi(p.vlastny) }
}
export const vloz = (p: Program, m: Miesto, b: Blok): Program => vZozname(p, m.kde, m.inak === true, (z) => [...z.slice(0, m.i), b, ...z.slice(m.i)])

const vsetky = (z: readonly Blok[]): Blok[] => z.flatMap((b) => [b, ...vsetky(b.telo ?? []), ...vsetky(b.inak ?? [])])
export const bloky = (p: Program): Blok[] => [...vsetky(p.hlavny), ...vsetky(p.vlastny)]
export const pocet = (p: Program): number => bloky(p).length
export const najdi = (p: Program, id: number): Blok | undefined => bloky(p).find((b) => b.id === id)

export function kdeJe(p: Program, id: number): Miesto | undefined {
  const hladaj = (z: readonly Blok[], kde: Miesto['kde'], inak: boolean): Miesto | undefined => {
    const i = z.findIndex((b) => b.id === id)
    if (i >= 0) return { kde, i, ...(inak ? { inak: true as const } : {}) }
    for (const b of z) {
      const v = hladaj(b.telo ?? [], b.id, false) ?? hladaj(b.inak ?? [], b.id, true)
      if (v) return v
    }
    return undefined
  }
  return hladaj(p.hlavny, 'hlavny', false) ?? hladaj(p.vlastny, 'vlastny', false)
}
export function bez(p: Program, id: number): Program {
  const m = kdeJe(p, id)
  return m ? vZozname(p, m.kde, m.inak === true, (z) => z.filter((b) => b.id !== id)) : p
}
export function zmen(p: Program, id: number, co: Partial<Omit<Blok, 'id'>>): Program {
  const m = kdeJe(p, id)
  return m ? vZozname(p, m.kde, m.inak === true, (z) => z.map((b) => (b.id === id ? { ...b, ...co } : b))) : p
}
/** Presunie blok aj s obsahom. Do seba samého sa dať nedá, vtedy ostane program, aký bol. */
export function presun(p: Program, id: number, m: Miesto): Program {
  const b = najdi(p, id)
  const od = kdeJe(p, id)
  if (!b || !od) return p
  if (typeof m.kde === 'number' && vsetky([b]).some((x) => x.id === m.kde)) return p
  const ten = od.kde === m.kde && od.inak === m.inak
  if (ten && (m.i === od.i || m.i === od.i + 1)) return p
  return vloz(bez(p, id), ten && m.i > od.i ? { ...m, i: m.i - 1 } : m, b)
}
/** O jedno miesto vyššie alebo nižšie; na kraji bloku sa vnorí alebo vynorí, aby sa dalo prejsť všade aj bez ťahania. */
export function posun(p: Program, id: number, o: -1 | 1): Program {
  const m = kdeJe(p, id)
  if (!m) return p
  const zoznam = typeof m.kde === 'number' ? ((m.inak ? najdi(p, m.kde)!.inak : najdi(p, m.kde)!.telo) ?? []) : p[m.kde]
  const sused = zoznam[m.i + o]
  if (sused) {
    if (sused.telo) return presun(p, id, o > 0 ? { kde: sused.id, i: 0 } : sused.inak ? { kde: sused.id, inak: true, i: sused.inak.length } : { kde: sused.id, i: sused.telo.length })
    return presun(p, id, { ...m, i: o > 0 ? m.i + 2 : m.i - 1 })
  }
  if (typeof m.kde !== 'number') return p
  const rodic = najdi(p, m.kde)!
  if (o > 0 && !m.inak && rodic.inak) return presun(p, id, { kde: rodic.id, inak: true, i: 0 })
  if (o < 0 && m.inak) return presun(p, id, { kde: rodic.id, i: rodic.telo!.length })
  const r = kdeJe(p, rodic.id)!
  return presun(p, id, { ...r, i: o > 0 ? r.i + 1 : r.i })
}

// ───────── Riadky na obrazovku a kód ─────────

export interface Riadok {
  readonly kluc: string
  readonly druh: 'def' | 'blok' | 'inak' | 'prazdne' | 'koniec' | 'medzera'
  readonly blok?: Blok
  readonly uroven: number
  /** Kam sa vloží nový blok, keď je vybraný tento riadok. */
  readonly kam?: Miesto
  readonly py?: string
  readonly js: string
}

const ODSAD = '    '
export function riadky(p: Program, sVlastnym = p.vlastny.length > 0): Riadok[] {
  const v: Riadok[] = []
  let maN = false
  const pridaj = (r: Riadok) => void v.push({ ...r, ...(r.py === undefined ? {} : { py: ODSAD.repeat(r.uroven) + r.py }), js: '  '.repeat(r.uroven) + r.js })
  const zoznam = (z: readonly Blok[], kde: Miesto['kde'], inak: boolean, uroven: number) => {
    const m = (i: number): Miesto => ({ kde, i, ...(inak ? { inak: true as const } : {}) })
    if (z.length === 0) return pridaj({ kluc: `p${kde}${inak ? 'i' : ''}`, druh: 'prazdne', uroven, kam: m(0), py: kde === 'hlavny' ? '' : 'pass', js: '' })
    for (const [i, b] of z.entries()) {
      const spolocne = { kluc: `b${b.id}`, druh: 'blok' as const, blok: b, uroven, kam: m(i + 1) }
      const prikaz = PRIKAZ[b.druh]
      if (prikaz) pridaj({ ...spolocne, py: `${prikaz[0]}()`, js: `${prikaz[1]}();` })
      else if (b.druh === 'nula') {
        pridaj({ ...spolocne, py: 'n = 0', js: maN ? 'n = 0;' : 'let n = 0;' })
        maN = true
      } else if (b.druh === 'plus') pridaj({ ...spolocne, py: 'n = n + 1', js: 'n = n + 1;' })
      else {
        // Vnorené cykly majú rôzne počítadlo, ako sa to píše aj v skutočnom programe.
        const i1 = 'ijkm'[Math.min(3, uroven - (kde === 'vlastny' ? 1 : 0))]!
        if (b.druh === 'opakuj') pridaj({ ...spolocne, py: `for ${i1} in range(${b.krat}):`, js: `for (let ${i1} = 0; ${i1} < ${b.krat}; ${i1}++) {` })
        else pridaj({ ...spolocne, py: `${b.druh === 'kym' ? 'while' : 'if'} ${KED[b.ked!][0]}:`, js: `${b.druh === 'kym' ? 'while' : 'if'} (${KED[b.ked!][1]}) {` })
        zoznam(b.telo ?? [], b.id, false, uroven + 1)
        if (b.inak) {
          pridaj({ kluc: `i${b.id}`, druh: 'inak', blok: b, uroven, kam: { kde: b.id, inak: true, i: 0 }, py: 'else:', js: '} else {' })
          zoznam(b.inak, b.id, true, uroven + 1)
        }
        pridaj({ kluc: `k${b.id}`, druh: 'koniec', blok: b, uroven, kam: m(i + 1), js: '}' })
      }
    }
  }
  if (sVlastnym) {
    pridaj({ kluc: 'def', druh: 'def', uroven: 0, kam: { kde: 'vlastny', i: 0 }, py: 'def my_move():', js: 'function myMove() {' })
    zoznam(p.vlastny, 'vlastny', false, 1)
    pridaj({ kluc: 'defkoniec', druh: 'koniec', uroven: 0, js: '}' })
    pridaj({ kluc: 'medzera', druh: 'medzera', uroven: 0, py: '', js: '' })
  }
  zoznam(p.hlavny, 'hlavny', false, 0)
  return v
}
/** Text v Pythone; n-tý riadok textu je n-tý riadok, ktorý má `py`. */
export const naPython = (p: Program, sVlastnym?: boolean): string => riadky(p, sVlastnym).flatMap((r) => (r.py === undefined ? [] : [r.py])).join('\n')
export const naJavaScript = (p: Program, sVlastnym?: boolean): string => riadky(p, sVlastnym).map((r) => r.js).filter((r) => r !== '').join('\n')
/** Riadok kódu (od 1) → kľúč riadka na obrazovke. */
export const klucRiadka = (r: readonly Riadok[], cislo: number): string | undefined => r.filter((x) => x.py !== undefined)[cislo - 1]?.kluc

// ───────── Späť z textu ─────────

const napis = (v: Vyraz): string => {
  switch (v.t) {
    case 'hodnota': return String(v.v)
    case 'meno': return v.m
    case 'volaj': return `${v.m}(${v.arg.map(napis).join(', ')})`
    case 'nie': return `not ${napis(v.a)}`
    case 'minus': return `-${napis(v.a)}`
    case 'op': return `${napis(v.a)} ${v.op} ${napis(v.b)}`
    case 'porovnaj': return [napis(v.a), ...v.dalej.map(([op, b]) => `${op} ${napis(b)}`)].join(' ')
  }
}
const podmienka = (v: Vyraz) => PODMIENKY.find((p) => KED[p][0] === napis(v))

/** Text, ktorý používa len to, čo vedia kocky, premení na kocky; inak `undefined`. */
export function zPythonu(text: string): Program | undefined {
  const prevod = (z: readonly Veta[]): readonly Blok[] => z.flatMap((q): Blok[] => {
    const nejde = () => new Error('kocky')
    switch (q.t) {
      case 'pass': return []
      case 'vyraz': {
        const d = DRUHY.find((x) => `${PRIKAZ[x]?.[0]}()` === napis(q.v))
        if (!d) throw nejde()
        return [novyBlok(d)]
      }
      case 'prirad': {
        const co = q.m === 'n' ? { '0': 'nula', 'n + 1': 'plus' }[napis(q.v)] : undefined
        if (!co) throw nejde()
        return [novyBlok(co as Druh)]
      }
      case 'pre': {
        const k = q.rozsah.length === 1 ? q.rozsah[0]! : undefined
        const krat = k?.t === 'hodnota' ? Number(k.v) : k?.t === 'meno' && k.m === 'n' ? 'n' : undefined
        if (krat === undefined) throw nejde()
        return [{ ...novyBlok('opakuj'), krat, telo: prevod(q.telo) }]
      }
      case 'kym':
      case 'ak': {
        const ked = podmienka(q.ked)
        if (!ked) throw nejde()
        const b: Blok = { ...novyBlok(q.t === 'kym' ? 'kym' : 'ak', ked), telo: prevod(q.telo) }
        return [q.t === 'ak' && q.inak.length > 0 ? { ...b, inak: prevod(q.inak) } : b]
      }
      default: throw nejde()
    }
  })
  try {
    const vety = precitaj(text)
    const def = vety.find((q) => q.t === 'def')
    if (def && (def.m !== 'my_move' || def.par.length > 0)) return undefined
    return { hlavny: prevod(vety.filter((q) => q !== def)), vlastny: def ? prevod(def.telo) : [] }
  } catch {
    return undefined
  }
}

// ───────── Porovnanie dvoch programov ─────────

const ciste = (t: string) => t.split('\n').map((r) => r.replace(/#.*$/, '').trimEnd()).filter((r) => r.trim() !== '')
/** Koľko riadkov sa líši (presunutý riadok je jedna zmena); poznámky a prázdne riadky sa nerátajú. */
export function zmenenych(a: string, b: string): number {
  const [x, y] = [ciste(a), ciste(b)]
  let riadok: number[] = Array<number>(y.length + 1).fill(0)
  for (const p of x) {
    const novy = [0]
    for (let j = 1; j <= y.length; j++) novy.push(p === y[j - 1] ? riadok[j - 1]! + 1 : Math.max(riadok[j]!, novy[j - 1]!))
    riadok = novy
  }
  return Math.max(x.length, y.length) - riadok[y.length]!
}
export const pocetRiadkov = (t: string): number => ciste(t).length

/** Kam padne blok pustený nad riadkom: nad jeho hornou alebo pod dolnou polovicou. */
export function miestoPri(r: Riadok, dolu: boolean, p: Program): Miesto {
  const pred = (m: Miesto): Miesto => ({ ...m, i: m.i - 1 })
  const b = r.blok
  switch (r.druh) {
    case 'blok': return !dolu ? pred(r.kam!) : b!.telo ? { kde: b!.id, i: 0 } : r.kam!
    case 'inak': return dolu ? r.kam! : { kde: b!.id, i: b!.telo!.length }
    case 'koniec':
      if (!b) return { kde: 'vlastny', i: p.vlastny.length }
      return dolu ? r.kam! : b.inak ? { kde: b.id, inak: true, i: b.inak.length } : { kde: b.id, i: b.telo!.length }
    case 'prazdne':
    case 'def': return r.kam!
    case 'medzera': return { kde: 'hlavny', i: 0 }
  }
}
/** Kde na obrazovke leží miesto: pod ktorým riadkom (`pod`), alebo nad ním. */
export function riadokMiesta(r: readonly Riadok[], m: Miesto): { readonly kluc: string; readonly pod: boolean } | undefined {
  const rovne = (a: Miesto | undefined, i: number) => a?.kde === m.kde && a.inak === m.inak && a.i === i
  const prazdny = r.find((x) => x.druh === 'prazdne' && rovne(x.kam, 0))
  if (prazdny) return { kluc: prazdny.kluc, pod: false }
  if (m.i === 0) {
    const prvy = r.find((x) => x.druh === 'blok' && rovne(x.kam, 1))
    return prvy && { kluc: prvy.kluc, pod: false }
  }
  // Blok s obsahom sa končí svojím posledným riadkom.
  const posledny = r.findLast((x) => (x.druh === 'blok' || x.druh === 'koniec') && rovne(x.kam, m.i))
  return posledny && { kluc: posledny.kluc, pod: true }
}
export const skupina = (d: Blok['druh'] | 'akinak' | 'def'): 'pohyb' | 'veci' | 'cyklus' | 'ked' | 'vlastny' | 'pocet' =>
  d === 'dopredu' || d === 'vlavo' || d === 'vpravo' ? 'pohyb' : d === 'vezmi' || d === 'vloz' || d === 'otvor' ? 'veci' : d === 'opakuj' || d === 'kym' ? 'cyklus' : d === 'ak' || d === 'akinak' ? 'ked' : d === 'zavolaj' || d === 'def' ? 'vlastny' : 'pocet'
