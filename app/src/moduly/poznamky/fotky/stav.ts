// SPDX-License-Identifier: MPL-2.0
// Kde fotka je a kto ju vidí. Hovorí sa len to, čo zariadenie naozaj vie.

import type { Okruh, Priloha } from '@poznamkovnik/jadro'
import type { TextyFotiek } from '../../../texty/fotky/sk'

/** `ostatni`: vidia ju všetci, čo poznámku, a väčšia je tu; `zmensena`: dostal som ju od iného zariadenia. */
export type StavFotky = 'ostatni' | 'zmensena' | 'lenTu' | 'bezMiesta' | 'neprisla' | 'inde'

export function stavFotky(f: Pick<Priloha, 'zdielana' | 'originalTu' | 'preVsetkych'>): StavFotky {
  if (f.zdielana) return f.originalTu ? 'ostatni' : 'zmensena'
  if (f.originalTu) return f.preVsetkych ? 'bezMiesta' : 'lenTu'
  return f.preVsetkych ? 'neprisla' : 'inde'
}

export function popisStavu(s: StavFotky, komu: 'ja' | Okruh, t: TextyFotiek): string {
  if (s !== 'ostatni') return t[s]
  return komu === 'ja' ? t.vidimJa : komu === 'dospeli' ? t.vidiaDospeli : t.vidiRodina
}
