// SPDX-License-Identifier: MPL-2.0
//
// Kedy má miestna zmena odísť (docs/rozhodnutia/0006). Zmena je v zariadení uložená skôr, než sa sem dostane;
// tu sa rozhoduje len o tom, na čo niekto čaká a čo môže ísť spolu v jednej dávke. Od spôsobu prenosu nezávisí.

import type { IdHex } from '@poznamkovnik/protokol'

/**
 * `hned`: niekto na to čaká. `pokojne`: človek si píše. `nakup`: odškrtnutie v režime v obchode; kým je
 * pripojený ešte niekto, je to `hned`.
 */
export type Trieda = 'hned' | 'pokojne' | 'nakup'

/** Koľko iných zariadení je práve pripojených v tom istom priestore. */
export interface Pritomni {
  /** Moje ďalšie zariadenia. */
  readonly moje: number
  /** Zariadenia ostatných členov. */
  readonly ini: number
}

interface Casy {
  /** Po poslednej zmene. */
  readonly po: number
  /** Od prvej neodoslanej zmeny, aj keď človek pracuje bez prestávky. */
  readonly najneskor: number
}

/** Jediné miesto s hodnotami; meraním sa dajú doladiť. */
export const CASY_ODOSLANIA = {
  hned: { po: 1500, najneskor: 6000 },
  nakupSam: { po: 60_000, najneskor: 180_000 },
  /** Poznámka, keď je pripojený iný člen rodiny, len moje druhé zariadenie, alebo nikto. */
  pokojneIny: { po: 5000, najneskor: 20_000 },
  pokojneMoje: { po: 15_000, najneskor: 60_000 },
  pokojneNikto: { po: 45_000, najneskor: 180_000 },
} as const satisfies Record<string, Casy>

/** Dokument, ktorého sa človek tak dlho nedotkol, sa pridá k dávke, ktorá práve odchádza. */
export const DOPISANE_PO = 5000

const POKOJNE: Readonly<Record<string, (ucel: string) => boolean>> = {
  // Presun je zdieľanie s rodinou alebo jeho zrušenie, fotka býva bloček alebo oznam pre ostatných; na to niekto čaká.
  poznamka: (ucel) => ucel !== 'presun' && ucel !== 'priloha',
  zosity: (ucel) => ucel !== 'presun',
  // Našepkávač položiek; samotná položka ide v dokumente zoznamu.
  nakup: (ucel) => ucel === 'pamat',
  // Kľúče rodiny, zariadenia a záchranný kód sú správa účtu.
  ucet: (ucel) => ucel === 'profil' || ucel === 'nastavenia' || ucel === 'moduly' || ucel === 'uvody',
}

/** Trieda podľa druhu dokumentu a účelu zápisu. Čo tu nie je, je `hned`: nový druh nesmie prísť neskoro. */
export function trieda(druh: string, ucel: string): Trieda {
  if (druh === 'zoznam' && ucel === 'odskrtni_v_obchode') return 'nakup'
  return POKOJNE[druh]?.(ucel) === true ? 'pokojne' : 'hned'
}

const PORADIE: Readonly<Record<Trieda, number>> = { hned: 2, nakup: 1, pokojne: 0 }

interface Caka {
  readonly trieda: Trieda
  readonly prva: number
  readonly posledna: number
}

export class Planovac {
  readonly #caka = new Map<IdHex, Caka>()
  /** `undefined`: server to ešte nepovedal. Vtedy sa predpokladá, že niekto pripojený je. */
  pritomni: Pritomni | undefined

  constructor(readonly druh: 'sukromny' | 'rodina') {}

  get prazdny(): boolean {
    return this.#caka.size === 0
  }

  zmena(dok: IdHex, t: Trieda, cas: number): void {
    const je = this.#caka.get(dok)
    this.#caka.set(dok, { trieda: je !== undefined && PORADIE[je.trieda] > PORADIE[t] ? je.trieda : t, prva: je?.prva ?? cas, posledna: cas })
  }

  /** Dokument (alebo všetko) smie odísť hneď. */
  uvolni(dok?: IdHex): void {
    if (dok === undefined) this.#caka.clear()
    else this.#caka.delete(dok)
  }

  caka(dok: IdHex): boolean {
    return this.#caka.has(dok)
  }

  cakajuce(): IterableIterator<IdHex> {
    return this.#caka.keys()
  }

  #casy(t: Trieda): Casy {
    const { moje, ini } = this.pritomni ?? { moje: 1, ini: this.druh === 'rodina' ? 1 : 0 }
    const nikto = moje + ini === 0
    if (t === 'hned' || (t === 'nakup' && !nikto)) return CASY_ODOSLANIA.hned
    if (t === 'nakup') return CASY_ODOSLANIA.nakupSam
    return ini > 0 ? CASY_ODOSLANIA.pokojneIny : nikto ? CASY_ODOSLANIA.pokojneNikto : CASY_ODOSLANIA.pokojneMoje
  }

  #splatne(x: Caka): number {
    const { po, najneskor } = this.#casy(x.trieda)
    return Math.min(x.posledna + po, x.prva + najneskor)
  }

  /** Kedy má odísť najbližšia dávka. */
  kedy(): number | undefined {
    let najskor: number | undefined
    for (const x of this.#caka.values()) najskor = Math.min(najskor ?? Infinity, this.#splatne(x))
    return najskor
  }

  /** Kedy vznikla najstaršia zmena, ktorá ešte čaká na dávku. */
  najstarsia(): number | undefined {
    let von: number | undefined
    for (const x of this.#caka.values()) von = Math.min(von ?? Infinity, x.prva)
    return von
  }

  /** Dokedy najneskôr odíde posledné z toho, čo sa teraz zbiera, aj keď človek píše bez prestávky. */
  dokedy(): number | undefined {
    let von: number | undefined
    for (const x of this.#caka.values()) von = Math.max(von ?? 0, x.prva + this.#casy(x.trieda).najneskor)
    return von
  }

  /**
   * Uvoľní, čomu čas uplynul. Keď niečo odchádza, vezme so sebou aj ostatné, čo už človek dopísal: dávka má
   * miesto a neskôr by to stálo ďalšiu. Rozpísané ostáva, inak by jeden dokument odišiel dvakrát.
   */
  uvolniSplatne(cas: number): void {
    if ((this.kedy() ?? Infinity) > cas) return
    for (const [dok, x] of [...this.#caka]) if (this.#splatne(x) <= cas || cas - x.posledna >= DOPISANE_PO) this.#caka.delete(dok)
  }
}
