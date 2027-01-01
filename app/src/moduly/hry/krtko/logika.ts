// SPDX-License-Identifier: MPL-2.0
// Krtkovia v záhrade: rozloženie, úvaha a ťahy ako čisté funkcie. Rozloženie sa vyberie až po prvom ťuknutí a len také,
// ktoré od neho celé vyrieši `uvaz`, teda bez hádania. Tá istá úvaha robí aj Pomoc.

import { type Nahoda, zamiesaj } from '../nahoda'

/** Strany sa pri hre otočia podľa miesta na stole. */
export const VELKOSTI = { mala: { a: 7, b: 9, krtkov: 9 }, stredna: { a: 8, b: 12, krtkov: 16 }, velka: { a: 9, b: 15, krtkov: 26 } } as const
export type VelkostZahrady = keyof typeof VELKOSTI

export interface StavKrtka {
  readonly w: number
  readonly h: number
  readonly pocet: number
  /** Prázdne, kým človek prvý raz neťukne. */
  readonly krtkovia: readonly number[]
  readonly odkryte: readonly boolean[]
  readonly vlajky: readonly boolean[]
  readonly pomoci: number
}

const pamat = new Map<string, readonly (readonly number[])[]>()
/** Susedia každého políčka, najviac ôsmi. */
export function susedia(w: number, h: number): readonly (readonly number[])[] {
  const kluc = `${w}x${h}`
  const hotove = pamat.get(kluc)
  if (hotove) return hotove
  const v = Array.from({ length: w * h }, (_, i) => {
    const [x, y] = [i % w, Math.floor(i / w)]
    const s: number[] = []
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && x + dx >= 0 && x + dx < w && y + dy >= 0 && y + dy < h) s.push((y + dy) * w + x + dx)
    return s
  })
  pamat.set(kluc, v)
  return v
}

/** Koľko krtkov je okolo každého políčka. */
export function cisla(w: number, h: number, krtkovia: readonly number[]): readonly number[] {
  const je = new Set(krtkovia)
  return susedia(w, h).map((s) => s.filter((j) => je.has(j)).length)
}

interface Veta {
  readonly kde: readonly number[]
  readonly krtkov: number
}
/** Čo sa dá z odkrytých čísel s istotou povedať. `zname`: číslo odkrytého políčka, -1 zakryté, -2 zakryté a určite krtko. */
export function uvaz(w: number, h: number, pocet: number, zname: readonly number[]): { readonly bezpecne: readonly number[]; readonly krtkovia: readonly number[] } {
  const okolo = susedia(w, h)
  const bezpecne = new Set<number>()
  const krtkovia = new Set<number>()
  const vety: Veta[] = []
  let zakrytych = 0
  let ostava = pocet
  for (let i = 0; i < zname.length; i++) {
    const c = zname[i]!
    if (c === -2) ostava--
    if (c === -1) zakrytych++
    if (c < 0) continue
    const kde = okolo[i]!.filter((j) => zname[j] === -1)
    if (kde.length > 0) vety.push({ kde, krtkov: c - okolo[i]!.filter((j) => zname[j] === -2).length })
  }
  // Koľko krtkov ostáva spolu, pomôže až na konci.
  if (zakrytych <= 14) vety.push({ kde: zname.flatMap((c, i) => (c === -1 ? [i] : [])), krtkov: ostava })
  const pouzi = (v: Veta): boolean => {
    if (v.kde.length === 0) return false
    if (v.krtkov === 0) v.kde.forEach((i) => bezpecne.add(i))
    else if (v.krtkov === v.kde.length) v.kde.forEach((i) => krtkovia.add(i))
    else return false
    return true
  }
  let nasiel = false
  for (const v of vety) nasiel = pouzi(v) || nasiel
  if (nasiel) return { bezpecne: [...bezpecne], krtkovia: [...krtkovia] }
  // Dve čísla naraz: čo má jedno navyše oproti druhému.
  for (const a of vety) {
    const vA = new Set(a.kde)
    for (const b of vety) {
      if (a === b) continue
      const lenB = b.kde.filter((i) => !vA.has(i))
      if (lenB.length === 0 || lenB.length === b.kde.length) continue
      const spolu = b.kde.length - lenB.length
      if (spolu === a.kde.length) pouzi({ kde: lenB, krtkov: b.krtkov - a.krtkov })
      // Ani všetci krtkovia z A nestačia, preto sú všetky políčka navyše krtkovia.
      else if (b.krtkov - Math.min(a.krtkov, spolu) === lenB.length) lenB.forEach((i) => krtkovia.add(i))
    }
  }
  return { bezpecne: [...bezpecne], krtkovia: [...krtkovia] }
}

/** Odkryje políčko; okolo nuly sa odkryje všetko až po prvé čísla. */
function rozkop(w: number, h: number, c: readonly number[], od: readonly number[], odkryte: boolean[], vlajky?: readonly boolean[]): void {
  const caka = [...od]
  while (caka.length > 0) {
    const i = caka.pop()!
    if (odkryte[i] || vlajky?.[i]) continue
    odkryte[i] = true
    if (c[i] === 0) caka.push(...susedia(w, h)[i]!)
  }
}

/** Vyrieši sa rozloženie od políčka `od` samou úvahou? */
export function bezHadania(w: number, h: number, krtkovia: readonly number[], od: number): boolean {
  const c = cisla(w, h, krtkovia)
  const je = new Set(krtkovia)
  if (je.has(od)) return false
  const odkryte = Array<boolean>(w * h).fill(false)
  const urcite = new Set<number>()
  rozkop(w, h, c, [od], odkryte)
  for (;;) {
    if (odkryte.filter(Boolean).length === w * h - krtkovia.length) return true
    const v = uvaz(w, h, krtkovia.length, odkryte.map((o, i) => (o ? c[i]! : urcite.has(i) ? -2 : -1)))
    if (v.bezpecne.length + v.krtkovia.length === 0) return false
    v.krtkovia.forEach((i) => urcite.add(i))
    rozkop(w, h, c, v.bezpecne, odkryte)
  }
}

