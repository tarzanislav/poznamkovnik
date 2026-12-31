// SPDX-License-Identifier: MPL-2.0
// Hotová zbierka receptov (obsah/recepty, CC BY-SA 4.0). Je súčasťou aplikácie: cez jadro nejde a do rodiny sa nič nepošle,
// kým si človek recept nepridá medzi svoje. Je len po slovensky a po česky; v iných jazykoch sa neponúka (0012).

import type { NovyRecept, Recept } from '@poznamkovnik/jadro'
import type { Jazyk } from '../../texty/jazyky'
import { type Cast, sCastou } from './kategorie'
import { rozoberSuroviny } from './suroviny'

/** Id kópie si pamätá, z čoho vznikla (`kopia_z`), preto sa predpona ani kľúče receptov nemenia. */
const PREDPONA = 'zb-'
export const jeZoZbierky = (id: string | undefined): boolean => id?.startsWith(PREDPONA) === true

export type JazykZbierky = 'sk' | 'cs'
export const maZbierku = (jazyk: Jazyk): jazyk is JazykZbierky => jazyk === 'sk' || jazyk === 'cs'

export interface UdajeReceptu {
  readonly druh: 'polievka' | 'hlavne' | 'priloha' | 'pecivo' | 'sladke' | 'ranajky'
  readonly porcie: number
  /** Od začiatku po podávanie aj s čakaním; bez namáčania cez noc, to hovorí `den_vopred`. */
  readonly minut: number
  /** Koľko z toho človek naozaj robí; ostatné je čakanie. Len tam, kde sa to veľmi líši. */
  readonly praca?: number
  readonly bez_masa?: boolean
  /** Vianoce a Veľká noc. */
  readonly sviatky?: boolean
  readonly den_vopred?: boolean
  /** Uvaril to už niekto podľa tohto zápisu? Mení sa ručne v obsah/recepty/zbierka.json. */
  readonly vyskusane: boolean
}
export interface ZnenieReceptu {
  readonly nazov: string
  /** Riadky tak, ako by ich napísal človek; rozoberú sa tým istým rozborom. */
  readonly suroviny: readonly string[]
  readonly kroky: readonly string[]
  /** „Čo sa stalo: čo s tým“, pre toho, kto to robí prvý raz. */
  readonly rady?: readonly string[]
}
export interface ReceptZbierky extends Recept {
  readonly udaje: UdajeReceptu
  readonly rady: readonly string[]
}

export const LICENCIA = 'CC BY-SA 4.0'

export function zlozZbierku(udaje: Readonly<Record<string, UdajeReceptu>>, znenia: Readonly<Record<string, ZnenieReceptu>>, zdroj: string): readonly ReceptZbierky[] {
  return Object.entries(udaje).map(([kluc, u]): ReceptZbierky => {
    const { nazov, suroviny, kroky, rady = [] } = znenia[kluc]!
    return {
      id: PREDPONA + kluc,
      nazov,
      porcie: u.porcie,
      suroviny: rozoberSuroviny(suroviny.join('\n')).map((s, i) => ({ ...s, id: `s${i}` })),
      kroky: kroky.map((text, i) => ({ id: `k${i}`, text })),
      jedla_dna: [],
      stitky: [],
      prilohy: [],
      zdroj_nazov: zdroj,
      licencia: LICENCIA,
      udaje: u,
      rady,
      // V jadre nie je, nemá teda ani priestor, ani autora.
      priestor: '',
      okruh: 'vsetci',
      vytvorene: 0,
      upravene: 0,
      vytvoril: '',
    }
  })
}

/** Každý recept je práve v jednej časti: hlavné jedlá delí mäso (aj ryby, slanina a masť), ostatné ich druh. */
export function castZbierky({ druh, bez_masa }: Pick<UdajeReceptu, 'druh' | 'bez_masa'>): Cast {
  if (druh === 'hlavne') return bez_masa ? 'bez_masa' : 's_masom'
  return druh === 'polievka' ? 'polievky' : druh === 'priloha' ? 'prilohy' : druh
}

/** Čo ide naprieč časťami. */
export const STITKY = ['rychle', 'sviatky'] as const
export type Stitok = (typeof STITKY)[number]
export const jeStitok = (x: string | undefined): x is Stitok => (STITKY as readonly (string | undefined)[]).includes(x)
export const maStitok = ({ udaje: u }: Pick<ReceptZbierky, 'udaje'>, stitok: Stitok): boolean => (stitok === 'sviatky' ? u.sviatky === true : u.minut <= 30 && !u.den_vopred)

export const zoZbierky = (r: Recept | undefined): r is ReceptZbierky => jeZoZbierky(r?.id)

/** Vlastná kópia, ktorú si človek upraví, ako chce. */
export const novyZoZbierky = (r: ReceptZbierky): NovyRecept => ({
  nazov: r.nazov,
  porcie: r.porcie,
  suroviny: r.suroviny.map(({ id: _, ...s }) => s),
  // Vlastný recept rady nemá kam dať, preto idú za posledný krok.
  kroky: [...r.kroky.map(({ text }) => text), ...r.rady].map((text) => ({ text })),
  jedla_dna: [],
  // Kópia ostane vo svojej časti, aj keď ju niekto premenuje alebo má aplikáciu v jazyku, v ktorom zbierka nie je.
  stitky: sCastou([], castZbierky(r.udaje)),
  zdroj_nazov: r.zdroj_nazov!,
  licencia: LICENCIA,
  kopia_z: r.id,
})
