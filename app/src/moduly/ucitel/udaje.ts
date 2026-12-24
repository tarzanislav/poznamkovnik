// SPDX-License-Identifier: MPL-2.0
// Termíny skúšok, navrhované úlohy a odkazy (obsah/skola). Načítajú sa až s obrazovkou modulu, Prehľad ich nepotrebuje.

import type { Datum, Pripomienka } from '@poznamkovnik/jadro'
import odkazy from '../../../../obsah/skola/odkazy.json'
import terminy from '../../../../obsah/skola/terminy.json'
import ulohy from '../../../../obsah/skola/ulohy.json'
import { denSlovne } from '../../lib/cas'
import { normalizuj, obsahuje } from '../../lib/text'
import type { TextyUcitela } from '../../texty/ucitel/sk'
import { posun } from '../recepty/tyzden'
import { type KrajinaSkoly, platiRok, ROK } from './skola'

export type JazykUdajov = 'sk' | 'cs'
const JAZYKY: readonly JazykUdajov[] = ['sk', 'cs']

// ─────────── dôležité termíny ───────────

export interface TerminSkoly {
  readonly id: string
  /** Chýba, keď ide o lehotu, ktorá má len posledný deň. */
  readonly od?: Datum
  readonly do: Datum
  readonly dolezite?: boolean
  readonly zdroj: string
  readonly sk: { readonly nazov: string; readonly popis?: string }
  readonly cs: { readonly nazov: string; readonly popis?: string }
}
export const TERMINY = terminy as { readonly krajina: KrajinaSkoly; readonly overene: Datum; readonly terminy: readonly TerminSkoly[] }

const zaciatok = (t: TerminSkoly): Datum => t.od ?? t.do
/** Čo ešte len bude alebo práve trvá, od najbližšieho; prešlé termíny ani termíny iného školského roka sa neukazujú. */
export const buduceTerminy = (dnes: Datum, krajina: KrajinaSkoly): readonly TerminSkoly[] =>
  krajina === TERMINY.krajina && platiRok(dnes) ? TERMINY.terminy.filter((t) => t.do >= dnes).sort((a, b) => (zaciatok(a) < zaciatok(b) ? -1 : zaciatok(a) > zaciatok(b) ? 1 : 0)) : []

/** Deň pripomienky: prvý deň termínu, a keď už bol, posledný. */
export const denPripomienky = (t: TerminSkoly, dnes: Datum): Datum => (zaciatok(t) >= dnes ? zaciatok(t) : t.do)
/** Názov pripomienky; pri termíne na viac dní povie aj koniec: „Testovanie 9, do 18. marca“. */
export function menoPripomienky(t: TerminSkoly, jazyk: JazykUdajov, texty: Pick<TextyUcitela, 'terminy'>): string {
  return t.od !== undefined && t.do !== t.od ? `${t[jazyk].nazov}, ${texty.terminy.dokedy(denSlovne(t.do, { kod: jazyk }))}` : t[jazyk].nazov
}

// ─────────── navrhované úlohy ───────────

export interface UlohaSkoly {
  readonly id: string
  readonly krajina?: KrajinaSkoly
  readonly od: Datum
  readonly do: Datum
  /** Deň, na ktorý sa pripomienka navrhne. */
  readonly den: Datum
  readonly sk: string
  readonly cs: string
}
export const ULOHY = ulohy.ulohy as readonly UlohaSkoly[]

/** Navrhnutý deň; keď už bol, najbližší pracovný deň od zajtra, najneskôr posledný deň, kedy má úloha zmysel. */
export function denUlohy(u: UlohaSkoly, dnes: Datum): Datum {
  if (u.den > dnes) return u.den
  let d = posun(dnes, 1)
  while ([0, 6].includes(new Date(Date.parse(d)).getUTCDay())) d = posun(d, 1)
  return d < u.do ? d : u.do > dnes ? u.do : dnes
}

/** Medzery na zalomenie dopĺňajú texty; na zhode názvov nemajú čo meniť. */
const rovnake = (a: string, b: string): boolean => normalizuj(a) === normalizuj(b)
/**
 * Pripomienka, ktorá z návrhu alebo termínu vznikla. Nič zvláštne sa pri nej neukladá, spozná sa podľa názvu
 * a školského roka; kto ju premenuje alebo zmaže, tomu sa návrh ponúkne znova.
 */
