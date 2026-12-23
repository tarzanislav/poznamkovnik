// SPDX-License-Identifier: MPL-2.0
//
// Projekcia: malý výťah z dokumentu, z ktorého sa stavajú zoznamy bez otvárania dokumentov
// (0002 §4.4). Dá sa kedykoľvek zahodiť a postaviť znova z obsahu.

import type { LoroDoc, LoroMap } from 'loro-crdt'
import { uryvokTela } from '../telo'

/** Zvýš pri každej zmene tvaru; staré projekcie sa po štarte postavia znova (0001 §7 bod 7). */
export const VERZIA_PROJEKCIE = 1

export type Polia = Readonly<Record<string, unknown>>

const mapaPoli = (doc: LoroDoc, koren: string): Record<string, unknown> => doc.getMap(koren).toJSON() as Record<string, unknown>

/** Množina uložená ako mapa `prvok → true` (0001 §3 zásada 7.2). */
export function mnozina(h: unknown): string[] {
  if (typeof h !== 'object' || h === null) return []
  return Object.entries(h)
    .filter(([, je]) => je === true)
    .map(([k]) => k)
    .sort()
}

export function projekcia(druh: string, doc: LoroDoc): Polia | undefined {
  switch (druh) {
    case 'poznamka': {
      const h = mapaPoli(doc, 'hlavicka')
      return { ...h, stitky: mnozina(h['stitky']), prilohy: mnozina(h['prilohy']), uryvok: uryvokTela(doc), prilohy_info: mapaPoli(doc, 'prilohy_info') }
    }
    case 'zoznam': {
      const polozky = doc.getMovableList('polozky')
      let odskrtnute = 0
      for (let i = 0; i < polozky.length; i++) if ((polozky.get(i) as LoroMap).get('odskrtnute') === true) odskrtnute++
      return { ...mapaPoli(doc, 'hlavicka'), pocetPoloziek: polozky.length, pocetOdskrtnutych: odskrtnute, prilohy_info: mapaPoli(doc, 'prilohy_info') }
    }
    default:
      return undefined
  }
}

/** Dokument, ktorý sa maže celý, s košom a náhrobkom (0001 §8). */
export const jeCelyDokument = (druh: string): boolean => druh === 'poznamka' || druh === 'zoznam' || druh === 'recept' || druh === 'rozpocet-zaklad'

/** Všetky časy, s ktorými bol dokument niekedy zmazaný, aj keď ho potom niekto obnovil. */
export function casyZmazani(doc: LoroDoc): ReadonlySet<number> {
  const casy = new Set<number>()
  for (const zmena of doc.exportJsonUpdates().changes) {
    for (const { container, content } of zmena.ops) {
      const c = content as { readonly type: string; readonly key?: unknown; readonly value?: unknown }
      if (container === 'cid:root-hlavicka:Map' && c.type === 'insert' && c.key === 'zmazane' && typeof c.value === 'number') casy.add(c.value)
    }
  }
  return casy
}

export const zmazaneOd = (hlavicka: unknown): number | undefined => {
  const z = (hlavicka as { zmazane?: unknown } | undefined)?.zmazane
  return typeof z === 'number' ? z : undefined
}
