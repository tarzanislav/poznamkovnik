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
  textZablokuj,
  textZmazPriestor,
} from '@poznamkovnik/protokol'
import { ochranaPodpisu, overPodpisUctu, type Podpisany, type Podpisujuci, podpisUctu, uvadzaSa } from './karta'

export function vyrokZablokuj(identita: Podpisujuci, zariadenie: IdHex, cas: number): Bajty {
  const v = { identitaPk: uvadzaSa(identita), zariadenie, cas, ochrana: ochranaPodpisu(identita) }
  return kodujZablokuj(v, podpisUctu(identita, textZablokuj(v)))
}

/** Platí len výrok podpísaný MOJOU identitou pre MOJE zariadenie. */
export function overZablokovanie(vyrok: Uint8Array | undefined, mojaIdentita: Podpisany, zariadenie: IdHex): { cas: number } | undefined {
  if (vyrok === undefined) return undefined
  try {
    const v = dekodujZablokuj(vyrok)
    return v.zariadenie === zariadenie && overPodpisUctu(mojaIdentita, v) ? { cas: v.cas } : undefined
  } catch {
    return undefined
  }
}

export function vyrokZmazPriestor(identita: Podpisujuci, priestor: IdHex, cas: number): Bajty {
  const v = { priestor, cas, identitaPk: uvadzaSa(identita), ochrana: ochranaPodpisu(identita) }
  return kodujZmazPriestor(v, podpisUctu(identita, textZmazPriestor(v)))
}

/** `vlastnik`: pri súkromnom priestore moja identita, pri rodine jej jediný (hlavný) člen podľa hlavy reťaze. */
export function overZmazaniePriestoru(vyrok: Uint8Array | undefined, priestor: IdHex, vlastnik: Podpisany): { cas: number } | undefined {
  if (vyrok === undefined) return undefined
  try {
    const v = dekodujZmazPriestor(vyrok)
    return v.priestor === priestor && overPodpisUctu(vlastnik, v) ? { cas: v.cas } : undefined
  } catch {
    return undefined
  }
}
