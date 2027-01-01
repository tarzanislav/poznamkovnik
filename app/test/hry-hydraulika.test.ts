// SPDX-License-Identifier: MPL-2.0
import { describe, expect, it } from 'vitest'
import { cesta, DRUHY, kluc, krok, type Krok, overPotrubie, poloz, praskni, prepni, type Prvok, type Rozvod, type Stav, tlakBremena, uzol } from '../src/moduly/hry/hydraulika/logika'
import { ostavaH, pomocH, Strazca, type UlohaH, ULOHY_H, VOLNY_H } from '../src/moduly/hry/hydraulika/ulohy'

const DT = 1 / 60
function bez(r: Rozvod, prvky: readonly Prvok[], pumpa: boolean, s: number, od: Stav = { poloha: {} }): Krok {
  let k = krok(r, prvky, od, pumpa, DT)
  for (let i = 1; i < s / DT; i++) k = krok(r, prvky, k.stav, pumpa, DT)
  return k
}
/** Zahrá úlohu podľa `skuska`. */
function zahraj(u: UlohaH, prvky: readonly Prvok[], upravPiest = true): { hotove: boolean; praskla: boolean; pokazene: boolean } {
  const straz = new Strazca(u)
  let [stav, teraz, rozvod, praskla, pokazene]: [Stav, readonly Prvok[], Rozvod, boolean, boolean] = [{ poloha: {} }, prvky, u.rozvod, false, false]
  for (const { pumpa, zapnute = [], piest, s } of u.skuska) {
    for (const z of zapnute) {
      const p = teraz.find((x) => kluc(x) === z)
      if (p) teraz = prepni(teraz, p)
    }
    if (piest && upravPiest) rozvod = { ...rozvod, zariadenia: rozvod.zariadenia.map((z) => ({ ...z, plocha: piest })) }
    for (let i = 0; i < s / DT; i++) {
      const k = krok(rozvod, teraz, stav, pumpa, DT)
      stav = k.stav
      if (k.praskla) ((praskla = true), (teraz = praskni(teraz, k.praskla)))
      const v = straz.posun(k, pumpa, DT)
      if (v === 'pokazene') pokazene = true
      if (v === 'hotove') return { hotove: true, praskla, pokazene }
    }
  }
  return { hotove: false, praskla, pokazene }
}
const auto = ULOHY_H[0]!.rozvod

