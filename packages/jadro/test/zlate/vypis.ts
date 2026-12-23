// SPDX-License-Identifier: MPL-2.0
//
// Celá databáza zariadenia ako JSON a späť, presne tak, ako ju prehliadač drží: aj schéma, verzia a číslovanie.
// Nepoužíva kód úložiska jadra, aby vzorka nezávisela od toho, čo má kontrolovať.

import { naB64, zB64 } from '@poznamkovnik/protokol'

export interface VypisObchodu {
  readonly keyPath: string | string[] | null
  readonly autoIncrement: boolean
  readonly indexy: Readonly<Record<string, string | string[]>>
  readonly riadky: readonly (readonly [kluc: unknown, hodnota: unknown])[]
}
export interface VypisDatabazy {
  readonly verzia: number
  readonly obchody: Readonly<Record<string, VypisObchodu>>
}

const MENO = 'poznamkovnik'

/** Bajty ako `{"$b": …}`; nič iné, čo JSON nepozná, v úložisku byť nesmie. */
export function doJson(h: unknown): unknown {
  if (h instanceof Uint8Array) return { $b: naB64(h) }
  if (Array.isArray(h)) return h.map(doJson)
  if (h === undefined) return { $n: 1 }
  if (typeof h === 'object' && h !== null) {
    if (Object.getPrototypeOf(h) !== Object.prototype) throw new Error(`úložisko obsahuje ${h.constructor.name}`)
    return Object.fromEntries(Object.entries(h).map(([k, v]) => [k, doJson(v)]))
  }
  return h
}
export function zJson(h: unknown): unknown {
  if (Array.isArray(h)) return h.map(zJson)
  if (typeof h !== 'object' || h === null) return h
  if ('$b' in h) return zB64(String(h.$b))
  if ('$n' in h) return undefined
  return Object.fromEntries(Object.entries(h).map(([k, v]) => [k, zJson(v)]))
}

const slub = <T>(r: IDBRequest<T>): Promise<T> => new Promise((s, z) => ((r.onsuccess = () => s(r.result)), (r.onerror = () => z(r.error))))

export async function vypisDatabazu(idb: IDBFactory): Promise<VypisDatabazy> {
  const db = await slub(idb.open(MENO))
  try {
    const obchody: Record<string, VypisObchodu> = {}
    for (const meno of [...db.objectStoreNames].sort()) {
      const o = db.transaction([meno]).objectStore(meno)
      const [kluce, hodnoty] = await Promise.all([slub(o.getAllKeys()), slub(o.getAll())])
      obchody[meno] = {
        keyPath: o.keyPath, autoIncrement: o.autoIncrement,
        indexy: Object.fromEntries([...o.indexNames].map((i) => [i, o.index(i).keyPath])),
        riadky: kluce.map((k, i) => [doJson(k), doJson(hodnoty[i])] as const),
      }
    }
    return { verzia: db.version, obchody }
  } finally {
    db.close()
  }
}

export async function obnovDatabazu(idb: IDBFactory, v: VypisDatabazy): Promise<void> {
  const r = idb.open(MENO, v.verzia)
  r.onupgradeneeded = () => {
    for (const [meno, o] of Object.entries(v.obchody)) {
      const s = r.result.createObjectStore(meno, { keyPath: o.keyPath, autoIncrement: o.autoIncrement })
      for (const [i, k] of Object.entries(o.indexy)) s.createIndex(i, k)
      for (const [kluc, h] of o.riadky) s.put(zJson(h), ...(o.keyPath === null ? [zJson(kluc) as IDBValidKey] : []))
    }
  }
  ;(await slub(r)).close()
}
