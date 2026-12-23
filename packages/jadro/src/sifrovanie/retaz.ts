// SPDX-License-Identifier: MPL-2.0
//
// Reťaz členstva na strane klienta (0003 §4). Samotné pravidlá sú v balíku protokol (rovnaké pre
// server); tu sa k nim pridávajú podpisy, odtlačky a pripnutý zakladateľ. Reťaz sa len predlžuje:
// iný záznam na už známom mieste ani kratšia reťaz sa sem nedajú dostať.

import {
  type Bajty,
  type CisloOkruhu,
  type ClenRetaze,
  type DovodRetaze,
  dekodujZaznam,
  type IdHex,
  kodujZaznam,
  type Overene,
  pouziZaznam,
  PRAZDNA_RETAZ,
  type RolaClena,
  rovnakeBajty,
  type StavRetaze,
  textZaznamu,
  type ZaznamClenstva,
} from '@poznamkovnik/protokol'
import { overKartu, type OverenaKarta } from './karta'
import { idClena } from './kluce'
import { overPodpis, type ParKlucov, podpis, sha256 } from './primitiva'

export type ChybaRetaze = DovodRetaze | 'podpis' | 'poskodeny' | 'iny_zakladatel'

interface Clanok {
  readonly bajty: Bajty
  readonly zaznam: ZaznamClenstva
  readonly stav: StavRetaze
}

export class Retaz {
  readonly #clanky: Clanok[] = []

  /** `zakladatelPk` je identita z karty zakladateľa, ktorú si člen pripol pri párovaní. */
  constructor(
    readonly priestor: IdHex,
    readonly zakladatelPk: Uint8Array,
  ) {}

  get stav(): StavRetaze {
    return this.#clanky.at(-1)?.stav ?? PRAZDNA_RETAZ
  }
  get n(): number {
    return this.stav.n
  }
  get hlava(): Bajty {
    return this.stav.hlava
  }
  get zaznamy(): readonly Bajty[] {
    return this.#clanky.map((c) => c.bajty)
  }
  zaznam(n: number): ZaznamClenstva | undefined {
    return this.#clanky[n]?.zaznam
  }
  /** Stav tesne po zázname `n`; `undefined`, ak záznam nepoznám. */
  stavPo(n: number): StavRetaze | undefined {
    return this.#clanky[n]?.stav
  }
  /**
   * Koľkokrát bolo po záznam `n` (vrátane) treba vymeniť kľúč okruhu. Nová epocha vznikne len po takom
   * zázname a po viacerých naraz stačí jedna, preto vyššia epocha než toto číslo do `n` vzniknúť nemohla.
   */
  vymen(okruh: CisloOkruhu, n = this.n): number {
    return this.#clanky.slice(0, n + 1).filter((c, i) => c.stav.vymena[okruh] === i).length
  }
  clen(id: IdHex): ClenRetaze | undefined {
    return this.stav.clenovia.get(id)
  }
  karta(id: IdHex): OverenaKarta | undefined {
    const c = this.clen(id)
    return c === undefined ? undefined : overKartu(c.karta)
  }

  /** Overí záznam úplne, ale reťaz nezmení. */
  over(bajty: Uint8Array): Clanok | { readonly chyba: ChybaRetaze } {
    let z: ReturnType<typeof dekodujZaznam>
    try {
      z = dekodujZaznam(bajty)
    } catch {
      return { chyba: 'poskodeny' }
    }
    if (!overPodpis(z.podpisal, z.text, z.podpis)) return { chyba: 'podpis' }
    let karta: Overene['karta']
    if (z.karta !== undefined) {
      try {
        const k = overKartu(z.karta)
        karta = { identitaPk: k.identitaPk, id: k.id }
      } catch {
        return { chyba: 'karta' }
      }
    }
    if (z.n === 0 && !rovnakeBajty(z.podpisal, this.zakladatelPk)) return { chyba: 'iny_zakladatel' }
    const vysledok = pouziZaznam(this.stav, this.priestor, z, {
      odtlacok: sha256(bajty),
      idPodpisujuceho: idClena(z.podpisal),
      ...(karta === undefined ? {} : { karta }),
    })
    return 'chyba' in vysledok ? vysledok : { bajty: Uint8Array.from(bajty), zaznam: z, stav: vysledok.stav }
  }

  /** Overí a pripojí záznam; vráti dôvod, ak je neplatný. Známy rovnaký záznam ticho preskočí. */
  pridaj(bajty: Uint8Array): ChybaRetaze | undefined {
    const c = this.over(bajty)
    if ('chyba' in c) return c.chyba
    this.#clanky.push(c)
    return undefined
  }

  /** Je na mieste `n` presne tento záznam? */
  zhodujeSa(n: number, bajty: Uint8Array): boolean {
    const c = this.#clanky[n]
    return c !== undefined && rovnakeBajty(c.bajty, bajty)
  }

  kopia(): Retaz {
    const r = new Retaz(this.priestor, this.zakladatelPk)
    r.#clanky.push(...this.#clanky)
    return r
  }

  /** Vyrobí podpísaný záznam nadväzujúci na hlavu; reťaz sama nezmení (najprv ho musí prijať server). */
  vyrob(
    ukon:
      | { readonly ukon: 'pridaj'; readonly karta: OverenaKarta; readonly rola: RolaClena }
      | { readonly ukon: 'zmen_rolu'; readonly clen: IdHex; readonly rola: RolaClena }
      | { readonly ukon: 'odober'; readonly clen: IdHex },
    identita: ParKlucov,
  ): Bajty {
    const spolocne = { priestor: this.priestor, n: this.n + 1, pred: this.hlava, podpisal: identita.verejny }
    const z: ZaznamClenstva =
      ukon.ukon === 'pridaj'
        ? { ...spolocne, ukon: 'pridaj', clen: ukon.karta.id, rola: ukon.rola, karta: ukon.karta.bajty }
        : ukon.ukon === 'zmen_rolu'
          ? { ...spolocne, ukon: 'zmen_rolu', clen: ukon.clen, rola: ukon.rola }
          : { ...spolocne, ukon: 'odober', clen: ukon.clen }
    return kodujZaznam(z, podpis(identita.tajny, textZaznamu(z)))
  }
}
