// SPDX-License-Identifier: MPL-2.0
import { describe, expect, it } from 'vitest'
import { bezHadania, cisla, hotovo, istePolicko, kop, kopOkolo, novaZahrada, platny, rozloz, type StavKrtka, susedia, uvaz, VELKOSTI, type VelkostZahrady, vlajka } from '../src/moduly/hry/krtko/logika'
import { cele, nahodaZo } from '../src/moduly/hry/nahoda'

const VSETKY = Object.keys(VELKOSTI) as VelkostZahrady[]
const s5 = (krtkovia: readonly number[]): StavKrtka => ({ w: 5, h: 5, pocet: krtkovia.length, krtkovia, odkryte: Array(25).fill(false), vlajky: Array(25).fill(false), pomoci: 0 })

describe('krtkovia', () => {
  it('čísla rátajú krtkov na všetkých ôsmich stranách', () => {
    expect(cisla(3, 3, [0, 8])).toEqual([0, 1, 0, 1, 2, 1, 0, 1, 0])
    expect(susedia(3, 3)[0]).toEqual([1, 3, 4])
  })
  it.each(VSETKY)('%s: prvé ťuknutie otvorí kus záhrady a celá sa dá vyriešiť bez hádania', (v) => {
    const { a, b, krtkov } = VELKOSTI[v]
    let pokusov = 0
    for (let z = 0; z < 25; z++) {
      const r = nahodaZo(z * 101 + 3)
      const [w, h] = z % 2 ? [b, a] : [a, b]
      const od = z < 2 ? 0 : cele(w * h, r)
      const x = rozloz(w, h, krtkov, od, r)
      pokusov = Math.max(pokusov, x.pokusov)
      expect(x.krtkovia.length).toBe(krtkov)
      expect(new Set(x.krtkovia).size).toBe(krtkov)
      for (const j of [od, ...susedia(w, h)[od]!]) expect(x.krtkovia).not.toContain(j)
      expect(bezHadania(w, h, x.krtkovia, od)).toBe(true)
    }
    // Ďaleko od poistky, ktorá by krtka ubrala.
    expect(pokusov).toBeLessThan(2000)
  })
  it('úvaha nikdy nepovie nepravdu', () => {
    const r = nahodaZo(12)
    for (let z = 0; z < 60; z++) {
      const krtkovia = rozloz(8, 12, 12, 40, r).krtkovia
      const c = cisla(8, 12, krtkovia)
      const zname = c.map((x, i) => (krtkovia.includes(i) || r() < 0.55 ? -1 : x))
      const u = uvaz(8, 12, 12, zname)
      for (const i of u.bezpecne) expect(krtkovia).not.toContain(i)
      for (const i of u.krtkovia) expect(krtkovia).toContain(i)
    }
  })
  it('nerozhodnuteľné rozloženie spozná', () => {
    // Dve políčka v rohu za stenou z krtkov: v ktorom je posledný, sa z čísel povedať nedá.
    expect(bezHadania(5, 5, [0, 2, 5, 6, 7], 24)).toBe(false)
    expect(bezHadania(5, 5, [0], 24)).toBe(true)
  })
  it('s pomocou sa dôjde až do konca a krtko nevykukne', () => {
    for (const v of VSETKY) {
      let s = novaZahrada(v, false)
      const r = nahodaZo(8)
      s = kop(s, 30, r).stav
      expect(s.odkryte.filter(Boolean).length).toBeGreaterThan(3)
      for (let i = istePolicko(s); i !== undefined; i = istePolicko(s)) {
        const k = kop(s, i, r)
        expect(k.krtko).toBeUndefined()
        s = k.stav
      }
      expect(hotovo(s)).toBe(true)
    }
  })
  it('vlajka chráni pred kopnutím a číslo s dosť vlajkami odkryje okolie', () => {
    const r = nahodaZo(1)
    let s = vlajka(s5([0]), 0)
    expect(kop(s, 0, r).stav).toBe(s)
    s = { ...s, odkryte: s.odkryte.with(6, true) }
    const k = kopOkolo(s, 6)
    expect(k.krtko).toBeUndefined()
    expect(hotovo(k.stav)).toBe(true)
    // Vlajka na zlom mieste: krtko vykukne.
    const zla = { ...s5([0]), vlajky: s.vlajky.with(0, false).with(1, true), odkryte: s.odkryte }
    expect(kopOkolo(zla, 6).krtko).toBe(0)
    expect(kopOkolo({ ...zla, vlajky: zla.vlajky.with(1, false) }, 6).stav.odkryte.filter(Boolean).length).toBe(1)
    expect(kop(s5([0]), 0, r).krtko).toBe(0)
  })
  it('uloženú hru spozná, poškodenú odmietne', () => {
    const s = kop(novaZahrada('mala', false), 20, nahodaZo(3)).stav
    expect(platny(JSON.parse(JSON.stringify(s)))).toBe(true)
    expect(platny(novaZahrada('velka', true))).toBe(true)
    for (const x of [null, {}, { ...s, w: 8 }, { ...s, krtkovia: s.krtkovia.slice(1) }, { ...s, odkryte: s.odkryte.map(() => true) }, { ...s, vlajky: [] }]) expect(platny(x)).toBe(false)
  })
})
