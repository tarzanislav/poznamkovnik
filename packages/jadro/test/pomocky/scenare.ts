// SPDX-License-Identifier: MPL-2.0
import { type Bajty, type IdHex, textNaBajty } from '@poznamkovnik/protokol'
import { LoroDoc, LoroList, LoroMap, LoroText } from 'loro-crdt'
import type { PriestorJadra } from '../../src/moduly/priestor'
import type { OtvorenaPoznamka, Polozka } from '../../src/rozhranie'
import { zabal } from '../../src/sifrovanie/obalky'
import { pockaj } from './cas'
import { ServerVPamati } from './server'
import { pridajClena, sparuj, Zariadenie, zosynchronizovane } from './zariadenie'

/** Dve zariadenia jedného účtu, spárované a zosynchronizované. */
export async function dveZariadenia(): Promise<{ s: ServerVPamati; a: Zariadenie; b: Zariadenie }> {
  const s = new ServerVPamati()
  const a = new Zariadenie('A', s)
  const b = new Zariadenie('B', s)
  await a.novyUcet('Mama')
  await zosynchronizovane(a)
  await sparuj(a, b)
  await zosynchronizovane(a, b)
  return { s, a, b }
}

export type Clenovia = Record<string, 'dospely' | 'dieta' | 'zariadenie'>

/** Rodina: A je hlavný účet, ostatní vstúpili QR kódom. */
export async function rodina<K extends string>(clenovia: Record<K, 'dospely' | 'dieta' | 'zariadenie'>): Promise<{ s: ServerVPamati; a: Zariadenie; r: IdHex } & Record<K, Zariadenie>> {
  const s = new ServerVPamati()
  const a = new Zariadenie('A', s)
  await a.novyUcet('Mama')
  await pockaj(a.jadro.rodina.zaloz('Naša rodina'))
  await zosynchronizovane(a)
  const von: Record<string, Zariadenie> = {}
  for (const [meno, rola] of Object.entries(clenovia) as [K, 'dospely' | 'dieta' | 'zariadenie'][]) {
    const z = new Zariadenie(meno, s)
    await pridajClena(a, z, `Osoba ${meno}`, rola)
    von[meno] = z
  }
  await zosynchronizovane(a, ...Object.values(von))
  return { s, a, r: a.jadro.rodina.priestor.hodnota()!.info.hodnota().id, ...(von as Record<K, Zariadenie>) }
}

export const sukromny = (z: Zariadenie): PriestorJadra => z.jadro.sukromny!
export const rodinny = (z: Zariadenie): PriestorJadra => z.jadro.rodina.priestor.hodnota() as PriestorJadra

export const polozky = (p: PriestorJadra, zoznam = p.zoznamy.predvoleny.hodnota()): Promise<readonly Polozka[]> => pockaj(p.zoznamy.polozky(zoznam).pripravene())
export const nazvy = async (p: PriestorJadra, zoznam?: string): Promise<string[]> => (await polozky(p, zoznam)).map((x) => x.nazov)

/** Napíše text do editora tak, ako to robí väzba: priamo do LoroText a commit. */
export function pis(o: OtvorenaPoznamka, text: string): void {
  const doc = o.dokument as LoroDoc
  const deti = (o.kontajner as LoroMap).get('children') as LoroList
  const blok = deti.get(deti.length - 1) as LoroMap
  const obsah = blok.get('children') as LoroList
  const t = obsah.length === 0 ? obsah.insertContainer(0, new LoroText()) : (obsah.get(0) as LoroText)
  t.insert(t.length, text)
  doc.commit({ origin: 'loroSyncPlugin' })
}

/** Obálka, akú by poslal upravený klient: platný podpis zariadenia, ľubovoľný obsah a hlavička. */
export function podvrhnuta(
  z: Zariadenie,
  o: { priestor: IdHex; dok: IdHex; okruh: 0 | 1; epocha: number; kluc: Uint8Array; druh?: 1 | 3 | 4; text?: Uint8Array | string; hned?: boolean },
): Bajty {
  const { kluce } = z.jadro.toto
  return zabal(
    o.priestor,
    { druh: o.druh ?? 1, dok: o.dok, okruh: o.okruh, epocha: o.epocha, zariadenie: kluce.id, hned: o.hned ?? false },
    o.kluc,
    kluce.podpis.tajny,
    typeof o.text === 'string' ? textNaBajty(o.text) : (o.text ?? new Uint8Array()),
  )
}

/** Export dokumentu s jedným poľom hlavičky; obsah pre podvrhnuté obálky. */
export function zmenaHlavicky(druh: string, polia: Record<string, unknown>): Uint8Array {
  const d = new LoroDoc()
  d.getMap('meta').set('druh', druh)
  for (const [k, h] of Object.entries(polia)) d.getMap('hlavicka').set(k, h as never)
  d.commit()
  return d.export({ mode: 'update' })
}
