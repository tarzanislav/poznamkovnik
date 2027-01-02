// SPDX-License-Identifier: MPL-2.0
//
// Čo si hovoria hlavné okno a lístok na ploche (docs/rozhodnutia/0023). Obe strany sú vždy z tej istej verzie aplikácie, tvar
// sa preto smie meniť. Hlavné okno lístku neverí: robí len to, čo je tu, a len s tou jednou vecou, ktorá je na lístku.

import type { DruhDna } from '@poznamkovnik/jadro'
import type { Vzhlad } from '../lib/vzhlad.svelte'
import { jeSymbol } from '../lib/symboly'
import { jeKresba } from './kresby'

/** `recept` a `jedalnicek` sú len na čítanie, `casti` sú dlaždice, ktoré otvoria vybrané obrazovky aplikácie (0033). */
export const DRUHY_LISTKOV = ['poznamka', 'zoznam', 'pripomienky', 'dni', 'nastenka', 'recept', 'jedalnicek', 'casti'] as const
export type DruhListka = (typeof DRUHY_LISTKOV)[number]

export interface VecNaListku {
  readonly id: string
  readonly nazov: string
  readonly mnozstvo: string
  readonly poznamka: string
  readonly odskrtnute: boolean
  /** Kto ju pridal, kým ju tu ešte nikto nevidel; prázdne, keď už nová nie je. */
  readonly nova: string
}

export interface SkupinaUloh {
  readonly nadpis: string
  readonly meska: boolean
  readonly veci: readonly { readonly id: string; readonly nazov: string; readonly kedy: string; readonly odskrtnute: boolean; /** Kto mi ju pridelil, kým som ju ešte nevidel. */ readonly nova: string; /** Práve prišiel jej čas a človek sa lístka ešte nedotkol. */ readonly teraz: boolean }[]
}
export interface DenNaListku {
  readonly id: string
  /** Druh dňa; podľa neho má obrázok. */
  readonly druh: DruhDna
  readonly nazov: string
  readonly popis: string
  readonly ostava: string
}

/** Kus receptu alebo jeden deň jedálnička: nadpis a pod ním riadky. */
export interface CastNaListku {
  readonly nadpis: string
  readonly cislovane?: true
  readonly riadky: readonly string[]
}

/** Odkaz, súbor z tohto počítača alebo fotka poznámky; `cast` je obrazovka aplikácie, `karticka` ostatné z nástenky (kód, oznam, pripnutá vec). */
export interface DlazdicaNaListku {
  readonly id: string
  readonly druh: 'odkaz' | 'subor' | 'fotka' | 'cast' | 'karticka'
  readonly nazov: string
  /** Kam odkaz naozaj vedie alebo prípona súboru. */
  readonly popis: string
  readonly symbol?: string
  readonly farba?: number
  /** Zmenšená fotka ako adresa `data:`, pri `cast` obrázok aplikácie. */
  readonly obrazok?: string
}

/** Hlavné okno → lístok. Bajty Loro idú ako base64. */
export type DoListka =
  | { readonly co: 'vzhlad'; readonly vzhlad: Vzhlad; readonly farba: number; readonly zvuk: boolean; /** Chýba, kým si ju človek nevybral. */ readonly kresba?: string }
  /** `meno` je názov pre čítačku; poznámka bez názvu sa volá podľa prvého riadka. */
  | { readonly co: 'hlavicka'; readonly druh: DruhListka; readonly nazov: string; readonly meno: string }
  /** Prvý raz celá poznámka, potom len to, čo v nej pribudlo inde. */
  | { readonly co: 'text'; readonly zmeny: string; readonly lenCitanie: boolean }
  /** Všetko po túto verziu je uložené v zariadení. */
  | { readonly co: 'ulozene'; readonly verzia: string }
  | { readonly co: 'nejde'; readonly preco: 'obsah' | 'ina' }
  | { readonly co: 'nakup'; readonly veci: readonly VecNaListku[] }
  /** Slová sú už v jazyku aplikácie; lístok k nim texty nemá. */
  | { readonly co: 'ulohy'; readonly skupiny: readonly SkupinaUloh[] }
  | { readonly co: 'dni'; readonly dni: readonly DenNaListku[] }
  /** `prazdne` povie, prečo tu nič nie je. */
  | { readonly co: 'citanie'; readonly casti: readonly CastNaListku[]; readonly prazdne: string }
  | { readonly co: 'dlazdice'; readonly dlazdice: readonly DlazdicaNaListku[] }
  /** Prečo sa odkaz alebo súbor nepridal alebo neotvoril. */
  | { readonly co: 'dlazdicaNejde'; readonly preco: PrecoNie }
  /** Čo sa z lístka nepodarilo urobiť; `text` je nenapísaná vec, ktorá sa má vrátiť do poľa. */
  | { readonly co: 'zlyhalo'; readonly text?: string }
  /** Aplikácia sa ide ukončiť alebo obnoviť: pošli, čo ešte neodišlo, a odpovedz `dopisane`. */
  | { readonly co: 'dopis' }

