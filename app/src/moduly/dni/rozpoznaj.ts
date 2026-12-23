// SPDX-License-Identifier: MPL-2.0
// Zápis jedným riadkom: „Katka, sestra, 12. 3. 1985“ → meno, vzťah, deň a rok. Len v zariadení, nič sa neposiela.
//
// Rovnaká zásada ako pri pripomienkach (vlastník 23. 12. 2026): na nič sa nepýta. Čo sa rozpoznalo, svieti na štítku skôr,
// než sa uloží, a ťuknutím sa dá zmeniť.

import { type DenVRoku, jeDenVRoku, type Mena, type Prilezitost, type Suma } from '@poznamkovnik/jadro'
import { velkeZaciatocne } from '../../lib/text'
import type { Jazyk } from '../../texty/jazyky'
import { SLOVA } from '../pripomienky/pravidla'
import { holyText } from '../pripomienky/rozpoznaj'
import { SLOVA_DNI } from './slova'

export interface RozpoznanyClovek {
  readonly co: 'clovek'
  readonly meno: string
  readonly priezvisko?: string
  readonly vztah?: string
  readonly narodeniny?: DenVRoku
  readonly rok?: number
  /** „Eva meniny 24. 12.“: deň je deň menín, nie narodenín. */
  readonly meniny?: DenVRoku
}
export interface RozpoznanyDen {
  readonly co: 'den'
  readonly druh: Prilezitost['druh']
  readonly nazov: string
  readonly den?: DenVRoku
  readonly rok?: number
}

export interface OkolieZapisu {
  readonly jazyk: Jazyk
  readonly dnes: Date
  /** „3/12“ je v Spojených štátoch 12. marca. */
  readonly mesiacPrvy?: boolean
  /** Je to krstné meno? Podľa kalendára menín; kde ho niet, rozhodne veľké písmeno. */
  readonly jeMeno?: (slovo: string) => boolean
}

// ─────────── dátum ───────────

interface NajdenyDatum {
  readonly od: number
  readonly po: number
  readonly den?: DenVRoku
  readonly rok?: number
}

const dve = (n: number): string => String(n).padStart(2, '0')
const denZ = (den: number, mesiac: number): DenVRoku | undefined => {
  const d = `${dve(mesiac)}-${dve(den)}`
  return jeDenVRoku(d) ? d : undefined
}
/** „85“ je 1985, „12“ je 2012: narodiť sa dá len v minulosti. */
function rokZ(text: string | undefined, dnes: Date): number | undefined {
  if (text === undefined) return undefined
  const [n, teraz] = [Number(text), dnes.getFullYear()]
  const rok = text.length === 2 ? n + (n > teraz % 100 ? 1900 : 2000) : n
  return rok >= 1900 && rok <= teraz ? rok : undefined
}

const PRED = String.raw`(?<![\p{L}\p{N}])`
const PO = String.raw`(?![\p{L}\p{N}])`
const ROK = String.raw`(\d{4}|'?\d{2})`

