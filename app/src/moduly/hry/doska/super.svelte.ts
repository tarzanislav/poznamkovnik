// SPDX-License-Identifier: MPL-2.0
// Ťah počítača: spustí sa sám, keď je na rade, a zruší sa, keď človek vráti ťah, dá prestávku alebo hru zavrie.

import { untrack } from 'svelte'
import { type Hladanie, premysli } from '../hladanie'
import { pockaj } from '../pohyb'

export function superNaTahu<T>(v: {
  /** Reaktívne: je na ťahu počítač? */
  naTahu: () => boolean
  hladaj: () => Hladanie<T>
  /** Najviac ms premýšľania; ťah príde najskôr po `aspon`, aby ho bolo vidno. */
  limit: number
  aspon?: number
  urob: (t: T) => void
}): { readonly premysla: boolean } {
  let premysla = $state(false)
  $effect(() => {
    if (!v.naTahu()) return
    let zrusene = false
    const h = untrack(v.hladaj)
    premysla = true
    void (async () => {
      const [t] = await Promise.all([pockaj(320).then(() => premysli(h, v.limit, () => zrusene)), pockaj(v.aspon ?? 720)])
      if (zrusene) return
      premysla = false
      if (t !== undefined) v.urob(t)
    })()
    return () => {
      zrusene = true
      premysla = false
    }
  })
  return {
    get premysla() {
      return premysla
    },
  }
}
