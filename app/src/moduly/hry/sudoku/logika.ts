// SPDX-License-Identifier: MPL-2.0
// Sudoku: vlastný generátor a riešiteľ. Obťažnosť určuje, aké úvahy na vyriešenie stačia; číslo sa zo zadania odoberie,
// len keď sa dá stále dopočítať úvahou. Preto má každé jediné riešenie a netreba hádať.

import { type Nahoda, zamiesaj } from '../nahoda'

export type Velkost = 6 | 9
/** 0 je prázdne políčko. */
export type Mriezka = readonly number[]

interface Tvar {
  readonly n: Velkost
  /** Riadky, stĺpce a ohraničené polia; každé je zoznam políčok. */
  readonly celky: readonly (readonly number[])[]
  /** Celky, v ktorých políčko leží. */
  readonly kde: readonly (readonly number[])[]
  readonly susedia: readonly (readonly number[])[]
}
function vyrobTvar(n: Velkost): Tvar {
  const [rp, sp] = n === 9 ? [3, 3] : [2, 3]
  const pole = (i: number) => Math.floor(Math.floor(i / n) / rp) * rp + Math.floor((i % n) / sp)
  const vsetky = Array.from({ length: n * n }, (_, i) => i)
  const cisla = Array.from({ length: n }, (_, i) => i)
  const celky = [
    ...cisla.map((r) => vsetky.filter((i) => Math.floor(i / n) === r)),
    ...cisla.map((s) => vsetky.filter((i) => i % n === s)),
    ...cisla.map((p) => vsetky.filter((i) => pole(i) === p)),
  ]
  const kde = vsetky.map((i) => celky.flatMap((c, k) => (c.includes(i) ? [k] : [])))
  return { n, celky, kde, susedia: vsetky.map((i) => [...new Set(kde[i]!.flatMap((k) => celky[k]!))].filter((j) => j !== i)) }
}
const TVARY = { 6: vyrobTvar(6), 9: vyrobTvar(9) } as const
export const tvarMriezky = (n: Velkost): Tvar => TVARY[n]

const bit = (c: number) => 1 << (c - 1)
const pocet = (m: number): number => {
  let k = 0
  for (let x = m; x; x &= x - 1) k++
  return k
}
const cislo = (m: number): number => 32 - Math.clz32(m)
const plna = (n: number) => (1 << n) - 1

/** Koľko riešení má mriežka, najviac však `najviac`. */
export function pocetRieseni(m: Mriezka, n: Velkost, najviac = 2, r?: Nahoda, najdene?: (m: number[]) => void): number {
  const { susedia } = TVARY[n]
  const v = [...m]
  for (const [i, c] of v.entries()) if (c && susedia[i]!.some((j) => v[j] === c)) return 0
  let spolu = 0
  const hladaj = (): boolean => {
    let kde = -1
    let naj = plna(n)
    let najPocet = 99
    for (let i = 0; i < v.length; i++) {
      if (v[i]) continue
      let mozne = plna(n)
      for (const j of susedia[i]!) if (v[j]) mozne &= ~bit(v[j]!)
      const p = pocet(mozne)
      if (p < najPocet) [kde, naj, najPocet] = [i, mozne, p]
      if (p <= 1) break
    }
    if (kde === -1) {
      najdene?.([...v])
      return ++spolu >= najviac
    }
    const cisla = Array.from({ length: n }, (_, i) => i + 1).filter((c) => naj & bit(c))
    for (const c of r ? zamiesaj(cisla, r) : cisla) {
      v[kde] = c
      if (hladaj()) return true
    }
    v[kde] = 0
    return false
  }
  hladaj()
  return spolu
}

export function plnaMriezka(n: Velkost, r: Nahoda): number[] {
  let von: number[] = []
  pocetRieseni(Array<number>(n * n).fill(0), n, 1, r, (m) => (von = m))
  return von
}

/** 1 = len samotné čísla, 2 = aj vylučovanie v riadku a poli a dvojice, 3 = aj trojice a krížové rady. */
export type Uroven = 1 | 2 | 3

/**
 * Vyrieši mriežku len úvahami do danej úrovne. Vráti najvyššiu potrebnú úroveň, alebo `undefined`, keď úvahy nestačia.
 * Keď mriežku vyrieši úvaha, má práve jedno riešenie.
 */
