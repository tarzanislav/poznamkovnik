// SPDX-License-Identifier: MPL-2.0
//
// Pravidlá reťaze členstva (0003 §4) na jednom mieste pre klienta aj server. Funkcia je čistá:
// podpisy, odtlačky a Id počíta volajúci svojou knižnicou a dodá ich v `Overene`.

import { type Bajty, rovnakeBajty } from './bajty'
import { LIMITY } from './konstanty'
import { type BalikKluca, NULOVA_HLAVA, type ZaznamClenstva } from './podpisy'
import type { IdHex, RolaClena } from './typy'

export interface ClenRetaze {
  readonly rola: RolaClena
  readonly karta: Bajty
  readonly identitaPk: Bajty
}

export interface StavRetaze {
  /** Číslo posledného záznamu; −1 pred záznamom 0. */
  readonly n: number
  /** SHA-256 posledného záznamu; pred záznamom 0 nuly. */
  readonly hlava: Bajty
  readonly clenovia: ReadonlyMap<IdHex, ClenRetaze>
  /** Číslo posledného záznamu, po ktorom treba vymeniť kľúč okruhu `[vsetci, dospeli]`; −1 = nikdy (0003 §7.1). */
  readonly vymena: readonly [number, number]
}

export const PRAZDNA_RETAZ: StavRetaze = { n: -1, hlava: NULOVA_HLAVA, clenovia: new Map(), vymena: [-1, -1] }

/** Čo musí volajúci spočítať a kryptograficky overiť ešte pred zavolaním `pouziZaznam`. */
export interface Overene {
  /** SHA-256 celého záznamu. */
  readonly odtlacok: Bajty
  /** Id člena vypočítané z `zaznam.podpisal`. */
  readonly idPodpisujuceho: IdHex
  /** Pri úkone `pridaj`: identita z karty a Id člena z nej vypočítané. */
  readonly karta?: { readonly identitaPk: Bajty; readonly id: IdHex }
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

/** Vráti nový stav, alebo dôvod, prečo je záznam neplatný. Stav nikdy nemení na mieste. */
export function pouziZaznam(
  stav: StavRetaze,
  priestor: IdHex,
  z: ZaznamClenstva,
  overene: Overene,
): { readonly stav: StavRetaze } | { readonly chyba: DovodRetaze } {
  if (z.priestor !== priestor) return { chyba: 'priestor' }
  if (z.n !== stav.n + 1 || !rovnakeBajty(z.pred, stav.hlava)) return { chyba: 'poradie' }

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
      clenovia.set(z.clen, { rola: z.rola, karta: z.karta, identitaPk: overene.karta.identitaPk })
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
  }
  return { stav: { n: z.n, hlava: overene.odtlacok, clenovia, vymena: [vsetci, dospeli] } }
}

/**
 * Dá sa ešte veriť balíku kľúča, ktorý pri zázname `n` podpísal vtedajší hlavný účet? Kto bol po ňom
 * odobratý alebo znížený, mohol balík pripraviť vopred; starší balík preto platí len od účtu, ktorý je
 * hlavný aj teraz (0003 §7.1). Klient ostatné odmietne a server ich hlavnému účtu hlási ako chýbajúce.
 */
export const balikPlati = (stav: StavRetaze, b: Pick<BalikKluca, 'okruh' | 'n' | 'podpisal'>): boolean =>
  b.n >= stav.vymena[b.okruh] || [...stav.clenovia.values()].some((c) => c.rola === 'hlavny' && rovnakeBajty(c.identitaPk, b.podpisal))
