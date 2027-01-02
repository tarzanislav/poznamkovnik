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
import { LIMITY, VERZIA_KARTY, VERZIA_OCHRANY2, VERZIA_OSVEDCENIA } from './konstanty'
import {
  type CisloOkruhu,
  DRUH_PRIESTORU,
  type DruhPriestoruNaSieti,
  type IdHex,
  type Ochrana,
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

export type UcelPodpisu = keyof typeof UCEL
/** Účely ochrany 2 sú iné reťazce, takže podpis jedného formátu v druhom neplatí (0026 §2). */
export const ucelPodpisu = (u: UcelPodpisu, ochrana: Ochrana): string => (ochrana === 1 ? UCEL[u] : `pn2-${UCEL[u].slice(4)}`)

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
export const PQ_PODPIS_PK = 1952
export const PQ_KX_PK = 1184
/** Ed25519 a za ním ML-DSA-65; celé je to jeden podpis. */
export const DLZKA_PODPISU2 = PODPIS + 3309
export const dlzkaPodpisu = (o: Ochrana): number => (o === 1 ? PODPIS : DLZKA_PODPISU2)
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

// ── Karta a osvedčenie pri ochrane 2 (0026 §3) ──

/** Verejné kľúče identity: krivka a ML-DSA-65. */
export interface IdentitaPk2 {
  readonly krivka: Bajty
  readonly pq: Bajty
}
/** SHA-256 z týchto bajtov je odtlačok identity; záznamy, balíky a výroky ním uvádzajú, kto podpísal. */
export const vstupOdtlackuIdentity = (i: IdentitaPk2): Bajty =>
  new Zapisovac().ucel('pn2-identita-pk').pevne(i.krivka, KLUC).pevne(i.pq, PQ_PODPIS_PK).hotovo()

export interface Karta2 {
  readonly identita: IdentitaPk2
  readonly ucetKxPk: Bajty
  readonly ucetKemPk: Bajty
  readonly vydana: number
}
const TELO_KARTY2 = 1 + KLUC + PQ_PODPIS_PK + KLUC + PQ_KX_PK + 8
export const DLZKA_KARTY2 = TELO_KARTY2 + DLZKA_PODPISU2

const teloKarty2 = (k: Karta2): Bajty =>
  new Zapisovac().u8(VERZIA_OCHRANY2).pevne(k.identita.krivka, KLUC).pevne(k.identita.pq, PQ_PODPIS_PK)
    .pevne(k.ucetKxPk, KLUC).pevne(k.ucetKemPk, PQ_KX_PK).cas(k.vydana).hotovo()
export const textKarty2 = (k: Karta2): Bajty => spoj(textNaBajty(ucelPodpisu('karta', 2)), teloKarty2(k))
export const kodujKartu2 = (k: Karta2, podpis: Uint8Array): Bajty =>
  new Zapisovac().pevne(teloKarty2(k), TELO_KARTY2).pevne(podpis, DLZKA_PODPISU2).hotovo()

/** Overiť treba podpis `identita` nad `text`. */
export function dekodujKartu2(bajty: Uint8Array): Karta2 & { readonly text: Bajty; readonly podpis: Bajty } {
  const c = new Citac(bajty)
  overVerziu(c.u8(), VERZIA_OCHRANY2)
  const k = {
    identita: { krivka: c.pevne(KLUC), pq: c.pevne(PQ_PODPIS_PK) },
    ucetKxPk: c.pevne(KLUC),
    ucetKemPk: c.pevne(PQ_KX_PK),
    vydana: c.cas(),
  }
  const podpis = c.pevne(DLZKA_PODPISU2)
  c.koniec()
  return { ...k, text: textKarty2(k), podpis }
}

export interface Osvedcenie2 {
  readonly zarPodpisPk: Bajty
  readonly zarPodpisPqPk: Bajty
  readonly zarKxPk: Bajty
  /** Krivka identity, z nej je Id člena; celú identitu určuje odtlačok. */
  readonly identitaPk: Bajty
  readonly odtlacokIdentity: Bajty
  readonly platforma: PlatformaZariadenia
  readonly vydane: number
}
const TELO_OSVEDCENIA2 = 1 + KLUC + PQ_PODPIS_PK + KLUC + KLUC + ODTLACOK + 1 + 8
export const DLZKA_OSVEDCENIA2 = TELO_OSVEDCENIA2 + DLZKA_PODPISU2

const teloOsvedcenia2 = (o: Osvedcenie2): Bajty =>
  new Zapisovac().u8(VERZIA_OCHRANY2).pevne(o.zarPodpisPk, KLUC).pevne(o.zarPodpisPqPk, PQ_PODPIS_PK).pevne(o.zarKxPk, KLUC)
    .pevne(o.identitaPk, KLUC).pevne(o.odtlacokIdentity, ODTLACOK).u8(PLATFORMA.naCislo(o.platforma)).cas(o.vydane).hotovo()
export const textOsvedcenia2 = (o: Osvedcenie2): Bajty => spoj(textNaBajty(ucelPodpisu('osvedcenie', 2)), teloOsvedcenia2(o))
export const kodujOsvedcenie2 = (o: Osvedcenie2, podpis: Uint8Array): Bajty =>
  new Zapisovac().pevne(teloOsvedcenia2(o), TELO_OSVEDCENIA2).pevne(podpis, DLZKA_PODPISU2).hotovo()

/** Overiť treba podpis identity s týmto odtlačkom nad `text`; jej kľúče sú v karte. */
export function dekodujOsvedcenie2(bajty: Uint8Array): Osvedcenie2 & { readonly text: Bajty; readonly podpis: Bajty } {
  const c = new Citac(bajty)
  overVerziu(c.u8(), VERZIA_OCHRANY2)
  const o = {
    zarPodpisPk: c.pevne(KLUC),
    zarPodpisPqPk: c.pevne(PQ_PODPIS_PK),
    zarKxPk: c.pevne(KLUC),
    identitaPk: c.pevne(KLUC),
    odtlacokIdentity: c.pevne(ODTLACOK),
    platforma: PLATFORMA.zCisla(c.u8()),
    vydane: c.cas(),
  }
  const podpis = c.pevne(DLZKA_PODPISU2)
  c.koniec()
  return { ...o, text: textOsvedcenia2(o), podpis }
}

// ── Prihlásenie a založenie priestoru (podpisuje zariadenie) ──

export const textAhoj = (priestor: IdHex, nonce: Uint8Array, ochrana: Ochrana = 1): Bajty =>
  new Zapisovac().ucel(ucelPodpisu('ahoj', ochrana)).id(priestor).pevne(nonce, DLZKA_NONCE_VYZVY).hotovo()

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
  ochrana: Ochrana = 1,
): Bajty =>
  new Zapisovac()
    .ucel(ucelPodpisu('zaloz', ochrana))
    .id(priestor)
    .pevne(nonce, DLZKA_NONCE_VYZVY)
    .u8(DRUH_PRIESTORU.naCislo(druh))
    .pevne(karta, karta.length === DLZKA_KARTY2 && ochrana === 2 ? DLZKA_KARTY2 : DLZKA_KARTY)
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
  /** Pri úkonoch `odober` a `povys` chýba. */
  readonly rola?: RolaClena
  /** Celá karta aj s podpisom, len pri úkone `pridaj`; pri `povys` zoznam kariet (`kodujZoznam`) všetkých členov. */
  readonly karta?: Bajty
  /** Identita, ktorá záznam podpisuje: pri ochrane 1 jej kľúč, pri ochrane 2 jej odtlačok. */
  readonly podpisal: Bajty
  /** Formát záznamu a podpisu; chýba = 1. */
  readonly ochrana?: Ochrana
}

