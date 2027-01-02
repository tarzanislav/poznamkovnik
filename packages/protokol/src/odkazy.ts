// SPDX-License-Identifier: MPL-2.0
//
// Odkazy autorovi (0005): tvar požiadaviek a odpovedí na ceste `/o/`. Všetko je POST s binárnym telom.
// Server obsah odkazu ani odpovede nepozná: vidí zapečatený balík, jeho Id a čas.
//
// Id odkazu je odtlačok tajomstva na vyzdvihnutie, ktoré vzniká v zariadení. Server si pamätá len Id;
// odpoveď vydá tomu, kto ukáže tajomstvo. Z uložených dát sa odpoveď vyzdvihnúť nedá.

import { type Bajty, Citac, naB64, spoj, textNaBajty, zB64, Zapisovac } from './bajty'
import { poskodene } from './chyba'
import { DEN } from './konstanty'
import { DLZKA_NONCE_VYZVY, DLZKA_PODPISU2, type IdentitaPk2, PQ_KX_PK, PQ_PODPIS_PK, ucelPodpisu } from './podpisy'
import type { IdHex } from './typy'

/** Tvar 1 (len krivky) sa nikdy nepoužil: kým platil, autor nemal v odkazy.json kľúč. */
const VERZIA = 2

export const UKONY_ODKAZOV = {
  /** Odoslanie odkazu; telo `kodujOdkaz`. */
  odkaz: 'odkaz',
  /** Je už odpoveď? Telo `kodujTajomstva`, vráti `kodujOdpovede`. */
  odpovede: 'odpovede',
  /** Odpoveď je uložená v zariadení, server ju môže zmazať. Telo `kodujTajomstva`. */
  prevzate: 'prevzate',
  /** Výzva pre autora: 32 náhodných bajtov na jedno použitie. */
  vyzva: 'vyzva',
  /** Požiadavka podpísaná autorom; telo `kodujPoziadavku`. */
  autor: 'autor',
} as const
export type UkonOdkazov = keyof typeof UKONY_ODKAZOV

export const LIMITY_ODKAZOV = {
  /** Zapečatený balík má vždy presne jednu z týchto veľkostí, aby dĺžka textu nič neprezradila. */
  velkosti: [2_000, 5_000, 13_200],
  /** Uložené odkazy a odpovede spolu. */
  pocet: 500,
  bajtov: 5_000_000,
  /** Z jednej adresy za deň; rovnako ako nové priestory, lebo za jednou adresou býva celá škola. */
  zAdresy: 20,
  /**
   * Koľko riadkov denne smú na serveri zapísať prijaté odkazy. Zmestí sa do rezervy medzi rozpočtom
   * synchronizácie (80 000) a limitom Cloudflare (100 000), takže sa jej ani minutý podiel nedotkne.
   */
  riadkovZaDen: 2_000,
  tajomstievNaraz: 20,
  /** Obsah odkazov v jednej odpovedi autorovi. */
  davka: 1_000_000,
  /** Koľko výziev naraz platí a ako dlho. */
  vyziev: 1_000,
  vyzvaPlati: 2 * 60_000,
  /** Odkaz sa drží od prijatia, odpoveď od svojho zápisu. */
  drzi: 90 * DEN,
} as const

export const DLZKA_TAJOMSTVA = 32
const DLZKA_KLUCA = 32

// ── Verejný kľúč autora (odkazy.json) ──

/** X25519 a ML-KEM-768: pre túto dvojicu sa odkazy zapečatia (0026 §2). */
export interface PrijemcaOdkazov {
  readonly kx: Bajty
  readonly kem: Bajty
}

/**
 * Zápis má dve polovice oddelené bodkou: komu sa pečatí a čím sa autor preukazuje serveru. Aplikácia potrebuje len prvú,
 * preto druhú vôbec nedostane (app/vite.config.ts).
 */
export const zapisKlucaAutora = (komu: PrijemcaOdkazov, podpis: IdentitaPk2): string =>
  `${naB64(new Zapisovac().pevne(komu.kx, DLZKA_KLUCA).pevne(komu.kem, PQ_KX_PK).hotovo())}.${naB64(new Zapisovac().pevne(podpis.krivka, DLZKA_KLUCA).pevne(podpis.pq, PQ_PODPIS_PK).hotovo())}`

/** Prvá polovica zápisu; stačí aj samotná. Prázdny text znamená, že autor kľúč ešte nemá. Zlý zápis je chyba, nie prázdna hodnota. */
export function prijemcaOdkazov(text: string): PrijemcaOdkazov | undefined {
  if (text === '') return undefined
  const b = zB64(text.split('.')[0]!, DLZKA_KLUCA + PQ_KX_PK)
  return { kx: b.slice(0, DLZKA_KLUCA), kem: b.slice(DLZKA_KLUCA) }
}

