// SPDX-License-Identifier: MPL-2.0
// Knižnica dokumentov Loro (WebAssembly). Na pomalom internete je to väčšina čakania, preto sa sťahuje na pozadí a jadro
// na ňu čaká až vtedy, keď má otvoriť dokument.

import type { Kniznica } from '@poznamkovnik/jadro'
import adresa from 'loro-crdt/web/loro_wasm_bg.wasm?url'

let priprava: Promise<void> | undefined
let hotova = false
let ohlas: () => void
/** Splní sa, keď je knižnica pripravená; samo ju sťahovať nezačne. */
export const loroPripravene = new Promise<void>((s) => (ohlas = s))

async function priprav(): Promise<void> {
  // Súbor sa sťahuje a prekladá hneď, nečaká na kód, ktorý ho spustí. Keby prehliadač nevedel prekladať počas
  // sťahovania, dostane ho knižnica celý a poradí si sama.
  const subor = WebAssembly.compileStreaming(fetch(adresa)).catch(() => fetch(adresa))
  subor.catch(() => {})
  const { default: spusti } = await import('loro-crdt/web/loro_wasm.js')
  await spusti({ module_or_path: subor })
  hotova = true
  ohlas()
}

export const kniznica: Kniznica = {
  pripravena: () => hotova,
  priprav: () =>
    // Po neúspechu (napr. výpadok pri prvom otvorení) sa dá skúsiť znova.
    (priprava ??= priprav().catch((chyba: unknown) => {
      priprava = undefined
      throw chyba
    })),
}
