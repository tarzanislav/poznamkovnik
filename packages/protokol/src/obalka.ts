// SPDX-License-Identifier: MPL-2.0
import { type Bajty, Citac, spoj, textNaBajty, Zapisovac, zHex } from './bajty'
import { ChybaProtokolu, poskodene, velke } from './chyba'
import { LIMITY, VERZIA_OBALKY } from './konstanty'
import { DLZKA_PODPISU, UCEL } from './podpisy'
import { type CisloOkruhu, type IdHex, overOkruh } from './typy'

/** 1 zmena, 3 náhrobok, 4 zrušenie náhrobku; 2 je vyhradené pre snapshot (0002 §3, §6). */
export type DruhObalky = 1 | 3 | 4
export const DRUH_OBALKY = { zmena: 1, nahrobok: 3, zrusenieNahrobku: 4 } as const
/** Bit 0: server vyprázdni dokument hneď, bez koša. Len druh 3 v okruhu `dospeli`. */
export const PRIZNAK_HNED = 1

/** Všetko, čo stojí pred nonce; tieto bajty ostávajú aj po trvalom zmazaní. */
export interface HlavickaObalky {
  readonly druh: DruhObalky
  readonly dok: IdHex
  readonly okruh: CisloOkruhu
  readonly epocha: number
  /** Id zariadenia odosielateľa. */
  readonly zariadenie: IdHex
  readonly hned: boolean
}
export interface PlnaObalka extends HlavickaObalky {
  readonly prazdna: false
  readonly nonce: Bajty
  readonly sifrotext: Bajty
  readonly podpis: Bajty
}
/** Riadok vyprázdnený po trvalom zmazaní: na sieti má presne `DLZKA_HLAVICKY` bajtov (0002 §4.3). */
export interface PrazdnaObalka extends HlavickaObalky {
  readonly prazdna: true
}
export type Obalka = PlnaObalka | PrazdnaObalka

export const DLZKA_HLAVICKY = 1 + 1 + 16 + 1 + 4 + 16 + 1
const NONCE = 24
const TAG = 16
export const NAJKRATSIA_OBALKA = DLZKA_HLAVICKY + NONCE + 4 + TAG + DLZKA_PODPISU
/** Najdlhší šifrotext (aj so 16 bajtmi overenia), ktorý sa do obálky zmestí. */
export const NAJDLHSI_SIFROTEXT = LIMITY.obalka - (NAJKRATSIA_OBALKA - TAG)

export function kodujHlavicku(h: HlavickaObalky): Bajty {
  if (h.druh !== 1 && h.druh !== 3 && h.druh !== 4) throw poskodene('druh obálky')
  if (h.hned && (h.druh !== 3 || h.okruh !== 1)) throw poskodene('príznak hned sem nepatrí')
  return new Zapisovac()
    .u8(VERZIA_OBALKY)
    .u8(h.druh)
    .id(h.dok)
    .u8(overOkruh(h.okruh))
    .u32(h.epocha)
    .id(h.zariadenie)
    .u8(h.hned ? PRIZNAK_HNED : 0)
    .hotovo()
}

/** AAD šifry: účel, priestor a celá hlavička (0002 §3). */
export const aadObalky = (priestor: IdHex, h: HlavickaObalky): Bajty =>
  spoj(textNaBajty(UCEL.obalka), zHex(priestor, 16), kodujHlavicku(h))

/** Obálka bez podpisu: to, čo za účelom a priestorom podpisuje zariadenie. */
export function kodujBezPodpisu(h: HlavickaObalky, nonce: Uint8Array, sifrotext: Uint8Array): Bajty {
  if (sifrotext.length < TAG) throw poskodene('šifrotext je kratší než overovacia značka')
  if (sifrotext.length > NAJDLHSI_SIFROTEXT) throw velke('obálka je väčšia než limit')
  return spoj(kodujHlavicku(h), new Zapisovac().pevne(nonce, NONCE).premenne(sifrotext).hotovo())
}

/** `bezPodpisu` je výstup `kodujBezPodpisu`, alebo celá obálka bez posledných 64 bajtov. */
export const textObalky = (priestor: IdHex, bezPodpisu: Uint8Array): Bajty =>
  spoj(textNaBajty(UCEL.obalka), zHex(priestor, 16), bezPodpisu)

export const pripojPodpis = (bezPodpisu: Uint8Array, podpis: Uint8Array): Bajty =>
  spoj(bezPodpisu, new Zapisovac().pevne(podpis, DLZKA_PODPISU).hotovo())

/**
 * Text, nad ktorým treba overiť podpis prijatej plnej obálky. Pracuje priamo s prijatými bajtmi,
 * nič neskladá nanovo.
 */
export const textPrijatejObalky = (priestor: IdHex, obalka: Uint8Array): Bajty =>
  textObalky(priestor, obalka.subarray(0, obalka.length - DLZKA_PODPISU))

export function dekodujObalku(bajty: Uint8Array): Obalka {
  if (bajty.length > LIMITY.obalka) throw velke('obálka je väčšia než limit')
  const c = new Citac(bajty)
  if (c.u8() !== VERZIA_OBALKY) throw new ChybaProtokolu('verzia', 'neznáma verzia obálky')
  const druh = c.u8()
  if (druh !== 1 && druh !== 3 && druh !== 4) throw new ChybaProtokolu('verzia', 'neznámy druh obálky')
  const dok = c.id()
  const okruh = overOkruh(c.u8())
  const epocha = c.u32()
  const zariadenie = c.id()
  const priznaky = c.u8()
  if (priznaky !== 0 && priznaky !== PRIZNAK_HNED) throw new ChybaProtokolu('verzia', 'neznáme príznaky obálky')
  const hned = priznaky === PRIZNAK_HNED
  if (hned && (druh !== 3 || okruh !== 1)) throw poskodene('príznak hned sem nepatrí')
  const hlavicka: HlavickaObalky = { druh, dok, okruh, epocha, zariadenie, hned }
  if (c.zostava === 0) {
    if (druh !== 1) throw poskodene('vyprázdniť sa dá len zmena')
    return { ...hlavicka, prazdna: true }
  }
  const nonce = c.pevne(NONCE)
  const sifrotext = c.premenne(NAJDLHSI_SIFROTEXT)
  if (sifrotext.length < TAG) throw poskodene('šifrotext je kratší než overovacia značka')
  const podpis = c.pevne(DLZKA_PODPISU)
  c.koniec()
  return { ...hlavicka, prazdna: false, nonce, sifrotext, podpis }
}
