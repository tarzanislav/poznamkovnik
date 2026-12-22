// SPDX-License-Identifier: MPL-2.0
//
// Výroky podpísané identitou: jediné dôkazy, na ktoré klient smie mazať miestne dáta (0003 §1).
// Overenie vracia `undefined` pri čomkoľvek nesprávnom; volajúci vtedy NIČ nemaže.

import {
  type Bajty,
  dekodujZablokuj,
  dekodujZmazPriestor,
  type IdHex,
  kodujZablokuj,
  kodujZmazPriestor,
  rovnakeBajty,
  textZablokuj,
  textZmazPriestor,
} from '@poznamkovnik/protokol'
import { overPodpis, type ParKlucov, podpis } from './primitiva'

export function vyrokZablokuj(identita: ParKlucov, zariadenie: IdHex, cas: number): Bajty {
  const v = { identitaPk: identita.verejny, zariadenie, cas }
  return kodujZablokuj(v, podpis(identita.tajny, textZablokuj(v)))
}

/** Platí len výrok podpísaný MOJOU identitou pre MOJE zariadenie. */
export function overZablokovanie(vyrok: Uint8Array | undefined, mojaIdentita: Uint8Array, zariadenie: IdHex): { cas: number } | undefined {
  if (vyrok === undefined) return undefined
  try {
    const v = dekodujZablokuj(vyrok)
    if (!rovnakeBajty(v.identitaPk, mojaIdentita) || v.zariadenie !== zariadenie) return undefined
    return overPodpis(mojaIdentita, v.text, v.podpis) ? { cas: v.cas } : undefined
  } catch {
    return undefined
  }
}

export function vyrokZmazPriestor(identita: ParKlucov, priestor: IdHex, cas: number): Bajty {
  const v = { priestor, cas, identitaPk: identita.verejny }
  return kodujZmazPriestor(v, podpis(identita.tajny, textZmazPriestor(v)))
}

/** `vlastnik`: pri súkromnom priestore moja identita, pri rodine jej jediný (hlavný) člen podľa hlavy reťaze. */
export function overZmazaniePriestoru(vyrok: Uint8Array | undefined, priestor: IdHex, vlastnik: Uint8Array): { cas: number } | undefined {
  if (vyrok === undefined) return undefined
  try {
    const v = dekodujZmazPriestor(vyrok)
    if (v.priestor !== priestor || !rovnakeBajty(v.identitaPk, vlastnik)) return undefined
    return overPodpis(vlastnik, v.text, v.podpis) ? { cas: v.cas } : undefined
  } catch {
    return undefined
  }
}
