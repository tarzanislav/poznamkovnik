// SPDX-License-Identifier: MPL-2.0
//
// Kľúčenka: kľúče a semienka okruhov rodiny (0003 §3). Zariadenia účtu si ju odovzdávajú cez
// dokument `ucet` v súkromnom priestore; spoločné zariadenie ju má v úschove. Dostane sa do nej
// len kľúč, ktorý som sám vyrobil, dostal pri párovaní, alebo prišiel v overenom balíku.

import { type Bajty, type IdHex, naB64, rovnakeBajty, zB64 } from '@poznamkovnik/protokol'
import type { LoroMap } from 'loro-crdt'
import { objekt, textAleboNic } from '../dokumenty/hodnoty'
import type { KlucOkruhu } from '../sifrovanie/balik'

export interface KluceRodinnehoOkruhu {
  readonly semienko: Bajty
  /** Podľa epochy, vzostupne. */
  readonly kluce: readonly KlucOkruhu[]
}

export interface ZaznamKlucenky {
  readonly priestor: IdHex
  /** Karta zakladateľa, ktorú som si pripol pri vstupe. */
  readonly kartaZakladatela: Bajty
  /** Hlava reťaze, ktorú som určite videl; kratšia alebo iná reťaz je podozrivá. */
  readonly hlava: { readonly n: number; readonly odtlacok: Bajty }
  readonly okruhy: Partial<Record<0 | 1, KluceRodinnehoOkruhu>>
}

export function pridajKluc(o: KluceRodinnehoOkruhu | undefined, semienko: Bajty, k: KlucOkruhu): KluceRodinnehoOkruhu {
  if (o !== undefined && !rovnakeBajty(o.semienko, semienko)) throw new Error('iné semienko okruhu')
  const kluce = [...(o?.kluce.filter((x) => x.epocha !== k.epocha) ?? []), k].sort((a, b) => a.epocha - b.epocha)
  return { semienko, kluce }
}

// ───────── Zápis v JSON (úschova spoločného zariadenia, párovanie) ─────────

export interface KlucenkaJson {
  readonly priestor: string
  readonly karta: string
  readonly hlava: { readonly n: number; readonly odtlacok: string }
  readonly okruhy: readonly { readonly okruh: 0 | 1; readonly semienko: string; readonly kluce: readonly { readonly e: number; readonly k: string; readonly n: number }[] }[]
}

export const doJson = (z: ZaznamKlucenky, lenOkruhy: readonly (0 | 1)[] = [0, 1]): KlucenkaJson => ({
  priestor: z.priestor,
  karta: naB64(z.kartaZakladatela),
  hlava: { n: z.hlava.n, odtlacok: naB64(z.hlava.odtlacok) },
  okruhy: lenOkruhy.flatMap((okruh) => {
    const o = z.okruhy[okruh]
    return o === undefined ? [] : [{ okruh, semienko: naB64(o.semienko), kluce: o.kluce.map((k) => ({ e: k.epocha, k: naB64(k.kluc), n: k.n })) }]
  }),
})

/** Prísne čítanie; pri čomkoľvek nečakanom vyhodí chybu. */
export function zJson(j: unknown): ZaznamKlucenky {
  const o = objekt(j)
  const h = objekt(o['hlava'])
  const okruhy: Partial<Record<0 | 1, KluceRodinnehoOkruhu>> = {}
  if (!Array.isArray(o['okruhy'])) throw new Error('kľúčenka')
  for (const x of o['okruhy'].map(objekt)) {
    const okruh = x['okruh']
    if ((okruh !== 0 && okruh !== 1) || !Array.isArray(x['kluce'])) throw new Error('kľúčenka')
    const kluce = x['kluce'].map(objekt).map((k): KlucOkruhu => ({ epocha: cele(k['e']), kluc: bajty32(k['k']), n: cele(k['n']) }))
    if (kluce.length === 0) throw new Error('kľúčenka')
    okruhy[okruh] = { semienko: bajty32(x['semienko']), kluce: kluce.sort((a, b) => a.epocha - b.epocha) }
  }
  const priestor = o['priestor']
  if (typeof priestor !== 'string' || !/^[0-9a-f]{32}$/u.test(priestor)) throw new Error('kľúčenka')
  return { priestor, kartaZakladatela: zB64(String(o['karta'])), hlava: { n: cele(h['n']), odtlacok: bajty32(h['odtlacok']) }, okruhy }
}

const cele = (h: unknown): number => {
  if (!Number.isSafeInteger(h) || (h as number) < 0) throw new Error('kľúčenka')
  return h as number
}
const bajty32 = (h: unknown): Bajty => zB64(String(h), 32)

