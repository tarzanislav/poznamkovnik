// SPDX-License-Identifier: MPL-2.0
// Zoznam poznámok bez obrazovky: poradie, filter, názov a ukážka textu, zošity.

import { poradieMedzi, PREDVOLENE_ZOSITY, type Poznamka, type Priestor, type Zosit } from '@poznamkovnik/jadro'
import { normalizuj } from '../../lib/text'
import type { Texty } from '../../texty/sk'

export interface RiadokUkazky {
  readonly druh: 'text' | 'bod' | 'caka' | 'hotovo'
  readonly text: string
}

/** Riadok úryvku z jadra má značky (`- [ ] `, `# `); na zozname ukážeme text a prípadne štvorček. */
export function riadkyUryvku(uryvok: string): readonly RiadokUkazky[] {
  return uryvok
    .split('\n')
    .map((r): RiadokUkazky => {
      const m = /^\s*(?:(#{1,2} )|- \[([ x])\] |(- )|(\d+\. ))?(.*)$/.exec(r)
      const text = (m?.[5] ?? r).trim()
      if (m?.[2] !== undefined) return { druh: m[2] === 'x' ? 'hotovo' : 'caka', text }
      return { druh: m?.[3] || m?.[4] ? 'bod' : 'text', text }
    })
    .filter((r) => r.text !== '')
}

/** Nadpis riadka a dva riadky ukážky. Poznámka bez názvu sa volá podľa prvého riadka. */
export function nahlad(p: Pick<Poznamka, 'nazov' | 'uryvok'>, t: Texty): { readonly nazov: string; readonly riadky: readonly RiadokUkazky[] } {
  const riadky = riadkyUryvku(p.uryvok)
  if (p.nazov.trim()) return { nazov: p.nazov, riadky: riadky.slice(0, 2) }
  const [prvy, ...ostatne] = riadky
  return prvy ? { nazov: prvy.text, riadky: ostatne.slice(0, 2) } : { nazov: t.poznamky.prazdna, riadky: [] }
}

export interface Filter {
  readonly zosit?: string
  readonly stitok?: string
}

/** Pripnuté navrchu, potom od naposledy upravenej. */
export function vyber(poznamky: readonly Poznamka[], filter: Filter): readonly Poznamka[] {
  return poznamky
    .filter((p) => !p.archivovana && (!filter.zosit || p.zosit === filter.zosit) && (!filter.stitok || p.stitky.includes(filter.stitok)))
    .sort((a, b) => Number(b.pripnuta ?? false) - Number(a.pripnuta ?? false) || b.upravene - a.upravene || (a.id < b.id ? 1 : -1))
}

const POVODNE_FARBY: Readonly<Record<string, number>> = { 'zosit-domov': 0, 'zosit-rodina': 1, 'zosit-skola': 2, 'zosit-ja': 3 }

export const farbaZosita = (z: Pick<Zosit, 'id' | 'farba'>): number => (((z.farba ?? POVODNE_FARBY[z.id] ?? 7) % 8) + 8) % 8

export function nazovZosita(z: Pick<Zosit, 'id' | 'nazov'>, t: Texty): string {
  return z.nazov || t.poznamky.predvolene[z.id] || t.poznamky.bezNazvu
}

/** Zošity z môjho priestoru aj z rodiny; predvolené majú všade rovnaké Id, preto sa ukážu raz. */
export function zlucZosity(zosity: readonly Zosit[]): readonly Zosit[] {
  const v = new Map<string, Zosit>()
  for (const z of zosity) if (!z.archivovany && !v.has(z.id)) v.set(z.id, z)
  const predvolene = (z: Zosit) => {
    const i = (PREDVOLENE_ZOSITY as readonly string[]).indexOf(z.id)
    return i === -1 ? PREDVOLENE_ZOSITY.length : i
  }
  return [...v.values()].sort((a, b) => predvolene(a) - predvolene(b) || (a.poradie < b.poradie ? -1 : a.poradie > b.poradie ? 1 : 0))
}

/** Rýchly zápis: krátky prvý riadok viacriadkového textu je názov, jediný riadok je text. */
export function zRychlehoZapisu(text: string): { readonly nazov?: string; readonly text: string } {
  const cisty = text.replace(/\r\n?/g, '\n').trim()
  const kde = cisty.indexOf('\n')
  if (kde === -1 || kde > 80) return { text: cisty }
  return { nazov: cisty.slice(0, kde).trim(), text: cisty.slice(kde + 1).replace(/^\n+/, '') }
}

/** Štítok s rovnakým menom (bez ohľadu na diakritiku) sa nezakladá druhý raz. */
export function najdiPodlaMena<T extends { readonly nazov: string }>(veci: readonly T[], meno: string): T | undefined {
  const holy = normalizuj(meno)
  return veci.find((v) => normalizuj(v.nazov) === holy)
}

/** Poradie za posledným zošitom. */
export function poradieNaKoniec(zosity: readonly Pick<Zosit, 'poradie'>[]): string {
  const posledne = zosity.reduce((m, z) => (z.poradie > m ? z.poradie : m), '')
  return poradieMedzi(posledne || undefined)
}

/** Koľko dní ostáva v koši (z 30). */
export function dniVKosi(zmazane: number, teraz: number): number {
  return Math.max(0, Math.ceil((zmazane + 30 * 86_400_000 - teraz) / 86_400_000))
}

export const priestorPoznamky = (priestory: readonly Priestor[], p: Pick<Poznamka, 'priestor'>): Priestor | undefined =>
  priestory.find((x) => x.info.hodnota().id === p.priestor)