export function vyriesUvahou(m: Mriezka, n: Velkost, najviac: Uroven): Uroven | undefined {
  const { celky, kde, susedia } = TVARY[n]
  const v = [...m]
  const moz = v.map((c, i) => (c ? 0 : susedia[i]!.reduce((a, j) => (v[j] ? a & ~bit(v[j]!) : a), plna(n))))
  let ostava = v.filter((c) => !c).length
  let uroven: Uroven = 1
  const poloz = (i: number, c: number) => {
    v[i] = c
    moz[i] = 0
    ostava--
    for (const j of susedia[i]!) moz[j]! &= ~bit(c)
  }
  const samotne = (): boolean => {
    for (let i = 0; i < v.length; i++) if (!v[i] && pocet(moz[i]!) === 1) return poloz(i, cislo(moz[i]!)), true
    for (const c of celky) {
      let raz = 0
      let viac = 0
      for (const i of c) [viac, raz] = [viac | (raz & moz[i]!), raz | moz[i]!]
      raz &= ~viac
      if (raz) {
        const b = raz & -raz
        return poloz(c.find((i) => moz[i]! & b)!, cislo(b)), true
      }
    }
    return false
  }
  const skrtni = (i: number, maska: number): boolean => {
    const pred = moz[i]!
    moz[i] = pred & ~maska
    return moz[i] !== pred
  }
  /** Číslo, ktoré v jednom celku môže byť len v prieniku s druhým, v zvyšku druhého byť nemôže. */
  const prienik = (): boolean => {
    let zmena = false
    for (const [a, celok] of celky.entries()) {
      for (let c = 1; c <= n; c++) {
        const miesta = celok.filter((i) => moz[i]! & bit(c))
        if (miesta.length < 2 || miesta.length > 3) continue
        for (const b of kde[miesta[0]!]!) {
          if (b === a || !miesta.every((i) => kde[i]!.includes(b))) continue
          for (const i of celky[b]!) if (!miesta.includes(i) && skrtni(i, bit(c))) zmena = true
        }
      }
    }
    return zmena
  }
  /** Dve (tri) políčka, ktoré majú spolu len dve (tri) možnosti, berú tieto čísla ostatným; a naopak. */
  const skupina = (k: 2 | 3): boolean => {
    let zmena = false
    for (const celok of celky) {
      const volne = celok.filter((i) => !v[i])
      if (volne.length <= k) continue
      const vyber = (od: number, zvolene: readonly number[]): void => {
        if (zvolene.length === k) {
          const spolu = zvolene.reduce((a, i) => a | moz[i]!, 0)
          if (pocet(spolu) === k) for (const i of volne) if (!zvolene.includes(i) && skrtni(i, spolu)) zmena = true
          const inde = volne.reduce((a, i) => (zvolene.includes(i) ? a : a | moz[i]!), 0)
          const len = spolu & ~inde
          if (pocet(len) === k) for (const i of zvolene) if (skrtni(i, plna(n) & ~len)) zmena = true
          return
        }
        for (let q = od; q < volne.length; q++) vyber(q + 1, [...zvolene, volne[q]!])
      }
      vyber(0, [])
      if (zmena) return true
    }
    return zmena
  }
  /** Číslo v dvoch riadkoch len na tých istých dvoch stĺpcoch (alebo naopak). */
  const krizom = (): boolean => {
    let zmena = false
    for (const [od, kolmo] of [[0, n], [n, 0]] as const) {
      for (let c = 1; c <= n; c++) {
        const rady = celky.slice(od, od + n).map((celok) => celok.flatMap((i, q) => (moz[i]! & bit(c) ? [q] : [])))
        for (let a = 0; a < n; a++) {
          if (rady[a]!.length !== 2) continue
          for (let b = a + 1; b < n; b++) {
            if (rady[b]!.length !== 2 || rady[b]![0] !== rady[a]![0] || rady[b]![1] !== rady[a]![1]) continue
            for (const q of rady[a]!) for (const [k, i] of celky[kolmo + q]!.entries()) if (k !== a && k !== b && skrtni(i, bit(c))) zmena = true
          }
        }
      }
    }
    return zmena
  }
  while (ostava > 0) {
    if (samotne()) continue
    if (najviac >= 2 && (prienik() || skupina(2))) uroven = Math.max(uroven, 2) as Uroven
    else if (najviac >= 3 && (skupina(3) || krizom())) uroven = 3
    else return undefined
  }
  return uroven
}

export const OBTAZNOSTI = {
  deti: { n: 6, uroven: 1, zadanych: 20 },
  lahka: { n: 9, uroven: 1, zadanych: 42 },
  stredna: { n: 9, uroven: 1, zadanych: 32 },
  tazka: { n: 9, uroven: 2, zadanych: 27 },
  majster: { n: 9, uroven: 3, zadanych: 23 },
} as const satisfies Record<string, { n: Velkost; uroven: Uroven; zadanych: number }>
export type ObtaznostSudoku = keyof typeof OBTAZNOSTI

export interface Zadanie {
  readonly n: Velkost
  readonly zadanie: readonly number[]
  readonly riesenie: readonly number[]
  readonly uroven: Uroven
}

