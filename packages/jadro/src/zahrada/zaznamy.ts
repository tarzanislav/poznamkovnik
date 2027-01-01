// SPDX-License-Identifier: MPL-2.0
//
// Záhradka (0030): tvar záznamov, rovnaký v jadre aj v jeho náhrade. Všetko sú čisté funkcie.

import { Chyba } from '../chyby'
import { objekt } from '../dokumenty/hodnoty'
import { denZDatumu } from '../pripomienky/cas'
import type { Datum, IdClena, MiestoOzdoby, StavZahrady, VyliataKvapka, ZasadenaRastlina } from '../rozhranie'

type Surovy = Readonly<Record<string, unknown>>

export const PRAZDNA_ZAHRADA: StavZahrady = { rastliny: [], kvapky: [], ozdoby: {} }
/** Toľko dní dozadu sa kvapky ešte dajú vyliať, preto sa toľko dní musí dať zistiť, ktoré už vyliate sú. */
export const KVAPKA_CAKA_DNI = 7
/** Poistka: keď niekto zasadil dávno a nikdy neobral, staršie štvrťroky sa nečítajú. */
const NAJVIAC_STVRTROKOV = 12

const jeMeno = (h: unknown): h is string => typeof h === 'string' && /^[a-z][a-z-]{0,29}$/u.test(h)
const jeClen = (h: unknown): h is string => typeof h === 'string' && /^[\da-z-]{1,100}$/iu.test(h)
const jeCislo = (h: unknown): h is number => Number.isInteger(h) && (h as number) > 0 && (h as number) < 100_000

const zle = (co: string): never => {
  throw new Chyba('neplatne', co)
}

// ───────── Rastliny: `<druh>|<deň zasadenia>|<deň obratia>` ─────────

export const zapisRastlinu = (r: Pick<ZasadenaRastlina, 'druh' | 'zasadene' | 'obrate'>): string => [r.druh, r.zasadene, ...(r.obrate === undefined ? [] : [r.obrate])].join('|')

function precitajRastlinu(h: unknown): Pick<ZasadenaRastlina, 'druh' | 'zasadene' | 'obrate'> | undefined {
  const [druh, zasadene, obrate] = typeof h === 'string' ? h.split('|') : []
  if (!jeMeno(druh) || denZDatumu(zasadene) === undefined) return undefined
  return { druh, zasadene: zasadene!, ...(denZDatumu(obrate) === undefined ? {} : { obrate: obrate! }) }
}

/** Člen → poradové číslo → rastlinka. Čo nemá správny tvar, sa neukáže. */
export function rastlinyZDat(h: unknown): readonly ZasadenaRastlina[] {
  return Object.entries(objekt(h)).flatMap(([clen, jeho]) =>
    jeClen(clen) ? Object.entries(objekt(jeho)).flatMap(([n, r]) => {
      const x = precitajRastlinu(r)
      return x !== undefined && jeCislo(Number(n)) ? [{ clen, cislo: Number(n), ...x }] : []
    }).sort((a, b) => a.cislo - b.cislo) : [],
  )
}

export function overZasadenie(druh: unknown, moje: readonly ZasadenaRastlina[]): number {
  if (!jeMeno(druh)) zle('druh')
  const posledna = moje.at(-1)
  if (posledna !== undefined && posledna.obrate === undefined) zle('na záhone ešte niečo rastie')
  return (posledna?.cislo ?? 0) + 1
}

// ───────── Kvapky: vec, ktorá ju dala → rastlinka, na ktorú sa vyliala ─────────

/** `<deň>|<odtlačok veci>`: tá istá vec v ten istý deň má na každom zariadení ten istý kľúč, preto dá kvapku len raz. */
const KLUC = /^(\d{4})-(\d\d)-(\d\d)\|([\da-z]{4,10})$/u

export const stvrtrok = (den: Datum): string => `${den.slice(0, 4)}-${Math.ceil(Number(den.slice(5, 7)) / 3)}`

/** Kam kvapka patrí: štvrťrok (dokument) a kľúč v ňom. Rozhoduje deň v kľúči, nie deň polievania, inak by dve zariadenia písali inam. */
export function rozlozKluc(kluc: string): { readonly kedy: string; readonly kluc: string } {
  const m = KLUC.exec(kluc)
  if (m === null || denZDatumu(kluc.slice(0, 10)) === undefined) return zle('kvapka')
  return { kedy: stvrtrok(kluc.slice(0, 10)), kluc: `${m[2]}${m[3]}${m[4]}` }
}

/** Vlastná rastlinka je len číslo, cudzia `<začiatok Id člena>.<číslo>`; v dokumente je takých tisíc ročne. */
export const zapisCiel = (kto: IdClena, r: Pick<ZasadenaRastlina, 'clen' | 'cislo'>): string | number => (r.clen === kto ? r.cislo : `${r.clen.slice(0, 8)}.${r.cislo}`)

