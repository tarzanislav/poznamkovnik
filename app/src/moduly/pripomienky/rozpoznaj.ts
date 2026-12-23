// SPDX-License-Identifier: MPL-2.0
// Zápis jedným riadkom: „zajtra 7:00 zobrať kostým“ → deň, čas, opakovanie a názov. Len v zariadení, nič sa neposiela.
//
// Zásada: čo nie je jasné, to sa neuhádne. „O piatej“ môže byť ráno aj poobede, „budúci piatok“ tento aj ďalší týždeň;
// vtedy sú možnosti dve a vyberie človek. Pravidlá jazykov sú v pravidla.ts.

import type { CasDna, Datum, Opakovanie } from '@poznamkovnik/jadro'
import type { Jazyk } from '../../texty/jazyky'
import { type CastDna, type Nalez, type Pravidlo, SLOVA, type Slova } from './pravidla'

type Usek = readonly [od: number, po: number]

export interface Moznost<T> {
  readonly hodnota: T
  /** Miesta v texte, ktoré to hovoria; do názvu už nepatria. */
  readonly useky: readonly Usek[]
}

/** Pri každom údaji: žiadna možnosť = v texte nie je, jedna = jasné, viac = vyberie človek. */
export interface Rozpoznane {
  readonly datum: readonly Moznost<Datum>[]
  readonly cas: readonly Moznost<CasDna>[]
  readonly opakovanie: readonly Moznost<Opakovanie>[]
}

// ─────────── dni ───────────

const dve = (n: number) => String(n).padStart(2, '0')
export const datumZ = (d: Date): Datum => `${d.getFullYear()}-${dve(d.getMonth() + 1)}-${dve(d.getDate())}`
const casZ = (h: number, m: number): CasDna => `${dve(h)}:${dve(m)}`
/** Pondelok = 0. */
const denTyzdna = (d: Date) => (d.getDay() + 6) % 7
const oDni = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)

/** O mesiac od 31. januára je posledný februárový deň, nie marec. */
function oMesiace(d: Date, n: number): Date {
  const posledny = new Date(d.getFullYear(), d.getMonth() + n + 1, 0).getDate()
  return new Date(d.getFullYear(), d.getMonth() + n, Math.min(d.getDate(), posledny))
}

/** Bez roka najbližší taký deň; 29. február aj o štyri roky. Neexistujúci deň nevráti nič. */
function najblizsi(den: number, mesiac: number | undefined, rok: number | undefined, dnes: Date): Date | undefined {
  const [r, m] = [rok || dnes.getFullYear(), mesiac ? mesiac - 1 : dnes.getMonth()]
  for (let i = 0; i < (rok ? 1 : 60); i++) {
    const d = mesiac ? new Date(r + i, m, den) : new Date(r, m + i, den)
    if (d.getDate() === den && (rok || d >= dnes)) return d
  }
  return undefined
}

function dniNalezu(n: Nalez, dnes: Date): readonly Date[] {
  if (n.posun) {
    const [kolko, co] = n.posun
    return [co === 'D' ? oDni(dnes, kolko) : co === 'W' ? oDni(dnes, kolko * 7) : oMesiace(dnes, co === 'M' ? kolko : kolko * 12)]
  }
  if (n.den !== undefined) {
    const o = (n.den - denTyzdna(dnes) + 7) % 7
    // „V stredu“ povedané v stredu: dnes, alebo o týždeň?
    return o === 0 ? [dnes, oDni(dnes, 7)] : [oDni(dnes, o)]
  }
  if (n.buduci !== undefined) {
    const o = (n.buduci - denTyzdna(dnes) + 7) % 7 || 7
    const dalsi = 7 - denTyzdna(dnes) + n.buduci
    return o === dalsi ? [oDni(dnes, o)] : [oDni(dnes, o), oDni(dnes, dalsi)]
  }
  if (n.vikend) return [5, 6].map((d) => oDni(dnes, d - denTyzdna(dnes))).filter((d) => d >= dnes)
  if (n.lomka) {
    const [a, b, rok] = n.lomka
    const oba = [b <= 12 ? najblizsi(a, b, rok, dnes) : undefined, a <= 12 && a !== b ? najblizsi(b, a, rok, dnes) : undefined]
    return oba.filter((d) => d !== undefined)
  }
  const d = n.datum && najblizsi(n.datum[0], n.datum[1] || undefined, n.datum[2] || undefined, dnes)
  return d ? [d] : []
}

// ─────────── hodiny ───────────

