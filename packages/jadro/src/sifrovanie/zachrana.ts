// SPDX-License-Identifier: MPL-2.0
//
// Záchranný kód (0003 §6): 150 bitov náhody ako 30 znakov Crockford Base32 a 2 kontrolné znaky.
// Všetky odvodenia berú 19 dekódovaných bajtov, nikdy text, takže zápis kódu nehrá rolu.

import {
  type Bajty,
  type IdHex,
  kodujPrepisZachrany,
  spoj,
  textNaBajty,
  textZachranaPrepis,
  zHex,
} from '@poznamkovnik/protokol'
import { prvych16 } from './kluce'
import { ochranaPodpisu, type Podpisujuci, podpisUctu } from './karta'
import { ChybaSifry, desifruj, DLZKA_NONCE, hkdf, nahodne, sha256, sifruj } from './primitiva'

const ABECEDA = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'
const BAJTOV = 19
const ZNAKOV = 30

/** 10 kontrolných bitov: jeden zmenený znak alebo prehodené susedné sa zachytia v 1023 prípadoch z 1024. */
function kontrola(kod: Uint8Array): string {
  const o = sha256(textNaBajty('pn1-zachrana-kontrola'), kod)
  return ABECEDA[o[0]! >> 3]! + ABECEDA[((o[0]! & 7) << 2) | (o[1]! >> 6)]!
}

export function novyKod(): Bajty {
  const b = nahodne(BAJTOV)
  b[BAJTOV - 1]! &= 0b1111_1100
  return b
}

/** Tvar na obrazovke: 8 skupín po štyroch. */
export function kodNaText(kod: Uint8Array): string {
  if (kod.length !== BAJTOV || (kod[BAJTOV - 1]! & 3) !== 0) throw new RangeError('záchranný kód')
  let znaky = ''
  let zasobnik = 0
  let bity = 0
  for (const b of kod) {
    zasobnik = (zasobnik << 8) | b
    bity += 8
    while (bity >= 5 && znaky.length < ZNAKOV) {
      bity -= 5
      znaky += ABECEDA[(zasobnik >> bity) & 31]!
    }
    zasobnik &= (1 << bity) - 1
  }
  return (znaky + kontrola(kod)).replace(/(.{4})(?=.)/gu, '$1-')
}

/** Vráti `undefined`, ak kód nemá správny tvar alebo kontrolné znaky. */
export function textNaKod(text: string): Bajty | undefined {
  const cisty = text
    .toUpperCase()
    .replace(/[\s\-\u2010-\u2015]/gu, '')
    .replaceAll('O', '0')
    .replace(/[IL]/gu, '1')
  if (cisty.length !== ZNAKOV + 2) return undefined
  const kod = new Uint8Array(BAJTOV)
  let zasobnik = 0
  let bity = 0
  let i = 0
  for (const z of cisty.slice(0, ZNAKOV)) {
    const h = ABECEDA.indexOf(z)
    if (h < 0) return undefined
    zasobnik = (zasobnik << 5) | h
    bity += 5
    if (bity >= 8) {
      bity -= 8
      kod[i++] = (zasobnik >> bity) & 255
      zasobnik &= (1 << bity) - 1
    }
  }
  kod[i] = (zasobnik << (8 - bity)) & 255
  return kontrola(kod) === cisty.slice(ZNAKOV) ? kod : undefined
}

export interface KluceZachrany {
  readonly id: IdHex
  readonly kluc: Bajty
}

export const kluceZachrany = (kod: Uint8Array): KluceZachrany => ({
  id: prvych16(hkdf(kod, 'pn1-zachrana-id')),
  kluc: hkdf(kod, 'pn1-zachrana-kluc'),
})

const aad = (id: IdHex): Bajty => spoj(textNaBajty('pn1-zachrana'), zHex(id, 16))

export function vyrobZalohu(z: KluceZachrany, koren: Uint8Array): Bajty {
  const nonce = nahodne(DLZKA_NONCE)
  return spoj(nonce, sifruj(z.kluc, nonce, koren, aad(z.id)))
}

export function otvorZalohu(z: KluceZachrany, zaloha: Uint8Array): Bajty {
  if (zaloha.length < DLZKA_NONCE) throw new ChybaSifry('záloha sa nedá otvoriť')
  const koren = desifruj(z.kluc, zaloha.subarray(0, DLZKA_NONCE), zaloha.subarray(DLZKA_NONCE), aad(z.id))
  if (koren.length !== 32) throw new ChybaSifry('záloha sa nedá otvoriť')
  return koren
}

/** Telo zápisu zálohy na server; prázdna `zaloha` ju zmaže. */
export function podpisanyPrepis(id: IdHex, identita: Podpisujuci, zaloha: Uint8Array, cas: number): Bajty {
  return kodujPrepisZachrany({
    ...('odtlacok' in identita ? { identitaPk: identita.identita.krivka.verejny, identitaPq: identita.identita.pq.verejny } : { identitaPk: identita.verejny }),
    cas,
    podpis: podpisUctu(identita, textZachranaPrepis(id, sha256(zaloha), cas, ochranaPodpisu(identita))),
    zaloha: Uint8Array.from(zaloha),
  })
}
