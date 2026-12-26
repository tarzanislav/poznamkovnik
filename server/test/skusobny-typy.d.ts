// SPDX-License-Identifier: AGPL-3.0-only

export interface MoznostiServera {
  /**
   * Nastavenia z wrangler.jsonc, ktoré má test zmeniť, napr. `{ RIADKY_MAX: '1000' }`. Navyše `ODKAZY_KLUC`:
   * kľúč autora namiesto odkazy.json (bez neho je prázdny, aby testy nezáviseli od skutočného) a `SKUSOBNA_SLUZBA`:
   * adresa `spustiSkusobnuSluzbu()`, kam idú všetky upozornenia; bez nej doručenie zlyhá ako pri výpadku siete.
   */
  readonly nastavenia?: Readonly<Record<string, string>>
  /** `worker-skusobny.ts` z iného vydania; skúška prechodu (skusky/prechod.py) ním spúšťa starý server. */
  readonly vstup?: string
  /** Priečinok s uloženými údajmi. Server nad tým istým priečinkom pokračuje tam, kde predošlý skončil, ako po nasadení. */
  readonly kam?: string
}

/** Skutočný Worker v miestnom workerd (Miniflare). `priestor` je všade Id ako 32 znakov hex. */
export interface SkusobnyServer {
  /** Napr. `http://127.0.0.1:41235` – hodnota pre `MoznostiJadra.server`. */
  readonly url: string
  /** O koľko sú hodiny servera pred skutočným časom. */
  posunHodiny(ms: number): Promise<void>
  /** Zavolá budík priestoru (trvalé zmazanie); vráti čas, na ktorý bol nastavený. */
  budik(priestor: string): Promise<number | null>
  /** Budík objektu zmizne bez zazvonenia, ako po opakovanom zlyhaní v Cloudflare. */
  zrusBudik(priestor: string): Promise<void>
  /** To isté pri objekte triedy `Schranka` (`odkazy`: zmazanie po 90 dňoch). */
  budikSchranky(meno: string): Promise<number | null>
  /** Uspí objekt ako Cloudflare: pamäť sa stratí, spojenia ostanú (V6). */
  uspi(priestor: string): Promise<void>
  /** Výpadok: objekt sa reštartuje a všetky jeho spojenia sa prerušia. Uložené dáta ostanú. */
  prerus(priestor: string): Promise<void>
  /** Reštart objektu triedy `Schranka`: stratí pamäť, uložené dáta ostanú. */
  prerusSchranku(meno: string): Promise<void>
  /** Strata servera: zmaže úložisko priestoru a preruší spojenia (S14). */
  zabudni(priestor: string): Promise<void>
  /**
   * Vyčerpaný denný limit bezplatného plánu: každý zápis do priestorov zlyhá ako v Cloudflare.
   * `poZapisoch`: koľko príkazov ešte prejde – limit sa tak dá vyčerpať uprostred jednej správy.
   */
  dennyLimit(zapnuty: boolean, poZapisoch?: number): Promise<void>
  /** Príkaz SQL priamo v úložisku priestoru (kontrola aj poškodenie dát); bajty vráti ako `{ hex }`. */
  sql<R = Record<string, unknown>>(priestor: string, prikaz: string, ...hodnoty: (string | number | null)[]): Promise<R[]>
  /** To isté v objekte triedy `Schranka` (`brana`, `z:<id>`). */
  sqlSchranky<R = Record<string, unknown>>(meno: string, prikaz: string, ...hodnoty: (string | number | null)[]): Promise<R[]>
  /** Počítadlá od spustenia: zapísané a prečítané riadky vo všetkých priestoroch a počet vytvorení objektu `Priestor`. */
  stav(): Promise<{ readonly zapisane: number; readonly precitane: number; readonly instancie: number; readonly budiky: number }>
  zastav(): Promise<void>
}

/** Miestna náhrada služby prehliadača, ktorej server odovzdáva upozornenia. */
export interface SkusobnaSluzba {
  readonly url: string
  /** Čo dostala; `adresa` je adresa odberu, ktorú by server volal naozaj. */
  readonly prijate: readonly { readonly adresa: string; readonly metoda: string; readonly hlavicky: Readonly<Record<string, string>>; readonly balik: Uint8Array }[]
  /** Kód odpovede podľa adresy odberu; `mlci` = služba neodpovie. */
  odpovedaj(f: (adresa: string) => number | 'mlci'): void
  zavri(): Promise<void>
}
export declare function spustiSkusobnuSluzbu(): Promise<SkusobnaSluzba>

export declare function spustiSkusobnyServer(moznosti?: MoznostiServera): Promise<SkusobnyServer>
