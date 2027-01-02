// SPDX-License-Identifier: MPL-2.0
// Pavúk: dva balíčky, desať stĺpcov, osem radov od kráľa po eso. Pri jednej a dvoch farbách sa farby opakujú.

import { farba, hodnota, KRIZE, PIKY, SRDCIA } from '../karty/karty'
import { type Kopa, odkry, type Pravidla, type Presun, presun, type StavKariet, vrch } from '../karty/pasians'
import { type Nahoda, zamiesaj } from '../nahoda'

export const [ZASOBA, CIEL, STOL] = [0, 1, 9] as const
const STLPCOV = 10
const FARBY: Readonly<Record<string, readonly number[]>> = { jedna: [PIKY], dve: [PIKY, SRDCIA], styri: [PIKY, SRDCIA, KRIZE, 1] }

/** Rad rovnakej farby nadol od karty `od` až po vrch stĺpca. */
export function jeRad(k: readonly number[], od: number): boolean {
  for (let i = od + 1; i < k.length; i++) if (hodnota(k[i]!) !== hodnota(k[i - 1]!) - 1 || farba(k[i]!) !== farba(k[i - 1]!)) return false
  return true
}
const zaciatokRadu = (k: Kopa): number => {
  let i = k.karty.length - 1
  while (i > k.rubom && jeRad(k.karty, i - 1)) i--
  return i
}

function smiePolozit(s: StavKariet, { z, od, na }: Presun): boolean {
  const [karta, ciel] = [s.kopy[z]!.karty[od]!, s.kopy[na]!]
  if (ciel.druh !== 'stol') return false
  const horna = vrch(ciel)
  return horna === undefined || hodnota(horna) === hodnota(karta) + 1
}

/** Celý rad od kráľa po eso sa odloží na prvý prázdny cieľ. */
function odloz(s: StavKariet): StavKariet {
  for (let z = STOL; z < STOL + STLPCOV; z++) {
    const k = s.kopy[z]!
    const od = k.karty.length - 13
    if (od < k.rubom || hodnota(k.karty[od]!) !== 12 || !jeRad(k.karty, od)) continue
    const na = s.kopy.findIndex((c) => c.druh === 'ciel' && c.karty.length === 0)
    return odloz(odkry({ ...presun(s, { z, od, na }), tahy: s.tahy }))
  }
  return s
}
const poPresune = (s: StavKariet) => odloz(odkry(s))

function zoZasoby(s: StavKariet): StavKariet | undefined {
  const zasoba = s.kopy[ZASOBA]!.karty
  if (zasoba.length === 0 || s.kopy.some((k) => k.druh === 'stol' && k.karty.length === 0)) return undefined
  const nove = zasoba.slice(-STLPCOV)
  return poPresune({ ...s, tahy: s.tahy + 1, kopy: s.kopy.map((k, i) => (i === ZASOBA ? { ...k, karty: zasoba.slice(0, -STLPCOV), rubom: zasoba.length - STLPCOV } : k.druh === 'stol' ? { ...k, karty: [...k.karty, nove[i - STOL]!] } : k)) })
}

/** Ako dobre stôl vyzerá: dlhé rady jednej farby, odkryté karty a prázdne stĺpce. */
function cena(s: StavKariet): number {
  let c = 0
  for (const k of s.kopy) {
    if (k.druh === 'ciel') c += k.karty.length > 0 ? 400 : 0
    if (k.druh !== 'stol') continue
    if (k.karty.length === 0) c += 10
    c -= k.rubom * 10 + (k.rubom > 0 ? 10 : 0)
    for (let i = k.rubom + 1; i < k.karty.length; i++) if (hodnota(k.karty[i]!) === hodnota(k.karty[i - 1]!) - 1) c += farba(k.karty[i]!) === farba(k.karty[i - 1]!) ? 8 : 1
  }
  return c
}

function mozne(s: StavKariet): Presun[] {
  const von: Presun[] = []
  for (let z = STOL; z < STOL + STLPCOV; z++) {
    const k = s.kopy[z]!
    if (k.karty.length === 0) continue
    let prazdny = false
    for (let od = zaciatokRadu(k); od < k.karty.length; od++) {
      for (let na = STOL; na < STOL + STLPCOV; na++) {
        const jePrazdny = s.kopy[na]!.karty.length === 0
        if (na === z || (jePrazdny && (od === 0 || prazdny)) || !smiePolozit(s, { z, od, na })) continue
        prazdny ||= jePrazdny
        von.push({ z, od, na })
      }
      prazdny = false
    }
  }
  return von
}

