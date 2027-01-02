// SPDX-License-Identifier: MPL-2.0
import type { DruhOdkazu, OdkazOdCloveka } from '@poznamkovnik/jadro'
import type { MenoIkony } from '../../prvky/ikony'

export const DRUHY = ['napad', 'chyba', 'doplnit', 'pochvala'] as const satisfies readonly DruhOdkazu[]
export const IKONY_DRUHOV: Readonly<Record<DruhOdkazu, MenoIkony>> = { napad: 'ziarovka', chyba: 'pozor', pochvala: 'srdce', doplnit: 'plus' }

export interface Skupiny {
  readonly podlaDruhu: readonly { readonly druh: DruhOdkazu; readonly odkazy: readonly OdkazOdCloveka[] }[]
  readonly vybavene: readonly OdkazOdCloveka[]
  readonly necitatelne: readonly OdkazOdCloveka[]
}

/** Nápady, chyby, čo doplniť a pochvaly, v každej neprečítané hore a potom najnovšie. Vybavené sú zvlášť. */
export function rozdel(odkazy: readonly OdkazOdCloveka[]): Skupiny {
  const zoradene = [...odkazy].sort((a, b) => Number(a.precitane) - Number(b.precitane) || b.prislo - a.prislo)
  const otvorene = zoradene.filter((x) => !x.vybavene)
  return {
    podlaDruhu: DRUHY.map((druh) => ({ druh, odkazy: otvorene.filter((x) => x.druh === druh) })).filter((s) => s.odkazy.length > 0),
    vybavene: zoradene.filter((x) => x.vybavene && x.druh !== undefined).sort((a, b) => b.prislo - a.prislo),
    necitatelne: otvorene.filter((x) => x.druh === undefined),
  }
}