/** Druhá polovica zápisu: kľúče, ktorými server overí autora. */
export function podpisAutora(text: string): IdentitaPk2 | undefined {
  if (text === '') return undefined
  const b = zB64(text.split('.')[1] ?? '', DLZKA_KLUCA + PQ_PODPIS_PK)
  return { krivka: b.slice(0, DLZKA_KLUCA), pq: b.slice(DLZKA_KLUCA) }
}

// ── Kanonické bajty ──

/** Id odkazu = prvých 16 bajtov SHA-256 z týchto bajtov. */
export const vstupIdOdkazu = (tajomstvo: Uint8Array): Bajty => new Zapisovac().ucel('pn1-odkaz-id').pevne(tajomstvo, DLZKA_TAJOMSTVA).hotovo()
/** Dáta overené spolu so zapečateným odkazom a s odpoveďou: balík sa nedá presunúť k inému odkazu. */
export const aadOdkazu = (id: IdHex): Bajty => new Zapisovac().ucel('pn2-odkaz').id(id).hotovo()
export const aadOdpovede = (id: IdHex): Bajty => new Zapisovac().ucel('pn2-odpoved').id(id).hotovo()

// ── Odoslanie ──

export interface OdkazNaSieti {
  readonly id: IdHex
  readonly zapecatene: Bajty
}
export const NAJVACSI_ODKAZ = 1 + 16 + 4 + LIMITY_ODKAZOV.velkosti[2]

const maPevnuVelkost = (b: Uint8Array): boolean => (LIMITY_ODKAZOV.velkosti as readonly number[]).includes(b.length)

export function kodujOdkaz(o: OdkazNaSieti): Bajty {
  if (!maPevnuVelkost(o.zapecatene)) throw poskodene('veľkosť odkazu')
  return new Zapisovac().u8(VERZIA).id(o.id).premenne(o.zapecatene).hotovo()
}
export function dekodujOdkaz(bajty: Uint8Array): OdkazNaSieti {
  const c = zacni(bajty)
  const o = { id: c.id(), zapecatene: balik(c) }
  c.koniec()
  return o
}

// ── Vyzdvihnutie odpovede ──

export const NAJVIAC_TAJOMSTIEV_BAJTOV = 1 + LIMITY_ODKAZOV.tajomstievNaraz * DLZKA_TAJOMSTVA

export function kodujTajomstva(tajomstva: readonly Uint8Array[]): Bajty {
  if (tajomstva.length === 0 || tajomstva.length > LIMITY_ODKAZOV.tajomstievNaraz) throw poskodene('počet tajomstiev')
  const z = new Zapisovac().u8(VERZIA)
  for (const t of tajomstva) z.pevne(t, DLZKA_TAJOMSTVA)
  return z.hotovo()
}
export function dekodujTajomstva(bajty: Uint8Array): Bajty[] {
  const c = zacni(bajty)
  const von: Bajty[] = []
  while (c.zostava > 0) von.push(c.pevne(DLZKA_TAJOMSTVA))
  if (von.length === 0 || von.length > LIMITY_ODKAZOV.tajomstievNaraz) throw poskodene('počet tajomstiev')
  return von
}

/** `niet`: server odkaz nemá (vybavený, starý, alebo zlé tajomstvo); netreba sa ďalej pýtať. `caka`: zatiaľ bez odpovede. */
export type StavOdpovede = 'niet' | 'caka' | Bajty

/** V poradí tajomstiev z požiadavky. */
export function kodujOdpovede(stavy: readonly StavOdpovede[]): Bajty {
  const z = new Zapisovac().u8(VERZIA)
  for (const s of stavy) typeof s === 'string' ? z.u8(s === 'niet' ? 0 : 1) : z.u8(2).premenne(s)
  return z.hotovo()
}
export function dekodujOdpovede(bajty: Uint8Array, pocet: number): StavOdpovede[] {
  const c = zacni(bajty)
  const von = Array.from({ length: pocet }, (): StavOdpovede => {
    const s = c.u8()
    if (s > 2) throw poskodene('stav odpovede')
    return s === 0 ? 'niet' : s === 1 ? 'caka' : balik(c)
  })
  c.koniec()
  return von
}

// ── Autor ──

export type PoziadavkaAutora =
  /** Všetko, čo na serveri je; obsah len pri odkazoch, ktoré ešte nemám. */
  | { readonly ukon: 'vyber'; readonly mam: readonly IdHex[] }
  | { readonly ukon: 'odpovedz'; readonly id: IdHex; readonly zapecatene: Bajty }
  /** Vybavené alebo zmazané odkazy. Odpoveď, ktorú si človek ešte neprevzal, ostáva. */
  | { readonly ukon: 'zmaz'; readonly ids: readonly IdHex[] }

const UKON = { vyber: 1, odpovedz: 2, zmaz: 3 } as const
const ID_NAJVIAC = LIMITY_ODKAZOV.pocet
export const NAJVACSIA_POZIADAVKA = 1 + DLZKA_NONCE_VYZVY + 1 + Math.max(16 + 4 + LIMITY_ODKAZOV.velkosti[2], ID_NAJVIAC * 16) + DLZKA_PODPISU2

