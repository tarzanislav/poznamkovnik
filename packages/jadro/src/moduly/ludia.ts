// SPDX-License-Identifier: MPL-2.0
//
// Osoby, príležitosti, darčeky a plány darčekov (0001 §5, M8): štyri kolekcie v jednom dokumente súkromného priestoru.

import { overDarcek, overOsobu, overPlan, overPrilezitost, jeRok, jeSuma } from '../dni/zaznamy'
import { jeDenVRoku } from '../dni/dni'
import { anoAleboNic, bezPrazdnych, cisloAleboNic, objekt, text, textAleboNic, zmenZaznamy } from '../dokumenty/polia'
import { mnozina } from '../dokumenty/projekcie'
import type { Dok } from '../dokumenty/spravca'
import { type Darcek, type Id, type KolekciaPlanov, type Ludia, type Mena, type Osoba, type PlanDarcekov, type Prilezitost, STAVY_DARCEKA, type StavDarceka } from '../rozhranie'
import { KolekciaLoro, type PopisKolekcie } from './kolekcia'
import { jedinyDokument, type KontextPriestoru } from './kontext'

type Surovy = Readonly<Record<string, unknown>>

export const DOKUMENT_LUDI = 'ludia'

/** Prázdny text je to isté ako žiadny. */
const nieco = (h: unknown): string | undefined => textAleboNic(h)?.trim() || undefined
const den = (h: unknown): string | undefined => (jeDenVRoku(h) ? h : undefined)
const rok = (h: unknown): number | undefined => (jeRok(h) ? h : undefined)
/** Chýbajúce kroky znamenajú „ako pre všetkých“, prázdne „neupozorňovať“; preto sa nesmú pomiešať. */
const kroky = (h: unknown): readonly number[] | undefined => (Array.isArray(h) ? h.filter((x): x is number => Number.isInteger(x) && x >= 0) : undefined)

const POPIS_OSOB: PopisKolekcie<Osoba> = {
  dokument: DOKUMENT_LUDI,
  koren: 'osoby',
  polia: ['meno', 'priezvisko', 'vztah', 'narodeniny', 'rok_narodenia', 'krajina_menin', 'meniny', 'meniny_rucne', 'kroky_dni', 'kroky_menin', 'velkosti', 'poznamky', 'pamiatka', 'farba'],
  mnoziny: ['meniny_rucne'],
  zoSurovych: (s) => {
    const rucne = mnozina(s['meniny_rucne']).filter(jeDenVRoku)
    return bezPrazdnych({
      meno: text(s['meno']),
      priezvisko: nieco(s['priezvisko']),
      vztah: nieco(s['vztah']),
      narodeniny: den(s['narodeniny']),
      rok_narodenia: rok(s['rok_narodenia']),
      krajina_menin: s['krajina_menin'] === 'SK' || s['krajina_menin'] === 'CZ' ? s['krajina_menin'] : undefined,
      meniny: den(s['meniny']),
      meniny_rucne: rucne.length === 0 ? undefined : rucne,
      kroky_dni: kroky(s['kroky_dni']),
      kroky_menin: kroky(s['kroky_menin']),
      velkosti: nieco(s['velkosti']),
      poznamky: nieco(s['poznamky']),
      pamiatka: anoAleboNic(s['pamiatka']),
      farba: cisloAleboNic(s['farba']),
    })
  },
  over: overOsobu,
}

const DRUHY = ['vyrocie', 'pamiatka', 'vlastna'] as const

const POPIS_PRILEZITOSTI: PopisKolekcie<Prilezitost> = {
  dokument: DOKUMENT_LUDI,
  koren: 'prilezitosti',
  polia: ['osoba', 'druh', 'den', 'rok', 'nazov', 'kroky_dni', 'ticho'],
  zoSurovych: (s) =>
    bezPrazdnych({
      osoba: textAleboNic(s['osoba']),
      // Druh z novšej verzie sa ukáže ako vlastný deň; v dátach ostáva, kým ho človek nezmení (0001 §7).
      druh: DRUHY.find((d) => d === s['druh']) ?? 'vlastna',
      // Nečitateľný deň sa nepripomína (`dniRoka`), záznam ostane.
      den: den(s['den']) ?? '',
      rok: rok(s['rok']),
      nazov: text(s['nazov']),
      kroky_dni: kroky(s['kroky_dni']),
      ticho: anoAleboNic(s['ticho']),
    }),
  over: overPrilezitost,
}