/** Bez hodiny znamená „večer“ toto; človek to vidí na štítku a môže zmeniť. V noci sa nepripomína samo od seba. */
export const CASY: Readonly<Partial<Record<CastDna, CasDna>>> = { rano: '08:00', doobeda: '10:00', obed: '12:00', poobede: '15:00', vecer: '18:00' }

function hodiny({ h, m, presny }: NonNullable<Nalez['cas']>, cast: CastDna | undefined): readonly CasDna[] {
  const v = (x: number) => casZ(x, m)
  if (h > 12 || h === 0) return [v(h)]
  if (h === 12) return [cast === 'noc' ? v(0) : v(12)]
  if (cast === 'rano' || cast === 'doobeda') return [v(h)]
  if (cast === 'poobede' || (cast === 'obed' && h < 4) || (cast === 'vecer' && h >= 4) || (cast === 'noc' && h >= 9)) return [v(h + 12)]
  if (cast === 'noc' || presny || h >= 7) return [v(h)]
  return [v(h), v(h + 12)]
}

// ─────────── vzory ───────────

interface Vzor {
  readonly re: RegExp
  /** Druh každej zátvorky v poradí. */
  readonly druhy: readonly string[]
  readonly coZnamena: Pravidlo[1]
}

const moznosti = (slova: readonly string[]) => slova.join('|')
/** Číslo, ktoré je súčasťou iného (1.5, 192.168.1.1, 7:30:15), ani kus slova sa neberie. */
const PRED = String.raw`(?<![\p{L}\p{N}]|\d[.,:/])`
const PO = String.raw`(?![\p{L}\p{N}]|[.,:/]\d)`
/** Za číslom je miera alebo cena, nie deň. */
const MIERA = String.raw`(?!~(?:[€$%°×]|(?:x|eur|kc|czk|euro?|l|ml|dl|kg|g|dkg|km|m|cm|mm|ks|л|кг|г|км|м|см|руб|мл)(?!\p{L})))`

