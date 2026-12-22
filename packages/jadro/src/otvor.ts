// SPDX-License-Identifier: MPL-2.0
import { Chyba } from './chyby'
import { JadroImpl } from './jadro'
import { type Napojenie, prostredie, zamkni } from './prostredie'
import type { MoznostiJadra, OtvorJadro, StavZariadenia } from './rozhranie'
import { ParovanieUctu } from './ucet/pripojenie'
import { nacitajZariadenie } from './ucet/zariadenie'
import { Databaza } from './ulozisko/databaza'

/** Vstup pre aplikáciu; `Napojenie` používajú len testy. */
export async function otvorSNapojenim(moznosti: MoznostiJadra, napojenie: Napojenie = {}): Promise<StavZariadenia> {
  const p = prostredie(moznosti, napojenie)
  const uvolni = await zamkni(napojenie.zamky)
  if (uvolni === undefined) return { stav: 'uz_otvorene' }
  let db: Databaza | undefined
  try {
    db = await Databaza.otvor(p.idb)
    const databaza = db
    const parovanie: ParovanieUctu = new ParovanieUctu(p, (z) => JadroImpl.otvor({ p, db: databaza, z, uvolni, parovanie }))
    const z = await nacitajZariadenie(p.uschova)
    if (z === undefined) return { stav: 'prazdne', zaciatok: parovanie.zaciatok() }
    return { stav: 'pripravene', jadro: (await parovanie.otvor(z)).spusti() }
  } catch (e) {
    db?.zatvor()
    uvolni()
    throw e instanceof Chyba ? e : new Chyba('ine', 'jadro sa nepodarilo otvoriť', { cause: e })
  }
}

export const otvorJadro: OtvorJadro = (moznosti) => otvorSNapojenim(moznosti)
