// SPDX-License-Identifier: MPL-2.0
// Nákupný zoznam bez obrazovky: rozbor napísaného, množstvá, triedenie, spájanie rovnakých vecí, návrhy.

import type { Jednotka, NovaPolozka, PamatPolozky, Polozka, Triedenie, ZmenaPolozky } from '@poznamkovnik/jadro'
import { normalizuj, velkeZaciatocne } from '../../lib/text'
import type { Jazyk } from '../../lib/vzhlad.svelte'
import { najdiHeslo, navrhyZoSlovnika, ODDELENIA, oddeleniePodlaNazvu, type Oddelenie } from './slovnik'

export const JEDNOTKY: readonly Jednotka[] = ['ks', 'kg', 'g', 'l', 'ml', 'bal']

// ─────────── rozbor napísaného ───────────

/** Napísaná jednotka → jednotka v dátach a násobok (20 dkg = 200 g). */
const ZAPISY: Readonly<Record<string, readonly [Jednotka, number]>> = {
  ks: ['ks', 1], kus: ['ks', 1], kusy: ['ks', 1], kusov: ['ks', 1], kusu: ['ks', 1], krat: ['ks', 1], x: ['ks', 1], '×': ['ks', 1],
  kg: ['kg', 1], kilo: ['kg', 1], kila: ['kg', 1], kil: ['kg', 1],
  g: ['g', 1], gram: ['g', 1], gramov: ['g', 1], gramu: ['g', 1], dkg: ['g', 10], dag: ['g', 10], deka: ['g', 10],
  l: ['l', 1], liter: ['l', 1], litre: ['l', 1], litrov: ['l', 1], litr: ['l', 1], litry: ['l', 1], litru: ['l', 1],
  ml: ['ml', 1], dl: ['ml', 100], deci: ['ml', 100], cl: ['ml', 10],
  bal: ['bal', 1], balik: ['bal', 1], baliky: ['bal', 1], balikov: ['bal', 1], balicek: ['bal', 1], balicky: ['bal', 1], balickov: ['bal', 1],
  balenie: ['bal', 1], balenia: ['bal', 1], baleni: ['bal', 1], balicku: ['bal', 1],
}

const CISLO = String.raw`(\d{1,5}(?:[.,]\d{1,3})?)`
const JEDNOTKA = String.raw`([\p{L}×]{1,8})\.?`
const NA_KONCI = new RegExp(String.raw`^(.+?)[\s:–-]+(?:[x×]\s?)?${CISLO}(?:\s?${JEDNOTKA})?$`, 'iu')
const NA_ZACIATKU = new RegExp(String.raw`^${CISLO}\s?(?:${JEDNOTKA}\s+)?(\D.*)$`, 'iu')

const jednotka = (text: string | undefined) => (text ? ZAPISY[normalizuj(text)] : undefined)

function mnozstvo(cislo: string, nasobok = 1): string | undefined {
  const n = Number(cislo.replace(',', '.')) * nasobok
  return n > 0 ? String(Math.round(n * 1000) / 1000) : undefined
}

/** Jedna vec, napr. „mlieko 2 l“, „6 vajec“, „2x maslo“. Prázdny text vráti `undefined`. */
export function rozoberPolozku(text: string, jazyk: Jazyk = 'sk'): NovaPolozka | undefined {
  // Odrážka alebo štvorček z prilepeného zoznamu nie je súčasť názvu.
  const cisty = text
    .replace(/^[\s\-–•*·▪☐☑✓]+(?=\S)/u, '')
    .replace(/^\[[ x]?\]\s*/i, '')
    .replace(/\s+/g, ' ')
    .replace(/[\s.;,:]+$/, '')
    .trim()
  if (!/[\p{L}\p{N}]/u.test(cisty)) return undefined

  // „2x mlieko 1 l“: dva kusy, veľkosť jedného ostane ako poznámka.
  const [, kolkokrat, zaKrat = ''] = /^(\d{1,3})\s?[x×]\s+(.+)$/iu.exec(cisty) ?? []
  const velkost = kolkokrat ? NA_KONCI.exec(zaKrat) : null
  if (kolkokrat && velkost && jednotka(velkost[3])) {
    return { ...vysledok(velkost[1]!, String(Number(kolkokrat)), 'ks', jazyk), poznamka: `${velkost[2]} ${normalizuj(velkost[3]!)}` }
  }

  const koniec = NA_KONCI.exec(cisty)
  if (koniec) {
    const [, nazov = '', cislo = '', napisana] = koniec
    const j = jednotka(napisana)
    // „zošit 524“ alebo „mlieko 1,5 tučné“ je názov, nie množstvo.
    if (!napisana ? Number(cislo.replace(',', '.')) < 100 : j) {
      const kolko = mnozstvo(cislo, j?.[1])
      if (kolko) return vysledok(nazov, kolko, j?.[0], jazyk)
    }
  }
  const zaciatok = NA_ZACIATKU.exec(cisty)
  if (zaciatok) {
    const [, cislo = '', napisana, zvysok = ''] = zaciatok
    const j = jednotka(napisana)
    const kolko = mnozstvo(cislo, j?.[1])
    const nazov = napisana && !j ? `${napisana} ${zvysok}` : zvysok
    // „3-vrstvový papier“ a „100% džús“ sa číslom len začínajú.
    if (kolko && /^\p{L}/u.test(nazov) && /^[\d.,]+\s?[\p{L}×]/u.test(cisty)) {
      return vysledok(nazov, kolko, j?.[0], jazyk)
    }
  }
  return { nazov: velkeZaciatocne(cisty) }
}

