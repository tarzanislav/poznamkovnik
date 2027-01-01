// SPDX-License-Identifier: MPL-2.0
// Prší, bežné slovenské pravidlá: pridáva sa rovnaká farba alebo hodnota; sedma dáva ďalšiemu dve karty (a dá sa prebiť
// ďalšou sedmou), eso ho zastaví, horník sa dá na čokoľvek a mení farbu. Kto nemá čo dať, ťahá jednu. Vyhrá prvý bez kariet.

import { type Nahoda, zamiesaj } from '../nahoda'
import { BALIK, ESO, farba, hodnota, HORNIK, SEDMA } from '../sedmove/karty'

export interface Stav {
  readonly ruky: readonly (readonly number[])[]
  /** Vrchná karta je posledná. */
  readonly zasoba: readonly number[]
  readonly kopa: readonly number[]
  /** Farba, ktorú treba priznať; po horníkovi iná ako farba vrchnej karty. */
  readonly farba: number
  /** Koľko kariet čaká na toho, kto sedmu neprebije. */
  readonly trest: number
  /** Ďalší stojí, ak nemá eso. */
  readonly stoj: boolean
  readonly naTahu: number
}
export type Tah = { readonly k: number; readonly farba?: number } | 'tahaj'

export function rozdaj(hracov: number, r: Nahoda): Stav {
  const b = zamiesaj(BALIK, r)
  const ruky = Array.from({ length: hracov }, () => b.splice(0, 4))
  // Otočená karta nikoho netrestá; horník by na začiatku nemal komu zmeniť farbu, preto ide dospodu.
  while (hodnota(b.at(-1)!) === HORNIK) b.unshift(b.pop()!)
  const kopa = [b.pop()!]
  return { ruky, zasoba: b, kopa, farba: farba(kopa[0]!), trest: 0, stoj: false, naTahu: 0 }
}

export function smie(s: Stav, k: number): boolean {
  if (s.trest > 0) return hodnota(k) === SEDMA
  if (s.stoj) return hodnota(k) === ESO
  return hodnota(k) === HORNIK || farba(k) === s.farba || hodnota(k) === hodnota(s.kopa.at(-1)!)
}
export const hratelne = (s: Stav): number[] => s.ruky[s.naTahu]!.filter((k) => smie(s, k))
/** Koľko kariet si zoberie, kto nedá kartu; 0 = len stojí. */
export const kolkoBerie = (s: Stav): number => (s.trest > 0 ? s.trest : s.stoj ? 0 : 1)

export function urob(s: Stav, t: Tah, r: Nahoda): Stav {
  const ja = s.naTahu
  const naTahu = (ja + 1) % s.ruky.length
  if (t === 'tahaj') {
    let [zasoba, kopa] = [[...s.zasoba], s.kopa]
    const nove: number[] = []
    for (let i = kolkoBerie(s); i > 0; i--) {
      if (zasoba.length === 0) {
        // Z odložených kariet sa zamieša nová zásoba, vrchná ostane.
        zasoba = zamiesaj(kopa.slice(0, -1), r)
        kopa = kopa.slice(-1)
        if (zasoba.length === 0) break
      }
      nove.push(zasoba.pop()!)
    }
    return { ...s, zasoba, kopa, trest: 0, stoj: false, naTahu, ruky: s.ruky.map((x, i) => (i === ja ? [...x, ...nove] : x)) }
  }
  const h = hodnota(t.k)
  return {
    ...s,
    kopa: [...s.kopa, t.k],
    ruky: s.ruky.map((x, i) => (i === ja ? x.filter((k) => k !== t.k) : x)),
    farba: h === HORNIK ? (t.farba ?? farba(t.k)) : farba(t.k),
    trest: h === SEDMA ? s.trest + 2 : 0,
    stoj: h === ESO,
    naTahu,
  }
}
export const vitaz = (s: Stav): number | undefined => {
  const i = s.ruky.findIndex((x) => x.length === 0)
  return i < 0 ? undefined : i
}

/** Súper vidí len svoje karty a počty ostatných: šetrí horníky, sedmou a esom brzdí toho, kto už skoro vyhráva. */
export function najdiTah(s: Stav, r: Nahoda): Tah {
  const moje = s.ruky[s.naTahu]!
  const mozne = hratelne(s)
  if (mozne.length === 0) return 'tahaj'
  const farieb = (f: number, bez: number) => moje.filter((k) => k !== bez && farba(k) === f && hodnota(k) !== HORNIK).length
  const ohrozeny = s.ruky[(s.naTahu + 1) % s.ruky.length]!.length <= 2
  const cena = (k: number) => {
    const h = hodnota(k)
    if (h === HORNIK) return moje.length <= 2 ? 6 : -6
    return farieb(farba(k), k) * 2 + (h === SEDMA || h === ESO ? (ohrozeny ? 8 : -1) : 0) + r()
  }
  const k = mozne.reduce((a, b) => (cena(b) > cena(a) ? b : a))
  if (hodnota(k) !== HORNIK) return { k }
  return { k, farba: [0, 1, 2, 3].reduce((a, f) => (farieb(f, k) > farieb(a, k) ? f : a)) }
}

export function jeStav(x: unknown, hracov: number): x is Stav {
  const s = x as Stav
  return !!s && Array.isArray(s.ruky) && s.ruky.length === hracov && s.ruky.every(Array.isArray) && Array.isArray(s.zasoba) && Array.isArray(s.kopa) && s.kopa.length > 0 && typeof s.farba === 'number' && typeof s.naTahu === 'number' && typeof s.trest === 'number' && [...s.ruky.flat(), ...s.zasoba, ...s.kopa].sort((a, b) => a - b).join() === BALIK.join()
}