describe('hydraulika', () => {
  it('tlak bremena je sila na plochu: 1 200 kg na 20 cm² je asi 59 barov a na dvojnásobnej ploche polovica', () => {
    expect(tlakBremena(auto.zariadenia[0]!)).toBeCloseTo(58.86, 2)
    expect(tlakBremena({ ...auto.zariadenia[0]!, plocha: 40 })).toBeCloseTo(29.43, 2)
  })
  it('pri dvíhaní je v potrubí tlak bremena a po dojazde najvyšší tlak pumpy', () => {
    const u = ULOHY_H[0]!
    const ide = bez(u.rozvod, u.riesenie, true, 1)
    expect(ide.tlak.get(uzol(2, 0))).toBeGreaterThan(60)
    expect(ide.tlak.get(uzol(2, 0))).toBeLessThan(80)
    expect(ide.rychlost['a']).toBeGreaterThan(0.05)
    const stoji = bez(u.rozvod, u.riesenie, true, 16)
    expect(stoji.stav.poloha['a']).toBe(1)
    expect(stoji.tlak.get(uzol(2, 0))).toBeCloseTo(120, 0)
  })
  it('slabý tlak ťažké bremeno nepohne a po vypnutí pumpy ostane bremeno hore', () => {
    const u = ULOHY_H[4]!
    expect(bez(u.rozvod, u.riesenie, true, 10).stav.poloha['z']).toBe(0)
    const a = ULOHY_H[0]!
    expect(bez(a.rozvod, a.riesenie, false, 20, { poloha: { a: 1 } }).stav.poloha['a']).toBe(1)
  })
  it('menšie bremeno ide prvé, keď má olej na výber', () => {
    const u = ULOHY_H[3]!
    const otvorene = u.riesenie.map((p): Prvok => (p.druh === 'ventil' ? { ...p, zapnute: true } : p))
    const k = bez(u.rozvod, otvorene, true, 3)
    expect(k.stav.poloha['l']).toBeGreaterThan(0.2)
    expect(k.stav.poloha['t']).toBe(0)
  })
  it('bez poistného ventilu silná pumpa hadicu roztrhne', () => {
    const u = ULOHY_H[7]!
    expect(zahraj(u, u.riesenie.filter((p) => p.druh !== 'poistny')).praskla).toBe(true)
    expect(zahraj(u, u.riesenie).praskla).toBe(false)
  })
  it('prázdna doska aj odpojené kúsky sa počítajú bez chyby a olej sa nikde nestráca', () => {
    for (const p of [[], cesta([0, 0], [3, 0]), cesta([1, 4], [1, 3])]) {
      const k = bez(VOLNY_H, p, true, 1)
      expect([...k.tlak.values(), ...k.prietok.values()].every(Number.isFinite)).toBe(true)
    }
    const u = ULOHY_H[2]!
    const k = bez(u.rozvod, u.riesenie, true, 1)
    expect(k.prietok.get('pumpa')).toBeCloseTo(k.prietok.get('nadrz')!, 4)
    expect(k.prietok.get('pumpa')).toBeCloseTo(k.prietok.get('k')!, 4)
  })
  it('výpočet sa ustáli pri náhodnom potrubí a nikdy nedá nezmysel', () => {
    let z = 12345
    const r = () => ((z = (z * 1103515245 + 12345) % 2147483648), z / 2147483648)
    for (let i = 0; i < 300; i++) {
      let p: readonly Prvok[] = []
      for (let j = 0; j < 26; j++) p = poloz(p, { druh: DRUHY[Math.floor(r() ** 2 * 6)]!, x: Math.floor(r() * 6), y: Math.floor(r() * 5), smer: r() < 0.5 ? 0 : 1, ...(r() < 0.5 ? { zapnute: true as const } : {}), ...(r() < 0.5 ? { otocene: true as const } : {}) })
      const k = bez(VOLNY_H, p, true, 0.2, { poloha: { a: r(), m: r() } })
      for (const t of k.tlak.values()) expect(t > -130 && t < 130, `${i}: ${t}`).toBe(true)
    }
  })
})

describe('úlohy hydrauliky', () => {
  it('riešenie sa zmestí, má dosť súčiastok a naozaj úlohu splní', () => {
    for (const u of ULOHY_H) {
      expect(overPotrubie(u.riesenie), u.id).toBeDefined()
      for (const d of DRUHY) expect(ostavaH(u, u.riesenie, d), `${u.id} ${d}`).toBeGreaterThanOrEqual(0)
      expect(zahraj(u, u.riesenie), u.id).toEqual({ hotove: true, praskla: false, pokazene: false })
    }
  })
  it('bez súčiastky, o ktorej úloha je, to nejde', () => {
    for (const u of ULOHY_H) {
      const samaHadica = u.riesenie.flatMap((p): Prvok[] => (p.druh === 'rozvadzac' ? [] : p.druh === 'hadica' ? [p] : [{ druh: 'hadica', x: p.x, y: p.y, smer: p.smer }]))
      if (Object.keys(u.polica).length > 0) expect(zahraj(u, samaHadica).hotove, u.id).toBe(false)
      expect(zahraj(u, []).hotove, u.id).toBe(false)
    }
    expect(zahraj(ULOHY_H[4]!, ULOHY_H[4]!.riesenie, false).hotove).toBe(false)
  })
  it('pomoc dovedie k riešeniu', () => {
    for (const u of ULOHY_H) {
      let p: readonly Prvok[] = cesta([0, 1], [0, 2])
      for (let i = 0; i < 60; i++) {
        const k = pomocH(u, p)
        if (!k) break
        p = k.prvky
      }
      expect(zahraj(u, p).hotove, u.id).toBe(true)
    }
  })
  it('pokazené uloženie sa odmietne', () => {
    for (const zle of [undefined, [{ druh: 'x', x: 0, y: 0, smer: 0 }], [{ druh: 'hadica', x: 5, y: 0, smer: 0 }], [...cesta([0, 0], [1, 0]), ...cesta([0, 0], [1, 0])]]) expect(overPotrubie(zle)).toBeUndefined()
  })
})
