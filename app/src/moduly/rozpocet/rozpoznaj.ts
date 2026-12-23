// SPDX-License-Identifier: MPL-2.0
// Zápis jedným riadkom: „23,40 potraviny“, „nájom 550“, „+50 predaj bicykla“, „včera 12.10 káva“ → suma, smer, kategória, deň
// a poznámka. Len v zariadení, nič sa neposiela. Na nič sa nepýta: čo sa rozpoznalo, svieti na štítku a dá sa zmeniť.

import { type Datum, type Id, KATEGORIE_ROZPOCTU, type KategoriaRozpoctu, type Mena, OSTATNE, type Suma, type Transakcia } from '@poznamkovnik/jadro'
import { denSuboru } from '../../lib/cas'
import { normalizuj, velkeZaciatocne } from '../../lib/text'
import type { Jazyk } from '../../texty/jazyky'
import { SLOVA } from '../pripomienky/pravidla'
import { holyText } from '../pripomienky/rozpoznaj'
import { OBCHODY, SLOVA_ROZPOCTU } from './slova'

export interface RozpoznanyZapis {
  /** Chýba, keď v riadku žiadna suma nie je. */
  readonly suma?: Suma
  /** Len keď ju človek napísal: „500 Kč“. */
  readonly mena?: Mena
  readonly druh: Transakcia['druh']
  readonly kategoria: Id
  readonly datum: Datum
  readonly poznamka?: string
}

export interface OkolieZapisu {
  readonly jazyk: Jazyk
  readonly dnes: Date
  readonly kategorie: readonly KategoriaRozpoctu[]
  /** Ako sa kategória volá na obrazovke. */
  readonly nazov: (k: KategoriaRozpoctu) => string
  /** Čo je zapísané; podľa poznámky sa pamätá, do ktorej kategórie to človek dal naposledy. */
  readonly zapisy: readonly Transakcia[]
  /** „3/12“ je v Spojených štátoch 12. marca. */
  readonly mesiacPrvy?: boolean
}

const PRED = String.raw`(?<![\p{L}\p{N}]|\p{N}[.,/])`
const PO = String.raw`(?![\p{L}\p{N}]|[.,/]\p{N})`

interface Usek {
  readonly od: number
  readonly po: number
}

// ─────────── suma ───────────

/** Najviac 10 miliónov; viac je preklep. */
export const NAJVIAC: Suma = 1_000_000_000
const CISLO = String.raw`\d{1,3}(?<tisic>[ \u00a0\u202f.,'’])\d{3}(?:\k<tisic>\d{3})*(?:[.,]\d{1,2})?|\d+(?:[.,]\d{1,2})?`
const EURO = String.raw`€|eur\p{L}*|евро`
const KORUNA = String.raw`kc|czk|korun\p{L}*|крон\p{L}*`
/** Číslo pred týmto nie je suma: „2 ks“, „1,5 l“, „3× káva“, „8 hodín“. */
const JEDNOTKY = String.raw`x|×|ks|kus\p{L}*|pcs?|stk|stuck|шт|kg|dkg|dag|g|gr|кг|г|l|ml|dl|cl|lit\p{L}*|л|мл|km|m|cm|mm|км|м|см|%|h|hod\p{L}*|min\p{L}*|std|ч|мин`
/** „natural 95“: číslo patrí k benzínu. */
const BENZIN = String.raw`(?:benzin\p{L}*|natural|super|бензин|аи)[ -]?(?:9[1258]|100)(?![\p{L}\p{N}.,])`