export function textZaznamu(z: ZaznamClenstva): Bajty {
  const ochrana = z.ochrana ?? 1
  if ((z.ukon === 'odober' || z.ukon === 'povys') !== (z.rola === undefined)) throw poskodene('rola nepatrí k úkonu')
  if ((z.ukon === 'pridaj' || z.ukon === 'povys') !== (z.karta !== undefined)) throw poskodene('karta nepatrí k úkonu')
  if (z.ukon === 'povys' && ochrana !== 2) throw poskodene('úkon nepatrí k ochrane')
  if (z.ukon === 'pridaj' && z.karta?.length !== (ochrana === 1 ? DLZKA_KARTY : DLZKA_KARTY2)) throw poskodene('dĺžka karty')
  return new Zapisovac()
    .ucel(ucelPodpisu('clenstvo', ochrana))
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
  spoj(textZaznamu(z), new Zapisovac().pevne(podpis, dlzkaPodpisu(z.ochrana ?? 1)).hotovo())

/** Účel sa začína `pn1-` alebo `pn2-`; čokoľvek iné odmietne až čítanie účelu. */
const ochranaTextu = (bajty: Uint8Array): Ochrana => (bajty[2] === 0x32 ? 2 : 1)

/** Overiť treba podpis `podpisal` nad `text` a pri úkonoch `pridaj` a `povys` aj podpisy kariet. */
export function dekodujZaznam(bajty: Uint8Array): ZaznamClenstva & { readonly text: Bajty; readonly podpis: Bajty } {
  const ochrana = ochranaTextu(bajty)
  const c = new Citac(bajty)
  c.ucel(ucelPodpisu('clenstvo', ochrana))
  const priestor = c.id()
  const n = c.u32()
  const pred = c.pevne(ODTLACOK)
  const ukon = UKON.zCisla(c.u8())
  const clen = c.id()
  const cisloRoly = c.u8()
  const karta = c.premenne(ochrana === 1 ? DLZKA_KARTY : LIMITY.zaznam2)
  const podpisal = c.pevne(KLUC)
  const podpis = c.pevne(dlzkaPodpisu(ochrana))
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
    ...(ochrana === 1 ? {} : { ochrana }),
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
  /** Identita hlavného účtu; pri ochrane 2 jej odtlačok. */
  readonly podpisal: Bajty
  readonly ochrana?: Ochrana
}

export const textBalika = (priestor: IdHex, b: BalikKluca): Bajty =>
  new Zapisovac()
    .ucel(ucelPodpisu('epocha', b.ochrana ?? 1))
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
  const ochrana = b.ochrana ?? 1
  if (zapecatene.length === 0 || zapecatene.length > najviacZapecatene(ochrana)) throw poskodene('dĺžka zapečateného kľúča')
  const z = new Zapisovac()
  // Balík formátu 1 sa začína okruhom 0 alebo 1; formát 2 má pred ním značku 2.
  if (ochrana === 2) z.u8(ochrana)
  return z
    .u8(overOkruh(b.okruh))
    .u32(b.epocha)
    .u32(b.n)
    .pevne(b.hlava, ODTLACOK)
    .u32(overVznik(b))
    .pevne(b.odtlacokKluca, ODTLACOK)
    .id(b.prijemca)
    .pevne(b.podpisal, KLUC)
    .pevne(podpis, dlzkaPodpisu(ochrana))
    .premenne(zapecatene)
    .hotovo()
}
const najviacZapecatene = (o: Ochrana): number => (o === 1 ? LIMITY.zapecatene : LIMITY.zapecatene2)

