// SPDX-License-Identifier: MPL-2.0
// Potrubie: záhrada, generátor a úvaha ako čisté funkcie. Dielik je štvorica ramien v bitoch: 1 hore, 2 vpravo, 4 dole,
// 8 vľavo. Riešenie je strom cez všetky políčka. Generátor ho upravuje, kým ho celé neurčí samotná úvaha; tým je riešenie
// jediné a netreba skúšať naslepo.

import { cele, type Nahoda, zamiesaj } from '../nahoda'

export const VELKOSTI = { mala: { a: 5, b: 6 }, stredna: { a: 6, b: 7 }, velka: { a: 6, b: 9 } } as const
export type VelkostPotrubia = keyof typeof VELKOSTI

export interface StavPotrubia {
  readonly w: number
  readonly h: number
  /** Políčko so studňou. */
  readonly zdroj: number
  readonly riesenie: readonly number[]
  readonly teraz: readonly number[]
  /** Dieliky, ktoré otočila Pomoc; držia pevne. */
  readonly pevne: readonly number[]
  readonly pomoci: number
}

export const otoc = (d: number, kolko = 1): number => {
  const k = ((kolko % 4) + 4) % 4
  return ((d << k) | (d >> (4 - k))) & 15
}
export const ramien = (d: number): number => (d & 1) + ((d >> 1) & 1) + ((d >> 2) & 1) + ((d >> 3) & 1)
/** Rôzne otočenia dielika; rovný má dve, ostatné štyri. */
const OTOCENIA: readonly (readonly number[])[] = Array.from({ length: 16 }, (_, d) => [...new Set([0, 1, 2, 3].map((k) => otoc(d, k)))])

/** Sused v smere 0 hore, 1 vpravo, 2 dole, 3 vľavo; mimo záhrady -1. */
export function sused(w: number, h: number, i: number, smer: number): number {
  const [x, y] = [i % w, Math.floor(i / w)]
  if (smer === 0) return y > 0 ? i - w : -1
  if (smer === 1) return x < w - 1 ? i + 1 : -1
  if (smer === 2) return y < h - 1 ? i + w : -1
  return x > 0 ? i - 1 : -1
}

export interface Voda {
  /** Ako ďaleko je políčko od studne po potrubí; bez vody -1. */
  readonly hlbka: readonly number[]
  /** Ktorým ramenom voda pritiekla; studňa a suché políčka -1. */
  readonly odkial: readonly number[]
  readonly kolko: number
}
/** Kam dotečie voda: cez ramená, ktoré na seba nadväzujú. */
export function zaplav(w: number, h: number, dieliky: readonly number[], zdroj: number): Voda {
  const hlbka = Array<number>(w * h).fill(-1)
  const odkial = Array<number>(w * h).fill(-1)
  hlbka[zdroj] = 0
  const caka = [zdroj]
  for (let k = 0; k < caka.length; k++) {
    const i = caka[k]!
    for (let s = 0; s < 4; s++) {
      if (!(dieliky[i]! & (1 << s))) continue
      const j = sused(w, h, i, s)
      const naproti = (s + 2) % 4
      if (j < 0 || hlbka[j]! >= 0 || !(dieliky[j]! & (1 << naproti))) continue
      hlbka[j] = hlbka[i]! + 1
      odkial[j] = naproti
      caka.push(j)
    }
  }
  return { hlbka, odkial, kolko: caka.length }
}

/** Nadväzuje rameno na suseda? Nenadväzujúcim s vodou kvapká. */
export const nadvazuje = (w: number, h: number, dieliky: readonly number[], i: number, smer: number): boolean => {
  const j = sused(w, h, i, smer)
  return j >= 0 && (dieliky[j]! & (1 << ((smer + 2) % 4))) !== 0
}