export function kvapkyZDat(kedy: string, h: unknown, rastliny: readonly ZasadenaRastlina[]): readonly VyliataKvapka[] {
  const clenovia = [...new Set(rastliny.map((r) => r.clen))]
  return Object.entries(objekt(h)).flatMap(([kto, jeho]) =>
    jeClen(kto) ? Object.entries(objekt(jeho)).flatMap(([k, ciel]): VyliataKvapka[] => {
      const m = /^(\d\d)(\d\d)([\da-z]{4,10})$/u.exec(k)
      const den = m === null ? '' : `${kedy.slice(0, 4)}-${m[1]}-${m[2]}`
      if (m === null || denZDatumu(den) === undefined) return []
      const [zaciatok = '', cislo] = typeof ciel === 'string' ? ciel.split('.') : [kto, ciel]
      const clen = typeof ciel === 'number' ? kto : clenovia.find((c) => c.startsWith(zaciatok) && zaciatok.length === 8)
      return clen !== undefined && jeCislo(Number(cislo)) ? [{ kto, kluc: `${den}|${m[3]}`, clen, cislo: Number(cislo) }] : []
    }) : [],
  )
}

/** Štvrťroky, v ktorých môžu byť kvapky rastliniek, čo ešte rastú, a kvapky posledných dní. Staršie sa neotvárajú. */
export function potrebneStvrtroky(rastliny: readonly ZasadenaRastlina[], dnes: Datum): readonly string[] {
  const najstarsia = rastliny.filter((r) => r.obrate === undefined).reduce((d, r) => (r.zasadene < d ? r.zasadene : d), dnes)
  const od = stvrtrok(new Date((denZDatumu(najstarsia)! - KVAPKA_CAKA_DNI) * 86_400_000).toISOString().slice(0, 10))
  const von: string[] = []
  for (let [rok, q] = stvrtrok(dnes).split('-').map(Number) as [number, number]; von.length < NAJVIAC_STVRTROKOV && `${rok}-${q}` >= od; q === 1 ? ((q = 4), rok--) : q--) von.unshift(`${rok}-${q}`)
  return von
}

// ───────── Ozdoby: meno → `<x>,<y>` v tisícinách trávnika ─────────

export function overOzdobu(meno: unknown, m: MiestoOzdoby | null): string | null {
  if (!jeMeno(meno)) zle('ozdoba')
  if (m === null) return null
  const v = [m.x, m.y].map((h) => Math.round(h * 1000))
  if (v.some((h) => !(h >= 0 && h <= 1000))) zle('miesto')
  return v.join(',')
}
export const ozdobyZDat = (h: unknown): StavZahrady['ozdoby'] =>
  Object.fromEntries(
    Object.entries(objekt(h)).flatMap(([meno, kde]) => {
      const m = typeof kde === 'string' ? /^(\d{1,4}),(\d{1,4})$/u.exec(kde) : null
      return m !== null && jeMeno(meno) ? [[meno, { x: Math.min(1, Number(m[1]) / 1000), y: Math.min(1, Number(m[2]) / 1000) }] as const] : []
    }),
  )

// ───────── Prenos do iného priestoru (odchod z rodiny, záloha, založenie rodiny) ─────────

/** Moje rastlinky a kvapky na tej, čo ešte rastie, pod mojím Id v cieli. Čo je v cieli ďalej, ostáva. */
export function naPrenos(z: StavZahrady, stareJa: IdClena, ciel: StavZahrady, ja: IdClena): { readonly rastliny: readonly ZasadenaRastlina[]; readonly kvapky: readonly VyliataKvapka[] } {
  const tam = new Map(ciel.rastliny.filter((r) => r.clen === ja).map((r) => [r.cislo, r]))
  const moje = z.rastliny.filter((r) => r.clen === stareJa)
  const rastliny = moje.filter((r) => tam.get(r.cislo) === undefined || (r.obrate !== undefined && tam.get(r.cislo)!.obrate === undefined)).map((r) => ({ ...r, clen: ja }))
  // Tá istá rastlinka môže byť na oboch miestach (záloha rodiny aj môjho priestoru): vtedy sa len doplnia jej kvapky.
  const rastu = new Set(moje.filter((r) => r.obrate === undefined && (tam.get(r.cislo) ?? r).obrate === undefined && (tam.get(r.cislo) ?? r).druh === r.druh).map((r) => r.cislo))
  const uzSu = new Set(ciel.kvapky.filter((k) => k.kto === ja).map((k) => k.kluc))
  return { rastliny, kvapky: z.kvapky.filter((k) => k.clen === stareJa && rastu.has(k.cislo) && !uzSu.has(k.kluc)).map((k) => ({ ...k, kto: ja, clen: ja })) }
}

/** Zo zálohy: neznámy tvar sa vynechá, záznamy sa čítajú rovnako ako z dokumentu. */
export function zahradaZoZalohy(h: unknown): StavZahrady {
  const z = objekt(h) as Surovy
  const pole = (x: unknown): readonly Surovy[] => (Array.isArray(x) ? x.map(objekt) : [])
  const rastliny = pole(z['rastliny']).flatMap((r): ZasadenaRastlina[] => {
    const x = precitajRastlinu(zapisRastlinu(r as unknown as ZasadenaRastlina))
    return x !== undefined && jeClen(r['clen']) && jeCislo(r['cislo']) ? [{ clen: r['clen'], cislo: r['cislo'], ...x }] : []
  })
  const kvapky = pole(z['kvapky']).filter((k) => KLUC.test(String(k['kluc'])) && denZDatumu(String(k['kluc']).slice(0, 10)) !== undefined && jeClen(k['kto']) && jeClen(k['clen']) && jeCislo(k['cislo'])) as unknown as readonly VyliataKvapka[]
  return { rastliny, kvapky, ozdoby: {} }
}
