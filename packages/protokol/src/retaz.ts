// SPDX-License-Identifier: MPL-2.0
//
// Pravidlá reťaze členstva (0003 §4) na jednom mieste pre klienta aj server. Funkcia je čistá:
// podpisy, odtlačky a Id počíta volajúci svojou knižnicou a dodá ich v `Overene`.

import { type Bajty, dekodujZoznam, rovnakeBajty } from './bajty'
import { LIMITY } from './konstanty'
import { type BalikKluca, DLZKA_KARTY2, NULOVA_HLAVA, type ZaznamClenstva } from './podpisy'
import type { IdHex, Ochrana, RolaClena } from './typy'

export interface ClenRetaze {
  readonly rola: RolaClena
  readonly karta: Bajty
  readonly identitaPk: Bajty
  /** Odtlačok celej identity z karty 2; pri ochrane 1 chýba. */
  readonly odtlacok?: Bajty
}

export interface StavRetaze {
  /** Číslo posledného záznamu; −1 pred záznamom 0. */
  readonly n: number
  /** SHA-256 posledného záznamu; pred záznamom 0 nuly. */
  readonly hlava: Bajty
  readonly clenovia: ReadonlyMap<IdHex, ClenRetaze>
  /** Číslo posledného záznamu, po ktorom treba vymeniť kľúč okruhu `[vsetci, dospeli]`; −1 = nikdy (0003 §7.1). */
  readonly vymena: readonly [number, number]
  /** Akým formátom sa v tejto rodine podpisuje a pečatí (0026 §4.2). Zvyšuje ju jedine úkon `povys`, nikdy neklesne. */
  readonly ochrana: Ochrana
}

export const PRAZDNA_RETAZ: StavRetaze = { n: -1, hlava: NULOVA_HLAVA, clenovia: new Map(), vymena: [-1, -1], ochrana: 1 }

/** Čo z karty spočíta volajúci: identita, Id člena a pri karte 2 aj odtlačok. */
export interface OverenaIdentita {
  readonly identitaPk: Bajty
  readonly id: IdHex
  readonly odtlacok?: Bajty
}

/** Čo musí volajúci spočítať a kryptograficky overiť ešte pred zavolaním `pouziZaznam`. */
export interface Overene {
  /** SHA-256 celého záznamu. */
  readonly odtlacok: Bajty
  /** Id člena, ktorého kľúčmi volajúci podpis overil (pri ochrane 2 `kartyPodpisu`). */
  readonly idPodpisujuceho: IdHex
  /** Pri úkone `pridaj`: identita z karty a Id člena z nej vypočítané. */
  readonly karta?: OverenaIdentita
  /** Pri úkone `povys`: to isté pre každú kartu v zázname, v ich poradí. */
  readonly karty?: readonly (OverenaIdentita & { readonly bajty: Bajty })[]
}

export type DovodRetaze =
  | 'priestor'
  | 'poradie' // iné `n` alebo odtlačok predchodcu
  | 'zakladatel' // chybný záznam 0
  | 'bez_prava' // podpisujúci nebol hlavný účet
  | 'karta' // Id člena nesedí s kartou
  | 'uz_je_clen'
  | 'nie_je_clen'
  | 'posledny_hlavny'
  | 'rola'
  | 'plno'
  | 'ochrana' // formát záznamu nesedí s ochranou rodiny

