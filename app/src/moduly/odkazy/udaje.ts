// SPDX-License-Identifier: MPL-2.0
// Údaje o zariadení k odkazu „Niečo nefunguje“. Človek vidí presne tento text a presne tento text odíde.
// Vstup zámerne nemá nič, v čom by mohol byť obsah, názov zariadenia, meno alebo číslo účtu.

import type { StavSynchronizacie } from '@poznamkovnik/jadro'
import type { Vzhlad } from '../../lib/vzhlad.svelte'
import { menoProstredia } from '../../platforma/web'
import type { Texty } from '../../texty/sk'

export interface VstupUdajov {
  readonly verzia: string
  readonly platforma: string
  readonly agent: string
  readonly dotyk: number
  readonly vzhlad: Vzhlad
  /** Chýba, keď sa aplikácia nespustila. */
  readonly sync?: Pick<StavSynchronizacie, 'stav' | 'caka' | 'plne' | 'cakaNaKluc' | 'nezobrazitelneZmeny' | 'kod'>
  readonly chyby: readonly string[]
}

/** „Android 16, Chrome 158“. Model telefónu ani presné číslo zostavy sem nepatria. */
export function systemAPrehliadac(agent: string, dotyk: number): string {
  const [system = '', prehliadac] = menoProstredia(agent, dotyk).split(', ')
  const verziaSystemu = (/Android (\d+)/.exec(agent) ?? /(?:iPhone OS|CPU OS) (\d+)/.exec(agent) ?? (dotyk > 1 ? /Version\/(\d+)/.exec(agent) : null))?.[1]
  const verziaPrehliadaca = (/Edg\/(\d+)/.exec(agent) ?? /Firefox\/(\d+)/.exec(agent) ?? /SamsungBrowser\/(\d+)/.exec(agent) ?? /Chrome\/(\d+)/.exec(agent) ?? /Version\/(\d+)/.exec(agent))?.[1]
  const s = verziaSystemu && /^(Android|iPhone|iPad)$/.test(system) ? `${system} ${verziaSystemu}` : system
  return prehliadac ? `${s}, ${prehliadac}${verziaPrehliadaca ? ` ${verziaPrehliadaca}` : ''}` : s
}

export function udajeOZariadeni(u: VstupUdajov, t: Texty): string {
  const n = t.odkazy.udajeNazvy
  const sync = u.sync && [u.sync.stav, u.sync.caka > 0 && String(u.sync.caka), u.sync.plne && 'plne', u.sync.cakaNaKluc && 'kluc', u.sync.nezobrazitelneZmeny && 'verzia', u.sync.kod !== undefined && t.sync.ine.kod(u.sync.kod)].filter(Boolean).join(', ')
  const riadky: readonly (readonly [string, string])[] = [
    [n.verzia, `${u.verzia} (${u.platforma})`],
    [n.system, systemAPrehliadac(u.agent, u.dotyk)],
    [n.jazyk, u.vzhlad.jazyk],
    [n.vzhlad, `${u.vzhlad.farba}, ${u.vzhlad.rezim}, ${u.vzhlad.pismo}, ${u.vzhlad.riadky}`],
    [n.odosielanie, sync || n.ziadne],
    [n.chyby, u.chyby.join('; ') || n.ziadne],
  ]
  return riadky.map(([k, h]) => `${k}: ${h}`).join('\n')
}