/** Lístok → hlavné okno. */
export type OdListka =
  | { readonly co: 'som_tu' }
  /** Obsah je na papieri, okno sa môže ukázať. */
  | { readonly co: 'nakreslene' }
  | { readonly co: 'zmena'; readonly zmeny: string; readonly verzia: string }
  | { readonly co: 'pise' }
  | { readonly co: 'dopisane' }
  | { readonly co: 'odskrtni'; readonly id: string; readonly ano: boolean }
  | { readonly co: 'pridaj'; readonly text: string }
  | { readonly co: 'farba'; readonly farba: number }
  | { readonly co: 'pridajOdkaz'; readonly text: string }
  /** Otvorí okno Windows na výber súborov. */
  | { readonly co: 'pridajSubor' }
  | { readonly co: 'otvorDlazdicu'; readonly id: string }
  | { readonly co: 'upravDlazdicu'; readonly id: string; readonly nazov: string; readonly symbol: string; readonly farba: number }
  | { readonly co: 'zmazDlazdice'; readonly ids: readonly string[] }
  | { readonly co: 'zvuk'; readonly ano: boolean }
  | { readonly co: 'kresba'; readonly kresba: string }
  /** Hlavné okno na tom, z čoho lístok je; `karticka` je kód alebo oznam z nástenky, ktorý sa má ukázať veľký. */
  | { readonly co: 'otvor'; readonly karticka?: string }
  | { readonly co: 'zloz' }
  /** Hlavné okno s výberom, čo ešte dať na plochu. */
  | { readonly co: 'pridajDalsi' }
  | { readonly co: 'zlozVsetky' }
  /** Človek do lístka vošiel alebo z neho odišiel. */
  | { readonly co: 'praca'; readonly zacal: boolean }
  /** Človek sa lístka dotkol; `rozpisane` je text v poli, ktorý ešte nikto neuložil. */
  | { readonly co: 'dotyk'; readonly rozpisane: boolean }

const NAJDLHSIA_VEC = 2000
export type PrecoNie = 'adresa' | 'druh' | 'niet' | 'plno' | 'nejde'

/** Prečíta správu z lístka; čomu nerozumie, to neplatí. */
export function precitaj(text: string): OdListka | undefined {
  let s: Record<string, unknown>
  try {
    s = JSON.parse(text) as Record<string, unknown>
  } catch {
    return undefined
  }
  if (typeof s !== 'object' || s === null) return undefined
  const [slovo, ano] = [(x: unknown): x is string => typeof x === 'string', (x: unknown): x is boolean => typeof x === 'boolean']
  switch (s.co) {
    case 'som_tu':
    case 'nakreslene':
    case 'pise':
    case 'dopisane':
    case 'zloz':
    case 'zlozVsetky':
    case 'pridajDalsi':
    case 'pridajSubor':
      return { co: s.co }
    case 'otvor':
      return slovo(s.karticka) && /^[\w-]{1,64}$/.test(s.karticka) ? { co: 'otvor', karticka: s.karticka } : { co: 'otvor' }
    case 'zmena':
      return slovo(s.zmeny) && slovo(s.verzia) ? { co: 'zmena', zmeny: s.zmeny, verzia: s.verzia } : undefined
    case 'odskrtni':
      return slovo(s.id) && ano(s.ano) ? { co: 'odskrtni', id: s.id, ano: s.ano } : undefined
    case 'pridaj':
      return slovo(s.text) && s.text.length <= NAJDLHSIA_VEC ? { co: 'pridaj', text: s.text } : undefined
    case 'farba':
      return Number.isInteger(s.farba) && (s.farba as number) >= 0 && (s.farba as number) <= 7 ? { co: 'farba', farba: s.farba as number } : undefined
    case 'pridajOdkaz':
      return slovo(s.text) && s.text.length <= 2 * NAJDLHSIA_VEC ? { co: 'pridajOdkaz', text: s.text } : undefined
    case 'otvorDlazdicu':
      return slovo(s.id) ? { co: 'otvorDlazdicu', id: s.id } : undefined
    case 'upravDlazdicu':
      return slovo(s.id) && slovo(s.nazov) && s.nazov.length <= 120 && jeSymbol(s.symbol) && Number.isInteger(s.farba) && (s.farba as number) >= 0 && (s.farba as number) <= 7
        ? { co: 'upravDlazdicu', id: s.id, nazov: s.nazov, symbol: s.symbol, farba: s.farba as number }
        : undefined
    case 'zmazDlazdice':
      return Array.isArray(s.ids) && s.ids.length <= 200 && s.ids.every(slovo) ? { co: 'zmazDlazdice', ids: s.ids } : undefined
    case 'kresba':
      return jeKresba(s.kresba) ? { co: 'kresba', kresba: s.kresba } : undefined
    case 'zvuk':
      return ano(s.ano) ? { co: 'zvuk', ano: s.ano } : undefined
    case 'praca':
      return ano(s.zacal) ? { co: 'praca', zacal: s.zacal } : undefined
    case 'dotyk':
      return ano(s.rozpisane) ? { co: 'dotyk', rozpisane: s.rozpisane } : undefined
    default:
      return undefined
  }
}

/** Správy jedným smerom chodia po poradí: ďalšia odíde, až keď je predošlá odovzdaná. */
export function poRade<T>(posli: (sprava: T) => Promise<unknown>): (sprava: T) => Promise<boolean> {
  let predosla: Promise<unknown> = Promise.resolve()
  return (sprava) => {
    const tato = predosla.then(() => posli(sprava)).then(() => true, () => false)
    predosla = tato
    return tato
  }
}
