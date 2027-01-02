// SPDX-License-Identifier: MPL-2.0
// Čo lístok vie od hlavného okna a ako mu odpovedá. Úložisko, kľúče ani internet nemá.

import { Channel, invoke } from '@tauri-apps/api/core'
import { kniznica } from '../lib/loro'
import { nastavVzhlad } from '../lib/vzhlad.svelte'
import { type CastNaListku, type DlazdicaNaListku, type DoListka, type DruhListka, type DenNaListku, type OdListka, poRade, type PrecoNie, type SkupinaUloh, type VecNaListku } from './spravy'
import type { TextNaListku } from './text-na-listku'

let farba = $state(0)
let zvuk = $state(false)
let kresba = $state<string>()
let hlavicka = $state.raw<{ readonly druh: DruhListka; readonly nazov: string; readonly meno: string }>()
let text = $state.raw<TextNaListku>()
let nejde = $state<'obsah' | 'ina'>()
let veci = $state.raw<readonly VecNaListku[]>()
let ulohy = $state.raw<readonly SkupinaUloh[]>()
let dni = $state.raw<readonly DenNaListku[]>()
let citanie = $state.raw<{ readonly casti: readonly CastNaListku[]; readonly prazdne: string }>()
let dlazdice = $state.raw<readonly DlazdicaNaListku[]>([])
/** Prečo sa odkaz alebo súbor nepridal či neotvoril. */
let dlazdicaNejde = $state<PrecoNie>()
let zlyhalo = $state(false)
/** Napísané, čo ešte nie je v zariadení. */
let caka = $state(false)
/** Vec, ktorá sa na zoznam nedostala; vráti sa do poľa. */
let vratene = $state('')

export const stav = {
  get farba() {
    return farba
  },
  /** `undefined`: podľa druhu lístka; prázdna: žiadna. */
  get kresba() {
    return kresba
  },
  get zvuk() {
    return zvuk
  },
  get hlavicka() {
    return hlavicka
  },
  get text() {
    return text
  },
  get nejde() {
    return nejde
  },
  get veci() {
    return veci
  },
  get ulohy() {
    return ulohy
  },
  get dni() {
    return dni
  },
  get citanie() {
    return citanie
  },
  get dlazdice() {
    return dlazdice
  },
  get dlazdicaNejde() {
    return dlazdicaNejde
  },
  set dlazdicaNejde(preco) {
    dlazdicaNejde = preco
  },
  get caka() {
    return caka
  },
  get zlyhalo() {
    return zlyhalo
  },
  set zlyhalo(ano) {
    zlyhalo = ano
  },
  get vratene() {
    return vratene
  },
  set vratene(co) {
    vratene = co
  },
}

const odovzdaj = poRade((s: OdListka) => invoke('plugin:listok|povedz', { text: JSON.stringify(s) }))
/** Keď hlavné okno neodpovedá, človek sa to má dozvedieť; text ostáva na lístku. */
export const povedz = (s: OdListka): void => void odovzdaj(s).then((ano) => {
  if (ano || s.co === 'pise' || s.co === 'dotyk' || s.co === 'praca') return
  zlyhalo = true
  if (s.co === 'zmena') text?.neulozene()
})

/** Kým človek drží tlačidlo myši; ďalej ťahá okno Windows. */
export const tahaj = (): void => void invoke('plugin:listok|tahaj').catch(() => {})
export const posun = (o: { x?: number; y?: number; sirka?: number; vyska?: number }): void => void invoke('plugin:listok|posun', { o: { x: 0, y: 0, sirka: 0, vyska: 0, ...o } }).catch(() => {})

let pripravaTextu: Promise<unknown> | undefined

async function prijmi(s: DoListka): Promise<void> {
  switch (s.co) {
    case 'vzhlad':
      farba = s.farba
      zvuk = s.zvuk
      kresba = s.kresba
      return void (await nastavVzhlad(s.vzhlad))
    case 'hlavicka':
      hlavicka = s
      document.title = s.meno
      return
    case 'text':
      nejde = undefined
      if (text) return text.pridaj(s.zmeny)
      // Knižnica dokumentov a editor sú veľké; nákup ich nepotrebuje.
      await (pripravaTextu ??= kniznica.priprav())
      text = (await import('./text-na-listku')).textNaListku(s.zmeny, s.lenCitanie, povedz, (ano) => (caka = ano))
      return
    case 'ulozene':
      zlyhalo = false
      return text?.ulozene(s.verzia)
    case 'nejde':
      nejde = s.preco
      return
    case 'nakup':
      veci = s.veci
      return
    case 'ulohy':
      ulohy = s.skupiny
      return
    case 'dni':
      dni = s.dni
      return
    case 'citanie':
      citanie = s
      return
    case 'dlazdice':
      dlazdice = s.dlazdice
      return
    case 'dlazdicaNejde':
      dlazdicaNejde = s.preco
      return
    case 'zlyhalo':
      zlyhalo = true
      if (s.text !== undefined) vratene = s.text
      else text?.neulozene()
      return
    case 'dopis':
      // Nečaká sa tu: potvrdenie, na ktoré `dopis` čaká, príde ako ďalšia správa.
      return void (text?.dopis() ?? Promise.resolve()).then(() => povedz({ co: 'dopisane' }))
  }
}

export function pripoj(): Promise<unknown> {
  // Po jednej a v poradí: prvý text čaká na knižnicu a zmena, ktorá príde medzitým, ho nesmie predbehnúť.
  let rad: Promise<unknown> = Promise.resolve()
  const kanal = new Channel<string>((sprava) => (rad = rad.then(() => prijmi(JSON.parse(sprava) as DoListka)).catch((e) => console.error(e))))
  return invoke('plugin:listok|pripoj', { kanal }).then(() => povedz({ co: 'som_tu' }))
}
