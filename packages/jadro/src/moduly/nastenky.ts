// SPDX-License-Identifier: MPL-2.0
//
// Nástenka (0025): nástenky a kartičky sú dve kolekcie v jednom dokumente priestoru, v rodine v okruhu, ktorý vidia všetci.

import type { LoroMap } from 'loro-crdt'
import { bezPrazdnych, cisloAleboNic, text, textAleboNic } from '../dokumenty/polia'
import type { Dok } from '../dokumenty/spravca'
import { adresaOdkazu } from '../nastenka/adresa'
import { jeFarba, jeMenoSymbolu, NAJDLHSI_TEXT_KARTICKY, overKarticku, overNastenku } from '../nastenka/zaznamy'
import { DRUHY_KARTICIEK, DRUHY_PRIPNUTYCH, HLAVNA_NASTENKA, type Id, type Karticka, type Nastenka, type Nastenky, TYPY_KODOV } from '../rozhranie'
import { KolekciaLoro, type PopisKolekcie } from './kolekcia'
import { jedinyDokument, type KontextPriestoru } from './kontext'

export const DOKUMENT_NASTENKY = 'nastenka'

type Surovy = Readonly<Record<string, unknown>>
const jeden = <T extends string>(z: readonly T[], h: unknown): T | undefined => z.find((x) => x === h)
const vzhlad = (s: Surovy) => ({ symbol: jeMenoSymbolu(s['symbol']) ? s['symbol'] : undefined, farba: jeFarba(s['farba']) ? s['farba'] : undefined, poradie: text(s['poradie']) })

const POPIS_NASTENIEK: PopisKolekcie<Nastenka> = {
  dokument: DOKUMENT_NASTENKY,
  koren: 'nastenky',
  polia: ['nazov', 'symbol', 'farba', 'poradie'],
  vzdy: [HLAVNA_NASTENKA],
  zoSurovych: (s) => bezPrazdnych({ nazov: text(s['nazov']), ...vzhlad(s) }),
  over: overNastenku,
}

const POPIS_KARTICIEK: PopisKolekcie<Karticka> = {
  dokument: DOKUMENT_NASTENKY,
  koren: 'karticky',
  polia: ['nastenka', 'druh', 'nazov', 'text', 'adresa', 'typ_kodu', 'vec_druh', 'vec_id', 'vec_kde', 'fotka', 'komu', 'pochvala', 'symbol', 'farba', 'poradie', 'do'],
  zoSurovych: (s) => {
    const adresa = adresaOdkazu(s['adresa'])
    const vec = jeden(DRUHY_PRIPNUTYCH, s['vec_druh'])
    const typ = jeden(TYPY_KODOV, s['typ_kodu'])
    let druh = jeden(DRUHY_KARTICIEK, s['druh'])
    const komu = textAleboNic(s['komu'])
    // Čo táto verzia nepozná alebo čo je pokazené, ukáže sa ako oznam s názvom; v dátach ostáva, ako prišlo (0001 §7).
    if ((druh === 'odkaz' && adresa === undefined) || (druh === 'vec' && vec === undefined) || (druh === 'kod' && typ === undefined) || (druh === 'pochvala' && !komu)) druh = undefined
    return bezPrazdnych({
      nastenka: text(s['nastenka'], HLAVNA_NASTENKA),
      druh: druh ?? 'oznam',
      nazov: text(s['nazov']),
      // Obsah kódu neznámeho druhu nie je oznam: môže v ňom byť heslo k Wi-Fi. Pridlhý text mohla zapísať len upravená aplikácia.
      text: s['druh'] === 'kod' && druh !== 'kod' ? undefined : textAleboNic(s['text'])?.slice(0, NAJDLHSI_TEXT_KARTICKY),
      adresa: druh === 'odkaz' ? adresa : undefined,
      typ_kodu: druh === 'kod' ? typ : undefined,
      vec_druh: druh === 'vec' ? vec : undefined,
      vec_id: druh === 'vec' ? textAleboNic(s['vec_id']) : undefined,
      vec_kde: s['vec_kde'] === 'rodina' ? ('rodina' as const) : undefined,
      fotka: druh === 'vec' && vec === 'poznamka' ? textAleboNic(s['fotka']) : undefined,
      komu: druh === 'pochvala' ? komu : undefined,
      pochvala: druh === 'pochvala' && jeMenoSymbolu(s['pochvala']) ? s['pochvala'] : undefined,
      ...vzhlad(s),
      do: /^\d{4}-\d{2}-\d{2}$/u.test(text(s['do'])) ? text(s['do']) : undefined,
    })
  },
  over: overKarticku,
}

export class NastenkyJadra implements Nastenky {
  readonly nastenky: KolekciaLoro<Nastenka>
  readonly karticky: KolekciaLoro<Karticka>

  constructor(
    readonly k: KontextPriestoru,
    vCieli: (priestor: string) => NastenkyJadra | undefined,
  ) {
    const kam = jedinyDokument(k, 0, DOKUMENT_NASTENKY)
    this.nastenky = new KolekciaLoro(k, POPIS_NASTENIEK, kam, (p) => vCieli(p)?.nastenky)
    this.karticky = new KolekciaLoro(k, POPIS_KARTICIEK, kam, (p) => vCieli(p)?.karticky)
  }

  zmena(d: Dok): void {
    if (d.kam.dok !== this.nastenky.kam.dok) return
    this.nastenky.zmena(d)
    this.karticky.zmena(d)
  }

  /** Po odchode z rodiny s kópiou: kartičky mojej nástenky, ktoré ukazovali na rodinnú vec, ukážu na jej kópiu u mňa. */
  async prepojZRodiny(nove: ReadonlyMap<Id, Id>): Promise<void> {
    if (this.k.spravca.riadok(this.k.id, this.karticky.kam.dok) === undefined) return
    for (const k of await this.karticky.vsetky.pripravene()) {
      const id = k.vec_kde === 'rodina' && k.vec_id !== undefined ? nove.get(k.vec_id) : undefined
      if (id !== undefined) await this.karticky.uprav(k.id, { vec_id: id, vec_kde: null } as never)
    }
  }

  /** `nove`: Id skopírovaných vecí v cieli; pripnuté kartičky ukazujú na ne. */
  async kopirujDo(ciel: NastenkyJadra, nove: ReadonlyMap<Id, Id>): Promise<void> {
    if (this.k.spravca.riadok(this.k.id, this.nastenky.kam.dok) === undefined) return
    await this.nastenky.kopirujDo(ciel.nastenky)
    await this.karticky.kopirujDo(ciel.karticky, undefined, (m: LoroMap) => {
      const id = m.get('vec_kde') === undefined ? nove.get(String(m.get('vec_id'))) : undefined
      if (id !== undefined) m.set('vec_id', id)
    })
  }
}
