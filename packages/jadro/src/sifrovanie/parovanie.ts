// SPDX-License-Identifier: MPL-2.0
//
// Šifrovacia časť párovania (0003 §5.2): QR kód, kanál, záväzok a kontrolný kód.
// Priebeh a pravidlá obrazoviek sú v `ucet/relacia.ts`.
//
// Kanál má dve časti. Úvod šifruje kľúč z `T`, teda z QR kódu, ktorý mohol niekto odfotiť. V úvode si strany
// vymenia čerstvé verejné kľúče a kontrolné číslice sa počítajú práve z neho. Všetko po ňom šifruje kľúč
// zo spoločného tajomstva týchto kľúčov: číslice tak overujú aj to, čo sa pošle až po nich.

import {
  type Bajty,
  bajtyNaText,
  Citac,
  type IdHex, type Ochrana,
  naB64,
  spoj,
  textNaBajty,
  Zapisovac,
  zB64,
  zHex,
} from '@poznamkovnik/protokol'
import { nahodneIdDokumentu } from './kluce'
import { ChybaSifry, desifruj, DLZKA_NONCE, dohoda, hkdf, nahodne, type ParKlucov, parDohody, rovnakeTajne, sha256, sifruj } from './primitiva'

export const PREDPONA_QR = 'PN1:'
const VERZIA_QR = 1

/** 1 zariadenie, 2 člen; 3 je vyhradené pre vstup odkazom (0003 §5.6). */
export type UcelQr = 'zariadenie' | 'clen'
const CISLO_UCELU: Readonly<Record<UcelQr, number>> = { zariadenie: 1, clen: 2 }

export interface ObsahQr {
  readonly ucel: UcelQr
  readonly schranka: IdHex
  /** Tajomstvo z QR kódu. Samo nestačí na nič: tajomstvá sa pečatia pre kľúč príjemcu. */
  readonly t: Bajty
}

export const novyObsahQr = (ucel: UcelQr): ObsahQr => ({ ucel, schranka: nahodneIdDokumentu(), t: nahodne(32) })

export function kodujQr(q: ObsahQr): string {
  return (
    PREDPONA_QR +
    naB64(new Zapisovac().u8(VERZIA_QR).u8(CISLO_UCELU[q.ucel]).pevne(zHex(q.schranka, 16), 16).pevne(q.t, 32).hotovo())
  )
}

/** Vráti `undefined`, ak text nie je platný kód Poznámkovníka. */
export function dekodujQr(text: string): ObsahQr | undefined {
  if (!text.startsWith(PREDPONA_QR)) return undefined
  try {
    const c = new Citac(zB64(text.slice(PREDPONA_QR.length)))
    if (c.u8() !== VERZIA_QR) return undefined
    const cislo = c.u8()
    const ucel = cislo === 1 ? 'zariadenie' : cislo === 2 ? 'clen' : undefined
    if (ucel === undefined) return undefined
    const q = { ucel, schranka: c.id(), t: c.pevne(32) } as const
    c.koniec()
    return q
  } catch {
    return undefined
  }
}

export type StranaQr = 'ukazuje' | 'snima'
const druhaStrana = (s: StranaQr): StranaQr => (s === 'ukazuje' ? 'snima' : 'ukazuje')
const UCEL_PO_UVODE: Readonly<Record<StranaQr, string>> = { ukazuje: 'pn1-par-overeny-ukazuje', snima: 'pn1-par-overeny-snima' }

/** Kľúč úvodných správ, ktoré posiela daná strana. */
const klucSmeru = (q: ObsahQr, kto: StranaQr): Bajty =>
  hkdf(q.t, kto === 'ukazuje' ? 'pn1-par-ukazuje' : 'pn1-par-snima', zHex(q.schranka, 16))

/**
 * Šifrovaný kanál cez schránku. Poradové číslo je v AAD a každá strana ho počíta sama, takže
 * zopakovaná, vynechaná alebo prehodená správa sa neotvorí a párovanie skončí.
 */
export class KanalParovania {
  #moj: Bajty
  #druhy: Bajty
  #odoslane = 0
  #prijate = 0

  constructor(
    readonly qr: ObsahQr,
    readonly ja: StranaQr,
  ) {
    this.#moj = klucSmeru(qr, ja)
    this.#druhy = klucSmeru(qr, druhaStrana(ja))
  }

