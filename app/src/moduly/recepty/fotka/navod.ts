// SPDX-License-Identifier: MPL-2.0
import { menoProstredia } from '../../../platforma/web'

export type Navod = 'iphone' | 'android' | 'windows'

/** Návod, ktorý v tomto zariadení platí. Inde (Mac, Linux) všetky tri, lebo fotka je najskôr v telefóne. */
export function navody(agent: string, dotyk: number): readonly Navod[] {
  const meno = menoProstredia(agent, dotyk)
  if (meno.startsWith('iP')) return ['iphone']
  if (meno.startsWith('Android')) return ['android']
  if (meno.startsWith('Windows')) return ['windows']
  return ['iphone', 'android', 'windows']
}
export const MENA: Readonly<Record<Navod, string>> = { iphone: 'iPhone, iPad', android: 'Android', windows: 'Windows 11' }
