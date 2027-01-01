// SPDX-License-Identifier: MPL-2.0
import { describe, expect, it, vi } from 'vitest'

vi.mock('../src/lib/app.svelte', () => ({ jadro: () => ({}) }))
const { doplnNaposledy, hryNaposledy, NAJVIAC } = await import('../src/moduly/hry/naposledy')

describe('Naposledy otvorené', () => {
  it('najnovšie je prvé, každé raz a najviac osem', () => {
    expect(doplnNaposledy(['sach', 'had'], 'had')).toEqual(['had', 'sach'])
    expect(doplnNaposledy(Array.from({ length: 20 }, (_, i) => `x${i}`), 'had')).toHaveLength(NAJVIAC)
  })
  it('poškodený záznam a neznáma aktivita neprekážajú', () => {
    expect(doplnNaposledy({ a: 1 }, 'had')).toEqual(['had'])
    expect(hryNaposledy(['had', 'z-novej-verzie', 5, 'had', 'sach']).map((h) => h.id)).toEqual(['had', 'sach'])
  })
})
