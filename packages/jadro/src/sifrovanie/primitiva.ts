// SPDX-License-Identifier: MPL-2.0
//
// Jediné miesto, kde jadro volá kryptografickú knižnicu (0003 §2). Ostatné súbory používajú len
// tieto funkcie, aby sa dali skontrolovať naraz a knižnica vymeniť na jednom mieste.

import { xchacha20poly1305 } from '@noble/ciphers/chacha.js'
import { ed25519, x25519 } from '@noble/curves/ed25519.js'
import { hkdf as hkdfNoble } from '@noble/hashes/hkdf.js'
import { hmac as hmacNoble } from '@noble/hashes/hmac.js'
import { sha256 as sha256Noble } from '@noble/hashes/sha2.js'
import { ml_dsa65 } from '@noble/post-quantum/ml-dsa.js'
import { ml_kem768 } from '@noble/post-quantum/ml-kem.js'
import { type Bajty, DLZKA_PODPISU, DLZKA_PODPISU2, type IdentitaPk2, spoj, textNaBajty, zB64, zHex } from '@poznamkovnik/protokol'

export const DLZKA_KLUCA = 32
export const DLZKA_NONCE = 24
export const DLZKA_ZNACKY = 16

/** Údaj sa nedal overiť alebo otvoriť. Zámerne bez podrobností a bez obsahu. */
export class ChybaSifry extends Error {
  constructor(co: string) {
    super(co)
    this.name = 'ChybaSifry'
  }
}

/** Kryptograficky bezpečná náhoda; iný zdroj náhody jadro na kľúče, nonce ani Id nepoužíva. */
export function nahodne(dlzka: number): Bajty {
  return crypto.getRandomValues(new Uint8Array(dlzka))
}

export const sha256 = (...casti: readonly Uint8Array[]): Bajty => sha256Noble(spoj(...casti)) as Bajty

export const hmac = (kluc: Uint8Array, text: Uint8Array): Bajty => hmacNoble(sha256Noble, kluc, text) as Bajty

/** HKDF-SHA-256; `ucel` je `info`. Bez soli platí predvolená (32 núl, RFC 5869). */
export const hkdf = (tajomstvo: Uint8Array, ucel: string | Uint8Array, sol?: Uint8Array, dlzka = 32): Bajty =>
  hkdfNoble(sha256Noble, tajomstvo, sol, typeof ucel === 'string' ? textNaBajty(ucel) : ucel, dlzka)

export function sifruj(kluc: Uint8Array, nonce: Uint8Array, text: Uint8Array, aad: Uint8Array): Bajty {
  if (kluc.length !== DLZKA_KLUCA || nonce.length !== DLZKA_NONCE) throw new ChybaSifry('dĺžka kľúča alebo nonce')
  return xchacha20poly1305(kluc, nonce, aad).encrypt(text) as Bajty
}

export function desifruj(kluc: Uint8Array, nonce: Uint8Array, sifrotext: Uint8Array, aad: Uint8Array): Bajty {
  if (kluc.length !== DLZKA_KLUCA || nonce.length !== DLZKA_NONCE) throw new ChybaSifry('dĺžka kľúča alebo nonce')
  try {
    return xchacha20poly1305(kluc, nonce, aad).decrypt(sifrotext) as Bajty
  } catch {
    throw new ChybaSifry('obsah sa nedá otvoriť')
  }
}

export interface ParKlucov {
  readonly tajny: Bajty
  readonly verejny: Bajty
}

/** Pár Ed25519 z 32-bajtového semienka. */
export const parPodpisu = (semienko: Uint8Array): ParKlucov => ({
  tajny: Uint8Array.from(semienko),
  verejny: ed25519.getPublicKey(semienko) as Bajty,
})

export const podpis = (tajny: Uint8Array, text: Uint8Array): Bajty => ed25519.sign(text, tajny) as Bajty

/** Prísne overenie podľa RFC 8032 – rovnaké, aké robí WebCrypto na serveri. Nikdy nevyhodí chybu. */
export function overPodpis(verejny: Uint8Array, text: Uint8Array, podpisBajty: Uint8Array): boolean {
  if (verejny.length !== 32 || podpisBajty.length !== 64) return false
  try {
    return ed25519.verify(podpisBajty, text, verejny, { zip215: false })
  } catch {
    return false
  }
}

/** Pár X25519 z 32 bajtov (orezanie bitov robí knižnica pri násobení). */
export const parDohody = (tajny: Uint8Array): ParKlucov => ({
  tajny: Uint8Array.from(tajny),
  verejny: x25519.getPublicKey(tajny) as Bajty,
})

/** PKCS #8 (RFC 8410) pred 32 bajtmi tajného kľúča. */
const PKCS8 = { Ed25519: zHex('302e020100300506032b657004220420'), X25519: zHex('302e020100300506032b656e04220420') } as const

