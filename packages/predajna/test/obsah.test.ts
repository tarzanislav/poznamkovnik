// SPDX-License-Identifier: MPL-2.0
import { describe, expect, it } from 'vitest'
import texty from '../../../obsah/predajna/texty-sk.json'
import { DOVODY, OBALY, ODDELENIA, pravidlo, rozborKodu, SPOSOBY } from '../src/index'
import { mam, PRAVIDLA, TOVAR } from './pomocky'

const kluce = (x: object): string[] => Object.keys(x).sort()

describe('obsah', () => {
  it('každý tovar má názov, platný a jedinečný kód alebo číslo na váhe', () => {
    for (const t of TOVAR) expect((texty.tovar as Record<string, string>)[t.id], t.id).toMatch(/^\S.*\S$/)
    for (const co of ['id', 'ean', 'plu'] as const) {
      const maju = TOVAR.flatMap((t) => (t[co] === undefined ? [] : [t[co]]))
      expect(new Set(maju).size, co).toBe(maju.length)
    }
    for (const t of TOVAR) if (t.ean) expect(mam(rozborKodu(t.ean))).toEqual({ druh: 'kus', ean: t.ean })
  })

  it('názov je ako na cenovke: po slovensky, krátky, bez bodky na konci a každý iný', () => {
    const nazvy = Object.entries(texty.tovar)
    // Raz sa sem dostali anglické opisy obrázkov zo zadaní pre ChatGPT.
    const anglicke = new Set('an and bag bottle box bread can carton clear cup four glass in jar large of one pack paper plastic roll rolls small the three tray two white with'.split(' '))
    for (const [id, nazov] of nazvy) {
      expect(nazov.length, id).toBeLessThanOrEqual(32)
      expect(nazov, id).not.toMatch(/[.…]$/)
      expect(nazov.toLowerCase().split(/[^\p{L}]+/u).filter((slovo) => anglicke.has(slovo)), id).toEqual([])
      expect(nazov[0], id).toBe(nazov[0]!.toLocaleUpperCase('sk'))
    }
    expect(new Set(nazvy.map(([, n]) => n)).size).toBe(nazvy.length)
    expect(kluce(texty.tovar)).toEqual(TOVAR.map((t) => t.id).sort())
  })

  it('každé oddelenie, dôvod, obal a spôsob platby má text a nič navyše tam nie je', () => {
    expect(kluce(texty.oddelenia)).toEqual([...ODDELENIA].sort())
    expect(kluce(texty.dovody)).toEqual([...DOVODY].sort())
    expect(kluce(texty.obaly)).toEqual([...OBALY].sort())
    expect(kluce(texty.sposoby)).toEqual([...SPOSOBY].sort())
  })

  it('sladké a slané má sadzbu sladkostí, predajná cena je nad nákupnou', () => {
    for (const t of TOVAR) {
      if (t.oddelenie === 'sladke-slane') expect(t.dph, t.id).toBe(mam(pravidlo(PRAVIDLA, 'dph_sladkosti')))
      expect(t.cena * 100, t.id).toBeGreaterThan(t.nakup * (100 + t.dph))
    }
  })
})
