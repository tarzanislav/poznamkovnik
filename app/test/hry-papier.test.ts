// SPDX-License-Identifier: MPL-2.0
import { describe, expect, it } from 'vitest'
import { MODELY, zaciatok } from '../src/moduly/hry/papier/modely'
import { type Bod, naRoh, obsah, ohni, otoc, type Papier, podBodom, priebeh, ram } from '../src/moduly/hry/papier/sklad'

const plocha = (p: Papier) => p.reduce((s, v) => s + obsah(v.p), 0)
const jeVrchol = (p: Papier, b: Bod) => p.some((v) => v.p.some((x) => Math.hypot(x[0] - b[0], x[1] - b[1]) < 1e-6))

describe('Skladanie z papiera', () => {
  it('ohyb papier neuberie ani nepridá a prehnutá časť ukáže druhú stranu', () => {
    const p = ohni(naRoh(), { druh: 'ohni', veta: '', z: [0, 0.7071067811865476], na: [0, -0.7071067811865476] }).papier
    expect(p).toHaveLength(2)
    expect(plocha(p)).toBeCloseTo(1, 6)
    expect(p.map((v) => v.lic)).toEqual([false, true])
    expect(otoc(otoc(p))).toEqual(p)
  })
  it.each(MODELY.map((m) => [m.id, m] as const))('%s: každý krok sa dá urobiť a papier sedí', (_, m) => {
    const p = priebeh(zaciatok(m), m.kroky)
    const cely = plocha(p[0]!)
    let otvorene = false
    m.kroky.forEach((k, i) => {
      const pred = p[i]!
      const po = p[i + 1]!
      if (k.druh === 'otvor') {
        otvorene = true
        return
      }
      if (!otvorene) expect(plocha(po), `${i}`).toBeCloseTo(cely, 5)
      if (k.druh !== 'ohni') return
      const { pohyb } = ohni(pred, k)
      expect(pohyb, `${i} niečo sa pohne`).toBeGreaterThan(0)
      expect(po.length, `${i} niečo ostane`).toBeGreaterThan(pohyb)
      // Chytá sa za roh, alebo aspoň za okraj papiera.
      const naOkraji = jeVrchol(pred, k.z) || podBodom(pred, [k.z[0] * 0.999, k.z[1] + (k.na[1] - k.z[1]) * 0.001]).length > 0
      expect(naOkraji, `${i} ${k.veta}`).toBe(true)
    })
    const r = ram(p.at(-1)!)
    expect(r[2] - r[0]).toBeGreaterThan(0.25)
    // Všetky okrem lietadla sú na konci súmerné.
    if (m.id !== 'lietadlo') expect(r[0] + r[2]).toBeCloseTo(0, 5)
  })
  it('mená modelov a vety sú jedinečné a krátke postupy sú prvé', () => {
    expect(new Set(MODELY.map((m) => m.id)).size).toBe(MODELY.length)
    expect(MODELY[0]!.kroky.length).toBeLessThan(MODELY.at(-1)!.kroky.length)
  })
})
