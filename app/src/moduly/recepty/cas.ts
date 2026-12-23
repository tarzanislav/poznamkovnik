// SPDX-License-Identifier: MPL-2.0
// Čas v texte kroku: „peč 45 minút“, „pol hodiny“, „1 h 20 min“. Rozumie všetkým piatim jazykom naraz.

import { CISLO, hodnotaCisla } from './jednotky'

export interface UsekKroku {
  readonly text: string
  /** Pri čase dĺžka v sekundách; pri rozsahu „10 – 15 minút“ kratšia, lebo vtedy sa treba ísť pozrieť. */
  readonly sekund?: number
}

const HODINA = String.raw`(?:hodín|hodiny|hodinu|hodina|hodinky|hodinku|hodin|hod\.?|hrs?\.?|hours?|h|std\.?|stunden?|часов|часа|час|ч\.?)`
const MINUTA = String.raw`(?:minút(?:y|u|a|ky|ach|ami)?|minutes?|minuten?|minut(?:y|u|a|ky|ách|ami)?|mins?\.?|минут(?:ы|у|а)?|мин\.?)`
const SEKUNDA = String.raw`(?:sekúnd(?:y|u|a)?|sekund(?:y|u|a|en|e)?|seconds?|secs?\.?|sek\.?|секунд(?:ы|у|а)?|сек\.?)`

/** Slová namiesto čísla, v hodinách. Od najdlhšieho, lebo „hodinu a pol“ sa začína slovom „hodinu“. */
const SLOVOM: readonly (readonly [string, number])[] = [
  // a pol
  [String.raw`(?:jednu\s+)?hodinu\s+a\s+(?:pol|půl)|jeden?a?\s+a\s+(?:pol|půl)\s+hodiny|pol\s?druhej?\s+hodiny|půl\s?druh[éa]\s+hodiny|an?\s+hour\s+and\s+a\s+half|one\s+and\s+a\s+half\s+hours?|anderthalb\s+stunden|eineinhalb\s+stunden|полтора\s+часа|час\s+с\s+половиной`, 1.5],
  [String.raw`(?:dve|dvě)\s+a\s+(?:pol|půl)\s+hodiny|two\s+and\s+a\s+half\s+hours|zweieinhalb\s+stunden|два\s+с\s+половиной\s+часа`, 2.5],
  [String.raw`tri\s?štvrte\s+hodiny|tri\s?štvrtehodin[ayku]+|tři\s?čtvrtě\s+hodiny|three\s+quarters\s+of\s+an\s+hour|(?:eine\s+)?drei\s?viertel\s?stunde|три\s+четверти\s+часа`, 0.75],
  [String.raw`štvrť\s?hodin[ayku]+|čtvrt\s?hodin[ayku]+|(?:a\s+)?quarter\s+of\s+an\s+hour|(?:eine\s+)?viertel\s?stunde|четверть\s+часа`, 0.25],
  [String.raw`pol\s?hodin[ayku]+|půl\s?hodin[ayku]+|half\s+an\s+hour|(?:eine\s+)?halbe\s+stunde|полчаса|пол\s+часа`, 0.5],
  [String.raw`(?:jednu\s+)?hodin(?:u|ku)|(?:an|one)\s+hour|eine\s+stunde|(?:один\s+)?час`, 1],
  [String.raw`(?:dve|dvě)\s+hodin[yk]+|two\s+hours|zwei\s+stunden|два\s+часа`, 2],
  [String.raw`(?:tri|tři)\s+hodin[yk]+|three\s+hours|drei\s+stunden|три\s+часа`, 3],
]
/** To isté v minútach. */
const SLOVOM_MINUTY: readonly (readonly [string, number])[] = [
  [String.raw`(?:jednu\s+)?min[úu]t(?:u|ku)|(?:a|one)\s+minute|eine\s+minute|(?:одну\s+)?минуту`, 1],
  [String.raw`(?:dve|dvě)\s+min[úu]ty|two\s+minutes|zwei\s+minuten|две\s+минуты`, 2],
  [String.raw`(?:tri|tři)\s+min[úu]ty|three\s+minutes|drei\s+minuten|три\s+минуты`, 3],
  [String.raw`päť\s+minút|pět\s+minut|five\s+minutes|fünf\s+minuten|пять\s+минут`, 5],
  [String.raw`desať\s+minút|deset\s+minut|ten\s+minutes|zehn\s+minuten|десять\s+минут`, 10],
]