const odtlacok = (s: StavKariet) => s.kopy.map((k) => k.karty.join()).join('|')
/** Nájdená cesta: na ktorom stole aký ťah. Bez nej by rada chodila dookola. */
const cesta = new Map<string, Presun | 'zasoba'>()

/** Pozrie sa pár ťahov dopredu a vedie po ceste, na konci ktorej bude stôl najkrajší. */
function rada(s: StavKariet): Presun | 'zasoba' | undefined {
  interface Uzol { readonly s: StavKariet; readonly c: number; readonly cesta: readonly (readonly [string, Presun])[] }
  const teraz = cena(s)
  let naj: Uzol | undefined
  const istota = cesta.get(odtlacok(s))
  if (istota) return istota
  let luc: Uzol[] = [{ s, c: teraz, cesta: [] }]
  const videne = new Set<string>()
  for (let i = 0; i < 5; i++) {
    const dalsie: Uzol[] = []
    for (const u of luc) {
      for (const t of mozne(u.s)) {
        const n = poPresune(presun(u.s, t))
        const o = odtlacok(n)
        if (videne.has(o)) continue
        videne.add(o)
        dalsie.push({ s: n, c: cena(n) - i * 0.4, cesta: [...u.cesta, [odtlacok(u.s), t]] })
      }
    }
    luc = dalsie.sort((a, b) => b.c - a.c).slice(0, 10)
    const prvy = luc[0]
    if (prvy && prvy.c > teraz + 0.5 && (!naj || prvy.c > naj.c)) naj = prvy
  }
  if (naj) {
    cesta.clear()
    for (const [o, t] of naj.cesta) cesta.set(o, t)
    return naj.cesta[0]![1]
  }
  if (s.kopy[ZASOBA]!.karty.length === 0) return undefined
  // Pred pridaním kariet treba zaplniť prázdne stĺpce; až potom sa pridáva, inak by sa zapĺňalo dookola.
  cesta.clear()
  let x = s
  while (!zoZasoby(x)) {
    const na = x.kopy.findIndex((k) => k.druh === 'stol' && k.karty.length === 0)
    const z = x.kopy.reduce((n, k, i) => (k.druh === 'stol' && k.karty.length > 1 && (n < 0 || k.karty.length > x.kopy[n]!.karty.length) ? i : n), -1)
    if (na < 0 || z < 0) return undefined
    const t = { z, od: x.kopy[z]!.karty.length - 1, na }
    cesta.set(odtlacok(x), t)
    x = poPresune(presun(x, t))
  }
  cesta.set(odtlacok(x), 'zasoba')
  return cesta.get(odtlacok(s))
}

export const PAVUK: Pravidla = {
  zaciatokCiela: 'K',
  stlpcov: STLPCOV,
  miesta: [
    { stlpec: 9, rad: 0 },
    ...Array.from({ length: 8 }, (_, i) => ({ stlpec: i * 0.94, rad: 0 as const })),
    ...Array.from({ length: STLPCOV }, (_, i) => ({ stlpec: i, rad: 1 as const, vejar: 'dole' as const })),
  ],
  rozdaj(r: Nahoda, v) {
    const farby = FARBY[v['farby'] ?? 'jedna'] ?? [PIKY]
    // Osem sád po trinásť; kópia v čísle karty drží rovnaké karty od seba.
    const karty = zamiesaj(Array.from({ length: 104 }, (_, i) => Math.floor(i / 13) * 52 + farby[Math.floor(i / 13) % farby.length]! * 13 + (i % 13)), r)
    const stlpce = Array.from({ length: STLPCOV }, (_, i): Kopa => {
      const n = i < 4 ? 6 : 5
      return { druh: 'stol', karty: karty.splice(0, n), rubom: n - 1 }
    })
    return { tahy: 0, kopy: [{ druh: 'zasoba', karty, rubom: karty.length }, ...Array.from({ length: 8 }, (): Kopa => ({ druh: 'ciel', karty: [], rubom: 0 })), ...stlpce] }
  },
  smieVziat: (s, z, od) => s.kopy[z]!.druh === 'stol' && od >= s.kopy[z]!.rubom && od < s.kopy[z]!.karty.length && jeRad(s.kopy[z]!.karty, od),
  smiePolozit,
  poPresune,
  zoZasoby,
  rada,
  vyhra: (s) => s.kopy.every((k) => k.druh === 'ciel' || k.karty.length === 0),
}
