// SPDX-License-Identifier: MPL-2.0
//
// Obsah odkazu autorovi a jeho odpovede (0005): kľúče, zapečatenie a doplnenie na pevnú veľkosť.
// Reťazce účelu sú nemenné (docs/nemenne-hodnoty.md).

import {
  aadOdkazu,
  aadOdpovede,
  type Bajty,
  bajtyNaText,
  type IdHex,
  LIMITY_ODKAZOV,
  naB64,
  type PrijemcaOdkazov,
  spoj,
  textNaBajty,
  vstupIdOdkazu,
  zapisKlucaAutora,
  zB64,
  Zapisovac,
} from '@poznamkovnik/protokol'
import { objekt, textAleboNic } from '../dokumenty/hodnoty'
import { type DruhOdkazu, NAJDLHSI_ODKAZ, NAJDLHSIE_UDAJE } from '../rozhranie'
import { prvych16 } from '../sifrovanie/kluce'
import {
  ChybaSifry, desifruj, DLZKA_NONCE, DLZKA_ZNACKY, hkdf, nahodne, parDohody, type ParPodpisu2, parPodpisu, parPodpisuPq, parZapuzdrenia, parZPrehliadaca, rovnakeTajne, sha256, sifruj,
} from '../sifrovanie/primitiva'
import { odpecat2, type Prijemca, REZIA_PECATE2, zapecat2 } from '../sifrovanie/zapecat'

export interface KluceAutora {
  /** Otvára odkazy. */
  readonly pecat: Prijemca
  /** Podpisuje požiadavky na server. */
  readonly podpis: ParPodpisu2
  /** Verejná časť tak, ako sa píše do odkazy.json. */
  readonly verejny: string
}

const UCEL_KX = 'pn2-autor-kx'
/** Má ich každé zariadenie účtu a vráti ich aj záchranný kód. Serveru ani ľuďom neprezradia, o ktorý účet ide. */
export function kluceAutora(koren: Uint8Array): KluceAutora {
  const pecat = { kx: parDohody(hkdf(koren, UCEL_KX)), kem: parZapuzdrenia(hkdf(koren, 'pn2-autor-kem', undefined, 64)) }
  const podpis = { krivka: parPodpisu(hkdf(koren, 'pn2-autor-podpis')), pq: parPodpisuPq(hkdf(koren, 'pn2-autor-podpis-pq')) }
  return {
    pecat,
    podpis,
    verejny: zapisKlucaAutora({ kx: pecat.kx.verejny, kem: pecat.kem.verejny }, { krivka: podpis.krivka.verejny, pq: podpis.pq.verejny }),
  }
}

/**
 * Patrí účet autorovi? Pýta sa pri každom otvorení, preto stačí krivka, ktorú spočíta prehliadač, ak vie (0003 §2).
 * Ostatné kľúče sú z toho istého koreňa; kto má tento, má aj tie.
 */
export async function jeUcetAutora(koren: Uint8Array, autor: PrijemcaOdkazov | undefined): Promise<boolean> {
  if (autor === undefined) return false
  const tajny = hkdf(koren, UCEL_KX)
  return rovnakeTajne(((await parZPrehliadaca('X25519', tajny)) ?? parDohody(tajny)).verejny, autor.kx)
}

export const idOdkazu = (tajomstvo: Uint8Array): IdHex => prvych16(sha256(vstupIdOdkazu(tajomstvo)))

/**
 * Text bez znakov, ktoré nevidno alebo menia smer písania. Odkaz píše cudzí človek; autor má vidieť
 * presne to, čo v ňom je. Neúplné znaky (pol emoji) nahradí, aby mal text vždy platný zápis.
 */
export const cistyText = (text: string, najviac: number): string =>
  bajtyNaText(textNaBajty(text.replace(/\r\n?/gu, '\n').replace(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u200e\u200f\u2028-\u202e\u2066-\u2069]/gu, '').slice(0, najviac)))

