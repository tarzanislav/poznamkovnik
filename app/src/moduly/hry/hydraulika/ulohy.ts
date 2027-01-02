// SPDX-License-Identifier: MPL-2.0
// Úlohy Hydrauliky. Úloha je hotová, keď sa jej kroky splnia po poradí; skúška riešenie zapojí a podľa `skuska` ovláda.

import { cesta, type Druh, kluc, type Krok, naHrane, naPolicku, poloz, type Prvok, type Rozvod, bez } from './logika'

export type Podmienka = (k: Krok, pumpuje: boolean) => boolean
export interface UlohaH {
  readonly id: string
  readonly rozvod: Rozvod
  readonly polica: Partial<Readonly<Record<Druh, number>>>
  /** Piest sa dá vymeniť za väčší (plochy v cm²). */
  readonly piesty?: readonly number[]
  readonly riesenie: readonly Prvok[]
  /** Čo sa musí stať po poradí; `drzi` je, koľko sekúnd to má trvať. */
  readonly kroky: readonly { readonly plati: Podmienka; readonly drzi?: number }[]
  /** Keď to nastane, začína sa od prvého kroku (vajcia spadli prudko). */
  readonly pokazi?: Podmienka
  /** Ako riešenie ovládať v skúške: čo sa má prepnúť a koľko sekúnd to nechať. */
  readonly skuska: readonly { readonly pumpa: boolean; readonly zapnute?: readonly string[]; readonly piest?: number; readonly s: number }[]
}
const P = (druh: Druh, x: number, y: number, smer: 0 | 1, viac: Partial<Prvok> = {}): Prvok => ({ druh, x, y, smer, ...viac })
const hore = (id: string): Podmienka => (k) => (k.stav.poloha[id] ?? 0) > 0.985
const dole = (id: string): Podmienka => (k) => (k.stav.poloha[id] ?? 0) < 0.015
const auto = { id: 'a', typ: 'auto', x: 2, kg: 1200, plocha: 20 } as const

export const ULOHY_H: readonly UlohaH[] = [
  { id: 'zdvih', rozvod: { zariadenia: [auto], pumpa: { x: 1, tlak: 120 }, nadrz: 4 }, polica: {}, riesenie: cesta([1, 4], [1, 2], [2, 2], [2, 0]), kroky: [{ plati: hore('a') }], skuska: [{ pumpa: true, s: 14 }] },
  {
    id: 'dolu', rozvod: { zariadenia: [auto], pumpa: { x: 1, tlak: 120 }, nadrz: 4 }, polica: { ventil: 1 },
    riesenie: [...cesta([1, 4], [1, 2], [2, 2], [2, 0]), ...cesta([2, 2], [3, 2]), P('ventil', 3, 2, 0), ...cesta([4, 2], [4, 4])],
    kroky: [{ plati: hore('a') }, { plati: dole('a') }], skuska: [{ pumpa: true, s: 14 }, { pumpa: false, zapnute: ['032'], s: 10 }],
  },
  {
    id: 'koleso', rozvod: { zariadenia: [{ id: 'k', typ: 'koleso', x: 2, kg: 0, plocha: 20 }], pumpa: { x: 1, tlak: 120 }, nadrz: 4 }, polica: {},
    riesenie: [...cesta([1, 4], [1, 1], [2, 1], [2, 0]), ...cesta([3, 0], [3, 1], [4, 1], [4, 4])],
    kroky: [{ plati: (k) => Math.abs(k.rychlost['k'] ?? 0) > 0.25, drzi: 2 }], skuska: [{ pumpa: true, s: 4 }],
  },
  {
    id: 'poradie', polica: { ventil: 2 },
    rozvod: { zariadenia: [{ id: 'l', typ: 'zavazie', x: 1, kg: 300, plocha: 20 }, { id: 't', typ: 'zavazie', x: 4, kg: 1500, plocha: 20 }], pumpa: { x: 2, tlak: 120 }, nadrz: 5 },
    riesenie: [...cesta([2, 4], [2, 3], [1, 3], [1, 2]), P('ventil', 1, 1, 1), ...cesta([1, 1], [1, 0]), ...cesta([2, 3], [4, 3], [4, 2]), P('ventil', 4, 1, 1), ...cesta([4, 1], [4, 0])],
    // Ťažké má ísť prvé, hoci olej by si sám vybral ľahké.
    kroky: [{ plati: (k) => hore('t')(k, true) && dole('l')(k, true) }, { plati: (k) => hore('t')(k, true) && hore('l')(k, true) }],
    skuska: [{ pumpa: true, zapnute: ['141'], s: 16 }, { pumpa: true, zapnute: ['111'], s: 16 }],
  },
  {
    id: 'piest', rozvod: { zariadenia: [{ id: 'z', typ: 'zavazie', x: 2, kg: 4000, plocha: 10 }], pumpa: { x: 1, tlak: 120 }, nadrz: 4 }, polica: {}, piesty: [10, 20, 40],
    riesenie: cesta([1, 4], [1, 2], [2, 2], [2, 0]), kroky: [{ plati: hore('z') }], skuska: [{ pumpa: true, piest: 40, s: 40 }],
  },
  {
    id: 'jemne', rozvod: { zariadenia: [{ id: 'v', typ: 'vajcia', x: 2, kg: 1000, plocha: 20 }], pumpa: { x: 1, tlak: 120 }, nadrz: 4 }, polica: { ventil: 1, skrtenie: 1 },
    riesenie: [...cesta([1, 4], [1, 2], [2, 2], [2, 0]), P('skrtenie', 2, 2, 0), P('ventil', 3, 2, 0), ...cesta([4, 2], [4, 4])],
    kroky: [{ plati: hore('v') }, { plati: dole('v') }], pokazi: (k) => (k.rychlost['v'] ?? 0) < -0.16,
    skuska: [{ pumpa: true, s: 14 }, { pumpa: false, zapnute: ['032'], s: 30 }],
  },
  {
    id: 'spatny', rozvod: { zariadenia: [auto], pumpa: { x: 1, tlak: 120, presakuje: true }, nadrz: 4 }, polica: { spatny: 1 },
    riesenie: [P('spatny', 1, 3, 1, { otocene: true }), ...cesta([1, 3], [1, 2], [2, 2], [2, 0])],
    kroky: [{ plati: hore('a') }, { plati: (k, p) => !p && hore('a')(k, p), drzi: 3 }], skuska: [{ pumpa: true, s: 14 }, { pumpa: false, s: 4 }],
  },
  {
    id: 'poistny', rozvod: { zariadenia: [auto], pumpa: { x: 1, tlak: 300 }, nadrz: 4 }, polica: { poistny: 1 },
    riesenie: [...cesta([1, 4], [1, 2], [2, 2], [2, 0]), ...cesta([2, 2], [3, 2]), P('poistny', 3, 2, 0), ...cesta([4, 2], [4, 4])],
    kroky: [{ plati: (k, p) => p && hore('a')(k, p), drzi: 2.5 }], skuska: [{ pumpa: true, s: 14 }],
  },
  {
    id: 'rozvadzac', rozvod: { zariadenia: [{ id: 'm', typ: 'most', x: 2, kg: 900, plocha: 20 }], pumpa: { x: 2, tlak: 120 }, nadrz: 3 }, polica: { rozvadzac: 1 },
    riesenie: [...cesta([2, 4], [2, 3]), P('rozvadzac', 2, 2, 0), ...cesta([3, 3], [3, 4]), ...cesta([2, 2], [2, 0]), ...cesta([3, 2], [3, 0])],
    // Most musí ísť dolu tlakom pumpy, nie tým, že sa vypustí olej.
    kroky: [{ plati: (k, p) => p && hore('m')(k, p) }, { plati: (k, p) => p && dole('m')(k, p) }],
    skuska: [{ pumpa: true, s: 14 }, { pumpa: true, zapnute: ['r22'], s: 14 }],
  },
]
/** Voľný stôl: od každého niečo a všetky súčiastky. */
export const VOLNY_H: Rozvod = {
  zariadenia: [{ id: 'a', typ: 'auto', x: 0, kg: 1200, plocha: 20 }, { id: 'k', typ: 'koleso', x: 2, kg: 0, plocha: 20 }, { id: 'm', typ: 'most', x: 4, kg: 900, plocha: 20 }],
  pumpa: { x: 1, tlak: 120 }, nadrz: 4,
}
export const ostavaH = (u: UlohaH | undefined, prvky: readonly Prvok[], druh: Druh): number => (!u || druh === 'hadica' ? Infinity : (u.polica[druh] ?? 0) - prvky.filter((p) => p.druh === druh).length)