/** Odoberá čísla po dvoch oproti sebe, kým sa mriežka dá vyriešiť úvahou danej úrovne. */
function jedno(o: ObtaznostSudoku, r: Nahoda): Zadanie {
  const { n, uroven, zadanych } = OBTAZNOSTI[o]
  const riesenie = plnaMriezka(n, r)
  const m = [...riesenie]
  let ostava = m.length
  let potrebna: Uroven = 1
  const skus = (kde: readonly number[]) => {
    if (kde.some((i) => !m[i]) || ostava - kde.length < zadanych) return false
    for (const i of kde) m[i] = 0
    const u = vyriesUvahou(m, n, uroven)
    if (u === undefined) {
      for (const i of kde) m[i] = riesenie[i]!
      return false
    }
    potrebna = u
    ostava -= kde.length
    return true
  }
  const poradie = zamiesaj(Array.from({ length: Math.ceil(m.length / 2) }, (_, i) => i), r)
  for (const i of poradie) skus([...new Set([i, m.length - 1 - i])])
  // Keď sa po dvoch ďalej nedá, skúsi sa po jednom.
  if (ostava > zadanych) for (const i of zamiesaj(poradie.flatMap((x) => [x, m.length - 1 - x]), r)) skus([i])
  return { n, zadanie: m, riesenie, uroven: potrebna }
}

/** Nové sudoku. Pri ťažších sa skúša, kým nevyjde také, ktoré naozaj potrebuje ťažšiu úvahu. */
export function noveSudoku(o: ObtaznostSudoku, r: Nahoda, pokusov = 14): Zadanie {
  let naj = jedno(o, r)
  for (let i = 1; i < pokusov && naj.uroven < OBTAZNOSTI[o].uroven; i++) {
    const dalsie = jedno(o, r)
    if (dalsie.uroven > naj.uroven) naj = dalsie
  }
  return naj
}

export interface StavSudoku {
  readonly n: Velkost
  readonly zadanie: readonly number[]
  readonly riesenie: readonly number[]
  readonly hodnoty: readonly number[]
  /** Poznámky ceruzkou, bit pre každé číslo. */
  readonly poznamky: readonly number[]
  readonly pomoci: number
}
export const zacni = ({ n, zadanie, riesenie }: Zadanie): StavSudoku => ({ n, zadanie, riesenie, hodnoty: zadanie, poznamky: zadanie.map(() => 0), pomoci: 0 })

/** Zapíše číslo a vyškrtne ho z poznámok susedov; to isté číslo druhý raz políčko vyprázdni. */
export function zapis(s: StavSudoku, i: number, c: number): StavSudoku {
  if (s.zadanie[i]) return s
  const hodnota = s.hodnoty[i] === c ? 0 : c
  const susedia = hodnota ? TVARY[s.n].susedia[i]! : []
  return { ...s, hodnoty: s.hodnoty.with(i, hodnota), poznamky: s.poznamky.map((p, j) => (j === i ? 0 : hodnota && susedia.includes(j) ? p & ~bit(hodnota) : p)) }
}
export function poznac(s: StavSudoku, i: number, c: number): StavSudoku {
  return s.zadanie[i] || s.hodnoty[i] ? s : { ...s, poznamky: s.poznamky.with(i, s.poznamky[i]! ^ bit(c)) }
}
export const maPoznamku = (maska: number, c: number): boolean => (maska & bit(c)) !== 0
export const hotove = (s: StavSudoku): boolean => s.hodnoty.every((c, i) => c === s.riesenie[i])

/** Celky, ktoré sa číslom na políčku `i` práve správne doplnili. */
export const doplneneCelky = (s: StavSudoku, i: number): readonly (readonly number[])[] =>
  TVARY[s.n].kde[i]!.map((k) => TVARY[s.n].celky[k]!).filter((c) => c.every((j) => s.hodnoty[j] === s.riesenie[j]))

/** Políčko na pomoc: vybrané, ak ešte nie je správne, inak to, na ktoré sa dá prísť najľahšie. */
export function kamPomoct(s: StavSudoku, vybrane: number | undefined): number | undefined {
  const zle = (i: number) => s.hodnoty[i] !== s.riesenie[i]
  if (vybrane !== undefined && zle(vybrane)) return vybrane
  const moznosti = (i: number) => new Set(TVARY[s.n].susedia[i]!.map((j) => s.hodnoty[j]).filter(Boolean)).size
  return s.hodnoty.map((_, i) => i).filter(zle).sort((a, b) => moznosti(b) - moznosti(a))[0]
}

export function platny(x: unknown): x is StavSudoku {
  const s = x as Partial<StavSudoku> | null | undefined
  if (!s || (s.n !== 6 && s.n !== 9)) return false
  const { n } = s
  const mriezka = (m: unknown, max: number): m is number[] => Array.isArray(m) && m.length === n * n && m.every((c) => Number.isInteger(c) && c >= 0 && c <= max)
  return mriezka(s.zadanie, n) && mriezka(s.riesenie, n) && mriezka(s.hodnoty, n) && mriezka(s.poznamky, plna(n)) && Number.isInteger(s.pomoci) && s.riesenie.every((c, i) => c > 0 && (!s.zadanie![i] || s.zadanie![i] === c)) && s.hodnoty.every((c, i) => !s.zadanie![i] || c === s.zadanie![i])
}
