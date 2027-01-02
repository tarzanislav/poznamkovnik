// SPDX-License-Identifier: MPL-2.0
// Tovar predajne a jeho kódy. Kódy sú z rozsahu, ktorý je určený na vnútornú potrebu predajne (začína sa číslicou 2),
// aby sa cvičná kartička nikdy netvárila ako skutočný výrobok (0032).

import { cislo, jednoZ, objekt, over, text, tvar, volitelne, vzor, zoznam, precitaj, type Citac } from './overenie'
import { ano, nie, podiel, type Vysledok } from './zaklad'

export const ODDELENIA = [
  'pecivo', 'mliecne', 'ovocie-zelenina', 'maso', 'lahodky', 'mrazene', 'trvanlive', 'sladke-slane', 'napoje', 'alkohol', 'drogeria', 'domacnost',
  'deti', 'dieta', 'zvierata', 'tlac-tabak', 'sezonne',
] as const
export type Oddelenie = (typeof ODDELENIA)[number]
export const SKLADOVANIA = ['suche', 'chladene', 'mrazene', 'drogeria'] as const
export type Skladovanie = (typeof SKLADOVANIA)[number]
/** `spotrebujte`: po dátume sa nesmie predať; `trvanlivost`: minimálna trvanlivosť; `bez`: dátum na tovare nie je. */
export type DruhDatumu = 'spotrebujte' | 'trvanlivost' | 'bez'
/** Zálohovaný obal: plastová fľaša, plechovka, vratné sklo. */
export const OBALY = ['plast', 'plech', 'sklo'] as const
export type Obal = (typeof OBALY)[number]

export interface Tovar {
  /** Obrázok je `predajna-<id>.webp`. Id sa po vydaní nemení. */
  readonly id: string
  /** Vlastný názov má len tovar z doplnku; náš má názov v textoch pod svojím Id. */
  readonly nazov?: string
  readonly oddelenie: Oddelenie
  readonly predaj: 'kusy' | 'vaha'
  /** Číslo tovaru na váhe a v rýchlej voľbe; má ho všetko, čo nemá na obale kód. */
  readonly plu?: number
  readonly ean?: string
  /** S DPH, centy za kus alebo za kilogram. */
  readonly cena: number
  /** Percentá; 0 je plnenie mimo DPH (darčeková karta, záloha za obal). */
  readonly dph: number
  /** Obsah balenia, z ktorého je jednotková cena. */
  readonly obsah?: { readonly mnozstvo: number; readonly jednotka: 'g' | 'ml' | 'ks' }
  readonly zaloha?: Obal
  readonly vek?: 16 | 18
  readonly skladovanie: Skladovanie
  /** Teplota napísaná na obale, °C. */
  readonly teplota?: { readonly od: number; readonly do: number }
  /** Surové mäso, ryby a vajcia nepatria nad hotové jedlo ani vedľa neho. */
  readonly surove?: true
  readonly datum: DruhDatumu
  /** Obvyklý počet dní od dodania po dátum alebo po pokazenie. */
  readonly trvanlivost?: number
  /** Kusov v kartóne, pri váženom tovare gramov v debničke. */
  readonly balenie: number
  /** Nákupná cena bez DPH, centy za kus alebo za kilogram. */
  readonly nakup: number
  readonly dodavatel: string
  /** Mesiace, v ktorých sa predáva; bez nich celý rok. */
  readonly mesiace?: readonly number[]
  /** Sadzbou sme si neboli istí; pred vydaním ju treba overiť. */
  readonly sadzba_overit?: true
}

// ── Kódy ──

/** Prvé dve číslice kódu: náš kusový tovar, tovar z doplnkov, etiketa z váhy. */
export const PREDPONA = { zaklad: '20', doplnok: '21', vaha: '28' } as const
export const PLU_ZAKLAD = [100, 999] as const
export const PLU_DOPLNOK = [1000, 9999] as const

export function kontrolnaCislica(dvanast: string): number {
  let s = 0
  for (let i = 0; i < 12; i++) s += Number(dvanast[i]) * (i % 2 === 0 ? 1 : 3)
  return (10 - (s % 10)) % 10
}
const sKontrolnou = (dvanast: string): string => dvanast + String(kontrolnaCislica(dvanast))
export const eanKusu = (poradie: number, predpona: string = PREDPONA.zaklad): string => sKontrolnou(predpona + String(poradie).padStart(10, '0'))
/** Etiketa z váhy: 28, číslo tovaru (5 miest), gramy (5 miest), kontrolná číslica. */
export const eanVahy = (plu: number, gramy: number): string => sKontrolnou(PREDPONA.vaha + String(plu).padStart(5, '0') + String(gramy).padStart(5, '0'))

export type Kod = { readonly druh: 'kus'; readonly ean: string } | { readonly druh: 'vaha'; readonly plu: number; readonly gramy: number }
export function rozborKodu(kod: string): Vysledok<Kod> {
  if (!/^\d{13}$/.test(kod)) return nie('kod_tvar')
  if (kontrolnaCislica(kod) !== Number(kod[12])) return nie('kod_kontrola')
  if (kod[0] !== '2') return nie('kod_cudzi')
  return ano(kod.startsWith(PREDPONA.vaha) ? { druh: 'vaha', plu: Number(kod.slice(2, 7)), gramy: Number(kod.slice(7, 12)) } : { druh: 'kus', ean: kod })
}

