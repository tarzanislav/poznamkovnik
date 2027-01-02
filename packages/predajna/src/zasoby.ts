// SPDX-License-Identifier: MPL-2.0
// Jeden denník pohybov: stav zásob je vždy súčet riadkov. Každý riadok hovorí, či o ňom vie evidencia, skutočnosť alebo obe;
// z rozdielu medzi nimi vzniká manko, ktoré žiak pri inventúre hľadá (0034, Zásady logiky).

import type { Doklad } from './doklad'
import type { Predajna } from './predajna'
import type { Tovar } from './tovar'
import { ano, type Cas, type Den, denZ, nie, pridajDni, sucetZ, type Vysledok } from './zaklad'

export const DRUHY_POHYBU = ['pociatok', 'prijem', 'predaj', 'vratenie', 'odpis', 'oprava', 'strata'] as const
export type DruhPohybu = (typeof DRUHY_POHYBU)[number]
/** Prečo sa skutočnosť a evidencia rozišli. */
export const PRICINY = ['prijem', 'zamena', 'dvakrat', 'nenaskenovane', 'odpis', 'kradez', 'prepocet'] as const
export type Pricina = (typeof PRICINY)[number]
export type Kde = 'skutocnost' | 'evidencia'

export interface Sarza {
  readonly id: string
  readonly tovar: string
  /** Dátum na obale; pri tovare bez dátumu nič. */
  readonly datum: Den | null
  readonly prijate: Den
}
export interface Pohyb {
  readonly cas: Cas
  readonly tovar: string
  readonly sarza: string
  /** Kusy alebo gramy; záporné ubudlo. */
  readonly mnozstvo: number
  readonly druh: DruhPohybu
  readonly plati: Kde | 'oboje'
  readonly doklad: string | null
  /** Pri vrátení doklad, podľa ktorého sa tovar predal. */
  readonly povodny?: string
  /** Len pri rozdiele: čo sa naozaj stalo. Žiakovi sa neukazuje. */
  readonly pricina: Pricina | null
}
export interface Zasoby {
  readonly sarze: Readonly<Record<string, Sarza>>
  readonly dennik: readonly Pohyb[]
}
export const PRAZDNE: Zasoby = { sarze: {}, dennik: [] }

const plati = (p: Pohyb, kde: Kde): boolean => p.plati === 'oboje' || p.plati === kde
export const stav = (z: Zasoby, tovar: string, kde: Kde): number => sucetZ(z.dennik, (p) => (p.tovar === tovar && plati(p, kde) ? p.mnozstvo : 0))
/** Stav každého tovaru, ktorý kedy v denníku bol. */
export function stavy(z: Zasoby, kde: Kde): Map<string, number> {
  const von = new Map<string, number>()
  for (const p of z.dennik) von.set(p.tovar, (von.get(p.tovar) ?? 0) + (plati(p, kde) ? p.mnozstvo : 0))
  return von
}
/** Čo predajňa vidí: denník bez pohybov, o ktorých nevie, a bez príčin. */
export const dennikEvidencie = (z: Zasoby): readonly Pohyb[] => z.dennik.filter((p) => plati(p, 'evidencia')).map((p) => ({ ...p, plati: 'evidencia', pricina: null }))

const BEZ_DATUMU = '9999-12-31'
/** Von ide najprv to, čomu skôr končí dátum, potom to, čo prišlo skôr. */
export const podlaDatumu = (a: Sarza, b: Sarza): number =>
  (a.datum ?? BEZ_DATUMU).localeCompare(b.datum ?? BEZ_DATUMU) || a.prijate.localeCompare(b.prijate) || a.id.localeCompare(b.id, 'en', { numeric: true })

export interface StavSarze {
  readonly sarza: Sarza
  readonly mnozstvo: number
}
/** Šarže, z ktorých ešte niečo je, v poradí výdaja (FEFO). */
export function stavSarzi(z: Zasoby, tovar: string, kde: Kde): StavSarze[] {
  const podla = new Map<string, number>()
  for (const p of z.dennik) if (p.tovar === tovar && plati(p, kde)) podla.set(p.sarza, (podla.get(p.sarza) ?? 0) + p.mnozstvo)
  return [...podla].filter(([, m]) => m !== 0).map(([id, mnozstvo]) => ({ sarza: z.sarze[id]!, mnozstvo })).sort((a, b) => podlaDatumu(a.sarza, b.sarza))
}

