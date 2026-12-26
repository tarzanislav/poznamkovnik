// SPDX-License-Identifier: MPL-2.0
//
// Prehliadač na druhom konci Web Push: odber a otvorenie balíka podľa RFC 8291 a 8188. Zámerne nepoužíva kód jadra, aby
// spoločná chyba neprešla.
import { spoj, textNaBajty, zB64 } from '@poznamkovnik/protokol'

const P256 = { name: 'ECDH', namedCurve: 'P-256' } as const
const kopia = (b: Uint8Array): Uint8Array<ArrayBuffer> => Uint8Array.from(b)

async function hmac(kluc: Uint8Array, data: Uint8Array): Promise<Uint8Array> {
  const k = await crypto.subtle.importKey('raw', kopia(kluc), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  return new Uint8Array(await crypto.subtle.sign('HMAC', k, kopia(data)))
}

export interface OdberPrehliadaca {
  readonly adresa: string
  readonly p256dh: Uint8Array
  readonly auth: Uint8Array
  /** Verejný kľúč, s ktorým stránka odber založila. */
  readonly kluc: Uint8Array
  otvor(balik: Uint8Array): Promise<string>
}

let poradie = 0
export async function novyOdber(kluc: Uint8Array = new Uint8Array(65), hostitel = 'fcm.googleapis.com'): Promise<OdberPrehliadaca> {
  const par = await crypto.subtle.generateKey(P256, true, ['deriveBits'])
  const p256dh = new Uint8Array(await crypto.subtle.exportKey('raw', par.publicKey))
  const auth = crypto.getRandomValues(new Uint8Array(16))
  return { adresa: `https://${hostitel}/fcm/send/odber-${++poradie}`, p256dh, auth, kluc, otvor: (balik) => otvorBalik(par.privateKey, p256dh, auth, balik) }
}

async function otvorBalik(tajny: CryptoKey, p256dh: Uint8Array, auth: Uint8Array, balik: Uint8Array): Promise<string> {
  const sol = balik.subarray(0, 16)
  const zaKlucom = 21 + balik[20]!
  const verejny = balik.subarray(21, zaKlucom)
  const druhy = await crypto.subtle.importKey('raw', kopia(verejny), P256, false, [])
  const ecdh = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: druhy }, tajny, 256))
  const jedna = Uint8Array.of(1)
  const ikm = await hmac(await hmac(auth, ecdh), spoj(textNaBajty('WebPush: info\0'), p256dh, verejny, jedna))
  const prk = await hmac(sol, ikm)
  const kluc = (await hmac(prk, spoj(textNaBajty('Content-Encoding: aes128gcm\0'), jedna))).subarray(0, 16)
  const iv = (await hmac(prk, spoj(textNaBajty('Content-Encoding: nonce\0'), jedna))).subarray(0, 12)
  const aes = await crypto.subtle.importKey('raw', kopia(kluc), 'AES-GCM', false, ['decrypt'])
  const text = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: kopia(iv) }, aes, kopia(balik.subarray(zaKlucom))))
  const koniec = text.findLastIndex((b) => b !== 0)
  if (text[koniec] !== 2) throw new Error('zlé doplnenie')
  return new TextDecoder().decode(text.subarray(0, koniec))
}

/** Čo si o lístku myslí služba: komu patrí, dokedy platí a či ho podpísal kľúč z hlavičky. */
export async function overListok(listok: string, kluc: Uint8Array): Promise<{ readonly aud: string; readonly exp: number; readonly sub: string }> {
  const [hlava, telo, podpis] = listok.split('.') as [string, string, string]
  const json = (x: string): unknown => JSON.parse(new TextDecoder().decode(zB64(x)))
  if (JSON.stringify(json(hlava)) !== '{"typ":"JWT","alg":"ES256"}') throw new Error('zlá hlavička lístka')
  const k = await crypto.subtle.importKey('raw', kopia(kluc), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify'])
  if (!(await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, k, zB64(podpis, 64), textNaBajty(`${hlava}.${telo}`)))) throw new Error('podpis lístka neplatí')
  return json(telo) as { aud: string; exp: number; sub: string }
}
