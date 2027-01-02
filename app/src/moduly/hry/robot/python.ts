// SPDX-License-Identifier: MPL-2.0
// Malý Python pre robota: volania, for … in range(), while, if / elif / else, def, premenné, celé čísla, porovnania, and, or, not.
// Vlastný čítač a vykonávač; nič nejde cez eval ani vložený skript. Každý krok vydá číslo riadka, aby sa dal vyznačiť.

import { jeNehoda, PRIKAZY, type Prikaz, SENZORY, type Senzor, type Stav, type Udalost, urob, zisti } from './svet'

export type Hodnota = number | boolean | undefined
export type KodChyby =
  | 'znak' | 'dvojbodka' | 'zatvorka' | 'nerozumiem' | 'podpora' | 'rovnaSa' | 'chybaOdsadenie' | 'odsadenieNavyse' | 'odsadenieNesedi' | 'inakSamo'
  | 'meno' | 'prazdnaPremenna' | 'bezZatvoriek' | 'argumenty' | 'cislo' | 'nula' | 'rekurzia' | 'velke' | 'mimoCyklu'

/** Chyba v texte programu. Slová k nej sú v obsahu aktivity (`kod`), tu je len riadok a čo do nich doplniť. */
export class ChybaKodu extends Error {
  readonly kod: KodChyby
  readonly riadok: number
  readonly hodnoty: Readonly<Record<string, string>>
  constructor(kod: KodChyby, riadok: number, hodnoty: Readonly<Record<string, string>> = {}) {
    super(`${kod} ${riadok}`)
    this.kod = kod
    this.riadok = riadok
    this.hodnoty = hodnoty
  }
}

export type Vyraz =
  | { readonly t: 'hodnota'; readonly v: Hodnota }
  | { readonly t: 'meno'; readonly m: string }
  | { readonly t: 'volaj'; readonly m: string; readonly arg: readonly Vyraz[] }
  | { readonly t: 'nie' | 'minus'; readonly a: Vyraz }
  | { readonly t: 'op'; readonly op: string; readonly a: Vyraz; readonly b: Vyraz }
  | { readonly t: 'porovnaj'; readonly a: Vyraz; readonly dalej: readonly (readonly [string, Vyraz])[] }
export type Veta =
  | { readonly t: 'vyraz'; readonly r: number; readonly v: Vyraz }
  | { readonly t: 'prirad'; readonly r: number; readonly m: string; readonly v: Vyraz }
  | { readonly t: 'ak'; readonly r: number; readonly ked: Vyraz; readonly telo: readonly Veta[]; readonly inak: readonly Veta[] }
  | { readonly t: 'kym'; readonly r: number; readonly ked: Vyraz; readonly telo: readonly Veta[] }
  | { readonly t: 'pre'; readonly r: number; readonly m: string; readonly rozsah: readonly Vyraz[]; readonly telo: readonly Veta[] }
  | { readonly t: 'def'; readonly r: number; readonly m: string; readonly par: readonly string[]; readonly telo: readonly Veta[] }
  | { readonly t: 'vrat'; readonly r: number; readonly v: Vyraz | undefined }
  | { readonly t: 'pass' | 'break' | 'continue'; readonly r: number }

const SLOVA = new Set(['for', 'in', 'while', 'if', 'elif', 'else', 'def', 'return', 'pass', 'break', 'continue', 'and', 'or', 'not', 'True', 'False', 'None'])
const NEPOZNA = new Set(['import', 'from', 'class', 'lambda', 'try', 'except', 'finally', 'with', 'as', 'global', 'nonlocal', 'del', 'raise', 'yield', 'assert', 'async', 'await', 'match', 'is', 'print', 'input', 'len', 'str', 'int', 'list'])

type Token = { readonly d: 'meno' | 'slovo' | 'cislo' | 'znak'; readonly s: string }
interface Riadok {
  readonly r: number
  readonly odsad: number
  readonly tokeny: readonly Token[]
}

const TOKEN = /\s+|#.*$|(\d+)|([A-Za-z_]\w*)|(\/\/|[=!<>]=|[+\-*]=|[-+*%<>=(),:])|(.)/gu

