// SPDX-License-Identifier: MPL-2.0
// Sklad: kam čo patrí, čo nesmie byť vedľa seba a čo ide von ako prvé.

import type { Predajna } from './predajna'
import type { Skladovanie, Tovar } from './tovar'
import type { Cas } from './zaklad'
import { type DruhPohybu, podlaDatumu, type Sarza, type Zasoby } from './zasoby'

/** Suchý sklad, chladnička, mraznička a oddelený nepotravinový sklad sa volajú ako skladovanie na tovare. */
export type Miesto = Skladovanie
/** Políc nad sebou; 0 je dole. */
export const POLIC = 4
/** Od tejto hmotnosti (gramy) karton patrí do výšky, z ktorej ho netreba dvíhať nad hlavu. */
export const TAZKY_KARTON = 10_000
const VYSOKA_POLICA = 2

/** Približná hmotnosť kartónu v gramoch; mililiter sa počíta ako gram. */
export const hmotnostKartonu = (t: Tovar): number => (t.predaj === 'vaha' ? t.balenie : t.obsah && t.obsah.jednotka !== 'ks' ? t.obsah.mnozstvo * t.balenie : 0)
export const jePotravina = (t: Tovar): boolean => t.skladovanie !== 'drogeria'

export interface Ulozene {
  readonly tovar: string
  readonly miesto: Miesto
  readonly polica: number
}
export const CHYBY_SKLADU = ['zle_miesto', 'drogeria_pri_potravinach', 'tazke_hore', 'surove_nad_hotovym'] as const
export interface ChybaSkladu {
  readonly tovar: string
  readonly chyba: (typeof CHYBY_SKLADU)[number]
  /** S čím si tovar prekáža. */
  readonly pri?: string
}
export function posudUlozenie(ulozene: readonly Ulozene[], o: Predajna): readonly ChybaSkladu[] {
  const veci = ulozene.flatMap((u) => {
    const t = o.tovar.get(u.tovar)
    return t ? [{ u, t }] : []
  })
  return veci.flatMap(({ u, t }): ChybaSkladu[] => {
    const von: ChybaSkladu[] = []
    const spolu = veci.filter((x) => x.u.miesto === u.miesto && x.t.id !== t.id)
    if (u.miesto !== t.skladovanie) {
      const pri = spolu.find((x) => jePotravina(x.t) !== jePotravina(t))?.t.id
      const drogeria = !jePotravina(t) || u.miesto === 'drogeria'
      von.push({ tovar: t.id, chyba: drogeria ? 'drogeria_pri_potravinach' : 'zle_miesto', ...(drogeria && pri !== undefined ? { pri } : {}) })
    }
    if (u.polica >= VYSOKA_POLICA && hmotnostKartonu(t) >= TAZKY_KARTON) von.push({ tovar: t.id, chyba: 'tazke_hore' })
    // Šťava zo surového mäsa kvapká nadol, preto musí byť pod všetkým, čo sa už nevarí.
    const pod = t.surove && u.miesto === 'chladene' ? spolu.find((x) => !x.t.surove && x.u.polica <= u.polica) : undefined
    if (pod) von.push({ tovar: t.id, chyba: 'surove_nad_hotovym', pri: pod.t.id })
    return von
  })
}
/** Uloženie bez chyby: surové dole, ťažké nízko, ostatné nad nimi. */
export const vzoroveUlozenie = (tovar: readonly Tovar[]): readonly Ulozene[] =>
  tovar.map((t) => ({ tovar: t.id, miesto: t.skladovanie, polica: t.surove && t.skladovanie === 'chladene' ? 0 : hmotnostKartonu(t) >= TAZKY_KARTON ? 1 : 2 }))

/** Poradie, v akom majú šarže ísť zo skladu. */
export const poradieVydaja = (sarze: readonly Sarza[]): readonly Sarza[] => [...sarze].sort(podlaDatumu)
/** Pri rovnakom dátume je každé poradie dobré. */
export const jeVPoradi = (sarze: readonly Sarza[]): boolean => sarze.every((s, i) => i === 0 || (sarze[i - 1]!.datum ?? '9999') <= (s.datum ?? '9999'))

export interface RiadokKarty {
  readonly cas: Cas
  readonly druh: DruhPohybu
  readonly doklad: string | null
  readonly mnozstvo: number
  readonly zostatok: number
}
/** Skladová karta: čo o tovare vie evidencia, riadok po riadku so zostatkom. */
export function skladovaKarta(z: Zasoby, tovar: string): readonly RiadokKarty[] {
  let zostatok = 0
  return z.dennik.filter((p) => p.tovar === tovar && p.plati !== 'skutocnost').map(({ cas, druh, doklad, mnozstvo }) => ({ cas, druh, doklad, mnozstvo, zostatok: (zostatok += mnozstvo) }))
}