/** Koľko otočení ešte prichádza do úvahy na každom políčku, keď sa použije len istá úvaha. */
export function uvaz(w: number, h: number, dieliky: readonly number[]): readonly (readonly number[])[] {
  const n = w * h
  const mozne = dieliky.map((d) => OTOCENIA[d]!)
  const rodic = Array.from({ length: n }, (_, i) => i)
  const koren = (i: number): number => {
    while (rodic[i] !== i) i = rodic[i] = rodic[rodic[i]!]!
    return i
  }
  /** Hrana: 1 určite je, 0 určite nie je, -1 nevedno; kľúč je políčko a smer 1 alebo 2. */
  const hrana = new Int8Array(n * 4).fill(-1)
  const urci = (i: number, s: number, je: 0 | 1): boolean => {
    if (hrana[i * 4 + s] !== -1) return false
    hrana[i * 4 + s] = je
    const j = sused(w, h, i, s)
    if (j >= 0) {
      hrana[j * 4 + ((s + 2) % 4)] = je
      if (je) rodic[koren(i)] = koren(j)
    }
    return true
  }
  for (let i = 0; i < n; i++) for (let s = 0; s < 4; s++) if (sused(w, h, i, s) < 0) urci(i, s, 0)
  for (let zmena = true; zmena; ) {
    zmena = false
    for (let i = 0; i < n; i++) {
      const m = mozne[i]!
      const ostalo = m.filter((d) => [0, 1, 2, 3].every((s) => hrana[i * 4 + s] === -1 || hrana[i * 4 + s] === ((d >> s) & 1)))
      if (ostalo.length === 0) return dieliky.map(() => [])
      if (ostalo.length < m.length) {
        mozne[i] = ostalo
        zmena = true
      }
      const vsetky = ostalo.reduce((a, d) => a & d, 15)
      const niektore = ostalo.reduce((a, d) => a | d, 0)
      for (let s = 0; s < 4; s++) {
        if (vsetky & (1 << s)) zmena = urci(i, s, 1) || zmena
        else if (!(niektore & (1 << s))) zmena = urci(i, s, 0) || zmena
        else if (hrana[i * 4 + s] === -1) {
          const j = sused(w, h, i, s)
          // Dva spojené kusy sa nesmú spojiť ešte raz, vznikol by kruh.
          if (koren(i) === koren(j)) zmena = urci(i, s, 0) || zmena
          // Dva konce oproti sebe by nikdy nedostali vodu.
          else if (ramien(dieliky[i]!) === 1 && ramien(dieliky[j]!) === 1 && n > 2) zmena = urci(i, s, 0) || zmena
        }
      }
    }
  }
  return mozne
}

/** Presný počet riešení do `strop`; pomalší dôkaz pre testy. */
export function pocetRieseni(w: number, h: number, dieliky: readonly number[], strop = 2): number {
  const n = w * h
  const polozene = Array<number>(n).fill(0)
  let kolko = 0
  const skus = (i: number): void => {
    if (kolko >= strop) return
    if (i === n) {
      if (zaplav(w, h, polozene, 0).kolko === n) kolko++
      return
    }
    for (const d of OTOCENIA[dieliky[i]!]!) {
      const [hore, vlavo] = [sused(w, h, i, 0), sused(w, h, i, 3)]
      if (((d & 1) !== 0) !== (hore >= 0 && (polozene[hore]! & 4) !== 0)) continue
      if (((d & 8) !== 0) !== (vlavo >= 0 && (polozene[vlavo]! & 2) !== 0)) continue
      if ((d & 2 && sused(w, h, i, 1) < 0) || (d & 4 && sused(w, h, i, 2) < 0)) continue
      polozene[i] = d
      skus(i + 1)
    }
    polozene[i] = 0
  }
  skus(0)
  return kolko
}

/** Náhodný strom cez celú záhradu, bez krížových dielikov. */
function strom(w: number, h: number, r: Nahoda): number[] {
  for (;;) {
    const d = Array<number>(w * h).fill(0)
    const zive = [cele(w * h, r)]
    const je = new Set(zive)
    while (zive.length > 0) {
      // Raz od konca, raz odkiaľkoľvek: dlhé rúry aj veľa odbočiek.
      const k = r() < 0.55 ? zive.length - 1 : cele(zive.length, r)
      const i = zive[k]!
      const s = ramien(d[i]!) >= 3 ? undefined : zamiesaj([0, 1, 2, 3], r).find((x) => sused(w, h, i, x) >= 0 && !je.has(sused(w, h, i, x)))
      if (s === undefined) {
        zive.splice(k, 1)
        continue
      }
      const j = sused(w, h, i, s)
      d[i]! |= 1 << s
      d[j]! |= 1 << ((s + 2) % 4)
      je.add(j)
      zive.push(j)
    }
    if (je.size === w * h) return d
  }
}

const neiste = (w: number, h: number, d: readonly number[]): readonly number[] => uvaz(w, h, d).flatMap((m, i) => (m.length === 1 ? [] : [i]))

