// SPDX-License-Identifier: MPL-2.0
//
// Reťaz členstva a kľúče jednej rodiny v tomto zariadení (0003 §4, §7.1). Sem sa dostane len to,
// čo prešlo overením; čo server tvrdí mimo reťaze, sa na nič bezpečnostné nepoužíva.

import {
  type Bajty,
  type CisloOkruhu,
  dekodujBalik,
  type IdHex,
  maPravoNaOkruh,
  type RolaClena,
  rovnakeBajty,
  type ZaznamClenstva,
} from '@poznamkovnik/protokol'
import { jePodstrceny, type KlucOkruhu, otvorBalik, posudBalik, vyrobBalik } from '../sifrovanie/balik'
import { zakladatelZKarty } from '../sifrovanie/karta'
import { type KluceUctu, kluceUctu2 } from '../sifrovanie/kluce'
import { Retaz } from '../sifrovanie/retaz'
import type { Databaza, RiadokClenstva } from '../ulozisko/databaza'
import { type KluceRodinnehoOkruhu, pridajKluc, type ZaznamKlucenky } from './klucenka'

export interface PrijateZaznamy {
  readonly nove: readonly { readonly zaznam: ZaznamClenstva; readonly pred: RolaClena | undefined }[]
  /** Server poslal záznam, ktorý nesedí s tým, čo už mám overené. */
  readonly rozpor?: string
  /** V poslanom úseku chýba začiatok. */
  readonly medzera?: boolean
}

export class StavRodiny {
  #retaz: Retaz
  #prijate: number[]
  #kluce: ZaznamKlucenky

  private constructor(
    readonly db: Databaza,
    readonly ucet: KluceUctu,
    kluce: ZaznamKlucenky,
    retaz: Retaz,
    prijate: number[],
  ) {
    this.#kluce = kluce
    this.#retaz = retaz
    this.#prijate = prijate
  }

  static async nacitaj(db: Databaza, ucet: KluceUctu, kluce: ZaznamKlucenky): Promise<StavRodiny> {
    const riadky = (await db.citaj(['clenstvo'], (t) => t.vsetky('clenstvo')))
      .filter((r) => r.priestor === kluce.priestor)
      .sort((a, b) => a.n - b.n)
    const retaz = new Retaz(kluce.priestor, zakladatelZKarty(kluce.kartaZakladatela))
    const prijate: number[] = []
    for (const r of riadky) {
      // Uložené záznamy sa overujú znova; poškodený zvyšok sa doplní zo servera.
      if (r.n !== retaz.n + 1 || retaz.pridaj(r.zaznam) !== undefined) break
      prijate.push(r.prijate)
    }
    return new StavRodiny(db, ucet, kluce, retaz, prijate)
  }

  get priestor(): IdHex {
    return this.#kluce.priestor
  }
  get retaz(): Retaz {
    return this.#retaz
  }
  get kluce(): ZaznamKlucenky {
    return this.#kluce
  }
  /** Kedy sa toto zariadenie o zázname dozvedelo. */
  prijate(n: number): number {
    return this.#prijate[n] ?? 0
  }

  /** Mám reťaz aspoň po hlavu, ktorú som dostal pri vstupe alebo od iného svojho zariadenia? */
  get uplna(): boolean {
    return this.#retaz.n >= this.#kluce.hlava.n
  }

  mojaRola(): RolaClena | undefined {
    return this.#retaz.clen(this.ucet.idClena)?.rola
  }
  okruh(o: CisloOkruhu): KluceRodinnehoOkruhu | undefined {
    return this.#kluce.okruhy[o]
  }
  kluc(o: CisloOkruhu, epocha: number): Uint8Array | undefined {
    return this.#kluce.okruhy[o]?.kluce.find((k) => k.epocha === epocha)?.kluc
  }
  najvyssiaEpocha(o: CisloOkruhu): number | undefined {
    return this.#najvyssi(o)?.epocha
  }
  /**
   * Najvyššia epocha, ktorej obálky podľa toho, čo mám overené, môžu existovať. Kým mám kľúč, ktorý vznikol po
   * poslednom odobratí, ďalší nevznikne; inak ju ohraničuje počet odobratí v reťazi.
   */
  moznaEpocha(o: CisloOkruhu): number {
    return this.klucNaSifrovanie(o)?.epocha ?? this.#retaz.vymen(o)
  }