function zostav(j: Slova, jazyk: Jazyk): readonly Vzor[] {
  const cisloSlova = new Map(Object.entries(j.cisla))
  const znacky: Readonly<Record<string, string>> = {
    c: `\\d{1,3}|${moznosti([...cisloSlova.keys()].sort((a, b) => b.length - a.length))}`,
    D: String.raw`0?[1-9]|[12]\d|3[01]`,
    M: String.raw`0?[1-9]|1[0-2]`,
    Y: String.raw`20\d\d`,
    H: String.raw`[01]?\d|2[0-3]`,
    T: String.raw`[0-5]\d`,
  }
  const slova: Readonly<Record<string, readonly string[]>> = { h: j.hodiny, d: j.dni, g: j.dniOdDo, k: j.dniOpakovane, m: j.mesiace, p: j.poradie }
  /** Ktoré slovo zo zoznamu to je; hodiny a mesiace od jednotky, dni od nuly, posledný v poradí je −1. */
  const presne = Object.fromEntries(Object.entries(slova).map(([z, v]) => [z, v.map((x) => new RegExp(`^(?:${x.replace(/\(\?<!.*?\)(?=[\p{L}])/gu, '')})$`, 'u'))]))

  function cislo(druh: string, text: string | undefined): number {
    if (text === undefined) return NaN
    if (druh === 'c') return cisloSlova.get(text) ?? Number(text)
    const i = presne[druh]?.findIndex((x) => x.test(text))
    if (i === undefined) return Number(text)
    return druh === 'd' || druh === 'g' || druh === 'k' ? i : druh === 'p' && i === 4 ? -1 : i + 1
  }

  const preloz = ([vzor, coZnamena]: Pravidlo): Vzor => {
    const druhy: string[] = []
    const zdroj = vzor
      .replace(/(?<!\\p)\{(?:=([^}]+)|([A-Za-z]))\}/g, (_, slovo: string | undefined, z: string) => {
        druhy.push(slovo ? '=' : z)
        return `(${slovo ?? znacky[z] ?? moznosti(slova[z]!)})`
      })
      .replace(/~| \?/g, '\\s*')
      .replaceAll(' ', '\\s+')
    return {
      re: new RegExp(`${PRED}(?:${zdroj})${PO}`, 'gu'),
      druhy,
      coZnamena: (n, s) => coZnamena(n, s),
    }
  }

  // Čo sa píše číslami, má každý jazyk rovnaké; líši sa len to, čo pred tým stojí.
  const denMesiac: Pravidlo[1] = ([d, m, y]) => ({ datum: [d!, m!, y!] })
  const digitalne: Pravidlo[1] = ([h, t]) => ({ cas: { h: h!, m: t!, presny: jazyk !== 'en' } })
  const [casom, datumom] = [`(?:(?:${j.predCasom}) )?`, `(?:(?:${j.predDatumom}) )?`]
  const sBodkou = jazyk !== 'en'
  const pravidla: readonly Pravidlo[] = [
    ['{Y}-{M}-{D}', ([y, m, d]) => ({ datum: [d!, m!, y!] })],
    [casom + (sBodkou ? '{H}:{T}(?:~(?:hod(?:in)?\\.?|h|uhr|ч))?' : '(?=0){H}:{T}'), ([h, t]) => ({ cas: { h: h!, m: t!, presny: true } })],
    ...(sBodkou ? [
      // „14. – 16. 1.“ a „3. bis 5. März“: platí prvý deň a obdobie ostane v názve.
      [`${datumom}(?<!\\d\\.\\s?){D}\\.?~(?:[-–—]|do|az|bis|до|по)~{D}(?:\\.~{M}\\.|\\.? {m})(?:~{Y})?`, ([d, , m, slovom, y]) => ({ datum: [d!, m || slovom!, y!], nechaj: true })],
      [`${datumom}{D}\\.~{M}\\.(?:~{Y})?${MIERA}`, denMesiac],
      [`${datumom}(?=\\d\\d){D}\\.(?=\\d\\d){M}${MIERA}(?!~(?:hod|uhr))`, denMesiac],
    ] satisfies Pravidlo[] : []),
    ...j.pravidla,
    ...(sBodkou ? [
      [`(?:o|v|ve|um|ab|gegen|в) {H}\\.{T}(?:~(?:hod\\.?|uhr))?${MIERA}`, digitalne],
      ['{H}\\.{T}~(?:hod\\.?|uhr)', digitalne],
      [`^{D}\\.{M}(?= )${MIERA}`, denMesiac],
      ['{D}\\.{M}(?=,? (?:o |v |um |в )?\\d\\d?:\\d\\d)', denMesiac],
      ['{H}h{T}?', ([h, t]) => ({ cas: { h: h!, m: t || 0 }, slabe: true })],
    ] satisfies Pravidlo[] : [[`${casom}{H}:{T}`, digitalne] satisfies Pravidlo]),
    ...(sBodkou && jazyk !== 'ru' ? [[`${datumom}{D}(?:\\.|\\.?-?teho)? {m}(?: {Y})?`, denMesiac] satisfies Pravidlo] : []),
    ...(jazyk === 'sk' || jazyk === 'cs' ? [['(?:dna )?{D}\\.?-?teho', ([d]) => ({ datum: [d!] })] satisfies Pravidlo] : []),
    ...(jazyk === 'de' ? [['am {D}\\.', ([d]) => ({ datum: [d!] })] satisfies Pravidlo] : []),
    ...(jazyk === 'en' || jazyk === 'de' ? [] : [['(?<=(?:do|do konca|k|до|к) ){g}', ([d]) => ({ den: d! })], ['(?:od|с) {g}', ([d]) => ({ den: d! })]] satisfies Pravidlo[]),
    [`${datumom}{d}`, ([d]) => ({ den: d! })],
  ]
  return pravidla.map(preloz).map((v) => ({
    ...v,
    coZnamena: (_, texty) => v.coZnamena(v.druhy.flatMap((d, i) => (d === '=' ? [] : [cislo(d, texty[i])])), v.druhy.flatMap((d, i) => (d === '=' ? [texty[i] ?? ''] : []))),
  }))
}

const zostavene = new Map<Jazyk, readonly Vzor[]>()

// ─────────── rozpoznanie ───────────

/** Text malými písmenami a bez diakritiky, každý znak na svojom mieste, aby úseky sedeli s tým, čo človek napísal. */
function holyText(text: string): { readonly holy: string; readonly miesta: readonly number[] } {
  let holy = ''
  const miesta: number[] = []
  let i = 0
  for (const znak of text) {
    const h = znak.normalize('NFD').replace(/(?<![иИ])\p{M}/gu, '').normalize('NFC').toLowerCase().replaceAll('ß', 'ss') || ' '
    for (let k = 0; k < h.length; k++) miesta.push(i)
    holy += h
    i += znak.length
  }
  miesta.push(text.length)
  return { holy, miesta }
}

interface Miesto extends Nalez {
  readonly od: number
  readonly po: number
}

