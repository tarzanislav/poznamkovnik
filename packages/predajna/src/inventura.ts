// SPDX-License-Identifier: MPL-2.0
// Inventúra: spočítať skutočnosť, porovnať s evidenciou, vyčísliť a nájsť príčinu v dokladoch. Príčiny sa hľadajú len v tom,
// čo predajňa vidí; skutočnosť z denníka sa použije až pri hodnotení.

import type { Doklad } from './doklad'
import type { Predajna } from './predajna'
import type { Prijemka } from './prijem'
import { sumaZa } from './tovar'
import { type Cas, type Den, denZ, podiel, sucetZ } from './zaklad'
import { poDatume, PRICINY, type Pricina, stav, stavSarzi, stavy, zapis, type Zasoby } from './zasoby'

export interface RiadokInventury {
  readonly tovar: string
  readonly evidencia: number
  readonly napocitane: number
  /** Záporný chýba, kladný prebýva; kusy alebo gramy. */
  readonly rozdiel: number
  /** V nákupných cenách bez DPH, centy. */
  readonly nakup: number
  /** V predajných cenách s DPH, centy. */
  readonly predaj: number
}
/** Čo je naozaj v predajni; úloha to ukáže ako tovar na spočítanie. */
export const skutocnyStav = (z: Zasoby): Readonly<Record<string, number>> => Object.fromEntries(stavy(z, 'skutocnost'))
/** Porovná súpis s evidenciou. Čo žiak nespočítal, sa berie ako nula, lebo tak by to dopadlo aj naozaj. */
export const porovnaj = (z: Zasoby, napocitane: Readonly<Record<string, number>>, o: Predajna): readonly RiadokInventury[] =>
  [...new Set([...stavy(z, 'evidencia').keys(), ...Object.keys(napocitane)])].map((tovar) => {
    const t = o.tovar.get(tovar)!
    const [evidencia, mam] = [stav(z, tovar, 'evidencia'), napocitane[tovar] ?? 0]
    const rozdiel = mam - evidencia
    return { tovar, evidencia, napocitane: mam, rozdiel, nakup: t.predaj === 'vaha' ? podiel(t.nakup * rozdiel, 1000) : t.nakup * rozdiel, predaj: sumaZa(t, rozdiel) }
  })
export const sucetInventury = (r: readonly RiadokInventury[]): { readonly nakup: number; readonly predaj: number } => ({ nakup: sucetZ(r, (x) => x.nakup), predaj: sucetZ(r, (x) => x.predaj) })

export interface Stopa {
  readonly druh: 'doklad' | 'prijemka' | 'sarza' | 'tovar'
  readonly co: string
}
/** Papiere, v ktorých sa dá príčina hľadať. */
export interface Papiere {
  readonly doklady: readonly Doklad[]
  readonly prijemky: readonly Prijemka[]
}
export interface MoznaPricina {
  readonly pricina: Pricina
  /** 3 sedí presne, 2 je možná, 1 ostáva, keď sa nič iné nenájde. */
  readonly sila: 1 | 2 | 3
  readonly stopy: readonly Stopa[]
}

/**
 * Pravdepodobné príčiny rozdielu, najsilnejšia prvá. Prepočet a krádež sú vždy na konci: krádež sa v dokladoch nájsť nedá,
 * ostáva až vtedy, keď sa všetko ostatné vylúči.
 */
export function pravdepodobnePriciny(z: Zasoby, rozdiely: readonly RiadokInventury[], tovar: string, papiere: Papiere, o: Predajna, dnes: Den): readonly MoznaPricina[] {
  const r = rozdiely.find((x) => x.tovar === tovar)
  if (!r || r.rozdiel === 0) return []
  const [t, chyba, kolko] = [o.tovar.get(tovar)!, r.rozdiel < 0, Math.abs(r.rozdiel)]
  const von: MoznaPricina[] = []
  const stopy = (d: readonly Doklad[]): readonly Stopa[] => d.map((x) => ({ druh: 'doklad', co: x.cislo }))
  const predane = (id: string, aspon: number): readonly Doklad[] => papiere.doklady.filter((d) => d.druh === 'predaj' && sucetZ(d.riadky, (x) => (x.druh === 'tovar' && x.tovar === id ? x.mnozstvo : 0)) >= aspon)

  // Zámena: čo pri jednom tovare chýba, pri druhom prebýva. Na doklade je ten, ktorý prebýva.
  for (const iny of rozdiely.filter((x) => x.rozdiel === -r.rozdiel)) {
    const d = predane(chyba ? iny.tovar : tovar, kolko)
    if (d.length > 0) von.push({ pricina: 'zamena', sila: 3, stopy: [{ druh: 'tovar', co: iny.tovar }, ...stopy(d)] })
  }
  // Príjem: na príjemke je opísaný dodací list a rozdiel je celé balenie.
  const prijemky = papiere.prijemky.filter((p) => p.riadky.some((x) => x.tovar === tovar && x.rozhodnutie === 'prijat'))
  if (prijemky.length > 0 && kolko % t.balenie === 0) von.push({ pricina: 'prijem', sila: 3, stopy: prijemky.map((p) => ({ druh: 'prijemka', co: p.cislo })) })
  if (chyba) {
    // Odpis: v evidencii je stále tovar, ktorý podľa dátumu už v predajni byť nemá.
    const stare = stavSarzi(z, tovar, 'evidencia').filter((s) => s.mnozstvo > 0 && poDatume(t, s.sarza, dnes) !== null)
    if (stare.length > 0) von.push({ pricina: 'odpis', sila: sucetZ(stare, (s) => s.mnozstvo) === kolko ? 3 : 2, stopy: stare.map((s) => ({ druh: 'sarza', co: s.sarza.id })) })
  } else {
    // Dvakrát naskenované: na jednom doklade je ten istý tovar v dvoch rovnakých riadkoch.
    const dva = predane(tovar, kolko).filter((d) => d.riadky.filter((x) => x.druh === 'tovar' && x.tovar === tovar && x.mnozstvo === kolko).length > 1)
    if (dva.length > 0) von.push({ pricina: 'dvakrat', sila: 3, stopy: stopy(dva) })
  }
  von.push({ pricina: 'prepocet', sila: 1, stopy: [] })
  if (chyba) von.push({ pricina: 'nenaskenovane', sila: 1, stopy: [] }, { pricina: 'kradez', sila: 1, stopy: [] })
  return von.sort((a, b) => b.sila - a.sila || PRICINY.indexOf(a.pricina) - PRICINY.indexOf(b.pricina))
}
/** Čo sa s tovarom naozaj stalo; len na hodnotenie. */
export const skutocnePriciny = (z: Zasoby, tovar: string): readonly Pricina[] =>
  [...new Set(z.dennik.flatMap((p) => (p.tovar === tovar && p.pricina !== null ? [p.pricina] : [])))]

/** Po inventúre sa evidencia opraví na to, čo sa napočítalo. */
export function opravInventurou(z: Zasoby, rozdiely: readonly RiadokInventury[], cas: Cas): Zasoby {
  const doklad = `INV-${denZ(cas).replaceAll('-', '')}`
  return zapis(z, rozdiely.flatMap(({ tovar, rozdiel }) => {
    const sarza = stavSarzi(z, tovar, 'evidencia')[0]?.sarza ?? Object.values(z.sarze).find((s) => s.tovar === tovar)
    return sarza ? [{ cas, tovar, sarza: sarza.id, mnozstvo: rozdiel, druh: 'oprava' as const, plati: 'evidencia' as const, doklad, pricina: null }] : []
  }))
}