/** Suma s menou je jedna nedeliteľná hodnota (0001 §3 zásada 7.6). */
function penaze(pole: 'cena' | 'rozpocet') {
  return {
    doDat(zmena: Surovy, s: Surovy): Surovy {
      const { [pole]: suma, mena, ...ostatne } = zmena
      if (suma === undefined && mena === undefined) return zmena
      const teraz = objekt(s[pole])
      const nova = suma === undefined ? teraz['suma'] : suma
      return { ...ostatne, [pole]: nova === undefined || nova === null ? null : { suma: nova, mena: mena ?? teraz['mena'] ?? 'EUR' } }
    },
    zDat(s: Surovy): { readonly suma: number | undefined; readonly mena: Mena | undefined } {
      const { suma, mena } = objekt(s[pole])
      return jeSuma(suma) ? { suma, mena: mena === 'CZK' ? 'CZK' : 'EUR' } : { suma: undefined, mena: undefined }
    },
  }
}
const CENA = penaze('cena')
const ROZPOCET = penaze('rozpocet')
const stavDarceka = (h: unknown): StavDarceka | undefined => STAVY_DARCEKA.find((x) => x === h)

const POPIS_DARCEKOV: PopisKolekcie<Darcek> = {
  dokument: DOKUMENT_LUDI,
  koren: 'darceky',
  polia: ['osoba', 'prilezitost', 'plan', 'nazov', 'odkaz', 'cena', 'stav', 'rok', 'poznamka'],
  doDat: CENA.doDat,
  zoSurovych: (s) => {
    const { suma, mena } = CENA.zDat(s)
    return bezPrazdnych({
      osoba: text(s['osoba']),
      prilezitost: textAleboNic(s['prilezitost']),
      plan: textAleboNic(s['plan']),
      nazov: text(s['nazov']),
      odkaz: nieco(s['odkaz']),
      cena: suma,
      mena,
      stav: stavDarceka(s['stav']) ?? 'napad',
      rok: rok(s['rok']),
      poznamka: nieco(s['poznamka']),
    })
  },
  over: overDarcek,
}

const POPIS_PLANOV: PopisKolekcie<PlanDarcekov> = {
  dokument: DOKUMENT_LUDI,
  koren: 'plany',
  polia: ['sezona', 'rozpocet'],
  mapy: ['osoby'],
  doDat: ROZPOCET.doDat,
  zoSurovych: (s) => {
    const { suma, mena } = ROZPOCET.zDat(s)
    const osoby: Record<Id, StavDarceka | 'bez'> = {}
    for (const [id, h] of Object.entries(objekt(s['osoby']))) {
      const z = objekt(h)
      if (z['zmazane'] === undefined && z['stav'] !== undefined) osoby[id] = stavDarceka(z['stav']) ?? 'bez'
    }
    return bezPrazdnych({ sezona: text(s['sezona']), rozpocet: suma, mena, osoby })
  },
  over: overPlan,
}

class PlanyJadra extends KolekciaLoro<PlanDarcekov> implements KolekciaPlanov {
  /** Po jednom človeku: obrazovka môže mať chvíľu starý zoznam a prepísaním celého by odobrala toho, koho práve pridal niekto iný. */
  async zmenOsoby(id: Id, zmena: Readonly<Record<Id, StavDarceka | 'bez' | null>>): Promise<void> {
    await this.zmenZaznam(id, 'uprav', (m) => zmenZaznamy(m, 'osoby', zmena, this.k.teraz()))
  }
}

export class LudiaJadra implements Ludia {
  readonly osoby: KolekciaLoro<Osoba>
  readonly prilezitosti: KolekciaLoro<Prilezitost>
  readonly darceky: KolekciaLoro<Darcek>
  readonly plany: PlanyJadra
  readonly #dok: string

  constructor(k: KontextPriestoru, vCieli: (priestor: string) => LudiaJadra | undefined) {
    const kam = jedinyDokument(k, 0, DOKUMENT_LUDI)
    this.#dok = kam.dok
    this.osoby = new KolekciaLoro(k, POPIS_OSOB, kam, (p) => vCieli(p)?.osoby)
    this.prilezitosti = new KolekciaLoro(k, POPIS_PRILEZITOSTI, kam, (p) => vCieli(p)?.prilezitosti)
    this.darceky = new KolekciaLoro(k, POPIS_DARCEKOV, kam, (p) => vCieli(p)?.darceky)
    this.plany = new PlanyJadra(k, POPIS_PLANOV, kam, (p) => vCieli(p)?.plany)
  }

  get vsetky(): readonly KolekciaLoro<never>[] {
    return [this.osoby, this.prilezitosti, this.darceky, this.plany] as unknown as readonly KolekciaLoro<never>[]
  }
  zmena(d: Dok): void {
    if (d.kam.dok === this.#dok) for (const k of this.vsetky) k.zmena(d)
  }
  /** Spojenie účtov: osoby a darčeky prejdú k účtu, ktorý ostáva. */
  async kopirujDo(ciel: LudiaJadra): Promise<void> {
    for (const [i, k] of this.vsetky.entries()) await k.kopirujDo(ciel.vsetky[i]!)
  }
}
