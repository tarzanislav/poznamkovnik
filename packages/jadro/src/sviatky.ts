// SPDX-License-Identifier: MPL-2.0
//
// Štátne sviatky a dni voľna (M15). Čistá funkcia bez siete: pravidlá sú zo zákonov, výnimky jednotlivých rokov
// sú pri pravidle. Odkiaľ sú a čím sa overili, je v docs/rozhodnutia/0010-prehlad.md. Názvy patria obrazovke.

import { datumZoDna, denZ, denZDatumu } from './pripomienky/cas'
import type { Datum } from './rozhranie'

export const KRAJINY = ['SK', 'CZ', 'DE', 'AT'] as const
export type Krajina = (typeof KRAJINY)[number]

interface Pravidlo {
  readonly id: string
  /** `MM-DD`, alebo počet dní od Veľkonočnej nedele. */
  readonly kedy: string | number
  /** Štátny (v Nemecku a Rakúsku národný) sviatok; ostatné sú cirkevné a iné dni voľna. */
  readonly statny?: true
  /** Roky, v ktorých to nie je deň pracovného pokoja. */
  readonly pracuje?: (rok: number) => boolean
}

const VZDY = () => true

/** Platí od roku 2026; staršie roky aplikácia neukazuje. */
const PRAVIDLA = {
  // Zákon 241/1993 Z. z. v znení 530/2023 (1. 9.) a 261/2025 (17. 11.; 8. 5. a 15. 9. len v roku 2026).
  SK: [
    { id: 'vznik_sr', kedy: '01-01', statny: true },
    { id: 'traja_krali', kedy: '01-06' },
    { id: 'velky_piatok', kedy: -2 },
    { id: 'velkonocny_pondelok', kedy: 1 },
    { id: 'sviatok_prace', kedy: '05-01' },
    { id: 'vitazstvo_nad_fasizmom', kedy: '05-08', pracuje: (rok) => rok === 2026 },
    { id: 'cyril_a_metod', kedy: '07-05', statny: true },
    { id: 'snp', kedy: '08-29', statny: true },
    { id: 'ustava', kedy: '09-01', statny: true, pracuje: VZDY },
    { id: 'sedembolestna', kedy: '09-15', pracuje: (rok) => rok === 2026 },
    { id: 'vznik_csr', kedy: '10-28', statny: true, pracuje: VZDY },
    { id: 'vsetkych_svatych', kedy: '11-01' },
    { id: 'sloboda_a_demokracia', kedy: '11-17', statny: true, pracuje: VZDY },
    { id: 'stedry_den', kedy: '12-24' },
    { id: 'prvy_vianocny', kedy: '12-25' },
    { id: 'druhy_vianocny', kedy: '12-26' },
  ],
  // Zákon 245/2000 Sb.; všetky sú dňom voľna.
  CZ: [
    { id: 'obnova_ceskeho_statu', kedy: '01-01', statny: true },
    { id: 'velky_piatok', kedy: -2 },
    { id: 'velkonocny_pondelok', kedy: 1 },
    { id: 'sviatok_prace', kedy: '05-01' },
    { id: 'den_vitazstva', kedy: '05-08', statny: true },
    { id: 'cyril_a_metod', kedy: '07-05', statny: true },
    { id: 'jan_hus', kedy: '07-06', statny: true },
    { id: 'ceska_statnost', kedy: '09-28', statny: true },
    { id: 'vznik_csr', kedy: '10-28', statny: true },
    { id: 'sloboda_a_demokracia', kedy: '11-17', statny: true },
    { id: 'stedry_den', kedy: '12-24' },
    { id: 'prvy_vianocny', kedy: '12-25' },
    { id: 'druhy_vianocny', kedy: '12-26' },
  ],
  // Len dni voľna, ktoré platia vo všetkých spolkových krajinách.
  DE: [
    { id: 'novy_rok', kedy: '01-01' },
    { id: 'velky_piatok', kedy: -2 },
    { id: 'velkonocny_pondelok', kedy: 1 },
    { id: 'sviatok_prace', kedy: '05-01' },
    { id: 'nanebovstupenie', kedy: 39 },
    { id: 'svatodusny_pondelok', kedy: 50 },
    { id: 'nemecka_jednota', kedy: '10-03', statny: true },
    { id: 'prvy_vianocny', kedy: '12-25' },
    { id: 'druhy_vianocny', kedy: '12-26' },
  ],
  // Veľký piatok v Rakúsku dňom voľna nie je.
  AT: [
    { id: 'novy_rok', kedy: '01-01' },
    { id: 'traja_krali', kedy: '01-06' },
    { id: 'velkonocny_pondelok', kedy: 1 },
    { id: 'sviatok_prace', kedy: '05-01' },
    { id: 'nanebovstupenie', kedy: 39 },
    { id: 'svatodusny_pondelok', kedy: 50 },
    { id: 'bozie_telo', kedy: 60 },
    { id: 'nanebovzatie', kedy: '08-15' },
    { id: 'rakusky_narodny', kedy: '10-26', statny: true },
    { id: 'vsetkych_svatych', kedy: '11-01' },
    { id: 'neposkvrnene_pocatie', kedy: '12-08' },
    { id: 'prvy_vianocny', kedy: '12-25' },
    { id: 'druhy_vianocny', kedy: '12-26' },
  ],
} as const satisfies Record<Krajina, readonly Pravidlo[]>

export type IdSviatku = (typeof PRAVIDLA)[Krajina][number]['id']

export interface Sviatok {
  readonly id: IdSviatku
  readonly datum: Datum
  readonly statny: boolean
  /** Deň pracovného pokoja. */
  readonly volno: boolean
}

/** Poradové číslo Veľkonočnej nedele (gregoriánsky kalendár, Meeus). */
export function velkaNoc(rok: number): number {
  const a = rok % 19
  const b = Math.floor(rok / 100)
  const c = rok % 100
  const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7
  const n = h + l - 7 * Math.floor((a + 11 * h + 22 * l) / 451) + 114
  return denZ(rok, Math.floor(n / 31), (n % 31) + 1)
}

function sviatkyRoka(krajina: Krajina, rok: number): readonly Sviatok[] {
  const nedela = velkaNoc(rok)
  return PRAVIDLA[krajina].map((p: Pravidlo) => ({
    id: p.id as IdSviatku,
    datum: typeof p.kedy === 'number' ? datumZoDna(nedela + p.kedy) : `${rok}-${p.kedy}`,
    statny: p.statny === true,
    volno: !p.pracuje?.(rok),
  }))
}

/** Sviatky od dňa `od` na `dni` dní dopredu, od najbližšieho. */
export function sviatky(krajina: Krajina, od: Datum, dni: number): readonly Sviatok[] {
  const po = datumZoDna(denZDatumu(od)! + dni - 1)
  const roky = [...new Set([od, po].map((d) => Number(d.slice(0, 4))))]
  return roky
    .flatMap((rok) => sviatkyRoka(krajina, rok))
    .filter((s) => s.datum >= od && s.datum <= po)
    .sort((a, b) => (a.datum < b.datum ? -1 : a.datum > b.datum ? 1 : 0))
}
