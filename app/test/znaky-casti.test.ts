// SPDX-License-Identifier: MPL-2.0
import { existsSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { MODULY } from '../src/moduly/register'
import css from '../src/styl/tokeny.css?raw'

const OBRAZKY = join(import.meta.dirname, '../src/obrazky')
const odtien = (id: string) => Number(new RegExp(`\\.c-${id}(?:,\\n\\.c-\\w+)* \\{ --hc: (\\d+)`).exec(css)?.[1])
const CASTI = [...MODULY.map((m) => m.id), 'viac']

describe('znaky častí', () => {
  it.each(CASTI)('%s má vektorový znak a farbu', (id) => {
    const subor = join(OBRAZKY, `menu-${id}.svg`)
    expect(statSync(subor).size).toBeLessThanOrEqual(1500)
    expect(readFileSync(subor, 'utf8')).toMatch(/^<!-- SPDX-License-Identifier: MPL-2\.0 -->\n<svg [^>]*viewBox="0 0 48 48">/)
    expect(css).toContain(`.c-${id}`)
  })
  it('maľovaný znak, ktorý ho nahradí, je malý', () => {
    for (const id of CASTI) if (existsSync(join(OBRAZKY, `menu-${id}.webp`))) expect(statSync(join(OBRAZKY, `menu-${id}.webp`)).size, id).toBeLessThanOrEqual(9_000)
  })
  it('susedia v menu nemajú podobnú farbu', () => {
    // Nastavenia sú sivé, tie odtieň nerozoznáva.
    const odtiene = CASTI.filter((id) => id !== 'nastavenia' && id !== 'viac').map(odtien)
    odtiene.slice(1).forEach((h, i) => {
      const rozdiel = Math.abs(h - odtiene[i]!)
      expect(Math.min(rozdiel, 360 - rozdiel), `${CASTI[i]} a ${CASTI[i + 1]}`).toBeGreaterThanOrEqual(30)
    })
  })
  it('čiernobiely vzhľad ich má bez farby', () => {
    expect(/\n\[data-farba='klasik'\] \{([^}]*)\}/.exec(css)?.[1]).toContain('--cs: 0; --cf: grayscale(1);')
  })
})
