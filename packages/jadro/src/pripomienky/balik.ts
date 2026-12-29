// SPDX-License-Identifier: MPL-2.0
//
// Balík Web Push a lístok k nemu (0009 B1). Vyrobí ho ktorékoľvek moje zariadenie, dopredu, a len cez WebCrypto:
//   balík  = RFC 8291 (dohoda kľúčov s prehliadačom) + RFC 8188 (jeden záznam aes128gcm)
//   lístok = RFC 8292 (VAPID), JWT podpísaný kľúčom zariadenia, ktorému upozornenie patrí
// Krivka je P-256, lebo inú prehliadače nepoznajú; s kľúčmi účtu nemá nič spoločné.

import { type Bajty, BUDIKY, DLZKA_KLUCA_ODBERU, DLZKA_TEXTU_UPOZORNENIA, naB64, spoj, textNaBajty, zB64 } from '@poznamkovnik/protokol'
import { ChybaSifry, hkdf, nahodne } from '../sifrovanie/primitiva'

const DLZKA_SOLI = 16
export const DLZKA_AUTH = 16
/** Veľkosť záznamu v hlavičke RFC 8188; upozornenie je vždy jeden kratší záznam. */
const ZAZNAM = 4096
const P256 = { name: 'ECDH', namedCurve: 'P-256' } as const
const ES256 = { name: 'ECDSA', namedCurve: 'P-256' } as const

/** Kľúče odberu z prehliadača (`PushSubscription.getKey`). */
export interface KluceOdberu {
  readonly p256dh: Uint8Array
  readonly auth: Uint8Array
}

/**
 * Zašifruje upozornenie tak, že ho otvorí len prehliadač s odberom. Každý balík má vlastnú soľ a jednorazový kľúč:
 * rovnaká dvojica druhý raz by prezradila text. `jednorazovy`, `sol` a `dlzka` udáva len test so vzorkou z RFC.
 */
export async function zasifrujUpozornenie(
  { p256dh, auth }: KluceOdberu, text: Uint8Array, jednorazovy?: CryptoKeyPair, sol = nahodne(DLZKA_SOLI), dlzka = DLZKA_TEXTU_UPOZORNENIA,
): Promise<Bajty> {
  if (text.length >= dlzka) throw new ChybaSifry('upozornenie je dlhšie než balík')
  const par = jednorazovy ?? (await crypto.subtle.generateKey(P256, true, ['deriveBits']))
  const verejny = new Uint8Array(await crypto.subtle.exportKey('raw', par.publicKey))
  const prehliadac = await crypto.subtle.importKey('raw', Uint8Array.from(p256dh), P256, false, [])
  const spolocne = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: prehliadac }, par.privateKey, 256))
  const ikm = hkdf(spolocne, spoj(textNaBajty('WebPush: info\0'), p256dh, verejny), auth)
  const kluc = await crypto.subtle.importKey('raw', hkdf(ikm, 'Content-Encoding: aes128gcm\0', sol, 16), 'AES-GCM', false, ['encrypt'])
  // Bajt 2 končí text posledného záznamu, za ním sú nuly: dĺžka balíka tak o texte nehovorí nič.
  const doplneny = new Uint8Array(dlzka)
  doplneny.set(text)
  doplneny[text.length] = 2
  const sifrotext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: hkdf(ikm, 'Content-Encoding: nonce\0', sol, 12) }, kluc, doplneny)
  const hlavicka = Uint8Array.of(ZAZNAM >>> 24, (ZAZNAM >>> 16) & 255, (ZAZNAM >>> 8) & 255, ZAZNAM & 255, DLZKA_KLUCA_ODBERU)
  return spoj(sol, hlavicka, verejny, new Uint8Array(sifrotext))
}

/** Kľúč zariadenia na lístky, ako je v dokumente účtu (base64url). */
export interface KlucListkov {
  readonly verejny: string
  readonly tajny: string
}

export async function novyKlucListkov(): Promise<KlucListkov> {
  const par = await crypto.subtle.generateKey(ES256, true, ['sign', 'verify'])
  const { d } = await crypto.subtle.exportKey('jwk', par.privateKey)
  return { verejny: naB64(new Uint8Array(await crypto.subtle.exportKey('raw', par.publicKey))), tajny: d! }
}

/** Podpisovač lístkov jedného odberu. `kontakt` je adresa aplikácie; komu má služba písať, keď je niečo zle. */
export async function podpisovacListkov(k: KlucListkov, adresa: string, kontakt: string): Promise<(kedy: number, platnost?: number) => Promise<string>> {
  const verejny = zB64(k.verejny, DLZKA_KLUCA_ODBERU)
  const jwk = { kty: 'EC', crv: 'P-256', x: naB64(verejny.subarray(1, 33)), y: naB64(verejny.subarray(33)), d: k.tajny }
  const kluc = await crypto.subtle.importKey('jwk', jwk, ES256, false, ['sign'])
  const cast = (o: object): string => naB64(textNaBajty(JSON.stringify(o)))
  const hlava = cast({ typ: 'JWT', alg: 'ES256' })
  const aud = new URL(adresa).origin
  return async (kedy, platnost = BUDIKY.platnost) => {
    // Služba berie lístok najviac deň dopredu, a server ho použije až v čase upozornenia.
    const text = `${hlava}.${cast({ aud, exp: Math.floor((kedy + platnost) / 1000), sub: kontakt })}`
    return `${text}.${naB64(new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, kluc, textNaBajty(text))))}`
  }
}
