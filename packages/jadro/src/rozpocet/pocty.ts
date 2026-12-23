// SPDX-License-Identifier: MPL-2.0
//
// Súčty rozpočtu (0013). Čisté funkcie: sumy sú celé centy alebo haliere, nič sa nezaokrúhľuje a nič sa neukladá, takže
// zmena limitu alebo začiatku mesiaca platí hneď pre celý mesiac na všetkých zariadeniach.

import { datumZoDna, denZ, denZDatumu, rozlozDen } from '../pripomienky/cas'
import type { Datum, Id, KategoriaRozpoctu, LimitRozpoctu, Mena, Suma, Transakcia } from '../rozhranie'

/** Kategórie, ktoré má každý rozpočet; v dátach je z nich len to, čo na nich človek zmenil. Poradie je poradie v ponuke. */
export const KATEGORIE_ROZPOCTU = {
  potraviny: 'vydavok', byvanie: 'vydavok', energie: 'vydavok', doprava: 'vydavok', deti: 'vydavok', zdravie: 'vydavok', oblecenie: 'vydavok',
  volny_cas: 'vydavok', darceky: 'vydavok', skola: 'vydavok', zvierata: 'vydavok', sporenie: 'vydavok', ostatne: 'vydavok',
  mzda: 'prijem', prispevky: 'prijem', ine_prijmy: 'prijem',
} as const satisfies Readonly<Record<string, KategoriaRozpoctu['druh']>>
export type VstavanaKategoria = keyof typeof KATEGORIE_ROZPOCTU

/** Kam patrí, čo kategóriu nemá alebo ktorej kategóriu niekto zmazal. Tieto dve sa preto zmazať nedajú. */
export const OSTATNE: Readonly<Record<KategoriaRozpoctu['druh'], VstavanaKategoria>> = { vydavok: 'ostatne', prijem: 'ine_prijmy' }

// ───────── Mesiac ─────────

/** Mesiac rozpočtu; oba dni patria doň. */
export interface MesiacRozpoctu {
  readonly od: Datum
  readonly po: Datum
}

const mesiacOd = (rok: number, mesiac: number, zaciatok: number): MesiacRozpoctu => ({ od: datumZoDna(denZ(rok, mesiac, zaciatok)), po: datumZoDna(denZ(rok, mesiac + 1, zaciatok) - 1) })

/** Mesiac, do ktorého deň patrí. `zaciatok` je 1 až 28, taký deň má každý mesiac. */
export function mesiacRozpoctu(datum: Datum, zaciatok: number): MesiacRozpoctu {
  const { rok, mesiac, den } = rozlozDen(denZDatumu(datum) ?? 0)
  return mesiacOd(rok, den < zaciatok ? mesiac - 1 : mesiac, zaciatok)
}

/** O `kolko` mesiacov neskôr (záporné skôr). */
export function posunMesiac({ od }: MesiacRozpoctu, kolko: number): MesiacRozpoctu {
  const { rok, mesiac, den } = rozlozDen(denZDatumu(od)!)
  return mesiacOd(rok, mesiac + kolko, den)
}

const vMesiaci = (t: Transakcia, m: MesiacRozpoctu): boolean => t.datum >= m.od && t.datum <= m.po

// ───────── Súčty ─────────

export interface RiadokKategorie {
  readonly kategoria: KategoriaRozpoctu
  /** Pri výdavkoch po odčítaní vratiek; môže byť aj záporná. */
  readonly suma: Suma
  readonly pocet: number
  /** Koľko z limitu ostáva, záporné pri prekročení; chýba bez limitu. */
  readonly ostava?: Suma
}

export interface PrehladMesiaca {
  readonly prijate: Suma
  /** Výdavky bez vratiek. */
  readonly minute: Suma
  /** Chýba, kým v mesiaci nič neprišlo: kto príjmy nezapisuje, videl by len záporné číslo. */
  readonly ostava?: Suma
  /** Od najväčšej; kategória s limitom je tu, aj keď sa v nej nič neminulo. */
  readonly vydavky: readonly RiadokKategorie[]
  readonly prijmy: readonly RiadokKategorie[]
}

