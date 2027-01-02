// SPDX-License-Identifier: MPL-2.0
// Čo je to, čo prišlo zvonku, a kam to môže ísť. Čisté funkcie; vstup je nedôveryhodný, preto má dĺžku aj znaky obmedzené.

import type { TypKodu } from '@poznamkovnik/jadro'
import { jeZjavnaAdresa, type NovyOdkaz, odkazZTextu } from '../../lib/dlazdice'
import type { Jazyk } from '../../texty/jazyky'
import { najdiHeslo } from '../../moduly/nakupy/slovnik'
import { rozober } from '../../moduly/nakupy/logika'
import { druhZapisu } from '../../moduly/nastenka/logika'
import { jeCelyRecept, rozdelText } from '../../moduly/recepty/text-receptu'
import { kamPatri, type OkolieNavrhu, textNakupu } from '../kam'

export type Vec =
  | { readonly druh: 'odkaz'; readonly text: string; readonly odkaz: NovyOdkaz }
  | { readonly druh: 'kod'; readonly text: string; readonly typ: TypKodu }
  | { readonly druh: 'text'; readonly text: string }
  /** `text` je popis, ktorý s fotkou poslala druhá aplikácia. */
  | { readonly druh: 'fotka'; readonly text: string; readonly fotky: readonly File[] }

/** V tomto poradí sú aj dlaždice; najpravdepodobnejšia sa presunie na začiatok. */
export const KAM = ['spolocna', 'moja', 'nakup', 'poznamka', 'pripomienka', 'recept'] as const
export type Ciel = (typeof KAM)[number]

/** Dlhší text je kniha, nie vec na zapamätanie; toľko isto pustí aj rozhranie pre Android. */
export const NAJVIAC_ZNAKOV = 100_000
/** Viac jadro na kartičku nepustí a jeden kód neunesie. */
export const NA_KARTICKU = 2000

/** Bez riadiacich a neviditeľných znakov; tie by vedeli otočiť poradie písmen alebo schovať časť textu. */
export const cisty = (text: string): string =>
  text
    .slice(0, NAJVIAC_ZNAKOV)
    .replace(/\r\n?/gu, '\n')
    .replace(/[\u0000-\u0008\u000b-\u001f\u007f\u200b\u200e\u200f\u2028-\u202e\u2066-\u2069\ufeff]/gu, '')
    .trim()

const slov = (text: string): number => text.split(/\s+/u).filter(Boolean).length

/** Text z inej aplikácie. Názov stránky a pod ním jej adresa je odkaz, adresa uprostred dlhšieho rozprávania nie. */
export function vecZTextu(vstup: string): Vec | undefined {
  const text = cisty(vstup)
  if (!text) return undefined
  const adries = text.match(/https?:\/\//giu)?.length ?? 0
  // Bez „https://“ len to, čo adresou zjavne je: „Dr.Max“ ani „faktura.pdf“ nie.
  const odkaz = adries === 1 ? slov(text) <= 24 && odkazZTextu(text) : adries === 0 && (jeZjavnaAdresa(text) || /^(?:mailto|tel):/iu.test(text)) && odkazZTextu(text)
  if (odkaz) return { druh: 'odkaz', text, odkaz }
  return { druh: 'text', text }
}

/** Obsah prečítaného kódu. Do kódu sa vracia presne to, čo v ňom bolo, preto sa nečistí, len odmietne, keď je pridlhý. */
export function vecZKodu(text: string, typ: TypKodu): Vec | undefined {
  if (!text.trim() || text.length > NA_KARTICKU) return undefined
  const odkaz = typ === 'qr' && druhZapisu(text) === 'odkaz' ? odkazZTextu(text) : undefined
  return odkaz ? { druh: 'odkaz', text: text.trim(), odkaz } : { druh: 'kod', text, typ }
}

/** Veci na nákup; prázdne, keď text ako zoznam nevyzerá. */
export function veciNakupu(text: string, jazyk: Jazyk): ReturnType<typeof rozober> {
  if (text.length > NA_KARTICKU) return []
  const veci = rozober(textNakupu(text, jazyk), jazyk)
  return veci.length <= 80 && veci.every((v) => slov(v.nazov) <= 6) ? veci : []
}

/** Kam vec môže ísť. Prvý je ten, kam ide najskôr. */
export function kamMoze(vec: Vec, o: Pick<OkolieNavrhu, 'jazyk' | 'teraz'>, smie: (c: Ciel) => boolean): readonly Ciel[] {
  const nastenka = (['spolocna', 'moja'] as const).find(smie)
  const zoradene = (prvy: Ciel | undefined, mozne: readonly Ciel[]): readonly Ciel[] => {
    const ostatne = KAM.filter((c) => mozne.includes(c) && smie(c))
    return prvy && ostatne.includes(prvy) ? [prvy, ...ostatne.filter((c) => c !== prvy)] : ostatne
  }
  if (vec.druh === 'odkaz') return zoradene(nastenka, ['spolocna', 'moja', 'poznamka', 'pripomienka', 'recept'])
  if (vec.druh === 'kod') return zoradene(nastenka, ['spolocna', 'moja', 'poznamka'])
  if (vec.druh === 'fotka') return zoradene(nastenka, ['spolocna', 'moja', 'poznamka', 'recept'])

  const { text } = vec
  // Zoznam na nákup má tiež suroviny; recept má navyše vetu o tom, čo s nimi.
  const recept = jeCelyRecept(text) && rozdelText(text).kroky.some((k) => slov(k) >= 5)
  const nakup = !recept && smie('nakup') && veciNakupu(text, o.jazyk).length > 0
  const mozne: Ciel[] = [...(text.length <= NA_KARTICKU ? (['spolocna', 'moja'] as const) : []), ...(nakup ? (['nakup'] as const) : []), 'poznamka', 'pripomienka', ...(recept ? (['recept'] as const) : [])]
  if (recept) return zoradene('recept', mozne)
  const navrh = kamPatri(text, { ...o, jeMeno: () => false }, (k) => (k === 'nakup' ? nakup : k === 'pripomienka' ? smie('pripomienka') : k === 'nastenka' && nastenka !== undefined))
  const riadky = text.split('\n').filter((r) => r.trim())
  // Zoznam po riadkoch, v ktorom poznáme čo i len jednu vec, je skoro vždy nákup; adresa alebo podpis takú vec nemajú.
  const zoznam = nakup && riadky.length > 1 && riadky.every((r) => slov(r) <= 5) && veciNakupu(text, o.jazyk).some((v) => najdiHeslo(v.nazov))
  return zoradene(navrh === 'nastenka' ? nastenka : navrh === 'nakup' || zoznam ? 'nakup' : navrh === 'pripomienka' ? 'pripomienka' : 'poznamka', mozne)
}
