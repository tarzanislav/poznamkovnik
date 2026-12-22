// SPDX-License-Identifier: MPL-2.0
// Čo o odosielaní povedať človeku. Nikdy netvrdí, že je niečo odoslané alebo zálohované, ak nie je.

import type { StavSynchronizacie } from '@poznamkovnik/jadro'
import type { MenoIkony } from '../prvky/ikony'
import type { Texty } from '../texty/sk'
import { obnovaServera } from './cas'

export interface PopisStavu {
  /** `vsetko` = nič nečaká a server to potvrdil; `caka` = je to len v zariadení; `pozor` = treba si všimnúť. */
  readonly druh: 'vsetko' | 'caka' | 'pozor'
  readonly ikona: MenoIkony
  /** Pár slov do lišty. */
  readonly kratko: string
  /** Celá veta. */
  readonly dlho: string
}

export function popisStavu(s: StavSynchronizacie, teraz: number, t: Texty): PopisStavu {
  const y = t.sync
  const caka = s.caka > 0 ? y.caka(s.caka) : ''
  if (s.stav === 'stara_verzia') return { druh: 'pozor', ikona: 'pozor', kratko: y.staraVerziaKratko, dlho: y.staraVerzia }
  if (s.plne) return { druh: 'pozor', ikona: 'pozor', kratko: y.plneKratko, dlho: y.plne }
  switch (s.stav) {
    case 'pozastavene':
      return { druh: 'caka', ikona: 'caka', kratko: y.pozastaveneKratko, dlho: y.pozastavene(obnovaServera(teraz, t)) }
    case 'chyba':
      return { druh: 'pozor', ikona: 'pozor', kratko: y.chybaKratko, dlho: y.chyba }
    case 'offline':
      return { druh: 'caka', ikona: 'oblak', kratko: caka || y.offline, dlho: caka ? `${y.offline}. ${caka}.` : `${y.offline}.` }
    case 'synchronizuje':
      return { druh: 'caka', ikona: 'caka', kratko: caka || y.synchronizuje, dlho: caka ? `${caka}.` : y.synchronizuje }
    case 'synchronizovane':
      // Aj pripojené zariadenie môže mať zmeny, ktoré server ešte nepotvrdil.
      return s.caka > 0
        ? { druh: 'caka', ikona: 'caka', kratko: caka, dlho: `${caka}.` }
        : { druh: 'vsetko', ikona: 'odoslane', kratko: y.synchronizovane, dlho: `${y.synchronizovane}.` }
  }
}