function najdi(holy: string, jazyk: Jazyk): Miesto[] {
  const { po: doKedy, okolo } = SLOVA[jazyk]
  const [preKoniec, preOkolo] = [doKedy, okolo].map((x) => new RegExp(`(?<![\\p{L}\\p{N}])(?:${x})\\s+$`, 'u')) as [RegExp, RegExp]
  let vzory = zostavene.get(jazyk)
  if (!vzory) zostavene.set(jazyk, (vzory = zostav(SLOVA[jazyk], jazyk)))
  const najdene: Miesto[] = []
  let ostava = holy
  for (const { re, coZnamena } of vzory) {
    for (const m of ostava.matchAll(re)) {
      const nalez = coZnamena([], m.slice(1) as string[])
      const [od, po] = [m.index, m.index + m[0].length]
      const pred = holy.slice(0, od)
      if (nalez) najdene.push({ ...nalez, od, po, ...(preKoniec.test(pred) ? { koniec: true } : preOkolo.test(pred) ? { nechaj: true } : {}) })
      ostava = ostava.slice(0, od) + '\u0001'.repeat(po - od) + ostava.slice(po)
    }
  }
  return najdene.sort((a, b) => a.od - b.od)
}

const spoj = <T>(moznosti: readonly Moznost<T>[]): readonly Moznost<T>[] => {
  const v = new Map<T, Moznost<T>>()
  for (const m of moznosti) v.set(m.hodnota, { hodnota: m.hodnota, useky: [...(v.get(m.hodnota)?.useky ?? []), ...m.useky] })
  return [...v.values()]
}

export function rozpoznaj(text: string, jazyk: Jazyk, teraz: Date): Rozpoznane {
  const { holy, miesta } = holyText(text)
  const dnes = oDni(teraz, 0)
  let najdene: readonly Miesto[] = najdi(holy, jazyk)

  // Susedia: medzi nimi je len medzera alebo čiarka. „Večer“ patrí k času, len keď stojí pri ňom alebo na kraji vety.
  const naKraji = ({ od, po }: Miesto) => !/[\p{L}\p{N}\u0001]/u.test(holy.slice(0, od)) || !/[\p{L}\p{N}\u0001]/u.test(holy.slice(po))
  const susedia = (a: Miesto, b: Miesto) => /^[\s,;.–—-]*$/.test(a.od < b.od ? holy.slice(a.po, b.od) : holy.slice(b.po, a.od))
  const jeDatum = (n: Nalez) => n.posun !== undefined || n.den !== undefined || n.buduci !== undefined || n.vikend !== undefined || n.datum !== undefined || n.lomka !== undefined
  const jasne = najdene.filter((n) => !n.slabe && (jeDatum(n) || n.opakovanie !== undefined || n.minut !== undefined))
  const lenCast = (n: Nalez) => n.cast !== undefined && !jeDatum(n) && !n.opakovanie
  najdene = najdene.filter((n) => {
    if (lenCast(n)) return (!n.slabe && naKraji(n)) || najdene.some((x) => x !== n && !lenCast(x) && susedia(n, x))
    if (!n.slabe) return true
    if (n.opakovanie) return !/[\p{L}\p{N}]/u.test(holy.slice(n.po).replaceAll('\u0001', '')) && naKraji(n) || najdene.some((x) => x.cas && susedia(n, x))
    return naKraji(n) || jasne.length > 0 || najdene.some((x) => x !== n && lenCast(x) && susedia(n, x))
  })

  const usek = (n: Miesto): readonly Usek[] => (n.nechaj || n.koniec ? [] : [[miesta[n.od]!, miesta[n.po]!]])
  const opakovanie = spoj(najdene.flatMap((n) => (n.opakovanie ?? []).map((hodnota) => ({ hodnota, useky: usek(n) }))))

  /** „8:00 – 9:30“, „od 14. 1. do 16. 1.“: platí začiatok a v názve ostane celé obdobie. */
  const obdobie = (v: readonly Miesto[]): readonly Miesto[] => {
    const [a, b] = v
    if (!a || !b || v.length > 2) return v
    return b.koniec || /^\s*[–—-]\s*$/.test(holy.slice(a.po, b.od)) ? [{ ...a, nechaj: true }] : v
  }

  // Dni. „O dva týždne v pondelok“ je pondelok toho týždňa; „pondelok 28. 12.“ je jeden deň povedaný dvakrát.
  let dni: readonly Miesto[] = najdene.filter(jeDatum)
  // „Každý deň do piatku“: koniec opakovania aplikácia nepozná, preto ho nechá v názve a nič si nedomyslí.
  if (opakovanie.length > 0) dni = dni.filter((n) => !n.koniec)
  dni = obdobie(dni)
  const [tyzden, vDen] = [dni.find((n) => n.posun?.[1] === 'W'), dni.find((n) => n.den !== undefined)]
  let datum: readonly Moznost<Datum>[]
  if (tyzden && vDen && dni.length === 2) {
    const d = oDni(dnes, tyzden.posun![0] * 7)
    datum = [{ hodnota: datumZ(oDni(d, vDen.den! - denTyzdna(d))), useky: [...usek(tyzden), ...usek(vDen)] }]
  } else {
    const presne = dni.filter((n) => n.den === undefined).flatMap((n) => dniNalezu(n, dnes))
    // Keď „v pondelok 29. 12.“ nesedí, rozhodne človek; z názvu však idú preč obe slová.
    const spolu = dni.length === 2 && (dni[0]!.den === undefined) !== (dni[1]!.den === undefined) && /^\s*$/.test(holy.slice(dni[0]!.po, dni[1]!.od))
    // „V pondelok a v stredu cvičiť“: bez jedného z dní by názov klamal, preto ostane celý.
    const vymenovane = dni.some((n, i) => i > 0 && !spolu && /^[\s,]*(?:a|i|and|und|и|&)?[\s,]*$/.test(holy.slice(dni[i - 1]!.po, n.od)))
    datum = spoj(dni.flatMap((n) => {
      const zhodny = n.den === undefined ? undefined : presne.find((d) => denTyzdna(d) === n.den)
      return (zhodny ? [zhodny] : dniNalezu(n, dnes)).map((d) => ({ hodnota: datumZ(d), useky: spolu ? dni.flatMap(usek) : vymenovane ? [] : usek(n) }))
    }))
  }

  // Hodiny.
  const casti = najdene.filter((n) => n.cast !== undefined)
  const cast = casti.length === 1 ? casti[0] : undefined
  const useky = casti.filter(lenCast).flatMap(usek)
  const casove = obdobie(najdene.filter((n) => n.cas))
  let cas = spoj(casove.flatMap((n) => hodiny(n.cas!, cast?.cast).map((hodnota) => ({ hodnota, useky: [...usek(n), ...(cast ? useky : [])] }))))
  if (casove.length === 0) cas = spoj(casti.flatMap((n) => (CASY[n.cast!] ? [{ hodnota: CASY[n.cast!]!, useky: lenCast(n) ? usek(n) : [] }] : [])))

  // „O dve hodiny“ určuje deň aj čas.
  const oMinuty = najdene.filter((n) => n.minut !== undefined)
  if (oMinuty.length > 0) {
    const kedy = oMinuty.map((n) => ({ d: new Date(teraz.getTime() + n.minut! * 60_000), useky: usek(n) }))
    datum = spoj([...datum, ...kedy.map(({ d, useky }) => ({ hodnota: datumZ(d), useky }))])
    cas = spoj([...cas, ...kedy.map(({ d, useky }) => ({ hodnota: casZ(d.getHours(), d.getMinutes()), useky }))])
  }

  // V stredu poobede znamená „v stredu 9:00“ už len ďalšiu stredu.
  if (datum.length > 1 && cas.length === 1) {
    const buduce = datum.filter((d) => d.hodnota !== datumZ(dnes) || cas[0]!.hodnota > casZ(teraz.getHours(), teraz.getMinutes()))
    if (buduce.length > 0) datum = buduce
  }
  return { datum, cas, opakovanie }
}

