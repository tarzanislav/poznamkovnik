// SPDX-License-Identifier: MPL-2.0
// Meniny podľa mena. Kalendár má Prehľad, zdrobneniny (Katka → Katarína) sú navyše a treba ich len tu.

import { type DenVRoku, najdiMeniny, type Zdrobneniny } from '@poznamkovnik/jadro'
import { KALENDARE } from '../prehlad/meniny'

export type KrajinaMenin = 'SK' | 'CZ'
export const KRAJINY_MENIN: readonly KrajinaMenin[] = ['SK', 'CZ']
export const jeKrajinaMenin = (k: unknown): k is KrajinaMenin => k === 'SK' || k === 'CZ'

let zdrobneniny: Readonly<Record<KrajinaMenin, Zdrobneniny>> | undefined
export async function pripravMeniny(): Promise<void> {
  const [SK, CZ] = await Promise.all([import('../../../../obsah/meniny/zdrobneniny-sk.json'), import('../../../../obsah/meniny/zdrobneniny-cz.json')])
  zdrobneniny ??= { SK: SK.default, CZ: CZ.default }
}

const najdene = new Map<string, ReturnType<typeof najdiMeniny>>()
/** Pri písaní sa pýta po každom znaku, preto sa odpoveď pamätá. */
export function meninyMena(meno: string, krajina: KrajinaMenin): ReturnType<typeof najdiMeniny> {
  const kluc = `${krajina}|${meno}`
  if (!najdene.has(kluc)) {
    if (najdene.size > 200) najdene.clear()
    najdene.set(kluc, najdiMeniny(meno, KALENDARE[krajina] ?? {}, zdrobneniny?.[krajina] ?? {}))
  }
  return najdene.get(kluc)
}

export const jeKrstneMeno = (slovo: string): boolean => KRAJINY_MENIN.some((k) => meninyMena(slovo, k) !== undefined)

/** Polia osoby pre meniny podľa kalendára; keď kalendár meno nepozná, ostane aspoň krajina, aby sa po oprave mena našli. */
export const meninyDo = (meno: string, krajina: KrajinaMenin | undefined): { readonly krajina_menin?: KrajinaMenin; readonly meniny?: DenVRoku } => {
  if (krajina === undefined) return {}
  const dni = meninyMena(meno, krajina)?.dni
  return { krajina_menin: krajina, ...(dni === undefined ? {} : { meniny: dni[0]! }) }
}