// ───────── Zápis v dokumente `ucet` ─────────

/** Kľúč v mape `klucenka`: `priestor|okruh`; každá epocha je samostatná nedeliteľná hodnota. */
export function zapisDoDokumentu(m: LoroMap, z: ZaznamKlucenky): void {
  for (const okruh of [0, 1] as const) {
    const o = z.okruhy[okruh]
    if (o === undefined) continue
    const v = m.ensureMergeableMap(`${z.priestor}|${okruh}`)
    const nastav = (k: string, h: string): void => {
      if (v.get(k) !== h) v.set(k, h)
    }
    nastav('druh', 'rodina')
    nastav('semienko', naB64(o.semienko))
    nastav('karta_zakladatela', naB64(z.kartaZakladatela))
    const kluce = v.ensureMergeableMap('kluce')
    for (const k of o.kluce) {
      // Novší kľúč tej istej epochy nahradil ten, ktorý poznal odobratý člen; naspäť sa neprepíše.
      const je = objekt(kluce.get(String(k.epocha)))['n']
      if (typeof je !== 'number' || je < k.n) kluce.set(String(k.epocha), { kluc: naB64(k.kluc), n: k.n })
    }
    // Podstrčený kľúč, ktorý toto zariadenie už vyhodilo (`jePodstrceny`): vyššia epocha, a predsa starší.
    for (const e of kluce.keys()) {
      const n = objekt(kluce.get(e))['n']
      if (o.kluce.every((k) => String(k.epocha) !== e) && o.kluce.some((k) => k.epocha < Number(e) && typeof n === 'number' && k.n > n)) kluce.delete(e)
    }
    const hlava = objekt(v.get('hlava'))
    if (typeof hlava['n'] !== 'number' || hlava['n'] < z.hlava.n) v.set('hlava', { n: z.hlava.n, odtlacok: naB64(z.hlava.odtlacok) })
    if (v.get('zmazane') !== undefined) v.delete('zmazane')
  }
}

/** Odchod z rodiny: kľúče sa vyprázdnia, mapa ostáva (0001 §3 zásada 7.5). */
export function vymazZDokumentu(m: LoroMap, priestor: IdHex, cas: number): void {
  for (const okruh of [0, 1] as const) {
    const kluc = `${priestor}|${okruh}`
    if (m.get(kluc) === undefined) continue
    const v = m.ensureMergeableMap(kluc)
    for (const p of ['semienko', 'karta_zakladatela', 'hlava']) if (v.get(p) !== undefined) v.delete(p)
    const kluce = v.ensureMergeableMap('kluce')
    for (const e of kluce.keys()) kluce.delete(e)
    v.set('zmazane', cas)
  }
}

export function zDokumentu(mapa: Readonly<Record<string, unknown>>): ZaznamKlucenky[] {
  const podlaPriestoru = new Map<string, { karta: string; hlava: { n: number; odtlacok: string }; okruhy: KlucenkaJson['okruhy'][number][] }>()
  for (const [kluc, h] of Object.entries(mapa)) {
    const v = objekt(h)
    const [priestor, cisloOkruhu] = kluc.split('|')
    const semienko = textAleboNic(v['semienko'])
    const karta = textAleboNic(v['karta_zakladatela'])
    if (v['zmazane'] !== undefined || v['druh'] !== 'rodina' || semienko === undefined || karta === undefined) continue
    if (priestor === undefined || (cisloOkruhu !== '0' && cisloOkruhu !== '1')) continue
    const kluce = Object.entries(objekt(v['kluce'])).map(([e, k]) => ({ e: Number(e), k: String(objekt(k)['kluc']), n: Number(objekt(k)['n']) }))
    if (kluce.length === 0) continue
    const hlava = v['hlava'] as { n: number; odtlacok: string }
    const z = podlaPriestoru.get(priestor) ?? { karta, hlava, okruhy: [] }
    if (objekt(hlava)['n'] !== undefined && hlava.n > z.hlava.n) z.hlava = hlava
    z.okruhy.push({ okruh: Number(cisloOkruhu) as 0 | 1, semienko, kluce })
    podlaPriestoru.set(priestor, z)
  }
  const von: ZaznamKlucenky[] = []
  for (const [priestor, z] of podlaPriestoru) {
    try {
      von.push(zJson({ priestor, ...z }))
    } catch {
      // Neúplný záznam (napr. práve prichádza zo synchronizácie); doplní sa s ďalšou zmenou.
    }
  }
  return von
}
