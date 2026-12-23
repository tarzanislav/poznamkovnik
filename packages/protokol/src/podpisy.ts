// SPDX-License-Identifier: MPL-2.0
//
// Kanonické bajty na podpis a odvodenie (0003 §2.1). Balík sám nepodpisuje ani neoveruje:
// klient používa @noble, server WebCrypto. Oba podpisujú presne tieto bajty.
//
// Každý text sa začína vlastným reťazcom účelu (ASCII, bez dĺžky). Žiadny účel podpisu nie je
// začiatkom iného, polia za ním majú pevnú dĺžku alebo 4-bajtovú dĺžku pred sebou, takže
// podpis jedného účelu sa nedá vydávať za iný.

import { type Bajty, Citac, spoj, textNaBajty, Zapisovac } from './bajty'
import { ChybaProtokolu, poskodene } from './chyba'
import { LIMITY, VERZIA_KARTY, VERZIA_OSVEDCENIA } from './konstanty'
import {
  type CisloOkruhu,
  DRUH_PRIESTORU,
  type DruhPriestoruNaSieti,
  type IdHex,
  overOkruh,
  PLATFORMA,
  type PlatformaZariadenia,
  ROLA,
  type RolaClena,
  UKON,
  type UkonClenstva,
} from './typy'

export const UCEL = {
  karta: 'pn1-karta',
  osvedcenie: 'pn1-osvedcenie',
  ahoj: 'pn1-ahoj',
  zaloz: 'pn1-zaloz',
  obalka: 'pn1-obalka',
  clenstvo: 'pn1-clenstvo',
  epocha: 'pn1-epocha',
  zablokuj: 'pn1-zablokuj',
  zmazPriestor: 'pn1-zmaz-priestor',
  priloha: 'pn1-priloha',
  zachranaPrepis: 'pn1-zachrana-prepis',
  autor: 'pn1-autor',
} as const

/** Účely odtlačkov, z ktorých vzniká Id (prvých 16 bajtov SHA-256). */
export const UCEL_ID = {
  sukromny: 'pn1-sukromny',
  clen: 'pn1-clen',
  zariadenie: 'pn1-zariadenie',
} as const

const KLUC = 32
const ODTLACOK = 32
const PODPIS = 64
export const DLZKA_PODPISU = PODPIS
export const DLZKA_NONCE_VYZVY = 32
/** Hlava reťaze pred záznamom 0 a hlava súkromného priestoru, ktorý reťaz nemá. */
export const NULOVA_HLAVA: Bajty = new Uint8Array(ODTLACOK)

// ── Vstupy pre Id: Id = prvých 16 bajtov SHA-256 z týchto bajtov ──

/** Id súkromného priestoru (0003 §3). */
export const vstupIdSukromneho = (identitaPk: Uint8Array): Bajty =>
  new Zapisovac().ucel(UCEL_ID.sukromny).pevne(identitaPk, KLUC).hotovo()
/** Id člena (0003 §3). */
export const vstupIdClena = (identitaPk: Uint8Array): Bajty =>
  new Zapisovac().ucel(UCEL_ID.clen).pevne(identitaPk, KLUC).hotovo()
/** Id zariadenia je viazané na jeho podpisový kľúč, aby si ho nikto nevedel zvoliť (0003 §3). */
export const vstupIdZariadenia = (zarPodpisPk: Uint8Array): Bajty =>
  new Zapisovac().ucel(UCEL_ID.zariadenie).pevne(zarPodpisPk, KLUC).hotovo()

// ── Karta člena ──

export interface Karta {
  readonly identitaPk: Bajty
  readonly ucetKxPk: Bajty
  readonly vydana: number
}
export const DLZKA_KARTY = 1 + KLUC + KLUC + 8 + PODPIS

export const textKarty = (k: Karta): Bajty => spoj(textNaBajty(UCEL.karta), teloKarty(k))

const teloKarty = (k: Karta): Bajty =>
  new Zapisovac().u8(VERZIA_KARTY).pevne(k.identitaPk, KLUC).pevne(k.ucetKxPk, KLUC).cas(k.vydana).hotovo()

export const kodujKartu = (k: Karta, podpis: Uint8Array): Bajty =>
  new Zapisovac().pevne(teloKarty(k), DLZKA_KARTY - PODPIS).pevne(podpis, PODPIS).hotovo()

/** Overiť treba podpis `identitaPk` nad `text`. */
export function dekodujKartu(bajty: Uint8Array): Karta & { readonly text: Bajty; readonly podpis: Bajty } {
  const c = new Citac(bajty)
  overVerziu(c.u8(), VERZIA_KARTY)
  const karta = { identitaPk: c.pevne(KLUC), ucetKxPk: c.pevne(KLUC), vydana: c.cas() }
  const podpis = c.pevne(PODPIS)
  c.koniec()
  return { ...karta, text: textKarty(karta), podpis }
}

