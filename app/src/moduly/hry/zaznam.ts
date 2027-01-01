// SPDX-License-Identifier: MPL-2.0
// Čo si hry pamätajú. Je to nastavenie zariadenia (0001 §6): leží len v tomto telefóne alebo počítači, na server nikdy
// nejde a s poznámkami nemá nič spoločné.

import { jadro } from '../../lib/app.svelte'
import type { Hra } from './rozhranie'
import { precitaj, zapis } from './ulozene'

export interface Rozohrana {
  readonly stav: unknown
  readonly sekund: number
  readonly obtaznost: string
  readonly volby: Readonly<Record<string, string>>
  readonly hraci: readonly string[]
  readonly kedy: number
}
export interface ZaznamHry {
  /** Posledné voľby, aby ich človek nemusel vyberať znova. */
  readonly obtaznost?: string
  readonly volby?: Readonly<Record<string, string>>
  /** Id členov rodiny pri jednom zariadení; prázdne = Hráč 1, Hráč 2… */
  readonly hraci?: readonly string[]
  readonly rozohrana?: Rozohrana
  readonly najlepsie?: Readonly<Record<string, number>>
}

const kluc = (id: string) => `m17.${id}`
const jeObjekt = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x)

/** Záznam z inej verzie nesmie hru zhodiť: čo nesedí, sa vynechá. */
export function overZaznam(hra: Pick<Hra, 'obtaznosti' | 'volby' | 'hraci'>, x: unknown): ZaznamHry {
  if (!jeObjekt(x)) return {}
  const volby = (v: unknown) => Object.fromEntries((hra.volby ?? []).flatMap((d) => (jeObjekt(v) && d.moznosti.includes(v[d.id] as string) ? [[d.id, v[d.id] as string]] : [])))
  const sedi = (o: unknown): o is string => (hra.obtaznosti ? hra.obtaznosti.includes(o as string) : o === '')
  const mena = (h: unknown): string[] => (Array.isArray(h) ? h.filter((i) => typeof i === 'string') : [])
  const r = x['rozohrana']
  const cela = jeObjekt(r) && sedi(r['obtaznost']) && Object.keys(volby(r['volby'])).length === (hra.volby ?? []).length && r['stav'] != null
  return {
    ...(sedi(x['obtaznost']) ? { obtaznost: x['obtaznost'] } : {}),
    volby: volby(x['volby']),
    hraci: mena(x['hraci']),
    ...(cela ? { rozohrana: { stav: r['stav'], sekund: Number(r['sekund']) || 0, obtaznost: r['obtaznost'] as string, volby: volby(r['volby']), hraci: mena(r['hraci']), kedy: Number(r['kedy']) || 0 } } : {}),
    najlepsie: jeObjekt(x['najlepsie']) ? Object.fromEntries(Object.entries(x['najlepsie']).filter((d): d is [string, number] => typeof d[1] === 'number' && Number.isFinite(d[1]))) : {},
  }
}

/** Živý záznam pre úvod: hra sa ukladá až pri odchode, keď úvod už stojí. */
export const zdrojZaznamu = (hra: Hra) => jadro().nastavenia.zariadenie<unknown>(kluc(hra.id), null)
/** Hry, ktorých záznam sa nedal prečítať (`undefined`), alebo sa dočítal až počas hry. */
const neskoro = new Map<string, ZaznamHry | undefined>()
export async function nacitajZaznam(hra: Hra): Promise<ZaznamHry> {
  neskoro.delete(hra.id)
  try {
    return overZaznam(hra, await precitaj(kluc(hra.id)))
  } catch {
    neskoro.set(hra.id, undefined)
    return {}
  }
}
/** Neúspešný zápis hru neruší: hrá sa ďalej, len sa v nej nedá pokračovať inokedy. */
export async function ulozZaznam(hra: Hra, z: ZaznamHry): Promise<void> {
  if (!neskoro.has(hra.id)) return zapis(kluc(hra.id), z)
  try {
    const stary = neskoro.get(hra.id) ?? overZaznam(hra, await precitaj(kluc(hra.id)))
    neskoro.set(hra.id, stary)
    await zapis(kluc(hra.id), spojZaznamy(hra, stary, z))
  } catch {
    // Kým sa nevie, čo je uložené, najlepšie výsledky sa neprepíšu.
  }
}

/** Nový záznam, ktorý o starom nevedel: lepšie výsledky ostanú a rozohraná hra tiež, ak medzitým nezačala iná. */
export function spojZaznamy(hra: Pick<Hra, 'vysledok'>, stary: ZaznamHry, novy: ZaznamHry): ZaznamHry {
  const najlepsie: Record<string, number> = { ...stary.najlepsie }
  for (const [k, n] of Object.entries(novy.najlepsie ?? {})) if (jeLepsi(hra.vysledok, n, najlepsie[k])) najlepsie[k] = n
  return { ...stary, ...novy, najlepsie }
}

/** Pod čím je najlepší výsledok: obťažnosť a voľby, ktoré ho menia. */
export const klucVysledku = (hra: Pick<Hra, 'volby'>, obtaznost: string, volby: Readonly<Record<string, string>>): string =>
  [obtaznost, ...(hra.volby ?? []).filter((v) => v.meniVysledok).map((v) => volby[v.id])].join('|')

export const jeLepsi = (druh: Hra['vysledok'], nove: number, doteraz: number | undefined): boolean => doteraz === undefined || (druh === 'body' ? nove > doteraz : nove < doteraz)

/** 75 → 1:15, 3 675 → 1:01:15 */
export function casom(sekund: number): string {
  const s = Math.max(0, Math.floor(sekund))
  const dve = (n: number) => String(n).padStart(2, '0')
  const h = Math.floor(s / 3600)
  return h > 0 ? `${h}:${dve(Math.floor(s / 60) % 60)}:${dve(s % 60)}` : `${Math.floor(s / 60)}:${dve(s % 60)}`
}
