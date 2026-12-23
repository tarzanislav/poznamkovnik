// SPDX-License-Identifier: MPL-2.0
//
// Čo o svojich neodoslaných zmenách povedať ostatným (docs/rozhodnutia/0008). Posiela sa skoro, aby to server
// vedel, aj keď zariadenie zmizne; ukáže sa až po lehote alebo po odpojení. Je to len informácia: nič tu neposúva
// kurzor ani neoznačuje za odoslané. Od spôsobu prenosu nezávisí.

import type { Caka, CisloOkruhu, IdHex } from '@poznamkovnik/protokol'

/** Zbieranie dávky, ktoré potrvá, sa serveru oznámi po tomto čase. */
export const BEZNE_PO = 10_000
/** K lehote, dokedy má dávka odísť, sa pridá čas na cestu. */
const REZERVA = 15_000
/** Zmena, ktorá má ísť hneď a nejde, lebo zariadenie najprv dlho číta, sa oznámi po tomto čase. */
const ZDRZANE_PO = 2_000
/** Toľko smie trvať dávka, ktorá už odchádza, kým sa povie, že zmeny meškajú. */
const NA_CESTE = 10_000
/** Zmena kódu sa neposiela častejšie. */
const NAJMENEJ_MEDZI = 30_000
/** Pred takouto dávkou ide oznam: na pomalej sieti by inak ostal za ňou. */
export const VELKA_DAVKA = 20_000

/** Príčiny; `nezname`: zmeny čakajú, ale zariadenie nevie povedať prečo. Kód 2 dáva len server. */
export const KOD = { nezname: 0, pomale: 1, odpojene: 2, plnyServer: 3, staraVerzia: 4, plneZariadenie: 5, cakaNaKluc: 6, odmietnute: 7 } as const

export interface Neodoslane {
  readonly pocet: number
  /** Najviac `LIMITY.dokumentovVPredzvesti`, bez ohľadu na druh. */
  readonly doky: readonly IdHex[]
  /** Prekážka, o ktorej zariadenie vie; bez nej `nezname` alebo `pomale`. */
  readonly kod: number
  /** Kedy má odísť dávka, ktorá sa zbiera, a dokedy najneskôr; prázdne, keď zmeny majú ísť hneď. */
  readonly kedy: number | undefined
  readonly dokedy: number | undefined
  readonly vLete: boolean
}
type Oznam = Omit<Caka, 'okruh'>
const nicNebrani = (kod: number): boolean => kod <= KOD.pomale

export class Ohlasovanie {
  readonly #od = new Map<CisloOkruhu, number>()
  /** Čo má server. `davka`: platí to pre dávku, ktorá už odchádza; `stare`: časť odišla, lehota už neplatí. */
  readonly #ma = new Map<CisloOkruhu, { readonly kod: number; readonly cas: number; readonly davka: boolean; readonly stare?: true }>()
  #prihlasene: number | undefined

  /** Server, ktorý o predzvestiach nevie, žiadnu nedostane. */
  get zapnute(): boolean {
    return this.#prihlasene !== undefined
  }

  koniecSpojenia(): void {
    this.#prihlasene = undefined
    this.#ma.clear()
  }

  /** Server predzvesti pozná; `moje` sú okruhy, o ktorých stále hovorí ostatným za toto zariadenie. */
  pozna(moje: readonly CisloOkruhu[], cas: number): void {
    this.#prihlasene ??= cas
    for (const o of moje) if (!this.#ma.has(o)) this.#ma.set(o, { kod: KOD.nezname, cas: 0, davka: false })
  }

  zmena(okruh: CisloOkruhu, cas: number): void {
    if (!this.#od.has(okruh)) this.#od.set(okruh, cas)
  }

  ohlasene(okruh: CisloOkruhu): boolean {
    return this.#ma.has(okruh)
  }

  /** Server oznam zrušil sám: prijal poslednú dávku. */
  odoslane(okruh: CisloOkruhu): void {
    this.#ma.delete(okruh)
    this.#od.delete(okruh)
  }

  /** Server prijal dávku a ďalšie zmeny ešte čakajú, najstaršia z nich od `od`. */
  ciastocne(okruh: CisloOkruhu, od: number): void {
    this.#od.set(okruh, od)
    const ma = this.#ma.get(okruh)
    if (ma !== undefined) this.#ma.set(okruh, { ...ma, davka: false, stare: true })
  }

  #oznam(okruh: CisloOkruhu, x: Neodoslane, este: number, cas: number, davka = false): Oznam {
    this.#ma.set(okruh, { kod: x.kod, cas, davka })
    return { doky: x.doky, pocet: x.pocet, vek: Math.max(0, cas - (this.#od.get(okruh) ?? cas)), este: Math.max(0, este), kod: x.kod }
  }

  /** Pred dávkou, ktorá môže ísť dlho. */
  predDavkou(okruh: CisloOkruhu, x: Neodoslane, cas: number): Oznam | undefined {
    if (!this.zapnute || !nicNebrani(x.kod) || this.#ma.get(okruh)?.davka === true) return undefined
    return this.#oznam(okruh, x, NA_CESTE, cas, true)
  }

  /** Čo poslať teraz, alebo o koľko ms sa pozrieť znova. */
  posud(okruh: CisloOkruhu, x: Neodoslane, cas: number): { readonly posli?: Oznam; readonly znova?: number } {
    if (x.pocet === 0) this.#od.delete(okruh)
    else this.zmena(okruh, cas)
    if (this.#prihlasene === undefined) return {}
    const ma = this.#ma.get(okruh)
    if (x.pocet === 0) {
      if (ma === undefined) return {}
      // Zariadenie sa vrátilo a nemá čo poslať, alebo človek zmenu vrátil späť: nesmie po ňom ostať výstraha.
      this.#ma.delete(okruh)
      return { posli: { doky: [], pocet: 0, vek: 0, este: 0, kod: 0 } }
    }
    if (nicNebrani(x.kod)) {
      // Kým zmeny neodídu, platí, čo už server má; len vyriešená prekážka sa odvolá.
      if (ma !== undefined && nicNebrani(ma.kod)) {
        // Zvyšok má vlastnú lehotu; so starou by výstraha svietila, hoci zmeny chodia načas.
        if (ma.stare !== true || x.vLete) return {}
        return { posli: this.#oznam(okruh, x, x.dokedy === undefined ? NA_CESTE : x.dokedy - cas + REZERVA, cas) }
      }
      if (ma === undefined) {
        if (x.vLete) return {}
        const od = this.#od.get(okruh)!
        const skor = x.kedy === undefined || x.dokedy === undefined ? Math.max(od, this.#prihlasene) + ZDRZANE_PO : od + BEZNE_PO
        if (cas < skor) return { znova: skor - cas }
        if (x.kedy === undefined || x.dokedy === undefined) return { posli: this.#oznam(okruh, x, NA_CESTE, cas) }
        // Čo odíde o chvíľu, sa neoplatí ohlasovať.
        if (x.kedy - cas <= BEZNE_PO) return {}
        return { posli: this.#oznam(okruh, x, x.dokedy - cas + REZERVA, cas) }
      }
    }
    if (ma?.kod === x.kod) return {}
    if (ma !== undefined && ma.cas + NAJMENEJ_MEDZI > cas) return { znova: ma.cas + NAJMENEJ_MEDZI - cas }
    return { posli: this.#oznam(okruh, x, nicNebrani(x.kod) ? NA_CESTE : 0, cas) }
  }
}