/** „1 234,50“, „1.234,50“, „12.5“ → celé centy; počíta sa zo znakov, nie z desatinného čísla. */
export function sumaZCisla(text: string): Suma | undefined {
  const cisty = text.replace(/[\s\u00a0\u202f'’]/g, '')
  const m = /^(\d+|\d{1,3}(?:([.,])\d{3})(?:\2\d{3})*)(?:[.,](\d{1,2}))?$/.exec(cisty)
  if (!m) return undefined
  // Nula na začiatku pred trojicou nie sú tisíce: „0,250“ je štvrť kila. Centy oddeľuje iný znak než tisíce.
  if (m[2] !== undefined && (m[1]!.startsWith('0') || m[2] === cisty[cisty.length - (m[3]?.length ?? 0) - 1])) return undefined
  const suma = Number(m[1]!.replace(/[.,]/g, '')) * 100 + Number((m[3] ?? '').padEnd(2, '0'))
  return suma > 0 && suma <= NAJVIAC ? suma : undefined
}

interface NajdenaSuma extends Usek {
  readonly suma: Suma
  readonly mena?: Mena
  readonly plus: boolean
}

function najdiSumu(holy: string): NajdenaSuma | undefined {
  const vzor = new RegExp(String.raw`(?<![\p{L}\p{N}]|\p{N}[.,/])([+–−-]\s?)?(?:(${EURO}|${KORUNA})\s?)?(${CISLO})(?:,[-–—])?(?:\s?(${EURO}|${KORUNA})(?![\p{L}\p{N}]))?(?!\p{N}|[.,/]\p{N})`, 'gu')
  const cisla = holy.replace(new RegExp(BENZIN, 'gu'), (x) => ' '.repeat(x.length))
  const mozne: (NajdenaSuma & { readonly vaha: number })[] = []
  for (const m of cisla.matchAll(vzor)) {
    const suma = sumaZCisla(m[3]!)
    const mena = m[2] ?? m[5]
    const [od, po] = [m.index, m.index + m[0].length]
    if (suma === undefined || (mena === undefined && (/^\p{L}/u.test(cisla.slice(po)) || new RegExp(String.raw`^\s?(?:${JEDNOTKY})(?![\p{L}\p{N}])`, 'u').test(cisla.slice(po))))) continue
    const naKraji = !/[\p{L}\p{N}]/u.test(holy.slice(po)) ? 2 : !/[\p{L}\p{N}]/u.test(holy.slice(0, od)) ? 1 : 0
    const vaha = (mena === undefined ? 0 : 100) + (/[.,]\d{1,2}$/.test(m[3]!) ? 10 : 0) + naKraji
    mozne.push({ od, po, suma, plus: m[1]?.startsWith('+') === true, vaha, ...(mena === undefined ? {} : { mena: new RegExp(`^(?:${EURO})$`, 'u').test(mena) ? 'EUR' : 'CZK' }) })
  }
  return mozne.sort((a, b) => b.vaha - a.vaha || b.od - a.od)[0]
}

// ─────────── deň ───────────

interface NajdenyDen extends Usek {
  readonly datum: Datum
}

/** Deň v kalendári, ktorý je k dnešku najbližšie; `undefined`, keď taký nie je. */
function najblizsi(den: number, mesiac: number, rok: number | undefined, dnes: Date): Datum | undefined {
  const r = dnes.getFullYear()
  const mozne = (rok === undefined ? [r - 1, r, r + 1] : [rok]).map((x) => new Date(x, mesiac - 1, den)).filter((d) => d.getMonth() === mesiac - 1 && d.getDate() === den && d.getFullYear() >= 2000 && d.getFullYear() <= 2099)
  const [prvy] = mozne.sort((a, b) => Math.abs(a.getTime() - dnes.getTime()) - Math.abs(b.getTime() - dnes.getTime()))
  return prvy && denSuboru(prvy)
}

function najdiDen(holy: string, { jazyk, dnes, mesiacPrvy = false }: OkolieZapisu): NajdenyDen | undefined {
  const s = SLOVA_ROZPOCTU[jazyk]
  // „predvčerom“ obsahuje „včera“ len po anglicky, preto ide prvé.
  for (const [slovo, dozadu] of [[s.predvcerom, 2], [s.vcera, 1], [s.dnes, 0]] as const) {
    const m = new RegExp(`${PRED}(?:${slovo})${PO}`, 'u').exec(holy)
    if (m) return { od: m.index, po: m.index + m[0].length, datum: denSuboru(new Date(dnes.getFullYear(), dnes.getMonth(), dnes.getDate() - dozadu)) }
  }
  const mesiace = SLOVA[jazyk].mesiace.map((m) => m.replace(/\(\?!.*?\)/gu, ''))
  const mesiacom = `(${mesiace.join('|')})`
  const cislo = (slovo: string): number => mesiace.findIndex((m) => new RegExp(`^(?:${m})$`, 'u').test(slovo)) + 1
  const rokZ = (t: string | undefined): number | undefined => (t === undefined ? undefined : Number(t) + (t.length === 2 ? 2000 : 0))
  type Citaj = (c: readonly (string | undefined)[]) => Datum | undefined
  const vzory: readonly (readonly [string, Citaj])[] = [
    [String.raw`(20\d{2})-(\d{1,2})-(\d{1,2})`, ([r, m, d]) => najblizsi(Number(d), Number(m), rokZ(r), dnes)],
    [String.raw`(\d{1,2})\.\s?(\d{1,2})\.(?:\s?(20\d{2}))?`, ([d, m, r]) => najblizsi(Number(d), Number(m), rokZ(r), dnes)],
    [String.raw`(\d{1,2})\.\s(\d{1,2})`, ([d, m]) => najblizsi(Number(d), Number(m), undefined, dnes)],
    [String.raw`(\d{1,2})/(\d{1,2})(?:/(20\d{2}|\d{2}))?`, ([a, b, r]) => najblizsi(Number(mesiacPrvy ? b : a), Number(mesiacPrvy ? a : b), rokZ(r), dnes)],
    [String.raw`(\d{1,2})(?:\.|st|nd|rd|th)?\s?${mesiacom}\.?(?:\s(20\d{2}))?`, ([d, m, r]) => najblizsi(Number(d), cislo(m!), rokZ(r), dnes)],
    [String.raw`${mesiacom}\s(\d{1,2})(?:st|nd|rd|th)?(?:,?\s(20\d{2}))?`, ([m, d, r]) => najblizsi(Number(d), cislo(m!), rokZ(r), dnes)],
  ]
  for (const [vzor, citaj] of vzory) {
    const m = new RegExp(`${PRED}(?:${vzor})${PO}`, 'u').exec(holy)
    const datum = m && citaj(m.slice(1))
    if (m && datum) return { od: m.index, po: m.index + m[0].length, datum }
  }
  return undefined
}

// ─────────── kategória ───────────

/** „spor*“ → `spor\p{L}*`, „fond_oprav“ → „fond oprav“. */
const doVzoru = (slova: string): string => slova.split(' ').map((x) => x.replaceAll('_', ' ').replace(/\*$/, '\\p{L}*')).join('|')
const slovniky = new Map<Jazyk, readonly (readonly [Id, RegExp])[]>()
function slovnik(jazyk: Jazyk): readonly (readonly [Id, RegExp])[] {
  let v = slovniky.get(jazyk)
  if (!v) {
    const s = SLOVA_ROZPOCTU[jazyk].kategorie
    v = Object.keys(KATEGORIE_ROZPOCTU).flatMap((id) => {
      const slova = [s[id as 'potraviny'], OBCHODY[id as 'potraviny']].filter((x) => x !== undefined)
      return slova.length === 0 ? [] : [[id, new RegExp(String.raw`(?<![\p{L}\p{N}])(?:${slova.map(doVzoru).join('|')})(?![\p{L}\p{N}])`, 'u')] as const]
    })
    slovniky.set(jazyk, v)
  }
  return v
}

/** Vlastný názov aj s koncovkou: „Chata“ v „drevo na chatu“. Krátke slovo len presne. */
function vzorNazvu(nazov: string): RegExp {
  const holy = normalizuj(nazov).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const kmen = /^\p{L}{5,}$/u.test(holy) ? String.raw`${holy.replace(/[aeiouyаеиоуыяь]$/u, '')}\p{L}{0,3}` : holy
  return new RegExp(String.raw`(?<![\p{L}\p{N}])(?:${holy}|${kmen})(?![\p{L}\p{N}])`, 'u')
}

function najdiKategoriu(holy: string, { jazyk, kategorie, nazov }: OkolieZapisu): KategoriaRozpoctu | undefined {
  // Vlastná kategória vyhráva: človek ju vymyslel práve preto, že vstavané mu nestačili.
  const nazvy = kategorie.map((k) => ({ k, vlastna: !(k.id in KATEGORIE_ROZPOCTU), m: vzorNazvu(nazov(k)).exec(holy) })).filter((x) => x.m !== null)
  const podlaNazvu = nazvy.sort((a, b) => Number(b.vlastna) - Number(a.vlastna) || a.m!.index - b.m!.index || b.m![0].length - a.m![0].length)[0]
  if (podlaNazvu) return podlaNazvu.k
  let prve: { readonly id: Id; readonly od: number; readonly dlzka: number } | undefined
  for (const [id, vzor] of slovnik(jazyk)) {
    const m = vzor.exec(holy)
    if (m && (!prve || m.index < prve.od || (m.index === prve.od && m[0].length >= prve.dlzka))) prve = { id, od: m.index, dlzka: m[0].length }
  }
  return prve && kategorie.find((k) => k.id === prve.id)
}

// ─────────── spolu ───────────

const upratane = (t: string): string => t.replace(/\s+/g, ' ').replace(/^[\s,;:.–—-]+|[\s,;:–—(-]+$/g, '')

export function rozpoznajZapis(text: string, okolie: OkolieZapisu): RozpoznanyZapis {
  const { holy, miesta } = holyText(text)
  const s = SLOVA_ROZPOCTU[okolie.jazyk]
  const prazdne = (t: string, u: Usek | undefined): string => (u ? t.slice(0, u.od) + '\u0001'.repeat(u.po - u.od) + t.slice(u.po) : t)
  let den = najdiDen(holy, okolie)
  let suma = najdiSumu(prazdne(holy, den))
  if (!suma) {
    // „5. 12“ samé v riadku nie je deň, ale nedopísaná suma; deň bez sumy aj tak nič neznamená.
    suma = najdiSumu(holy)
    if (suma && den && suma.od < den.po && den.od < suma.po) den = undefined
  }
  // „káva 12.10 nájom 550“ neriešime; „12.10 nájom 550“ áno: pri dvoch číslach je to s bodkou deň, ak ním môže byť.
  if (!den && suma) {
    const m = new RegExp(`${PRED}(\\d{1,2})\\.(\\d{1,2})${PO}`, 'u').exec(holy)
    const datum = m && najblizsi(Number(m[1]), Number(m[2]), undefined, okolie.dnes)
    const ina = m && datum && najdiSumu(prazdne(holy, { od: m.index, po: m.index + m[0].length }))
    if (m && datum && ina) [den, suma] = [{ od: m.index, po: m.index + m[0].length, datum }, ina]
  }
  let zvysok = text
  for (const u of [suma, den].filter((x) => x !== undefined).sort((a, b) => b.od - a.od)) zvysok = `${zvysok.slice(0, miesta[u.od])} ${zvysok.slice(miesta[u.po])}`

  const slovo = (vzor: string): RegExpExecArray | null => new RegExp(String.raw`(?<![\p{L}\p{N}])(?:${vzor})(?![\p{L}\p{N}])`, 'u').exec(holyText(zvysok).holy)
  const vratka = slovo(s.vratka)
  const vratene = vratka !== null || slovo(s.vratene) !== null
  if (vratka) {
    const m = holyText(zvysok).miesta
    zvysok = `${zvysok.slice(0, m[vratka.index])} ${zvysok.slice(m[vratka.index + vratka[0].length])}`
  }
  const poznamka = upratane(zvysok)

  const minule = poznamka === '' ? undefined : [...okolie.zapisy].filter((t) => t.poznamka !== undefined && normalizuj(t.poznamka) === normalizuj(poznamka)).sort((a, b) => b.upravene - a.upravene)[0]
  const pamat = minule && okolie.kategorie.find((k) => k.id === minule.kategoria)
  const najdena = pamat ?? najdiKategoriu(normalizuj(poznamka), okolie)
  const druh: Transakcia['druh'] = suma?.plus ? 'prijem' : vratene ? 'vratka' : (najdena?.druh ?? 'vydavok')
  // „+50 potraviny“ je príjem, a ten kategóriu výdavkov mať nemôže.
  const kategoria = najdena?.druh === (druh === 'prijem' ? 'prijem' : 'vydavok') ? najdena : undefined
  const lenKategoria = kategoria !== undefined && normalizuj(okolie.nazov(kategoria)) === normalizuj(poznamka)
  return {
    druh,
    kategoria: kategoria?.id ?? OSTATNE[druh === 'prijem' ? 'prijem' : 'vydavok'],
    datum: den?.datum ?? denSuboru(okolie.dnes),
    ...(suma ? { suma: suma.suma } : {}),
    ...(suma?.mena ? { mena: suma.mena } : {}),
    ...(poznamka === '' || lenKategoria ? {} : { poznamka: velkeZaciatocne(poznamka) }),
  }
}
