// SPDX-License-Identifier: MPL-2.0
//
// Pravidlá záznamov pripomienok a termínov, spoločné pre jadro aj jeho náhradu: čo platí po súbežných zmenách,
// čo sa zmení po „Hotovo“, „Beriem“ a odložení a čo sa nesmie zapísať.

import { Chyba } from '../chyby'
import type { Cas, Datum, IdClena, KategoriaTerminu, MiestnyTermin, Opakovanie, Pridelenie, Pripomienka, StavPripomienky, Termin, ZmenaDatumu } from '../rozhranie'
import { datumZoDna, denZ, denZDatumu, dniMesiaca, jeTermin, minutyZCasu, naMiestny, rozlozDen } from './cas'
import { casTerminu, posunPoVybaveni, pravidloZTextu } from './opakovanie'
import { menoVyskytu, prveUpozornenie } from './plan'

/** Zapisované polia; `undefined` pole vymaže. Zapíšu sa jednou zmenou, aby ich súbeh nerozdelil. */
export type Zapis = Readonly<Record<string, unknown>>

// ───────── Čo platí ─────────

/**
 * Stav z uložených polí. Dvaja môžu naraz urobiť rôzne veci a v dátach ostane kúsok z každej; platí potom:
 * vybavené pred odloženým, a odloženie len vtedy, keď patrí tomuto výskytu, nie už vybavenému.
 */
export function stavPripomienky(p: Pick<Pripomienka, 'termin' | 'predstihy' | 'hotovo_kedy' | 'odlozene_do'> & { readonly stav: string }): { readonly stav: StavPripomienky; readonly odlozene_do?: Cas } {
  if (p.hotovo_kedy !== undefined || p.stav === 'hotova') return { stav: 'hotova' }
  if (p.stav === 'zrusena') return { stav: 'zrusena' }
  return p.odlozene_do !== undefined && p.odlozene_do > prveUpozornenie(p) ? { stav: 'odlozena', odlozene_do: p.odlozene_do } : { stav: 'aktivna' }
}

/** „Videl“ a „berie“ platia len pre toho, komu je vec pridelená teraz, nie pre predošlého. */
export function platnePridelenie(p: Pridelenie, prijal?: { readonly kto?: unknown; readonly kedy?: unknown }): Pridelenie {
  const { videne, prijate: _, ...ostatne } = p
  const od = p.pridelene ?? 0
  return {
    ...ostatne,
    ...(p.komu !== undefined && videne !== undefined && videne >= od ? { videne } : {}),
    ...(p.komu !== undefined && prijal?.kto === p.komu && typeof prijal.kedy === 'number' && prijal.kedy >= od ? { prijate: prijal.kedy } : {}),
  }
}

/** Výskyt, na ktorý vec posunulo „Hotovo“, ako kľúč do mapy `posunute_na`. Mená výskytov sú v abecednom poradí aj časovom. */
export const kamPosunulo = (z: Zapis): string | undefined => (z['termin'] === undefined ? (z['do'] as Datum | undefined) : menoVyskytu(z['termin'] as MiestnyTermin))

/**
 * Kam vec posunulo „Hotovo“, z mapy `posunute_na`: `true` je posun, `false` dátum, ktorý napísal človek. Dátum, ktorý v nej nie
 * je, zapísala verzia 0.1.x; tá mapu nepozná, a preto po nej platí to, čo zapísala, nie starší posun.
 */
export const platnePosuny = (mapa: Zapis, zapisany: string | undefined): readonly string[] =>
  zapisany !== undefined && Object.hasOwn(mapa, zapisany) ? Object.keys(mapa).filter((k) => mapa[k] === true) : []

const jeVyskyt = (k: string): boolean => {
  const [datum, cas, navyse] = k.split('T')
  return navyse === undefined && denZDatumu(datum) !== undefined && (cas === undefined || minutyZCasu(cas) !== undefined)
}
/** Najďalej, kam vec niekto vybavil; prvok z novšej alebo upravenej aplikácie, ktorý nie je výskyt, sa neráta. */
const najdalej = (posunute: readonly string[]): string => posunute.filter(jeVyskyt).reduce((a, b) => (a > b ? a : b), '')

/**
 * Dvaja vybavili opakovanú vec v iný deň a nevedeli o sebe. V dátach ostane termín od jedného z nich, možno ten skorší;
 * platí však ten, kto ju vybavil naposledy, inak by vybavená vec prišla ako zmeškaná.
 */