export const zapis = (z: Zasoby, pohyby: readonly Pohyb[]): Zasoby => ({ ...z, dennik: [...z.dennik, ...pohyby.filter((p) => p.mnozstvo !== 0)] })

/** Dátum, aký má tovar prijatý v daný deň. */
export const obvyklyDatum = (t: Tovar, prijate: Den): Den | null => (t.datum === 'bez' ? null : pridajDni(prijate, t.trvanlivost!))

export interface NovaSarza {
  readonly tovar: string
  readonly datum: Den | null
  /** Koľko naozaj prišlo. */
  readonly skutocne: number
  /** Koľko sa zapísalo. */
  readonly zapisane: number
  readonly cas: Cas
  readonly doklad: string | null
  readonly druh?: 'pociatok' | 'prijem'
}
/** Nová šarža. Keď sa zapísalo iné množstvo, než prišlo, rozdiel ostane v denníku s príčinou. */
export function prijmiSarzu(z: Zasoby, n: NovaSarza): Zasoby {
  const id = `S${Object.keys(z.sarze).length + 1}`
  const spolocne = Math.min(n.skutocne, n.zapisane)
  const p = { cas: n.cas, tovar: n.tovar, sarza: id, druh: n.druh ?? 'prijem', doklad: n.doklad } as const
  const sarza: Sarza = { id, tovar: n.tovar, datum: n.datum, prijate: denZ(n.cas) }
  return zapis({ ...z, sarze: { ...z.sarze, [id]: sarza } }, [
    { ...p, mnozstvo: spolocne, plati: 'oboje', pricina: null },
    { ...p, mnozstvo: n.skutocne - spolocne, plati: 'skutocnost', pricina: 'prijem' },
    { ...p, mnozstvo: n.zapisane - spolocne, plati: 'evidencia', pricina: 'prijem' },
  ])
}

export interface Vydaj {
  readonly tovar: string
  readonly mnozstvo: number
  readonly druh: 'predaj' | 'odpis' | 'strata' | 'oprava'
  readonly cas: Cas
  readonly doklad?: string
  readonly plati?: Kde | 'oboje'
  readonly pricina?: Pricina
  /** Len z tejto šarže; inak podľa dátumu. */
  readonly sarza?: string
}
/**
 * Výdaj podľa dátumu. Čo v predajni naozaj nie je, vydať sa nedá. Evidencia ísť do mínusu smie: pokladnica tovar, ktorý má
 * zákazník v ruke, predá, aj keby podľa nej žiadny nebol.
 */
export function vydaj(z: Zasoby, v: Vydaj): Vysledok<Zasoby> {
  const kde = v.plati ?? 'oboje'
  if (!Number.isSafeInteger(v.mnozstvo) || v.mnozstvo < 1) return nie('zle_mnozstvo')
  if (v.sarza !== undefined && z.sarze[v.sarza]?.tovar !== v.tovar) return nie('neznama_sarza')
  const su = stavSarzi(z, v.tovar, kde === 'evidencia' ? 'evidencia' : 'skutocnost').filter((s) => s.mnozstvo > 0 && (v.sarza === undefined || s.sarza.id === v.sarza))
  const p = { cas: v.cas, tovar: v.tovar, druh: v.druh, plati: kde, doklad: v.doklad ?? null, pricina: v.pricina ?? null }
  const pohyby: Pohyb[] = []
  let treba = v.mnozstvo
  for (const s of su) {
    const berie = Math.min(treba, s.mnozstvo)
    if (berie > 0) pohyby.push({ ...p, sarza: s.sarza.id, mnozstvo: -berie })
    treba -= berie
  }
  if (treba > 0) {
    const posledna = Object.values(z.sarze).filter((s) => s.tovar === v.tovar).sort(podlaDatumu).at(-1)
    if (kde !== 'evidencia' || !posledna) return nie('malo_zasob', v.tovar)
    pohyby.push({ ...p, sarza: posledna.id, mnozstvo: -treba })
  }
  return ano(zapis(z, pohyby))
}

