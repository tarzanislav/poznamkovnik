// SPDX-License-Identifier: MPL-2.0
// Platforma: aplikácia pre Windows (obal Tauri, src-tauri/src/windows). Čo WebView2 robí ako prehliadač (súbory, tlač,
// schránka, fotoaparát), je z web.ts; kľúče, upozornenia a ikonu pri hodinách má obal.

import { Channel } from '@tauri-apps/api/core'
import { sledujVzhlad, volaj } from './android'
import { naChybu, telefonAndroid, ukon, uschovaAndroid } from './android-most'
import type { ObalPlatformy } from './rozhranie'
import { webovaPlatforma } from './web'

type Sprava = 'upozornenie' | 'zapis' | 'zavrete' | 'koniec'

export const jeObalWindows = (): boolean => '__TAURI_INTERNALS__' in window

export function windowsPlatforma(): ObalPlatformy {
  sledujVzhlad()
  const prijemcovia: Partial<Record<Sprava, () => unknown>> = {}
  const telefon = telefonAndroid(volaj, (prijemca) => {
    prijemcovia.upozornenie = prijemca
    return () => delete prijemcovia.upozornenie
  })

  return {
    ...webovaPlatforma(true),
    platforma: 'windows',
    async nazovZariadenia() {
      const { zariadenie } = await volaj<{ zariadenie: string }>('informacie')
      return zariadenie ? `Windows, ${zariadenie}` : 'Windows'
    },
    uschova: uschovaAndroid(volaj),
    vieZdielat: false,
    zdielaj: async () => 'nejde',
    instalacia: () => 'netreba',

    priNovejVerzii: () => () => {},
    skontrolujVerziu: async () => ({ stav: 'rucne' }),
    prejdiNaNovuVerziu: async () => {},

    telefon: { ...telefon, budiky: { ...telefon.budiky, zmeskane: () => document.visibilityState !== 'visible' } },

    windows: {
      pripoj(slova, { zapis, zavrete, koniec }) {
        prijemcovia.zapis = zapis
        prijemcovia.zavrete = zavrete
        prijemcovia.koniec = () => koniec().catch(() => {}).then(() => volaj('ukonci'))
        // Kanál je na jedno použitie: keď obal dostane nový, starý ukončí.
        void volaj('pocuvaj', { kanal: new Channel<Sprava>((co) => void prijemcovia[co]?.()), slova }).catch(() => {})
      },
      odpoj: () => void volaj('odpoj').catch(() => {}),
      povedz: (nadpis, text) => ukon(volaj('povedz', { nadpis, text })),
      spustanie: (zapnut) => volaj<boolean>('spustanie', { zapnut }),
      skratka: (skratka) =>
        volaj('skratka', { skratka }).then(
          () => 'hotovo' as const,
          (chyba) => (naChybu(chyba).kod === 'obsadena' ? 'obsadena' : 'nejde'),
        ),
    },
  }
}
