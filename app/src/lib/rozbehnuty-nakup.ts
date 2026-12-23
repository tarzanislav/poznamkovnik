// SPDX-License-Identifier: MPL-2.0
// Telefón vo vrecku aplikáciu často ukončí. Kto sa k nej vráti uprostred nákupu, má byť zase v obchode,
// nie na poznámkach. Drží sa len Id zoznamu a čas, bez textov; po hodine alebo po „Hotovo“ už neplatí.

const KLUC = 'poznamkovnik-obchod'
const PLATI = 3_600_000

/** Po `localStorage` sa siaha až vnútri `try`: kde je zakázané, vyhodí chybu už samotné meno a aplikácia by sa neotvorila. */
type Ulozisko = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

export function zapisNakup(zoznam: string, kam?: Ulozisko, teraz = Date.now()): void {
  try {
    (kam ?? localStorage).setItem(KLUC, JSON.stringify({ zoznam, kedy: teraz }))
  } catch {
    // Bez úložiska sa aplikácia len otvorí na poznámkach.
  }
}

export function skonciNakup(kam?: Ulozisko): void {
  try {
    (kam ?? localStorage).removeItem(KLUC)
  } catch {
    // nebolo čo zmazať
  }
}

/** Id zoznamu, s ktorým sa pred chvíľou chodilo po obchode. */
export function rozbehnutyNakup(odkial?: Ulozisko, teraz = Date.now()): string | undefined {
  try {
    const v = JSON.parse((odkial ?? localStorage).getItem(KLUC) ?? 'null') as { zoznam?: unknown; kedy?: unknown } | null
    if (typeof v?.zoznam !== 'string' || typeof v.kedy !== 'number') return undefined
    const vek = teraz - v.kedy
    return vek >= 0 && vek < PLATI ? v.zoznam : undefined
  } catch {
    return undefined
  }
}
