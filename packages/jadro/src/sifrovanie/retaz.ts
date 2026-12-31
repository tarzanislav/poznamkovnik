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
  kartyPodpisu,
  kartyZaznamu,
  kodujZaznam,
  kodujZoznam,
  type Overene,
  pouziZaznam,
  PRAZDNA_RETAZ,
  type RolaClena,
  rovnakeBajty,
  type StavRetaze,
  textZaznamu,
  type ZaznamClenstva,
} from '@poznamkovnik/protokol'
import { ochranaPodpisu, overKartu, overKartu2, type OverenaKarta, type OverenaKarta2, type Podpisujuci, podpisUctu, uvadzaSa } from './karta'
import { idClena } from './kluce'
import { overPodpis, overPodpis2, sha256 } from './primitiva'

export type ChybaRetaze = DovodRetaze | 'podpis' | 'poskodeny' | 'iny_zakladatel' | 'ina_kotva'

/** Záznam `povys`, o ktorom viem, že je pravý (0026 §4.2): drží ním celú reťaz pred sebou, nielen jej podpisy. */
export interface Kotva {
  readonly n: number
  readonly odtlacok: Uint8Array
}

interface Clanok {
  readonly bajty: Bajty
  readonly zaznam: ZaznamClenstva
  readonly stav: StavRetaze
}

export class Retaz {
  readonly #clanky: Clanok[] = []

  /** `zakladatel` je identita z karty zakladateľa, ktorú si člen pripol pri párovaní; pri karte 2 jej odtlačok. */
  constructor(
    readonly priestor: IdHex,
    readonly zakladatel: Uint8Array,
    readonly kotva?: Kotva,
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
    return c === undefined || c.odtlacok !== undefined ? undefined : overKartu(c.karta)
  }
  /** Karta 2; `undefined`, kým rodina nemá ochranu 2. */
  karta2(id: IdHex): OverenaKarta2 | undefined {
    const c = this.clen(id)
    return c?.odtlacok === undefined ? undefined : overKartu2(c.karta)
  }

  /** Karta 2 člena, ktorý mal po zázname `n` túto identitu; slúži na overenie balíka. */
  kartaPodpisu(n: number, odtlacok: Uint8Array): OverenaKarta2 | undefined {
    const c = [...(this.stavPo(n)?.clenovia.values() ?? [])].find((x) => x.odtlacok !== undefined && rovnakeBajty(x.odtlacok, odtlacok))
    return c === undefined ? undefined : overKartu2(c.karta)
  }

  /** Overí záznam úplne, ale reťaz nezmení. */
  over(bajty: Uint8Array): Clanok | { readonly chyba: ChybaRetaze } {
    let z: ReturnType<typeof dekodujZaznam>
    try {
      z = dekodujZaznam(bajty)
    } catch {
      return { chyba: 'poskodeny' }
    }
    const v = z.ochrana === 2 ? this.#kryptografia2(z) : kryptografia1(z)
    if ('chyba' in v) return v
    if (z.n === 0 && !rovnakeBajty(z.podpisal, this.zakladatel)) return { chyba: 'iny_zakladatel' }
    const odtlacok = sha256(bajty)
    if (this.kotva !== undefined && (z.n === this.kotva.n ? !rovnakeBajty(odtlacok, this.kotva.odtlacok) : z.ukon === 'povys')) return { chyba: 'ina_kotva' }
    const vysledok = pouziZaznam(this.stav, this.priestor, z, { odtlacok, ...v })
    return 'chyba' in vysledok ? vysledok : { bajty: Uint8Array.from(bajty), zaznam: z, stav: vysledok.stav }
  }

  #kryptografia2(z: ReturnType<typeof dekodujZaznam>): Omit<Overene, 'odtlacok'> | { readonly chyba: ChybaRetaze } {
    let nove: OverenaKarta2[]
    let podpisal: OverenaKarta2 | undefined
    try {
      nove = kartyZaznamu(z).map(overKartu2)
      // Karty z doterajšieho stavu sú overené z chvíle, keď do reťaze prišli.
      podpisal = (z.n === 0 || z.ukon === 'povys' ? nove : kartyPodpisu(this.stav, z).map(overKartu2)).find((k) => rovnakeBajty(k.odtlacok, z.podpisal))
    } catch {
      return { chyba: 'karta' }
    }
    if (podpisal === undefined || !overPodpis2(podpisal.identita, z.text, z.podpis)) return { chyba: 'podpis' }
    const karty = nove.map((k) => ({ identitaPk: k.identita.krivka, id: k.id, odtlacok: k.odtlacok, bajty: k.bajty }))
    return { idPodpisujuceho: podpisal.id, ...(z.ukon === 'pridaj' ? { karta: karty[0]! } : { karty }) }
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
    const r = new Retaz(this.priestor, this.zakladatel, this.kotva)
    r.#clanky.push(...this.#clanky)
    return r
  }

  /** Vyrobí podpísaný záznam nadväzujúci na hlavu; reťaz sama nezmení (najprv ho musí prijať server). */
  vyrob(
    ukon:
      | { readonly ukon: 'pridaj'; readonly karta: OverenaKarta | OverenaKarta2; readonly rola: RolaClena }
      | { readonly ukon: 'zmen_rolu'; readonly clen: IdHex; readonly rola: RolaClena }
      | { readonly ukon: 'odober'; readonly clen: IdHex }
      /** Karty všetkých členov v ľubovoľnom poradí. */
      | { readonly ukon: 'povys'; readonly clen: IdHex; readonly karty: readonly OverenaKarta2[] },
    identita: Podpisujuci,
  ): Bajty {
    const spolocne = { priestor: this.priestor, n: this.n + 1, pred: this.hlava, podpisal: uvadzaSa(identita), ochrana: ochranaPodpisu(identita) }
    const z: ZaznamClenstva =
      ukon.ukon === 'pridaj'
        ? { ...spolocne, ukon: 'pridaj', clen: ukon.karta.id, rola: ukon.rola, karta: ukon.karta.bajty }
        : ukon.ukon === 'zmen_rolu'
          ? { ...spolocne, ukon: 'zmen_rolu', clen: ukon.clen, rola: ukon.rola }
          : ukon.ukon === 'povys'
            ? { ...spolocne, ukon: 'povys', clen: ukon.clen, karta: kodujZoznam([...ukon.karty].sort((a, b) => (a.id < b.id ? -1 : 1)).map((k) => k.bajty)) }
            : { ...spolocne, ukon: 'odober', clen: ukon.clen }
    return kodujZaznam(z, podpisUctu(identita, textZaznamu(z)))
  }
}

function kryptografia1(z: ReturnType<typeof dekodujZaznam>): Omit<Overene, 'odtlacok'> | { readonly chyba: ChybaRetaze } {
  if (!overPodpis(z.podpisal, z.text, z.podpis)) return { chyba: 'podpis' }
  const idPodpisujuceho = idClena(z.podpisal)
  if (z.karta === undefined) return { idPodpisujuceho }
  try {
    const k = overKartu(z.karta)
    return { idPodpisujuceho, karta: { identitaPk: k.identitaPk, id: k.id } }
  } catch {
    return { chyba: 'karta' }
  }
}