function najdiDatum(holy: string, { jazyk, dnes, mesiacPrvy = false }: OkolieZapisu): NajdenyDatum | undefined {
  const mesiace = SLOVA[jazyk].mesiace.map((m) => m.replace(/\(\?!.*?\)/gu, ''))
  const mesiacom = `(${mesiace.join('|')})`
  const cislo = (slovo: string): number => mesiace.findIndex((m) => new RegExp(`^(?:${m})$`, 'u').test(slovo)) + 1
  type Citaj = (c: readonly (string | undefined)[]) => { readonly den: DenVRoku | undefined; readonly rok: string | undefined }
  const vzory: readonly (readonly [string, Citaj])[] = [
    [String.raw`(\d{4})-(\d{1,2})-(\d{1,2})`, ([r, m, d]) => ({ den: denZ(Number(d), Number(m)), rok: r })],
    [String.raw`(\d{1,2})\s?\.\s?(\d{1,2})(?:\s?\.\s?${ROK}?|\s${ROK})?`, ([d, m, r, r2]) => ({ den: denZ(Number(d), Number(m)), rok: r ?? r2 })],
    [String.raw`(\d{1,2})\s?/\s?(\d{1,2})(?:\s?/\s?${ROK})?`, ([a, b, r]) => ({ den: mesiacPrvy ? (denZ(Number(b), Number(a)) ?? denZ(Number(a), Number(b))) : (denZ(Number(a), Number(b)) ?? denZ(Number(b), Number(a))), rok: r })],
    [String.raw`(\d{1,2})(?:\.|st|nd|rd|th)?\s?${mesiacom}\.?(?:,?\s${ROK})?`, ([d, m, r]) => ({ den: denZ(Number(d), cislo(m!)), rok: r })],
    [String.raw`${mesiacom}\.?\s(\d{1,2})(?:st|nd|rd|th)?(?:,?\s${ROK})?`, ([m, d, r]) => ({ den: denZ(Number(d), cislo(m!)), rok: r })],
    // Len rok: „Katka, 1985“.
    [String.raw`((?:19|20)\d{2})`, ([r]) => ({ den: undefined, rok: r })],
  ]
  for (const [vzor, citaj] of vzory) {
    const m = new RegExp(`${PRED}(?:${vzor})${PO}`, 'u').exec(holy)
    if (!m) continue
    const { den, rok } = citaj(m.slice(1))
    const r = rokZ(rok?.replace("'", ''), dnes)
    // Neexistujúci deň ani rok z budúcnosti sa neberú; ostanú v texte, kde ich človek uvidí.
    if ((den === undefined && r === undefined) || (rok !== undefined && r === undefined)) continue
    return { od: m.index, po: m.index + m[0].length, ...(den === undefined ? {} : { den }), ...(r === undefined ? {} : { rok: r }) }
  }
  return undefined
}

// ─────────── slová ───────────

