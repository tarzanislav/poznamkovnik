// SPDX-License-Identifier: MPL-2.0
//
// Čo sa odvodzuje z koreňa účtu a zo semienka okruhu (0003 §3, 0001 §3 zásada 6).
// Všetky reťazce účelu sú nemenné: ich zmena znamená iné kľúče a iné Id.

import {
  type Bajty,
  type IdHex,
  naHex,
  type IdentitaPk2,
  vstupIdClena,
  vstupIdSukromneho,
  vstupIdZariadenia,
  vstupOdtlackuIdentity,
  Zapisovac,
  textNaBajty,
} from '@poznamkovnik/protokol'
import { hkdf, hmac, nahodne, type ParKlucov, type ParPodpisu2, parDohody, parPodpisu, parPodpisuPq, parZapuzdrenia, parZPrehliadaca, sha256 } from './primitiva'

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

const tajneUctu = (koren: Uint8Array): { readonly identita: Bajty; readonly kx: Bajty } => {
  if (koren.length !== 32) throw new RangeError('koreň má mať 32 bajtov')
  return { identita: hkdf(koren, 'pn1-identita'), kx: hkdf(koren, 'pn1-kx') }
}

export function kluceUctu(koren: Uint8Array): KluceUctu {
  const tajne = tajneUctu(koren)
  return zlozKluceUctu(koren, parPodpisu(tajne.identita), parDohody(tajne.kx))
}

function zlozKluceUctu(koren: Uint8Array, identita: ParKlucov, kx: ParKlucov): KluceUctu {
  return {
    koren: Uint8Array.from(koren),
    identita,
    kx,
    idClena: idClena(identita.verejny),
    sukromny: {
      id: idSukromnehoPriestoru(identita.verejny),
      kluc: hkdf(koren, 'pn1-sukromny-0'),
      semienko: hkdf(koren, 'pn1-semienko'),
    },
  }
}

/** Čo pri ochrane 2 pribudne ku kľúčom účtu (0026 §2). Id ani kľúče obsahu sa nemenia. */
export interface KluceUctu2 {
  readonly identita: ParPodpisu2
  readonly kx: ParKlucov
  readonly kem: ParKlucov
  readonly odtlacok: Bajty
}

export const odtlacokIdentity = (i: IdentitaPk2): Bajty => sha256(vstupOdtlackuIdentity(i))

const vypocitane = new WeakMap<object, KluceUctu2>()
/** Výpočet trvá na slabom telefóne desiatky milisekúnd, preto sa robí, len keď ho niečo potrebuje, a pre účet raz. */
export function kluceUctu2(ucet: Pick<KluceUctu, 'koren' | 'identita' | 'kx'>): KluceUctu2 {
  const je = vypocitane.get(ucet)
  if (je !== undefined) return je
  const identita = { krivka: ucet.identita, pq: parPodpisuPq(hkdf(ucet.koren, 'pn2-identita')) }
  const nove = {
    identita,
    kx: ucet.kx,
    kem: parZapuzdrenia(hkdf(ucet.koren, 'pn2-kem', undefined, 64)),
    odtlacok: odtlacokIdentity({ krivka: identita.krivka.verejny, pq: identita.pq.verejny }),
  }
  vypocitane.set(ucet, nove)
  return nove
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

/**
 * Kľúče účtu aj zariadenia, ktorých verejné časti spočítal prehliadač; `undefined`, ak to nevie. Kto ich použije,
 * musí ich najprv porovnať s vlastnou kartou a osvedčením (`suVlastne`).
 */
export async function kluceZPrehliadaca(koren: Uint8Array, podpisTajny: Uint8Array, kxTajny: Uint8Array): Promise<{ readonly ucet: KluceUctu; readonly kluce: KluceZariadenia } | undefined> {
  const tajne = tajneUctu(koren)
  const [identita, ucetKx, podpis, kx] = await Promise.all([
    parZPrehliadaca('Ed25519', tajne.identita), parZPrehliadaca('X25519', tajne.kx),
    parZPrehliadaca('Ed25519', podpisTajny), parZPrehliadaca('X25519', kxTajny),
  ])
  if (identita === undefined || ucetKx === undefined || podpis === undefined || kx === undefined) return undefined
  return { ucet: zlozKluceUctu(koren, identita, ucetKx), kluce: { podpis, kx, id: idZariadenia(podpis.verejny) } }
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
