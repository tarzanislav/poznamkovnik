// SPDX-License-Identifier: MPL-2.0
//
// Výzvy na nástenke (0025): ktoré sú, z ktorých úloh sa skladajú a čo z priebehu v dokumente platí. Id výziev, úloh aj nálepiek
// sú natrvalo (docs/nemenne-hodnoty.md). Znenie úloh je v obsah/vyzvy, v dokumente rodiny je len Id.

import type { Datum, IdClena, Karticka } from '@poznamkovnik/jadro'
import type { MenoSymbolu } from './symboly'

/** Rovnaké ako v jadre; obrazovky ho odtiaľ nečítajú, aby nečakali na celé jadro. */
export const VLASTNA = 'vlastna'

interface Vyzva {
  /** Kým nie je obrázok `vyzva-<id>.webp`, a vždy v kartičke pre verziu, ktorá výzvy nepozná. */
  readonly symbol: MenoSymbolu
  /** 0–7; papier kartičky a farba bielosivého symbolu. */
  readonly farba: number
  /** Id úloh v poradí cestičky. */
  readonly ulohy: readonly string[]
  /** Id úloh, ktoré prídu na rad, až keď si človek niektorú vymení. */
  readonly nahradne: readonly string[]
}
const rad = (od: number, po: number): readonly string[] => Array.from({ length: po - od + 1 }, (_, i) => String(od + i))
const vyzva = (symbol: MenoSymbolu, farba: number, kolko: number): Vyzva => ({ symbol, farba, ulohy: rad(1, kolko), nahradne: rad(kolko + 1, kolko + 2) })

export const VYZVY = {
  foto: vyzva('fotoaparat', 4, 14),
  kreslenie: vyzva('ceruzka', 1, 14),
  'tvorive-ruky': vyzva('pletenie', 0, 10),
  pohyb: vyzva('telesna', 5, 14),
  priroda: vyzva('strom', 3, 14),
  citanie: vyzva('kniha', 6, 10),
  'dobre-skutky': vyzva('srdce', 0, 14),
  'kuchyna-sveta': vyzva('kuchyna', 1, 10),
  pokusy: vyzva('mikroskop', 4, 10),
  'bez-obrazovky': vyzva('puzzle', 6, 7),
  poriadok: vyzva('upratovanie', 3, 14),
  odvaha: vyzva('raketa', 5, 14),
} as const satisfies Record<string, Vyzva>
export type IdVyzvy = keyof typeof VYZVY
export const ID_VYZIEV = Object.keys(VYZVY) as readonly IdVyzvy[]
/** Podľa toho, čo človeka baví. Nikdy nie podľa toho, kto to je. */
export const SKUPINY_VYZIEV = {
  tvorenie: ['foto', 'kreslenie', 'tvorive-ruky'],
  vonku: ['pohyb', 'priroda'],
  doma: ['kuchyna-sveta', 'pokusy', 'poriadok'],
  pokoj: ['citanie', 'bez-obrazovky'],
  radost: ['dobre-skutky', 'odvaha'],
} as const satisfies Record<string, readonly IdVyzvy[]>

export const jeVyzva = (id: string | undefined): id is IdVyzvy => (ID_VYZIEV as readonly (string | undefined)[]).includes(id)

const obrazky = import.meta.glob<string>('../obrazky/vyzva-*.webp', { eager: true, query: '?url', import: 'default' })
/** Adresa obrázka; `undefined`: ukáže sa symbol. */
export const obrazokVyzvy = (id: string | undefined): string | undefined => (jeVyzva(id) ? obrazky[`../obrazky/vyzva-${id}.webp`] : undefined)
/** Vlastná výzva a výzva z novšej verzie majú hviezdu. */
export const symbolVyzvy = (id: string | undefined): Pick<Vyzva, 'symbol' | 'farba'> => (jeVyzva(id) ? VYZVY[id] : { symbol: 'hviezda', farba: 2 })

/** Nálepky sú symboly, ktoré už aplikácia má. */
export const NALEPKY = [
  'hviezda', 'slnko', 'duha', 'motyl', 'lienka', 'vcielka', 'kvet', 'balon', 'raketa', 'koruna', 'diamant', 'srdce',
  'liska', 'panda', 'jezko', 'tucniak', 'zajac', 'sova', 'dinosaurus', 'rybka', 'bublina', 'blesk', 'mesiac', 'maslicka',
] as const satisfies readonly MenoSymbolu[]
export type IdNalepky = (typeof NALEPKY)[number]
/** Nálepka, ktorá na cestičke ešte nie je; keď už sú všetky, hociktorá. */
export function vyberNalepku(pouzite: readonly (string | undefined)[], nahoda: () => number = Math.random): IdNalepky {
  const volne = NALEPKY.filter((n) => !pouzite.includes(n))
  const z = volne.length > 0 ? volne : NALEPKY
  return z[Math.floor(nahoda() * z.length)]!
}

