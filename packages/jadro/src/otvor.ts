// SPDX-License-Identifier: MPL-2.0
//
// Otvorenie zariadenia. Knižnica dokumentov (Loro) je osem desatín toho, čo sa pri prvom otvorení sťahuje, preto
// sa na ňu čaká až vtedy, keď sa má otvoriť dokument. Účet sa dá založiť aj bez nej:
//
//   prázdne → účet je celý v úschove (jeden zápis) → knižnica sa stiahla → prvý dokument účtu
//
// Pád pred zápisom účtu nechá čisté zariadenie. Po ňom je účet hotový a ďalšie otvorenie pokračuje rovnakou cestou
// ako prvé: účet sa vždy číta z úschovy a čo v dokumente chýba, sa doplní (test U21).

import { Chyba } from './chyby'
import { NastaveniaZariadenia } from './moduly/nastavenia-zariadenia'
import { type Napojenie, prostredie, zamkni } from './prostredie'
import type { Jadro, MoznostiJadra, OtvorJadro, Rozbeh, StavZariadenia, Zaciatok } from './rozhranie'
import { Databaza } from './ulozisko/databaza'
import { USCHOVA } from './ulozisko/uschova'

/** Stiahne časť jadra, ktorú prvá obrazovka nepotrebuje. Ďalšie volanie ju už nesťahuje. */
export const nacitajCele = (): Promise<typeof import('./cele')> => import('./cele')
/** Zakladanie účtu: kľúče a ich uloženie. */
export const nacitajZalozenie = (): Promise<typeof import('./ucet/zariadenie')> => import('./ucet/zariadenie')

/** Vstup pre aplikáciu; `Napojenie` používajú len testy. */
export async function otvorSNapojenim(moznosti: MoznostiJadra, napojenie: Napojenie = {}): Promise<StavZariadenia> {
  const p = prostredie(moznosti, napojenie)
  const uvolni = await zamkni(napojenie.zamky)
  if (uvolni === undefined) return { stav: 'uz_otvorene' }
  let db: Databaza | undefined
  const vzdajSa = (e: unknown): never => {
    db?.zatvor()
    uvolni()
    throw e instanceof Chyba ? e : new Chyba('ine', 'jadro sa nepodarilo otvoriť', { cause: e })
  }
  try {
    const databaza = (db = await Databaza.otvor(p.idb))
    const nastavenia = new NastaveniaZariadenia(databaza)
    const { kniznica } = moznosti
    let zlozene: ReturnType<(typeof import('./cele'))['zloz']> | undefined
    const zloz = async (): Promise<NonNullable<typeof zlozene>> => {
      const [cele] = await Promise.all([nacitajCele(), kniznica?.priprav()])
      return (zlozene ??= cele.zloz({ p, db: databaza, uvolni, nastavenia }))
    }
    const otvorUlozene = async (): Promise<Jadro> => (await (await zloz()).otvorUlozene()).spusti()
    const rozbeh = (): Rozbeh => {
      let otvara: Promise<Jadro> | undefined
      return {
        nastavenia,
        pripravZvysok: async () => void (await zloz()),
        dokonci: () => (otvara ??= otvorUlozene().catch(vzdajSa)),
      }
    }

    if ((await p.uschova.nacitaj(USCHOVA.zariadenie)) === undefined) return { stav: 'prazdne', zaciatok: zaciatok(rozbeh, zloz, p) }
    if (kniznica !== undefined && !kniznica.pripravena()) return { stav: 'rozbehnute', rozbeh: rozbeh() }
    return { stav: 'pripravene', jadro: await otvorUlozene() }
  } catch (e) {
    return vzdajSa(e)
  }
}

function zaciatok(rozbeh: () => Rozbeh, zloz: () => Promise<{ readonly parovanie: { zaciatok(): Omit<Zaciatok, 'novyUcet' | 'rozbehni'> } }>, p: ReturnType<typeof prostredie>): Zaciatok {
  let rozbehnute: Promise<Rozbeh> | undefined
  const rozbehni = (): Promise<Rozbeh> =>
    // Druhé volanie nesmie založiť druhý účet; po neúspešnom zápise v zariadení žiadny nie je a skúsi sa znova.
    (rozbehnute ??= (async () => {
      const { novyUcet, ulozZariadenie } = await nacitajZalozenie()
      await ulozZariadenie(p.uschova, novyUcet(p.platforma, p.teraz()))
      return rozbeh()
    })().catch((e: unknown) => {
      rozbehnute = undefined
      throw e
    }))
  const pripoj = async (): Promise<Omit<Zaciatok, 'novyUcet' | 'rozbehni'>> => (await zloz()).parovanie.zaciatok()
  return {
    rozbehni,
    novyUcet: async () => {
      const r = await rozbehni()
      // Zvlášť, aby výpadok internetu pri sťahovaní zariadenie nezatvoril a dalo sa pokračovať.
      await r.pripravZvysok()
      return r.dokonci()
    },
    ukazQr: async (kto) => (await pripoj()).ukazQr(kto),
    prijmiQr: async (text, ucel, kto) => (await pripoj()).prijmiQr(text, ucel, kto),
    obnovZKodu: async (kod) => (await pripoj()).obnovZKodu(kod),
  }
}

export const otvorJadro: OtvorJadro = (moznosti) => otvorSNapojenim(moznosti)
