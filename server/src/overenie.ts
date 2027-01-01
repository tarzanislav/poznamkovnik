// SPDX-License-Identifier: AGPL-3.0-only
//
// Všetka kryptografia servera: SHA-256 a overenie Ed25519 cez WebCrypto (0002 §2), pri ochrane 2 aj overenie ML-DSA-65
// knižnicou (0026), lebo tú WebCrypto na Workers ešte nemá. Server nič nepodpisuje, nešifruje a nemá žiadny vlastný kľúč.
import { ml_dsa65 } from '@noble/post-quantum/ml-dsa.js'
import {
  type Bajty, dekodujKartu, dekodujKartu2, dekodujOsvedcenie, dekodujOsvedcenie2, dekodujZaznam, DLZKA_PODPISU, DLZKA_PODPISU2, type DovodRetaze, type IdentitaPk2,
  type IdHex, kartyPodpisu, kartyZaznamu, naHex, type Ochrana, type Overene, pouziZaznam, rovnakeBajty, type StavRetaze,
  vstupIdClena, vstupIdSukromneho, vstupIdZariadenia, vstupOdtlackuIdentity,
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

/** Podpis ochrany 2 platí, len ak platia oba. Rýchlejšie a natívne overenie ide prvé, aby podvrh nestál čas procesora. */
export async function overPodpis2(kto: IdentitaPk2, text: Bajty, podpis: Bajty): Promise<boolean> {
  if (podpis.length !== DLZKA_PODPISU2 || !(await overPodpis(kto.krivka, text, podpis.slice(0, DLZKA_PODPISU)))) return false
  try {
    return ml_dsa65.verify(podpis.subarray(DLZKA_PODPISU), text, kto.pq)
  } catch {
    return false
  }
}

export interface Karta2Clena {
  readonly identita: IdentitaPk2
  readonly id: IdHex
  readonly odtlacok: Bajty
  readonly bajty: Bajty
}
/** Karta 2; `undefined`, ak ju nepodpísali oba kľúče, ktoré uvádza. */
export async function overKartu2(bajty: Uint8Array, ajPodpis = true): Promise<Karta2Clena | undefined> {
  const k = dekodujKartu2(bajty)
  if (ajPodpis && !(await overPodpis2(k.identita, k.text, k.podpis))) return undefined
  return { identita: k.identita, id: await idClena(k.identita.krivka), odtlacok: await sha256(vstupOdtlackuIdentity(k.identita)), bajty: new Uint8Array(bajty) }
}

/** Osvedčenie 2 podpísané práve touto identitou, inak `undefined`. */
export async function overOsvedcenie2(bajty: Uint8Array, kto: Pick<Karta2Clena, 'identita' | 'odtlacok'>) {
  const o = dekodujOsvedcenie2(bajty)
  const sedi = rovnakeBajty(o.odtlacokIdentity, kto.odtlacok) && rovnakeBajty(o.identitaPk, kto.identita.krivka)
  return sedi && (await overPodpis2(kto.identita, o.text, o.podpis)) ? o : undefined
}

/**
 * Zablokovanie vlastného zariadenia. Rodina s ochranou 1 druhý kľúč člena nepozná; ak jeho účet ochranu 2 už má, overí
 * z výroku 2 aspoň prvú polovicu. Mazať podľa neho smie len zariadenie, a to overuje celý podpis (0026 §4.1).
 */
export async function podpisalZablokovanie(clen: Parameters<typeof podpisalClen>[0], v: Parameters<typeof podpisalClen>[1]): Promise<boolean> {
  if (clen.karta2 === undefined && v.ochrana === 2) return overPodpis(clen.identitaPk, v.text, v.podpis.slice(0, DLZKA_PODPISU))
  return podpisalClen(clen, v)
}

/** Výrok alebo balík, ktorý uvádza `identitaPk`, naozaj podpísal tento člen, a to formátom ochrany priestoru. */
export async function podpisalClen(
  clen: { readonly identitaPk: Bajty; readonly karta2?: Pick<Karta2Clena, 'identita' | 'odtlacok'> | undefined },
  v: { readonly ochrana?: Ochrana; readonly identitaPk: Bajty; readonly text: Bajty; readonly podpis: Bajty },
): Promise<boolean> {
  const { karta2 } = clen
  if (karta2 === undefined) return (v.ochrana ?? 1) === 1 && rovnakeBajty(v.identitaPk, clen.identitaPk) && overPodpis(clen.identitaPk, v.text, v.podpis)
  return v.ochrana === 2 && rovnakeBajty(v.identitaPk, karta2.odtlacok) && overPodpis2(karta2.identita, v.text, v.podpis)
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
  if (z.ochrana === 2) {
    const nove: Karta2Clena[] = []
    for (const k of kartyZaznamu(z)) {
      const karta = await overKartu2(k, ajPodpisy)
      if (!karta) return { chyba: 'podpis' }
      nove.push(karta)
    }
    // Karta z doterajšieho stavu sa overila, keď do reťaze prišla.
    const kandidati = z.n === 0 || z.ukon === 'povys' ? nove : await Promise.all(kartyPodpisu(stav, z).map((k) => overKartu2(k, false)))
    const kto = kandidati.find((k) => k !== undefined && rovnakeBajty(k.odtlacok, z.podpisal))
    if (!kto || (ajPodpisy && !(await overPodpis2(kto.identita, z.text, z.podpis)))) return { chyba: 'podpis' }
    const karty = nove.map((k) => ({ identitaPk: k.identita.krivka, id: k.id, odtlacok: k.odtlacok, bajty: k.bajty }))
    const overene: Overene = { odtlacok: await sha256(bajty), idPodpisujuceho: kto.id, ...(z.ukon === 'pridaj' ? { karta: karty[0]! } : { karty }) }
    return pouziZaznam(stav, priestor, z, overene)
  }
  if (ajPodpisy && !(await overPodpis(z.podpisal, z.text, z.podpis))) return { chyba: 'podpis' }
  const karta = z.karta && (ajPodpisy ? await overKartu(z.karta) : dekodujKartu(z.karta))
  if (z.karta && !karta) return { chyba: 'podpis' }
  return pouziZaznam(stav, priestor, z, {
    odtlacok: await sha256(bajty),
    idPodpisujuceho: await idClena(z.podpisal),
    ...(karta ? { karta: { identitaPk: karta.identitaPk, id: await idClena(karta.identitaPk) } } : {}),
  })
}