/**
 * To isté čo `parPodpisu` a `parDohody`, ale verejný kľúč spočíta prehliadač; na slabom telefóne je to stokrát
 * rýchlejšie. Starší prehliadač tieto krivky nepozná, potom vráti `undefined`. Volajúci výsledok s niečím porovná.
 */
export async function parZPrehliadaca(krivka: keyof typeof PKCS8, tajny: Uint8Array): Promise<ParKlucov | undefined> {
  try {
    const kluc = await crypto.subtle.importKey('pkcs8', spoj(PKCS8[krivka], tajny), krivka, true, krivka === 'Ed25519' ? ['sign'] : ['deriveBits'])
    const { x } = await crypto.subtle.exportKey('jwk', kluc)
    return x === undefined ? undefined : { tajny: Uint8Array.from(tajny), verejny: zB64(x, 32) }
  } catch {
    return undefined
  }
}

/** Overenie podpisu prehliadačom. `false` znamená aj „nevie“, preto o neplatnosti rozhoduje až `overPodpis`. */
export async function overilPrehliadac(verejny: Uint8Array, text: Uint8Array, podpisBajty: Uint8Array): Promise<boolean> {
  try {
    const kluc = await crypto.subtle.importKey('raw', Uint8Array.from(verejny), 'Ed25519', false, ['verify'])
    return await crypto.subtle.verify('Ed25519', kluc, Uint8Array.from(podpisBajty), Uint8Array.from(text))
  } catch {
    return false
  }
}

/** Spoločné tajomstvo X25519; odmietne kľúče malého rádu (výsledok samé nuly). */
export function dohoda(tajny: Uint8Array, verejny: Uint8Array): Bajty {
  let von: Uint8Array
  try {
    von = x25519.getSharedSecret(tajny, verejny)
  } catch {
    throw new ChybaSifry('nesprávny verejný kľúč')
  }
  if (von.every((b) => b === 0)) throw new ChybaSifry('nesprávny verejný kľúč')
  return von as Bajty
}

// ── Ochrana 2 (0026): ku každej krivke druhý, od nej nezávislý postup ──

/** Pár, ktorý podpisuje formáty 2. */
export interface ParPodpisu2 {
  readonly krivka: ParKlucov
  readonly pq: ParKlucov
}

/** Pár ML-DSA-65 (FIPS 204) z 32-bajtového semienka. */
export function parPodpisuPq(semienko: Uint8Array): ParKlucov {
  const k = ml_dsa65.keygen(semienko)
  return { tajny: k.secretKey as Bajty, verejny: k.publicKey as Bajty }
}

/** Oba podpisy nad tým istým textom, spojené do jedného. */
export const podpis2 = (par: ParPodpisu2, text: Uint8Array): Bajty =>
  spoj(podpis(par.krivka.tajny, text), ml_dsa65.sign(text, par.pq.tajny))

/** Platí, len ak platia oba. Nikdy nevyhodí chybu. */
export function overPodpis2(kto: IdentitaPk2, text: Uint8Array, podpisBajty: Uint8Array): boolean {
  if (podpisBajty.length !== DLZKA_PODPISU2 || !overPodpis(kto.krivka, text, podpisBajty.subarray(0, DLZKA_PODPISU))) return false
  try {
    return ml_dsa65.verify(podpisBajty.subarray(DLZKA_PODPISU), text, kto.pq)
  } catch {
    return false
  }
}

/** Pár ML-KEM-768 (FIPS 203) zo 64-bajtového semienka `d | z`. */
export function parZapuzdrenia(semienko: Uint8Array): ParKlucov {
  const k = ml_kem768.keygen(semienko)
  return { tajny: k.secretKey as Bajty, verejny: k.publicKey as Bajty }
}

export const DLZKA_ZAPUZDRENIA = 1088

/** Nové spoločné tajomstvo pre držiteľa kľúča a šifrotext, z ktorého si ho vypočíta. `m` určujú len skúšky. */
export function zapuzdri(verejny: Uint8Array, m: Uint8Array = nahodne(32)): { readonly tajomstvo: Bajty; readonly sifrotext: Bajty } {
  try {
    const v = ml_kem768.encapsulate(verejny, m)
    return { tajomstvo: v.sharedSecret as Bajty, sifrotext: v.cipherText as Bajty }
  } catch {
    throw new ChybaSifry('nesprávny verejný kľúč')
  }
}

/** Pri podvrhnutom šifrotexte nevyhodí chybu, ale vráti iné tajomstvo (FIPS 203); odhalí to až pečať. */
export function rozbal(tajny: Uint8Array, sifrotext: Uint8Array): Bajty {
  try {
    return ml_kem768.decapsulate(sifrotext, tajny) as Bajty
  } catch {
    throw new ChybaSifry('obsah sa nedá otvoriť')
  }
}

/** Porovnanie v stálom čase; na kódy a tajomstvá. */
export function rovnakeTajne(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false
  let r = 0
  for (let i = 0; i < a.length; i++) r |= a[i]! ^ b[i]!
  return r === 0
}
