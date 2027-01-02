// SPDX-License-Identifier: MPL-2.0
// Pamäť samostatnej cvičnej predajne: jedna malá databáza v zariadení, von nejde nič (docs/rozhodnutia/0034).
import type { Pamat } from '../moduly/hry/pokladnik/pamat'

const DATABAZA = 'cvicna-predajna'
const SKLAD = 'veci'

const vysledok = <T>(p: IDBRequest<T>): Promise<T> =>
  new Promise((ano, nie) => {
    p.onsuccess = () => ano(p.result)
    p.onerror = () => nie(p.error)
  })

function otvor(): Promise<IDBDatabase> {
  const p = indexedDB.open(DATABAZA, 1)
  p.onupgradeneeded = () => p.result.createObjectStore(SKLAD)
  return vysledok(p)
}

/** Keď databáza nejde (súkromné okno), predajňa funguje, len si nič nezapamätá. */
export async function pamatZariadenia(): Promise<Pamat> {
  const db = await otvor().catch(() => undefined)
  const vMysli = new Map<string, unknown>()
  const sklad = (ako: IDBTransactionMode) => db!.transaction(SKLAD, ako).objectStore(SKLAD)
  return {
    trvala: db !== undefined,
    nacitaj: async (kluc) => (db ? vysledok(sklad('readonly').get(kluc)) : vMysli.get(kluc)),
    uloz: async (kluc, hodnota) => {
      if (db) await vysledok(sklad('readwrite').put(hodnota, kluc))
      else vMysli.set(kluc, hodnota)
    },
    zmaz: async (kluc) => {
      if (db) await vysledok(sklad('readwrite').delete(kluc))
      else vMysli.delete(kluc)
    },
  }
}