/** Overiť treba podpis `podpisal` nad `textBalika(priestor, balik)`. */
export function dekodujBalik(bajty: Uint8Array): BalikKluca & { readonly podpis: Bajty; readonly zapecatene: Bajty } {
  const c = new Citac(bajty)
  const prvy = c.u8()
  const ochrana: Ochrana = prvy === 2 ? 2 : 1
  const b = {
    okruh: overOkruh(ochrana === 2 ? c.u8() : prvy),
    epocha: c.u32(),
    n: c.u32(),
    hlava: c.pevne(ODTLACOK),
    vznik: c.u32(),
    odtlacokKluca: c.pevne(ODTLACOK),
    prijemca: c.id(),
    podpisal: c.pevne(KLUC),
    podpis: c.pevne(dlzkaPodpisu(ochrana)),
    zapecatene: c.premenne(najviacZapecatene(ochrana)),
    ...(ochrana === 1 ? {} : { ochrana }),
  }
  c.koniec()
  if (b.zapecatene.length === 0) throw poskodene('prázdny zapečatený kľúč')
  overVznik(b)
  return b
}

// ── Výroky identity: dôkazy, na ktoré klient smie mazať (0003 §1) ──

export interface VyrokZablokuj {
  /** Pri ochrane 2 odtlačok identity. */
  readonly identitaPk: Bajty
  readonly ochrana?: Ochrana
  readonly zariadenie: IdHex
  readonly cas: number
}
export const textZablokuj = (v: VyrokZablokuj): Bajty =>
  new Zapisovac().ucel(ucelPodpisu('zablokuj', v.ochrana ?? 1)).pevne(v.identitaPk, KLUC).id(v.zariadenie).cas(v.cas).hotovo()

/** Výrok na sieti = podpísaný text a za ním podpis. */
export const kodujZablokuj = (v: VyrokZablokuj, podpis: Uint8Array): Bajty =>
  spoj(textZablokuj(v), new Zapisovac().pevne(podpis, dlzkaPodpisu(v.ochrana ?? 1)).hotovo())

/** Overiť treba podpis `identitaPk` nad `text`. */
export function dekodujZablokuj(bajty: Uint8Array): VyrokZablokuj & { readonly text: Bajty; readonly podpis: Bajty } {
  const ochrana = ochranaTextu(bajty)
  const c = new Citac(bajty)
  c.ucel(ucelPodpisu('zablokuj', ochrana))
  const v = { identitaPk: c.pevne(KLUC), zariadenie: c.id(), cas: c.cas(), ...(ochrana === 1 ? {} : { ochrana }) }
  const podpis = c.pevne(dlzkaPodpisu(ochrana))
  c.koniec()
  return { ...v, text: textZablokuj(v), podpis }
}

