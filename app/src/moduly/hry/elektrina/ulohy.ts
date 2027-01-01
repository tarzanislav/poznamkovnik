// SPDX-License-Identifier: MPL-2.0
// Úlohy Mladého elektrotechnika. Každá má riešenie, ktoré skúška naozaj zapojí; novú úlohu pridáš záznamom tu a textami.

import { bez, cesta, cinnost, type Druh, ide, kluc, naHrane, polohy, poloz, type Prvok, spocitaj, type Vysledok } from './logika'

interface Poloha {
  readonly zapnute: readonly boolean[]
  readonly prvky: readonly Prvok[]
  readonly vysledok: Vysledok
}
export interface Uloha {
  /** Meno v textoch; po vydaní sa nemení, je v postupe. */
  readonly id: string
  readonly pevne: readonly Prvok[]
  /** Čo už na doske leží a smie sa odobrať. */
  readonly zaciatok?: readonly Prvok[]
  /** Koľko čoho je v poličke; drôtu je vždy dosť. */
  readonly polica: Partial<Readonly<Record<Druh, number>>>
  readonly riesenie: readonly Prvok[]
  readonly ciel: (polohy: readonly Poloha[], prvky: readonly Prvok[]) => boolean
}

const P = (druh: Druh, x: number, y: number, smer: 0 | 1, viac: Partial<Prvok> = {}): Prvok => ({ druh, x, y, smer, ...viac })
const pevny = (druh: Druh, x: number, y: number, smer: 0 | 1 = 0): Prvok => P(druh, x, y, smer, { pevne: true })
const BATERIA = pevny('bateria', 2, 6)
const ZIAROVKA = pevny('ziarovka', 2, 1)

const su = (p: readonly Prvok[], druh: Druh) => p.filter((x) => x.druh === druh)
const pracuje = (o: Poloha, druh: Druh) => su(o.prvky, druh).map((p) => ide(p, o.vysledok))
const vsetko = (o: Poloha, druh: Druh) => pracuje(o, druh).every(Boolean)
const nic = (o: Poloha, druh: Druh) => !pracuje(o, druh).some(Boolean)
const oba = (o: Poloha) => o.zapnute.every(Boolean)
const ziadny = (o: Poloha) => !o.zapnute.some(Boolean)

