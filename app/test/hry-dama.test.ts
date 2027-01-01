// SPDX-License-Identifier: MPL-2.0
import { describe, expect, it } from 'vitest'
import { type Doska, type Farba, najdiTah, prehraj, tahy, urob, zaciatok } from '../src/moduly/hry/dama/logika'
import { hned } from '../src/moduly/hry/hladanie'
import { nahodaZo } from '../src/moduly/hry/nahoda'

/** Doska z osmich riadkov: o svetlý kameň, O svetlá dáma, x tmavý, X tmavá dáma. */
const doska = (...riadky: string[]): Doska => Int8Array.from(riadky.join('').split('').map((z) => ({ o: 1, O: 2, x: -1, X: -2 })[z] ?? 0))
const cesty = (d: Doska, f: Farba = 1) => tahy(d, f).map((t) => t.cesta.join('-')).sort()
const P = '........'

describe('dáma', () => {
  it('na začiatku má každý dvanásť kameňov a sedem ťahov', () => {
    const d = zaciatok()
    expect([d.filter((x) => x === 1).length, d.filter((x) => x === -1).length]).toEqual([12, 12])
    expect(cesty(d)).toHaveLength(7)
    expect(cesty(d, -1)).toHaveLength(7)
  })
  it('brať sa musí a kameň berie len dopredu', () => {
    expect(cesty(doska(P, P, P, '..x.....', '.o...o..', P, P, P))).toEqual(['33-19'])
    expect(cesty(doska(P, P, P, '..o.....', '.x......', P, P, P))).toEqual(['26-17', '26-19'])
  })
  it('viacnásobné branie sa musí dokončiť, na ceste sa dá vybrať', () => {
    const d = doska(P, '...x....', P, '.x...x..', '..o.....', P, P, P)
    expect(cesty(d)).toEqual(['34-16'])
    const dlhe = doska(P, '..x.x...', P, '....x...', '.....o..', P, P, P)
    expect(cesty(dlhe)).toEqual(['37-19-1', '37-19-5'])
    expect(tahy(dlhe, 1)[0]!.brania).toHaveLength(2)
  })
  it('dáma lieta, dopadne kamkoľvek za zobratý kameň a má pred kameňom prednosť', () => {
    expect(cesty(doska(P, P, P, '....x...', P, P, '.O......', P))).toEqual(['49-21', '49-14', '49-7'].sort())
    expect(cesty(doska(P, P, '......x.', '....x..o', P, P, '.O......', P)).every((c) => c.startsWith('49-'))).toBe(true)
    // Keď sa z niektorého políčka dá brať ďalej, musí na také.
    expect(cesty(doska(P, '....x...', P, '....x...', P, P, '.O......', P))).toEqual(['49-21-3'])
  })
  it('na konci dosky sa kameň zmení na dámu, ale ďalej v tom ťahu už neskáče', () => {
    const d = doska('........', '..x.x...', '.o......', P, P, P, P, P)
    expect(cesty(d)).toEqual(['17-3'])
    expect(urob(d, tahy(d, 1)[0]!)[3]).toBe(2)
  })
  it('kto nemá ťah, prehral; zlý záznam sa odmietne', () => {
    expect(tahy(doska('........', P, P, P, P, '.x.x....', 'x.x.....', '.o......'), 1)).toEqual([])
    expect(prehraj([[40, 33]])?.naTahu).toBe(-1)
    expect(prehraj([[40, 24]])).toBeUndefined()
  })
  it('počítač: všetky úrovne ťahajú podľa pravidiel a silnejší vyhráva', () => {
    const partia = (a: 'lahka' | 'stredna' | 'tazka', b: 'lahka' | 'stredna' | 'tazka', z: number): number => {
      const r = nahodaZo(z)
      const cesty: number[][] = []
      for (let i = 0; i < 140; i++) {
        const p = prehraj(cesty)!
        if (p.koniec) return p.koniec === 'bezTahu' ? -p.naTahu : 0
        cesty.push([...hned(najdiTah(p.doska, p.naTahu, p.naTahu === 1 ? a : b, r), 150).cesta])
      }
      return Math.sign(prehraj(cesty)!.doska.reduce((n, x) => n + (Math.abs(x) === 2 ? 3 * Math.sign(x) : x), 0))
    }
    const suma = (a: 'stredna' | 'tazka', b: 'lahka' | 'stredna') => [1, 2, 3].reduce((n, z) => n + partia(a, b, z) - partia(b, a, z + 10), 0)
    expect(suma('stredna', 'lahka')).toBeGreaterThan(3)
    expect(suma('tazka', 'stredna')).toBeGreaterThan(1)
  }, 30000)
})
