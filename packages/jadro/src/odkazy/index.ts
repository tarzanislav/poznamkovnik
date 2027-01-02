// SPDX-License-Identifier: MPL-2.0
import { prijemcaOdkazov } from '@poznamkovnik/protokol'
import { type MoznostiJadra, type Odkazy, type OdkazyBezJadra } from '../rozhranie'
import { type Napojenie, prostredie } from '../prostredie'
import { Hodnota } from '../sledovane'
import { Databaza } from '../ulozisko/databaza'
import { AutorOdkazovJadra } from './autor'
import { MojeOdkazy, type PamatOdkazov, pamatDocasna, pamatVDatabaze, type SietOdkazov } from './moje'
import { kluceAutora } from './obsah'

export interface OdkazyVJadre extends Odkazy {
  /** Pošle a opýta sa, čo treba; volá sa po štarte, pri návrate do popredia a keď sa vráti internet. */
  teraz(): void
  vypni(): void
}

/** `ucet`: koreň a meno účtu a či patrí autorovi; autorom môže byť len vlastný účet, nie spoločné zariadenie. */
export function odkazyJadra(p: SietOdkazov & { readonly autor: string }, pamat: PamatOdkazov, ucet: { readonly koren: Uint8Array; readonly id: string; readonly jeAutor: boolean } | undefined): OdkazyVJadre {
  const moje = new MojeOdkazy(p, pamat, prijemcaOdkazov(p.autor))
  const autor = ucet?.jeAutor ? new AutorOdkazovJadra(p, pamat, kluceAutora(ucet.koren), `odkazy-autor:${ucet.id}`) : undefined
  let kluc: string | undefined
  const novinky = new Hodnota(false, true)
  const prepocitaj = (): void =>
    novinky.nastav(
      moje.zoznam.nahliadni().some((x) => x.odpoved?.videna === false) || (autor?.zoznam.nahliadni().some((x) => !x.precitane && !x.vybavene) ?? false),
    )
  moje.zoznam.subscribe(prepocitaj)
  autor?.zoznam.subscribe(prepocitaj)
  return {
    dostupne: p.autor !== '',
    moje: moje.zoznam,
    posli: (o) => moje.posli(o),
    zmaz: (id) => moje.zmaz(id),
    oznacVidene: () => moje.oznacVidene(),
    novinky,
    // Ukazuje sa len autorovi, keď si ho pýta; pri každom otvorení by zbytočne stál čas.
    get klucAutora() {
      return ucet === undefined ? undefined : (kluc ??= kluceAutora(ucet.koren).verejny)
    },
    autor,
    teraz: () => {
      void moje.teraz()
      void autor?.teraz()
    },
    vypni: () => {
      moje.vypni()
      autor?.vypni()
    },
  }
}

/**
 * Odkaz autorovi z chybovej obrazovky, keď sa jadro nepodarilo otvoriť. Ak ide aspoň databáza, odkaz sa
 * uloží a pošle ho aj neskôr otvorené jadro; inak žije len do zatvorenia stránky.
 */
export async function odkazyBezJadra(m: Pick<MoznostiJadra, 'server' | 'autor'>, napojenie: Napojenie = {}): Promise<OdkazyBezJadra> {
  const p = prostredie({ platforma: 'web', verziaAplikacie: '', nazovZariadenia: '', uschova: undefined as never, ...m }, napojenie)
  const db = await Databaza.otvor(p.idb).catch(() => undefined)
  const moje = new MojeOdkazy(p, db === undefined ? pamatDocasna() : pamatVDatabaze(db), prijemcaOdkazov(p.autor))
  return {
    ulozi: db !== undefined,
    posli: (o) => moje.posli(o),
    zatvor: () => {
      moje.vypni()
      db?.zatvor()
    },
  }
}