/** Rozloženie, v ktorom je `od` aj jeho okolie bez krtkov a ktoré sa dá vyriešiť bez hádania. */
export function rozloz(w: number, h: number, pocet: number, od: number, r: Nahoda): { readonly krtkovia: readonly number[]; readonly pokusov: number } {
  const okolie = new Set([od, ...susedia(w, h)[od]!])
  const miesta = Array.from({ length: w * h }, (_, i) => i).filter((i) => !okolie.has(i))
  for (let pokusov = 1; ; pokusov++) {
    // Poistka: keby sa dlho nedarilo, ubudne krtko. Test stráži, že pri našich veľkostiach na ňu nepríde.
    const krtkovia = zamiesaj(miesta, r).slice(0, pocet - Math.floor(pokusov / 4000)).sort((a, b) => a - b)
    if (bezHadania(w, h, krtkovia, od)) return { krtkovia, pokusov }
  }
}

export function novaZahrada(velkost: VelkostZahrady, naSirku: boolean): StavKrtka {
  const { a, b, krtkov } = VELKOSTI[velkost]
  const [w, h] = naSirku ? [b, a] : [a, b]
  return { w, h, pocet: krtkov, krtkovia: [], odkryte: Array<boolean>(w * h).fill(false), vlajky: Array<boolean>(w * h).fill(false), pomoci: 0 }
}

/** Ťuknutie na zakryté políčko. `krtko`, keď tam niekto bol. Políčko s vlajkou sa nekope. */
export function kop(s: StavKrtka, i: number, r: Nahoda): { readonly stav: StavKrtka; readonly krtko?: number } {
  if (s.odkryte[i] || s.vlajky[i]) return { stav: s }
  const zaciatok = s.krtkovia.length === 0
  const krtkovia = zaciatok ? rozloz(s.w, s.h, s.pocet, i, r).krtkovia : s.krtkovia
  if (krtkovia.includes(i)) return { stav: s, krtko: i }
  const odkryte = [...s.odkryte]
  rozkop(s.w, s.h, cisla(s.w, s.h, krtkovia), [i], odkryte, s.vlajky)
  return { stav: { ...s, krtkovia, pocet: krtkovia.length, odkryte } }
}

/** Ťuknutie na číslo, okolo ktorého je už toľko vlajok: odkryje ostatných susedov. */
export function kopOkolo(s: StavKrtka, i: number): { readonly stav: StavKrtka; readonly krtko?: number } {
  const okolo = susedia(s.w, s.h)[i]!
  const c = cisla(s.w, s.h, s.krtkovia)
  const zakryte = okolo.filter((j) => !s.odkryte[j] && !s.vlajky[j])
  if (!s.odkryte[i] || !c[i] || zakryte.length === 0 || okolo.filter((j) => s.vlajky[j]).length !== c[i]) return { stav: s }
  const krtko = zakryte.find((j) => s.krtkovia.includes(j))
  if (krtko !== undefined) return { stav: s, krtko }
  const odkryte = [...s.odkryte]
  rozkop(s.w, s.h, c, zakryte, odkryte, s.vlajky)
  return { stav: { ...s, odkryte } }
}

export const vlajka = (s: StavKrtka, i: number): StavKrtka => (s.odkryte[i] ? s : { ...s, vlajky: s.vlajky.with(i, !s.vlajky[i]) })

export const hotovo = (s: StavKrtka): boolean => s.krtkovia.length > 0 && s.odkryte.filter(Boolean).length === s.w * s.h - s.krtkovia.length

/** Políčko, o ktorom sa dá s istotou povedať, že je prázdne; vlajky človeka môžu byť zle, preto sa na ne nepozerá. */
export function istePolicko(s: StavKrtka): number | undefined {
  const c = cisla(s.w, s.h, s.krtkovia)
  const urcite = new Set<number>()
  for (;;) {
    const v = uvaz(s.w, s.h, s.krtkovia.length, s.odkryte.map((o, i) => (o ? c[i]! : urcite.has(i) ? -2 : -1)))
    if (v.bezpecne.length > 0) return v.bezpecne[0]
    const nove = v.krtkovia.filter((i) => !urcite.has(i))
    if (nove.length === 0) return undefined
    nove.forEach((i) => urcite.add(i))
  }
}

export function platny(x: unknown): x is StavKrtka {
  const s = x as StavKrtka | null
  if (!s || !Number.isInteger(s.w) || !Number.isInteger(s.h) || s.w < 5 || s.h < 5 || s.w > 20 || s.h > 20) return false
  const n = s.w * s.h
  const ano = (p: unknown) => Array.isArray(p) && p.length === n && p.every((b) => typeof b === 'boolean')
  return Array.isArray(s.krtkovia) && ano(s.odkryte) && ano(s.vlajky) && Number.isInteger(s.pocet) && s.pocet > 0 && s.pocet < n / 2 && Number.isInteger(s.pomoci) && (s.krtkovia.length === 0 ? !s.odkryte.some(Boolean) : s.krtkovia.length === s.pocet && new Set(s.krtkovia).size === s.pocet && s.krtkovia.every((i) => Number.isInteger(i) && i >= 0 && i < n && !s.odkryte[i])) && !hotovo(s)
}