function nasekaj(text: string): Riadok[] {
  return text.split('\n').flatMap((cely, i): Riadok[] => {
    const r = i + 1
    const odsadenie = /^[ \t\u00a0]*/.exec(cely)![0]
    const tokeny: Token[] = []
    for (const m of cely.slice(odsadenie.length).matchAll(TOKEN)) {
      if (m[1]) tokeny.push({ d: 'cislo', s: m[1] })
      else if (m[2]) {
        if (NEPOZNA.has(m[2])) throw new ChybaKodu('podpora', r, { meno: m[2] })
        tokeny.push({ d: SLOVA.has(m[2]) ? 'slovo' : 'meno', s: m[2] })
      } else if (m[3]) tokeny.push({ d: 'znak', s: m[3] })
      else if (m[4]) throw new ChybaKodu('znak', r, { znak: m[4] })
    }
    return tokeny.length === 0 ? [] : [{ r, odsad: [...odsadenie].reduce((n, z) => n + (z === '\t' ? 4 : 1), 0), tokeny }]
  })
}

/** Jeden riadok zľava doprava. */
class Citac {
  #i = 0
  readonly #t: readonly Token[]
  readonly r: number
  constructor(riadok: Riadok) {
    this.#t = riadok.tokeny
    this.r = riadok.r
  }
  get teraz(): Token | undefined {
    return this.#t[this.#i]
  }
  get dalsi(): Token | undefined {
    return this.#t[this.#i + 1]
  }
  je(s: string): boolean {
    return this.teraz?.s === s
  }
  vezmi(s: string): boolean {
    if (!this.je(s)) return false
    this.#i++
    return true
  }
  treba(s: string, kod: KodChyby): void {
    if (!this.vezmi(s)) throw this.chyba(kod)
  }
  #jedno(...moznosti: string[]): string | undefined {
    const s = this.teraz?.s
    if (s === undefined || !moznosti.includes(s)) return undefined
    this.#i++
    return s
  }
  meno(): string {
    const t = this.teraz
    if (t?.d !== 'meno') throw this.chyba('nerozumiem')
    this.#i++
    return t.s
  }
  chyba(kod: KodChyby): ChybaKodu {
    return new ChybaKodu(kod, this.r, { slovo: this.teraz?.s ?? this.#t.at(-1)?.s ?? '' })
  }
  koniec(): void {
    if (this.teraz) throw this.chyba(this.je(')') || this.je('(') ? 'zatvorka' : 'nerozumiem')
  }

  vyraz(): Vyraz {
    let a = this.#aj()
    while (this.vezmi('or')) a = { t: 'op', op: 'or', a, b: this.#aj() }
    return a
  }
  #aj(): Vyraz {
    let a = this.#nie()
    while (this.vezmi('and')) a = { t: 'op', op: 'and', a, b: this.#nie() }
    return a
  }
  #nie(): Vyraz {
    return this.vezmi('not') ? { t: 'nie', a: this.#nie() } : this.#porovnanie()
  }
  #porovnanie(): Vyraz {
    const a = this.#sucet()
    const dalej: [string, Vyraz][] = []
    for (let op = this.#jedno('==', '!=', '<', '>', '<=', '>='); op; op = this.#jedno('==', '!=', '<', '>', '<=', '>=')) dalej.push([op, this.#sucet()])
    return dalej.length > 0 ? { t: 'porovnaj', a, dalej } : a
  }
  #sucet(): Vyraz {
    let a = this.#sucin()
    for (let op = this.#jedno('+', '-'); op; op = this.#jedno('+', '-')) a = { t: 'op', op, a, b: this.#sucin() }
    return a
  }
  #sucin(): Vyraz {
    let a = this.#clen()
    for (let op = this.#jedno('*', '//', '%'); op; op = this.#jedno('*', '//', '%')) a = { t: 'op', op, a, b: this.#clen() }
    return a
  }
  #clen(): Vyraz {
    if (this.vezmi('-')) return { t: 'minus', a: this.#clen() }
    if (this.vezmi('(')) {
      const v = this.vyraz()
      this.treba(')', 'zatvorka')
      return v
    }
    const t = this.teraz
    if (t?.d === 'cislo') {
      if (t.s.length > 9) throw this.chyba('velke')
      this.#i++
      return { t: 'hodnota', v: Number(t.s) }
    }
    const pevne = this.#jedno('True', 'False', 'None')
    if (pevne) return { t: 'hodnota', v: pevne === 'None' ? undefined : pevne === 'True' }
    const m = this.meno()
    return this.je('(') ? { t: 'volaj', m, arg: this.argumenty() } : { t: 'meno', m }
  }
  argumenty(): Vyraz[] {
    this.treba('(', 'zatvorka')
    const arg: Vyraz[] = []
    while (!this.vezmi(')')) {
      if (!this.teraz || (arg.length > 0 && !this.vezmi(','))) throw this.chyba('zatvorka')
      arg.push(this.vyraz())
    }
    return arg
  }
  /** Podmienka a dvojbodka; jediné „=“ namiesto „==“ je častá chyba, preto má vlastnú vetu. */
  podmienka(): Vyraz {
    const v = this.vyraz()
    if (this.je('=')) throw this.chyba('rovnaSa')
    this.dvojbodka()
    return v
  }
  dvojbodka(): void {
    if (this.teraz && !this.je(':')) throw this.chyba(this.je(')') || this.je('(') ? 'zatvorka' : 'nerozumiem')
    this.treba(':', 'dvojbodka')
  }
}

export function precitaj(text: string): readonly Veta[] {
  const riadky = nasekaj(text)
  let i = 0

  /** Po dvojbodke smie telo stáť aj na tom istom riadku: `if item_here(): take()`. */
  function telo(c: Citac, hlava: Riadok): readonly Veta[] {
    if (c.teraz) return [jednoducha(c)]
    const prvy = riadky[i]
    if (!prvy || prvy.odsad <= hlava.odsad) throw new ChybaKodu('chybaOdsadenie', prvy?.r ?? hlava.r)
    return blok(prvy.odsad)
  }
  function jednoducha(c: Citac): Veta {
    const r = c.r
    for (const t of ['pass', 'break', 'continue'] as const) {
      if (!c.vezmi(t)) continue
      c.koniec()
      return { t, r }
    }
    if (c.vezmi('return')) {
      const v = c.teraz ? c.vyraz() : undefined
      c.koniec()
      return { t: 'vrat', r, v }
    }
    const [prvy, druhy] = [c.teraz, c.dalsi]
    if (prvy?.d === 'meno' && druhy && ['=', '+=', '-=', '*='].includes(druhy.s)) {
      const m = c.meno()
      c.vezmi(druhy.s)
      const b = c.vyraz()
      c.koniec()
      return { t: 'prirad', r, m, v: druhy.s === '=' ? b : { t: 'op', op: druhy.s[0]!, a: { t: 'meno', m }, b } }
    }
    if (prvy?.d === 'slovo' && !['not', 'True', 'False', 'None'].includes(prvy.s)) throw c.chyba(prvy.s === 'else' || prvy.s === 'elif' ? 'inakSamo' : 'nerozumiem')
    const v = c.vyraz()
    c.koniec()
    // Samotné `forward` bez zátvoriek Python ticho preskočí; človek by nevedel, prečo sa nič nedeje.
    if (v.t === 'meno' && (jePrikaz(v.m) || jeSenzor(v.m))) throw new ChybaKodu('bezZatvoriek', r, { meno: v.m })
    return { t: 'vyraz', r, v }
  }
  function podAk(hlava: Riadok, c: Citac): Veta {
    const ked = c.podmienka()
    const ano = telo(c, hlava)
    const dalsi = riadky[i]
    let inak: readonly Veta[] = []
    if (dalsi?.odsad === hlava.odsad) {
      const d = new Citac(dalsi)
      if (d.vezmi('elif')) {
        i++
        inak = [podAk(dalsi, d)]
      } else if (d.vezmi('else')) {
        i++
        d.dvojbodka()
        inak = telo(d, dalsi)
      }
    }
    return { t: 'ak', r: hlava.r, ked, telo: ano, inak }
  }
  function veta(hlava: Riadok): Veta {
    const c = new Citac(hlava)
    const r = hlava.r
    if (c.vezmi('if')) return podAk(hlava, c)
    if (c.vezmi('while')) {
      const ked = c.podmienka()
      return { t: 'kym', r, ked, telo: telo(c, hlava) }
    }
    if (c.vezmi('for')) {
      const m = c.meno()
      c.treba('in', 'nerozumiem')
      c.treba('range', 'nerozumiem')
      const rozsah = c.argumenty()
      if (rozsah.length < 1 || rozsah.length > 3) throw new ChybaKodu('argumenty', r, { meno: 'range', kolko: '1' })
      c.dvojbodka()
      return { t: 'pre', r, m, rozsah, telo: telo(c, hlava) }
    }
    if (c.vezmi('def')) {
      const m = c.meno()
      const par = c.argumenty().map((p) => {
        if (p.t !== 'meno') throw new ChybaKodu('nerozumiem', r, { slovo: m })
        return p.m
      })
      c.dvojbodka()
      return { t: 'def', r, m, par, telo: telo(c, hlava) }
    }
    return jednoducha(c)
  }
  function blok(odsad: number): Veta[] {
    const v: Veta[] = []
    for (let q = riadky[i]; q && q.odsad >= odsad; q = riadky[i]) {
      if (q.odsad > odsad) throw new ChybaKodu('odsadenieNavyse', q.r)
      i++
      v.push(veta(q))
    }
    return v
  }

  overUrovne(riadky)
  return blok(0)
}

/** Riadok, ktorý sa vracia doľava, musí trafiť niektorú z otvorených úrovní. */
function overUrovne(riadky: readonly Riadok[]): void {
  const urovne = [0]
  for (const q of riadky) {
    if (q.odsad > urovne.at(-1)!) urovne.push(q.odsad)
    else {
      while (urovne.at(-1)! > q.odsad) urovne.pop()
      if (urovne.at(-1) !== q.odsad) throw new ChybaKodu('odsadenieNesedi', q.r)
    }
  }
}

export interface Krok {
  readonly riadok: number
  readonly druh: 'prikaz' | 'podmienka' | 'cyklus' | 'prirad' | 'volanie'
  readonly stav: Stav
  readonly udalost?: Udalost
  /** Ako dopadla podmienka. */
  readonly ano?: boolean
  /** Koľký raz z koľkých. */
  readonly kolky?: readonly [number, number]
  /** Číselné premenné programu, aby bolo vidno, ako sa menia. */
  readonly premenne: Readonly<Record<string, number>>
}

export const STROP_KROKOV = 1500
/** Program beží príliš dlho, asi dookola. */
export class VelaKrokov extends Error {}
class Nehoda extends Error {}

/** Meno, na ktoré človek asi myslel: preklep do dvoch písmen alebo turnLeft namiesto turn_left. */
export function podobneMeno(m: string, zname: Iterable<string>): string | undefined {
  const cisto = (s: string) => s.toLowerCase().replaceAll('_', '')
  const a = cisto(m)
  let naj: string | undefined
  let d = Math.min(3, Math.ceil(a.length / 2))
  for (const z of zname) {
    const b = cisto(z)
    let riadok = [...Array(b.length + 1).keys()]
    for (let i = 1; i <= a.length; i++) {
      const novy = [i]
      for (let j = 1; j <= b.length; j++) novy.push(Math.min(novy[j - 1]! + 1, riadok[j]! + 1, riadok[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1)))
      riadok = novy
    }
    if (riadok[b.length]! < d) ((d = riadok[b.length]!), (naj = z))
  }
  return naj
}

const MAX = 1e9
const jePrikaz = (m: string): m is Prikaz => (PRIKAZY as readonly string[]).includes(m)
const jeSenzor = (m: string): m is Senzor => (SENZORY as readonly string[]).includes(m)
type Funkcia = Extract<Veta, { t: 'def' }>
/** Čo preruší poradie viet; riadok je na hlásenie, keď to nemá kto zachytiť. */
interface Preskok {
  readonly co: 'break' | 'continue' | 'vrat'
  readonly r: number
  readonly v?: Hodnota
}
interface Ram {
  /** Premenné funkcie; mimo funkcie `undefined`. */
  readonly vlastne: Map<string, Hodnota> | undefined
  readonly priradi: ReadonlySet<string>
  readonly hlbka: number
}

/** Vykonáva program krok za krokom. Končí sa nehodou robota, chybou v kóde, stropom krokov alebo koncom programu. */
export function* vykonaj(program: readonly Veta[], zaciatok: Stav): Generator<Krok, void> {
  let stav = zaciatok
  let krokov = 0
  const spolocne = new Map<string, Hodnota>()
  const funkcie = new Map<string, Funkcia>()

  const krok = (ram: Ram, k: Omit<Krok, 'stav' | 'premenne'>): Krok => {
    if (++krokov > STROP_KROKOV) throw new VelaKrokov()
    return { ...k, stav, premenne: Object.fromEntries([...spolocne, ...(ram.vlastne ?? [])].filter((d): d is [string, number] => typeof d[1] === 'number')) }
  }
  const cislo = (v: Hodnota, r: number): number => {
    if (v === undefined) throw new ChybaKodu('cislo', r)
    if (Math.abs(Number(v)) > MAX) throw new ChybaKodu('velke', r)
    return Number(v)
  }
  const nezname = (m: string, r: number, ukaz = m): ChybaKodu => {
    const podobne = podobneMeno(m, [...spolocne.keys(), ...PRIKAZY, ...SENZORY, ...funkcie.keys()])
    return podobne ? new ChybaKodu('meno', r, { meno: ukaz, podobne }) : new ChybaKodu('prazdnaPremenna', r, { meno: ukaz })
  }

  /** Výraz môže zavolať vlastnú funkciu, preto je tiež generátor. */
  function* hodnota(v: Vyraz, ram: Ram, r: number): Generator<Krok, Hodnota> {
    switch (v.t) {
      case 'hodnota': return v.v
      case 'meno':
        if (ram.vlastne?.has(v.m)) return ram.vlastne.get(v.m)
        // Ako v Pythone: čo funkcia priraďuje, je jej vlastné a pred priradením prázdne.
        if (ram.priradi.has(v.m)) throw new ChybaKodu('prazdnaPremenna', r, { meno: v.m })
        if (spolocne.has(v.m)) return spolocne.get(v.m)
        if (jePrikaz(v.m) || jeSenzor(v.m) || funkcie.has(v.m)) throw new ChybaKodu('bezZatvoriek', r, { meno: v.m })
        throw nezname(v.m, r)
      case 'volaj': return yield* zavolaj(v, ram, r)
      case 'nie': return !(yield* hodnota(v.a, ram, r))
      case 'minus': return -cislo(yield* hodnota(v.a, ram, r), r)
      case 'porovnaj': {
        let a = yield* hodnota(v.a, ram, r)
        for (const [op, vb] of v.dalej) {
          const b = yield* hodnota(vb, ram, r)
          if (op === '==' || op === '!=') {
            const rovne = a === b || (a !== undefined && b !== undefined && Number(a) === Number(b))
            if (rovne !== (op === '==')) return false
          } else {
            const [x, y] = [cislo(a, r), cislo(b, r)]
            if (!(op === '<' ? x < y : op === '>' ? x > y : op === '<=' ? x <= y : x >= y)) return false
          }
          a = b
        }
        return true
      }
      case 'op': {
        const a = yield* hodnota(v.a, ram, r)
        if (v.op === 'and') return a ? yield* hodnota(v.b, ram, r) : a
        if (v.op === 'or') return a ? a : yield* hodnota(v.b, ram, r)
        const [x, y] = [cislo(a, r), cislo(yield* hodnota(v.b, ram, r), r)]
        if (v.op === '+') return cislo(x + y, r)
        if (v.op === '-') return cislo(x - y, r)
        if (v.op === '*') return cislo(x * y, r)
        if (y === 0) throw new ChybaKodu('nula', r)
        // Zvyšok má v Pythone znamienko deliteľa.
        return v.op === '//' ? Math.floor(x / y) : x - y * Math.floor(x / y)
      }
    }
  }
  function* zavolaj(v: Extract<Vyraz, { t: 'volaj' }>, ram: Ram, r: number): Generator<Krok, Hodnota> {
    const f = funkcie.get(v.m)
    if (!f && !jePrikaz(v.m) && !jeSenzor(v.m)) throw nezname(v.m, r, `${v.m}()`)
    const treba = f ? f.par.length : 0
    if (v.arg.length !== treba) throw new ChybaKodu('argumenty', r, { meno: v.m, kolko: String(treba) })
    if (!f) {
      if (jeSenzor(v.m)) return zisti(stav, v.m)
      const [novy, udalost] = urob(stav, v.m as Prikaz)
      stav = novy
      yield krok(ram, { riadok: r, druh: 'prikaz', udalost })
      if (jeNehoda(udalost)) throw new Nehoda()
      return undefined
    }
    if (ram.hlbka > 40) throw new ChybaKodu('rekurzia', r, { meno: v.m })
    const vlastne = new Map<string, Hodnota>()
    for (const [i, p] of f.par.entries()) vlastne.set(p, yield* hodnota(v.arg[i]!, ram, r))
    const novy: Ram = { vlastne, priradi: priradene(f.telo), hlbka: ram.hlbka + 1 }
    yield krok(novy, { riadok: r, druh: 'volanie' })
    const p = yield* vsetky(f.telo, novy)
    if (p && p.co !== 'vrat') throw new ChybaKodu('mimoCyklu', p.r, { slovo: p.co })
    return p?.v
  }

  function* vsetky(telo: readonly Veta[], ram: Ram): Generator<Krok, Preskok | undefined> {
    for (const q of telo) {
      const p = yield* jedna(q, ram)
      if (p) return p
    }
    return undefined
  }
  const zapis = (ram: Ram, m: string, v: Hodnota) => void (ram.vlastne ?? spolocne).set(m, v)

  function* jedna(q: Veta, ram: Ram): Generator<Krok, Preskok | undefined> {
    switch (q.t) {
      case 'vyraz':
        yield* hodnota(q.v, ram, q.r)
        return undefined
      case 'prirad':
        zapis(ram, q.m, yield* hodnota(q.v, ram, q.r))
        yield krok(ram, { riadok: q.r, druh: 'prirad' })
        return undefined
      case 'def':
        funkcie.set(q.m, q)
        return undefined
      case 'pass': return undefined
      case 'break':
      case 'continue': return { co: q.t, r: q.r }
      case 'vrat': return { co: 'vrat', r: q.r, v: q.v ? yield* hodnota(q.v, ram, q.r) : undefined }
      case 'ak': {
        const ano = !!(yield* hodnota(q.ked, ram, q.r))
        yield krok(ram, { riadok: q.r, druh: 'podmienka', ano })
        return yield* vsetky(ano ? q.telo : q.inak, ram)
      }
      case 'kym':
        for (;;) {
          const ano = !!(yield* hodnota(q.ked, ram, q.r))
          yield krok(ram, { riadok: q.r, druh: 'podmienka', ano })
          if (!ano) return undefined
          const p = yield* vsetky(q.telo, ram)
          if (p?.co === 'break') return undefined
          if (p?.co === 'vrat') return p
        }
      case 'pre': {
        const c: number[] = []
        for (const v of q.rozsah) c.push(cislo(yield* hodnota(v, ram, q.r), q.r))
        const [od, po, o] = c.length === 1 ? [0, c[0]!, 1] : [c[0]!, c[1]!, c[2] ?? 1]
        if (o === 0) throw new ChybaKodu('nula', q.r)
        const spolu = Math.max(0, Math.ceil((po - od) / o))
        for (let n = 0; n < spolu; n++) {
          zapis(ram, q.m, od + n * o)
          yield krok(ram, { riadok: q.r, druh: 'cyklus', kolky: [n + 1, spolu] })
          const p = yield* vsetky(q.telo, ram)
          if (p?.co === 'break') return undefined
          if (p?.co === 'vrat') return p
        }
        return undefined
      }
    }
  }

  try {
    const p = yield* vsetky(program, { vlastne: undefined, priradi: new Set(), hlbka: 0 })
    if (p) throw new ChybaKodu('mimoCyklu', p.r, { slovo: p.co === 'vrat' ? 'return' : p.co })
  } catch (ch) {
    if (!(ch instanceof Nehoda)) throw ch
  }
}

/** Čo funkcia priraďuje, aj v cykloch a podmienkach v nej. */
function priradene(telo: readonly Veta[]): ReadonlySet<string> {
  return new Set(telo.flatMap((q): string[] => {
    const vnutri = q.t === 'ak' || q.t === 'kym' || q.t === 'pre' ? [...priradene(q.telo), ...(q.t === 'ak' ? priradene(q.inak) : [])] : []
    return q.t === 'prirad' || q.t === 'pre' ? [q.m, ...vnutri] : vnutri
  }))
}
