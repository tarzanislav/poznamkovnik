// SPDX-License-Identifier: MPL-2.0
// Poloha telies sa overuje na udalostiach, ktoré sa naozaj stali: zatmenia, stretnutie planét, rovnodennosť.

import { describe, expect, it } from 'vitest'
import { HVIEZDY, hviezdySuhvezdia, MENA_SUHVEZDI, naHarku, SLAVNE, stredSuhvezdia, SUHVEZDIA } from '../src/moduly/hry/astronom/hviezdy'
import { dlzkaPlanety, dniOd2000, FAZY, menoFazy, mesiac, naNebi, premietni, rozdiel, smerPlanety } from '../src/moduly/hry/astronom/obloha'

const cas = (s: string) => dniOd2000(Date.parse(s))
const BYSTRICA = { sirka: 48.74, dlzka: 19.15 }

describe('Astronóm: obloha', () => {
  it('pri zatmeniach Slnka je Mesiac v nove a pri zatmeniach Mesiaca v splne', () => {
    for (const s of ['1999-08-11T11:03Z', '2017-08-21T18:26Z', '2024-04-08T18:17Z', '2026-08-12T17:46Z']) expect(Math.abs(rozdiel(mesiac(cas(s)).faza, 0)), s).toBeLessThan(1)
    for (const s of ['2000-01-21T04:44Z', '2015-09-28T02:47Z', '2018-07-27T20:22Z', '2025-09-07T18:12Z']) expect(Math.abs(rozdiel(mesiac(cas(s)).faza, 180)), s).toBeLessThan(1)
  })
  it('pri zatmení je Mesiac na oblohe tam, kde Slnko', () => {
    const d = cas('2024-04-08T18:17Z')
    const [m, s] = [mesiac(d).smer, smerPlanety('slnko', d)]
    expect(Math.abs(m.dec - s.dec)).toBeLessThan(0.7)
    expect(Math.abs(m.ra - s.ra)).toBeLessThan(1)
  })
  it('Slnko je pri rovnodennosti na rovníku a pri slnovrate najvyššie', () => {
    expect(Math.abs(smerPlanety('slnko', cas('2000-03-20T07:35Z')).dec)).toBeLessThan(0.05)
    expect(smerPlanety('slnko', cas('2000-06-21T01:48Z')).dec).toBeCloseTo(23.44, 1)
  })
  it('Jupiter a Saturn sa 21. 12. 2020 stretli, Mars bol 8. 12. 2022 oproti Slnku a Venuša 8. 6. 2004 pred ním', () => {
    const d = cas('2020-12-21T18:20Z')
    expect(Math.abs(rozdiel(dlzkaPlanety('jupiter', d).l, dlzkaPlanety('saturn', d).l))).toBeLessThan(0.2)
    const e = cas('2022-12-08T05:42Z')
    expect(Math.abs(rozdiel(dlzkaPlanety('mars', e).l, dlzkaPlanety('slnko', e).l))).toBeGreaterThan(179)
    const f = cas('2004-06-08T08:20Z')
    expect(Math.abs(rozdiel(dlzkaPlanety('venusa', f).l, dlzkaPlanety('slnko', f).l))).toBeLessThan(0.3)
    expect(Math.abs(dlzkaPlanety('venusa', f).b)).toBeLessThan(0.3)
  })
  it('Polárka stojí nad severom, Sírius je okolo polnoci na Nový rok na juhu', () => {
    for (const h of [0, 6, 12, 18]) {
      const p = naNebi(HVIEZDY.polarka, BYSTRICA, cas(`2027-01-01T${String(h).padStart(2, '0')}:00Z`))
      expect(Math.abs(p.vyska - BYSTRICA.sirka)).toBeLessThan(1)
      expect(Math.abs(rozdiel(p.strana, 0))).toBeLessThan(1.5)
    }
    const s = naNebi(HVIEZDY.sirius, BYSTRICA, cas('2026-12-31T22:45Z'))
    expect(Math.abs(rozdiel(s.strana, 180))).toBeLessThan(4)
    expect(s.vyska).toBeCloseTo(90 - 48.74 - 16.72, 0)
  })
  it('Slnko v júni na obed stojí na juhu, ráno je na východe', () => {
    const o = naNebi(smerPlanety('slnko', cas('2026-06-21T10:45Z')), BYSTRICA, cas('2026-06-21T10:45Z'))
    expect(o.vyska).toBeGreaterThan(64)
    expect(Math.abs(rozdiel(o.strana, 180))).toBeLessThan(4)
    const r = naNebi(smerPlanety('slnko', cas('2026-03-20T05:00Z')), BYSTRICA, cas('2026-03-20T05:00Z'))
    expect(Math.abs(rozdiel(r.strana, 90))).toBeLessThan(6)
  })
  it('premietnutie: hore je hore, západ je pri pohľade na juh vpravo', () => {
    const juh = { vyska: 30, strana: 180 }
    expect(premietni(juh, juh)).toEqual([0, -0])
    expect(premietni({ vyska: 50, strana: 180 }, juh)![1]).toBeLessThan(0)
    expect(premietni({ vyska: 30, strana: 220 }, juh)![0]).toBeGreaterThan(0)
    expect(premietni({ vyska: -30, strana: 0 }, juh)).toBeUndefined()
  })
  it('mená fáz idú po poradí', () => {
    expect([0, 45, 90, 135, 180, 225, 270, 315, 359].map(menoFazy)).toEqual([...FAZY, 'nov'])
  })
})