export interface VyrokZmazPriestor {
  readonly priestor: IdHex
  readonly cas: number
  /** Kto výrok podpísal (pri ochrane 2 odtlačok); nie je v podpísanom texte, príjemca ho porovná s vlastníkom. */
  readonly identitaPk: Bajty
  readonly ochrana?: Ochrana
}
export const textZmazPriestor = (v: Pick<VyrokZmazPriestor, 'priestor' | 'cas' | 'ochrana'>): Bajty =>
  new Zapisovac().ucel(ucelPodpisu('zmazPriestor', v.ochrana ?? 1)).id(v.priestor).cas(v.cas).hotovo()

export const kodujZmazPriestor = (v: VyrokZmazPriestor, podpis: Uint8Array): Bajty =>
  spoj(textZmazPriestor(v), new Zapisovac().pevne(v.identitaPk, KLUC).pevne(podpis, dlzkaPodpisu(v.ochrana ?? 1)).hotovo())

/** Overiť treba podpis `identitaPk` nad `text` a že `identitaPk` je vlastník priestoru (0003 §7.5). */
export function dekodujZmazPriestor(
  bajty: Uint8Array,
): VyrokZmazPriestor & { readonly text: Bajty; readonly podpis: Bajty } {
  const ochrana = ochranaTextu(bajty)
  const c = new Citac(bajty)
  c.ucel(ucelPodpisu('zmazPriestor', ochrana))
  const v = { priestor: c.id(), cas: c.cas(), identitaPk: c.pevne(KLUC), ...(ochrana === 1 ? {} : { ochrana }) }
  const podpis = c.pevne(dlzkaPodpisu(ochrana))
  c.koniec()
  return { ...v, text: textZmazPriestor(v), podpis }
}

// ── Prílohy (server ich zatiaľ neprijíma) a záchranná záloha ──

export const textPrilohy = (priestor: IdHex, id: IdHex, dlzka: number, cas: number): Bajty =>
  new Zapisovac().ucel(UCEL.priloha).id(priestor).id(id).u32(dlzka).cas(cas).hotovo()

/** `odtlacokZalohy` = SHA-256 novej zálohy; pri zmazaní SHA-256 prázdneho poľa. */
export const textZachranaPrepis = (zachranaId: IdHex, odtlacokZalohy: Uint8Array, cas: number, ochrana: Ochrana = 1): Bajty =>
  new Zapisovac().ucel(ucelPodpisu('zachranaPrepis', ochrana)).id(zachranaId).pevne(odtlacokZalohy, ODTLACOK).cas(cas).hotovo()

export interface PrepisZachrany {
  readonly identitaPk: Bajty
  /** Druhý kľúč identity, len pri ochrane 2: zálohu server nespája so žiadnym účtom, kartu k nej preto nemá. */
  readonly identitaPq?: Bajty
  /** Musí byť vyšší než pri predošlom zápise, inak by sa dal zopakovať starý zápis. */
  readonly cas: number
  readonly podpis: Bajty
  /** Zašifrovaná záloha (0003 §6). Prázdna znamená zmazanie. */
  readonly zaloha: Bajty
}
/** Telo `PUT /k/z:<zachrana_id>`. */
export function kodujPrepisZachrany(p: PrepisZachrany): Bajty {
  if (p.zaloha.length > LIMITY.zaloha) throw poskodene('dĺžka zálohy')
  const z = new Zapisovac()
  if (p.identitaPq !== undefined) z.pevne(p.identitaPq, PQ_PODPIS_PK)
  return z.pevne(p.identitaPk, KLUC).cas(p.cas).pevne(p.podpis, p.identitaPq === undefined ? PODPIS : DLZKA_PODPISU2).premenne(p.zaloha).hotovo()
}
/** Najdlhšie telo formátu 1; formát 2 je vždy dlhší, preto značku nepotrebuje. */
const NAJDLHSI_PREPIS1 = KLUC + 8 + PODPIS + 4 + LIMITY.zaloha
/** Najdlhšie telo vôbec; viac server zo siete ani neprečíta. */
export const NAJDLHSI_PREPIS = PQ_PODPIS_PK + KLUC + 8 + DLZKA_PODPISU2 + 4 + LIMITY.zaloha
export function dekodujPrepisZachrany(bajty: Uint8Array): PrepisZachrany {
  const c = new Citac(bajty)
  if (bajty.length > NAJDLHSI_PREPIS1) {
    const identitaPq = c.pevne(PQ_PODPIS_PK)
    const p2 = { identitaPk: c.pevne(KLUC), identitaPq, cas: c.cas(), podpis: c.pevne(DLZKA_PODPISU2), zaloha: c.premenne(LIMITY.zaloha) }
    c.koniec()
    return p2
  }
  const p = { identitaPk: c.pevne(KLUC), cas: c.cas(), podpis: c.pevne(PODPIS), zaloha: c.premenne(LIMITY.zaloha) }
  c.koniec()
  return p
}

function overVerziu(verzia: number, znama: number): void {
  if (verzia !== znama) throw new ChybaProtokolu('verzia', 'neznáma verzia')
}