export const ULOHY: readonly Uloha[] = [
  { id: 'svetlo', pevne: [BATERIA, ZIAROVKA], polica: {}, riesenie: [...cesta([2, 6], [2, 1]), ...cesta([3, 6], [3, 1])], ciel: ([o]) => vsetko(o!, 'ziarovka') },
  {
    id: 'vypinac', pevne: [BATERIA, ZIAROVKA], polica: { vypinac: 1 },
    riesenie: [...cesta([2, 6], [2, 4]), P('vypinac', 2, 3, 1), ...cesta([2, 3], [2, 1]), ...cesta([3, 6], [3, 1])],
    ciel: (v, p) => su(p, 'vypinac').length === 1 && v.every((o) => (oba(o) ? vsetko(o, 'ziarovka') : nic(o, 'ziarovka'))),
  },
  {
    id: 'zaSebou', pevne: [BATERIA], polica: { ziarovka: 2 },
    riesenie: [...cesta([2, 6], [2, 4]), P('ziarovka', 2, 3, 1), ...cesta([2, 3], [2, 1], [3, 1], [3, 3]), P('ziarovka', 3, 3, 1), ...cesta([3, 4], [3, 6])],
    ciel: ([o], p) => su(p, 'ziarovka').length === 2 && su(p, 'ziarovka').every((z) => ide(z, o!.vysledok) && cinnost(z, o!.vysledok) < 0.5),
  },
  {
    id: 'vedlaSeba', pevne: [BATERIA], polica: { ziarovka: 2 },
    riesenie: [...cesta([2, 6], [2, 1]), ...cesta([3, 6], [3, 1]), P('ziarovka', 2, 1, 0), P('ziarovka', 2, 3, 0)],
    ciel: ([o], p) => su(p, 'ziarovka').length === 2 && su(p, 'ziarovka').every((z) => cinnost(z, o!.vysledok) > 0.75),
  },
  {
    id: 'kazdaSvoj', pevne: [BATERIA, ZIAROVKA, pevny('ziarovka', 2, 3)], polica: { vypinac: 2 },
    riesenie: [...cesta([2, 6], [1, 6], [1, 1]), P('vypinac', 1, 1, 0), P('vypinac', 1, 3, 0), ...cesta([3, 6], [3, 1])],
    ciel: (v, p) =>
      su(p, 'vypinac').length === 2 && v.every((o) => pracuje(o, 'ziarovka').filter(Boolean).length === o.zapnute.filter(Boolean).length) && new Set(v.map((o) => pracuje(o, 'ziarovka').join())).size === 4,
  },
  {
    id: 'poistka', pevne: [BATERIA, ZIAROVKA], polica: { poistka: 1 },
    riesenie: [...cesta([2, 6], [2, 5]), P('poistka', 2, 4, 1), ...cesta([2, 4], [2, 1]), ...cesta([3, 6], [3, 1])],
    // Poistka chráni, len keď cez ňu ide všetko: bez nej nesmie z batérie tiecť nič.
    ciel: ([o], p) => su(p, 'poistka').length === 1 && vsetko(o!, 'ziarovka') && nicBez(p, 'poistka'),
  },
  {
    id: 'chyba', pevne: [BATERIA, ZIAROVKA], polica: {},
    zaciatok: [...cesta([2, 6], [2, 1]), ...cesta([3, 6], [3, 1]), P('drot', 2, 4, 0)],
    riesenie: [...cesta([2, 6], [2, 1]), ...cesta([3, 6], [3, 1])],
    ciel: ([o]) => vsetko(o!, 'ziarovka'),
  },
  {
    id: 'naopak', pevne: [BATERIA, pevny('motor', 2, 1)], polica: {},
    riesenie: [...cesta([2, 6], [2, 3], [3, 3], [3, 1]), ...cesta([3, 6], [5, 6], [5, 0], [2, 0], [2, 1])],
    ciel: ([o], p) => cinnost(su(p, 'motor')[0]!, o!.vysledok) > 0.5,
  },
  {
    id: 'rychlejsie', pevne: [BATERIA, pevny('motor', 2, 1)], polica: { bateria: 1 },
    riesenie: [P('bateria', 3, 6, 0), ...cesta([4, 6], [4, 1], [3, 1]), ...cesta([2, 6], [2, 1])],
    ciel: ([o], p) => Math.abs(cinnost(su(p, 'motor')[0]!, o!.vysledok)) > 1.5,
  },
  {
    id: 'led', pevne: [BATERIA], polica: { led: 1, odpor: 1 },
    riesenie: [...cesta([3, 6], [3, 4]), P('odpor', 3, 3, 1), ...cesta([3, 3], [3, 1]), P('led', 2, 1, 0, { otocene: true }), ...cesta([2, 1], [2, 6])],
    ciel: ([o], p) => su(p, 'led').length === 1 && vsetko(o!, 'led'),
  },
  {
    id: 'ajAj', pevne: [BATERIA, pevny('motor', 2, 1)], polica: { vypinac: 2 },
    riesenie: [...cesta([2, 6], [2, 5]), P('vypinac', 2, 4, 1), P('vypinac', 2, 3, 1), ...cesta([2, 3], [2, 1]), ...cesta([3, 6], [3, 1])],
    ciel: (v, p) => su(p, 'vypinac').length === 2 && v.every((o) => (oba(o) ? vsetko(o, 'motor') : nic(o, 'motor'))),
  },
  {
    id: 'alebo', pevne: [BATERIA, pevny('bzuciak', 2, 1)], polica: { vypinac: 2 },
    riesenie: [...cesta([2, 6], [2, 4]), P('vypinac', 2, 3, 1), ...cesta([2, 4], [1, 4]), P('vypinac', 1, 3, 1), ...cesta([1, 3], [2, 3]), ...cesta([2, 3], [2, 1]), ...cesta([3, 6], [3, 1])],
    ciel: (v, p) => su(p, 'vypinac').length === 2 && v.every((o) => (ziadny(o) ? nic(o, 'bzuciak') : vsetko(o, 'bzuciak'))),
  },
  {
    id: 'zvoncek', pevne: [BATERIA], polica: { ziarovka: 1, bzuciak: 1, vypinac: 1 },
    riesenie: [...cesta([2, 6], [2, 5]), P('vypinac', 2, 4, 1), ...cesta([2, 4], [2, 1]), P('ziarovka', 2, 1, 0), P('bzuciak', 2, 3, 0), ...cesta([3, 6], [3, 1])],
    ciel: (v, p) =>
      su(p, 'ziarovka').length === 1 && su(p, 'bzuciak').length === 1 && su(p, 'vypinac').length === 1 &&
      v.every((o) => (oba(o) ? vsetko(o, 'ziarovka') && vsetko(o, 'bzuciak') : nic(o, 'ziarovka') && nic(o, 'bzuciak'))),
  },
  {
    id: 'prepinac', pevne: [BATERIA, pevny('ziarovka', 1, 2, 1), pevny('ziarovka', 3, 2, 1)], polica: { prepinac: 1 },
    riesenie: [...cesta([2, 6], [2, 4]), P('prepinac', 1, 4, 0), ...cesta([1, 4], [1, 3]), ...cesta([3, 4], [3, 3]), ...cesta([1, 2], [1, 1], [5, 1], [5, 6], [3, 6]), ...cesta([3, 2], [3, 1])],
    ciel: (v, p) => su(p, 'prepinac').length === 1 && v.length === 2 && v.every((o) => pracuje(o, 'ziarovka').filter(Boolean).length === 1) && pracuje(v[0]!, 'ziarovka')[0] !== pracuje(v[1]!, 'ziarovka')[0],
  },
  {
    id: 'schodisko', pevne: [BATERIA, pevny('ziarovka', 4, 2, 1)], polica: { prepinac: 2 },
    riesenie: [
      ...cesta([2, 6], [1, 6], [1, 4]), P('prepinac', 0, 4, 0), P('prepinac', 0, 1, 0), ...cesta([0, 4], [0, 1]), ...cesta([2, 4], [2, 1]),
      ...cesta([1, 1], [1, 0], [4, 0], [4, 2]), ...cesta([4, 3], [4, 6], [3, 6]),
    ],
    // Každé prepnutie ktoréhokoľvek z dvoch spínačov musí svetlo zmeniť.
    ciel: (v, p) => su(p, 'prepinac').length === 2 && v.length === 4 && v.every((o, i) => [1, 2].every((bit) => vsetko(o, 'ziarovka') !== vsetko(v[i ^ bit]!, 'ziarovka'))),
  },
]

