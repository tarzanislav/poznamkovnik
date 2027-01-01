// SPDX-License-Identifier: MPL-2.0

/** Verzia protokolu medzi aplikáciou a serverom (0002 §7). */
export const VERZIA_PROTOKOLU = 1
export const VERZIA_OBALKY = 1
export const VERZIA_KARTY = 1
export const VERZIA_OSVEDCENIA = 1
/** Ochrana 2 (0026): protokol, karta aj osvedčenie majú rovnaké číslo ako ochrana. */
export const VERZIA_OCHRANY2 = 2

/** Cesty synchronizácie; nemenné (docs/nemenne-hodnoty.md). */
export const CESTY = { priestor: '/s/', schranka: '/k/', priloha: '/p/', odkazy: '/o/' } as const
/** Predpona mena objektu so záchrannou zálohou; v ceste `/k/z:<zachrana_id>`. */
export const PREDPONA_ZACHRANY = 'z:'

export const cestaPriestoru = (priestor: string): string => CESTY.priestor + priestor
export const cestaSchranky = (schranka: string): string => CESTY.schranka + schranka
/** Odkazy autorovi (0005); `ukon` je z `UKONY_ODKAZOV`. */
export const cestaOdkazov = (ukon: string): string => CESTY.odkazy + ukon
export const cestaZachrany = (zachranaId: string): string => CESTY.schranka + PREDPONA_ZACHRANY + zachranaId
/** Prečo sa záchranná záloha nedá prečítať (stav HTTP): nikdy tu nebola, alebo ju jej majiteľ zrušil (0003 §6). */
export const STAV_ZALOHY = { chyba: 404, zrusena: 410 } as const

/** Textové rámce na udržanie spojenia (0002 §4.1); server na ne odpovedá bez prebudenia objektu. */
export const PING = 'ping'
export const PONG = 'pong'

const MINUTA = 60_000
export const HODINA = 60 * MINUTA
export const DEN = 24 * HODINA

/** MB je všade milión bajtov. */
export const LIMITY = {
  /** Celá obálka vrátane hlavičky a podpisu. */
  obalka: 4_000_000,
  /**
   * Náhrobok nesie čas a najviac `prilohNaDokument` Id príloh, zrušenie náhrobku nič. Prejdú aj pri plnej
   * kvóte, preto nesmú byť väčšie, než naozaj treba.
   */
  nahrobok: 8_192,
  /** Obálky v jednej správe `posli` spolu; jedna najväčšia obálka sa zmestí vždy. */
  obalkySpolu: 4_000_000,
  /** Nad týmto počtom by správa nikdy neprešla limitom za minútu. */
  obalokVSprave: 100,
  obalokZaMinutu: 120,
  /** Správy hlavného účtu (členstvo, výmena a odovzdanie kľúčov); ani obnova veľkej rodiny ich nemá viac. */
  riadiacichZaMinutu: 120,
  /** Dávka `zmeny` (0002 §4.3); jedna väčšia obálka ide sama. */
  davka: 1_000_000,
  obalokVDavke: 2_000,
  hlavicka: 65_536,
  /** Celý binárny rámec. Nad limit sa rámec ani neparsuje. */
  ramec: 4_300_000,
  zaznamovVSprave: 1_000,
  zaznam: 1_024,
  balikovVSprave: 1_000,
  balik: 1_024,
  zapecatene: 512,
  /** To isté pri ochrane 2 (0026 §6): karta má 6,6 kB a prechod rodiny nesie kartu každého člena. */
  zaznam2: 100_000,
  balik2: 6_144,
  zapecatene2: 2_048,
  prilohNaDokument: 200,
  clenovRodiny: 12,
  /** Najviac toľko predzvestí dostane jedno zariadenie (0008). */
  predzvesti: 100,
  dokumentovVPredzvesti: 10,
  /** Predzvestí jedného zariadenia za minútu; klient ich pošle nanajvýš niekoľko. */
  predzvestiZaMinutu: 30,
  spravaSchranky: 65_536,
  zaloha: 1_024,
} as const

export const CASY = {
  /** Trvalé zmazanie dokumentu po prijatí náhrobku serverom. */
  trvaleZmazanie: 30 * DEN,
  schranka: 5 * MINUTA,
  /** Predzvesť zariadenia, ktoré sa odvtedy neozvalo, server zabudne (0008). */
  predzvest: 30 * DEN,
  ping: MINUTA,
  odpoved: 10_000,
} as const

/** Dôvody zatvorenia spojenia (rozsah 4000–4999 patrí aplikácii). */
export const ZATVORENIE = {
  /** Zmenila sa rola alebo členstvo; klient sa pripojí znova (0002 §4.5, P9). */
  zmenaClenstva: 4001,
  zablokovane: 4002,
  zmazanyPriestor: 4003,
  neprihlasene: 4004,
  chyba: 4005,
  /** Odpoveď na zatvorenie, ktoré začal klient. */
  odchod: 1000,
} as const