/** Vystrihne z textu všetky výskyty vzoru. Vzor sa hľadá v texte bez diakritiky. */
function bez(text: string, vzor: string): { readonly text: string; readonly bolo: boolean } {
  const { holy, miesta } = holyText(text)
  const najdene = [...holy.matchAll(new RegExp(`(?<![\\p{L}\\p{N}])(?:${vzor})(?![\\p{L}\\p{N}])`, 'gu'))]
  let v = text
  for (const m of najdene.reverse()) v = `${v.slice(0, miesta[m.index])} ${v.slice(miesta[m.index + m[0].length])}`
  return { text: v, bolo: najdene.length > 0 }
}
const je = (text: string, vzor: string): boolean => bez(text, vzor).bolo
const upratane = (t: string): string => t.replace(/\s+/g, ' ').replace(/^[\s,;:.–—-]+|[\s,;:–—(-]+$/g, '')
const jeSlovo = (slovo: string, zoznam: string): boolean => new RegExp(`^(?:${zoznam})$`, 'u').test(holyText(slovo).holy)
const zacinaVelkym = (slovo: string): boolean => /^\p{Lu}/u.test(slovo)

/** Časti mena; priezvisko sa oddelí, len keď je zrejmé, inak ostane pri mene. */
function rozdelMeno(cele: string, s: { readonly oslovenia: string }, jeMeno: OkolieZapisu['jeMeno']): Pick<RozpoznanyClovek, 'meno' | 'priezvisko'> {
  const slova = cele.split(' ')
  const [prve = '', druhe = ''] = slova
  if (slova.length !== 2 || jeSlovo(prve, s.oslovenia) || jeSlovo(druhe, s.oslovenia) || jeMeno?.(druhe) === true) return { meno: velkeZaciatocne(cele) }
  // „katka nováková“ napísané v rýchlosti malými je tiež meno a priezvisko.
  if (!zacinaVelkym(druhe) && jeMeno?.(prve) !== true) return { meno: velkeZaciatocne(cele) }
  return { meno: velkeZaciatocne(prve), priezvisko: velkeZaciatocne(druhe) }
}

export function rozpoznajRiadok(text: string, okolie: OkolieZapisu): RozpoznanyClovek | RozpoznanyDen {
  const s = SLOVA_DNI[okolie.jazyk]
  const { holy, miesta } = holyText(text)
  const datum = najdiDatum(holy, okolie)
  // Kde bol dátum, tam sa jedna časť končí a druhá začína.
  const ostatok = datum ? `${text.slice(0, miesta[datum.od])},${text.slice(miesta[datum.po])}` : text
  const spolocne = { ...(datum?.den === undefined ? {} : { den: datum.den }), ...(datum?.rok === undefined ? {} : { rok: datum.rok }) }

  const pamiatka = je(ostatok, s.pamiatka)
  if (pamiatka || je(ostatok, s.vyrocie)) {
    const nazov = upratane((pamiatka ? bez(ostatok, s.umrtie).text : ostatok).replace(/\s*,[\s,]*/g, ', '))
    return { co: 'den', druh: pamiatka ? 'pamiatka' : 'vyrocie', nazov: velkeZaciatocne(nazov), ...spolocne }
  }

  const { text: bezMenin, bolo: meniny } = bez(ostatok, s.meniny)
  const casti = bez(bezMenin, s.narodenie).text.split(/[,;()]|\s[–—-]\s/u).map(upratane).filter(Boolean)
  let [cele = '', ...dalsie] = casti
  const slova = cele.split(' ')
  const vztahu = slova.findIndex((x) => jeSlovo(x, s.vztahy))
  if (slova.length > 1 && !jeSlovo(slova[0]!, s.oslovenia)) {
    if (vztahu === 0) [cele, dalsie] = [slova.slice(1).join(' '), [slova[0]!, ...dalsie]]
    else if (vztahu > 0) [cele, dalsie] = [slova.slice(0, vztahu).join(' '), [slova.slice(vztahu).join(' '), ...dalsie]]
  }
  const { den, rok } = spolocne
  return {
    co: 'clovek',
    ...rozdelMeno(cele, s, okolie.jeMeno),
    ...(dalsie.length > 0 ? { vztah: dalsie.join(', ') } : {}),
    ...(meniny ? (den === undefined ? {} : { meniny: den }) : { ...(den === undefined ? {} : { narodeniny: den }), ...(rok === undefined ? {} : { rok }) }),
  }
}

// ─────────── darček ───────────

const CISLO = String.raw`(\d{1,6}(?:[ \u00a0]\d{3})*(?:[.,]\d{1,2})?)`
const CENA = new RegExp(String.raw`(?:(€)\s?${CISLO}|${CISLO}\s?(€|eur\p{L}*|kč|kc|czk|korun\p{L}*|крон\p{L}*|евро))(?![\p{L}\p{N}])`, 'iu')

/** „12,50“ → 1250; `undefined`, keď to nie je suma. */
export function sumaZTextu(text: string): Suma | undefined {
  const cisty = text.replace(/[\s\u00a0]/g, '').replace(',', '.')
  if (!/^\d{1,7}(?:\.\d{1,2})?$/.test(cisty)) return undefined
  return Math.round(Number(cisty) * 100)
}

/** „teplé papuče 25 €“ → názov a cena. */
export function rozpoznajDarcek(text: string): { readonly nazov: string; readonly cena?: Suma; readonly mena?: Mena } {
  const m = CENA.exec(text)
  const cena = m && sumaZTextu(m[2] ?? m[3] ?? '')
  if (!m || cena === undefined || cena === null) return { nazov: velkeZaciatocne(upratane(text)) }
  const nazov = upratane(`${text.slice(0, m.index)} ${text.slice(m.index + m[0].length)}`)
  if (!nazov) return { nazov: velkeZaciatocne(upratane(text)) }
  return { nazov: velkeZaciatocne(nazov), cena, mena: /€|eu|ев/iu.test(m[1] ?? m[4]!) ? 'EUR' : 'CZK' }
}
