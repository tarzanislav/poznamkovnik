// SPDX-License-Identifier: MPL-2.0
// Zápis jedným riadkom: „zajtra 7:00 zobrať kostým“ → deň, čas, opakovanie a názov. Len v zariadení, nič sa neposiela.
//
// Zásada (vlastník 23. 12. 2026): aplikácia sa na nič nepýta. „17:00“ aj „5:00“ platí tak, ako je napísané, pri „o piatej“
// sa berie bežný význam. Čo sa rozpoznalo, svieti na štítku skôr, než sa čokoľvek uloží, a ťuknutím sa dá zmeniť.
// Pravidlá jazykov sú v pravidla.ts.

import type { CasDna, Datum, Opakovanie } from '@poznamkovnik/jadro'
import type { Jazyk } from '../../texty/jazyky'
import { type CastDna, type Nalez, type Pravidlo, SLOVA, type Slova } from './pravidla'

type Usek = readonly [od: number, po: number]

export interface Moznost<T> {
  readonly hodnota: T
  /** Miesta v texte, ktoré to hovoria; do názvu už nepatria. */
  readonly useky: readonly Usek[]
}

/** Čo v texte nie je, chýba. */
export interface Rozpoznane {
  readonly datum?: Moznost<Datum>
  readonly cas?: Moznost<CasDna>
  readonly opakovanie?: Moznost<Opakovanie>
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

/** `uzBolo`: hodina z textu dnes už bola. */
function denNalezu(n: Nalez, dnes: Date, uzBolo: boolean): Date | undefined {
  if (n.posun) {
    const [kolko, co] = n.posun
    return co === 'D' ? oDni(dnes, kolko) : co === 'W' ? oDni(dnes, kolko * 7) : oMesiace(dnes, co === 'M' ? kolko : kolko * 12)
  }
  if (n.den !== undefined) {
    const o = (n.den - denTyzdna(dnes) + 7) % 7
    // „V stredu“ povedané v stredu je dnes, kým tá hodina ešte len bude.
    return oDni(dnes, o === 0 && uzBolo ? 7 : o)
  }
  // „Budúci piatok“ je piatok budúceho týždňa.
  if (n.buduci !== undefined) return oDni(dnes, 7 - denTyzdna(dnes) + n.buduci)
  if (n.vikend) return oDni(dnes, Math.max(0, 5 - denTyzdna(dnes)))
  if (n.lomka) {
    const [a, b, rok] = n.lomka
    return (b <= 12 ? najblizsi(a, b, rok, dnes) : undefined) ?? (a <= 12 ? najblizsi(b, a, rok, dnes) : undefined)
  }
  return n.datum && najblizsi(n.datum[0], n.datum[1] || undefined, n.datum[2] || undefined, dnes)
}

// ─────────── hodiny ───────────

/** Bez hodiny znamená „večer“ toto; človek to vidí na štítku a môže zmeniť. V noci sa nepripomína samo od seba. */
export const CASY: Readonly<Partial<Record<CastDna, CasDna>>> = { rano: '08:00', doobeda: '10:00', obed: '12:00', poobede: '15:00', vecer: '18:00' }

function hodinaNalezu({ h, m, presny }: NonNullable<Nalez['cas']>, cast: CastDna | undefined): CasDna {
  if (h > 12 || h === 0) return casZ(h, m)
  if (h === 12) return casZ(cast === 'noc' ? 0 : 12, m)
  if (cast === 'rano' || cast === 'doobeda') return casZ(h, m)
  if (cast === 'poobede' || (cast === 'obed' && h < 4) || (cast === 'vecer' && h >= 4) || (cast === 'noc' && h >= 9)) return casZ(h + 12, m)
  // „Zubár o piatej“ je poobede, „o siedmej“ ráno. Napísané „5:00“ platí presne.
  return casZ(cast === 'noc' || presny || h >= 7 ? h : h + 12, m)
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
    // AM a PM si kto-kto napíše v každom jazyku.
    ...(sBodkou ? [[`${casom}{H}(?:[:.]{T})?~{=(am|pm)}`, ([h, t], [cast]) => (h! > 12 ? undefined : { cas: { h: (h! % 12) + (cast === 'pm' ? 12 : 0), m: t || 0, presny: true } })] satisfies Pravidlo] : []),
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
  const opakovane = najdene.find((n) => n.opakovanie)
  const opakovanie = opakovane && { hodnota: opakovane.opakovanie!, useky: usek(opakovane) }

  /** „8:00 – 9:30“, „od 14. 1. do 16. 1.“: platí začiatok a v názve ostane celé obdobie. */
  const obdobie = (v: readonly Miesto[]): readonly Miesto[] => {
    const [a, b] = v
    if (!a || !b || v.length > 2) return v
    return b.koniec || /^\s*[–—-]\s*$/.test(holy.slice(a.po, b.od)) ? [{ ...a, nechaj: true }] : v
  }

  // Hodiny.
  const casti = najdene.filter((n) => n.cast !== undefined)
  const cast = casti.length === 1 ? casti[0] : undefined
  const casove = obdobie(najdene.filter((n) => n.cas))[0]
  const sCasom = casti.find((n) => CASY[n.cast!])
  let cas: Moznost<CasDna> | undefined
  if (casove) cas = { hodnota: hodinaNalezu(casove.cas!, cast?.cast), useky: [...usek(casove), ...(cast ? casti.filter(lenCast).flatMap(usek) : [])] }
  else if (sCasom) cas = { hodnota: CASY[sCasom.cast!]!, useky: lenCast(sCasom) ? usek(sCasom) : [] }

  // Dni. „O dva týždne v pondelok“ je pondelok toho týždňa; „pondelok 28. 12.“ je jeden deň povedaný dvakrát.
  const den = (n: Miesto) => denNalezu(n, dnes, cas !== undefined && cas.hodnota <= casZ(teraz.getHours(), teraz.getMinutes()))
  let dni: readonly Miesto[] = najdene.filter(jeDatum)
  // „Každý deň do piatku“: koniec opakovania aplikácia nepozná, preto ho nechá v názve a nič si nedomyslí.
  if (opakovanie) dni = dni.filter((n) => !n.koniec)
  dni = obdobie(dni)
  const [tyzden, vDen] = [dni.find((n) => n.posun?.[1] === 'W'), dni.find((n) => n.den !== undefined)]
  let datum: Moznost<Datum> | undefined
  if (tyzden && vDen && dni.length === 2) {
    const d = oDni(dnes, tyzden.posun![0] * 7)
    datum = { hodnota: datumZ(oDni(d, vDen.den! - denTyzdna(d))), useky: [...usek(tyzden), ...usek(vDen)] }
  } else {
    // Deň v týždni a dátum vedľa seba hovoria o tom istom; keby nesedeli, platí dátum.
    const spolu = dni.length === 2 && (dni[0]!.den === undefined) !== (dni[1]!.den === undefined) && /^\s*$/.test(holy.slice(dni[0]!.po, dni[1]!.od))
    // „V pondelok a v stredu cvičiť“: bez jedného z dní by názov klamal, preto ostane celý.
    const vymenovane = dni.some((n, i) => i > 0 && !spolu && /^[\s,]*(?:a|i|and|und|и|&)?[\s,]*$/.test(holy.slice(dni[i - 1]!.po, n.od)))
    const prvy = (spolu && dni.find((n) => n.den === undefined)) || dni.find((n) => den(n))
    const d = prvy && den(prvy)
    if (d) datum = { hodnota: datumZ(d), useky: spolu ? dni.flatMap(usek) : vymenovane ? [] : usek(prvy) }
  }

  // „O dve hodiny“ určuje deň aj čas.
  const oMinuty = najdene.find((n) => n.minut !== undefined)
  if (oMinuty) {
    const [d, useky] = [new Date(teraz.getTime() + oMinuty.minut! * 60_000), usek(oMinuty)]
    datum ??= { hodnota: datumZ(d), useky }
    cas ??= { hodnota: casZ(d.getHours(), d.getMinutes()), useky }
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
