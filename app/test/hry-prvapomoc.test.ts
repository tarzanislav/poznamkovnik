// SPDX-License-Identifier: MPL-2.0
// Prvá pomoc: rytmus stláčania, kresba ku každému kroku a čísla, ktoré sa v texte nesmú zmeniť bez nového overenia zdroja.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { KRESBY, ZNAKY } from '../src/moduly/hry/prvapomoc/kresby'
import { cislaVolania, DIELIK, MINUTY, NA_OZIVOVANIE, NA_VDYCHY, type Situacia, TEMPO, uder } from '../src/moduly/hry/prvapomoc/logika'
import { JAZYKY } from '../src/texty/jazyky'

const obsah = (j: string) => JSON.parse(readFileSync(join(import.meta.dirname, `../../obsah/objavy/obj-prvapomoc-${j}.json`), 'utf8')) as { situacie: Situacia[]; kviz: unknown[]; upozornenie: string }
const kroky = (j: string) => obsah(j).situacie.flatMap((s) => s.kroky.map((k) => ({ id: `${s.id}-${k.id}`, text: `${k.text} ${k.pozn ?? ''}` })))

describe('rytmus stláčania', () => {
  it('drží 100 až 120 stlačení za minútu', () => {
    expect(TEMPO).toBeGreaterThanOrEqual(100)
    expect(TEMPO).toBeLessThanOrEqual(120)
    expect(uder(60_001, 'stale').poradie).toBe(TEMPO)
  })
  it('po tridsiatom stlačení nechá miesto na dva vdychy a začne odznova', () => {
    expect(uder(0, 'vdychy')).toMatchObject({ faza: 'stlac', cislo: 1 })
    expect(uder(29.5 * DIELIK, 'vdychy')).toMatchObject({ faza: 'stlac', cislo: 30 })
    expect(uder(30 * DIELIK + 1, 'vdychy')).toMatchObject({ faza: 'vdych', cislo: 1 })
    expect(uder(30 * DIELIK + NA_VDYCHY * 0.75, 'vdychy')).toMatchObject({ faza: 'vdych', cislo: 2 })
    expect(uder(30 * DIELIK + NA_VDYCHY + 1, 'vdychy')).toMatchObject({ faza: 'stlac', cislo: 1, poradie: 32 })
  })
  it('bez vdychov ráta stále dokola a každé stlačenie zaznie raz', () => {
    for (const rezim of ['vdychy', 'stale'] as const) {
      let pred = -1
      for (let ms = 0; ms < 90_000; ms += 7) {
        const { poradie, podiel, cislo } = uder(ms, rezim)
        expect(poradie - pred === 0 || poradie - pred === 1).toBe(true)
        expect(podiel).toBeGreaterThanOrEqual(0)
        expect(podiel).toBeLessThanOrEqual(1)
        expect(cislo).toBeLessThanOrEqual(30)
        pred = poradie
      }
    }
    expect(uder(30 * DIELIK + 1, 'stale')).toMatchObject({ faza: 'stlac', cislo: 1 })
  })
})

describe('obsah prvej pomoci', () => {
  it('každý krok aj kartička má kresbu a žiadna kresba nechýba ani nezvyšuje', () => {
    const id = kroky('sk').map((k) => k.id)
    expect([...id].sort()).toEqual(Object.keys(KRESBY).sort())
    for (const k of id) for (const t of KRESBY[k]!('112')) expect(`${t.d ?? ''}${t.m ?? ''}${t.x ?? ''}`, k).not.toMatch(/NaN|undefined/)
    expect(Object.keys(ZNAKY).sort()).toEqual(obsah('sk').situacie.map((s) => s.id).sort())
    for (const k of [...Object.keys(MINUTY), ...NA_OZIVOVANIE, ...Object.values(ZNAKY)]) expect(id).toContain(k)
  })
  it('overené čísla sú v každom jazyku rovnaké', () => {
    const CISLA: Record<string, readonly string[]> = {
      'ozivovanie-dych': ['10'], 'ozivovanie-stlac': ['5', '6'], 'ozivovanie-rytmus': ['100', '120', '30', '2'], 'ozivovanie-ruky': ['5'], 'dusenie-chrbat': ['5'], 'dusenie-brucho': ['5'], 'dojca-chrbat': ['5'], 'dojca-hrudnik': ['5'],
      'dojca-nereaguje': ['5', '30', '2'], 'krvacanie-drz': ['10'], 'popalenina-chlad': ['20'], 'nos-stlac': ['5', '10'], 'nos-potom': ['2'], 'popalenina-volaj': ['1', '20', '10', '10', '2', '5'],
    }
    for (const j of JAZYKY) {
      const k = new Map(kroky(j).map((x) => [x.id, x.text]))
      for (const [id, c] of Object.entries(CISLA)) for (const x of c) expect(k.get(id)!.match(/\d+/g), `${j} ${id}`).toContain(x)
    }
    for (const id of Object.keys(MINUTY)) expect(kroky('sk').find((k) => k.id === id)!.text).toContain(String(MINUTY[id]))
  })
  it('155 sa ukazuje len po slovensky a česky, 112 všade', () => {
    for (const j of JAZYKY) {
      expect(cislaVolania(j)).toContain('112')
      expect(cislaVolania(j).includes('155')).toBe(j === 'sk' || j === 'cs')
      const volania = obsah(j).situacie.flatMap((s) => s.kroky.filter((k) => k.id === 'volaj').map((k) => k.text))
      expect(volania).toHaveLength(obsah(j).situacie.length)
      for (const v of volania) {
        expect(v).toContain('112')
        expect(v.includes('155')).toBe(j === 'sk' || j === 'cs')
      }
      if (j !== 'sk' && j !== 'cs') expect(JSON.stringify(obsah(j))).not.toContain('155')
      expect(obsah(j).kviz.length).toBeGreaterThanOrEqual(8)
    }
  })
})
