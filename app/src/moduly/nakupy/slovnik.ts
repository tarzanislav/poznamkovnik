// SPDX-License-Identifier: MPL-2.0
// Slovník bežných vecí (obsah/nakup/slovnik.json, CC BY-SA 4.0): oddelenie, správny tvar a návrhy.

import udaje from '../../../../obsah/nakup/slovnik.json'
import { normalizuj } from '../../lib/text'
import { type Jazyk, JAZYKY } from '../../texty/jazyky'

/** Oddelenia v poradí, v akom sa bežne prechádza obchodom. Id sa ukladajú do položiek, preto sa nemenia. */
export const ODDELENIA = [
  'ovocie', 'pecivo', 'maso', 'mliecne', 'mrazene', 'trvanlive', 'korenie',
  'sladke', 'napoje', 'dieta', 'zvierata', 'drogeria', 'domacnost', 'ostatne',
] as const
export type Oddelenie = (typeof ODDELENIA)[number]

export const jeOddelenie = (id: string | undefined): id is Oddelenie => ODDELENIA.includes(id as Oddelenie)

interface Heslo extends Readonly<Record<Jazyk, string>> {
  readonly oddelenie: Oddelenie
  /** Všetky tvary z jednotlivých stĺpcov slovníka, bez diakritiky. */
  readonly tvary: Readonly<Record<Jazyk, ReadonlySet<string>>>
}

/** Každý známy tvar (bez diakritiky) → heslo. V jednej rodine sa píše aj viacerými jazykmi, preto sú všetky spolu. */
const TVARY = new Map<string, Heslo>()
const HESLA: Heslo[] = []

for (const [oddelenie, riadky] of Object.entries(udaje)) {
  if (!jeOddelenie(oddelenie)) continue
  for (const riadok of riadky as string[][]) {
    const stlpce = riadok.map((s) => s.split('|'))
    const holy = stlpce.map((s) => new Set(s.map(normalizuj)))
    // Slovenské a české iné tvary sú spolu v prvom stĺpci.
    const [skcs = new Set<string>(), cs = new Set<string>(), en = cs, de = cs, ru = cs] = holy
    const spolu = new Set([...skcs, ...cs])
    HESLA.push({
      oddelenie,
      ...(Object.fromEntries(JAZYKY.map((j, i) => [j, stlpce[i]?.[0] ?? ''])) as Record<Jazyk, string>),
      tvary: { sk: spolu, cs: spolu, en, de, ru },
    })
  }
}
// Rovnako napísané slovo môže v dvoch jazykoch znamenať iné; prednosť má poradie jazykov.
for (const j of JAZYKY) for (const h of HESLA) for (const t of h.tvary[j]) if (!TVARY.has(t)) TVARY.set(t, h)

/** Nemčina píše spojenia dokopy a podstatné je posledné slovo: Vollkornbrot je Brot. Najprv najdlhšie. */
const NEMECKE_KONCOVKY = HESLA.flatMap((h) => [...h.tvary.de].filter((t) => t.length >= 4 && !t.includes(' ')).map((t) => [t, h] as const)).sort(
  ([a], [b]) => b.length - a.length,
)

export function najdiHeslo(nazov: string): Heslo | undefined {
  return TVARY.get(normalizuj(nazov))
}

/**
 * Oddelenie podľa názvu: celý názov, potom najdlhšie známe slovné spojenie v ňom
 * (pri rovnakej dĺžke posledné – „paradajkový džús“ je džús), nakoniec koncovka alebo začiatok slova.
 */
export function oddeleniePodlaNazvu(nazov: string): Oddelenie {
  const holy = normalizuj(nazov)
  const presne = TVARY.get(holy)
  if (presne) return presne.oddelenie
  const slova = holy.split(/[^\p{L}\p{N}]+/u).filter(Boolean)
  for (let dlzka = Math.min(3, slova.length); dlzka > 0; dlzka--) {
    for (let od = slova.length - dlzka; od >= 0; od--) {
      const heslo = TVARY.get(slova.slice(od, od + dlzka).join(' '))
      if (heslo) return heslo.oddelenie
    }
  }
  slova.reverse()
  for (const slovo of slova) {
    const nemecke = NEMECKE_KONCOVKY.find(([t]) => slovo.length >= t.length + 3 && slovo.endsWith(t))
    if (nemecke) return nemecke[1].oddelenie
  }
  // Rovnaký začiatok slova: v slovenčine a češtine stačí 5 písmen, medzi jazykmi treba viac istoty.
  for (const [dlzka, jazyky] of [[5, ['sk']], [6, ['en', 'de', 'ru']]] as const) {
    for (const slovo of slova) {
      if (slovo.length < dlzka) continue
      const zaciatok = slovo.slice(0, dlzka)
      for (const h of HESLA) for (const j of jazyky) for (const t of h.tvary[j]) if (!t.includes(' ') && t.startsWith(zaciatok)) return h.oddelenie
    }
  }
  return 'ostatne'
}

/** Čo ponúknuť skôr, než človek začne písať a než sa zoznam naučí jeho zvyky. */
const ZAKLAD = ['chlieb', 'mlieko', 'maslo', 'vajcia', 'rozky', 'zemiaky', 'banany', 'syr', 'jogurt', 'toaletny papier']

/** Návrhy zo slovníka v danom jazyku, ktorých niektoré slovo sa začína dotazom. */
export function navrhyZoSlovnika(dotaz: string, jazyk: Jazyk): readonly string[] {
  const holy = normalizuj(dotaz)
  if (!holy) return ZAKLAD.flatMap((z) => TVARY.get(z)?.[jazyk] ?? [])
  const zaciatok: string[] = []
  const inde: string[] = []
  for (const h of HESLA) {
    const nazov = normalizuj(h[jazyk])
    if (nazov.startsWith(holy)) zaciatok.push(h[jazyk])
    else if (nazov.includes(' ' + holy)) inde.push(h[jazyk])
  }
  const podlaDlzky = (a: string, b: string) => a.length - b.length
  return [...zaciatok.sort(podlaDlzky), ...inde.sort(podlaDlzky)]
}
