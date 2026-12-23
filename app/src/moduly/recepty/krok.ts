// SPDX-License-Identifier: MPL-2.0
// Ktoré suroviny krok spomína, aby pri varení nebolo treba listovať na ich zoznam.

import { normalizuj } from '../../lib/text'

/** Prídavné mená krok neopakuje a „hladkej“ (múky) by sa našlo aj v „hladké cesto“. */
const PRIDAVNE = /(?:ej|ého|eho|ieho|ých|ich|á|é|ý|í|ой|ого|ый|ая|ое)$/iu
/** Za predložkou je už len to, na čo surovina je: „prášok do pečiva“. */
const PREDLOZKA = /^(?:do|na|zo?|so?|v|bez|pre|of|for|with|zum|für|mit|для|на|с)$/iu

function kmene(nazov: string): readonly string[] {
  const slova = nazov.split(/[^\p{L}]+/u).filter(Boolean)
  const kde = slova.findIndex((x, i) => i > 0 && PREDLOZKA.test(x))
  const hlavne = (kde === -1 ? slova : slova.slice(0, kde)).filter((x) => x.length > 2)
  const podstatne = hlavne.filter((x) => !PRIDAVNE.test(x))
  return (podstatne.length > 0 ? podstatne : hlavne).map(normalizuj)
}
/** Slovo bez pádovej koncovky: „múky“ aj „múku“ je „muk“, „vajcia“ aj „vajciami“ „vajc“. */
const kmen = (slovo: string): string => slovo.replace(/(?<=\p{L}{2})[aeiouyаеёиоуыэюяй]{1,2}$/u, '')
/** Za kmeňom smie byť len koncovka, inak by „mäsa“ našlo „masti“ a „maslo“. */
const KONCOVKA = /^(?:[aeiouyаеёиоуыэюя]\p{L}{0,3}|s|n)?$/u

export function surovinyKroku<T extends { readonly nazov: string }>(text: string, suroviny: readonly T[]): readonly T[] {
  const slova = normalizuj(text).split(/[^\p{L}]+/u)
  return suroviny.filter((s) => kmene(s.nazov).some((k) => slova.some((x) => x.startsWith(kmen(k)) && KONCOVKA.test(x.slice(kmen(k).length)))))
}
