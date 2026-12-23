// SPDX-License-Identifier: AGPL-3.0-only
//
// Všetka kryptografia servera: SHA-256 a overenie Ed25519 cez WebCrypto (0002 §2). Server nič
// nepodpisuje, nešifruje a nemá žiadny vlastný kľúč.
import {
  type Bajty, dekodujKartu, dekodujOsvedcenie, dekodujZaznam, type DovodRetaze, naHex, pouziZaznam, type StavRetaze,
  vstupIdClena, vstupIdSukromneho, vstupIdZariadenia, type IdHex,
} from '@poznamkovnik/protokol'

export const sha256 = async (bajty: Bajty): Promise<Bajty> => new Uint8Array(await crypto.subtle.digest('SHA-256', bajty))

const id16 = async (vstup: Bajty): Promise<IdHex> => naHex((await sha256(vstup)).subarray(0, 16))
export const idClena = (identitaPk: Bajty): Promise<IdHex> => id16(vstupIdClena(identitaPk))
export const idSukromneho = (identitaPk: Bajty): Promise<IdHex> => id16(vstupIdSukromneho(identitaPk))
export const idZariadenia = (zarPodpisPk: Bajty): Promise<IdHex> => id16(vstupIdZariadenia(zarPodpisPk))

export async function overPodpis(kluc: Bajty, text: Bajty, podpis: Bajty): Promise<boolean> {
  try {
    const k = await crypto.subtle.importKey('raw', kluc, 'Ed25519', false, ['verify'])
    return await crypto.subtle.verify('Ed25519', k, podpis, text)
  } catch {
    // Bajty, ktoré nie sú platný verejný kľúč.
    return false
  }
}

/** Karta s platným podpisom vlastnej identity, inak `undefined`. */
export async function overKartu(bajty: Uint8Array) {
  const karta = dekodujKartu(bajty)
  return (await overPodpis(karta.identitaPk, karta.text, karta.podpis)) ? karta : undefined
}

/** Osvedčenie podpísané identitou, ktorú uvádza, inak `undefined`. */
export async function overOsvedcenie(bajty: Uint8Array) {
  const o = dekodujOsvedcenie(bajty)
  return (await overPodpis(o.identitaPk, o.text, o.podpis)) ? o : undefined
}

/** Overí podpisy a pravidlá jedného záznamu reťaze (0003 §4). */
export async function overZaznam(
  stav: StavRetaze,
  priestor: IdHex,
  bajty: Bajty,
  ajPodpisy = true,
): Promise<{ readonly stav: StavRetaze } | { readonly chyba: DovodRetaze | 'podpis' }> {
  const z = dekodujZaznam(bajty)
  if (ajPodpisy && !(await overPodpis(z.podpisal, z.text, z.podpis))) return { chyba: 'podpis' }
  const karta = z.karta && (ajPodpisy ? await overKartu(z.karta) : dekodujKartu(z.karta))
  if (z.karta && !karta) return { chyba: 'podpis' }
  return pouziZaznam(stav, priestor, z, {
    odtlacok: await sha256(bajty),
    idPodpisujuceho: await idClena(z.podpisal),
    ...(karta ? { karta: { identitaPk: karta.identitaPk, id: await idClena(karta.identitaPk) } } : {}),
  })
}