export function platnyTermin(termin: MiestnyTermin, opakovanie: Opakovanie | undefined, posunute: readonly string[]): { readonly termin: MiestnyTermin; readonly opakovanie: Opakovanie | undefined } {
  const nad = najdalej(posunute)
  if (opakovanie === undefined || nad <= menoVyskytu(termin)) return { termin, opakovanie }
  const [datum, cas] = nad.split('T')
  const ciel = casTerminu({ datum: datum!, ...(cas === undefined ? {} : { cas }), pasmo: termin.pasmo })
  return posunPoVybaveni(termin, opakovanie, ciel - 1, termin.pasmo) ?? { termin, opakovanie }
}
/** To isté pre termín Strážcu. */
export const platneDo = (do_: Datum, posunute: readonly string[]): Datum => {
  const nad = najdalej(posunute)
  return nad > do_ ? nad.slice(0, 10) : do_
}

// ───────── Zmeny ─────────

/** Polia, od ktorých závisí, kedy sa upozorní vopred. */
const DATUMOVE = ['termin', 'opakovanie', 'predstihy', 'do', 'kategoria'] as const
/** Čo treba k úprave dopísať; pri zmene názvu, poznámky a podobne nič. `doteraz` sú polia pred úpravou. */
export function zmenaDatumu(doteraz: Zapis, zmena: Zapis, ja: IdClena, teraz: Cas): { readonly zmena_datumu?: ZmenaDatumu } {
  const zmenene = DATUMOVE.some((k) => zmena[k] !== undefined && JSON.stringify(zmena[k] ?? null) !== JSON.stringify(doteraz[k] ?? null))
  return zmenene ? { zmena_datumu: { kto: ja, kedy: teraz } } : {}
}

export const pridelenie = (komu: IdClena | undefined, ja: IdClena, teraz: Cas): Zapis => ({
  komu,
  pridelil: komu === undefined ? undefined : ja,
  pridelene: komu === undefined ? undefined : teraz,
  videne: undefined,
  prijate: undefined,
})

/** „Beriem“: vec bez „Komu“ si vezmem, pridelenú mne potvrdím. Čo má niekto iný, sa mu takto zobrať nedá. */
export function prijatie(p: Pridelenie, ja: IdClena, teraz: Cas): Zapis {
  if (p.komu !== undefined && p.komu !== ja) throw new Chyba('neplatne', 'Vec už má niekto iný')
  // Hodiny toho, kto pridelil, môžu ísť dopredu; potvrdenie nesmie byť staršie než pridelenie.
  const kedy = Math.max(teraz, p.pridelene ?? 0)
  return { ...(p.komu === ja ? {} : pridelenie(ja, ja, teraz)), videne: kedy, prijate: { kto: ja, kedy } }
}

export const zobrazenie = (p: Pridelenie, ja: IdClena, teraz: Cas): Zapis | undefined =>
  p.komu !== ja || p.videne !== undefined ? undefined : { videne: Math.max(teraz, p.pridelene ?? 0) }

const NEVYBAVENE = { hotovo_kto: undefined, hotovo_kedy: undefined } as const

export function vybaveniePripomienky(p: Pripomienka, ja: IdClena, teraz: Cas, pasmo: string): Zapis {
  const hotova = { stav: 'hotova', hotovo_kto: ja, hotovo_kedy: teraz, odlozene_do: undefined }
  if (p.opakovanie === undefined) return hotova
  if (pravidloZTextu(p.opakovanie) === undefined) throw new Chyba('len_na_citanie', 'Toto opakovanie vie posunúť až novšia verzia')
  const dalsi = posunPoVybaveni(p.termin, p.opakovanie, teraz, pasmo)
  if (dalsi === undefined) return hotova
  return {
    termin: dalsi.termin,
    // Nezmenené pravidlo sa nezapisuje, aby neprepísalo to, čo niekto upravil súčasne.
    ...(dalsi.opakovanie === p.opakovanie ? {} : { opakovanie: dalsi.opakovanie }),
    ...NEVYBAVENE,
    stav: 'aktivna',
    odlozene_do: undefined,
    videne: undefined,
    prijate: undefined,
    zmena_datumu: { kedy: teraz },
  }
}

export const zrusenieVybavenia: Zapis = { ...NEVYBAVENE, stav: 'aktivna' }

export function odlozenie(p: Pripomienka, dokedy: Cas | undefined, teraz: Cas): Zapis {
  if (dokedy === undefined) return { stav: 'aktivna', odlozene_do: undefined }
  if (p.stav === 'hotova' || p.stav === 'zrusena') throw new Chyba('neplatne', 'Vybavená pripomienka sa neodkladá')
  if (!Number.isFinite(dokedy) || dokedy <= teraz || dokedy <= prveUpozornenie(p)) throw new Chyba('neplatne', 'Odložiť sa dá len na neskôr')
  return { stav: 'odlozena', odlozene_do: dokedy }
}