/** Kategória, pod ktorou sa transakcia ukáže. Čo kategóriu nemá alebo ju niekto zmazal, je v Ostatných; v dátach sa nič nemení. */
export function kategoriaTransakcie(t: Pick<Transakcia, 'druh' | 'kategoria'>, kategorie: ReadonlyMap<Id, KategoriaRozpoctu>): KategoriaRozpoctu {
  const druh = t.druh === 'prijem' ? 'prijem' : 'vydavok'
  const k = t.kategoria === undefined ? undefined : kategorie.get(t.kategoria)
  return k?.druh === druh ? k : kategorie.get(OSTATNE[druh])!
}

/** O koľko transakcia zmení, čo je v jej kategórii. */
const prispevok = (t: Transakcia): Suma => (t.druh === 'vratka' ? -t.suma : t.suma)
const vMene = (t: Transakcia, mena: Mena): boolean => t.mena === undefined || t.mena === mena

export function prehladMesiaca(transakcie: readonly Transakcia[], kategorie: readonly KategoriaRozpoctu[], mesiac: MesiacRozpoctu, mena: Mena): PrehladMesiaca {
  const podlaId = new Map(kategorie.map((k) => [k.id, k]))
  const sumy = new Map<Id, { suma: Suma; pocet: number }>()
  for (const k of kategorie) if (k.limit !== undefined) sumy.set(k.id, { suma: 0, pocet: 0 })
  const spolu = { prijem: 0, vydavok: 0 }
  for (const t of transakcie) {
    if (!vMesiaci(t, mesiac) || !vMene(t, mena)) continue
    const k = kategoriaTransakcie(t, podlaId)
    let s = sumy.get(k.id)
    if (s === undefined) sumy.set(k.id, (s = { suma: 0, pocet: 0 }))
    s.suma += prispevok(t)
    s.pocet++
    spolu[k.druh] += prispevok(t)
  }
  const poradie = new Map([...Object.keys(KATEGORIE_ROZPOCTU)].map((id, i) => [id, i]))
  const riadky = [...sumy]
    .map(([id, s]): RiadokKategorie => {
      const kategoria = podlaId.get(id)!
      return { kategoria, ...s, ...(kategoria.limit === undefined ? {} : { ostava: kategoria.limit - s.suma }) }
    })
    .sort((a, b) => b.suma - a.suma || (poradie.get(a.kategoria.id) ?? 99) - (poradie.get(b.kategoria.id) ?? 99) || (a.kategoria.id < b.kategoria.id ? -1 : 1))
  return {
    prijate: spolu.prijem,
    minute: spolu.vydavok,
    ...(spolu.prijem === 0 ? {} : { ostava: spolu.prijem - spolu.vydavok }),
    vydavky: riadky.filter((r) => r.kategoria.druh === 'vydavok'),
    prijmy: riadky.filter((r) => r.kategoria.druh === 'prijem'),
  }
}

export interface MesiacGrafu extends MesiacRozpoctu {
  readonly prijate: Suma
  readonly minute: Suma
}
/** `kolko` mesiacov po sebe, posledný je `mesiac`. */
export function mesiaceGrafu(transakcie: readonly Transakcia[], mesiac: MesiacRozpoctu, kolko: number, mena: Mena): readonly MesiacGrafu[] {
  const mesiace = Array.from({ length: kolko }, (_, i) => ({ ...posunMesiac(mesiac, i + 1 - kolko), prijate: 0, minute: 0 }))
  for (const t of transakcie) {
    const m = vMene(t, mena) ? mesiace.find((x) => vMesiaci(t, x)) : undefined
    if (m !== undefined) m[t.druh === 'prijem' ? 'prijate' : 'minute'] += prispevok(t)
  }
  return mesiace
}

// ───────── Limity ─────────

/** Limity, z ktorých je minutých aspoň 80 %. */
export const dosiahnuteLimity = (rozpocet: Id, prehlad: PrehladMesiaca, mesiac: MesiacRozpoctu): readonly LimitRozpoctu[] =>
  prehlad.vydavky.flatMap(({ kategoria: k, suma }) =>
    // Porovnáva sa v celých číslach: 80 % je štyri pätiny.
    k.limit === undefined || suma * 5 < k.limit * 4 ? [] : [{ id: `${rozpocet}:${k.id}`, kategoria: k.id, nazov: k.nazov, mesiac: mesiac.od, percent: suma >= k.limit ? 100 : 80 } as const],
  )
