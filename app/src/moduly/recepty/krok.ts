// SPDX-License-Identifier: MPL-2.0
// Ktoré suroviny krok spomína, aby pri varení nebolo treba listovať na ich zoznam.

import { normalizuj, obsahuje } from '../../lib/text'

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
/** Slová, ktorým sa v pádoch mení kmeň. */
const INAK: Readonly<Record<string, readonly string[]>> = { sul: ['sol'], vajec: ['vajc', 'vejc'], chlieb: ['chleb'], spagiet: ['spaget'], tortil: ['tortill'] }
/**
 * Slovo bez pádovej koncovky: „múky“ aj „múku“ je „muk“, „zemiakov“ aj „zemiaky“ „zemiak“. Druhý tvar je bez samohlásky,
 * ktorá sa v pádoch stráca: „cukor“ a „cukru“, „vločiek“ a „vločky“. Česká „mouka“ je „v mouce“.
 */
function kmen(slovo: string): readonly string[] {
  if (INAK[slovo]) return INAK[slovo]
  const k = slovo.replace(/(?<=\p{L}{3})ov$/u, '').replace(/(?<=\p{L}{2})[aeiouyаеёиоуыэюяй]{1,2}$/u, '')
  const bez = k === slovo ? k.replace(/(?<=\p{L}{2})(?:ie|[aeo])(?=[^aeiouy]$)/u, '') : k
  return [k, ...(bez === k ? [] : [bez]), ...(k.endsWith('k') ? [`${k.slice(0, -1)}ce`] : [])]
}
/** Za kmeňom smie byť len koncovka, inak by „mäsa“ našlo „masti“ a „maslo“. */
const KONCOVKA = /^(?:[aeiouyаеёиоуыэюя]\p{L}{0,3}|mi|s|n)?$/u
const sedi = (slovo: string, k: string): boolean => slovo.startsWith(k) && KONCOVKA.test(slovo.slice(k.length))

export function surovinyKroku<T extends { readonly nazov: string }>(text: string, suroviny: readonly T[]): readonly T[] {
  const slova = normalizuj(text).split(/[^\p{L}]+/u).filter(Boolean)
  return suroviny.filter((s) => kmene(s.nazov).some((slovo) => kmen(slovo).some((k) => slova.some((x) => sedi(x, k) || kmen(x).includes(k)))))
}

/** Hľadanie v receptoch: časť názvu či suroviny, alebo surovina v inom páde („bryndza“ nájde „250 g bryndze“). */
export const najdeRecept = (r: { readonly nazov: string; readonly suroviny: readonly { readonly nazov: string }[] }, dotaz: string): boolean =>
  dotaz.trim() === '' || obsahuje([r.nazov, ...r.suroviny.map((s) => s.nazov)].join(' '), dotaz) || surovinyKroku(dotaz, r.suroviny).length > 0
