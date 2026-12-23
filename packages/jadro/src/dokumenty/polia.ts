// SPDX-License-Identifier: MPL-2.0
//
// Čítanie a zapisovanie polí podľa 0001 §3 zásada 7. Vnorený kontajner pod kľúčom mapy sa v celom
// jadre zakladá len cez `ensureMergeable*`; inak by z dvoch súbežne založených ostal jeden (B4).

import { LoroList, LoroMap, LoroMovableList, LoroText } from 'loro-crdt'
import { Chyba } from '../chyby'
import { NAJVACSI_ZAPIS } from './spravca'
import { mnozina } from './projekcie'

/** Zapíše pole; `null` a `undefined` ho vyprázdnia. Hodnota je jedna (nedeliteľná). */
export function nastavPole(m: LoroMap, kluc: string, hodnota: unknown): void {
  if (hodnota === undefined || hodnota === null) {
    if (m.get(kluc) !== undefined) m.delete(kluc)
  } else {
    m.set(kluc, hodnota as never)
  }
}

/** Množina ako mapa `prvok → true`; zapíše len rozdiel, aby sa súbežné pridania spojili. */
export function nastavMnozinu(m: LoroMap, kluc: string, prvky: readonly string[]): void {
  const v = m.ensureMergeableMap(kluc)
  const maju = new Set(prvky)
  for (const je of mnozina(v.toJSON())) if (!maju.has(je)) v.set(je, false)
  for (const p of maju) if (v.get(p) !== true) v.set(p, true)
}

/** Vymaže hodnoty mapy. Vnorené mapy ostanú prázdne: ich kľúč sa mazať nesmie (0001 §3 zásada 7.5). */
export function vyprazdniMapu(m: LoroMap): void {
  for (const k of m.keys()) {
    const h = m.get(k)
    if (h instanceof LoroMap) vyprazdniMapu(h)
    else m.delete(k)
  }
}

/** Skopíruje aktuálny stav mapy (bez histórie) do inej mapy, aj polia, ktoré táto verzia nepozná. */
export function kopirujMapu(z: LoroMap, do_: LoroMap, bez: ReadonlySet<string> = new Set()): void {
  for (const k of z.keys()) {
    if (bez.has(k)) continue
    const h = z.get(k)
    if (h instanceof LoroMap) kopirujMapu(h, do_.ensureMergeableMap(k))
    else if (h instanceof LoroText) do_.ensureMergeableText(k).applyDelta(h.toDelta() as never)
    else if (h instanceof LoroMovableList) kopirujZoznam(h, do_.ensureMergeableMovableList(k))
    else if (h instanceof LoroList) kopirujZoznam(h, do_.ensureMergeableList(k))
    else if (h !== undefined) do_.set(k, h as never)
  }
}

export function kopirujZoznam(z: LoroList | LoroMovableList, do_: LoroList | LoroMovableList): void {
  for (const h of z.toArray()) {
    const kde = do_.length
    if (h instanceof LoroMap) kopirujMapu(h, do_.insertContainer(kde, new LoroMap()))
    else if (h instanceof LoroText) do_.insertContainer(kde, new LoroText()).applyDelta(h.toDelta() as never)
    else if (h instanceof LoroMovableList) kopirujZoznam(h, do_.insertContainer(kde, new LoroMovableList()))
    else if (h instanceof LoroList) kopirujZoznam(h, do_.insertContainer(kde, new LoroList()))
    else do_.insert(kde, h as never)
  }
}

// ───────── Čítanie s predvolenou hodnotou (0001 §7 bod 4) ─────────

export const text = (h: unknown, predvolene = ''): string => (typeof h === 'string' ? h : predvolene)
export const textAleboNic = (h: unknown): string | undefined => (typeof h === 'string' ? h : undefined)
export const cislo = (h: unknown, predvolene = 0): number => (typeof h === 'number' && Number.isFinite(h) ? h : predvolene)
export const cisloAleboNic = (h: unknown): number | undefined => (typeof h === 'number' && Number.isFinite(h) ? h : undefined)
export const anoAleboNic = (h: unknown): boolean | undefined => (typeof h === 'boolean' ? h : undefined)
export const objekt = (h: unknown): Record<string, unknown> =>
  typeof h === 'object' && h !== null && !Array.isArray(h) ? (h as Record<string, unknown>) : {}
export const zoznamTextov = (h: unknown): string[] => (Array.isArray(h) ? h.filter((x) => typeof x === 'string') : [])

/** Vypustí polia bez hodnoty, aby v objektoch rozhrania neboli kľúče s `undefined`. */
export function bezPrazdnych<T extends object>(o: T): T {
  for (const k of Object.keys(o)) if ((o as Record<string, unknown>)[k] === undefined) delete (o as Record<string, unknown>)[k]
  return o
}

const kodovac = new TextEncoder()

/** Odmietne vstup, ktorý by sa nezmestil do jednej obálky, skôr než sa čokoľvek zapíše. */
export function overVelkost(vstup: unknown): void {
  let znakov = 0
  const prejdi = (h: unknown): void => {
    if (typeof h === 'string') znakov += h.length
    else if (Array.isArray(h)) h.forEach(prejdi)
    else if (typeof h === 'object' && h !== null) Object.values(h).forEach(prejdi)
  }
  prejdi(vstup)
  // Znak má v UTF-8 najviac 3 bajty na jednotku UTF-16; presne sa počíta, len keď na tom záleží.
  if (znakov * 3 <= NAJVACSI_ZAPIS) return
  if (kodovac.encode(JSON.stringify(vstup)).length > NAJVACSI_ZAPIS) throw new Chyba('plne', 'zmena je väčšia než 4 MB')
}

/** Id od modulu: UUID s pomlčkami aj bez nich je to isté Id dokumentu. */
export function idDokumentuZModulu(id: string): string {
  const h = id.replaceAll('-', '').toLowerCase()
  if (!/^[0-9a-f]{32}$/u.test(h)) throw new Chyba('neplatne', 'Id nie je UUID')
  return h
}
