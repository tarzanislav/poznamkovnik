// SPDX-License-Identifier: MPL-2.0
//
// Časť jadra, ktorá bez knižnice dokumentov (Loro) nefunguje. Načíta sa samostatne (otvor.ts), aby sa pri prvom
// otvorení na pomalom internete nečakalo na nič, čo na uvítanie, založenie účtu a písanie netreba.

import { JadroImpl, type VstupJadra } from './jadro'
import { ParovanieUctu } from './ucet/pripojenie'
import { nacitajZariadenie } from './ucet/zariadenie'

/** Párovanie a jadro nad jednou databázou a jedným zámkom. */
export function zloz(v: Omit<VstupJadra, 'z' | 'parovanie'>): { readonly parovanie: ParovanieUctu; otvorUlozene(): Promise<JadroImpl> } {
  const parovanie: ParovanieUctu = new ParovanieUctu(v.p, (z) => JadroImpl.otvor({ ...v, z, parovanie }))
  return {
    parovanie,
    otvorUlozene: async () => {
      const z = await nacitajZariadenie(v.p.uschova)
      if (z === undefined) throw new Error('účet v zariadení nie je')
      return parovanie.otvor(z)
    },
  }
}