// ── Osvedčenie zariadenia ──

export interface Osvedcenie {
  readonly zarPodpisPk: Bajty
  readonly zarKxPk: Bajty
  readonly identitaPk: Bajty
  readonly platforma: PlatformaZariadenia
  readonly vydane: number
}
export const DLZKA_OSVEDCENIA = 1 + KLUC * 3 + 1 + 8 + PODPIS

const teloOsvedcenia = (o: Osvedcenie): Bajty =>
  new Zapisovac()
    .u8(VERZIA_OSVEDCENIA)
    .pevne(o.zarPodpisPk, KLUC)
    .pevne(o.zarKxPk, KLUC)
    .pevne(o.identitaPk, KLUC)
    .u8(PLATFORMA.naCislo(o.platforma))
    .cas(o.vydane)
    .hotovo()

export const textOsvedcenia = (o: Osvedcenie): Bajty => spoj(textNaBajty(UCEL.osvedcenie), teloOsvedcenia(o))

export const kodujOsvedcenie = (o: Osvedcenie, podpis: Uint8Array): Bajty =>
  new Zapisovac().pevne(teloOsvedcenia(o), DLZKA_OSVEDCENIA - PODPIS).pevne(podpis, PODPIS).hotovo()

/** Overiť treba podpis `identitaPk` nad `text`. */
export function dekodujOsvedcenie(bajty: Uint8Array): Osvedcenie & { readonly text: Bajty; readonly podpis: Bajty } {
  const c = new Citac(bajty)
  overVerziu(c.u8(), VERZIA_OSVEDCENIA)
  const o = {
    zarPodpisPk: c.pevne(KLUC),
    zarKxPk: c.pevne(KLUC),
    identitaPk: c.pevne(KLUC),
    platforma: PLATFORMA.zCisla(c.u8()),
    vydane: c.cas(),
  }
  const podpis = c.pevne(PODPIS)
  c.koniec()
  return { ...o, text: textOsvedcenia(o), podpis }
}

// ── Prihlásenie a založenie priestoru (podpisuje zariadenie) ──

export const textAhoj = (priestor: IdHex, nonce: Uint8Array): Bajty =>
  new Zapisovac().ucel(UCEL.ahoj).id(priestor).pevne(nonce, DLZKA_NONCE_VYZVY).hotovo()

/**
 * `hlava` = SHA-256 posledného posielaného záznamu reťaze; pri súkromnom priestore `NULOVA_HLAVA`.
 * `nonce` z výzvy je v podpise preto, že správa `zaloz` spojenie zároveň prihlási.
 */
export const textZaloz = (
  priestor: IdHex,
  nonce: Uint8Array,
  druh: DruhPriestoruNaSieti,
  karta: Uint8Array,
  hlava: Uint8Array,
): Bajty =>
  new Zapisovac()
    .ucel(UCEL.zaloz)
    .id(priestor)
    .pevne(nonce, DLZKA_NONCE_VYZVY)
    .u8(DRUH_PRIESTORU.naCislo(druh))
    .pevne(karta, DLZKA_KARTY)
    .pevne(hlava, ODTLACOK)
    .hotovo()

// ── Reťaz členstva (0003 §4) ──

export interface ZaznamClenstva {
  readonly priestor: IdHex
  readonly n: number
  /** SHA-256 celého predošlého záznamu aj s podpisom; pri `n = 0` nuly. */
  readonly pred: Bajty
  readonly ukon: UkonClenstva
  readonly clen: IdHex
  /** Pri úkone `odober` chýba. */
  readonly rola?: RolaClena
  /** Celá karta aj s podpisom, len pri úkone `pridaj`. */
  readonly karta?: Bajty
  /** Identita, ktorá záznam podpisuje. */
  readonly podpisal: Bajty
}

export function textZaznamu(z: ZaznamClenstva): Bajty {
  if ((z.ukon === 'odober') !== (z.rola === undefined)) throw poskodene('rola nepatrí k úkonu')
  if ((z.ukon === 'pridaj') !== (z.karta !== undefined)) throw poskodene('karta nepatrí k úkonu')
  if (z.karta !== undefined && z.karta.length !== DLZKA_KARTY) throw poskodene('dĺžka karty')
  return new Zapisovac()
    .ucel(UCEL.clenstvo)
    .id(z.priestor)
    .u32(z.n)
    .pevne(z.pred, ODTLACOK)
    .u8(UKON.naCislo(z.ukon))
    .id(z.clen)
    .u8(z.rola === undefined ? 0 : ROLA.naCislo(z.rola))
    .premenne(z.karta ?? new Uint8Array())
    .pevne(z.podpisal, KLUC)
    .hotovo()
}

