// SPDX-License-Identifier: MPL-2.0
// Sedma: kto začne, určí hodnotu. Kôpku berie ten, kto dal naposledy rovnakú hodnotu alebo sedmu. Keď sa kolo obíde, môže
// ten, kto začínal, prebiť ďalej, alebo kôpku nechať. Esá a desiatky sú po 10 bodov, posledná kôpka 10, spolu 90.
// Hrajú dvaja alebo štyria; štyria sú dva páry, spoluhráč sedí oproti.

import { type Nahoda, zamiesaj } from '../nahoda'
import { BALIK, DESIATKA, ESO, hodnota, SEDMA } from '../sedmove/karty'

export interface Stav {
  readonly ruky: readonly (readonly number[])[]
  readonly zasoba: readonly number[]
  readonly kopa: readonly { readonly k: number; readonly kto: number }[]
  /** Kto kôpku začal a kto ju teraz drží. */
  readonly zacal: number
  readonly drzi: number
  readonly naTahu: number
  /** Zobraté karty každého páru (pri dvoch každého hráča). */
  readonly zobrate: readonly (readonly number[])[]
  /** Kto vzal poslednú kôpku, keď je už koniec. */
  readonly posledna?: number
}
export type Tah = number | 'nechaj'

export const par = (i: number): number => i % 2
const body10 = (k: number) => hodnota(k) === ESO || hodnota(k) === DESIATKA
export const body = (s: Stav, p: number): number => s.zobrate[p]!.filter(body10).length * 10 + (s.posledna !== undefined && par(s.posledna) === p ? 10 : 0)

export function rozdaj(hracov: 2 | 4, r: Nahoda): Stav {
  const b = zamiesaj(BALIK, r)
  return { ruky: Array.from({ length: hracov }, () => b.splice(0, 4)), zasoba: b, kopa: [], zacal: 0, drzi: 0, naTahu: 0, zobrate: [[], []] }
}
const bije = (s: Stav, k: number) => hodnota(k) === SEDMA || hodnota(k) === hodnota(s.kopa[0]!.k)
/** Kolo sa obišlo a ten, kto začínal, sa rozhoduje, či prebije. */
export const rozhodujeSa = (s: Stav): boolean => s.kopa.length > 0 && s.kopa.length % s.ruky.length === 0
export const smie = (s: Stav, k: number): boolean => !rozhodujeSa(s) || bije(s, k)
export const hratelne = (s: Stav): number[] => s.ruky[s.naTahu]!.filter((k) => smie(s, k))

/** Kôpka ide víťazovi a všetci si dobrú karty do štyroch. */
function zober(s: Stav): Stav {
  const p = par(s.drzi)
  const zasoba = [...s.zasoba]
  const ruky = s.ruky.map((x) => [...x])
  while (zasoba.length > 0 && ruky.some((x) => x.length < 4)) for (let i = 0; i < ruky.length; i++) if (zasoba.length > 0 && ruky[(s.drzi + i) % ruky.length]!.length < 4) ruky[(s.drzi + i) % ruky.length]!.push(zasoba.pop()!)
  return {
    ruky, zasoba, kopa: [], zacal: s.drzi, drzi: s.drzi, naTahu: s.drzi,
    zobrate: s.zobrate.map((z, i) => (i === p ? [...z, ...s.kopa.map((x) => x.k)] : z)),
    ...(ruky.every((x) => x.length === 0) ? { posledna: s.drzi } : {}),
  }
}
/** Skončila sa kôpka? Áno, keď sa obišla a začínajúci ju drží sám alebo jeho spoluhráč, alebo nemá čím prebiť. */
export const kopaHotova = (s: Stav): boolean => rozhodujeSa(s) && (par(s.drzi) === par(s.zacal) || hratelne(s).length === 0)

/** Po ťahu; hotovú kôpku treba ešte odniesť cez `odnes`, aby ju bolo na stole vidno. */
export function urob(s: Stav, t: Tah): Stav {
  if (t === 'nechaj') return zober(s)
  const ja = s.naTahu
  return { ...s, ruky: s.ruky.map((x, i) => (i === ja ? x.filter((k) => k !== t) : x)), drzi: s.kopa.length === 0 || bije(s, t) ? ja : s.drzi, kopa: [...s.kopa, { k: t, kto: ja }], naTahu: (ja + 1) % s.ruky.length }
}
export const odnes = (s: Stav): Stav => zober(s)
export const koniec = (s: Stav): boolean => s.posledna !== undefined

/** Súper si pamätá len to, čo vidí: svoje karty a kôpku na stole. */
export function najdiTah(s: Stav, r: Nahoda): Tah {
  const ja = s.naTahu
  const moje = s.ruky[ja]!
  const pocet = (k: number) => moje.filter((x) => hodnota(x) === hodnota(k)).length
  /** Čo ma karta stojí, keď ju stratím. */
  const cena = (k: number) => (hodnota(k) === SEDMA ? 7 : body10(k) ? 10 : pocet(k) > 1 ? 2.5 : 0) + r() * 0.8
  const najlacnejsia = (z: readonly number[]) => z.reduce((a, b) => (cena(b) < cena(a) ? b : a))
  const naStole = s.kopa.filter((x) => body10(x.k)).length * 10
  if (s.kopa.length === 0) {
    // Začína sa hodnotou, ktorej mám viac, aby sa dalo prebiť; desiatka a eso len s krytím.
    const krytie = moje.filter((x) => hodnota(x) === SEDMA).length
    const vhod = (k: number) => (hodnota(k) === SEDMA ? -6 : body10(k) ? (pocet(k) + krytie > 2 ? 3 : -9) : pocet(k) * 3) + r()
    return moje.reduce((a, b) => (vhod(b) > vhod(a) ? b : a))
  }
  const bijuce = hratelne(s).filter((k) => bije(s, k))
  if (rozhodujeSa(s)) return naStole > 0 || (s.zasoba.length === 0 && bijuce.some((k) => !body10(k))) ? najlacnejsia(bijuce) : 'nechaj'
  const nase = par(s.drzi) === par(ja)
  const poslednyVKole = s.kopa.length % s.ruky.length === s.ruky.length - 1
  if (nase) {
    // Spoluhráč kôpku drží: pridať body, ak za mnou už nik nie je, inak čo najlacnejšie.
    const bodove = moje.filter((k) => body10(k) && !bije(s, k))
    return poslednyVKole && bodove.length > 0 ? bodove[0]! : najlacnejsia(moje)
  }
  const oplatiSa = naStole > 0 || body10(s.kopa[0]!.k)
  if (bijuce.length > 0 && (oplatiSa || (hodnota(bijuce[0]!) !== SEDMA && r() < 0.6))) return bijuce.reduce((a, b) => (hodnota(a) === SEDMA && hodnota(b) !== SEDMA ? b : a))
  const ostatne = moje.filter((k) => !bije(s, k))
  return najlacnejsia(ostatne.length > 0 ? ostatne : moje)
}

export function jeStav(x: unknown, hracov: number): x is Stav {
  const s = x as Stav
  return !!s && Array.isArray(s.ruky) && s.ruky.length === hracov && s.ruky.every(Array.isArray) && Array.isArray(s.zasoba) && Array.isArray(s.kopa) && Array.isArray(s.zobrate) && s.zobrate.length === 2 && s.zobrate.every(Array.isArray) && typeof s.naTahu === 'number' && [...s.ruky.flat(), ...s.zasoba, ...s.kopa.map((y) => y?.k), ...s.zobrate.flat()].sort((a, b) => a - b).join() === BALIK.join()
}
