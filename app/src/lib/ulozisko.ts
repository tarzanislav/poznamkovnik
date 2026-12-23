// SPDX-License-Identifier: MPL-2.0
//
// iPhone vie bežiacej aplikácii odpojiť databázu, najčastejšie kým je v pozadí (WebKit 273827, 277615).
// Každý ďalší zápis potom skončí chybou „Connection to Indexed Database server lost“ a pomôže len nové
// načítanie stránky. Aplikácia na ploche však tlačidlo na obnovenie nemá, preto to musí zistiť sama.

export interface StrazUloziska {
  /** `false` = databáza je odpojená a bez nového načítania sa už nič neuloží. */
  ide(): Promise<boolean>
  zavri(): void
}

const STRATENE = new Set(['UnknownError', 'InvalidStateError'])

/**
 * Drží vlastné spojenie s databázou, ktorá už existuje. Osud má rovnaký ako spojenie jadra; samotné nové
 * otvorenie by nestačilo, lebo novší WebKit ho dovolí, aj keď staré spojenia ostali mŕtve.
 */
export async function strazUloziska(meno: string, idb: IDBFactory = indexedDB): Promise<StrazUloziska> {
  let odpojena = false
  let zavreta = false
  const db = await new Promise<IDBDatabase | undefined>((hotovo) => {
    const r = idb.open(meno)
    // Databázu zakladá len jadro. Keby ešte nebola, prázdna po nás ostať nesmie.
    r.onupgradeneeded = () => r.transaction?.abort()
    r.onsuccess = () => hotovo(r.result)
    r.onerror = () => hotovo(undefined)
  })
  const zavri = () => {
    zavreta = true
    db?.close()
  }
  if (db) {
    // Novšia verzia aplikácie chce databázu zmeniť; nebrzdíme ju.
    db.onversionchange = zavri
    db.onclose = () => (odpojena = true)
  }
  return {
    zavri,
    async ide() {
      const obchod = db?.objectStoreNames[0]
      if (!db || !obchod || zavreta) return true
      if (odpojena) return false
      try {
        await new Promise<void>((hotovo, zle) => {
          const r = db.transaction(obchod, 'readonly').objectStore(obchod).count()
          r.onsuccess = () => hotovo()
          r.onerror = () => zle(r.error)
        })
      } catch (chyba) {
        // Počas čakania ju mohla zavrieť novšia verzia; to nie je porucha.
        if (!zavreta && STRATENE.has((chyba as DOMException | null)?.name ?? '')) odpojena = true
      }
      return !odpojena
    },
  }
}

const KLUC = 'poznamkovnik-obnova'

/** Samo sa smie načítať najviac raz za minútu, aby sa aplikácia pri trvalej poruche netočila dookola. */
export function smieNacitatZnova(pamat: Pick<Storage, 'getItem' | 'setItem'> = sessionStorage, teraz = Date.now()): boolean {
  try {
    if (teraz - Number(pamat.getItem(KLUC) ?? 0) < 60_000) return false
    pamat.setItem(KLUC, String(teraz))
    return true
  } catch {
    return false
  }
}