/** Záznam na sieti a v úložisku = podpísaný text a za ním podpis. Hlava reťaze je SHA-256 celku. */
export const kodujZaznam = (z: ZaznamClenstva, podpis: Uint8Array): Bajty =>
  spoj(textZaznamu(z), new Zapisovac().pevne(podpis, PODPIS).hotovo())

/** Overiť treba podpis `podpisal` nad `text` a pri úkone `pridaj` aj podpis karty. */
export function dekodujZaznam(bajty: Uint8Array): ZaznamClenstva & { readonly text: Bajty; readonly podpis: Bajty } {
  const c = new Citac(bajty)
  c.ucel(UCEL.clenstvo)
  const priestor = c.id()
  const n = c.u32()
  const pred = c.pevne(ODTLACOK)
  const ukon = UKON.zCisla(c.u8())
  const clen = c.id()
  const cisloRoly = c.u8()
  const karta = c.premenne(DLZKA_KARTY)
  const podpisal = c.pevne(KLUC)
  const podpis = c.pevne(PODPIS)
  c.koniec()
  const z: ZaznamClenstva = {
    priestor,
    n,
    pred,
    ukon,
    clen,
    ...(cisloRoly === 0 ? {} : { rola: ROLA.zCisla(cisloRoly) }),
    ...(karta.length === 0 ? {} : { karta }),
    podpisal,
  }
  // `textZaznamu` zároveň overí, že rola a karta patria k úkonu.
  return { ...z, text: textZaznamu(z), podpis }
}

// ── Balík kľúča okruhu (0003 §7.1) ──

export interface BalikKluca {
  readonly okruh: CisloOkruhu
  readonly epocha: number
  /** Záznam reťaze, ktorý bol hlavou, keď balík vznikol, a jeho SHA-256. */
  readonly n: number
  readonly hlava: Bajty
  /**
   * Záznam reťaze, ktorý bol hlavou, keď vznikol KĽÚČ. Balík staršieho kľúča sa dá vyrobiť kedykoľvek
   * neskôr; bez tohto čísla by príjemca nespoznal, že kľúč pozná aj niekto medzitým odobratý.
   */
  readonly vznik: number
  readonly odtlacokKluca: Bajty
  /** Id člena, pre ktorého je kľúč zapečatený. */
  readonly prijemca: IdHex
  /** Identita hlavného účtu. */
  readonly podpisal: Bajty
}

export const textBalika = (priestor: IdHex, b: BalikKluca): Bajty =>
  new Zapisovac()
    .ucel(UCEL.epocha)
    .id(priestor)
    .u8(overOkruh(b.okruh))
    .u32(b.epocha)
    .u32(b.n)
    .pevne(b.hlava, ODTLACOK)
    .u32(overVznik(b))
    .pevne(b.odtlacokKluca, ODTLACOK)
    .id(b.prijemca)
    .hotovo()

/** Kľúč nemôže vzniknúť pri zázname, ktorý v čase balenia ešte nebol. */
function overVznik(b: Pick<BalikKluca, 'n' | 'vznik'>): number {
  if (b.vznik > b.n) throw poskodene('kľúč mladší než balík')
  return b.vznik
}

/** `zapecatene` je výstup `zapecat` (0003 §2) pre `ucet_kx_pk` príjemcu; server doň nevidí. */
export function kodujBalik(b: BalikKluca, podpis: Uint8Array, zapecatene: Uint8Array): Bajty {
  if (zapecatene.length === 0 || zapecatene.length > LIMITY.zapecatene) throw poskodene('dĺžka zapečateného kľúča')
  return new Zapisovac()
    .u8(overOkruh(b.okruh))
    .u32(b.epocha)
    .u32(b.n)
    .pevne(b.hlava, ODTLACOK)
    .u32(overVznik(b))
    .pevne(b.odtlacokKluca, ODTLACOK)
    .id(b.prijemca)
    .pevne(b.podpisal, KLUC)
    .pevne(podpis, PODPIS)
    .premenne(zapecatene)
    .hotovo()
}

/** Overiť treba podpis `podpisal` nad `textBalika(priestor, balik)`. */
export function dekodujBalik(bajty: Uint8Array): BalikKluca & { readonly podpis: Bajty; readonly zapecatene: Bajty } {
  const c = new Citac(bajty)
  const b = {
    okruh: overOkruh(c.u8()),
    epocha: c.u32(),
    n: c.u32(),
    hlava: c.pevne(ODTLACOK),
    vznik: c.u32(),
    odtlacokKluca: c.pevne(ODTLACOK),
    prijemca: c.id(),
    podpisal: c.pevne(KLUC),
    podpis: c.pevne(PODPIS),
    zapecatene: c.premenne(LIMITY.zapecatene),
  }
  c.koniec()
  if (b.zapecatene.length === 0) throw poskodene('prázdny zapečatený kľúč')
  overVznik(b)
  return b
}

