// SPDX-License-Identifier: MPL-2.0
// Regál: kusy v rade spredu dozadu. Zákazník berie spredu, preto čerstvejšie patrí dozadu. Cenovka má aj jednotkovú cenu
// a pri zlacnení najnižšiu cenu za posledných 30 dní.

import { percentoZlavy } from './cena'
import { type JednotkovaCena, jednotkovaCena, type Tovar } from './tovar'
import { ano, type Den, nie, pridajDni, type Vysledok } from './zaklad'
import { poDatume, podlaDatumu, type Sarza } from './zasoby'

export interface Regal {
  readonly tovar: string
  readonly kapacita: number
  /** Id šarže každého kusa, prvý je vpredu. */
  readonly kusy: readonly string[]
}
export type Sarze = Readonly<Record<string, Sarza>>

export const doloz = (r: Regal, kusy: readonly string[], kam: 'dozadu' | 'dopredu'): Vysledok<Regal> =>
  r.kusy.length + kusy.length > r.kapacita ? nie('plny_regal') : ano({ ...r, kusy: kam === 'dozadu' ? [...r.kusy, ...kusy] : [...kusy, ...r.kusy] })
export const vezmiSpredu = (r: Regal, kolko: number): Vysledok<{ readonly regal: Regal; readonly kusy: readonly string[] }> =>
  kolko > r.kusy.length ? nie('malo_zasob') : ano({ regal: { ...r, kusy: r.kusy.slice(kolko) }, kusy: r.kusy.slice(0, kolko) })

/** Poradie kusov, pred ktorými stojí niečo s neskorším dátumom: tie by sa nepredali načas. */
export function zastavene(r: Regal, sarze: Sarze): readonly number[] {
  let najneskor = ''
  return r.kusy.flatMap((id, i) => {
    const d = sarze[id]?.datum ?? '9999-12-31'
    if (d < najneskor) return [i]
    najneskor = d
    return []
  })
}
export const zorad = (r: Regal, sarze: Sarze): Regal => ({ ...r, kusy: [...r.kusy].sort((a, b) => podlaDatumu(sarze[a]!, sarze[b]!)) })

/** Čo z regála von: po dátume už v predaji ostať nemá. */
export function vyrad(r: Regal, sarze: Sarze, t: Tovar, dnes: Den): { readonly regal: Regal; readonly vyradene: readonly string[] } {
  const von = (id: string): boolean => poDatume(t, sarze[id]!, dnes) !== null
  return { regal: { ...r, kusy: r.kusy.filter((id) => !von(id)) }, vyradene: r.kusy.filter(von) }
}

// ── Cenovka ──

/** Cena platná od daného dňa; posledná platí dodnes. */
export interface ZmenaCeny {
  readonly od: Den
  readonly cena: number
}
/** Najnižšia cena, za ktorú sa tovar predával v `dni` dňoch pred zlacnením, aj keby začala platiť skôr. */
export function najnizsiaCena(historia: readonly ZmenaCeny[], zlacnenie: Den, dni: number): number | undefined {
  const od = pridajDni(zlacnenie, -dni)
  const platne = [...historia].sort((a, b) => a.od.localeCompare(b.od)).filter((h, i, v) => h.od < zlacnenie && (v[i + 1]?.od ?? '9999') > od)
  return platne.length === 0 ? undefined : Math.min(...platne.map((h) => h.cena))
}

export interface Cenovka {
  readonly tovar: string
  readonly cena: number
  readonly jednotkova: JednotkovaCena
  /** Pri zlacnení: najnižšia cena za posledných 30 dní a zľava z nej v percentách. */
  readonly zlava: { readonly najnizsia: number; readonly percent: number } | null
}
export const cenovka = (t: Tovar, najnizsia?: number): Cenovka =>
  ({ tovar: t.id, cena: t.cena, jednotkova: jednotkovaCena(t), zlava: najnizsia === undefined ? null : { najnizsia, percent: percentoZlavy(t.cena, najnizsia) } })

export const CHYBY_CENOVKY = ['cena', 'jednotkova', 'zlava'] as const
export type ChybaCenovky = (typeof CHYBY_CENOVKY)[number]
/** Čím sa cenovka v regáli líši od tej, ktorá tam má byť. */
export function posudCenovku(a: Cenovka, ma: Cenovka): readonly ChybaCenovky[] {
  const ine = {
    cena: a.cena !== ma.cena,
    jednotkova: a.jednotkova.cena !== ma.jednotkova.cena || a.jednotkova.za !== ma.jednotkova.za,
    zlava: a.zlava?.najnizsia !== ma.zlava?.najnizsia || a.zlava?.percent !== ma.zlava?.percent,
  }
  return CHYBY_CENOVKY.filter((c) => ine[c])
}
