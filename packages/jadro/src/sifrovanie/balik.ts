// SPDX-License-Identifier: MPL-2.0
//
// Balík kľúča okruhu (0003 §7.1): kľúč a semienko zapečatené pre jedného člena, podpísané hlavným
// účtom a zviazané s hlavou reťaze, pri ktorej sa balili. Nesie aj číslo záznamu, pri ktorom kľúč
// vznikol: podľa neho každý sám zistí, či kľúč nepozná niekto, kto už v rodine nie je.

import {
  type Bajty,
  type BalikKluca,
  balikPlati,
  type CisloOkruhu,
  dekodujBalik,
  type IdHex,
  kodujBalik,
  maPravoNaOkruh,
  rovnakeBajty,
  spoj,
  textBalika,
} from '@poznamkovnik/protokol'
import { idClena, type KluceUctu } from './kluce'
import { ChybaSifry, overPodpis, type ParKlucov, podpis, sha256 } from './primitiva'
import type { Retaz } from './retaz'
import { odpecat, zapecat } from './zapecat'

export interface KlucOkruhu {
  readonly epocha: number
  readonly kluc: Bajty
  /** Číslo záznamu reťaze, ktorý bol hlavou, keď kľúč vznikol. Kto prišiel o právo neskôr, kľúč pozná. */
  readonly n: number
}

/**
 * Je kľúč podstrčený? `vymena` je posledný záznam, po ktorom bolo treba okruhu vymeniť kľúč. Kľúče vznikajú po
 * jednom a každá epocha neskôr než predošlá. Ak teda mám kľúč, ktorý vznikol až po tom zázname, žiadny starší
 * nemôže mať vyššiu epochu: pripravil si ho vopred niekto, kto bol vtedy hlavným účtom a už ním nie je.
 */
export const jePodstrceny = (kluce: readonly KlucOkruhu[], k: Pick<KlucOkruhu, 'epocha' | 'n'>, vymena: number): boolean =>
  k.n < vymena && kluce.some((x) => x.n >= vymena && x.epocha < k.epocha)

/** Podpísaný odtlačok kryje kľúč aj semienko, aby sa ani jedno nedalo podvrhnúť samostatne. */
const odtlacok = (kluc: Uint8Array, semienko: Uint8Array): Bajty => sha256(kluc, semienko)

export function vyrobBalik(
  retaz: Pick<Retaz, 'priestor' | 'n' | 'hlava'>,
  okruh: CisloOkruhu,
  k: { readonly epocha: number; readonly kluc: Uint8Array; readonly n: number },
  semienko: Uint8Array,
  prijemca: { readonly id: IdHex; readonly ucetKxPk: Uint8Array },
  identita: ParKlucov,
): Bajty {
  const b: BalikKluca = {
    okruh,
    epocha: k.epocha,
    n: retaz.n,
    hlava: retaz.hlava,
    vznik: k.n,
    odtlacokKluca: odtlacok(k.kluc, semienko),
    prijemca: prijemca.id,
    podpisal: identita.verejny,
  }
  const text = textBalika(retaz.priestor, b)
  return kodujBalik(b, podpis(identita.tajny, text), zapecat(prijemca.ucetKxPk, spoj(k.kluc, semienko), text))
}

export interface OtvorenyBalik extends BalikKluca {
  readonly kluc: Bajty
  readonly semienko: Bajty
}

/** Overí podpis a otvorí balík určený mne. Či podpisujúci smel, posudzuje `posudBalik`. */
export function otvorBalik(priestor: IdHex, bajty: Uint8Array, ucet: KluceUctu): OtvorenyBalik {
  const b = dekodujBalik(bajty)
  const text = textBalika(priestor, b)
  if (b.prijemca !== ucet.idClena || !overPodpis(b.podpisal, text, b.podpis)) throw new ChybaSifry('neplatný balík kľúča')
  const obsah = odpecat(ucet.kx, b.zapecatene, text)
  if (obsah.length !== 64) throw new ChybaSifry('neplatný balík kľúča')
  const kluc = obsah.slice(0, 32)
  const semienko = obsah.slice(32)
  if (!rovnakeBajty(odtlacok(kluc, semienko), b.odtlacokKluca)) throw new ChybaSifry('neplatný balík kľúča')
  return { ...b, kluc, semienko }
}

export type PosudokBalika =
  | 'dobry'
  /** Balík sa odvoláva na záznam reťaze, ktorý ešte nepoznám; treba dočítať reťaz. */
  | 'treba_retaz'
  | 'zly'

/**
 * Smel podpisujúci tento kľúč rozdávať a dá sa mu ešte veriť? Dobrý balík sa prevezme na čítanie;
 * či sa ním smie aj šifrovať, rozhoduje vek kľúča (`StavRodiny.klucNaSifrovanie`), nie balík.
 */
export function posudBalik(retaz: Retaz, b: BalikKluca): PosudokBalika {
  if (b.n > retaz.n) return 'treba_retaz'
  const vtedy = retaz.stavPo(b.n)
  if (vtedy === undefined || !rovnakeBajty(vtedy.hlava, b.hlava)) return 'zly'
  if (vtedy.clenovia.get(idClena(b.podpisal))?.rola !== 'hlavny') return 'zly'
  const prijemca = retaz.clen(b.prijemca)
  if (prijemca === undefined || !maPravoNaOkruh(prijemca.rola, b.okruh)) return 'zly'
  return balikPlati(retaz.stav, b) ? 'dobry' : 'zly'
}
