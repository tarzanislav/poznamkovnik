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
  spoj,
  textNaBajty,
  vstupIdOdkazu,
  zB64,
  Zapisovac,
} from '@poznamkovnik/protokol'
import { objekt, textAleboNic } from '../dokumenty/hodnoty'
import { type DruhOdkazu, NAJDLHSI_ODKAZ, NAJDLHSIE_UDAJE } from '../rozhranie'
import { prvych16 } from '../sifrovanie/kluce'
import { ChybaSifry, hkdf, type ParKlucov, parDohody, parPodpisu, parZPrehliadaca, sha256 } from '../sifrovanie/primitiva'
import { odpecat, REZIA_PECATE, zapecat } from '../sifrovanie/zapecat'

export interface KluceAutora {
  readonly kx: ParKlucov
  readonly podpis: ParKlucov
  /** Verejná časť tak, ako sa píše do odkazy.json. */
  readonly verejny: string
}

/** Má ich každé zariadenie účtu a vráti ich aj záchranný kód. Serveru ani ľuďom neprezradia, o ktorý účet ide. */
export function kluceAutora(koren: Uint8Array): KluceAutora {
  const kx = parDohody(hkdf(koren, 'pn1-autor-kx'))
  const podpis = parPodpisu(hkdf(koren, 'pn1-autor-podpis'))
  return { kx, podpis, verejny: naB64(spoj(kx.verejny, podpis.verejny)) }
}

/** Patrí účet autorovi? Pýta sa pri každom otvorení, preto to spočíta prehliadač, ak vie (0003 §2). */
export async function jeUcetAutora(koren: Uint8Array, autor: string): Promise<boolean> {
  if (autor === '') return false
  const [kx, podpis] = await Promise.all([parZPrehliadaca('X25519', hkdf(koren, 'pn1-autor-kx')), parZPrehliadaca('Ed25519', hkdf(koren, 'pn1-autor-podpis'))])
  return (kx === undefined || podpis === undefined ? kluceAutora(koren).verejny : naB64(spoj(kx.verejny, podpis.verejny))) === autor
}

export const idOdkazu = (tajomstvo: Uint8Array): IdHex => prvych16(sha256(vstupIdOdkazu(tajomstvo)))

/**
 * Text bez znakov, ktoré nevidno alebo menia smer písania. Odkaz píše cudzí človek; autor má vidieť
 * presne to, čo v ňom je. Neúplné znaky (pol emoji) nahradí, aby mal text vždy platný zápis.
 */
export const cistyText = (text: string, najviac: number): string =>
  bajtyNaText(textNaBajty(text.replace(/\r\n?/gu, '\n').replace(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u200e\u200f\u2028-\u202e\u2066-\u2069]/gu, '').slice(0, najviac)))

/** `dĺžka (4) | JSON | nuly`, aby zapečatený balík mal jednu z pevných veľkostí. */
function dopln(obsah: unknown): Bajty {
  const json = new Zapisovac().premenne(textNaBajty(JSON.stringify(obsah))).hotovo()
  const velkost = LIMITY_ODKAZOV.velkosti.find((v) => v >= json.length + REZIA_PECATE)
  if (velkost === undefined) throw new RangeError('odkaz je priveľký')
  return spoj(json, new Uint8Array(velkost - REZIA_PECATE - json.length))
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
  /** Jednorazový kľúč, pre ktorý sa zapečatí odpoveď. */
  readonly odpovedPk: Uint8Array
}

const DRUHY: Readonly<Record<string, DruhOdkazu>> = { n: 'napad', c: 'chyba', p: 'pochvala' }
const ZNAK = { napad: 'n', chyba: 'c', pochvala: 'p' } as const satisfies Record<DruhOdkazu, string>

export const zapecatOdkaz = (kxAutora: Uint8Array, id: IdHex, o: ObsahOdkazu): Bajty =>
  zapecat(kxAutora, dopln({ v: 1, d: ZNAK[o.druh], t: o.text, ...(o.udaje === undefined ? {} : { u: o.udaje }), k: naB64(o.odpovedPk) }), aadOdkazu(id))

/** `undefined`, ak sa nedá otvoriť, má iný tvar alebo je z novšej verzie. Nikdy nevyhodí chybu. */
export function otvorOdkaz(kx: ParKlucov, id: IdHex, zapecatene: Uint8Array): ObsahOdkazu | undefined {
  try {
    const o = bezDoplnku(odpecat(kx, zapecatene, aadOdkazu(id)))
    const druh = DRUHY[String(o['d'])]
    const text = textAleboNic(o['t'])
    const udaje = textAleboNic(o['u'])
    if (o['v'] !== 1 || druh === undefined || text === undefined) return undefined
    return {
      druh,
      text: cistyText(text, NAJDLHSI_ODKAZ),
      ...(udaje === undefined ? {} : { udaje: cistyText(udaje, NAJDLHSIE_UDAJE) }),
      odpovedPk: zB64(textAleboNic(o['k']) ?? '', 32),
    }
  } catch {
    return undefined
  }
}

export const zapecatOdpoved = (odpovedPk: Uint8Array, id: IdHex, text: string): Bajty => zapecat(odpovedPk, dopln({ v: 1, t: text }), aadOdpovede(id))

/**
 * Odpoveď vie zapečatiť len ten, kto odkaz prečítal: verejný kľúč, na ktorý sa pečatí, je vnútri odkazu.
 * Server ju preto nevie podvrhnúť.
 */
export function otvorOdpoved(kx: ParKlucov, id: IdHex, zapecatene: Uint8Array): string | undefined {
  try {
    const o = bezDoplnku(odpecat(kx, zapecatene, aadOdpovede(id)))
    const text = textAleboNic(o['t'])
    return o['v'] !== 1 || text === undefined ? undefined : cistyText(text, NAJDLHSI_ODKAZ)
  } catch {
    return undefined
  }
}