export const prevzata = (nazvy: readonly string[], pripomienky: readonly Pripomienka[]): Pripomienka | undefined =>
  pripomienky.find((p) => p.termin.datum >= ROK.od && p.termin.datum <= posun(ROK.do, 31) && nazvy.some((n) => rovnake(n, p.nazov)))

/** Čo má v tomto čase zmysel a človek si to ešte neprevzal ani neskryl. */
export const navrhyUloh = (dnes: Datum, krajina: KrajinaSkoly, pripomienky: readonly Pripomienka[], skryte: readonly string[]): readonly UlohaSkoly[] =>
  platiRok(dnes) ? ULOHY.filter((u) => u.od <= dnes && dnes <= u.do && (u.krajina ?? krajina) === krajina && !skryte.includes(u.id) && !prevzata(JAZYKY.map((j) => u[j]), pripomienky)) : []

export const nazvyTerminu = (t: TerminSkoly, texty: Pick<TextyUcitela, 'terminy'>): readonly string[] => JAZYKY.map((j) => menoPripomienky(t, j, texty))

// ─────────── školské udalosti ───────────

export const DRUHY_UDALOSTI = ['porada', 'rada', 'rodicia', 'akcia', 'dozor'] as const
export type DruhUdalosti = (typeof DRUHY_UDALOSTI)[number]
/** Bez diakritiky. Pedagogická rada je pred poradou: „pedagogická porada“ patrí k nej. */
const SLOVA: readonly (readonly [DruhUdalosti, RegExp])[] = [
  ['rada', /\bpedagogick\w* (?:po)?rad|\bpedrad|\b(?:klasifikacn|hodnotiac|hodnotic)\w* porad/],
  ['rodicia', /\brodicovsk|\btridni\w* schuz|\btriednick\w* schodz/],
  ['dozor', /\bdozor/],
  ['akcia', /\b(?:skolsk|skolni)\w* (?:akci|akce|vylet|slavnost)|\bkoncorocn\w* vylet|\bexkurzi|\bbes[ie]+dk|\blyziarsk|\blyzarsk|\bskol\w* v prirode/],
  ['porada', /\bporad(?:a|y|u|e|ou)\b|\bpredmetov\w* komisi/],
]
/** Druh školskej udalosti podľa názvu pripomienky, tak ako druh termínu v Pripomienkach; v dátach nič navyše nie je. */
export const druhUdalosti = (nazov: string): DruhUdalosti | undefined => SLOVA.find(([, re]) => re.test(normalizuj(nazov)))?.[0]

// ─────────── odkazy ───────────

export const OBLASTI_ODKAZOV = ['zakony', 'osnovy', 'hodina', 'skusky', 'podpora', 'obcan', 'financie', 'digitalne', 'jazyky', 'rozvoj'] as const
export type OblastOdkazu = (typeof OBLASTI_ODKAZOV)[number]
export interface OdkazSkoly {
  readonly id: string
  readonly nazov: string
  readonly url: string
  readonly krajina: KrajinaSkoly | 'INE'
  readonly jazyk: 'sk' | 'cs' | 'en' | 'de' | 'fr'
  /** `oficialne`, alebo značka otvorenej licencie. */
  readonly preco: string
  readonly oblasti: readonly OblastOdkazu[]
  readonly sk: string
  readonly cs: string
}
export const ODKAZY = odkazy as { readonly overene: Datum; readonly odkazy: readonly OdkazSkoly[] }

/** Zhoda v názve je pred zhodou v opise, potom odkazy z krajiny školy; ostatné poradie je zo súboru. */
export function najdiOdkazy(hladane: string, oblast: OblastOdkazu | undefined, krajina: KrajinaSkoly, jazyk: JazykUdajov, t: TextyUcitela['odkazy']): readonly OdkazSkoly[] {
  const vaha = (o: OdkazSkoly) => (obsahuje(o.nazov, hladane) ? 0 : 3) + (o.krajina === krajina ? 0 : o.krajina === 'INE' ? 2 : 1)
  return ODKAZY.odkazy
    .filter((o) => (oblast === undefined || o.oblasti.includes(oblast)) && obsahuje([o.nazov, o[jazyk], kdeVedie(o.url), t.jazyky[o.jazyk], ...o.oblasti.map((x) => t.oblasti[x])].join(' '), hladane))
    .sort((a, b) => vaha(a) - vaha(b))
}
/** „minedu.sk“ */
export const kdeVedie = (url: string): string => new URL(url).host.replace(/^(?:www\d*|static)\./, '')
