// SPDX-License-Identifier: MPL-2.0
//
// Register panelov Prehľadu. Nový panel = komponent, čo sleduje, a jeden riadok tu. Poradie platí, kým si ho človek
// nezmení; panel, ktorý pribudol neskôr, ide na koniec.

import type { Component } from 'svelte'
import type { Jazyk } from '../../texty/jazyky'
import type { TextyPrehladu } from '../../texty/prehlad/sk'
import Agenda from './Agenda.svelte'
import Dni from './Dni.svelte'
import Dnes from './Dnes.svelte'
import Nakupy from './Nakupy.svelte'
import Napady from './Napady.svelte'
import Pocasie from './Pocasie.svelte'
import Pripnute from './Pripnute.svelte'
import Rozpocet from './Rozpocet.svelte'
import Skola from './Skola.svelte'
import Ulohy from './Ulohy.svelte'
import Varime from './Varime.svelte'
import { sledujNakupy, sledujNapadyDna, sledujPeniaze, sledujPocasie, sledujPripnute, sledujSkolu, sledujVarime, type Spolocne, type ZdrojPanelu } from './zdroje.svelte'

export interface Panel<T extends ZdrojPanelu = ZdrojPanelu> {
  /** Ukladá sa v nastaveniach zariadenia, po vydaní sa nemení. */
  readonly id: string
  readonly nazov: (t: TextyPrehladu) => string
  /** S vypnutým modulom zmizne aj panel. */
  readonly modul?: string
  /** Kým si ho človek nezapne, neukáže sa. */
  readonly predvoleneVypnuty?: true
  /** Komu je tento modul zapnutý, tomu sa panel ukáže aj bez zapnutia. */
  readonly spoluS?: string
  /** V iných jazykoch sa neponúka. */
  readonly jazyky?: readonly Jazyk[]
  /** Na spoločnom rodinnom zariadení sa neponúka: opiera sa o nastavenie účtu. */
  readonly lenSukromne?: true
  /** Volá sa raz, pri otvorení Prehľadu. */
  readonly sleduj: (spolocne: Spolocne) => T
  readonly Obsah: Component<{ zdroj: T; spolocne: Spolocne; nazov: string }>
}
const panel = <T extends ZdrojPanelu>(p: Panel<T>) => p as unknown as Panel

export const PANELY: readonly Panel[] = [
  panel({
    id: 'dnes',
    nazov: (t) => t.panely.dnes,
    sleduj: (s) => ({
      get nacitane() {
        return s.krajina.nacitane
      },
      prazdny: false,
      svoje: false,
    }),
    Obsah: Dnes,
  }),
  // Dnes a zajtra; ďalšie dni týždňa sú v agende.
  panel({
    id: 'dni',
    nazov: (t) => t.panely.dni,
    modul: 'dni',
    sleduj: (s) => ({
      get dni() {
        return s.blizkeDni
      },
      get nacitane() {
        return s.ludia.nacitane
      },
      get prazdny() {
        return s.blizkeDni.length === 0
      },
      get svoje() {
        return s.ludia.dni.length > 0
      },
    }),
    Obsah: Dni,
  }),
  // Zapína sa výberom obce, dovtedy je prázdny a v poradí sa neukazuje (OknoPanelov.svelte).
  panel({ id: 'pocasie', nazov: (t) => t.panely.pocasie, sleduj: sledujPocasie, Obsah: Pocasie }),
  panel({ id: 'po_termine', nazov: (t) => t.panely.po_termine, modul: 'pripomienky', sleduj: (s) => ulohy(s, () => s.rozdelene.poTermine), Obsah: Ulohy }),
  panel({ id: 'moje', nazov: (t) => t.panely.moje, modul: 'pripomienky', sleduj: (s) => ulohy(s, () => s.rozdelene.moje), Obsah: Ulohy }),
  panel({
    id: 'agenda',
    nazov: (t) => t.panely.agenda,
    sleduj: (s) => ({
      get nacitane() {
        return s.ulohy.nacitane && s.krajina.nacitane && s.ludia.nacitane
      },
      // Kto pripomienky používa, má vidieť, že na týždeň nič nemá; ostatným by prázdny panel nič nepovedal.
      get prazdny() {
        return s.dni.length === 0 && !s.rozdelene.nieco && s.ludia.dni.length === 0
      },
      get svoje() {
        return s.rozdelene.nieco
      },
    }),
    Obsah: Agenda,
  }),
  panel({ id: 'varime', nazov: (t) => t.panely.varime, modul: 'recepty', sleduj: sledujVarime, Obsah: Varime }),
  panel({ id: 'nakupy', nazov: (t) => t.panely.nakupy, modul: 'nakupy', sleduj: sledujNakupy, Obsah: Nakupy }),
  panel({ id: 'pripnute', nazov: (t) => t.panely.pripnute, sleduj: sledujPripnute, Obsah: Pripnute }),
  // Nápady na prezretie raz za týždeň a jeden starší za deň; inak sa panel neukáže.
  panel({ id: 'napady', nazov: (t) => t.panely.napady, modul: 'napady', sleduj: sledujNapadyDna, Obsah: Napady }),
  // Na obrazovku sa pozerajú aj iní, preto peniaze ukáže, len kto chce.
  panel({ id: 'rozpocet', nazov: (t) => t.panely.rozpocet, modul: 'rozpocet', predvoleneVypnuty: true, sleduj: sledujPeniaze, Obsah: Rozpocet }),
  // Najbližšie školské prázdniny. Učiteľ ich má hneď, rodič si ich zapne; kraj sa vyberá pri zapnutí (OknoPanelov.svelte).
  panel({ id: 'skola', nazov: (t) => t.panely.skola, predvoleneVypnuty: true, spoluS: 'ucitel', jazyky: ['sk', 'cs'], lenSukromne: true, sleduj: sledujSkolu, Obsah: Skola }),
]

function ulohy(s: Spolocne, veci: () => Spolocne['rozdelene']['moje']) {
  return {
    get veci() {
      return veci()
    },
    get nacitane() {
      return s.ulohy.nacitane
    },
    get prazdny() {
      return veci().length === 0
    },
    get svoje() {
      return veci().length > 0
    },
  }
}
