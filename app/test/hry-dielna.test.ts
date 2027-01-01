// SPDX-License-Identifier: MPL-2.0
import { describe, expect, it } from 'vitest'
import { LEVELY, policka, VOLNA, VSETKO } from '../src/moduly/hry/dielna/levely'
import { DRUHY, KROK, kosinus, krok, novySvet, odohraj, type Scena, sinus, type Suciastka, TVARY } from '../src/moduly/hry/dielna/logika'
import { najblizsie, ostava, otocena, overStroj, pomoc, srovnaj, zmestiSa } from '../src/moduly/hry/dielna/stroj'

const daleko: Scena = { lopta: [20, 20], kosik: [90, 126] }
const s = (druh: Suciastka['druh'], x: number, y: number, uhol = 0): Suciastka => ({ druh, x, y, uhol })
/** Kde je loptička po `sekund` sekundách. */
function po(scena: Scena, stroj: readonly Suciastka[], sekund: number) {
  const svet = novySvet(scena, stroj)
  for (let i = 0; i < sekund / KROK; i++) krok(svet)
  return svet
}

describe('levely dielne', () => {
  it('je ich dvadsať a každý nový druh súčiastky má svoj jednoduchý level', () => {
    expect(LEVELY).toHaveLength(20)
    const videne = new Set<string>()
    for (const l of LEVELY) {
      for (const r of l.riesenie) if (!videne.has(r.druh)) expect(l.novy ?? r.druh).toBe(r.druh)
      if (l.novy) expect(videne.has(l.novy)).toBe(false)
      if (l.novy) expect(l.riesenie.length).toBe(1)
      if (l.novy) videne.add(l.novy)
      for (const r of l.riesenie) videne.add(r.druh)
    }
    expect([...videne].sort()).toEqual([...DRUHY].sort())
  })
  it.each(LEVELY.map((l, i) => [i + 1, l] as const))('level %i: riešenie z poličky dopadne do košíka, bez súčiastok nie', (_, l) => {
    l.riesenie.forEach((r, i) => {
      expect(r.uhol).toBe(srovnaj(r.druh, r.uhol))
      expect(zmestiSa(l.scena, l.riesenie.filter((_, j) => j !== i), r), `${r.druh} sa zmestí`).toBe(true)
    })
    expect(overStroj(l.scena, policka(l), JSON.parse(JSON.stringify(l.riesenie)))).toEqual(l.riesenie)
    expect(odohraj(l.scena, l.riesenie).stav).toBe('hotovo')
    expect(odohraj(l.scena, []).stav).not.toBe('hotovo')
  })
  it.each(LEVELY.map((l, i) => [i + 1, l] as const))('level %i: riešenie nevisí na jednom bode', (_, l) => {
    let [vsetkych, dobrych] = [0, 0]
    l.riesenie.forEach((r, i) => {
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const stroj = l.riesenie.map((x, j) => (i === j ? { ...r, x: r.x + dx, y: r.y + dy } : x))
        vsetkych++
        if (odohraj(l.scena, stroj).stav === 'hotovo') dobrych++
      }
    })
    expect(dobrych / vsetkych).toBeGreaterThanOrEqual(0.5)
  })
})