  /**
   * Vyhodí podstrčené kľúče (`jePodstrceny`), aby sa nimi neotvárali ani obálky. Vráti okruhy, v ktorých taký bol:
   * treba v nich zabudnúť, čo sa zistilo jeho pomocou. Volá sa po každej zmene kľúčov aj reťaze a po štarte.
   */
  uprac(): readonly CisloOkruhu[] {
    const von: CisloOkruhu[] = []
    for (const o of [0, 1] as const) {
      const je = this.#kluce.okruhy[o]
      const kluce = je?.kluce.filter((k) => !this.#podstrceny(o, k))
      if (je === undefined || kluce === undefined || kluce.length === je.kluce.length) continue
      this.#kluce = { ...this.#kluce, okruhy: { ...this.#kluce.okruhy, [o]: { ...je, kluce } } }
      von.push(o)
    }
    return von
  }
  #podstrceny(o: CisloOkruhu, k: KlucOkruhu, kluce = this.#kluce.okruhy[o]?.kluce ?? []): boolean {
    return jePodstrceny(kluce, k, this.#retaz.stav.vymena[o])
  }

  /**
   * Kľúč najvyššej epochy. Prednosť majú kľúče, ktoré vznikli až po poslednom odobratí: vyššia epocha od
   * niekoho, kto medzitým odišiel, nesmie zatieniť ten, ktorý platí.
   */
  #najvyssi(o: CisloOkruhu): KlucOkruhu | undefined {
    const kluce = this.#kluce.okruhy[o]?.kluce
    return kluce?.filter((k) => k.n >= this.#retaz.stav.vymena[o]).at(-1) ?? kluce?.at(-1)
  }

  /** Bol po vzniku najvyššieho kľúča niekto odobratý alebo znížený? Potom ho treba vymeniť. */
  trebaVymenit(o: CisloOkruhu): boolean {
    const k = this.#najvyssi(o)
    return k !== undefined && k.n < this.#retaz.stav.vymena[o]
  }

  /**
   * Jediný kľúč, ktorým sa smie šifrovať (0003 §7.1). `undefined`: žiadny nemám, alebo ten najvyšší pozná
   * aj niekto, kto už na okruh nemá právo. Vtedy zmeny čakajú v zariadení na nový kľúč.
   */
  klucNaSifrovanie(o: CisloOkruhu): KlucOkruhu | undefined {
    return this.trebaVymenit(o) ? undefined : this.#najvyssi(o)
  }

  /**
   * Prevezme kľúče, ktoré uložilo iné zariadenie účtu do spoločnej kľúčenky. `nahradene`: okruhy, v ktorých
   * sa zmenil kľúč epochy, ktorú som už mal, alebo sa ukázalo, že bol podstrčený.
   */
  prevezmi(z: ZaznamKlucenky): { readonly zmena: boolean; readonly nahradene: readonly CisloOkruhu[] } {
    let zmena = false
    const nahradene: CisloOkruhu[] = []
    let okruhy = this.#kluce.okruhy
    for (const o of [0, 1] as const) {
      const ich = z.okruhy[o]
      if (ich === undefined) continue
      for (const k of ich.kluce) {
        const moj = okruhy[o]?.kluce.find((x) => x.epocha === k.epocha)
        const rovnaky = moj !== undefined && rovnakeBajty(moj.kluc, k.kluc)
        // Pri rozdielnom kľúči tej istej epochy platí neskorší, pri rovnakom veku ten v dokumente `ucet`:
        // vidia ho všetky moje zariadenia.
        if (moj !== undefined && (rovnaky ? k.n <= moj.n : k.n < moj.n)) continue
        if (this.#podstrceny(o, k, okruhy[o]?.kluce)) continue
        try {
          okruhy = { ...okruhy, [o]: pridajKluc(okruhy[o], ich.semienko, k) }
          zmena = true
          if (moj !== undefined && !rovnaky) nahradene.push(o)
        } catch {
          // iné semienko: nikdy sa nemení, taký záznam sa neprevezme
        }
      }
    }
    const hlava = z.hlava.n > this.#kluce.hlava.n ? z.hlava : this.#kluce.hlava
    if (zmena || hlava !== this.#kluce.hlava) this.#kluce = { ...this.#kluce, okruhy, hlava }
    const vyhodene = this.uprac()
    if (vyhodene.length > 0) zmena = true
    nahradene.push(...vyhodene)
    return { zmena, nahradene: [...new Set(nahradene)] }
  }

  // ───────── Reťaz ─────────

  /**
   * Overí a trvalo uloží záznamy od čísla `od`. Buď sa pripoja všetky, alebo pri prvom chybnom
   * tie pred ním; nikdy sa nič nenahradí ani neskráti.
   */
  async prijmiZaznamy(od: number, zaznamy: readonly Uint8Array[], cas: number): Promise<PrijateZaznamy> {
    const nova = this.#retaz.kopia()
    const nove: { zaznam: ZaznamClenstva; pred: RolaClena | undefined }[] = []
    const riadky: RiadokClenstva[] = []
    let rozpor: string | undefined
    let medzera = false
    for (const [i, bajty] of zaznamy.entries()) {
      const n = od + i
      if (n <= nova.n) {
        if (!nova.zhodujeSa(n, bajty)) rozpor = 'iný záznam na známom mieste reťaze'
      } else if (n > nova.n + 1) {
        medzera = true
      } else {
        const v = nova.over(bajty)
        const hlava = this.#kluce.hlava
        if ('chyba' in v) rozpor = `záznam reťaze: ${v.chyba}`
        else if (n === hlava.n && !rovnakeBajty(v.stav.hlava, hlava.odtlacok)) rozpor = 'reťaz nevedie k pripnutej hlave'
        // Moje Id smie mať v reťazi len moje kľúče. Krivku overila karta, druhý kľúč porovnám s vlastným (0026 §4.2).
        else if (this.#cudziaKarta(v.stav.clenovia.get(this.ucet.idClena)?.odtlacok)) rozpor = 'v reťazi je pod mojím menom cudzia karta'
        else {
          const pred = nova.clen(v.zaznam.clen)?.rola
          nova.pridaj(bajty)
          nove.push({ zaznam: v.zaznam, pred })
          riadky.push({ priestor: this.priestor, n, zaznam: Uint8Array.from(bajty), prijate: cas })
        }
      }
      if (rozpor !== undefined || medzera) break
    }
    if (riadky.length > 0) {
      await this.db.zapis(['clenstvo'], (t) => {
        for (const r of riadky) t.uloz('clenstvo', r)
      })
      this.#retaz = nova
      this.#prijate = [...this.#prijate, ...riadky.map((r) => r.prijate)]
    }
    return { nove, ...(rozpor === undefined ? {} : { rozpor }), ...(medzera ? { medzera } : {}) }
  }

  #cudziaKarta(odtlacok: Uint8Array | undefined): boolean {
    return odtlacok !== undefined && !rovnakeBajty(odtlacok, kluceUctu2(this.ucet).odtlacok)
  }

  // ───────── Kľúče ─────────

  /**
   * Posúdi balíky zo servera a prevezme dobré. Kľúčenku uloží volajúci, ak je `zmena`.
   *
   * Prevezme aj kľúče epoch, ktoré medzitým prestali platiť: kto bol offline počas viacerých výmen, bez nich
   * neprečíta, čo vzniklo medzi nimi. Šifrovať sa nimi nedá (`klucNaSifrovanie`).
   *
   * Balík epochy, ktorá podľa reťaze ešte vzniknúť nemohla, je zlý, nech ho podpísal ktokoľvek.
   *
   * `nahradene`: zmenil sa kľúč epochy, ktorú som už mal, alebo sa niektorý ukázal ako podstrčený. Stane sa to
   * len vtedy, keď môj vznikol pred posledným odobratím a nový je neskorší; môj mi teda mohol dať ten, kto už odišiel.
   */
  prijmiBaliky(
    okruh: CisloOkruhu,
    baliky: readonly Uint8Array[],
  ): { readonly zmena: boolean; readonly nahradene: boolean; readonly trebaRetaz: boolean; readonly zle: number } {
    let zmena = false
    let nahradene = false
    let trebaRetaz = false
    let zle = 0
    for (const bajty of baliky) {
      let b: ReturnType<typeof otvorBalik>
      try {
        // Balík ochrany 2 sa bez reťaze ani neotvorí: kľúče toho, kto ho podpísal, sú v nej.
        const { ochrana, n } = dekodujBalik(bajty)
        if (ochrana === 2 && n > this.#retaz.n) {
          trebaRetaz = true
          continue
        }
        b = otvorBalik(this.priestor, bajty, this.ucet, this.#retaz)
      } catch {
        zle++
        continue
      }
      const mam = this.#kluce.okruhy[okruh]
      const moj = mam?.kluce.find((k) => k.epocha === b.epocha)
      const rovnaky = moj !== undefined && rovnakeBajty(moj.kluc, b.kluc)
      if (moj !== undefined && b.okruh === okruh && (b.vznik <= moj.n || (!rovnaky && moj.n >= this.#retaz.stav.vymena[okruh]))) continue
      const posudok = b.okruh === okruh ? posudBalik(this.#retaz, b) : 'zly'
      if (posudok === 'treba_retaz') {
        trebaRetaz = true
      } else if (
        posudok === 'zly' ||
        b.epocha > this.#retaz.vymen(okruh, b.vznik) ||
        this.#podstrceny(okruh, { epocha: b.epocha, kluc: b.kluc, n: b.vznik }) ||
        (mam !== undefined && !rovnakeBajty(mam.semienko, b.semienko))
      ) {
        zle++
      } else {
        this.#prijmi(okruh, b.semienko, { epocha: b.epocha, kluc: b.kluc, n: b.vznik })
        zmena = true
        if (moj !== undefined && !rovnaky) nahradene = true
      }
    }
    if (this.uprac().length > 0) zmena = nahradene = true
    return { zmena, nahradene, trebaRetaz, zle }
  }

  #prijmi(okruh: CisloOkruhu, semienko: Bajty, k: KlucOkruhu): void {
    const hlava = this.#retaz.n > this.#kluce.hlava.n ? { n: this.#retaz.n, odtlacok: this.#retaz.hlava } : this.#kluce.hlava
    this.#kluce = { ...this.#kluce, hlava, okruhy: { ...this.#kluce.okruhy, [okruh]: pridajKluc(this.#kluce.okruhy[okruh], semienko, k) } }
  }

  /** Členovia, ktorí majú podľa hlavy reťaze na okruh právo. */
  prijemcovia(okruh: CisloOkruhu): readonly IdHex[] {
    return [...this.#retaz.stav.clenovia].filter(([, c]) => maPravoNaOkruh(c.rola, okruh)).map(([id]) => id)
  }

  /** Balíky daných epoch pre jedného člena; `undefined`, ak na okruh podľa reťaze právo nemá. */
  balikyPre(clen: IdHex, okruh: CisloOkruhu, kluce: readonly KlucOkruhu[]): Bajty[] | undefined {
    const karta = this.prijemcovia(okruh).includes(clen) ? (this.#retaz.karta2(clen) ?? this.#retaz.karta(clen)) : undefined
    const o = this.#kluce.okruhy[okruh]
    if (karta === undefined || o === undefined || !this.uplna) return undefined
    const kto = this.#retaz.stav.ochrana === 2 ? kluceUctu2(this.ucet) : this.ucet.identita
    return kluce.map((k) => vyrobBalik(this.#retaz, okruh, k, o.semienko, karta, kto))
  }
}