const ROZSAH = String.raw`(${CISLO})(?:\s?(?:[-–—]|až|az|to|or|bis|oder|alebo|nebo|до|или)\s?${CISLO})?`
const medzery = String.raw`[\s\u00a0]*`
/** Zloženie: hodiny s minútami, hodiny, minúty, sekundy, slovom. Každá vetva má vlastnú skupinu. */
const CISELNE = [
  String.raw`(?<h1>${CISLO})${medzery}${HODINA}${medzery}(?:a|and|und|и)?${medzery}(?<m1>\d{1,2})${medzery}${MINUTA}`,
  String.raw`(?<h3>\d{1,2})${medzery}(?:a${medzery}(?:pol|půl)|and${medzery}a${medzery}half|с${medzery}половиной)${medzery}${HODINA}`,
  String.raw`(?<h2>${ROZSAH.replace('(', '(?:')})${medzery}[- ]?${HODINA}`,
  String.raw`(?<m2>${ROZSAH.replace('(', '(?:')})${medzery}[- ]?${MINUTA}`,
  String.raw`(?<s2>${ROZSAH.replace('(', '(?:')})${medzery}[- ]?${SEKUNDA}`,
]
const slovom = [...SLOVOM.map(([v, n]) => [v, n * 3600] as const), ...SLOVOM_MINUTY.map(([v, n]) => [v, n * 60] as const)]
const CELE = new RegExp(String.raw`(?<![\p{L}\p{N}.,/])(?:${[...CISELNE, ...slovom.map(([v], i) => `(?<w${i}>${v.replaceAll(String.raw`\s?`, medzery).replaceAll(String.raw`\s+`, String.raw`[\s\u00a0]+`)})`)].join('|')})(?![\p{L}\p{N}])`, 'giu')
const PRVE_CISLO = new RegExp(CISLO, 'u')
const prve = (t: string): number => hodnotaCisla(PRVE_CISLO.exec(t)![0])

/** Dlhšie než deň sa v kuchyni nestopuje a „o 12 hodín“ býva hodina na hodinách. */
const NAJVIAC = 24 * 3600
/** „o 12 hodín“, „od 8 hodín“, „по 5 часам“: hodina na hodinách, nie dĺžka. */
const HODINA_NA_HODINACH = /(?<!\p{L})(?:o|od|v|at|um|ab|в|с|к)[\s\u00a0]$/iu

/** Text kroku po kúskoch; spojené dajú presne pôvodný text. */
export function useky(text: string): readonly UsekKroku[] {
  const v: UsekKroku[] = []
  let kde = 0
  for (const m of text.matchAll(CELE)) {
    const g = m.groups!
    const sekund = g['h1'] ? hodnotaCisla(g['h1']) * 3600 + Number(g['m1']) * 60 : g['h3'] ? (Number(g['h3']) + 0.5) * 3600 : g['h2'] ? prve(g['h2']) * 3600 : g['m2'] ? prve(g['m2']) * 60 : g['s2'] ? prve(g['s2']) : slovom.find((_, i) => g[`w${i}`])![1]
    if (!(sekund >= 1) || sekund > NAJVIAC || (g['h2'] && HODINA_NA_HODINACH.test(text.slice(0, m.index)))) continue
    if (m.index > kde) v.push({ text: text.slice(kde, m.index) })
    v.push({ text: m[0], sekund: Math.round(sekund) })
    kde = m.index + m[0].length
  }
  if (kde < text.length) v.push({ text: text.slice(kde) })
  return v
}

/** „45:00“, od hodiny „1:20:00“. */
export function odpocet(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000))
  const dva = (n: number) => String(n).padStart(2, '0')
  const h = Math.floor(s / 3600)
  return `${h ? `${h}:${dva(Math.floor((s % 3600) / 60))}` : Math.floor(s / 60)}:${dva(s % 60)}`
}

/** Čas prípravy: „45 min“, „2 h 10 min“. */
export const dlzka = (minut: number): string => [minut >= 60 && `${Math.floor(minut / 60)}\u00a0h`, minut % 60 > 0 && `${minut % 60}\u00a0min`].filter(Boolean).join(' ')
