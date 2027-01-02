// SPDX-License-Identifier: MPL-2.0
// Nástenka bez obrazovky a bez jadra: poradie, platnosť a z čoho je aká kartička.

import type { Clen, Datum, DenRoka, DruhPripnutej, Id, Karticka, TypKodu } from '@poznamkovnik/jadro'
import { adresaOdkazu } from '@poznamkovnik/jadro/nastenka'
import { nazovDlazdice, odkazZTextu } from '../../lib/dlazdice'
import type { MenoSymbolu } from '../../lib/symboly'
import { typKodu } from './kody'

/** Viac by sa už nedalo prehliadnuť a dokument nástenky by zbytočne rástol. */
export const NAJVIAC_KARTICIEK = 200

export const jePlatna = (k: Pick<Karticka, 'do'>, dnes: Datum): boolean => k.do === undefined || k.do >= dnes
/** Nová je prvá: poradie rastie a ukazuje sa od konca. */
export const zoradKarticky = (karticky: readonly Karticka[]): readonly Karticka[] =>
  [...karticky].sort((a, b) => (a.poradie > b.poradie ? -1 : a.poradie < b.poradie ? 1 : a.id < b.id ? 1 : -1))

/** Pochváliť sa dá každý v rodine okrem mňa; tablet v kuchyni nie je človek. */
export const kohoPochvalit = (clenovia: readonly Clen[]): readonly Clen[] => clenovia.filter((c) => c.odobrany === undefined && !c.somToJa && c.rola !== 'zariadenie')

export type DruhZapisu = 'oznam' | 'odkaz' | 'kod'
/** Čo je napísaný alebo naskenovaný text. Dlhé číslo bez medzier je číslo karty, nie oznam. */
export function druhZapisu(text: string, naskenovany = false): DruhZapisu {
  const t = text.trim()
  if (adresaOdkazu(t) !== undefined || (!t.includes('\n') && t.length < 400 && /https?:\/\//iu.test(t) && odkazZTextu(t) !== undefined)) return 'odkaz'
  return naskenovany || /^\d{8,20}$/u.test(t) || /^WIFI:/iu.test(t) ? 'kod' : 'oznam'
}

/** Prvý riadok oznamu je veľký, ostatné pod ním. */
export function castiOznamu(text: string): { readonly nazov: string; readonly text: string } {
  const [prvy = '', ...ostatne] = text.trim().split('\n')
  const nazov = nazovDlazdice(prvy)
  const zvysok = ostatne.join('\n').trim()
  return { nazov, text: nazov.endsWith('…') ? text.trim() : zvysok }
}

/** „WIFI:S:Doma-hostia;T:WPA;P:heslo;;“ → „Doma-hostia“. */
export const menoWifi = (text: string): string | undefined => /^WIFI:/iu.test(text) ? /(?:^WIFI:|;)S:((?:\\.|[^;\\])*)/iu.exec(text)?.[1]?.replace(/\\(.)/gu, '$1') : undefined
export const symbolKodu = (text: string, typ: TypKodu): MenoSymbolu => (menoWifi(text) !== undefined ? 'internet' : typ === 'qr' ? 'lupa' : 'zalozka')
export const navrhTypu = typKodu

export const VZHLAD_VECI: Readonly<Record<DruhPripnutej, { readonly symbol: MenoSymbolu; readonly farba: number }>> = {
  zoznam: { symbol: 'kuchyna', farba: 3 },
  poznamka: { symbol: 'ceruzka', farba: 4 },
  pripomienka: { symbol: 'zvoncek', farba: 5 },
  termin: { symbol: 'kalendar', farba: 5 },
  osoba: { symbol: 'balon', farba: 0 },
  recept: { symbol: 'restauracia', farba: 1 },
  jedalnicek: { symbol: 'restauracia', farba: 1 },
}
/** Časť aplikácie, v ktorej pripnutá vec býva. */
export const MODUL_VECI: Readonly<Record<DruhPripnutej, string>> = { zoznam: 'nakupy', poznamka: 'poznamky', pripomienka: 'pripomienky', termin: 'pripomienky', osoba: 'dni', recept: 'recepty', jedalnicek: 'recepty' }
/** Čo sa z dôležitého dňa pripne: človek (na kartičke má svoj najbližší deň) alebo príležitosť. */
export const idDna = (d: Pick<DenRoka, 'id'>): Id => d.id.split(':')[0]!
/** Odpočet na tabuli: buď beží a vie, kedy skončí, alebo stojí. Ráta sa z hodín, nie z tikov, preto sedí aj po uspaní okna. */
export type Odpocet = { readonly koniec: number; readonly stoji?: never } | { readonly stoji: number; readonly koniec?: never }
export const ostavaOdpoctu = (o: Odpocet, teraz: number): number => (o.koniec === undefined ? o.stoji : Math.max(0, o.koniec - teraz))
export const prepniOdpocet = (o: Odpocet, teraz: number): Odpocet => (o.koniec === undefined ? { koniec: teraz + o.stoji } : { stoji: ostavaOdpoctu(o, teraz) })
/** Vlastný počet minút, aj „1,5“; najviac tri hodiny. */
export function minutyZTextu(text: string): number | undefined {
  const n = Number(text.trim().replace(',', '.') || NaN)
  return n >= 0.1 && n <= 180 ? n : undefined
}

/** Pomer strán miesta na fotku, po otočení. Na nástenke sa veľmi dlhá alebo široká fotka oreže, aby kartička nebola cez celú obrazovku; na tabuli nie. */
export function pomerFotky(f: { readonly sirka?: number; readonly vyska?: number; readonly otocenie?: number } | undefined, cela: boolean): number {
  if (!f?.sirka || !f.vyska) return 4 / 3
  const pomer = (f.otocenie ?? 0) % 180 === 0 ? f.sirka / f.vyska : f.vyska / f.sirka
  return cela ? pomer : Math.min(1.8, Math.max(0.7, pomer))
}

/** Farba oznamu: iná než má posledná kartička. */
export const inaFarba = (posledna: number | undefined, nahoda: () => number = Math.random): number => {
  const volne = [0, 1, 3, 4, 5, 6].filter((f) => f !== posledna)
  return volne[Math.floor(nahoda() * volne.length)]!
}

/** Nastavenie zariadenia: po koľkých sekundách sa kartičky na tabuli vystriedajú samy; 0 je nikdy. */
export const KLUC_STRIEDANIA = 'm16.striedat'
export const STRIEDANIE = [0, 10, 30, 60] as const
export const striedanie = (x: unknown): (typeof STRIEDANIE)[number] => STRIEDANIE.find((s) => s === x) ?? 0
/** Kto sa tabule dotkol, číta alebo ukazuje; potom sa striedanie na chvíľu zastaví. */
export const POKOJ_PO_DOTYKU = 60
/** Čo príde po tejto kartičke: ďalšia, po poslednej celá nástenka a potom odznova. Časti aplikácie sa len otvárajú, samy sa neukazujú. */
export function dalsiaNaTabuli(karticky: readonly Karticka[], teraz: Id | undefined): Id | undefined {
  const striedane = karticky.filter((k) => k.druh !== 'cast')
  return striedane[striedane.findIndex((k) => k.id === teraz) + 1]?.id
}
