// SPDX-License-Identifier: MPL-2.0
// Doplnok: tovar a úlohy od učiteľa (0034, Dopĺňanie). Prichádza zo súboru od kohokoľvek, preto sa číta prísne: čo nie je
// vymenované, zhodí celý doplnok a povie, kde. Kód, značky ani adresa sa doň nedostanú. ZIP otvára obal, sem príde JSON.

import { cislo, jednoZ, objekt, over, precitaj, text, tvar, volitelne, vzor, zoznam } from './overenie'
import { type Predajna, pripravPredajnu } from './predajna'
import { overDodavatelov } from './prijem'
import { eanKusu, id, PLU_DOPLNOK, PREDPONA, type Tovar, tovarDoplnku } from './tovar'
import { type NastavenieUlohy, type Obchod, type Porucha, PORUCHY, STANICE, VSETKY_PORUCHY, ZAKAZNIKOV_NAJVIAC } from './uloha'
import { ano, medzi, type Nahoda, nie, sucetZ, type Vysledok } from './zaklad'

/** Koľko najviac; bajty platia pre celý súbor aj pre jeden obrázok. */
export const STROPY = { subor: 5_000_000, tovaru: 300, uloh: 100, obrazok: 200_000 } as const

export interface UlohaDoplnku extends NastavenieUlohy {
  readonly id: string
  readonly nazov: string
  /** Číslo úlohy, aby mala celá trieda to isté. */
  readonly cislo: number
}
export interface ObrazokDoplnku {
  /** Ku ktorému tovaru doplnku patrí. */
  readonly tovar: string
  readonly subor: string
  readonly bajtov: number
}
export interface Doplnok {
  readonly tvar: 1
  readonly id: string
  readonly nazov: string
  readonly tovar: readonly Tovar[]
  readonly ulohy: readonly UlohaDoplnku[]
  readonly obrazky: readonly ObrazokDoplnku[]
}

const opakuje = (co: readonly string[]): number => co.findIndex((x, i) => co.indexOf(x) !== i)
const uloha = over(objekt<UlohaDoplnku>({
  id, nazov: text(60), cislo: cislo(1, 999_999), stanica: jednoZ(...STANICE), zakaznikov: volitelne(cislo(1, ZAKAZNIKOV_NAJVIAC)),
  poruchy: volitelne(zoznam(jednoZ(...VSETKY_PORUCHY), VSETKY_PORUCHY.length)), cas: volitelne(cislo(10, 7200)), tovar: volitelne(zoznam(id, STROPY.tovaru, 1)),
}), (u) => ((u.poruchy ?? []).every((p) => (PORUCHY[u.stanica] as readonly Porucha[]).includes(p)) ? undefined : ['mimo_rozsahu', 'poruchy']))

const doplnok = objekt<Doplnok>({
  tvar, id, nazov: text(60), tovar: zoznam(tovarDoplnku, STROPY.tovaru), ulohy: zoznam(uloha, STROPY.uloh),
  obrazky: zoznam(objekt<ObrazokDoplnku>({ tovar: id, subor: vzor(/^[a-z0-9][a-z0-9-]{0,59}\.(webp|jpg)$/), bajtov: cislo(1, STROPY.obrazok) }), STROPY.tovaru),
})

/** Prečíta neznámy objekt; prijme celý, alebo nič. */
export function citajDoplnok(json: unknown): Vysledok<Doplnok> {
  const v = precitaj(doplnok, json)
  if (!v.ok) return v
  const d = v.hodnota
  const ids = new Set(d.tovar.map((t) => t.id))
  for (const [co, mena] of [['tovar', d.tovar.map((t) => t.id)], ['ulohy', d.ulohy.map((u) => u.id)], ['obrazky', d.obrazky.map((x) => x.tovar)], ['obrazky', d.obrazky.map((x) => x.subor)]] as const) {
    const i = opakuje(mena)
    if (i >= 0) return nie('id_obsadene', `${co}[${i}]`)
  }
  const cudzi = d.obrazky.findIndex((x) => !ids.has(x.tovar))
  if (cudzi >= 0) return nie('neznamy_tovar', `obrazky[${cudzi}].tovar`)
  return sucetZ(d.obrazky, (x) => x.bajtov) > STROPY.subor ? nie('privela', 'obrazky') : ano(d)
}

export const idVDoplnku = (doplnokId: string, vec: string): string => `${doplnokId}/${vec}`
const jeZ = (doplnokId: string) => (x: { readonly id: string }): boolean => x.id.startsWith(`${doplnokId}/`)

/**
 * Pridá doplnok k predajni. Základ neprepíše: veci doplnku majú Id s jeho menom a kód, ktorý už niekto má, sa odmietne.
 * Úloha sa smie odvolať na tovar doplnku aj základu; pri rovnakom mene platí ten z doplnku.
 */
export function pripojDoplnok(o: Obchod, d: Doplnok): Vysledok<{ readonly obchod: Obchod; readonly ulohy: readonly UlohaDoplnku[] }> {
  const zaklad = [...o.predajna.tovar.values()]
  if (zaklad.some(jeZ(d.id))) return nie('id_obsadene', d.id)
  const p = pripravPredajnu([...zaklad, ...d.tovar.map((t) => ({ ...t, id: idVDoplnku(d.id, t.id) }))], o.predajna.pravidla, o.predajna.nastavenie)
  if (!p.ok) return p
  const dodavatelia = overDodavatelov(p.hodnota, o.dodavatelia)
  if (!dodavatelia.ok) return dodavatelia
  const ulohy: UlohaDoplnku[] = []
  for (const u of d.ulohy) {
    const tovar = u.tovar?.map((t) => (p.hodnota.tovar.has(idVDoplnku(d.id, t)) ? idVDoplnku(d.id, t) : t))
    const chyba = tovar?.find((t) => !p.hodnota.tovar.has(t))
    if (chyba !== undefined) return nie('neznamy_tovar', `${u.id}: ${chyba}`)
    ulohy.push({ ...u, id: idVDoplnku(d.id, u.id), ...(tovar ? { tovar } : {}) })
  }
  return ano({ obchod: { ...o, predajna: p.hodnota }, ulohy })
}
export function odoberDoplnok(o: Obchod, doplnokId: string): Vysledok<Obchod> {
  const p = pripravPredajnu([...o.predajna.tovar.values()].filter((t) => !jeZ(doplnokId)(t)), o.predajna.pravidla, o.predajna.nastavenie)
  return p.ok ? ano({ ...o, predajna: p.hodnota }) : p
}

// ── Pre Dielňu ──

/** Prvé voľné číslo na váhu pre vlastný tovar. */
export function volnePlu(o: Predajna): number | undefined {
  for (let n: number = PLU_DOPLNOK[0]; n <= PLU_DOPLNOK[1]; n++) if (!o.podlaPlu.has(n)) return n
  return undefined
}
/** Voľný kód pre vlastný tovar. Je náhodný, aby sa dva doplnky od rôznych učiteľov nezrazili. */
export function volnyEan(o: Predajna, r: Nahoda): string {
  for (;;) {
    const ean = eanKusu(medzi(r, 0, 9_999_999_999), PREDPONA.doplnok)
    if (!o.podlaEan.has(ean)) return ean
  }
}