describe('Astronóm: súhvezdia', () => {
  it('čiary spájajú hviezdy z katalógu a súvislo', () => {
    expect(MENA_SUHVEZDI).toHaveLength(16)
    for (const s of MENA_SUHVEZDI) {
      for (const m of hviezdySuhvezdia(s)) expect(HVIEZDY[m], `${s} ${m}`).toBeDefined()
      const videne = new Set([SUHVEZDIA[s][0]![0]])
      for (let i = 0; i < 20; i++) for (const [a, b] of SUHVEZDIA[s]) if (videne.has(a) || videne.has(b)) (videne.add(a), videne.add(b))
      expect(videne.size, s).toBe(hviezdySuhvezdia(s).length)
    }
  })
  it('hviezdy súhvezdia sú pri sebe a na hárku v štvorci', () => {
    for (const s of MENA_SUHVEZDI) {
      const c = stredSuhvezdia(s)
      for (const m of hviezdySuhvezdia(s)) {
        const h = HVIEZDY[m]
        const r = Math.PI / 180
        const uhol = Math.acos(Math.sin(c.dec * r) * Math.sin(h.dec * r) + Math.cos(c.dec * r) * Math.cos(h.dec * r) * Math.cos((c.ra - h.ra) * r)) / r
        expect(uhol, `${s} ${m}`).toBeLessThan(30)
      }
      for (const [x, y] of Object.values(naHarku(s, 40))) for (const v of [x, y]) expect(v >= -0.001 && v <= 1.001).toBe(true)
    }
  })
  it('Merak a Dubhe ukazujú na Polárku', () => {
    // Päťnásobok ich vzdialenosti, ako sa to učí.
    const r = Math.PI / 180
    const v = (m: 'merak' | 'dubhe' | 'polarka') => [Math.cos(HVIEZDY[m].dec * r) * Math.cos(HVIEZDY[m].ra * r), Math.cos(HVIEZDY[m].dec * r) * Math.sin(HVIEZDY[m].ra * r), Math.sin(HVIEZDY[m].dec * r)]
    const uhol = (a: number[], b: number[]) => Math.acos(a[0]! * b[0]! + a[1]! * b[1]! + a[2]! * b[2]!) / r
    expect(uhol(v('dubhe'), v('polarka')) / uhol(v('merak'), v('dubhe'))).toBeGreaterThan(4.8)
    expect(uhol(v('dubhe'), v('polarka')) / uhol(v('merak'), v('dubhe'))).toBeLessThan(5.6)
  })
  it('slávne hviezdy sú v katalógu', () => {
    for (const m of SLAVNE) expect(HVIEZDY[m].jas).toBeLessThan(2.5)
  })
})