function vysledok(nazov: string, kolko: string, j: Jednotka | undefined, jazyk: Jazyk): NovaPolozka {
  return { nazov: spravnyTvar(nazov.trim(), jazyk), mnozstvo: kolko, ...(j ? { jednotka: j } : {}) }
}

/** „6 vajec“ → Vajcia, „10 rožkov“ → Rožky. Iné slovo (krumple) ostane, ako ho človek napísal. */
function spravnyTvar(nazov: string, jazyk: Jazyk): string {
  const heslo = najdiHeslo(nazov)
  if (heslo) {
    const spravny = heslo[jazyk]
    const a = normalizuj(nazov)
    const b = normalizuj(spravny)
    if (a.split(' ').length === b.split(' ').length && a.slice(0, 3) === b.slice(0, 3)) return spravny
  }
  return velkeZaciatocne(nazov)
}

/** Viac vecí naraz: oddeľuje čiarka, bodkočiarka a nový riadok. Čiarka medzi číslicami je desatinná. */
export function rozober(text: string, jazyk: Jazyk = 'sk'): readonly NovaPolozka[] {
  return text
    .split(/\r?\n|;|,(?!\d)|(?<!\d),/)
    .map((cast) => rozoberPolozku(cast, jazyk))
    .filter((p): p is NovaPolozka => p !== undefined)
}

// ─────────── zobrazenie ───────────

/** „1.5“ + „l“ → „1,5 l“. Číslo bez jednotky má znak krát: „6×“. */
export function textMnozstva(p: Pick<Polozka, 'mnozstvo' | 'jednotka'>, jednotky: Readonly<Record<Jednotka, string>>): string {
  if (!p.mnozstvo) return ''
  const cislo = p.mnozstvo.replace('.', ',')
  return p.jednotka ? `${cislo} ${jednotky[p.jednotka] ?? p.jednotka}` : `${cislo}×`
}

/** Množstvo napísané rukou v úprave položky; nezmysel vráti `undefined`. */
export function citajMnozstvo(text: string): string | undefined {
  const holy = text.trim().replace(',', '.')
  return /^\d{1,6}(\.\d{1,3})?$/.test(holy) && Number(holy) > 0 ? String(Number(holy)) : undefined
}

// ─────────── oddelenia a triedenie ───────────

export function oddeleniePolozky(p: Pick<Polozka, 'nazov' | 'kategoria'>, pamat: ReadonlyMap<string, PamatPolozky> | undefined): string {
  return p.kategoria ?? pamat?.get(normalizuj(p.nazov))?.kategoria ?? oddeleniePodlaNazvu(p.nazov)
}

/** Vlastné poradie človeka; čo v ňom chýba (napr. nové oddelenie), sa doplní na bežné miesto na koniec. */
export function poradieOddeleni(vlastne: readonly string[] | undefined): readonly string[] {
  if (!vlastne?.length) return ODDELENIA
  const zname = vlastne.filter((id) => ODDELENIA.includes(id as Oddelenie))
  return [...zname, ...ODDELENIA.filter((id) => !zname.includes(id))]
}

export interface Skupina<T> {
  /** `undefined` pri zozname bez oddelení (abeceda, vlastné poradie). */
  readonly oddelenie: string | undefined
  readonly polozky: readonly T[]
}