  /**
   * Koniec úvodu. Odteraz oba smery šifruje kľúč, ktorý kto pozná len `T`, nevypočíta: správu po číslicach
   * neprečíta ani nepodvrhne. Ak niekto vymenil čerstvý kľúč už v úvode, nesedia číslice.
   */
  poUvode(cerstvy: ParKlucov, cerstvyDruhej: Uint8Array, uvod: Uint8Array): void {
    const zdroj = spoj(dohoda(cerstvy.tajny, cerstvyDruhej), this.qr.t)
    this.#moj = hkdf(zdroj, UCEL_PO_UVODE[this.ja], uvod)
    this.#druhy = hkdf(zdroj, UCEL_PO_UVODE[druhaStrana(this.ja)], uvod)
  }

  #aad(cislo: number): Bajty {
    return new Zapisovac().ucel('pn1-par').u32(cislo).u8(CISLO_UCELU[this.qr.ucel]).hotovo()
  }

  zasifruj(sprava: object): Bajty {
    const nonce = nahodne(DLZKA_NONCE)
    return spoj(nonce, sifruj(this.#moj, nonce, textNaBajty(JSON.stringify(sprava)), this.#aad(this.#odoslane++)))
  }

  otvor(ramec: Uint8Array): Record<string, unknown> {
    if (ramec.length < DLZKA_NONCE) throw new ChybaSifry('správa sa nedá otvoriť')
    const text = desifruj(this.#druhy, ramec.subarray(0, DLZKA_NONCE), ramec.subarray(DLZKA_NONCE), this.#aad(this.#prijate++))
    const j: unknown = JSON.parse(bajtyNaText(text))
    if (typeof j !== 'object' || j === null || Array.isArray(j)) throw new ChybaSifry('správa sa nedá otvoriť')
    return j as Record<string, unknown>
  }
}

/** Čerstvý pár X25519 na jedno párovanie; verejný kľúč ide v prvej správe. */
export const cerstvyPar = (): ParKlucov => parDohody(nahodne(32))

/** Snímajúci sa svojím náhodným číslom zaviaže skôr, než uvidí číslo ukazujúceho (P2). */
export const zavazok = (rs: Uint8Array): Bajty => sha256(textNaBajty('pn1-par-zavazok'), rs)
export const sediZavazok = (rs: Uint8Array, z: Uint8Array): boolean => rovnakeTajne(zavazok(rs), z)

export interface KontrolneKody {
  /** Prvých šesť číslic: ukazuje ich prijímajúca strana, odovzdávajúca ich opisuje. */
  readonly prijimajuca: string
  /** Druhých šesť: ukazuje ich odovzdávajúca strana. */
  readonly odovzdavajuca: string
}

/**
 * Odtlačok celého úvodu. `prvaSnima` a `prvaUkazuje` sú rámce prvých správ presne tak, ako išli cez schránku;
 * sú v nich predstavenia, záväzok aj čerstvé kľúče oboch strán.
 */
export const odtlacokUvodu = (prvaSnima: Uint8Array, prvaUkazuje: Uint8Array, rs: Uint8Array, ru: Uint8Array): Bajty =>
  sha256(new Zapisovac().premenne(prvaSnima).premenne(prvaUkazuje).pevne(rs, 32).pevne(ru, 32).hotovo())

export function kontrolneKody(t: Uint8Array, uvod: Uint8Array): KontrolneKody {
  const b = hkdf(t, 'pn1-par-kod', uvod, 16)
  let n = 0n
  for (const x of b) n = (n << 8n) | BigInt(x)
  const cislice = (n % 1_000_000_000_000n).toString().padStart(12, '0')
  return { prijimajuca: cislice.slice(0, 6), odovzdavajuca: cislice.slice(6) }
}

/** AAD zapečateného účtu: viaže ho na toto párovanie a na podpisový kľúč nového zariadenia. */
export const aadUctu = (schranka: IdHex, zarPodpisPk: Uint8Array, pecat: Ochrana = 1): Bajty =>
  new Zapisovac().ucel(pecat === 1 ? 'pn1-koren' : 'pn2-koren').id(schranka).pevne(zarPodpisPk, 32).hotovo()

/** AAD zapečatených kľúčov rodiny: viaže ich na toto párovanie a na identitu nového člena. */
export const aadVstupu = (schranka: IdHex, identitaPk: Uint8Array, pecat: Ochrana = 1): Bajty =>
  new Zapisovac().ucel(pecat === 1 ? 'pn1-vstup' : 'pn2-vstup').id(schranka).pevne(identitaPk, 32).hotovo()
