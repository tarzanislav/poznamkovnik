// SPDX-License-Identifier: MPL-2.0
import {
  type Bajty,
  dekodujKartu,
  dekodujKartu2,
  dekodujOsvedcenie,
  dekodujOsvedcenie2,
  type IdentitaPk2,
  type IdHex,
  kodujKartu,
  kodujKartu2,
  kodujOsvedcenie,
  kodujOsvedcenie2,
  naHex,
  type Karta,
  type Karta2,
  type Ochrana,
  type Osvedcenie,
  type Osvedcenie2,
  type PlatformaZariadenia,
  textKarty,
  textKarty2,
  textOsvedcenia,
  textOsvedcenia2,
  VERZIA_OCHRANY2,
} from '@poznamkovnik/protokol'
import { idClena, idZariadenia, type KluceUctu, type KluceUctu2, type KluceZariadenia, odtlacokIdentity } from './kluce'
import { ChybaSifry, overilPrehliadac, overPodpis, overPodpis2, type ParKlucov, podpis, podpis2, sha256 } from './primitiva'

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

/**
 * Patria uložená karta a osvedčenie k týmto kľúčom a sú podpísané identitou účtu? Podpisy overí prehliadač.
 * `false` znamená aj „nevie to povedať“; vtedy rozhodne `overOsvedcenie` a `overKartu`.
 */
export async function suVlastne(ucet: KluceUctu, kluce: KluceZariadenia, osvedcenie: Uint8Array, karta: Uint8Array): Promise<boolean> {
  const o = dekodujOsvedcenie(osvedcenie)
  const k = dekodujKartu(karta)
  const pk = ucet.identita.verejny
  if (!rovnake(o.identitaPk, pk) || !rovnake(k.identitaPk, pk) || !rovnake(k.ucetKxPk, ucet.kx.verejny) || !jeMojeOsvedcenie(o, kluce)) return false
  const platne = await Promise.all([overilPrehliadac(pk, o.text, o.podpis), overilPrehliadac(pk, k.text, k.podpis)])
  return platne.every(Boolean)
}

// ── Ochrana 2 (0026 §3) ──

export function vyrobKartu2(ucet: KluceUctu2, cas: number): Bajty {
  const k: Karta2 = {
    identita: { krivka: ucet.identita.krivka.verejny, pq: ucet.identita.pq.verejny },
    ucetKxPk: ucet.kx.verejny,
    ucetKemPk: ucet.kem.verejny,
    vydana: cas,
  }
  return kodujKartu2(k, podpis2(ucet.identita, textKarty2(k)))
}

export interface OverenaKarta2 extends Karta2 {
  readonly id: IdHex
  readonly odtlacok: Bajty
  readonly bajty: Bajty
}

/**
 * Vyhodí chybu, ak kartu nepodpísali oba kľúče, ktoré uvádza. Neznamená to, že patrí členovi s týmto Id: Id určuje
 * len krivka, preto volajúci porovná `odtlacok` s tým, ktorý má pripnutý.
 */
export function overKartu2(bajty: Uint8Array): OverenaKarta2 {
  // Tie isté karty sa čítajú pri každom štarte aj balíku; na slabom telefóne by opakované overenie bolo cítiť.
  const kluc = naHex(sha256(bajty))
  const je = overene.get(kluc)
  if (je !== undefined) return je
  const { text, podpis: p, ...k } = dekodujKartu2(bajty)
  if (!overPodpis2(k.identita, text, p)) throw new ChybaSifry('neplatná karta')
  const nova = { ...k, id: idClena(k.identita.krivka), odtlacok: odtlacokIdentity(k.identita), bajty: Uint8Array.from(bajty) }
  if (overene.size >= 100) overene.clear()
  overene.set(kluc, nova)
  return nova
}
const overene = new Map<string, OverenaKarta2>()

export function vyrobOsvedcenie2(
  ucet: Pick<KluceUctu2, 'identita' | 'odtlacok'>,
  zariadenie: { readonly podpisPk: Bajty; readonly podpisPqPk: Bajty; readonly kxPk: Bajty },
  platforma: PlatformaZariadenia,
  cas: number,
): Bajty {
  const o: Osvedcenie2 = {
    zarPodpisPk: zariadenie.podpisPk,
    zarPodpisPqPk: zariadenie.podpisPqPk,
    zarKxPk: zariadenie.kxPk,
    identitaPk: ucet.identita.krivka.verejny,
    odtlacokIdentity: ucet.odtlacok,
    platforma,
    vydane: cas,
  }
  return kodujOsvedcenie2(o, podpis2(ucet.identita, textOsvedcenia2(o)))
}

/** `karta` musí byť overená a pripnutá; osvedčenie samo nesie len odtlačok identity. */
export function overOsvedcenie2(bajty: Uint8Array, karta: Pick<OverenaKarta2, 'identita' | 'odtlacok'>): Osvedcenie2 & { readonly id: IdHex } {
  const { text, podpis: p, ...o } = dekodujOsvedcenie2(bajty)
  if (!rovnake(o.odtlacokIdentity, karta.odtlacok) || !rovnake(o.identitaPk, karta.identita.krivka) || !overPodpis2(karta.identita, text, p)) {
    throw new ChybaSifry('neplatné osvedčenie')
  }
  return { ...o, id: idZariadenia(o.zarPodpisPk) }
}

/** Karta ktoréhokoľvek formátu; rozlíši ich prvý bajt. */
export const overLubovolnuKartu = (bajty: Uint8Array): OverenaKarta | OverenaKarta2 => (bajty[0] === VERZIA_OCHRANY2 ? overKartu2(bajty) : overKartu(bajty))
/** Čím sa v zázname 0 uvádza zakladateľ, ktorého kartu som si pripol. */
export function zakladatelZKarty(bajty: Uint8Array): Bajty {
  const k = overLubovolnuKartu(bajty)
  return 'odtlacok' in k ? k.odtlacok : k.identitaPk
}

/** Kto podpisuje za účet: identita ochrany 1, alebo celé kľúče ochrany 2. Podľa toho vznikne aj formát. */
export type Podpisujuci = ParKlucov | Pick<KluceUctu2, 'identita' | 'odtlacok'>
export const ochranaPodpisu = (kto: Podpisujuci): Ochrana => ('odtlacok' in kto ? 2 : 1)
/** Čím sa v zázname, balíku a výroku uvedie. */
export const uvadzaSa = (kto: Podpisujuci): Bajty => ('odtlacok' in kto ? kto.odtlacok : kto.verejny)
export const podpisUctu = (kto: Podpisujuci, text: Uint8Array): Bajty => ('odtlacok' in kto ? podpis2(kto.identita, text) : podpis(kto.tajny, text))

/** Koho podpis čakám: samotný kľúč identity prijme len formát 1, identita s odtlačkom len formát 2. */
export type Podpisany = Uint8Array | { readonly identita: IdentitaPk2; readonly odtlacok: Uint8Array }
export function overPodpisUctu(kto: Podpisany, v: { readonly ochrana?: Ochrana; readonly identitaPk: Uint8Array; readonly text: Uint8Array; readonly podpis: Uint8Array }): boolean {
  if (kto instanceof Uint8Array) return (v.ochrana ?? 1) === 1 && rovnake(v.identitaPk, kto) && overPodpis(kto, v.text, v.podpis)
  return v.ochrana === 2 && rovnake(v.identitaPk, kto.odtlacok) && overPodpis2(kto.identita, v.text, v.podpis)
}

const rovnake = (a: Uint8Array, b: Uint8Array): boolean => a.length === b.length && a.every((x, i) => x === b[i])
