// SPDX-License-Identifier: MPL-2.0
// Priebeh Piškvoriek a hry Štyri v rade: kto je na ťahu, ťah počítača, vrátenie, pomoc a koniec. Kreslenie má každá svoje.

import { onDestroy, untrack } from 'svelte'
import { premysli } from '../hladanie'
import { nahodaZo, novyZarodok } from '../nahoda'
import type { Hrac, Stol } from '../rozhranie'
import { htxt } from '../texty.svelte'
import { zahraj } from '../zvuky.svelte'
import { CAS, type Farba, najdiTah, type Rady, type Uroven } from './rady'
import { superNaTahu } from './super.svelte'

export interface StavRadov {
  /** Políčka v poradí, ako sa na ne ťahalo. */
  readonly tahy: readonly number[]
}
export interface Polozeny {
  readonly pole: number
  readonly f: Farba
  /** Koľký ťah to bol. */
  readonly n: number
}

export function partiaRadov(stol: Stol<StavRadov>, nova: () => Rady, /** Po položení: zvuk a iskry. */ poTahu: (p: Polozeny, koniec: boolean) => void) {
  const { hraci, ulozene, obtaznost, volby } = untrack(() => stol)
  const sam = hraci.length === 1
  const ja: Farba = sam && volby['zacina'] === 'pocitac' ? -1 : 1
  const r = nahodaZo(novyZarodok())
  let zije = true
  onDestroy(() => (zije = false))

  /** Prehrá ťahy; `undefined`, keď niektorý nesedí s pravidlami. */
  function prehraj(tahy: readonly number[]): Rady | undefined {
    const h = nova()
    for (const [i, p] of tahy.entries()) {
      if (h.d[p] !== 0 || (h.pada && h.dno(p % h.stlpcov) !== p) || h.vyhral(1) || h.vyhral(-1)) return undefined
      h.poloz(p, i % 2 ? -1 : 1)
    }
    return h
  }
  let tahy = $state.raw<readonly number[]>(ulozene && Array.isArray(ulozene.tahy) && prehraj(ulozene.tahy) ? ulozene.tahy : [])
  let rada = $state<number>()
  let hlada = $state(false)

  const h = $derived(prehraj(tahy)!)
  const naTahu = $derived<Farba>(tahy.length % 2 ? -1 : 1)
  const vitaz = $derived<Farba | undefined>(h.vyhral(1) ? 1 : h.vyhral(-1) ? -1 : undefined)
  const rad = $derived(vitaz === undefined ? [] : h.rad())
  const koniec = $derived(vitaz !== undefined || h.volne().length === 0)
  const mojTah = $derived(!koniec && (!sam || naTahu === ja))

  const hrac = (f: Farba): Hrac => (sam ? (f === ja ? hraci[0]! : { meno: htxt().sach.pocitac, farba: 6 }) : f === 1 ? hraci[0]! : hraci[1]!)

  function urob(p: number) {
    const f = naTahu
    tahy = [...tahy, p]
    rada = undefined
    stol.uloz({ tahy })
    poTahu({ pole: p, f, n: tahy.length - 1 }, koniec)
    if (!koniec) return
    const s = htxt().stol
    if (vitaz === undefined) stol.koniec({ vyhra: false, nadpis: s.remiza, text: htxt().rady.plno }, 1200)
    else stol.koniec({ vyhra: !sam || vitaz === ja, ...(sam ? {} : { nadpis: s.vyhral(hrac(vitaz).meno) }), text: sam && vitaz !== ja ? htxt().sach.vyhralPocitac : htxt().rady[h.pada ? 'styri' : 'pat'] }, 1900)
  }
  const pc = superNaTahu<number>({ naTahu: () => sam && !koniec && naTahu !== ja && stol.bezi, hladaj: () => najdiTah(prehraj(tahy)!, naTahu, obtaznost as Uroven, r), limit: CAS[obtaznost as Uroven], urob })

  return {
    sam,
    ja,
    hrac,
    get tahy() { return tahy },
    get kamene(): readonly Polozeny[] { return tahy.map((pole, n) => ({ pole, n, f: n % 2 ? -1 : 1 })) },
    get naTahu() { return naTahu },
    get mojTah() { return mojTah },
    get koniec() { return koniec },
    get rad(): readonly number[] { return rad },
    get rada() { return rada },
    get premysla() { return pc.premysla },
    get smiePomoc() { return mojTah && !hlada },
    get smieVratit() { return !koniec && tahy.length > (sam && ja === -1 ? 1 : 0) },
    /** Najnižšie voľné políčko stĺpca. */
    dno: (s: number) => h.dno(s),
    urob(p: number): boolean {
      if (!mojTah || h.d[p] !== 0) return false
      urob(p)
      return true
    },
    vrat() {
      let n = tahy.length - 1
      if (sam) while (n > 0 && (n % 2 === 0 ? 1 : -1) !== ja) n--
      tahy = tahy.slice(0, Math.max(0, n))
      rada = undefined
      zahraj('spat')
      stol.uloz({ tahy })
    },
    async porad() {
      if (!mojTah || hlada) return
      hlada = true
      const pre = tahy
      const p = await premysli(najdiTah(prehraj(tahy)!, naTahu, 'tazka', nahodaZo(tahy.length)), 700, () => !zije || tahy !== pre)
      hlada = false
      if (p === undefined) return
      rada = p
      zahraj('pomoc')
    },
  }
}