export interface Kolko {
  readonly tovar: string
  readonly mnozstvo: number
}
const spocitaj = (co: readonly Kolko[]): Map<string, number> => {
  const m = new Map<string, number>()
  for (const x of co) m.set(x.tovar, (m.get(x.tovar) ?? 0) + x.mnozstvo)
  return m
}
/** Vrátený tovar ide do šarže, z ktorej sa podľa pôvodného dokladu predal. */
function zapisVratenie(z: Zasoby, d: Doklad): Vysledok<Zasoby> {
  const pohyby: Pohyb[] = []
  for (const [tovar, mnozstvo] of spocitaj(d.riadky)) {
    const predane = new Map<string, number>()
    // Čo sa podľa toho istého dokladu vrátilo už skôr, sa odpočíta.
    for (const p of z.dennik) {
      if (p.tovar === tovar && p.plati !== 'skutocnost' && (p.doklad === d.povodny || p.povodny === d.povodny)) predane.set(p.sarza, (predane.get(p.sarza) ?? 0) - p.mnozstvo)
    }
    let vracia = -mnozstvo
    for (const [sarza, m] of predane) {
      const kolko = Math.max(0, Math.min(vracia, m))
      if (kolko > 0) pohyby.push({ cas: d.cas, tovar, sarza, mnozstvo: kolko, druh: 'vratenie', plati: 'oboje', doklad: d.cislo, povodny: d.povodny!, pricina: null })
      vracia -= kolko
    }
    if (vracia > 0) return nie('neznama_sarza', tovar)
  }
  return ano(zapis(z, pohyby))
}
/**
 * Zapíše doklad z pokladnice. `vzal` je, čo si zákazník naozaj odniesol; keď sa líši od dokladu, skutočnosť a evidencia sa
 * rozídu a v denníku ostane, prečo.
 */
export function zapisDoklad(z: Zasoby, d: Doklad, vzal?: readonly Kolko[]): Vysledok<Zasoby> {
  if (d.druh === 'vratenie') return zapisVratenie(z, d)
  const naDoklade = spocitaj(d.riadky.filter((r) => r.druh === 'tovar'))
  const odniesol = vzal ? spocitaj(vzal) : naDoklade
  const rozdiely = [...new Set([...naDoklade.keys(), ...odniesol.keys()])].map((tovar) => ({ tovar, doklad: naDoklade.get(tovar) ?? 0, vzal: odniesol.get(tovar) ?? 0 }))
  const [navyse, chyba] = [rozdiely.some((r) => r.doklad > r.vzal), rozdiely.some((r) => r.vzal > r.doklad)]
  let von: Vysledok<Zasoby> = ano(z)
  for (const r of rozdiely) {
    const spolocne = Math.min(r.doklad, r.vzal)
    const casti = [
      { mnozstvo: spolocne, plati: 'oboje' },
      { mnozstvo: r.doklad - spolocne, plati: 'evidencia', pricina: chyba ? 'zamena' : 'dvakrat' },
      { mnozstvo: r.vzal - spolocne, plati: 'skutocnost', pricina: navyse ? 'zamena' : 'nenaskenovane' },
    ] as const
    for (const c of casti) if (c.mnozstvo > 0 && von.ok) von = vydaj(von.hodnota, { tovar: r.tovar, druh: 'predaj', cas: d.cas, doklad: d.cislo, ...c })
  }
  return von
}

/** Čo s tovarom po dátume; `null` = v predaji ostať môže. */
export function poDatume(t: Tovar, s: Sarza, dnes: Den): 'vyradit' | 'stiahnut' | null {
  if (s.datum === null || s.datum >= dnes) return null
  // Po „spotrebujte do“ je to odpad; po minimálnej trvanlivosti rozhodne vedúci, ale v regáli ostať nemá.
  return t.datum === 'spotrebujte' ? 'vyradit' : 'stiahnut'
}
/** Všetko, čo je v predajni po dátume, nech o tom evidencia vie alebo nie. */
export const prepadnute = (z: Zasoby, o: Predajna, dnes: Den): readonly (StavSarze & { readonly co: 'vyradit' | 'stiahnut' })[] =>
  [...stavy(z, 'skutocnost').keys()].flatMap((id) => stavSarzi(z, id, 'skutocnost').flatMap((s) => {
    const co = poDatume(o.tovar.get(id)!, s.sarza, dnes)
    return co && s.mnozstvo > 0 ? [{ ...s, co }] : []
  }))
