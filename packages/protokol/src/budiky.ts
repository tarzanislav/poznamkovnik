// SPDX-License-Identifier: MPL-2.0
//
// Budíky (0009 B): čo dostane server, aby upozornenie odovzdal v pravý čas zariadeniu so zavretou aplikáciou. Pozná
// adresu, čas a zašifrovaný balík; čo v ňom je, nevie, a kľúče odberu (`p256dh`, `auth`) mu nikto nikdy nepošle.

import { DEN, HODINA } from './konstanty'
import { aleboNic, anoNie, bajty, cislo, hex, id, objekt, type Pole, vzor, zoznam } from './polia'
import type { IdHex } from './typy'

/** Čistý text je vždy doplnený na rovnakú dĺžku, aby dĺžka balíka nič neprezradila (RFC 8188: hlavička 86, značka 16). */
export const DLZKA_TEXTU_UPOZORNENIA = 1024
export const DLZKA_BALIKA_UPOZORNENIA = 86 + DLZKA_TEXTU_UPOZORNENIA + 16
/** Verejný kľúč P-256 v nestlačenom tvare. */
export const DLZKA_KLUCA_ODBERU = 65

export const BUDIKY = {
  naZariadenie: 40,
  zariadeni: 5,
  dopredu: 30 * DEN,
  /** Toľko upozornení dostane jedno zariadenie za deň UTC. */
  zaDen: 20,
  /** Toľkokrát za deň sa smie zoznam budíkov účtu zmeniť. */
  zapisovZaDen: 60,
  /** Dokedy po svojom čase má upozornenie zmysel doručiť; dovtedy platí aj jeho lístok. */
  platnost: 12 * HODINA,
} as const

/** 8 bajtov; server ním len rozozná, čo už má (HMAC kľúčom účtu). */
export type IdBudika = string

export interface NovyBudik {
  readonly id: IdBudika
  readonly kedy: number
  /** Lístok pre službu (RFC 8292), vopred podpísaný kľúčom zariadenia, ktorému upozornenie patrí. */
  readonly listok: string
}
export interface ZmenaBudikov {
  readonly zariadenie: IdHex
  /** Adresa odberu; `null` = zariadenie už upozornenia nechce, server naň zabudne. */
  readonly adresa: string | null
  /** Verejný kľúč, ktorým zariadenie podpisuje lístky; služba si ho pýta v hlavičke. */
  readonly kluc: Uint8Array | null
  /** Čo z doterajšieho zoznamu platí ďalej; ostatné server zahodí. */
  readonly ostavaju: readonly IdBudika[]
  readonly nove: readonly NovyBudik[]
}
/** Zoznam zariadenia, ako ho má server. */
export interface StavBudikov {
  readonly zariadenie: IdHex
  /** Odtlačok adresy odberu; podľa neho zariadenie zistí, že server má starú. */
  readonly odtlacok: string
  /** Služba odber odmietla (vypršal alebo ho prehliadač zrušil) a server ho zabudol. */
  readonly zruseny: boolean
  /** Koľko upozornení mu dnes (UTC) už odišlo. */
  readonly dnes: number
  /** Len čo ešte len príde. */
  readonly budiky: readonly IdBudika[]
}

export interface SpravaBudiky {
  /** Každé zariadenie najviac raz. */
  readonly zoznamy: readonly ZmenaBudikov[]
  /** Balíky ku všetkým `nove` v tom istom poradí. */
  readonly upozornenia: readonly Uint8Array[]
}
export interface SpravaBudikyMam {
  /** Koľkokrát sa dnes (UTC) zoznam zmenil. */
  readonly zapisov: number
  readonly zariadenia: readonly StavBudikov[]
}

const DLZKA_ID = 8
export const DLZKA_ODTLACKU_ADRESY = 8
const idBudika = hex(DLZKA_ID)
export const NAJDLHSIA_ADRESA = 1024
export const LISTOK = /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]{86}$/

export const hlavickaBudikov: Pole<Omit<SpravaBudiky, 'upozornenia'>> = objekt({
  zoznamy: zoznam(objekt<ZmenaBudikov>({
    zariadenie: id,
    adresa: aleboNic(vzor(/^[\x21-\x7e]+$/, NAJDLHSIA_ADRESA)),
    kluc: aleboNic(bajty(DLZKA_KLUCA_ODBERU)),
    ostavaju: zoznam(idBudika, BUDIKY.naZariadenie),
    nove: zoznam(objekt<NovyBudik>({ id: idBudika, kedy: cislo(), listok: vzor(LISTOK, 600) }), BUDIKY.naZariadenie),
  }), BUDIKY.zariadeni),
})
export const hlavickaBudikyMam: Pole<SpravaBudikyMam> = objekt({
  zapisov: cislo(),
  zariadenia: zoznam(objekt<StavBudikov>({
    zariadenie: id, odtlacok: hex(DLZKA_ODTLACKU_ADRESY), zruseny: anoNie, dnes: cislo(), budiky: zoznam(idBudika, BUDIKY.naZariadenie),
  }), BUDIKY.zariadeni),
})

/** Balíkov je toľko ako nových budíkov a všetky sú rovnako dlhé; zrušenie odberu nenesie nič ďalšie. */
export const jeUplna = (s: SpravaBudiky): boolean =>
  s.upozornenia.length === s.zoznamy.reduce((n, z) => n + z.nove.length, 0) &&
  s.upozornenia.every((b) => b.length === DLZKA_BALIKA_UPOZORNENIA) &&
  new Set(s.zoznamy.map((z) => z.zariadenie)).size === s.zoznamy.length &&
  s.zoznamy.every((z) => (z.adresa === null ? z.kluc === null && z.ostavaju.length + z.nove.length === 0 : z.kluc !== null))

const SLUZBY = new Set(['fcm.googleapis.com', 'jmt17.google.com', 'updates.push.services.mozilla.com', 'web.push.apple.com'])
const PRIPONY_SLUZIEB = ['.push.services.mozilla.com', '.push.apple.com', '.notify.windows.com']

/**
 * Rozobratá adresa odberu, keď vedie na známu službu prehliadača; inak `undefined`. Kto adresu volá, volá túto, nie
 * pôvodný text. Meno sa porovnáva celé alebo ako prípona, nikdy nie výskyt v texte.
 */
export function adresaSluzby(text: string): URL | undefined {
  let u: URL
  try {
    u = new URL(text)
  } catch {
    return undefined
  }
  if (u.protocol !== 'https:' || u.username !== '' || u.password !== '' || u.port !== '') return undefined
  const { hostname } = u
  return SLUZBY.has(hostname) || PRIPONY_SLUZIEB.some((p) => hostname.endsWith(p) && hostname.length > p.length) ? u : undefined
}
