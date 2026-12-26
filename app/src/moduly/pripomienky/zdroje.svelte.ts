// SPDX-License-Identifier: MPL-2.0
import type { Clen, Pripomienka, Termin } from '@poznamkovnik/jadro'
import { jadro } from '../../lib/app.svelte'
import { sleduj, sledujVsetky } from '../../lib/sleduj.svelte'

/** Kým sa vec presúva medzi mojím priestorom a rodinou, je na chvíľu na oboch miestach s tým istým Id; platí novšia. */
function razKazdu<T extends Pripomienka | Termin>(veci: readonly T[]): readonly T[] {
  const v = new Map<string, T>()
  for (const x of veci) if (!v.has(x.id) || v.get(x.id)!.upravene <= x.upravene) v.set(x.id, x)
  return v.size === veci.length ? veci : [...v.values()]
}

/** Pripomienky a termíny zo všetkých priestorov a ľudia, ktorým sa dajú prideliť. Volať len pri vzniku komponentu. */
export function sledujUlohy() {
  const priestory = sleduj(() => jadro().priestory)
  const pripomienky = sledujVsetky<Pripomienka>(() => (priestory.hodnota ?? []).map((p) => p.pripomienky.vsetky))
  const terminy = sledujVsetky<Termin>(() => (priestory.hodnota ?? []).map((p) => p.terminy.vsetky))
  const jedinePripomienky = $derived(razKazdu(pripomienky.hodnota))
  const jedineTerminy = $derived(razKazdu(terminy.hodnota))
  return {
    get pripomienky() {
      return jedinePripomienky
    },
    get terminy() {
      return jedineTerminy
    },
    get nacitane() {
      return priestory.nacitane && pripomienky.nacitane && terminy.nacitane
    },
  }
}

/** Členovia rodiny; prázdne, keď rodina nie je alebo ma z nej odobrali. Vtedy sa o „Komu“ nikde nehovorí. */
export function sledujClenov(): { readonly hodnota: readonly Clen[] } {
  const rodina = sleduj(() => jadro().rodina.priestor)
  const clenovia = sleduj(() => jadro().rodina.clenovia)
  const ja = sleduj(() => jadro().rodina.ja)
  const v = $derived(rodina.hodnota && ja.hodnota && ja.hodnota.odobrany === undefined ? (clenovia.hodnota ?? []).filter((c) => c.odobrany === undefined) : [])
  return {
    get hodnota() {
      return v
    },
  }
}

/** Čas, ktorý sa sám posúva, aby vec prešla medzi zmeškané, aj keď sa na obrazovke nič nedeje. */
export function sledujCas(): { readonly teraz: number } {
  let teraz = $state(Date.now())
  $effect(() => {
    const tik = () => (teraz = Date.now())
    const casovac = setInterval(tik, 20_000)
    document.addEventListener('visibilitychange', tik)
    return () => {
      clearInterval(casovac)
      document.removeEventListener('visibilitychange', tik)
    }
  })
  return {
    get teraz() {
      return teraz
    },
  }
}