describe('fyzika dielne', () => {
  it('ten istý stroj dopadne do posledného bitu rovnako', () => {
    for (const l of [LEVELY[18]!, LEVELY[19]!]) {
      const [a, b] = [odohraj(l.scena, l.riesenie), odohraj(l.scena, l.riesenie)]
      expect(a.krokov).toBe(b.krokov)
      expect(a.telesa).toEqual(b.telesa)
    }
  })
  it('sínus a kosínus sú presné a nepoužívajú Math.sin', () => {
    for (let i = -400; i < 400; i++) {
      expect(sinus(i / 40)).toBeCloseTo(Math.sin(i / 40), 7)
      expect(kosinus(i / 40)).toBeCloseTo(Math.cos(i / 40), 7)
    }
  })
  it('loptička padá, na stole sa zastaví a nikdy nevyjde zo steny', () => {
    const svet = odohraj(daleko, [])
    expect(svet.stav).toBe('ticho')
    expect(svet.telesa[0]!.y).toBeCloseTo(122.8, 1)
    for (const l of LEVELY) for (const t of odohraj(l.scena, l.riesenie.slice(1)).telesa) {
      expect(t.x).toBeGreaterThan(0)
      expect(t.x).toBeLessThan(100)
      expect(t.y).toBeGreaterThan(0)
      expect(t.y).toBeLessThan(126)
    }
  })
  it('po rampe sa loptička gúľa, nešmýka', () => {
    const l = po(daleko, [s('rampa', 28, 40, 15)], 0.9).telesa[0]!
    expect(l.vx).toBeGreaterThan(5)
    expect(l.w * l.r).toBeCloseTo(Math.sqrt(l.vx ** 2 + l.vy ** 2), 0)
  })
  it('pružina vystrelí vyššie, než odkiaľ loptička spadla; trampolína skoro tak isto', () => {
    const vrchol = (stroj: Suciastka[]) => {
      const svet = novySvet({ lopta: [20, 90], kosik: [90, 126] }, stroj)
      let naj = 999
      for (let i = 0; i < 360; i++) {
        krok(svet)
        if (i > 120) naj = Math.min(naj, svet.telesa[0]!.y)
      }
      return naj
    }
    expect(vrchol([s('pruzina', 20, 121)])).toBeLessThan(60)
    const t = vrchol([s('trampolina', 20, 123)])
    expect(t).toBeGreaterThan(90)
    expect(t).toBeLessThan(97)
  })
  it('pás nesie na svoju stranu a vetrák fúka, kam je otočený, no nie cez stenu', () => {
    expect(po(daleko, [s('pas', 20, 60)], 1).telesa[0]!.vx).toBeGreaterThan(25)
    expect(po({ ...daleko, lopta: [30, 20] }, [s('pas', 30, 60, 180)], 1).telesa[0]!.vx).toBeLessThan(-20)
    expect(po(daleko, [s('vetrak', 8, 60)], 1).telesa[0]!.x).toBeGreaterThan(28)
    expect(po({ ...daleko, steny: [[14, 70, 2, 60]] }, [s('vetrak', 8, 60)], 0.9).telesa[0]!.x).toBe(20)
  })
  it('domino spadne celé, až keď doň niečo drgne', () => {
    expect(po(daleko, [s('domino', 60, 80)], 2).kocky.every((k) => k.uhol === 0)).toBe(true)
    const { scena, riesenie } = LEVELY[12]!
    expect(po(scena, riesenie, 3).kocky.every((k) => k.uhol > 1.2)).toBe(true)
  })
  it('hojdačka vymrští loptičku, keď na druhú stranu dopadne závažie', () => {
    const scena: Scena = { lopta: [34, 84], kosik: [90, 126], zavazia: [[60, 12]] }
    expect(Math.min(...[1.2, 1.4, 1.6, 1.8].map((c) => po(scena, [s('hojdacka', 47, 96)], c).telesa[0]!.y))).toBeLessThan(75)
  })
  it('balónik stúpa a tlačidlo zapne všetko na svojom okruhu', () => {
    const scena: Scena = { ...daleko, pevne: [s('tlacidlo', 50, 2, 180)], dvierka: [{ x: 20, y: 30, sirka: 16 }] }
    const pred = po(scena, [s('balonik', 50, 80), s('vetrak', 70, 60)], 0.5)
    expect(pred.okruhy.get(0)).toBe(-1)
    expect(pred.telesa[0]!.y).toBeLessThan(27)
    const svet = po(scena, [s('balonik', 50, 80)], 8)
    expect(svet.okruhy.get(0)).toBeGreaterThan(0)
    expect(svet.telesa[0]!.y).toBeGreaterThan(100)
  })
})

describe('skladanie stroja', () => {
  it('nedá sa položiť do steny, košíka, inej súčiastky ani mimo', () => {
    const scena: Scena = { ...daleko, steny: [[50, 60, 30, 4]] }
    expect(zmestiSa(scena, [], s('rampa', 50, 60))).toBe(false)
    expect(zmestiSa(scena, [], s('rampa', 90, 120))).toBe(false)
    expect(zmestiSa(scena, [], s('rampa', 5, 80))).toBe(false)
    expect(zmestiSa(scena, [], s('rampa', 50, 80, 30))).toBe(true)
    expect(zmestiSa(scena, [s('rampa', 50, 80, 30)], s('pas', 52, 82))).toBe(false)
  })
  it('nepresný prst dostane najbližšie voľné miesto', () => {
    const scena: Scena = { ...daleko, steny: [[50, 60, 30, 4]] }
    expect(najblizsie(scena, [], s('rampa', 50.4, 62.2))).toEqual(s('rampa', 50, 63))
    expect(najblizsie(scena, [], s('rampa', 70, 80))).toEqual(s('rampa', 70, 80))
    expect(najblizsie(scena, [], s('rampa', -30, 80))).toBeUndefined()
  })
  it('otáčanie ide dokola a preskočí polohu, v ktorej sa nezmestí', () => {
    let a = s('rampa', 50, 80)
    for (let i = 0; i < TVARY.rampa.poloh; i++) a = otocena(daleko, [], a)!
    expect(a).toEqual(s('rampa', 50, 80))
    expect(otocena(daleko, [], s('rampa', 50, 80), -1)).toEqual(s('rampa', 50, 80, 165))
    expect(otocena(daleko, [], s('domino', 50, 80))).toBeUndefined()
    const tesne: Scena = { ...daleko, steny: [[50, 74, 30, 4]] }
    expect(otocena(tesne, [], s('rampa', 50, 78))).toBeUndefined()
  })
  it('polička, pomoc a uložený stroj', () => {
    const l = LEVELY[4]!
    expect(ostava(policka(l), [l.riesenie[0]!], 'rampa')).toBe(1)
    expect(pomoc(l.riesenie, [])).toEqual(l.riesenie[0])
    expect(pomoc(l.riesenie, [l.riesenie[0]!])).toEqual(l.riesenie[1])
    expect(pomoc(l.riesenie, l.riesenie)).toBeUndefined()
    for (const x of [null, 5, 'a', {}, [null, { druh: 'raketa', x: 1, y: 1, uhol: 0 }, { druh: 'rampa', x: 'a', y: 1, uhol: 0 }, { druh: 'vetrak', x: 50, y: 60, uhol: 0 }]]) expect(overStroj(l.scena, policka(l), x)).toEqual([])
    expect(overStroj(VOLNA, VSETKO, Array.from({ length: 9 }, () => s('tlacidlo', 50, 124))).length).toBe(1)
  })
})
