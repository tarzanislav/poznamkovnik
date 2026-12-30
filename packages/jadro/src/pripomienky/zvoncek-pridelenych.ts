// SPDX-License-Identifier: MPL-2.0
//
// Zvonček pridelenej pripomienky (0022): komu zazvoniť po tom, čo tento človek niekomu pridelil pripomienku alebo termín.
// Čo je nové pre mňa, sa tu nesleduje; kto vec videl, je zapísané pri nej samej (`Pridelenie.videne`).

import { objekt, zoznamTextov } from '../dokumenty/hodnoty'
import type { Id, IdClena, ZvoncekPridelenych } from '../rozhranie'
import { PRIDELENE } from './obsah'
import { type OkolieZvonceka, type UlozenyZvoncek, ZvoncekNaServeri } from './zvoncek-servera'

export interface OkoliePridelenych extends OkolieZvonceka {
  /** Komu patria tieto veci práve teraz, ak som im ich pridelil ja a ešte ich nevideli. */
  prijemcovia(dok: Id, veci: readonly Id[]): readonly IdClena[]
}
/** `miestne`, kľúč `zvoncek-pripomienky`. */
interface Ulozene extends UlozenyZvoncek {
  /** Dokument a v ňom veci, ktoré som pridelil a za ktoré ešte treba zazvoniť. */
  readonly zazvonit: Readonly<Record<Id, readonly Id[]>>
}

export class ZvoncekPridelenychZariadenia extends ZvoncekNaServeri<OkoliePridelenych, Ulozene> implements ZvoncekPridelenych {
  constructor(o: OkoliePridelenych) {
    super(o, {
      zvoncek: 'zvoncek_pripomienky', videne: 'pridelene_videne', modul: 'pripomienky', kluc: PRIDELENE, kam: 'pripomienky', znacka: PRIDELENE,
      text: (t, skryty) => t.pridelene(skryty),
    }, { zazvonit: {}, adresa: '' })
  }

  protected override precitaj(x: Readonly<Record<string, unknown>>): Ulozene {
    let { zazvonit } = this.u
    for (const [dok, veci] of Object.entries(objekt(x['zazvonit']))) zazvonit = pridaj(zazvonit, dok, zoznamTextov(veci))
    return { zazvonit, adresa: String(x['adresa'] ?? '') }
  }

  /** Človek na tomto zariadení vec v rodine niekomu pridelil. */
  pridelene(dok: Id, vec: Id): void {
    this.zapamataj({ zazvonit: pridaj(this.u.zazvonit, dok, [vec]) })
    this.prehodnot()
  }

  protected override zazvon(): void {
    const caka = Object.entries(this.u.zazvonit)
    if (caka.length === 0 || !this.pripojene) return
    // Server, ktorý tento zvonček pozná, sa ohlásil skôr, než poslal zmeny. Tento nie, niet komu povedať.
    if (this.server === undefined) return this.o.docitana() ? this.zapamataj({ zazvonit: {} }) : undefined
    const hotove = caka.filter(([dok]) => this.o.odoslany(dok))
    if (hotove.length === 0) return
    // Až teraz sa pozrie, komu vec patrí: človek si to mohol rozmyslieť skôr, než sa zariadenie pripojilo.
    const komu = [...new Set(hotove.flatMap(([dok, veci]) => this.o.prijemcovia(dok, veci)))]
    if (komu.length > 0 && !this.o.posli({ typ: 'pridelene', komu })) return
    this.zapamataj({ zazvonit: Object.fromEntries(caka.filter((x) => !hotove.includes(x))) })
  }
}

const pridaj = (kam: Ulozene['zazvonit'], dok: Id, veci: readonly Id[]): Ulozene['zazvonit'] => ({ ...kam, [dok]: [...new Set([...(kam[dok] ?? []), ...veci])] })
