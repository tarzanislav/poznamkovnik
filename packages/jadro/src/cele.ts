// SPDX-License-Identifier: MPL-2.0
//
// Časť jadra, ktorá bez knižnice dokumentov (Loro) nefunguje. Načíta sa samostatne (otvor.ts), aby sa pri prvom
// otvorení na pomalom internete nečakalo na nič, čo na uvítanie, založenie účtu a písanie netreba.

import { JadroImpl, type VstupJadra } from './jadro'
import { ParovanieUctu } from './ucet/pripojenie'
import { citajZariadenie } from './ucet/zariadenie'

/** Párovanie a jadro nad jednou databázou a jedným zámkom. */
export function zloz(v: Omit<VstupJadra, 'z' | 'parovanie'>): { readonly parovanie: ParovanieUctu; otvorUlozene(zaznam: Uint8Array): Promise<JadroImpl> } {
  const parovanie: ParovanieUctu = new ParovanieUctu(v.p, (z) => JadroImpl.otvor({ ...v, z, parovanie }))
  return {
    parovanie,
    otvorUlozene: async (zaznam) => parovanie.otvor(await citajZariadenie(zaznam)),
  }
}
