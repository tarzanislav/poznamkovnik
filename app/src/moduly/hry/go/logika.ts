// SPDX-License-Identifier: MPL-2.0
// Pravidlá Go: branie, zákaz samovraždy, zákaz opakovania pozície (ko aj jeho dlhšie podoby), pas a čínske počítanie.
// Čierny je 1, biely 2, prázdny priesečník 0. Ťah je číslo priesečníka po riadkoch, pas je −1.

export type Farba = 1 | 2
export type DoskaGo = Uint8Array
export const PAS = -1
export const KOMI: Readonly<Record<number, number>> = { 9: 5.5, 13: 6.5 }
export const ina = (f: Farba): Farba => (3 - f) as Farba

const SUSEDIA = new Map<number, readonly (readonly number[])[]>()
export function susedia(n: number): readonly (readonly number[])[] {
  let s = SUSEDIA.get(n)
  if (!s) {
    s = Array.from({ length: n * n }, (_, p) => [p >= n ? p - n : -1, p % n > 0 ? p - 1 : -1, p % n < n - 1 ? p + 1 : -1, p < n * (n - 1) ? p + n : -1].filter((q) => q >= 0))
    SUSEDIA.set(n, s)
  }
  return s
}

/** Kamene jednej farby, ktoré sa dotýkajú, a prázdne miesta okolo nich. */
export function skupina(d: DoskaGo, n: number, p: number): { readonly kamene: readonly number[]; readonly volnosti: ReadonlySet<number> } {
  const s = susedia(n)
  const kamene = [p]
  const vidane = new Set(kamene)
  const volnosti = new Set<number>()
  for (const k of kamene)
    for (const q of s[k]!) {
      if (d[q] === 0) volnosti.add(q)
      else if (d[q] === d[p] && !vidane.has(q)) vidane.add(q), kamene.push(q)
    }
  return { kamene, volnosti }
}

/** Položí kameň a vezme skupiny bez voľností; `undefined` = obsadené alebo samovražda. */
export function poloz(d: DoskaGo, n: number, p: number, f: Farba): { readonly doska: DoskaGo; readonly zobrate: readonly number[] } | undefined {
  if (d[p] !== 0) return undefined
  const doska = d.slice()
  doska[p] = f
  const zobrate: number[] = []
  for (const q of susedia(n)[p]!) {
    if (doska[q] !== ina(f)) continue
    const s = skupina(doska, n, q)
    if (s.volnosti.size > 0) continue
    for (const k of s.kamene) doska[k] = 0
    zobrate.push(...s.kamene)
  }
  return zobrate.length === 0 && skupina(doska, n, p).volnosti.size === 0 ? undefined : { doska, zobrate }
}

export interface KamenGo {
  readonly id: number
  readonly pole: number
  readonly f: Farba
  /** Poradie ťahu, v ktorom ho zobrali; −1, keď už je v miske. */
  readonly prec?: number
}
export interface PartiaGo {
  readonly n: number
  readonly tahy: readonly number[]
  readonly doska: DoskaGo
  readonly kamene: readonly KamenGo[]
  readonly naTahu: Farba
  /** Koľko kameňov zobral čierny a koľko biely. */
  readonly zajal: Readonly<Record<Farba, number>>
  readonly pozicie: ReadonlySet<string>
  /** Koľkokrát za sebou sa na konci pasovalo. */
  readonly pasov: number
}
const kluc = (d: DoskaGo) => String.fromCharCode(...d)

export const zaciatok = (n: number): PartiaGo => {
  const doska = new Uint8Array(n * n)
  return { n, tahy: [], doska, kamene: [], naTahu: 1, zajal: { 1: 0, 2: 0 }, pozicie: new Set([kluc(doska)]), pasov: 0 }
}

export type Preco = 'obsadene' | 'samovrazda' | 'opakovanie'
export function precoNie(h: PartiaGo, p: number): Preco | undefined {
  if (h.doska[p] !== 0) return 'obsadene'
  const v = poloz(h.doska, h.n, p, h.naTahu)
  return !v ? 'samovrazda' : h.pozicie.has(kluc(v.doska)) ? 'opakovanie' : undefined
}

export function tahaj(h: PartiaGo, p: number): PartiaGo | undefined {
  const tahy = [...h.tahy, p]
  if (p === PAS) return { ...h, tahy, naTahu: ina(h.naTahu), pasov: h.pasov + 1 }
  if (!Number.isInteger(p) || p < 0 || p >= h.n * h.n) return undefined
  const v = poloz(h.doska, h.n, p, h.naTahu)
  if (!v) return undefined
  const k = kluc(v.doska)
  if (h.pozicie.has(k)) return undefined
  const zob = new Set(v.zobrate)
  return {
    n: h.n, tahy, doska: v.doska, naTahu: ina(h.naTahu), pasov: 0,
    kamene: [...h.kamene.map((x) => (x.prec === undefined && zob.has(x.pole) ? { ...x, prec: tahy.length } : x)), { id: tahy.length, pole: p, f: h.naTahu }],
    zajal: { ...h.zajal, [h.naTahu]: h.zajal[h.naTahu] + zob.size },
    pozicie: new Set(h.pozicie).add(k),
  }
}
export function prehraj(n: number, tahy: readonly number[]): PartiaGo | undefined {
  let h: PartiaGo | undefined = zaciatok(n)
  for (const p of tahy) if (!(h = tahaj(h, p))) return undefined
  return h
}

/** Všetko, čo patrí k ťuknutému kameňu: cez prázdne miesta a kamene tej istej farby, po súperovu stenu. */
export function celok(d: DoskaGo, n: number, p: number): readonly number[] {
  const f = d[p]!
  const s = susedia(n)
  const cesta = [p]
  const vidane = new Set(cesta)
  for (const k of cesta) for (const q of s[k]!) if (!vidane.has(q) && (d[q] === f || d[q] === 0)) vidane.add(q), cesta.push(q)
  return cesta.filter((q) => d[q] === f)
}

export interface Ratanie {
  /** Komu patrí priesečník: 1, 2 alebo 0 (nikomu). */
  readonly pan: Uint8Array
  readonly cierny: number
  /** Aj s komi. */
  readonly biely: number
}
/** Čínske počítanie: vlastné kamene a prázdne miesta, ktoré obkľúčila jedna farba. Mŕtve kamene sa najprv vezmú. */
export function zrataj(d: DoskaGo, n: number, mrtve: ReadonlySet<number>, komi: number): Ratanie {
  const s = susedia(n)
  const pan = d.map((f, p) => (mrtve.has(p) ? 0 : f))
  const cista = pan.slice()
  const vidane = new Uint8Array(n * n)
  for (let p = 0; p < cista.length; p++) {
    if (cista[p] !== 0 || vidane[p]) continue
    const kraj = [p]
    vidane[p] = 1
    let okolo = 0
    for (const k of kraj)
      for (const q of s[k]!) {
        if (cista[q] !== 0) okolo |= cista[q]!
        else if (!vidane[q]) (vidane[q] = 1), kraj.push(q)
      }
    if (okolo === 1 || okolo === 2) for (const k of kraj) pan[k] = okolo
  }
  let [cierny, biely] = [0, komi]
  for (const f of pan) f === 1 ? cierny++ : f === 2 && biely++
  return { pan, cierny, biely }
}
