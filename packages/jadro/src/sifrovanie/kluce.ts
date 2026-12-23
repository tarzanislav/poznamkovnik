// SPDX-License-Identifier: MPL-2.0
//
// Čo sa odvodzuje z koreňa účtu a zo semienka okruhu (0003 §3, 0001 §3 zásada 6).
// Všetky reťazce účelu sú nemenné: ich zmena znamená iné kľúče a iné Id.

import {
  type Bajty,
  type IdHex,
  naHex,
  vstupIdClena,
  vstupIdSukromneho,
  vstupIdZariadenia,
  Zapisovac,
  textNaBajty,
} from '@poznamkovnik/protokol'
import { hkdf, hmac, nahodne, type ParKlucov, parDohody, parPodpisu, sha256 } from './primitiva'

export const prvych16 = (bajty: Uint8Array): IdHex => naHex(bajty.subarray(0, 16))

export const idSukromnehoPriestoru = (identitaPk: Uint8Array): IdHex => prvych16(sha256(vstupIdSukromneho(identitaPk)))
export const idClena = (identitaPk: Uint8Array): IdHex => prvych16(sha256(vstupIdClena(identitaPk)))
export const idZariadenia = (zarPodpisPk: Uint8Array): IdHex => prvych16(sha256(vstupIdZariadenia(zarPodpisPk)))

/** Kľúč a semienko okruhu; pri okruhoch rodiny sú náhodné, pri súkromnom priestore odvodené z koreňa. */
export interface KluceUctu {
  readonly koren: Bajty
  readonly identita: ParKlucov
  readonly kx: ParKlucov
  readonly idClena: IdHex
  readonly sukromny: {
    readonly id: IdHex
    /** Kľúč epochy 0; súkromný priestor inú epochu nemá. */
    readonly kluc: Bajty
    readonly semienko: Bajty
  }
}

export function kluceUctu(koren: Uint8Array): KluceUctu {
  if (koren.length !== 32) throw new RangeError('koreň má mať 32 bajtov')
  const identita = parPodpisu(hkdf(koren, 'pn1-identita'))
  return {
    koren: Uint8Array.from(koren),
    identita,
    kx: parDohody(hkdf(koren, 'pn1-kx')),
    idClena: idClena(identita.verejny),
    sukromny: {
      id: idSukromnehoPriestoru(identita.verejny),
      kluc: hkdf(koren, 'pn1-sukromny-0'),
      semienko: hkdf(koren, 'pn1-semienko'),
    },
  }
}

export interface KluceZariadenia {
  readonly podpis: ParKlucov
  readonly kx: ParKlucov
  readonly id: IdHex
}

export function kluceZariadenia(podpisTajny: Uint8Array, kxTajny: Uint8Array): KluceZariadenia {
  const podpis = parPodpisu(podpisTajny)
  return { podpis, kx: parDohody(kxTajny), id: idZariadenia(podpis.verejny) }
}

export const noveKluceZariadenia = (): KluceZariadenia => kluceZariadenia(nahodne(32), nahodne(32))

/** Id dokumentu, ktorý má byť v okruhu jediný: rovnaké na každom zariadení, aj offline. */
export function idDokumentu(semienko: Uint8Array, druh: string, rozlisenie = '', vydanie = 0): IdHex {
  const text = new Zapisovac()
    .ucel('pn1-dok')
    .premenne(textNaBajty(druh))
    .premenne(textNaBajty(rozlisenie))
    .u32(vydanie)
    .hotovo()
  return prvych16(hmac(semienko, text))
}

/** Id dokumentu bez významu; náhodné, aby server z neho nevyčítal ani čas vzniku. */
/**
 * Id, pod ktorým pokračuje dokument, ktorý server natrvalo odmieta. Každé zariadenie vypočíta to isté, takže
 * z jednej poznámky nevzniknú dve.
 */
export const idPokracovania = (dok: IdHex): IdHex => prvych16(sha256(textNaBajty(`pn1-pokracovanie|${dok}`)))

export const nahodneIdDokumentu = (): IdHex => naHex(nahodne(16))