// ── Výroky identity: dôkazy, na ktoré klient smie mazať (0003 §1) ──

export interface VyrokZablokuj {
  readonly identitaPk: Bajty
  readonly zariadenie: IdHex
  readonly cas: number
}
export const textZablokuj = (v: VyrokZablokuj): Bajty =>
  new Zapisovac().ucel(UCEL.zablokuj).pevne(v.identitaPk, KLUC).id(v.zariadenie).cas(v.cas).hotovo()

/** Výrok na sieti = podpísaný text a za ním podpis. */
export const kodujZablokuj = (v: VyrokZablokuj, podpis: Uint8Array): Bajty =>
  spoj(textZablokuj(v), new Zapisovac().pevne(podpis, PODPIS).hotovo())

/** Overiť treba podpis `identitaPk` nad `text`. */
export function dekodujZablokuj(bajty: Uint8Array): VyrokZablokuj & { readonly text: Bajty; readonly podpis: Bajty } {
  const c = new Citac(bajty)
  c.ucel(UCEL.zablokuj)
  const v = { identitaPk: c.pevne(KLUC), zariadenie: c.id(), cas: c.cas() }
  const podpis = c.pevne(PODPIS)
  c.koniec()
  return { ...v, text: textZablokuj(v), podpis }
}

export interface VyrokZmazPriestor {
  readonly priestor: IdHex
  readonly cas: number
  /** Kto výrok podpísal; nie je v podpísanom texte, príjemca ho porovná s vlastníkom. */
  readonly identitaPk: Bajty
}
export const textZmazPriestor = (v: Pick<VyrokZmazPriestor, 'priestor' | 'cas'>): Bajty =>
  new Zapisovac().ucel(UCEL.zmazPriestor).id(v.priestor).cas(v.cas).hotovo()

export const kodujZmazPriestor = (v: VyrokZmazPriestor, podpis: Uint8Array): Bajty =>
  spoj(textZmazPriestor(v), new Zapisovac().pevne(v.identitaPk, KLUC).pevne(podpis, PODPIS).hotovo())

/** Overiť treba podpis `identitaPk` nad `text` a že `identitaPk` je vlastník priestoru (0003 §7.5). */
export function dekodujZmazPriestor(
  bajty: Uint8Array,
): VyrokZmazPriestor & { readonly text: Bajty; readonly podpis: Bajty } {
  const c = new Citac(bajty)
  c.ucel(UCEL.zmazPriestor)
  const v = { priestor: c.id(), cas: c.cas(), identitaPk: c.pevne(KLUC) }
  const podpis = c.pevne(PODPIS)
  c.koniec()
  return { ...v, text: textZmazPriestor(v), podpis }
}

// ── Prílohy (server ich zatiaľ neprijíma) a záchranná záloha ──

export const textPrilohy = (priestor: IdHex, id: IdHex, dlzka: number, cas: number): Bajty =>
  new Zapisovac().ucel(UCEL.priloha).id(priestor).id(id).u32(dlzka).cas(cas).hotovo()

/** `odtlacokZalohy` = SHA-256 novej zálohy; pri zmazaní SHA-256 prázdneho poľa. */
export const textZachranaPrepis = (zachranaId: IdHex, odtlacokZalohy: Uint8Array, cas: number): Bajty =>
  new Zapisovac().ucel(UCEL.zachranaPrepis).id(zachranaId).pevne(odtlacokZalohy, ODTLACOK).cas(cas).hotovo()

export interface PrepisZachrany {
  readonly identitaPk: Bajty
  /** Musí byť vyšší než pri predošlom zápise, inak by sa dal zopakovať starý zápis. */
  readonly cas: number
  readonly podpis: Bajty
  /** Zašifrovaná záloha (0003 §6). Prázdna znamená zmazanie. */
  readonly zaloha: Bajty
}
/** Telo `PUT /k/z:<zachrana_id>`. */
export function kodujPrepisZachrany(p: PrepisZachrany): Bajty {
  if (p.zaloha.length > LIMITY.zaloha) throw poskodene('dĺžka zálohy')
  return new Zapisovac().pevne(p.identitaPk, KLUC).cas(p.cas).pevne(p.podpis, PODPIS).premenne(p.zaloha).hotovo()
}
export function dekodujPrepisZachrany(bajty: Uint8Array): PrepisZachrany {
  const c = new Citac(bajty)
  const p = { identitaPk: c.pevne(KLUC), cas: c.cas(), podpis: c.pevne(PODPIS), zaloha: c.premenne(LIMITY.zaloha) }
  c.koniec()
  return p
}

function overVerziu(verzia: number, znama: number): void {
  if (verzia !== znama) throw new ChybaProtokolu('verzia', 'neznáma verzia')
}
