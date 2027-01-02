// SPDX-License-Identifier: MPL-2.0
// Platforma: aplikácia pre Windows (obal Tauri, src-tauri/src/windows). Čo WebView2 robí ako prehliadač (súbory, tlač,
// schránka, fotoaparát), je z web.ts; kľúče, upozornenia a ikonu pri hodinách má obal.

import { Channel } from '@tauri-apps/api/core'
import { sledujVzhlad, volaj } from './android'
import { Aktualizacie, naChybu, telefonAndroid, ukon, uschovaAndroid, type Volaj } from './android-most'
import type { ObalPlatformy, UdalostListka } from './rozhranie'
import { webovaPlatforma } from './web'

type Sprava = 'upozornenie' | 'zapis' | 'zavrete' | 'koniec'

export const jeObalWindows = (): boolean => '__TAURI_INTERNALS__' in window

interface Informacie {
  readonly zariadenie: string
  readonly aktualizuje_sa: boolean
}

export function windowsPlatforma(): ObalPlatformy {
  sledujVzhlad()

  const informacie = volaj<Informacie>('informacie')
  const aktualizujeSa = () => informacie.then((i) => i.aktualizuje_sa, () => false)
  let postup: ((podiel: number) => void) | undefined
  const stiahni = () => volaj('aktualizacia_stiahni', { postup: new Channel<number>((podiel) => postup?.(podiel)) })
  const aktualizacie = new Aktualizacie(((prikaz, udaje) => (prikaz === 'aktualizacia_stiahni' ? stiahni() : volaj(prikaz, udaje))) as Volaj, {
    teraz: () => Date.now(),
    navrat: async () => {},
    pamat: localStorage,
    priPostupe(prijemca) {
      postup = prijemca
      return () => (postup = undefined)
    },
    sama: true,
  })
  const skontroluj = async () => void ((await aktualizujeSa()) && (await aktualizacie.skontroluj()))
  setTimeout(() => void skontroluj(), 5_000)
  // Aplikácia beží pri hodinách aj celé dni; častejšie než raz za niekoľko hodín sa nepýta (android-most.ts).
  setInterval(() => void skontroluj(), 30 * 60_000)

  const prijemcovia: Partial<Record<Sprava, () => unknown>> = {}
  const telefon = telefonAndroid(volaj, (prijemca) => {
    prijemcovia.upozornenie = prijemca
    return () => delete prijemcovia.upozornenie
  })

  return {
    ...webovaPlatforma(true),
    platforma: 'windows',
    async nazovZariadenia() {
      const { zariadenie } = await informacie
      return zariadenie ? `Windows, ${zariadenie}` : 'Windows'
    },
    uschova: uschovaAndroid(volaj),
    vieZdielat: false,
    zdielaj: async () => 'nejde',
    instalacia: () => 'netreba',
    televizor: () => ukon(volaj('televizor')),

    priNovejVerzii: (prijemca) => aktualizacie.priNovej(prijemca),
    skontrolujVerziu: async () => ((await aktualizujeSa()) ? aktualizacie.skontrolujHned() : { stav: 'rucne' }),
    pripravNovuVerziu: (prijemca, zrus) => aktualizacie.priprav(prijemca, zrus),
    prejdiNaNovuVerziu: () => aktualizacie.prejdi(),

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
      aktualizujeSa,
      povedz: (nadpis, text, zvuk = false) => ukon(volaj('povedz', { nadpis, text, zvuk })),
      zvuk: (ano) => volaj('zvuk', { ano }),
      spustanie: (zapnut) => volaj<boolean>('spustanie', { zapnut }),
      skratka: (skratka) =>
        volaj('skratka', { skratka }).then(
          () => 'hotovo' as const,
          (chyba) => (naChybu(chyba).kod === 'obsadena' ? 'obsadena' : 'nejde'),
        ),
      ukazOkno: () => volaj('ukaz'),
      listky: {
        pocuvaj: (prijemca) => volaj('listky_pocuvaj', { kanal: new Channel<UdalostListka>(prijemca) }),
        otvor: (novy, vzhlad) => volaj('listok_otvor', { novy, ...vzhlad }),
        posli: (cislo, text) => volaj('listok_posli', { cislo, text }),
        ukaz: (cislo, dopredu) => volaj('listok_ukaz', { cislo, dopredu }),
        vzhlad: (cislo, vzhlad) => volaj('listok_vzhlad', { cislo, ...vzhlad }),
        zavri: (cislo) => volaj('listok_zavri', { cislo }),
        vyberSubory: (cislo) => volaj('subory_vyber', { cislo }),
        otvorSubor: (id) =>
          volaj<void>('subor_otvor', { id }).then(
            () => 'hotovo' as const,
            (chyba) => (naChybu(chyba).kod === 'niet' ? 'niet' : 'nejde'),
          ),
        ponechajSubory: (ids) => volaj('subory_ponechaj', { ids }),
        otvorOdkaz: (adresa) =>
          volaj<void>('odkaz_otvor', { adresa }).then(
            () => 'hotovo' as const,
            () => 'nejde' as const,
          ),
      },
    },
  }
}
