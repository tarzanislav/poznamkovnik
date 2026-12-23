// SPDX-License-Identifier: MPL-2.0
//
// Darčeky a plán darčekov: čo sa už niekomu dalo, koľko to stojí a kto ešte nič nemá.

import { koren, slovaTextu } from '../hladany-text'
import type { Darcek, Mena, Osoba, PlanDarcekov, PrehladPlanu, StavDarceka, Suma } from '../rozhranie'

/** Kúpený, zabalený alebo odovzdaný. */
export const jeKupeny = (stav: StavDarceka): boolean => stav !== 'napad'

/** Významné slová názvu: bez čísel, krátkych slov a koncoviek. */
const slova = (nazov: string): ReadonlySet<string> => new Set(slovaTextu(nazov).filter((s) => s.length > 2 && !/\d/u.test(s)).map(koren))

/**
 * Darček, ktorý ten istý človek už má alebo dostal a volá sa podobne: zhoduje sa viac než polovica významných slov kratšieho
 * názvu. „Papuče“ je podobné „teplé papuče, veľkosť 38“, „kniha o vtákoch“ a „kniha o rybách“ nie.
 */
export function podobnyDarcek(nazov: string, darceky: readonly Darcek[], okrem?: string): Darcek | undefined {
  const nove = slova(nazov)
  if (nove.size === 0) return undefined
  const zhoda = (d: Darcek): number => {
    const stare = slova(d.nazov)
    return stare.size === 0 ? 0 : [...nove].filter((s) => stare.has(s)).length / Math.min(nove.size, stare.size)
  }
  return darceky
    .filter((d) => d.id !== okrem && jeKupeny(d.stav))
    .map((d) => ({ d, z: zhoda(d) }))
    .filter((x) => x.z > 0.5)
    .sort((a, b) => b.z - a.z || b.d.upravene - a.d.upravene)[0]?.d
}

/** „Vianoce 2026“ → „vianoce“ a 2026. */
function rozloz(sezona: string): { readonly meno: string; readonly rok: number | undefined } {
  const m = /(?:^|\s)((?:19|20)\d\d)(?=\s|$)/u.exec(sezona)
  return { meno: slovaTextu(m === null ? sezona : sezona.replace(m[1]!, '')).join(' '), rok: m === null ? undefined : Number(m[1]) }
}

/** Posledný starší plán s tým istým menom. */
export function minulyPlan(sezona: string, plany: readonly PlanDarcekov[]): PlanDarcekov | undefined {
  const { meno, rok } = rozloz(sezona)
  if (rok === undefined) return undefined
  return plany
    .map((plan) => ({ plan, ...rozloz(plan.sezona) }))
    .filter((x) => x.meno === meno && x.rok !== undefined && x.rok < rok)
    .sort((a, b) => b.rok! - a.rok! || b.plan.vytvorene - a.plan.vytvorene)[0]?.plan
}

function sucty(darceky: readonly Darcek[]): { readonly suma: Suma; readonly mena: Mena }[] {
  const podla = new Map<Mena, Suma>()
  for (const { cena, mena = 'EUR' } of darceky) if (cena !== undefined) podla.set(mena, (podla.get(mena) ?? 0) + cena)
  return [...podla].map(([mena, suma]) => ({ suma, mena }))
}

export function prehladPlanu(plan: PlanDarcekov, z: { readonly osoby: readonly Osoba[]; readonly darceky: readonly Darcek[]; readonly plany: readonly PlanDarcekov[] }): PrehladPlanu {
  const darceky = z.darceky.filter((d) => d.plan === plan.id)
  const ludia = z.osoby
    .filter((o) => plan.osoby[o.id] !== undefined)
    .map((osoba) => {
      const jeho = darceky.filter((d) => d.osoba === osoba.id)
      return { osoba, darceky: jeho, ma: jeho.some((d) => jeKupeny(d.stav)) }
    })
  // Darček človeka, ktorý už v pláne nie je, sa do súčtu nepočíta; na obrazovke by ho nebolo kde nájsť.
  const vPlane = ludia.flatMap((x) => x.darceky)
  const kupene = sucty(vPlane.filter((d) => jeKupeny(d.stav)))
  const minuly = minulyPlan(plan.sezona, z.plany)
  return {
    ludia,
    kupene,
    napady: sucty(vPlane.filter((d) => !jeKupeny(d.stav))),
    ...(plan.rozpocet === undefined ? {} : { ostava: plan.rozpocet - (kupene.find((x) => x.mena === (plan.mena ?? 'EUR'))?.suma ?? 0) }),
    chybaju: minuly === undefined ? [] : z.osoby.filter((o) => minuly.osoby[o.id] !== undefined && plan.osoby[o.id] === undefined && o.pamiatka !== true),
  }
}
