// SPDX-License-Identifier: MPL-2.0
import type { IdHex } from '@poznamkovnik/protokol'
import { Chyba } from '../chyby'
import type { Kam, SpravcaDokumentov } from '../dokumenty/spravca'
import { type Id, type Okruh, type Rola, VRATIT_DO_MS, type Vratitelne } from '../rozhranie'
import { idDokumentu } from '../sifrovanie/kluce'
import type { RiadokDokumentu } from '../ulozisko/databaza'

export const OKRUHY: readonly Okruh[] = ['vsetci', 'dospeli']
export const cisloOkruhu = (o: Okruh): 0 | 1 => (o === 'dospeli' ? 1 : 0)
export const KOS_DNI = 30
export const DEN = 86_400_000

/** Čo moduly jedného priestoru potrebujú od jadra. */
export interface KontextPriestoru {
  readonly id: IdHex
  readonly druh: 'sukromny' | 'rodina'
  /** Moje Id člena. */
  readonly ja: IdHex
  readonly spravca: SpravcaDokumentov
  teraz(): number
  mojaRola(): Rola
  /** Semienko okruhu, ku ktorému mám kľúč; inak `undefined`. */
  semienko(okruh: 0 | 1): Uint8Array | undefined
  /** Patrí mi podľa roly obsah okruhu? Po znížení roly sa skryje, zo zariadenia sa nemaže. */
  vidim(okruh: 0 | 1): boolean
  /** Smiem do okruhu zapisovať? (mám kľúč a som členom) */
  smiemPisat(okruh: 0 | 1): boolean
  /** Fotky dokumentu prejdú na jeho kópiu. */
  presunPrilohy(dok: IdHex, cielPriestor: IdHex, cielDok: IdHex): Promise<void>
  /** Človek vec zavrel: čo v priestore čaká na spoločnú dávku, má odísť (0006). */
  odosli(): void
  /** Do zoznamu rodiny pribudla vec; ostatným to má zazvoniť (0019). */
  pridane(zoznam: IdHex, okruh: 0 | 1): void
  /** Vec v dokumente som niekomu pridelil; jemu to má zazvoniť (0022). */
  pridelene(dok: IdHex, vec: Id): void
  /** Vec, ktorú mi niekto pridelil, som práve videl. */
  pridelenaVidena(): void
  /** Vráti dokument z miestneho koša (0001 §8); pokračuje pod novým Id. */
  vratZMiestnehoKosa(dok: IdHex): Promise<void>
  /** Dokument, ktorého obsah nie je v zariadení ani na serveri, dá do miestneho koša; `false`, keď to tak nie je. */
  stratenyDoKosa(dok: IdHex): Promise<boolean>
  /** Priestor, do ktorého sa presúva alebo kopíruje. */
  iny(priestor: IdHex): { readonly kontext: KontextPriestoru } | undefined
}

export function overPisanie(k: KontextPriestoru, okruh: 0 | 1): void {
  if (!k.smiemPisat(okruh)) throw new Chyba('bez_prava')
}

/** Dokument, ktorý má byť v okruhu jediný (0001 §3 zásada 6). */
export function jedinyDokument(k: KontextPriestoru, okruh: 0 | 1, druh: string, rozlisenie = ''): Kam {
  const s = k.semienko(okruh)
  if (s === undefined) throw new Chyba('bez_prava')
  return { priestor: k.id, dok: idDokumentu(s, druh, rozlisenie), okruh, druh }
}

/** Existujúci dokument daného druhu; zmazaný natrvalo alebo bez obsahu (vznik sa nepodarilo uložiť) sa berie ako neexistujúci. */
export function najdiDokument(k: KontextPriestoru, dok: IdHex, druh: string): Kam & { readonly riadok: RiadokDokumentu } {
  const r = k.spravca.riadok(k.id, dok)
  if (r === undefined || r.druh !== druh || r.hlavicka === undefined || r.zmazaneTrvalo) throw new Chyba('nenajdene')
  return { priestor: k.id, dok, okruh: r.okruh, druh, riadok: r }
}

export function vratitelne(k: Pick<KontextPriestoru, 'teraz'>, vrat: () => Promise<unknown>): Vratitelne {
  const do_ = k.teraz() + VRATIT_DO_MS
  let pouzite = false
  return {
    vrat: async () => {
      if (pouzite) return
      if (k.teraz() > do_) throw new Chyba('neskoro')
      pouzite = true
      await vrat()
    },
  }
}

export const jeVKosi = (zmazane: unknown, teraz: number): boolean => typeof zmazane === 'number' && zmazane > teraz - KOS_DNI * DEN
