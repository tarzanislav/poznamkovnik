// SPDX-License-Identifier: MPL-2.0
//
// Zapečatenie tajomstva pre verejný kľúč X25519 príjemcu (0003 §2). Odosielateľa neoveruje;
// kto ho poslal, dokazuje podpis alebo párovací kanál okolo.

import { type Bajty, spoj, textNaBajty } from '@poznamkovnik/protokol'
import {
  ChybaSifry, desifruj, DLZKA_NONCE, DLZKA_ZAPUZDRENIA, DLZKA_ZNACKY, dohoda, hkdf, nahodne, type ParKlucov, parDohody, rozbal, sha256, sifruj, zapuzdri,
} from './primitiva'

const UCEL = 'pn1-pecat'
const DLZKA_PK = 32
export const REZIA_PECATE = DLZKA_PK + DLZKA_NONCE + DLZKA_ZNACKY

export function zapecat(prijemcaPk: Uint8Array, text: Uint8Array, aad: Uint8Array): Bajty {
  const e = parDohody(nahodne(32))
  const kluc = hkdf(dohoda(e.tajny, prijemcaPk), UCEL, spoj(e.verejny, prijemcaPk))
  const nonce = nahodne(DLZKA_NONCE)
  return spoj(e.verejny, nonce, sifruj(kluc, nonce, text, aad))
}

export function odpecat(prijemca: ParKlucov, zapecatene: Uint8Array, aad: Uint8Array): Bajty {
  if (zapecatene.length < REZIA_PECATE) throw new ChybaSifry('obsah sa nedá otvoriť')
  const verejnyE = zapecatene.subarray(0, DLZKA_PK)
  const nonce = zapecatene.subarray(DLZKA_PK, DLZKA_PK + DLZKA_NONCE)
  const kluc = hkdf(dohoda(prijemca.tajny, verejnyE), UCEL, spoj(verejnyE, prijemca.verejny))
  return desifruj(kluc, nonce, zapecatene.subarray(DLZKA_PK + DLZKA_NONCE), aad)
}

// ── Ochrana 2 (0026 §2): kľúč vznikne z dvoch tajomstiev, otvorí ho len ten, kto pozná obe ──

const UCEL2 = 'pn2-pecat'
export const REZIA_PECATE2 = DLZKA_PK + DLZKA_ZAPUZDRENIA + DLZKA_NONCE + DLZKA_ZNACKY

export interface PrijemcaPk {
  readonly kx: Uint8Array
  readonly kem: Uint8Array
}
export interface Prijemca {
  readonly kx: ParKlucov
  readonly kem: ParKlucov
}

/** Soľ viaže kľúč na všetko verejné, čo sa na dohode podieľalo; dĺžky sú pevné, takže spojenie je jednoznačné. */
const klucPecate2 = (sKem: Uint8Array, sKrivka: Uint8Array, e: Uint8Array, ct: Uint8Array, komu: PrijemcaPk): Bajty =>
  hkdf(spoj(sKem, sKrivka), UCEL2, sha256(textNaBajty(UCEL2), e, ct, komu.kx, komu.kem))

export function zapecat2(prijemca: PrijemcaPk, text: Uint8Array, aad: Uint8Array): Bajty {
  const e = parDohody(nahodne(32))
  const { tajomstvo, sifrotext } = zapuzdri(prijemca.kem)
  const kluc = klucPecate2(tajomstvo, dohoda(e.tajny, prijemca.kx), e.verejny, sifrotext, prijemca)
  const nonce = nahodne(DLZKA_NONCE)
  return spoj(e.verejny, sifrotext, nonce, sifruj(kluc, nonce, text, aad))
}

export function odpecat2(prijemca: Prijemca, zapecatene: Uint8Array, aad: Uint8Array): Bajty {
  if (zapecatene.length < REZIA_PECATE2) throw new ChybaSifry('obsah sa nedá otvoriť')
  const zaCt = DLZKA_PK + DLZKA_ZAPUZDRENIA
  const e = zapecatene.subarray(0, DLZKA_PK)
  const ct = zapecatene.subarray(DLZKA_PK, zaCt)
  const kluc = klucPecate2(rozbal(prijemca.kem.tajny, ct), dohoda(prijemca.kx.tajny, e), e, ct, { kx: prijemca.kx.verejny, kem: prijemca.kem.verejny })
  return desifruj(kluc, zapecatene.subarray(zaCt, zaCt + DLZKA_NONCE), zapecatene.subarray(zaCt + DLZKA_NONCE), aad)
}
