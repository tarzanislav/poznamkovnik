// SPDX-License-Identifier: MPL-2.0
// Všetko, čo sa z aplikácie dá pripnúť na nástenku alebo na plochu ako celá obrazovka (docs/rozhodnutia/0033): jej časti, kategórie
// receptov, skupiny a aktivity Oddychu, praktické rady a prvá pomoc. Ukladá sa len adresa (`hry/sach`) a náhradný názov.

import type { MenoSymbolu } from '../../lib/symboly'
import { txt } from '../../lib/vzhlad.svelte'
import { suborKresby } from '../../prvky/Kresba.svelte'
import { RADY } from '../hry/akonato/rady'
import { Obsah } from '../hry/objavy/obsah.svelte'
import { obrazokHry } from '../hry/obrazky'
import { SKRYTE } from '../hry/prvapomoc/logika'
import { KATEGORIE_HIER, KATEGORIE_MIMO, type KategoriaHry } from '../hry/rozhranie'
import { htxt } from '../hry/texty.svelte'
import { HRY, hryKategorie, najdiHru } from '../hry/zoznam'
import { ptxt } from '../pripomienky/texty.svelte'
import { type Cast as CastReceptov, CASTI } from '../recepty/kategorie'
import { rtxt } from '../recepty/texty.svelte'
import { MODULY } from '../register'

export const ZALOZKY = ['aplikacia', 'oddych', 'rady'] as const
export type Zalozka = (typeof ZALOZKY)[number]

export interface CastAplikacie {
  /** Adresa bez mriežky; po vydaní sa nemení (docs/nemenne-hodnoty.md). */
  readonly kam: string
  readonly nazov: string
  /** Časť aplikácie, ktorá musí byť zapnutá. */
  readonly modul: string
  readonly zalozka: Zalozka
  /** Nadpis, pod ktorým je vo výbere. */
  readonly skupina: string
}

/** Nástenka na nástenke by sa točila dokola; rodina a nastavenia sú na správu, nie na premietanie. */
const BEZ = ['nastenka', 'rodina', 'nastavenia']
const MENU = import.meta.glob<string>('../../obrazky/menu-*.webp', { eager: true, query: '?url', import: 'default' })
const obrazokModulu = (id: string): string | undefined => MENU[`../../obrazky/menu-${id}.webp`]

interface Rady {
  readonly rady: readonly { readonly id: string; readonly nazov: string }[]
}
interface Pomoc {
  readonly situacie: readonly { readonly id: string; readonly nazov: string; readonly kratko?: string }[]
}
const rady = new Obsah<Rady>('akonato')
const pomoc = new Obsah<Pomoc>('prvapomoc')
let suRady = false
/** Názvy rád a prvej pomoci sú v ich obsahu, nie v textoch; stiahnu sa, až keď ich niekto hľadá. */
export const pripravRady = (): Promise<void> => Promise.all([rady.priprav(), pomoc.priprav()]).then(() => void (suRady = true))

const skupiny = (): readonly KategoriaHry[] => [...KATEGORIE_MIMO, ...KATEGORIE_HIER].filter((k) => hryKategorie(k).length > 0)

