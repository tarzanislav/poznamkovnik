// SPDX-License-Identifier: MPL-2.0
// Čo rozpoznanie z fotky pri receptoch bežne pomýli. Opraví sa len to, čo inak nedáva zmysel („11 vody“ je „1 l vody“);
// kde je možností viac, ostane otáznik a doplní ho človek podľa fotky.

import { mieraNaZaciatku } from '../jednotky'
import { jeNadpisPostupu } from '../text-receptu'

/**
 * Výstup rozpoznania: riadky so stĺpcami oddelenými tabulátorom. Druh 4 je riadok textu s jeho miestom na fotke, druh 5 slovo
 * v ňom. Okraj papiera a vzor stola sa prečítajú ako vysoké úzke „riadky“, text taký nikdy nie je.
 */
export function riadkyZTabulky(tabulka: string): readonly string[] {
  const v: { slova: string[]; readonly hore: number; readonly sirka: number; readonly vyska: number }[] = []
  for (const r of tabulka.split('\n')) {
    const [druh, , , , , , , hore, sirka, vyska, , slovo] = r.split('\t')
    if (druh === '4') v.push({ slova: [], hore: Number(hore), sirka: Number(sirka), vyska: Number(vyska) })
    else if (druh === '5' && slovo?.trim()) v.at(-1)?.slova.push(slovo.trim())
  }
  const bezna = v.map((r) => r.vyska).sort((x, y) => x - y)[v.length >> 1] ?? 0
  const riadky = v.map((r) => ({ ...r, text: r.slova.join(' ') })).filter((r) => r.text !== '' && (r.sirka >= r.vyska || (r.text.length < 3 && r.vyska < 3 * bezna)))
  // Názov nad dvoma stĺpcami sa niekedy prečíta až po prvom z nich; väčší text úplne hore patrí na začiatok.
  const najvyssi = riadky.reduce((n, r, i) => (r.hore < riadky[n]!.hore ? i : n), 0)
  if (najvyssi > 0 && riadky[najvyssi]!.vyska > 1.25 * bezna) riadky.unshift(...riadky.splice(najvyssi, 1))
  return riadky.map((r) => r.text)
}

const CISLO = String.raw`\d+(?:[.,]\d+)?`
const TEKUTINA = String.raw`(?=(?:\p{L}+\s)?(?:vod|mliek|mlék|vývar|smotan|smetan|olej|vín|cmar|podmásl|bujón|kefír|mušt|piv))`
/** Pri celom čísle od päť by slovo malo iný tvar („5 lyžičiek“), takže „14 lyžičky“ je štvrť lyžičky. */
const CAST_MIERY = String.raw`(?=(?:lyži[cč]ky|lyžice|lži[cč]ky|lžíce|hrnčeka|hrnku|pohára|šálky|sklenice|litra|litru|kila)(?!\p{L}))`
const ZLOMKY: Readonly<Record<string, string>> = { 12: '½', 14: '¼', 34: '¾', 13: '⅓', 23: '⅔', 2: '½', 4: '¼' }

const jeMiera = (text: string): boolean => mieraNaZaciatku(text, true)?.jednotka !== undefined
/** Zamení len vtedy, keď za nájdeným miestom ide miera. */
const predMierou = (r: string, vzor: RegExp, cim: (...cast: string[]) => string): string => r.replace(vzor, (cele: string, ...x: unknown[]) => (jeMiera(r.slice(cele.length)) ? cim(...(x as string[])) : cele))