/** Stráži kroky úlohy; `posun` sa volá po každom kroku výpočtu. */
export class Strazca {
  kolko = 0
  #drzi = 0
  readonly #u: UlohaH
  constructor(u: UlohaH) {
    this.#u = u
  }
  /** `pokazene`, keď sa začína znova, `hotove` po poslednom kroku. */
  posun(k: Krok, pumpuje: boolean, dt: number): 'hotove' | 'krok' | 'pokazene' | undefined {
    if (this.kolko >= this.#u.kroky.length) return undefined
    if (this.kolko > 0 && this.#u.pokazi?.(k, pumpuje)) {
      this.kolko = 0
      this.#drzi = 0
      return 'pokazene'
    }
    const teraz = this.#u.kroky[this.kolko]!
    if (!teraz.plati(k, pumpuje)) {
      this.#drzi = 0
      return undefined
    }
    this.#drzi += dt
    if (this.#drzi < (teraz.drzi ?? 0)) return undefined
    this.#drzi = 0
    this.kolko++
    return this.kolko === this.#u.kroky.length ? 'hotove' : 'krok'
  }
}

/** Jedna pomoc: najprv preč to, čo k riešeniu nepatrí, potom pridať, čo chýba; súčiastky skôr než hadice. */
export function pomocH(u: UlohaH, prvky: readonly Prvok[]): { readonly prvky: readonly Prvok[]; readonly vec: Prvok } | undefined {
  const navyse = prvky.find((p) => !u.riesenie.some((r) => r.druh === p.druh && kluc(r) === kluc(p) && !!r.otocene === !!p.otocene))
  if (navyse) return { prvky: bez(prvky, navyse), vec: navyse }
  const chyba = [...u.riesenie].sort((a, b) => Number(a.druh === 'hadica') - Number(b.druh === 'hadica')).find((r) => (r.druh === 'rozvadzac' ? !naPolicku(prvky, r.x, r.y) : !naHrane(prvky, r)))
  return chyba && { prvky: poloz(prvky, chyba), vec: chyba }
}