export const NAJVIAC_ULOH = 30
/** Úlohy vlastnej výzvy: čo riadok, to úloha. */
export const riadkyUloh = (text: string | undefined): readonly string[] => (text ?? '').split('\n').map((r) => r.trim()).filter(Boolean).slice(0, NAJVIAC_ULOH)

export interface Miesto {
  /** Id úlohy, ktorá tu bola na začiatku; pod ním je v dokumente nálepka. */
  readonly id: string
  /** Id úlohy, ktorá je tu teraz. */
  readonly uloha: string
  readonly nalepka?: string
}
type Priebeh = Pick<Karticka, 'vyzva' | 'text' | 'nalepky' | 'vymenene'>

/** Cestička jedného človeka. Prázdna pri výzve z novšej verzie. */
export function cesticka(k: Priebeh, kto: IdClena | undefined): readonly Miesto[] {
  const ulohy = k.vyzva === VLASTNA ? riadkyUloh(k.text).map((_, i) => String(i + 1)) : jeVyzva(k.vyzva) ? VYZVY[k.vyzva].ulohy : []
  const nalepky = kto === undefined ? undefined : k.nalepky?.[kto]
  const vymenene = kto === undefined ? undefined : k.vymenene?.[kto]
  const zname: readonly string[] = jeVyzva(k.vyzva) ? [...ulohy, ...VYZVY[k.vyzva].nahradne] : []
  return ulohy.map((id) => {
    const ina = vymenene?.[id]
    const nalepka = nalepky?.[id]
    return { id, uloha: ina !== undefined && zname.includes(ina) ? ina : id, ...(nalepka === undefined ? {} : { nalepka }) }
  })
}
/** Úloha na rade je prvá, ktorá nálepku ešte nemá; `undefined`: výzva je hotová. */
export const naRade = (cesta: readonly Miesto[]): Miesto | undefined => cesta.find((m) => m.nalepka === undefined)
export const kolkoHotovych = (cesta: readonly Miesto[]): number => cesta.filter((m) => m.nalepka !== undefined).length

/**
 * Čím sa úloha na tomto mieste vymení. Náhradné idú dokola aj s pôvodnou, preto sa „Túto nie“ nikdy neminie; úloha, ktorá je už
 * na inom mieste, sa nezopakuje. `undefined`: vymeniť sa nedá (vlastná výzva).
 */
export function inaUloha(k: Priebeh, kto: IdClena, miesto: string): string | undefined {
  if (!jeVyzva(k.vyzva)) return undefined
  const cesta = cesticka(k, kto)
  const teraz = cesta.find((m) => m.id === miesto)?.uloha
  const inde = new Set(cesta.filter((m) => m.id !== miesto).map((m) => m.uloha))
  const kruh = [miesto, ...VYZVY[k.vyzva].nahradne].filter((u) => !inde.has(u))
  const dalsia = kruh[(kruh.indexOf(teraz ?? miesto) + 1) % kruh.length]
  return dalsia === teraz ? undefined : dalsia
}

/** Moja výzva na Prehľad: začal som ju alebo v nej už mám nálepku, nie je hotová a dnes som v nej ešte nič neurobil. Z viacerých najnovšia. */
export function vyzvaNaDnes(karticky: readonly { readonly karticka: Karticka; readonly ja: IdClena }[], dnes: Datum, naposledy: Readonly<Record<string, unknown>>): { readonly karticka: Karticka; readonly miesto: Miesto } | undefined {
  return karticky
    .filter(({ karticka: k, ja }) => k.druh === 'vyzva' && (k.do === undefined || k.do >= dnes) && (k.vytvoril === ja || k.nalepky?.[ja] !== undefined))
    .sort((a, b) => b.karticka.vytvorene - a.karticka.vytvorene)
    .flatMap(({ karticka, ja }) => {
      const miesto = naRade(cesticka(karticka, ja))
      return miesto === undefined || naposledy[karticka.id] === dnes ? [] : [{ karticka, miesto }]
    })[0]
}