function opravZnaky(r: string): string {
  return r
    // O a l v čísle: „5OO g“, „l00 g“, „1/2“.
    .replace(/(?<![\p{L}\d])[lI|](?=[\dOo]+(?!\p{L})|\/\d)/gu, '1')
    .replace(/(?<![\p{L}\d])\d[\dOo]*[Oo][\dOo]*(?![\p{L}\d])/gu, (c) => c.replace(/[Oo]/g, '0'))
    .replace(/(?<!\p{L})S(?=\d)/gu, '5')
    // Miery za číslom.
    .replace(/(?<=\d\s?)(?:mi|m1|mI|m\||rnl)(?![\p{L}\d])/gu, 'ml')
    .replace(/(?<=\d\s?d?)(?:k9|kq)(?![\p{L}\d])/gu, 'kg')
    .replace(/(?<=\d\s?)q(?![\p{L}\d])/gu, 'g')
    .replace(/(?<=\d\s?)([PČ])[1lI|](?![\p{L}\d])/gu, '$1L')
    .replace(/(?<!\p{L})[1I|](?=y[žz]i[cč]|ži[cč]|žíc)/gu, 'l')
    .replace(/(?<!\p{L})l(y?)z(?=\.)/gu, 'l$1ž')
    // Stupne: slovník rozpoznania ich znak nepozná.
    .replace(/(\d{2,3})\s?[“”„"'’*°º^]{1,2}\s?[CČ](?!\p{L})/gu, '$1 °C')
    .replace(/(?<!\d)(\d{2}0)[09]?\s?C(?!\p{L})/gu, '$1 °C')
    .replace(/(?<!\d)(\d{2,3}) C(?!\p{L})/gu, '$1 °C')
}

/** Začiatok riadku, kde v recepte býva množstvo. */
function opravMnozstvo(riadok: string): string {
  let r = riadok
    // Odrážka sa prečíta ako hocijaký znak alebo malé e, o, c: „= 2 cibule“, „e« 1 lyžica“, „+1,5 l“. Lomka a percento sú
    // zvyšok zlomku, tie nie.
    .replace(/^(?:[eoc]\s+|[eoc]?[^\p{L}\p{N}\s(|/\\%‰]+\s*)(?=[\d½¼¾]|[lI|]\s)/u, '')
    .replace(/^[^\p{L}\p{N}\s(|/\\%‰]+\s+(?=\p{L})/u, (c) => (/^(?!štip|špet|hrs[tť])/iu.test(riadok.slice(c.length)) && jeMiera(riadok.slice(c.length)) ? c : ''))
    // „150.9 cukru“, „150 9 cukru“, „1509 cukru“: deviatka je g.
    .replace(/^(\d{2,3})[. ]?9\s+(?=\p{Ll})/u, (cele, cislo: string) => (cele.trim().length > 3 && !jeMiera(riadok.slice(cele.length)) ? `${cislo} g ` : cele))
  // „l vejce“, „| cibuľa“; veta sa tak nezačína.
  if (!/[.!?]$/.test(r)) r = r.replace(/^[lI|!]\s+(?=\p{Ll})/u, (c) => (new RegExp(`^${TEKUTINA}`, 'u').test(r.slice(c.length)) ? c : '1 '))
  r = predMierou(r, /^S\s/u, () => '5 ')
  // Zvislá čiara alebo zátvorka za číslom je l, okrem „1] kg“.
  r = predMierou(r, new RegExp(String.raw`^(${CISLO})\s?[|\]\[!]\s?`, 'u'), (c) => `${c} `)
  r = r.replace(new RegExp(String.raw`^(${CISLO})\s?[|\]\[!]\s?(?=\p{L})`, 'u'), '$1 l ')
  // „11 vody“, „1.51 vody“, „31 vody“: posledná jednotka je l.
  r = r.replace(new RegExp(String.raw`^(\d*[.,]?\d)[1lI]\s*${TEKUTINA}`, 'u'), '$1 l ')
  // Zlomok, ktorý slovník nepozná. Keď sa dá určiť, doplní sa, inak ostane otáznik.
  r = r.replace(new RegExp(String.raw`^(12|14|34|13|23)\s+${CAST_MIERY}`, 'iu'), (_, c: string) => `${ZLOMKY[c]} `)
  if (new RegExp(String.raw`^\d+\s+${CAST_MIERY}`, 'iu').test(r) && Number.parseInt(r) > 4) r = r.replace(/^\d+/, '?')
  r = predMierou(r, /^[YV¥]([24])\s+/u, (c) => `${ZLOMKY[c]} `)
  return predMierou(r, /^(?:[%‰/\\]+\d|\d?\s?[%‰/\\]+|[^\p{L}\p{N}\s(-]+)\s*/u, () => '? ')
}

/** Surovina zalomená na strane: otvorená zátvorka alebo spojka a predložka na konci riadku. */
const pokracuje = (r: string): boolean => r.lastIndexOf('(') > r.lastIndexOf(')') || /(?:,|\s(?:a|alebo|nebo|na|do|z|zo|ze|s|so|se|v|vo|ve|k|ke|po|bez))$/u.test(r)

const konciVetu = (r: string): boolean => /[.!?:…]["“”)]?$/u.test(r)

/** Riadky z fotky → text, aký by človek skopíroval: opravené znaky, pokope vety zalomené na strane, bez čísla strany. */
export function opravText(precitane: readonly string[]): string {
  const riadky = precitane.filter((r) => /[\p{L}\d]/u.test(r))
  const cisloStrany = (r: string | undefined): boolean => r !== undefined && /^[^\p{L}\d]*(?:\d{1,3}|\p{L})[^\p{L}\d]*$/u.test(r)
  while (cisloStrany(riadky[0])) riadky.shift()
  while (cisloStrany(riadky.at(-1))) riadky.pop()

  const v: string[] = []
  let vPostupe = false
  for (const text of riadky) {
    const r = opravZnaky(text.replace(/\s+/g, ' ').trim())
    const pred = v.at(-1)
    if (jeNadpisPostupu(r)) {
      vPostupe = true
      v.push('', r)
      continue
    }
    if (pred && /\p{Ll}[-–]$/u.test(pred) && /^\p{Ll}/u.test(r)) v[v.length - 1] = pred.slice(0, -1) + r
    // Veta pokračuje na ďalšom riadku. Suroviny bodku nemajú, tam rozhodne len dĺžka riadku a malé písmeno.
    else if (pred && !konciVetu(pred) && (vPostupe ? !/^\d{1,2}[.)]\s/.test(r) : /^\p{Ll}/u.test(r) && (/^\p{Lu}.{34}/u.test(pred) || pokracuje(pred)))) v[v.length - 1] = `${pred} ${r}`
    else v.push(vPostupe ? r : opravMnozstvo(r))
  }
  return v.join('\n').trim()
}
