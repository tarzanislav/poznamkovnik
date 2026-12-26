// SPDX-License-Identifier: MPL-2.0
import { describe, expect, it } from 'vitest'
import { CIEL_NAHLADU, KROKY_NAHLADU, obrazky, zoSchranky } from '../src/moduly/poznamky/fotky'
import { CELA, NAJVIAC, priblizK, vojdiDo, zarovnaj } from '../src/moduly/poznamky/fotky/priblizenie'
import { popisStavu, stavFotky } from '../src/moduly/poznamky/fotky/stav'
import { nahlad } from '../src/moduly/poznamky/logika'
import { sk as f } from '../src/texty/fotky/sk'
import { sk } from '../src/texty/sk'

const subor = (name: string, type: string): File => ({ name, type }) as File
const schranka = (text: string, ...files: File[]) => ({ files: files as unknown as FileList, getData: () => text })

describe('fotky', () => {
  it('zmenšenina je pod hranicou jadra a kroky idú od najlepšej', () => {
    expect(CIEL_NAHLADU).toBeLessThan(100_000)
    const body = KROKY_NAHLADU.map(([s, k]) => s * s * (0.2 + k))
    expect([...body].sort((a, b) => b - a)).toEqual(body)
  })

  it('zo schránky berie obrázok, len keď tam nie je text; z pretiahnutia len obrázky', () => {
    const foto = subor('image.png', 'image/png')
    expect(zoSchranky(schranka('', foto))).toEqual([foto])
    // Word a tabuľky dávajú k textu aj jeho obrázok.
    expect(zoSchranky(schranka('mlieko', foto))).toEqual([])
    expect(zoSchranky(null)).toEqual([])
    const heic = subor('IMG_1.HEIC', '')
    expect(obrazky([foto, subor('a.pdf', 'application/pdf'), heic, subor('bez', '')])).toEqual([foto, heic])
  })

  it('stav fotky hovorí len to, čo zariadenie vie', () => {
    const s = (zdielana: boolean, originalTu: boolean, preVsetkych: boolean) => stavFotky({ zdielana, originalTu, preVsetkych })
    expect([s(true, true, true), s(true, false, true), s(false, true, true), s(false, true, false), s(false, false, true), s(false, false, false)]).toEqual(['ostatni', 'zmensena', 'bezMiesta', 'lenTu', 'neprisla', 'inde'])
    expect([popisStavu('ostatni', 'vsetci', f), popisStavu('ostatni', 'dospeli', f), popisStavu('ostatni', 'ja', f)]).toEqual([f.vidiRodina, f.vidiaDospeli, f.vidimJa])
    expect(popisStavu('lenTu', 'vsetci', f)).toBe(f.lenTu)
  })

  it('poznámka len s fotkou sa nevolá prázdna', () => {
    expect(nahlad({ nazov: '', uryvok: '', prilohy: ['a'] }, sk).nazov).toBe('Fotka')
    expect(nahlad({ nazov: '', uryvok: '', prilohy: [] }, sk).nazov).toBe('Prázdna poznámka')
  })
})

describe('priblíženie fotky', () => {
  const r = vojdiDo(400, 600, { sirka: 1600, vyska: 1200 }, 0)
  it('celá fotka sa zmestí na obrazovku, otočená tiež, a malá sa nezväčší', () => {
    expect(r).toMatchObject({ fotkaSirka: 400, fotkaVyska: 300 })
    expect(vojdiDo(400, 600, { sirka: 1600, vyska: 1200 }, 90)).toMatchObject({ fotkaSirka: 400, fotkaVyska: 400 * (1600 / 1200) })
    expect(vojdiDo(400, 600, { sirka: 100, vyska: 50 }, 180)).toMatchObject({ fotkaSirka: 100, fotkaVyska: 50 })
    expect(vojdiDo(400, 600, { sirka: 0, vyska: 0 }, 0)).toMatchObject({ fotkaSirka: 0, fotkaVyska: 0 })
  })
  it('bod pod prstom ostane pod prstom', () => {
    const bod = { x: 100, y: 0 }
    const p = priblizK(CELA, 4, bod, r)
    // Miesto na fotke pod bodom pred priblížením a po ňom.
    expect((bod.x - p.x) / p.mierka).toBeCloseTo(100)
    expect(p.mierka).toBe(4)
  })
  it('fotka neujde z obrazovky a mierka má hranice', () => {
    expect(zarovnaj({ mierka: 2, x: 9999, y: 9999 }, r)).toEqual({ mierka: 2, x: 200, y: 0 })
    expect(zarovnaj({ mierka: 0.2, x: 50, y: 50 }, r)).toEqual(CELA)
    expect(priblizK(CELA, 100, { x: 0, y: 0 }, r).mierka).toBe(NAJVIAC)
    expect(priblizK({ mierka: 3, x: 200, y: 100 }, 1, { x: 10, y: 10 }, r)).toEqual(CELA)
  })
})
