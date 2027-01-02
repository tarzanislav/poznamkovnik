// SPDX-License-Identifier: MPL-2.0
import { describe, expect, it } from 'vitest'
import { cesta, cinnost, DRUHY, hrany, kluc, naDoske, otoc, overStol, poloz, type Prvok, spocitaj, zapni } from '../src/moduly/hry/elektrina/logika'
import { ostava, pomoc, splnena, ULOHY, zaciatok } from '../src/moduly/hry/elektrina/ulohy'

const bateria: Prvok = { druh: 'bateria', x: 2, y: 6, smer: 0 }
const ram = (hore: Prvok): Prvok[] => [bateria, hore, ...cesta([2, 6], [2, 1]), ...cesta([3, 6], [3, 1])]
const hore = (druh: Prvok['druh'], viac: Partial<Prvok> = {}): Prvok => ({ druh, x: 2, y: 1, smer: 0, ...viac })

describe('elektrický obvod', () => {
  it('prúd žiarovkou je podľa Ohmovho zákona a tečie z kladného pólu', () => {
    const v = spocitaj(ram(hore('ziarovka')))
    // 4,5 V cez 15 Ω žiarovky, 0,4 Ω batérie a 10 drôtov po 0,01 Ω
    expect(v.merania.get(kluc(bateria))!.prud).toBeCloseTo(4.5 / 15.5, 4)
    expect(v.merania.get(kluc(hore('ziarovka')))!.prud).toBeCloseTo(-4.5 / 15.5, 4)
    expect(v.uzly.get(6 * 6 + 3)).toBeCloseTo(1, 3)
    expect(v.uzly.get(6 * 6 + 2)).toBeCloseTo(0, 3)
  })
  it('v uzle sa prúdy sčítajú a otvorený obvod nesvieti', () => {
    const dve = [...ram(hore('ziarovka')), { druh: 'ziarovka', x: 2, y: 3, smer: 0 } as const]
    const m = spocitaj(dve).merania
    expect(Math.abs(m.get('021')!.prud) + Math.abs(m.get('023')!.prud)).toBeCloseTo(m.get('026')!.prud, 4)
    const otvoreny = ram(hore('vypinac'))
    expect(spocitaj(otvoreny).merania.get(kluc(bateria))!.prud).toBe(0)
  })
  it('dióda prepúšťa len jedným smerom a bez odporu sa spáli', () => {
    const spravne = ram(hore('led', { otocene: true }))
    expect(zapni(spravne).spalene).toHaveLength(1)
    expect(zapni(ram(hore('led'))).spalene).toHaveLength(0)
    expect(cinnost(hore('led'), spocitaj(ram(hore('led'))))).toBe(0)
    const sOdporom = poloz(spravne, { druh: 'odpor', x: 3, y: 3, smer: 1 })
    const z = zapni(sOdporom)
    expect(z.spalene).toHaveLength(0)
    expect(cinnost(hore('led', { otocene: true }), z.vysledok)).toBeGreaterThan(0.8)
  })
  it('pri skrate vyhorí poistka a zvyšok ostane celý; bez nej sa ohlási skrat', () => {
    const skrat = ram(hore('drot'))
    expect(spocitaj(skrat).skrat).toBe(true)
    const z = zapni(poloz(skrat, { druh: 'poistka', x: 2, y: 4, smer: 1 }))
    expect(z.spalene.map((p) => p.druh)).toEqual(['poistka'])
    expect(z.vysledok.skrat).toBe(false)
  })
  it('dve batérie za sebou žiarovku prepália, proti sebe nerobia nič', () => {
    const dve = (o: boolean): Prvok[] => [{ druh: 'bateria', x: 1, y: 6, smer: 0, ...(o ? { otocene: true as const } : {}) }, bateria, hore('ziarovka'), ...cesta([1, 6], [1, 1], [2, 1]), ...cesta([3, 6], [3, 1])]
    expect(zapni(dve(false)).spalene.map((p) => p.druh)).toEqual(['ziarovka'])
    expect(Math.abs(spocitaj(dve(true)).merania.get(kluc(bateria))!.prud)).toBeLessThan(1e-4)
  })
  it('bez batérie, s odpojenými kúskami aj s prázdnou doskou počíta bez chyby', () => {
    for (const p of [[], [hore('ziarovka')], [bateria], [bateria, hore('ziarovka'), ...cesta([0, 0], [0, 3])]] as Prvok[][]) {
      const v = spocitaj(p)
      expect([...v.merania.values()].every((m) => m.prud === 0)).toBe(true)
      expect(v.skrat).toBe(false)
    }
  })
})

describe('úlohy', () => {
  it('majú jedinečné mená a riešenie, ktoré sa zmestí a má dosť súčiastok', () => {
    expect(new Set(ULOHY.map((u) => u.id)).size).toBe(ULOHY.length)
    for (const u of ULOHY) {
      const cele = [...u.pevne, ...u.riesenie]
      expect(overStol(cele), u.id).toBeDefined()
      for (const d of DRUHY) expect(ostava(u, cele, d), `${u.id} ${d}`).toBeGreaterThanOrEqual(0)
      for (const p of cele) for (const h of hrany(p)) expect(naDoske(h)).toBe(true)
    }
  })
  it('riešenie platí, keď sú spínače zapnuté tak, že niečo beží, a začiatok ešte nie', () => {
    for (const u of ULOHY) {
      const cele = [...u.pevne, ...u.riesenie]
      const zapnute = cele.map((p): Prvok => (p.druh === 'vypinac' ? { ...p, zapnute: true } : p))
      expect(splnena(u, zapnute), u.id).toBe(true)
      expect(splnena(u, zaciatok(u)), u.id).toBe(false)
    }
  })
  it('obísť sa nedajú: samotné drôty namiesto súčiastok nestačia', () => {
    for (const u of ULOHY.filter((x) => Object.keys(x.polica).length > 0)) {
      const drotmi = [...u.pevne, ...u.riesenie.flatMap((p): Prvok[] => (p.druh === 'drot' ? [p] : hrany(p).map((h) => ({ druh: 'drot', ...h }))))]
      expect(splnena(u, drotmi), u.id).toBe(false)
    }
  })
  it('pomoc krok za krokom dovedie k riešeniu z prázdnej aj zle zapojenej dosky', () => {
    for (const u of ULOHY) {
      for (const od of [zaciatok(u), poloz(zaciatok(u), { druh: 'drot', x: 4, y: 5, smer: 0 })]) {
        let p = od
        for (let i = 0; i < 60; i++) {
          const k = pomoc(u, p)
          if (!k) break
          expect(k.prvky).not.toBe(p)
          p = k.prvky
        }
        expect(splnena(u, p.map((x): Prvok => (x.druh === 'vypinac' ? { ...x, zapnute: true } : x))), u.id).toBe(true)
      }
    }
  })
  it('pokazený stôl sa odmietne a pevná súčiastka sa neotočí', () => {
    for (const zle of [undefined, {}, [{ druh: 'pes', x: 0, y: 0, smer: 0 }], [{ druh: 'drot', x: 5, y: 0, smer: 0 }], [bateria, bateria], [{ druh: 'prepinac', x: 4, y: 0, smer: 0 }]]) expect(overStol(zle)).toBeUndefined()
    const pevna = ULOHY[0]!.pevne
    expect(otoc(pevna, pevna[0]!)[0]).toBe(pevna[0])
  })
})