/** `dĺžka (4) | JSON | nuly`, aby zapečatený balík mal jednu z pevných veľkostí. `rezia`: čo k tomu pridá šifrovanie. */
function dopln(obsah: unknown, rezia: number): Bajty {
  const json = new Zapisovac().premenne(textNaBajty(JSON.stringify(obsah))).hotovo()
  const velkost = LIMITY_ODKAZOV.velkosti.find((v) => v >= json.length + rezia)
  if (velkost === undefined) throw new RangeError('odkaz je priveľký')
  return spoj(json, new Uint8Array(velkost - rezia - json.length))
}
function bezDoplnku(b: Uint8Array): Record<string, unknown> {
  const dlzka = new DataView(b.buffer, b.byteOffset, b.byteLength).getUint32(0)
  if (dlzka > b.length - 4) throw new ChybaSifry('odkaz nemá správny tvar')
  return objekt(JSON.parse(bajtyNaText(b.subarray(4, 4 + dlzka))))
}

export interface ObsahOdkazu {
  readonly druh: DruhOdkazu
  readonly text: string
  readonly udaje?: string
  /** Jednorazový kľúč, ktorým autor zašifruje odpoveď. Pozná ho len ten, kto odkaz napísal, a ten, kto ho vie otvoriť. */
  readonly klucOdpovede: Uint8Array
}

const DRUHY: Readonly<Record<string, DruhOdkazu>> = { n: 'napad', c: 'chyba', p: 'pochvala', d: 'doplnit' }
const ZNAK = { napad: 'n', chyba: 'c', pochvala: 'p', doplnit: 'd' } as const satisfies Record<DruhOdkazu, string>

export const zapecatOdkaz = (autor: PrijemcaOdkazov, id: IdHex, o: ObsahOdkazu): Bajty =>
  zapecat2(autor, dopln({ v: 1, d: ZNAK[o.druh], t: o.text, ...(o.udaje === undefined ? {} : { u: o.udaje }), k: naB64(o.klucOdpovede) }, REZIA_PECATE2), aadOdkazu(id))

/** `undefined`, ak sa nedá otvoriť, má iný tvar alebo je z novšej verzie. Nikdy nevyhodí chybu. */
export function otvorOdkaz(pecat: Prijemca, id: IdHex, zapecatene: Uint8Array): ObsahOdkazu | undefined {
  try {
    const o = bezDoplnku(odpecat2(pecat, zapecatene, aadOdkazu(id)))
    const druh = DRUHY[String(o['d'])]
    const text = textAleboNic(o['t'])
    const udaje = textAleboNic(o['u'])
    if (o['v'] !== 1 || druh === undefined || text === undefined) return undefined
    return {
      druh,
      text: cistyText(text, NAJDLHSI_ODKAZ),
      ...(udaje === undefined ? {} : { udaje: cistyText(udaje, NAJDLHSIE_UDAJE) }),
      klucOdpovede: zB64(textAleboNic(o['k']) ?? '', 32),
    }
  } catch {
    return undefined
  }
}

const REZIA_ODPOVEDE = DLZKA_NONCE + DLZKA_ZNACKY
export function zapecatOdpoved(kluc: Uint8Array, id: IdHex, text: string): Bajty {
  const nonce = nahodne(DLZKA_NONCE)
  return spoj(nonce, sifruj(kluc, nonce, dopln({ v: 1, t: text }, REZIA_ODPOVEDE), aadOdpovede(id)))
}

/**
 * Odpoveď vie zašifrovať len ten, kto odkaz prečítal: jej kľúč vznikol pri písaní odkazu a je vnútri neho.
 * Server ju preto nevie prečítať ani podvrhnúť.
 */
export function otvorOdpoved(kluc: Uint8Array, id: IdHex, zapecatene: Uint8Array): string | undefined {
  try {
    const o = bezDoplnku(desifruj(kluc, zapecatene.subarray(0, DLZKA_NONCE), zapecatene.subarray(DLZKA_NONCE), aadOdpovede(id)))
    const text = textAleboNic(o['t'])
    return o['v'] !== 1 || text === undefined ? undefined : cistyText(text, NAJDLHSI_ODKAZ)
  } catch {
    return undefined
  }
}
