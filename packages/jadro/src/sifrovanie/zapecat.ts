// SPDX-License-Identifier: MPL-2.0
//
// Zapečatenie tajomstva pre verejný kľúč X25519 príjemcu (0003 §2). Odosielateľa neoveruje;
// kto ho poslal, dokazuje podpis alebo párovací kanál okolo.

import { type Bajty, spoj } from '@poznamkovnik/protokol'
import { ChybaSifry, desifruj, DLZKA_NONCE, DLZKA_ZNACKY, dohoda, hkdf, nahodne, type ParKlucov, parDohody, sifruj } from './primitiva'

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
