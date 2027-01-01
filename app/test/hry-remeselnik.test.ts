// SPDX-License-Identifier: MPL-2.0
import { describe, expect, it } from 'vitest'
import { farbaZeleza, hviezdyKovaca, MENA_VYROBKOV, poCase, TYC, tvarPri, uder, VYROBKY } from '../src/moduly/hry/remeselnik/kovanie'
import { BODOV, HRUDA, MENA_VZOROV, type Nadoba, overNadobu, podobnost, tahaj, tlac, vyhlad, VZORY } from '../src/moduly/hry/remeselnik/tocenie'
import { drzi, MENA_PREDLOH, MENA_VAZIEB, PREDLOHY, rovnake, VAZBY } from '../src/moduly/hry/remeselnik/tkanie'

/** Hrnčiar, ktorý poctivo ťahá a tlačí k predlohe. */
function vytoc(ciel: Nadoba): Nadoba {
  let n = HRUDA
  for (let i = 0; i < 160 && Math.abs(n.v - ciel.v) > 0.01; i++) n = tahaj(n, Math.max(-0.02, Math.min(0.02, ciel.v - n.v)))
  for (let k = 0; k < 60; k++) for (let y = 0; y <= 1.001; y += 0.05) n = tlac(n, y, ciel.r[Math.round(y * (BODOV - 1))]!)
  return n
}

describe('Remeselník: hrnčiarsky kruh', () => {
  it('každá predloha sa dá vytočiť na tri hviezdy', () => {
    for (const v of MENA_VZOROV) expect(podobnost(vytoc(VZORY[v]), VZORY[v]), v).toBeGreaterThanOrEqual(87)
  })
  it('hruda sama predlohu nesplní a rovnaká nádoba má sto', () => {
    for (const v of MENA_VZOROV) {
      expect(podobnost(HRUDA, VZORY[v]), v).toBeLessThan(68)
      expect(podobnost(VZORY[v], VZORY[v])).toBe(100)
    }
  })
  it('hlina sa nestráca: vyššia nádoba je užšia a rozšírenie má medzu', () => {
    const vyssia = tahaj(HRUDA, 0.3)
    expect(vyssia.v).toBeGreaterThan(HRUDA.v)
    expect(vyssia.r[20]!).toBeLessThan(HRUDA.r[20]!)
    let siroka = HRUDA
    for (let i = 0; i < 200; i++) for (const y of [0.2, 0.5, 0.8]) siroka = tlac(siroka, y, 0.95)
    expect(Math.max(...siroka.r)).toBeLessThan(0.75)
    expect(vyhlad(siroka).r).toHaveLength(BODOV)
  })
  it('uložená nádoba sa overí', () => {
    expect(overNadobu(JSON.parse(JSON.stringify(VZORY.vaza)))).toBeDefined()
    for (const x of [null, {}, { v: 1, r: [1] }, { v: 'a', r: HRUDA.r }, { v: 0.5, r: HRUDA.r.map(() => NaN) }]) expect(overNadobu(x)).toBeUndefined()
  })
})

describe('Remeselník: krosná', () => {
  it('všetky väzby držia pokope, prázdna nie', () => {
    for (const v of MENA_VAZIEB) expect(drzi(VAZBY[v]), v).toBe(true)
    expect(drzi(VAZBY.platno.map((r) => r.map(() => true)))).toBe(false)
  })
  it('predlohy sú navzájom rôzne', () => {
    for (const a of MENA_PREDLOH) for (const b of MENA_PREDLOH) expect(rovnake(PREDLOHY[a], PREDLOHY[b]), `${a} ${b}`).toBe(a === b)
  })
})

describe('Remeselník: vyhňa', () => {
  it('železo sa nahreje za pár sekúnd a na nákove chladne', () => {
    let t = 20
    for (let i = 0; i < 40; i++) t = poCase(t, 0.1, true)
    expect(t).toBeGreaterThan(1000)
    expect(t).toBeLessThan(1300)
    const po = poCase(t, 4, false)
    expect(po).toBeLessThan(t)
    expect(po).toBeGreaterThan(700)
  })
  it('kuje sa len žeravé; studené zazvoní, prepálené sa kazí', () => {
    expect(uder(20)).toEqual({ posun: 0, co: 'studene' })
    expect(uder(1000).co).toBe('dobre')
    expect(uder(1350).co).toBe('spalene')
    expect(uder(1000).posun).toBeGreaterThan(uder(780).posun * 2)
  })
  it('čím teplejšie, tým viac žiari a farba ide od červenej po bielu', () => {
    expect(farbaZeleza(20).ziar).toBe(0)
    expect(farbaZeleza(1200).ziar).toBe(1)
    expect(farbaZeleza(800).rgb[1]).toBeLessThan(farbaZeleza(1100).rgb[1])
    expect(farbaZeleza(2000).rgb).toEqual([255, 246, 214])
  })
  it('tyč sa premení na výrobok', () => {
    for (const v of MENA_VYROBKOV) {
      expect(tvarPri(VYROBKY[v], 0).body).toEqual(TYC.body)
      const h = tvarPri(VYROBKY[v], 1)
      h.body.forEach(([x, y], i) => (expect(x).toBeCloseTo(VYROBKY[v].body[i]![0]), expect(y).toBeCloseTo(VYROBKY[v].body[i]![1])))
    }
    expect([hviezdyKovaca(2, 0), hviezdyKovaca(5, 0), hviezdyKovaca(2, 5)]).toEqual([3, 2, 1])
  })
})
