// SPDX-License-Identifier: MPL-2.0
//
// Úschova malých tajomstiev pre web a iPhone (0003 §8): hodnoty sú v obchode `kluce` zabalené
// kľúčom AES-GCM, ktorý sa z prehliadača nedá vyexportovať. Chráni pred náhodným prečítaním
// úložiska, nie pred kódom dodaným serverom webovej aplikácie.

import { bajtyNaText, textNaBajty } from '@poznamkovnik/protokol'
import type { Uschova } from '../rozhranie'
import { Databaza } from './databaza'

/** Mená tajomstiev; sú nemenné (docs/nemenne-hodnoty.md). */
export const USCHOVA = {
  zariadenie: 'zariadenie',
  zachrannyKod: 'zachranny-kod',
  staryUcet: 'stary_ucet',
  rodina: 'rodina',
} as const

const KLUC_OBALU = 'obal-v1'

interface Zabalene {
  readonly iv: Uint8Array<ArrayBuffer>
  readonly data: Uint8Array<ArrayBuffer>
}

/** `uloz` sa splní až po trvalom uložení. Databázu si otvára zvlášť, funguje aj bez spusteného jadra. */
export function uschovaWeb(idb: IDBFactory = indexedDB): Uschova {
  const s = async <T>(f: (db: Databaza) => Promise<T>): Promise<T> => {
    const db = await Databaza.otvor(idb)
    try {
      return await f(db)
    } finally {
      db.zatvor()
    }
  }
  const kluc = async (db: Databaza): Promise<CryptoKey> => {
    const je = await db.citaj(['kluce'], (t) => t.daj('kluce', KLUC_OBALU))
    if (je !== undefined) return je as CryptoKey
    const novy = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])
    // Dve okná naraz: platí ten, kto zapísal prvý.
    return db.zapis(['kluce'], async (t) => {
      const medzitym = await t.daj('kluce', KLUC_OBALU)
      if (medzitym !== undefined) return medzitym as CryptoKey
      t.uloz('kluce', novy, KLUC_OBALU)
      return novy
    })
  }
  const meno = (nazov: string): string => `t:${nazov}`
  // Meno tajomstva je v AAD, aby sa zabalené hodnoty nedali medzi sebou zameniť.
  const parametre = (nazov: string, iv: Uint8Array<ArrayBuffer>): AesGcmParams => ({
    name: 'AES-GCM',
    iv,
    additionalData: textNaBajty(`pn1-uschova|${nazov}`),
  })
  return {
    uloz: (nazov, bajty) =>
      s(async (db) => {
        const iv = crypto.getRandomValues(new Uint8Array(12))
        const data = new Uint8Array(await crypto.subtle.encrypt(parametre(nazov, iv), await kluc(db), Uint8Array.from(bajty)))
        await db.zapis(['kluce'], (t) => t.uloz('kluce', { iv, data } satisfies Zabalene, meno(nazov)))
      }),
    nacitaj: (nazov) =>
      s(async (db) => {
        const z = (await db.citaj(['kluce'], (t) => t.daj('kluce', meno(nazov)))) as Zabalene | undefined
        if (z === undefined) return undefined
        return new Uint8Array(await crypto.subtle.decrypt(parametre(nazov, z.iv), await kluc(db), z.data))
      }),
    zmaz: (nazov) => s((db) => db.zapis(['kluce'], (t) => t.zmaz('kluce', meno(nazov)))),
  }
}

/** Úschova v pamäti; testy a náhrada platformy pri vývoji. */
export function uschovaVPamati(obsah = new Map<string, Uint8Array>()): Uschova & { readonly obsah: Map<string, Uint8Array> } {
  return {
    obsah,
    uloz: async (n, b) => void obsah.set(n, Uint8Array.from(b)),
    nacitaj: async (n) => obsah.get(n),
    zmaz: async (n) => void obsah.delete(n),
  }
}

/** JSON v úschove. */
export const nacitajJson = async <T>(u: Uschova, nazov: string): Promise<T | undefined> => {
  const b = await u.nacitaj(nazov)
  return b === undefined ? undefined : (JSON.parse(bajtyNaText(b)) as T)
}
export const ulozJson = (u: Uschova, nazov: string, hodnota: unknown): Promise<void> => u.uloz(nazov, textNaBajty(JSON.stringify(hodnota)))