function teloPoziadavky(nonce: Uint8Array, p: PoziadavkaAutora): Bajty {
  const z = new Zapisovac().u8(VERZIA).pevne(nonce, DLZKA_NONCE_VYZVY).u8(UKON[p.ukon])
  if (p.ukon === 'odpovedz') {
    if (!maPevnuVelkost(p.zapecatene)) throw poskodene('veľkosť odpovede')
    return z.id(p.id).premenne(p.zapecatene).hotovo()
  }
  const ids = p.ukon === 'vyber' ? p.mam : p.ids
  if (ids.length > ID_NAJVIAC) throw poskodene('počet odkazov')
  for (const id of ids) z.id(id)
  return z.hotovo()
}

const UCEL_AUTORA = ucelPodpisu('autor', 2)
/** Autor podpisuje celú požiadavku aj s výzvou, takže sa nedá zmeniť ani poslať druhý raz. */
export const textPoziadavky = (nonce: Uint8Array, p: PoziadavkaAutora): Bajty => spoj(textNaBajty(UCEL_AUTORA), teloPoziadavky(nonce, p))

export const kodujPoziadavku = (nonce: Uint8Array, p: PoziadavkaAutora, podpis: Uint8Array): Bajty =>
  spoj(teloPoziadavky(nonce, p), new Zapisovac().pevne(podpis, DLZKA_PODPISU2).hotovo())

/** Overiť treba podpis autora nad `text` a že `nonce` server naozaj vydal. */
export function dekodujPoziadavku(bajty: Uint8Array): { readonly nonce: Bajty; readonly p: PoziadavkaAutora; readonly text: Bajty; readonly podpis: Bajty } {
  if (bajty.length < DLZKA_PODPISU2) throw poskodene('požiadavka je krátka')
  const telo = bajty.subarray(0, bajty.length - DLZKA_PODPISU2)
  const c = zacni(telo)
  const nonce = c.pevne(DLZKA_NONCE_VYZVY)
  const ukon = c.u8()
  let p: PoziadavkaAutora
  if (ukon === UKON.odpovedz) p = { ukon: 'odpovedz', id: c.id(), zapecatene: balik(c) }
  else {
    const ids: IdHex[] = []
    while (c.zostava > 0) ids.push(c.id())
    if (ids.length > ID_NAJVIAC) throw poskodene('počet odkazov')
    if (ukon === UKON.vyber) p = { ukon: 'vyber', mam: ids }
    else if (ukon === UKON.zmaz) p = { ukon: 'zmaz', ids }
    else throw poskodene('úkon')
  }
  c.koniec()
  return { nonce, p, text: spoj(textNaBajty(UCEL_AUTORA), telo), podpis: Uint8Array.from(bajty.subarray(telo.length)) }
}

export interface UlozenyOdkaz {
  readonly id: IdHex
  readonly prislo: number
  /** Autor naň už odpovedal (hoci aj z iného svojho zariadenia). */
  readonly odpovedane: boolean
  /** Chýba, ak ho autor už má, alebo sa nezmestil do dávky; vtedy sa opýta znova. */
  readonly zapecatene?: Bajty
}

/** Odpoveď na `vyber`. */
export function kodujVyber(odkazy: readonly UlozenyOdkaz[]): Bajty {
  const z = new Zapisovac().u8(VERZIA)
  for (const o of odkazy) z.id(o.id).cas(o.prislo).u8(o.odpovedane ? 1 : 0).premenne(o.zapecatene ?? new Uint8Array())
  return z.hotovo()
}
export function dekodujVyber(bajty: Uint8Array): UlozenyOdkaz[] {
  const c = zacni(bajty)
  const von: UlozenyOdkaz[] = []
  while (c.zostava > 0) {
    if (von.length >= LIMITY_ODKAZOV.pocet) throw poskodene('počet odkazov')
    const [id, prislo, odpovedane] = [c.id(), c.cas(), c.u8()]
    const zapecatene = c.premenne(LIMITY_ODKAZOV.velkosti[2])
    if (odpovedane > 1 || (zapecatene.length > 0 && !maPevnuVelkost(zapecatene))) throw poskodene('uložený odkaz')
    von.push({ id, prislo, odpovedane: odpovedane === 1, ...(zapecatene.length > 0 ? { zapecatene } : {}) })
  }
  return von
}

function zacni(bajty: Uint8Array): Citac {
  const c = new Citac(bajty)
  if (c.u8() !== VERZIA) throw poskodene('neznáma verzia')
  return c
}
function balik(c: Citac): Bajty {
  const b = c.premenne(LIMITY_ODKAZOV.velkosti[2])
  if (!maPevnuVelkost(b)) throw poskodene('veľkosť balíka')
  return b
}
