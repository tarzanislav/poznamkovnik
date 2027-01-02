// SPDX-License-Identifier: MPL-2.0
// Začiatok a koniec smeny: prihlásenie, počiatočný stav podľa nominálov, uzávierka a prepočet zásuvky.

import { type Doklad, jePrazdny, PRAZDNY, type Pokladnica, type Sposob, SPOSOBY } from './doklad'
import { spojDph, type RiadokDph } from './dph'
import { type Hotovost, hodnotaHotovosti, platnaHotovost } from './peniaze'
import type { Predajna } from './predajna'
import { ano, type Cas, nie, sucetZ, type Vysledok } from './zaklad'

export interface Prihlasenie {
  readonly pokladnik: string
  readonly kod: string
  /** Čo pokladník v zásuvke napočítal a prevzal. */
  readonly pociatok: Hotovost
}
export function otvorSmenu(p: Pokladnica, v: Prihlasenie, o: Predajna, cas: Cas): Vysledok<Pokladnica> {
  if (p.smena) return nie('smena_bezi')
  if (!Object.hasOwn(o.nastavenie.pokladnici, v.pokladnik) || o.nastavenie.pokladnici[v.pokladnik] !== v.kod) return nie('zly_kod')
  if (!platnaHotovost(v.pociatok)) return nie('zla_suma')
  return ano({ ...p, stav: 'nakup', nakup: PRAZDNY, zasuvka: v.pociatok, smena: { pokladnik: v.pokladnik, od: cas, pociatok: v.pociatok, pohyby: [], stornovanych: 0 } })
}

export interface Uzavierka {
  readonly pokladnik: string
  readonly od: Cas
  readonly do: Cas
  readonly dokladov: number
  readonly vrateni: number
  readonly stornovanych: number
  /** Čo sa naozaj prijalo ktorým spôsobom, po zaokrúhlení. */
  readonly trzba: Readonly<Record<Sposob, number>>
  /** Súčet dokladov na cent presne; s `zaokruhlenie` dá súčet tržby. */
  readonly spolu: number
  readonly zaokruhlenie: number
  readonly zalohy: number
  readonly vrateneObaly: number
  readonly dph: readonly RiadokDph[]
  readonly pociatok: number
  readonly vklady: number
  readonly odvody: number
  /** Koľko má byť v zásuvke podľa dokladov. */
  readonly ocakavane: number
  readonly napocitane: number
  /** Záporný je manko, kladný prebytok. */
  readonly rozdiel: number
}

/** Čo by bolo na uzávierke teraz; počas smeny je to priebežný stav. */
export function spocitajSmenu(p: Pokladnica, napocitane: Hotovost, cas: Cas): Vysledok<Uzavierka> {
  if (!p.smena) return nie('nie_je_smena')
  if (!platnaHotovost(napocitane)) return nie('zla_suma')
  const { doklady: d, smena: s } = p
  const podla = (sposob: Sposob): number => sucetZ(d, (x) => sucetZ(x.platby, (y) => (y.sposob === sposob ? y.suma : 0)))
  const trzba = Object.fromEntries(SPOSOBY.map((x) => [x, podla(x)])) as Record<Sposob, number>
  const pohyb = (druh: 'vklad' | 'odvod'): number => sucetZ(s.pohyby, (x) => (x.druh === druh ? hodnotaHotovosti(x.hotovost) : 0))
  const [pociatok, vklady, odvody, mam] = [hodnotaHotovosti(s.pociatok), pohyb('vklad'), pohyb('odvod'), hodnotaHotovosti(napocitane)]
  const ocakavane = pociatok + vklady - odvody + trzba.hotovost
  return ano({
    pokladnik: s.pokladnik, od: s.od, do: cas, dokladov: d.length, vrateni: d.filter((x) => x.druh === 'vratenie').length, stornovanych: s.stornovanych,
    trzba, spolu: sucetZ(d, (x) => x.spolu), zaokruhlenie: sucetZ(d, (x) => x.zaokruhlenie), zalohy: sucetZ(d, (x) => x.zalohy),
    vrateneObaly: sucetZ(d, (x) => x.vrateneObaly), dph: spojDph(d.map((x) => x.dph)), pociatok, vklady, odvody, ocakavane, napocitane: mam, rozdiel: mam - ocakavane,
  })
}

/** Uzávierka: rozrobený ani odložený nákup sa nedá zamiesť pod koberec. */
export function uzavriSmenu(p: Pokladnica, napocitane: Hotovost, cas: Cas): Vysledok<{ readonly pokladnica: Pokladnica; readonly uzavierka: Uzavierka }> {
  if (!p.smena) return nie('nie_je_smena')
  if (p.stav !== 'nakup') return nie(p.stav === 'zamknuta' ? 'zamknuta' : 'rozrobeny_nakup')
  if (!jePrazdny(p.nakup)) return nie('rozrobeny_nakup')
  if (p.odlozene.length > 0) return nie('odlozeny_nakup')
  const u = spocitajSmenu(p, napocitane, cas)
  return u.ok ? ano({ uzavierka: u.hodnota, pokladnica: { ...p, stav: 'zatvorena', smena: null, doklady: [], predosle: p.doklady } }) : u
}

/** Doklady, pri ktorých zákazník dostal iný výdavok, než mal: tu vzniká manko alebo prebytok. */
export const zleVydane = (doklady: readonly Doklad[]): readonly { readonly cislo: string; readonly rozdiel: number }[] =>
  doklady.flatMap((d) => {
    const rozdiel = d.vydavok - hodnotaHotovosti(d.vydane)
    return rozdiel === 0 ? [] : [{ cislo: d.cislo, rozdiel }]
  })
