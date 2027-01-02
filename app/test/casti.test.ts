// SPDX-License-Identifier: MPL-2.0
// Obrazovky, ktoré sa dajú pripnúť na nástenku alebo na plochu (0033): adresa je jedinečná, dá sa otvoriť a má obrázok aj symbol.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { jeAdresaCasti } from '@poznamkovnik/jadro/nastenka'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { jeSymbol } from '../src/lib/symboly'
import { nacitajKatalog } from '../src/moduly/casti/nacitaj'
import { RADY } from '../src/moduly/hry/akonato/rady'
import { SKRYTE } from '../src/moduly/hry/prvapomoc/logika'
import { HRY } from '../src/moduly/hry/zoznam'

const koren = join(import.meta.dirname, '../..')
let k: Awaited<ReturnType<typeof nacitajKatalog>>
beforeAll(async () => {
  // Obsah rád sa v aplikácii sťahuje; tu sa prečíta zo súboru.
  vi.stubGlobal('fetch', async (adresa: string) => new Response(readFileSync(join(koren, 'obsah/objavy', adresa.split('/').at(-1)!.split('?')[0]!), 'utf8')))
  k = await nacitajKatalog()
})

describe('zoznam častí aplikácie', () => {
  it('kým rady nikto nechce, nie sú v ňom; potom sú v ňom všetky', async () => {
    expect(k.katalog().some((c) => c.zalozka === 'rady')).toBe(false)
    await k.pripravRady()
    const kam = k.katalog().map((c) => c.kam)
    for (const h of HRY) expect(kam).toContain(`hry/${h.id}`)
    for (const r of RADY) expect(kam).toContain(`hry/akonato/${r.id}`)
    expect(kam).toContain('hry/prvapomoc/krvacanie')
    for (const s of SKRYTE) expect(kam).not.toContain(`hry/prvapomoc/${s}`)
    for (const m of ['poznamky', 'nakupy', 'recepty', 'recepty/jedalnicek', 'pripomienky/terminy', 'rozpocet', 'hry', 'hry/skupina/objavuj']) expect(kam).toContain(m)
    for (const m of ['nastenka', 'nastavenia', 'rodina']) expect(kam).not.toContain(m)
  })
  it('každá adresa je raz, jadro ju prijme, táto verzia ju vie otvoriť a má názov, obrázok aj symbol', () => {
    const vsetky = k.katalog()
    expect(new Set(vsetky.map((c) => c.kam)).size).toBe(vsetky.length)
    for (const c of vsetky) {
      expect(jeAdresaCasti(c.kam), c.kam).toBe(true)
      expect(k.poznaCast(c.kam), c.kam).toBe(true)
      expect(c.nazov && c.skupina, c.kam).toBeTruthy()
      expect(k.obrazokCasti(c.kam), c.kam).toBeTruthy()
      expect(jeSymbol(k.vzhladCasti(c.kam).symbol), c.kam).toBe(true)
      expect(k.nazovCasti(c.kam, 'starý')).toBe(c.nazov)
    }
  })
  it('čo pribudne v novšej verzii, sa neotvorí a má aspoň svoj uložený názov', () => {
    for (const kam of ['hry/pokladnik', 'hry/skupina/nova', 'nova-cast', 'nastenka', 'nastavenia/plocha', 'recepty/cast/nic', 'poznamky/abc']) expect(k.poznaCast(kam), kam).toBe(false)
    expect(k.nazovCasti('hry/pokladnik', 'Mladý pokladník')).toBe('Mladý pokladník')
    expect(k.obrazokCasti('hry/pokladnik')).toBeTruthy()
  })
})
