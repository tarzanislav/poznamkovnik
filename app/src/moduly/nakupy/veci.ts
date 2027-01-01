// SPDX-License-Identifier: MPL-2.0
// Zoznamy a veci na nich tak, ako ich ukazujú Nákupy aj Prehľad. Bez slovníka vecí, aby na jeho čítanie nečakal Prehľad.

import { type Jednotka, type Polozka, type Priestor, spojMnozstva, spojPoznamky, type Zoznam } from '@poznamkovnik/jadro'
import { normalizuj } from '../../lib/text'
import type { Texty } from '../../texty/sk'

// ─────────── zoznamy ───────────

/** Predvolené zoznamy sú prvé a rodinné pred mojimi, inak od najstaršieho. */
export function zoradZoznamy(zoznamy: readonly Zoznam[], priestory: readonly Priestor[], rodina: Priestor | undefined): readonly Zoznam[] {
  const predvolene = new Set(priestory.map((p) => p.zoznamy.predvoleny.hodnota()))
  const idRodiny = rodina?.info.hodnota().id
  const vaha = (z: Zoznam) => (predvolene.has(z.id) ? 0 : 2) + (z.priestor === idRodiny || !idRodiny ? 0 : 1)
  return [...zoznamy].sort((a, b) => vaha(a) - vaha(b) || a.vytvorene - b.vytvorene)
}

/** Predvolený zoznam nemá uložený názov; v rodine sa môj a spoločný musia dať rozoznať. */
export const nazovZoznamu = (z: Zoznam, rodina: Priestor | undefined, t: Pick<Texty, 'nakupy'>): string =>
  z.nazov || (rodina && z.priestor !== rodina.info.hodnota().id ? t.nakupy.mojNazov : t.nakupy.predvolenyNazov)

// ─────────── zobrazenie ───────────

const cisla = new Map<string, Intl.NumberFormat>()

/** Číslo z dát („1.5“) tak, ako sa píše v jazyku: 1,5 alebo 1.5. Čo nie je číslo, ostane. */
export function cisloVJazyku(cislo: string, kod: string): string {
  const n = Number(cislo)
  if (!Number.isFinite(n)) return cislo
  let f = cisla.get(kod)
  if (!f) cisla.set(kod, (f = new Intl.NumberFormat(kod, { useGrouping: false, maximumFractionDigits: 3 })))
  return f.format(n)
}

export type TextyMnozstva = Pick<Texty, 'kod'> & { readonly nakupy: Pick<Texty['nakupy'], 'jednotky' | 'jednotkyPriJednom'> }

/** „1.5“ + „l“ → „1,5 l“. Číslo bez jednotky má znak krát: „6×“. */
export function textMnozstva(p: Pick<Polozka, 'mnozstvo' | 'jednotka'>, t: TextyMnozstva): string {
  if (!p.mnozstvo) return ''
  const cislo = cisloVJazyku(p.mnozstvo, t.kod)
  if (!p.jednotka) return `${cislo}×`
  const { jednotky, jednotkyPriJednom } = t.nakupy
  const priJednom = Number(p.mnozstvo) === 1 ? (jednotkyPriJednom as Partial<Record<Jednotka, string>>)[p.jednotka] : undefined
  return `${cislo} ${priJednom ?? jednotky[p.jednotka] ?? p.jednotka}`
}

// ─────────── dvojníci zo súbežného pridania ───────────

/**
 * Keď dvaja ľudia bez internetu pridajú tú istú vec, po spojení je na zozname dvakrát. Človek má vidieť jeden riadok, ktorý
 * platí za oba. Samy sa nemažú, aby sa nikdy nestratilo, čo niekto napísal.
 *  - Úplne rovnaké záznamy sú jedna vec.
 *  - Veci, ktoré poslali recepty (v rovnakej miere), sa spočítajú; ten istý recept poslaný z dvoch telefónov sa ráta raz.
 *  - Inak vec s iným množstvom alebo poznámkou ostáva zvlášť.
 */
export function spojDvojnikov(polozky: readonly Polozka[]): { readonly polozky: readonly Polozka[]; readonly dvojnici: ReadonlyMap<string, readonly string[]> } {
  const skupiny = new Map<string, Polozka[]>()
  for (const p of polozky) {
    const kluc = JSON.stringify([normalizuj(p.nazov), p.odskrtnute, ...(p.mnozstvo && p.z_receptov ? ['recepty', p.z_receptov.jednotka] : [p.mnozstvo ?? '', p.jednotka ?? '', p.poznamka ?? ''])])
    skupiny.set(kluc, [...(skupiny.get(kluc) ?? []), p])
  }
  const dvojnici = new Map<string, readonly string[]>()
  const zastupca = new Map<string, Polozka | undefined>()
  for (const skupina of skupiny.values()) {
    if (skupina.length < 2) continue
    // Na každom zariadení ostane viditeľný ten istý, najstarší záznam.
    const [prvy, ...ostatne] = [...skupina].sort((a, b) => (a.id < b.id ? -1 : 1)) as [Polozka, ...Polozka[]]
    dvojnici.set(prvy.id, ostatne.map((p) => p.id))
    for (const p of ostatne) zastupca.set(p.id, undefined)
    if (prvy.z_receptov) zastupca.set(prvy.id, { ...prvy, ...spojMnozstva(skupina), ...spojPoznamku(skupina) })
  }
  return { polozky: zastupca.size === 0 ? polozky : polozky.flatMap((p) => (zastupca.has(p.id) ? (zastupca.get(p.id) ?? []) : p)), dvojnici }
}

/** Id veci a jej dvojníkov, ktorých riadok zastupuje; prvý je ten, ktorý na zozname vidno. */
export function zastupuje(dvojnici: ReadonlyMap<string, readonly string[]>, id: string): readonly string[] {
  for (const [prvy, ostatne] of dvojnici) if (prvy === id || ostatne.includes(id)) return [prvy, ...ostatne]
  return [id]
}

const spojPoznamku = (veci: readonly Polozka[]): Pick<Polozka, 'poznamka'> => {
  const poznamka = spojPoznamky(veci.map((p) => p.poznamka))
  return poznamka === undefined ? {} : { poznamka }
}