/** Pridá rúru k susedovi a na vzniknutom kruhu inú odoberie; ostane strom. */
function preloz(w: number, h: number, d: readonly number[], i: number, r: Nahoda): number[] | undefined {
  const s = cele(4, r)
  const j = sused(w, h, i, s)
  if (j < 0 || d[i]! & (1 << s) || ramien(d[i]!) >= 3 || ramien(d[j]!) >= 3) return undefined
  const { odkial } = zaplav(w, h, d, i)
  const cesta: (readonly [number, number])[] = []
  for (let k = j; k !== i; k = sused(w, h, k, odkial[k]!)) cesta.push([k, odkial[k]!])
  const [von, smer] = cesta[cele(cesta.length, r)]!
  const nove = [...d]
  const druhy = sused(w, h, von, smer)
  nove[von]! &= ~(1 << smer)
  nove[druhy]! &= ~(1 << ((smer + 2) % 4))
  nove[i]! |= 1 << s
  nove[j]! |= 1 << ((s + 2) % 4)
  return nove
}

/** Strom, ktorého otočenia sú dané jednoznačne. */
export function navrhni(w: number, h: number, r: Nahoda): readonly number[] {
  for (;;) {
    let d = strom(w, h, r)
    let zle = neiste(w, h, d)
    for (let k = 0; k < 500 && zle.length > 0; k++) {
      const nove = preloz(w, h, d, zle[cele(zle.length, r)]!, r)
      if (!nove) continue
      const n = neiste(w, h, nove)
      if (n.length <= zle.length) [d, zle] = [nove, n]
    }
    if (zle.length === 0) return d
  }
}

export function novePotrubie(velkost: VelkostPotrubia, naSirku: boolean, r: Nahoda): StavPotrubia {
  const { a, b } = VELKOSTI[velkost]
  const [w, h] = naSirku ? [b, a] : [a, b]
  const riesenie = navrhni(w, h, r)
  // Studňa je blízko stredu a má aspoň dve rúry.
  const stred = (i: number) => Math.hypot((i % w) - (w - 1) / 2, Math.floor(i / w) - (h - 1) / 2)
  const zdroj = riesenie.map((_, i) => i).filter((i) => ramien(riesenie[i]!) > 1).sort((x, y) => stred(x) - stred(y))[0]!
  const teraz = riesenie.map((d) => {
    const ine = OTOCENIA[d]!.filter((o) => o !== d)
    // Väčšina dielikov je otočená zle, niektorý náhodou sedí.
    return r() < 0.12 ? d : ine[cele(ine.length, r)]!
  })
  return { w, h, zdroj, riesenie, teraz, pevne: [], pomoci: 0 }
}

export const otocDielik = (s: StavPotrubia, i: number, smer: 1 | -1 = 1): StavPotrubia => (s.pevne.includes(i) ? s : { ...s, teraz: s.teraz.with(i, otoc(s.teraz[i]!, smer)) })

export const hotovo = (s: StavPotrubia): boolean => zaplav(s.w, s.h, s.teraz, s.zdroj).kolko === s.w * s.h

/** Zle otočený dielik najbližšie k vode, ktorý má Pomoc otočiť. */
export function kamPomoct(s: StavPotrubia): number | undefined {
  const spravne = zaplav(s.w, s.h, s.riesenie, s.zdroj).hlbka
  return s.teraz.flatMap((d, i) => (d === s.riesenie[i] ? [] : [i])).sort((a, b) => spravne[a]! - spravne[b]!)[0]
}
export const pomoz = (s: StavPotrubia, i: number): StavPotrubia => ({ ...s, teraz: s.teraz.with(i, s.riesenie[i]!), pevne: [...s.pevne, i], pomoci: s.pomoci + 1 })

export function platny(x: unknown): x is StavPotrubia {
  const s = x as StavPotrubia | null
  if (!s || !Number.isInteger(s.w) || !Number.isInteger(s.h) || s.w < 3 || s.h < 3 || s.w > 16 || s.h > 16) return false
  const n = s.w * s.h
  const cislo = (i: unknown, od: number, po: number) => Number.isInteger(i) && (i as number) >= od && (i as number) <= po
  const pole = (p: unknown): p is number[] => Array.isArray(p) && p.length === n && p.every((d) => cislo(d, 1, 15))
  return cislo(s.zdroj, 0, n - 1) && pole(s.riesenie) && pole(s.teraz) && s.teraz.every((d, i) => OTOCENIA[s.riesenie[i]!]!.includes(d)) && Array.isArray(s.pevne) && s.pevne.every((i) => cislo(i, 0, n - 1)) && cislo(s.pomoci, 0, 1e4) && zaplav(s.w, s.h, s.riesenie, s.zdroj).kolko === n && !hotovo(s)
}
