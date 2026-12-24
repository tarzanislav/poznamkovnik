// SPDX-License-Identifier: MPL-2.0
// Jediné miesto, kde sa vyberá platforma.

import { pocas, zacniCinnost } from '../lib/pokoj'
import { androidPlatforma, jeObalAndroid } from './android'
import type { ObalPlatformy } from './rozhranie'
import { webovaPlatforma } from './web'
import { jeObalWindows, windowsPlatforma } from './windows'

/** Úkony systému, počas ktorých sa aplikácia nesmie sama obnoviť, sa hlásia na jednom mieste pre všetky obrazovky. */
function soStrazou(p: ObalPlatformy): ObalPlatformy {
  const soZaciatkom = async (nazov: string, zapni: () => Promise<() => void>) => {
    const koniec = zacniCinnost(nazov)
    try {
      const vypni = await zapni()
      return () => (koniec(), vypni())
    } catch (chyba) {
      koniec()
      throw chyba
    }
  }
  return {
    ...p,
    zdielaj: (co) => pocas('zdielanie', () => p.zdielaj(co)),
    ulozSubor: (nazov, obsah) => pocas('ukladanie_suboru', () => p.ulozSubor(nazov, obsah)),
    vytlac: () => pocas('tlac', () => p.vytlac()),
    otvorFotoaparat: (video) => soZaciatkom('fotoaparat', () => p.otvorFotoaparat(video)),
    nechajSvietit: () => soZaciatkom('obchod', () => p.nechajSvietit()),
  }
}

export const platforma: ObalPlatformy = soStrazou(__WINDOWS__ && jeObalWindows() ? windowsPlatforma() : jeObalAndroid() ? androidPlatforma() : webovaPlatforma())

export type { Instalacia, NovaVerzia, ObalPlatformy, Skratka, VysledokKontroly, VysledokUkonu, WebPush } from './rozhranie'