/** Vráti nový stav, alebo dôvod, prečo je záznam neplatný. Stav nikdy nemení na mieste. */
export function pouziZaznam(
  stav: StavRetaze,
  priestor: IdHex,
  z: ZaznamClenstva,
  overene: Overene,
): { readonly stav: StavRetaze } | { readonly chyba: DovodRetaze } {
  if (z.priestor !== priestor) return { chyba: 'priestor' }
  if (z.n !== stav.n + 1 || !rovnakeBajty(z.pred, stav.hlava)) return { chyba: 'poradie' }

  // Rodina môže vzniknúť rovno s ochranou 2; inak ju zmení jediný úkon a späť nevedie žiadny.
  const ochrana = z.ochrana ?? 1
  if (z.n !== 0 && ochrana !== (z.ukon === 'povys' ? 2 : stav.ochrana)) return { chyba: 'ochrana' }
  if (z.ukon === 'povys' && stav.ochrana === 2) return { chyba: 'ochrana' }

  const podpisujuci = stav.clenovia.get(overene.idPodpisujuceho)
  if (z.n === 0) {
    if (z.ukon !== 'pridaj' || z.rola !== 'hlavny' || z.clen !== overene.idPodpisujuceho) return { chyba: 'zakladatel' }
  } else if (podpisujuci?.rola !== 'hlavny' && !(z.ukon === 'odober' && podpisujuci && z.clen === overene.idPodpisujuceho)) {
    return { chyba: 'bez_prava' }
  }

  const clenovia = new Map(stav.clenovia)
  const clen = clenovia.get(z.clen)
  const poslednyHlavny = clen?.rola === 'hlavny' && [...clenovia.values()].filter((c) => c.rola === 'hlavny').length === 1
  let [vsetci, dospeli] = stav.vymena

  switch (z.ukon) {
    case 'pridaj': {
      if (clen) return { chyba: 'uz_je_clen' }
      if (!z.karta || !z.rola || overene.karta?.id !== z.clen) return { chyba: 'karta' }
      if (clenovia.size >= LIMITY.clenovRodiny) return { chyba: 'plno' }
      if ((overene.karta.odtlacok === undefined) !== (ochrana === 1)) return { chyba: 'karta' }
      const { identitaPk, odtlacok } = overene.karta
      clenovia.set(z.clen, { rola: z.rola, karta: z.karta, identitaPk, ...(odtlacok === undefined ? {} : { odtlacok }) })
      break
    }
    case 'zmen_rolu': {
      if (!clen) return { chyba: 'nie_je_clen' }
      // Spoločné zariadenie nie je človek: rolu nemá ako získať ani stratiť. Zmena na tú istú rolu je chyba.
      if (!z.rola || z.rola === clen.rola || z.rola === 'zariadenie' || clen.rola === 'zariadenie') return { chyba: 'rola' }
      if (poslednyHlavny) return { chyba: 'posledny_hlavny' }
      clenovia.set(z.clen, { ...clen, rola: z.rola })
      if (z.rola === 'dieta') dospeli = z.n
      break
    }
    case 'odober': {
      if (!clen) return { chyba: 'nie_je_clen' }
      if (poslednyHlavny) return { chyba: 'posledny_hlavny' }
      clenovia.delete(z.clen)
      vsetci = z.n
      dospeli = z.n
      break
    }
    case 'povys': {
      // Karty všetkých členov a nikoho iného, vzostupne podľa Id, aby mal ten istý stav jediný zápis.
      const karty = overene.karty ?? []
      const idcka = [...clenovia.keys()].sort()
      if (z.clen !== overene.idPodpisujuceho || karty.length !== idcka.length) return { chyba: 'karta' }
      for (const [i, id] of idcka.entries()) {
        const { bajty, odtlacok, ...k } = karty[i]!
        const doteraz = clenovia.get(id)!
        if (k.id !== id || odtlacok === undefined || !rovnakeBajty(k.identitaPk, doteraz.identitaPk)) return { chyba: 'karta' }
        clenovia.set(id, { rola: doteraz.rola, karta: bajty, identitaPk: k.identitaPk, odtlacok })
      }
      // Doterajšie kľúče okruhov boli zapečatené po starom, preto treba nové.
      vsetci = z.n
      dospeli = z.n
      break
    }
  }
  return { stav: { n: z.n, hlava: overene.odtlacok, clenovia, vymena: [vsetci, dospeli], ochrana } }
}

/**
 * Dá sa ešte veriť balíku kľúča, ktorý pri zázname `n` podpísal vtedajší hlavný účet? Kto bol po ňom
 * odobratý alebo znížený, mohol balík pripraviť vopred; starší balík preto platí len od účtu, ktorý je
 * hlavný aj teraz (0003 §7.1). Klient ostatné odmietne a server ich hlavnému účtu hlási ako chýbajúce.
 */
export const balikPlati = (stav: StavRetaze, b: Pick<BalikKluca, 'okruh' | 'n' | 'podpisal' | 'ochrana'>): boolean =>
  (b.ochrana ?? 1) === stav.ochrana
  && (b.n >= stav.vymena[b.okruh] || [...stav.clenovia.values()].some((c) => c.rola === 'hlavny' && rovnakeBajty(podpisujeAko(c), b.podpisal)))

/** Čím sa člen v záznamoch a balíkoch uvádza ako podpisujúci: pri ochrane 1 kľúčom, pri ochrane 2 odtlačkom. */
export const podpisujeAko = (c: Pick<ClenRetaze, 'identitaPk' | 'odtlacok'>): Bajty => c.odtlacok ?? c.identitaPk

/** Karty v zázname: jedna pri `pridaj`, všetkých členov pri `povys`, inak žiadna. */
export const kartyZaznamu = (z: ZaznamClenstva): readonly Bajty[] =>
  z.karta === undefined ? [] : z.ukon === 'povys' ? dekodujZoznam(z.karta, LIMITY.clenovRodiny, DLZKA_KARTY2) : [z.karta]

/**
 * Záznam ochrany 2 uvádza len odtlačok podpisujúceho. Jeho kľúče sú v karte, ktorú má doterajší stav, alebo pri
 * založení a pri prechode v samotnom zázname; volajúci z nich vyberie tú s týmto odtlačkom.
 */
export const kartyPodpisu = (stav: StavRetaze, z: ZaznamClenstva): readonly Bajty[] =>
  z.n === 0 || z.ukon === 'povys'
    ? kartyZaznamu(z)
    : [...stav.clenovia.values()].filter((c) => c.odtlacok !== undefined && rovnakeBajty(c.odtlacok, z.podpisal)).map((c) => c.karta)
