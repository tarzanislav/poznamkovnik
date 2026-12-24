// SPDX-License-Identifier: MPL-2.0
//
// Projekcia: malý výťah z dokumentu, z ktorého sa stavajú zoznamy bez otvárania dokumentov
// (0002 §4.4). Dá sa kedykoľvek zahodiť a postaviť znova z obsahu.

import type { LoroDoc, LoroMap } from 'loro-crdt'
import { uryvokTela } from '../telo'

/** Zvýš pri každej zmene tvaru; staré projekcie sa po štarte postavia znova (0001 §7 bod 7). */
export const VERZIA_PROJEKCIE = 1

/** Čitateľná fotka k poznámke (0017); obrázok je v koreňovej mape `obrazok`, na zoznamy ide len hlavička. */
export const DOKUMENT_FOTKY = 'fotka'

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
    // Recept je malý a zoznam receptov, hľadanie aj jedálniček ho potrebujú celý; otvárať kvôli tomu každý dokument by trvalo.
    case 'recept': {
      const h = mapaPoli(doc, 'hlavicka')
      return { ...h, jedla_dna: mnozina(h['jedla_dna']), stitky: mnozina(h['stitky']), suroviny: doc.getMovableList('suroviny').toJSON(), kroky: doc.getMovableList('kroky').toJSON(), prilohy_info: mapaPoli(doc, 'prilohy_info') }
    }
    case DOKUMENT_FOTKY:
      return mapaPoli(doc, 'hlavicka')
    default:
      return undefined
  }
}

/** Dokument, ktorý prišiel, kým v zariadení bola staršia verzia aplikácie; jeho druh nepoznala, a preto nemá výťah. */
export const chybaVytah = (r: { readonly druh: string; readonly hlavicka?: unknown }): boolean => (r.druh === 'recept' || r.druh === DOKUMENT_FOTKY) && r.hlavicka === undefined

export interface PridelenaUloha {
  readonly komu: string
  readonly pridelil: string
  readonly kedy: number
  readonly videne: boolean
}

/** Dokument, v ktorom sa záznamy prideľujú jednotlivo. */
export const jeDokumentUloh = (druh: string): boolean => druh === 'pripomienky' || druh === 'terminy'

/** Pridelené veci, ktoré nikto nezmazal. Aj vybavené: kto ju potom pridelí ďalšiemu, chce, aby sa o tom dozvedel. */
export function prideleneHlavicky(zaznamy: Readonly<Record<string, unknown>>): Readonly<Record<string, PridelenaUloha>> {
  const von: Record<string, PridelenaUloha> = {}
  for (const [id, h] of Object.entries(zaznamy)) {
    const { komu, pridelil, pridelene, videne, zmazane } = (h ?? {}) as Record<string, unknown>
    if (typeof komu !== 'string' || zmazane !== undefined) continue
    von[id] = { komu, pridelil: typeof pridelil === 'string' ? pridelil : '', kedy: typeof pridelene === 'number' ? pridelene : 0, videne: videne !== undefined }
  }
  return von
}

/** Dokument, ktorý sa maže celý, s košom a náhrobkom (0001 §8). */
export const jeCelyDokument = (druh: string): boolean => druh === 'poznamka' || druh === 'zoznam' || druh === 'recept' || druh === 'rozpocet-zaklad' || druh === DOKUMENT_FOTKY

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

/**
 * Zmazania, ktoré nikto nezrušil: obnovenie ruší len tie, o ktorých zariadenie pri ňom vedelo. Po zmazaní,
 * obnovení a novom zmazaní platí len to posledné; keď dokument zmazali dvaja naraz, platia obe.
 */
export function platneZmazania(doc: LoroDoc): ReadonlySet<number> {
  const zmazania: { readonly peer: string; readonly poradie: number; readonly cas: number }[] = []
  const obnovenia: { readonly peer: string; readonly poradie: number; readonly predtym: ReadonlyMap<string, number> }[] = []
  for (const zmena of doc.exportJsonUpdates(undefined, undefined, false).changes) {
    const { peer } = idOperacie(zmena.id)
    for (const { container, content, counter } of zmena.ops) {
      const c = content as { readonly type: string; readonly key?: unknown; readonly value?: unknown }
      if (container !== 'cid:root-hlavicka:Map' || c.key !== 'zmazane') continue
      if (c.type === 'insert' && typeof c.value === 'number') zmazania.push({ peer, poradie: counter, cas: c.value })
      else if (c.type === 'delete') obnovenia.push({ peer, poradie: counter, predtym: doc.frontiersToVV(zmena.deps.map(idOperacie)).toJSON() as Map<string, number> })
    }
  }
  const zrusene = (z: (typeof zmazania)[number]): boolean => obnovenia.some((o) => z.poradie < (o.peer === z.peer ? o.poradie : (o.predtym.get(z.peer) ?? 0)))
  return new Set(zmazania.filter((z) => !zrusene(z)).map((z) => z.cas))
}

function idOperacie(id: string): { peer: `${number}`; counter: number } {
  const [counter, peer] = id.split('@')
  return { peer: peer as `${number}`, counter: Number(counter) }
}

export const zmazaneOd = (hlavicka: unknown): number | undefined => {
  const z = (hlavicka as { zmazane?: unknown } | undefined)?.zmazane
  return typeof z === 'number' ? z : undefined
}