/** Termín Strážcu po vybavení; samotné vybavenie zapisuje volajúci do `vybavenia`. */
export function vybavenieTerminu(t: Termin, ja: IdClena, teraz: Cas, pasmo: string): Zapis {
  const do_ = dalsiTerminDo(t, teraz, pasmo)
  return do_ === undefined ? { hotovo_kto: ja, hotovo_kedy: teraz } : { do: do_, ...NEVYBAVENE, videne: undefined, prijate: undefined, zmena_datumu: { kedy: teraz } }
}

/** Pri týchto sa ďalšia lehota ráta odo dňa, keď človek naozaj bol; pri ostatných od pôvodného dátumu (výročie). */
const OD_VYBAVENIA: ReadonlySet<KategoriaTerminu> = new Set(['lekar', 'zubar', 'veterinar', 'stk', 'ek'])

/** Ďalší termín po vybavení dnes; `undefined`, keď sa termín neopakuje. */
export function dalsiTerminDo(t: Pick<Termin, 'do' | 'kategoria' | 'opakovat_po_mesiacoch'>, teraz: Cas, pasmo: string): Datum | undefined {
  const poMesiacoch = t.opakovat_po_mesiacoch
  const povodny = denZDatumu(t.do)
  if (poMesiacoch === undefined || poMesiacoch < 1 || povodny === undefined) return undefined
  const dnes = naMiestny(pasmo, teraz).den
  const od = OD_VYBAVENIA.has(t.kategoria) ? dnes : povodny
  let den = od
  for (let i = 1; den <= dnes; i++) den = oMesiacov(od, i * poMesiacoch)
  // Vybavené skôr: výročie, ktoré ešte len príde, je práve to vybavené.
  if (den === od) den = oMesiacov(od, poMesiacoch)
  return datumZoDna(den)
}

function oMesiacov(den: number, kolko: number): number {
  const d = rozlozDen(den)
  const m = d.mesiac - 1 + kolko
  const [rok, mesiac] = [d.rok + Math.floor(m / 12), (m % 12) + 1]
  return denZ(rok, mesiac, Math.min(d.den, dniMesiaca(rok, mesiac)))
}

// ───────── Kontrola vstupu ─────────

const neplatne = (co: string): never => {
  throw new Chyba('neplatne', co)
}
const jeText = (h: unknown): boolean => h === undefined || typeof h === 'string'
const jeCislo = (h: unknown, od: number, po: number): boolean => Number.isInteger(h) && (h as number) >= od && (h as number) <= po

const ROK_MINUT = 366 * 24 * 60

/** Overí polia pripomienky. Pri novej (`nova`) sú názov a termín povinné; `null` pri zmene znamená vyprázdniť. */
export function overPripomienku(z: Zapis, nova: boolean): void {
  if (!jeText(z['nazov']) || (nova && z['nazov'] === undefined)) neplatne('nazov')
  if ((nova || z['termin'] !== undefined) && (typeof z['termin'] !== 'object' || z['termin'] === null || !jeTermin(z['termin'] as Pripomienka['termin']))) neplatne('termin')
  if (z['opakovanie'] != null && (typeof z['opakovanie'] !== 'string' || pravidloZTextu(z['opakovanie']) === undefined)) neplatne('opakovanie')
  const predstihy = z['predstihy']
  if (predstihy != null && !(Array.isArray(predstihy) && predstihy.length <= 10 && predstihy.every((x) => jeCislo(x, 0, ROK_MINUT)))) neplatne('predstihy')
  if (z['odlozene_do'] != null && !Number.isFinite(z['odlozene_do'])) neplatne('odlozene_do')
}

export function overTermin(z: Zapis, nova: boolean): void {
  if (!jeText(z['nazov']) || (nova && z['nazov'] === undefined)) neplatne('nazov')
  if ((nova || z['do'] !== undefined) && denZDatumu(z['do']) === undefined) neplatne('do')
  if (z['opakovat_po_mesiacoch'] != null && !jeCislo(z['opakovat_po_mesiacoch'], 1, 600)) neplatne('opakovat_po_mesiacoch')
}

/** `cely_den` je len odpis toho, či má termín čas; po zmene dátumu prestane platiť odloženie. */
export const dopisPripomienku = (z: Zapis): Zapis =>
  z['termin'] == null ? { ...z, cely_den: undefined } : { ...z, cely_den: (z['termin'] as Pripomienka['termin']).cas === undefined, ...('odlozene_do' in z ? {} : { odlozene_do: null }) }
