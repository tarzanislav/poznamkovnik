// SPDX-License-Identifier: MPL-2.0
//
// Balík kľúča okruhu (0003 §7.1): kľúč a semienko zapečatené pre jedného člena, podpísané hlavným
// účtom a zviazané s hlavou reťaze, pri ktorej vznikli.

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
  /** Hlava reťaze, pri ktorej kľúč vznikol; podľa nej hlavný účet spozná nedokončenú výmenu. */
  readonly n: number
}

/** Podpísaný odtlačok kryje kľúč aj semienko, aby sa ani jedno nedalo podvrhnúť samostatne. */
const odtlacok = (kluc: Uint8Array, semienko: Uint8Array): Bajty => sha256(kluc, semienko)

export function vyrobBalik(
  retaz: Pick<Retaz, 'priestor' | 'n' | 'hlava'>,
  okruh: CisloOkruhu,
  epocha: number,
  kluc: Uint8Array,
  semienko: Uint8Array,
  prijemca: { readonly id: IdHex; readonly ucetKxPk: Uint8Array },
  identita: ParKlucov,
): Bajty {
  const b: BalikKluca = {
    okruh,
    epocha,
    n: retaz.n,
    hlava: retaz.hlava,
    odtlacokKluca: odtlacok(kluc, semienko),
    prijemca: prijemca.id,
    podpisal: identita.verejny,
  }
  const text = textBalika(retaz.priestor, b)
  return kodujBalik(b, podpis(identita.tajny, text), zapecat(prijemca.ucetKxPk, spoj(kluc, semienko), text))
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
 * Smie podpisujúci tento kľúč rozdávať a nie je balík zastaraný?
 *
 * `novaNajvyssia`: podľa tohto balíka by som odteraz šifroval. Vtedy nesmie vzniknúť pred posledným
 * odobratím člena alebo znížením roly, inak by kľúč poznal aj ten, kto už odišiel. Balík staršej
 * epochy slúži len na čítanie starých obálok; ten smie byť starší, ak ho podpísal účet, ktorý je
 * hlavný aj teraz.
 */
export function posudBalik(retaz: Retaz, b: BalikKluca, novaNajvyssia: boolean): PosudokBalika {
  if (b.n > retaz.n) return 'treba_retaz'
  const vtedy = retaz.stavPo(b.n)
  if (vtedy === undefined || !rovnakeBajty(vtedy.hlava, b.hlava)) return 'zly'
  const kto = idClena(b.podpisal)
  if (vtedy.clenovia.get(kto)?.rola !== 'hlavny') return 'zly'
  const prijemca = retaz.clen(b.prijemca)
  if (prijemca === undefined || !maPravoNaOkruh(prijemca.rola, b.okruh)) return 'zly'
  if (!balikPlati(retaz.stav, b)) return 'zly'
  return !novaNajvyssia || b.n >= retaz.stav.vymena[b.okruh] ? 'dobry' : 'zly'
}
