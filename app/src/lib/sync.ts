// SPDX-License-Identifier: MPL-2.0
// Čo o odosielaní povedať človeku. Nikdy netvrdí, že je niečo odoslané alebo zálohované, ak nie je.

import type { Cerstvost, Id, StavSynchronizacie } from '@poznamkovnik/jadro'
import type { MenoIkony } from '../prvky/ikony'
import type { Texty } from '../texty/sk'
import { naOkraj, obnovaServera } from './cas'

export interface PopisStavu {
  /** `vsetko` = nič nečaká a server to potvrdil; `caka` = je to len v zariadení; `pozor` = treba si všimnúť. */
  readonly druh: 'vsetko' | 'caka' | 'pozor'
  readonly ikona: MenoIkony
  /** Pár slov do lišty. */
  readonly kratko: string
  /** Celá veta. */
  readonly dlho: string
}

export interface PopisCerstvosti {
  readonly aktualne: boolean
  readonly ikona: MenoIkony
  readonly text: string
  /** Zoznam, ktorý človek písal, ešte neodišiel a nemusí odísť, kým je aplikácia otvorená. */
  readonly neodisiel?: string
}

/** Z kedy je to, na čo sa človek v zozname pozerá, a či už jeho zmeny odišli. */
export function popisCerstvosti(c: Cerstvost, zoznam: Id, stav: StavSynchronizacie['stav'], teraz: number, t: Texty): PopisCerstvosti {
  const y = t.sync
  const caka = c.caka.includes(zoznam)
  if (c.aktualne) return { aktualne: true, ikona: caka ? 'caka' : 'odoslane', text: caka ? y.synchronizuje : y.aktualne }
  const neodisiel = caka ? { neodisiel: y.zoznamNeodisiel } : {}
  if (stav === 'synchronizuje' || stav === 'synchronizovane') return { aktualne: false, ikona: 'caka', text: y.overuje, ...neodisiel }
  const kedy = c.k === undefined ? undefined : naOkraj(c.k, teraz, t)
  const text = kedy === undefined ? y.nestiahnute : stav === 'offline' ? y.bezSignalu(kedy) : y.stavZ(kedy)
  return { aktualne: false, ikona: 'oblak', text, ...neodisiel }
}

export function popisStavu(s: StavSynchronizacie, teraz: number, t: Texty): PopisStavu {
  const y = t.sync
  const caka = s.caka > 0 ? y.caka(s.caka) : ''
  if (s.stav === 'stara_verzia') return { druh: 'pozor', ikona: 'pozor', kratko: y.staraVerziaKratko, dlho: y.staraVerzia }
  if (s.kod === 5) return { druh: 'pozor', ikona: 'pozor', kratko: y.plneZariadenieKratko, dlho: y.plneZariadenie }
  if (s.plne) return { druh: 'pozor', ikona: 'pozor', kratko: y.plneKratko, dlho: y.plne }
  switch (s.stav) {
    case 'pozastavene':
      return { druh: 'caka', ikona: 'caka', kratko: y.pozastaveneKratko, dlho: y.pozastavene(obnovaServera(teraz, t)) }
    case 'chyba':
      return { druh: 'pozor', ikona: 'pozor', kratko: y.chybaKratko, dlho: y.chyba }
    case 'offline':
      return { druh: 'caka', ikona: 'oblak', kratko: caka || y.offline, dlho: caka ? `${y.offline}. ${caka}.` : `${y.offline}.` }
    case 'synchronizuje':
      return { druh: 'caka', ikona: 'caka', kratko: caka || y.synchronizuje, dlho: s.kod === 1 ? y.pomale : caka ? `${caka}.` : y.synchronizuje }
    case 'synchronizovane':
      // Aj pripojené zariadenie môže mať zmeny, ktoré server ešte nepotvrdil.
      return s.caka > 0
        ? { druh: 'caka', ikona: 'caka', kratko: caka, dlho: `${caka}.` }
        : s.fotkyBezMiesta > 0
          ? { druh: 'caka', ikona: 'caka', kratko: y.fotkyBezMiestaKratko, dlho: y.fotkyBezMiesta(s.fotkyBezMiesta) }
        : { druh: 'vsetko', ikona: 'odoslane', kratko: y.synchronizovane, dlho: `${y.synchronizovane}.` }
  }
}