export function zorad(
  polozky: readonly Polozka[],
  triedenie: Triedenie,
  poradie: readonly string[],
  pamat: ReadonlyMap<string, PamatPolozky> | undefined,
): { readonly kupit: readonly Skupina<Polozka>[]; readonly kupene: readonly Polozka[] } {
  const kupit = polozky.filter((p) => !p.odskrtnute)
  const kupene = polozky.filter((p) => p.odskrtnute).sort((a, b) => (b.odskrtnute_kedy ?? 0) - (a.odskrtnute_kedy ?? 0))
  if (triedenie === 'rucne') return { kupit: kupit.length ? [{ oddelenie: undefined, polozky: kupit }] : [], kupene }
  if (triedenie === 'abeceda') {
    const abeceda = [...kupit].sort((a, b) => a.nazov.localeCompare(b.nazov, 'sk'))
    return { kupit: abeceda.length ? [{ oddelenie: undefined, polozky: abeceda }] : [], kupene }
  }
  const skupiny = new Map<string, Polozka[]>()
  for (const p of kupit) {
    const id = oddeleniePolozky(p, pamat)
    const kam = poradie.includes(id) ? id : 'ostatne'
    skupiny.set(kam, [...(skupiny.get(kam) ?? []), p])
  }
  return { kupit: poradie.flatMap((id) => (skupiny.has(id) ? [{ oddelenie: id, polozky: skupiny.get(id)! }] : [])), kupene }
}

// ─────────── dvojníci zo súbežného pridania ───────────

/**
 * Keď dvaja ľudia bez internetu pridajú tú istú vec, po spojení sú na zozname dva úplne rovnaké záznamy.
 * Človek má vidieť jeden riadok, ktorý platí za oba. Samy sa nemažú, aby sa nikdy nestratilo, čo niekto
 * napísal; vec s iným množstvom alebo poznámkou ostáva zvlášť.
 */
export function spojDvojnikov(polozky: readonly Polozka[]): { readonly polozky: readonly Polozka[]; readonly dvojnici: ReadonlyMap<string, readonly string[]> } {
  const skupiny = new Map<string, Polozka[]>()
  for (const p of polozky) {
    const kluc = JSON.stringify([normalizuj(p.nazov), p.odskrtnute, p.mnozstvo ?? '', p.jednotka ?? '', p.poznamka ?? ''])
    skupiny.set(kluc, [...(skupiny.get(kluc) ?? []), p])
  }
  const dvojnici = new Map<string, readonly string[]>()
  const skryte = new Set<string>()
  for (const skupina of skupiny.values()) {
    if (skupina.length < 2) continue
    // Na každom zariadení ostane viditeľný ten istý, najstarší záznam.
    const [prvy, ...ostatne] = [...skupina].sort((a, b) => (a.id < b.id ? -1 : 1)).map((p) => p.id)
    dvojnici.set(prvy!, ostatne)
    ostatne.forEach((id) => skryte.add(id))
  }
  return { polozky: skryte.size === 0 ? polozky : polozky.filter((p) => !skryte.has(p.id)), dvojnici }
}

// ─────────── pridávanie bez dvojníkov ───────────

export interface PlanPridania {
  readonly nove: readonly NovaPolozka[]
  /** Vec na zozname už je: zmení sa množstvo alebo sa vráti medzi nekúpené. */
  readonly existujuce: readonly { readonly polozka: Polozka; readonly zmena?: ZmenaPolozky; readonly vratit: boolean }[]
}

/**
 * Čo sa stane po napísaní vecí na zoznam:
 *  - nová vec sa pridá,
 *  - vec, ktorá čaká na kúpenie, sa nezdvojí; ak je množstvo v rovnakej jednotke, sčíta sa,
 *  - kúpená vec sa vráti medzi nekúpené s novým množstvom.
 */
export function planPridania(naZozname: readonly Polozka[], pisane: readonly NovaPolozka[]): PlanPridania {
  const nove = new Map<string, NovaPolozka>()
  const existujuce = new Map<string, { polozka: Polozka; zmena?: ZmenaPolozky; vratit: boolean }>()
  for (const p of pisane) {
    const kluc = normalizuj(p.nazov)
    const rovnake = naZozname.filter((q) => normalizuj(q.nazov) === kluc)
    const cakajuca = rovnake.find((q) => !q.odskrtnute)
    if (cakajuca) {
      const doteraz = existujuce.get(kluc)?.zmena?.mnozstvo ?? cakajuca.mnozstvo
      const sucet = scitaj({ mnozstvo: doteraz ?? undefined, jednotka: cakajuca.jednotka }, p)
      if (sucet === 'nejde') nove.set(`${kluc}|${p.jednotka ?? ''}`, p)
      else existujuce.set(kluc, { polozka: cakajuca, zmena: sucet, vratit: false })
      continue
    }
    const kupena = rovnake[0]
    if (kupena && !existujuce.has(kluc)) {
      existujuce.set(kluc, {
        polozka: kupena,
        zmena: { mnozstvo: p.mnozstvo ?? null, jednotka: p.jednotka ?? null },
        vratit: true,
      })
      continue
    }
    const uzNova = nove.get(kluc)
    const sucet = uzNova ? scitaj(uzNova, p) : undefined
    if (uzNova && sucet !== 'nejde') nove.set(kluc, { ...uzNova, ...(sucet as Partial<NovaPolozka> | undefined) })
    else nove.set(uzNova ? `${kluc}|${p.jednotka ?? ''}` : kluc, p)
  }
  return { nove: [...nove.values()], existujuce: [...existujuce.values()] }
}

