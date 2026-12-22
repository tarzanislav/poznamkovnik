// SPDX-License-Identifier: MPL-2.0
import {
  type Bajty,
  dekodujKartu,
  dekodujOsvedcenie,
  type IdHex,
  kodujKartu,
  kodujOsvedcenie,
  type Karta,
  type Osvedcenie,
  type PlatformaZariadenia,
  textKarty,
  textOsvedcenia,
} from '@poznamkovnik/protokol'
import { idClena, idZariadenia, type KluceUctu, type KluceZariadenia } from './kluce'
import { ChybaSifry, overPodpis, podpis } from './primitiva'

/** Karta člena: identita a kľúč na zapečatenie, podpísané identitou. */
export function vyrobKartu(ucet: KluceUctu, cas: number): Bajty {
  const k: Karta = { identitaPk: ucet.identita.verejny, ucetKxPk: ucet.kx.verejny, vydana: cas }
  return kodujKartu(k, podpis(ucet.identita.tajny, textKarty(k)))
}

export interface OverenaKarta extends Karta {
  readonly id: IdHex
  readonly bajty: Bajty
}

/** Vyhodí chybu, ak karta nie je podpísaná identitou, ktorú sama uvádza. */
export function overKartu(bajty: Uint8Array): OverenaKarta {
  const k = dekodujKartu(bajty)
  if (!overPodpis(k.identitaPk, k.text, k.podpis)) throw new ChybaSifry('neplatná karta')
  return {
    identitaPk: k.identitaPk,
    ucetKxPk: k.ucetKxPk,
    vydana: k.vydana,
    id: idClena(k.identitaPk),
    bajty: Uint8Array.from(bajty),
  }
}

/** Osvedčenie zariadenia podpisuje identita účtu; ním sa zariadenie preukazuje serveru. */
export function vyrobOsvedcenie(
  ucet: Pick<KluceUctu, 'identita'>,
  zariadenie: { readonly podpisPk: Bajty; readonly kxPk: Bajty },
  platforma: PlatformaZariadenia,
  cas: number,
): Bajty {
  const o: Osvedcenie = {
    zarPodpisPk: zariadenie.podpisPk,
    zarKxPk: zariadenie.kxPk,
    identitaPk: ucet.identita.verejny,
    platforma,
    vydane: cas,
  }
  return kodujOsvedcenie(o, podpis(ucet.identita.tajny, textOsvedcenia(o)))
}

export interface OvereneOsvedcenie extends Osvedcenie {
  readonly id: IdHex
}

export function overOsvedcenie(bajty: Uint8Array, identitaPk: Uint8Array): OvereneOsvedcenie {
  const o = dekodujOsvedcenie(bajty)
  if (!rovnake(o.identitaPk, identitaPk) || !overPodpis(identitaPk, o.text, o.podpis)) {
    throw new ChybaSifry('neplatné osvedčenie')
  }
  return {
    zarPodpisPk: o.zarPodpisPk,
    zarKxPk: o.zarKxPk,
    identitaPk: o.identitaPk,
    platforma: o.platforma,
    vydane: o.vydane,
    id: idZariadenia(o.zarPodpisPk),
  }
}

/** Osvedčenie patrí presne tomuto zariadeniu (0003 §5.3 krok 5). */
export function jeMojeOsvedcenie(o: Osvedcenie, moje: KluceZariadenia): boolean {
  return rovnake(o.zarPodpisPk, moje.podpis.verejny) && rovnake(o.zarKxPk, moje.kx.verejny)
}

const rovnake = (a: Uint8Array, b: Uint8Array): boolean => a.length === b.length && a.every((x, i) => x === b[i])