// ── Ceny ──

/** Suma za kusy, pri váženom tovare za gramy (cena je za kilogram). */
export const sumaZa = (t: Pick<Tovar, 'predaj' | 'cena'>, mnozstvo: number): number => (t.predaj === 'vaha' ? podiel(t.cena * mnozstvo, 1000) : t.cena * mnozstvo)

export interface JednotkovaCena {
  readonly cena: number
  readonly za: 'kg' | 'l' | 'ks'
}
/** Cena za kilogram, liter alebo kus, aby sa dali porovnať rôzne veľké balenia. */
export function jednotkovaCena(t: Pick<Tovar, 'predaj' | 'cena' | 'obsah'>): JednotkovaCena {
  if (t.predaj === 'vaha') return { cena: t.cena, za: 'kg' }
  if (!t.obsah) return { cena: t.cena, za: 'ks' }
  const { mnozstvo, jednotka } = t.obsah
  return jednotka === 'ks' ? { cena: podiel(t.cena, mnozstvo), za: 'ks' } : { cena: podiel(t.cena * 1000, mnozstvo), za: jednotka === 'g' ? 'kg' : 'l' }
}

// ── Čítanie ──

export const NAJDRAHSIE = 1_000_000
export const ID = /^[a-z0-9]+(-[a-z0-9]+)*$/
export const id = vzor(/^(?=.{1,40}$)[a-z0-9]+(-[a-z0-9]+)*$/)

const tvarTovaru = {
  id,
  nazov: volitelne(text(60)),
  oddelenie: jednoZ(...ODDELENIA),
  predaj: jednoZ('kusy', 'vaha'),
  plu: volitelne(cislo(1, 99_999)),
  ean: volitelne(vzor(/^\d{13}$/)),
  cena: cislo(1, NAJDRAHSIE),
  dph: cislo(0, 100),
  obsah: volitelne(objekt({ mnozstvo: cislo(1, 100_000), jednotka: jednoZ('g', 'ml', 'ks') })),
  zaloha: volitelne(jednoZ(...OBALY)),
  vek: volitelne(jednoZ(16, 18)),
  skladovanie: jednoZ(...SKLADOVANIA),
  teplota: volitelne(objekt({ od: cislo(-40, 40), do: cislo(-40, 40) })),
  surove: volitelne(jednoZ(true)),
  datum: jednoZ('spotrebujte', 'trvanlivost', 'bez'),
  trvanlivost: volitelne(cislo(1, 3650)),
  balenie: cislo(1, 100_000),
  nakup: cislo(1, NAJDRAHSIE),
  dodavatel: id,
  mesiace: volitelne(zoznam(cislo(1, 12), 12, 1)),
  sadzba_overit: volitelne(jednoZ(true)),
} satisfies { readonly [K in keyof Tovar]-?: Citac<Tovar[K]> }

/** Čo musí o tovare sedieť navzájom, nie len pole po poli. */
const suvisi = (odkial: { readonly predpona: string; readonly plu: readonly [number, number]; readonly nazov: boolean }) =>
  over(objekt<Tovar>(tvarTovaru), (t) => {
    if (odkial.nazov !== (t.nazov !== undefined)) return ['neuplny_tovar', 'nazov']
    if (t.predaj === 'vaha' ? t.plu === undefined || t.ean !== undefined : t.plu === undefined && t.ean === undefined) return ['neuplny_tovar', 'plu']
    if (t.predaj === 'vaha' && (t.obsah || t.zaloha)) return ['neuplny_tovar', 'obsah']
    if (t.plu !== undefined && (t.plu < odkial.plu[0] || t.plu > odkial.plu[1])) return ['mimo_rozsahu', 'plu']
    if (t.ean !== undefined && (!t.ean.startsWith(odkial.predpona) || kontrolnaCislica(t.ean) !== Number(t.ean[12]))) return ['kod_kontrola', 'ean']
    const chladne = t.skladovanie === 'chladene' || t.skladovanie === 'mrazene'
    if (chladne !== (t.teplota !== undefined) || (t.teplota && t.teplota.od > t.teplota.do)) return ['neuplny_tovar', 'teplota']
    if (t.datum !== 'bez' && t.trvanlivost === undefined) return ['neuplny_tovar', 'trvanlivost']
    return undefined
  })
export const tovarZakladu = suvisi({ predpona: PREDPONA.zaklad, plu: PLU_ZAKLAD, nazov: false })
export const tovarDoplnku = suvisi({ predpona: PREDPONA.doplnok, plu: PLU_DOPLNOK, nazov: true })

export function citajTovar(json: unknown): Vysledok<readonly Tovar[]> {
  const v = precitaj(objekt<{ tvar: 1; tovar: readonly Tovar[] }>({ tvar, tovar: zoznam(tovarZakladu, 2000) }), json)
  return v.ok ? ano(v.hodnota.tovar) : v
}