type Kolko = Pick<NovaPolozka, 'mnozstvo' | 'jednotka'>

/** `undefined` = nič sa nemení, `nejde` = rôzne jednotky (2 l a 1 bal). */
function scitaj(mam: Kolko, pridavam: Kolko): ZmenaPolozky | undefined | 'nejde' {
  if (!pridavam.mnozstvo) return undefined
  if (!mam.mnozstvo) return { mnozstvo: pridavam.mnozstvo, jednotka: pridavam.jednotka ?? null }
  // „6×“ a „6 ks“ je to isté.
  if ((mam.jednotka ?? 'ks') !== (pridavam.jednotka ?? 'ks')) return 'nejde'
  const spolu = Math.round((Number(mam.mnozstvo) + Number(pridavam.mnozstvo)) * 1000) / 1000
  return { mnozstvo: String(spolu), jednotka: mam.jednotka ?? pridavam.jednotka ?? null }
}

// ─────────── návrhy ───────────

/** Pamäť tohto zariadenia: čo a ako často sa kupuje. Kľúč je názov bez diakritiky. */
export interface CasteVeci {
  readonly [kluc: string]: { readonly nazov: string; readonly pocet: number; readonly naposledy: number }
}

const NAJVIAC_CASTYCH = 300

export function zapamatajCaste(caste: CasteVeci, nazvy: readonly string[], teraz: number): CasteVeci {
  const nove: Record<string, CasteVeci[string]> = { ...caste }
  for (const nazov of nazvy) {
    const kluc = normalizuj(nazov)
    nove[kluc] = { nazov, pocet: (nove[kluc]?.pocet ?? 0) + 1, naposledy: teraz }
  }
  const vsetky = Object.entries(nove)
  if (vsetky.length <= NAJVIAC_CASTYCH) return nove
  return Object.fromEntries(vsetky.sort(([, a], [, b]) => b.naposledy - a.naposledy).slice(0, NAJVIAC_CASTYCH))
}

/** Časť textu, ktorú človek práve píše (za poslednou čiarkou), a text pred ňou. */
export function rozpisane(text: string): { readonly pred: string; readonly teraz: string } {
  const kde = Math.max(text.lastIndexOf(','), text.lastIndexOf(';'), text.lastIndexOf('\n')) + 1
  const teraz = text.slice(kde)
  return { pred: text.slice(0, kde), teraz: teraz.trimStart() }
}

/** Najprv veci, ktoré kupuješ, potom slovník. Bez toho, čo už na zozname čaká. */
export function navrhy(
  text: string,
  caste: CasteVeci,
  naZozname: readonly Polozka[],
  jazyk: Jazyk,
  najviac = 6,
): readonly string[] {
  const { pred, teraz } = rozpisane(text)
  const holy = normalizuj(teraz)
  const uzMam = new Set([
    ...naZozname.filter((p) => !p.odskrtnute).map((p) => normalizuj(p.nazov)),
    ...rozober(pred, jazyk).map((p) => normalizuj(p.nazov)),
  ])
  const moje = Object.entries(caste)
    .filter(([kluc]) => !holy || kluc.startsWith(holy) || kluc.includes(' ' + holy))
    .sort(([, a], [, b]) => b.pocet - a.pocet || b.naposledy - a.naposledy)
    .map(([, v]) => v.nazov)
  const v: string[] = []
  for (const nazov of [...moje, ...navrhyZoSlovnika(teraz, jazyk)]) {
    const kluc = normalizuj(nazov)
    if (uzMam.has(kluc) || kluc === holy) continue
    uzMam.add(kluc)
    v.push(nazov)
    if (v.length === najviac) break
  }
  return v
}

/** Zoznam ako text na poslanie: bez kúpených vecí. */
export function zoznamAkoText(polozky: readonly Polozka[], jednotky: Readonly<Record<Jednotka, string>>): string {
  return polozky
    .filter((p) => !p.odskrtnute)
    .map((p) => ['-', p.nazov, textMnozstva(p, jednotky), p.poznamka ? `(${p.poznamka})` : ''].filter(Boolean).join(' '))
    .join('\n')
}
