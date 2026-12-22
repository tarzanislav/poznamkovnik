// SPDX-License-Identifier: MPL-2.0
// Prípravu Loro (WebAssembly) treba dokončiť skôr, než jadro založí prvý dokument.

import pripravModul from 'loro-crdt/web/loro_wasm.js'
import adresa from 'loro-crdt/web/loro_wasm_bg.wasm?url'

let priprava: Promise<unknown> | undefined

export function pripravLoro(): Promise<unknown> {
  // Po neúspechu (napr. výpadok pri prvom otvorení) sa dá skúsiť znova.
  const tato = priprava ?? pripravModul({ module_or_path: adresa }).catch((chyba: unknown) => {
    priprava = undefined
    throw chyba
  })
  priprava = tato
  return tato
}