/** Názov bez toho, čo už hovoria štítky: „zajtra 7:00 zobrať kostým“ → „Zobrať kostým“. */
export function nazovBez(text: string, pouzite: readonly Moznost<unknown>[], jazyk: Jazyk): string {
  // „O dve hodiny“ je deň aj čas, z textu sa však vyberá raz.
  const useky = new Map(pouzite.flatMap((m) => m.useky).map((u) => [u[0], u]))
  let v = text
  for (const [od, po] of [...useky.values()].sort((a, b) => b[0] - a[0])) v = v.slice(0, od) + ' ' + v.slice(po)
  const { holy, miesta } = holyText(v)
  const uvod = new RegExp(String.raw`^[\s,;:–—-]*(?:${SLOVA[jazyk].uvod.replaceAll(' ', '\\s+')})(?=[\s,:]|$)`, 'u').exec(holy)
  if (uvod) v = v.slice(miesta[uvod[0].length]!)
  v = v
    .replace(/\s+/g, ' ')
    .replace(/ ([,;.:])(?=[\s,;.:]|$)/g, '$1')
    .replace(/([,;:])(?:\s*[,;:])+/g, '$1')
    .replace(/^[\s,;:.–—-]+|[\s,;:–—-]+$/g, '')
  const [prvy = '', ...zvysok] = [...v]
  return prvy.toLocaleUpperCase(jazyk) + zvysok.join('')
}