function nicBez(p: readonly Prvok[], druh: Druh): boolean {
  const zvysok = p.filter((x) => x.druh !== druh)
  const v = spocitaj(zvysok)
  return su(zvysok, 'bateria').every((b) => Math.abs(v.merania.get(kluc(b))?.prud ?? 0) < 0.001)
}

/** Splnené je, až keď to platí v každej polohe spínačov, nikde nie je skrat, nič nezhorelo a niečo práve pracuje. */
export function splnena(u: Uloha, prvky: readonly Prvok[]): boolean {
  if (prvky.some((p) => p.spalene)) return false
  const v = polohy(prvky)
  const teraz = spocitaj(prvky)
  return v.every((o) => !o.vysledok.skrat && !o.prvky.some((p) => p.spalene)) && prvky.some((p) => ide(p, teraz)) && u.ciel(v, prvky)
}
export const zaciatok = (u: Uloha): readonly Prvok[] => [...u.pevne, ...(u.zaciatok ?? [])]
/** Koľko čoho ešte ostáva v poličke. */
export const ostava = (u: Uloha | undefined, prvky: readonly Prvok[], druh: Druh): number =>
  !u || druh === 'drot' ? Infinity : (u.polica[druh] ?? 0) - prvky.filter((p) => p.druh === druh && !p.pevne).length

/** Pomoc: odstráni jednu vec, ktorá k riešeniu nepatrí, a keď taká nie je, pridá jednu, ktorá chýba. */
export function pomoc(u: Uloha, prvky: readonly Prvok[]): { readonly prvky: readonly Prvok[]; readonly hrana: Prvok } | undefined {
  const patri = (p: Prvok) => u.riesenie.some((r) => r.druh === p.druh && kluc(r) === kluc(p) && !!r.otocene === !!p.otocene)
  const navyse = prvky.find((p) => !p.pevne && (p.spalene || !patri(p)))
  if (navyse) return { prvky: bez(prvky, navyse), hrana: navyse }
  // Súčiastky skôr než drôty, sú z nich vidieť celý nápad.
  const chyba = [...u.riesenie].sort((a, b) => Number(a.druh === 'drot') - Number(b.druh === 'drot')).find((r) => naHrane(prvky, r)?.druh !== r.druh)
  return chyba && { prvky: poloz(prvky, chyba), hrana: chyba }
}
