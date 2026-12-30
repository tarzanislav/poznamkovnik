// SPDX-License-Identifier: MPL-2.0
//
// Spoločné pre skúšky fotiek v poznámkach a v receptoch.

import { objekt } from '../../src/dokumenty/hodnoty'
import type { IdPrilohy } from '../../src/rozhranie'
import type { RiadokDokumentu } from '../../src/ulozisko/databaza'
import { pockaj, posun } from './cas'
import type { ServerVPamati } from './server'
import { type Zariadenie, zosynchronizovane } from './zariadenie'

export const DEN = 86_400_000
let poradie = 0
/** Obrázok, ktorý sa nedá stlačiť a každý je iný. */
export const obrazok = (bajtov: number, type = 'image/webp'): Blob => {
  let x = 0x9e3779b9 ^ (++poradie * 0x01000193)
  const b = Uint8Array.from({ length: bajtov }, () => ((x = Math.imul(x ^ (x >>> 15), 0x2c1b3c6d) + 0x297a2d39) >>> 13) & 255)
  return new Blob([b], { type })
}
export const bajty = async (b: Blob | undefined): Promise<Uint8Array | undefined> => (b === undefined ? undefined : new Uint8Array(await b.arrayBuffer()))
export const vidi = async (z: Zariadenie, id: IdPrilohy, kde?: string): Promise<Uint8Array | undefined> => bajty(await pockaj(z.jadro.prilohy.nahlad(id, kde)))
export const riadkyFotiek = (z: Zariadenie, priestor: string): RiadokDokumentu[] => [...(z.jadro.spravca.riadky.get(priestor)?.values() ?? [])].filter((r) => r.druh === 'fotka')
export const zive = (z: Zariadenie, priestor: string): RiadokDokumentu[] => riadkyFotiek(z, priestor).filter((r) => !r.zmazaneTrvalo && objekt(r.hlavicka)['zmazane'] === undefined)
export const originalTu = async (z: Zariadenie, id: IdPrilohy): Promise<boolean> => (await pockaj(z.jadro.prilohy.obsah(id))) !== undefined
/** Uplynú dni so zavretou aplikáciou; server každý deň upratuje. */
export async function dni(kolko: number, s: ServerVPamati, ...z: Zariadenie[]): Promise<void> {
  for (const x of z) for (const c of [x.jadro.zlozkaSukromneho, x.jadro.zlozkaRodiny]) c?.sync.uspi()
  for (let i = 0; i < kolko; i++) {
    await posun(DEN, 3_600_000)
    s.posunDni(0)
  }
  for (const x of z) x.jadro.synchronizacia.teraz()
  await zosynchronizovane(...z)
}