/** Všetky obrazovky v poradí, v akom idú vo výbere. Rady až po `pripravRady`. Volať v `$derived`. */
export function katalog(): readonly CastAplikacie[] {
  const t = txt()
  const [aplikacia, recepty, oddych] = [t.aplikacia, t.moduly.recepty, t.moduly.hry]
  return [
    ...MODULY.filter((m) => !BEZ.includes(m.id)).flatMap((m): readonly CastAplikacie[] => {
      const cast = (kam: string, nazov: string): CastAplikacie => ({ kam, nazov, modul: m.id, zalozka: 'aplikacia', skupina: aplikacia })
      return [cast(m.id, m.nazov(t)), ...(m.id === 'pripomienky' ? [cast('pripomienky/terminy', ptxt().terminy)] : m.id === 'recepty' ? [cast('recepty/jedalnicek', rtxt().jedalnicek)] : [])]
    }),
    ...CASTI.map((c): CastAplikacie => ({ kam: `recepty/cast/${c}`, nazov: rtxt().kategorie.casti[c], modul: 'recepty', zalozka: 'aplikacia', skupina: recepty })),
    ...skupiny().map((k): CastAplikacie => ({ kam: `hry/skupina/${k}`, nazov: htxt().kategorie[k], modul: 'hry', zalozka: 'oddych', skupina: oddych })),
    ...skupiny().flatMap((k) => hryKategorie(k).map((h): CastAplikacie => ({ kam: `hry/${h.id}`, nazov: htxt().hry[h.id]!.nazov, modul: 'hry', zalozka: 'oddych', skupina: htxt().kategorie[k] }))),
    ...(suRady
      ? [
          ...pomoc.teraz.situacie.filter((s) => !SKRYTE.includes(s.id)).map((s): CastAplikacie => ({ kam: `hry/prvapomoc/${s.id}`, nazov: s.kratko ?? s.nazov, modul: 'hry', zalozka: 'rady', skupina: htxt().hry['prvapomoc']!.nazov })),
          ...rady.teraz.rady.filter((r) => RADY.some((x) => x.id === r.id)).map((r): CastAplikacie => ({ kam: `hry/akonato/${r.id}`, nazov: r.nazov, modul: 'hry', zalozka: 'rady', skupina: htxt().hry['akonato']!.nazov })),
        ]
      : []),
  ]
}

/** Názov v teraz zvolenom jazyku; čo táto verzia nepozná alebo ešte nemá stiahnuté, povie svojím uloženým názvom. */
export const nazovCasti = (kam: string, ulozeny: string): string => katalog().find((c) => c.kam === kam)?.nazov ?? ulozeny
/** Kde v aplikácii to je: „Oddych“, „Recepty“. Pri celej časti nič, stačí jej názov. */
export const kdeJeCast = (kam: string): string => {
  const [modul, ...zvysok] = kam.split('/')
  return zvysok.length === 0 ? '' : (MODULY.find((m) => m.id === modul)?.nazov(txt()) ?? '')
}
/** Otvorí ju táto verzia? Kartička mohla prísť z novšej. */
export function poznaCast(kam: string): boolean {
  const [modul = '', a, b] = kam.split('/')
  if (BEZ.includes(modul) || !MODULY.some((m) => m.id === modul)) return false
  if (a === undefined) return true
  if (modul === 'hry') return a === 'skupina' ? (skupiny() as readonly (string | undefined)[]).includes(b) : najdiHru(a) !== undefined
  return (modul === 'pripomienky' && a === 'terminy') || (modul === 'recepty' && (a === 'jedalnicek' || (a === 'cast' && (CASTI as readonly (string | undefined)[]).includes(b))))
}

export function obrazokCasti(kam: string): string | undefined {
  const [modul = '', a, b] = kam.split('/')
  if (modul === 'hry' && a !== undefined) {
    const hra = a === 'skupina' ? HRY.find((h) => h.kategoria === b) : najdiHru(a)
    const rada = a === 'akonato' && b !== undefined ? RADY.find((r) => r.id === b) : undefined
    return (rada && obrazokHry(`rada-${rada.obrazok}`)) ?? (hra && obrazokHry(`titul-${hra.id}`)) ?? obrazokModulu('hry')
  }
  if (modul === 'recepty' && a === 'cast') return suborKresby(`cast-${(b as CastReceptov).replace('_', '-')}`) ?? obrazokModulu('recepty')
  return (a === 'jedalnicek' ? suborKresby('cast-obed') : undefined) ?? obrazokModulu(modul)
}

const SYMBOLY: Readonly<Record<string, readonly [MenoSymbolu, number]>> = {
  poznamky: ['ceruzka', 4], nakupy: ['kuchyna', 3], pripomienky: ['zvoncek', 5], prehlad: ['slnko', 2], recepty: ['restauracia', 1], dni: ['balon', 0], rozpocet: ['kalkulacka', 6], napady: ['ziarovka', 2], hry: ['hry', 6], ucitel: ['rozvrh', 4],
}
/** Čo sa uloží s kartičkou: staršia verzia ju ukáže ako oznam s týmto symbolom. */
export function vzhladCasti(kam: string): { readonly symbol: MenoSymbolu; readonly farba: number } {
  const [symbol, farba] = SYMBOLY[kam.split('/')[0]!] ?? ['hviezda', 4]
  return { symbol, farba }
}
