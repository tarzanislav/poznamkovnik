// SPDX-License-Identifier: MPL-2.0
import { describe, expect, it } from 'vitest'
import { hned } from '../src/moduly/hry/hladanie'
import { celok, type DoskaGo, type Farba, PAS, type PartiaGo, poloz, precoNie, prehraj, skupina, tahaj, zaciatok, zrataj } from '../src/moduly/hry/go/logika'
import { Plocha } from '../src/moduly/hry/go/plocha'
import { najdiTah, odhadniMrtve } from '../src/moduly/hry/go/pocitac'
import { kameneUlohy, ULOHY } from '../src/moduly/hry/go/skola'
import { nahodaZo } from '../src/moduly/hry/nahoda'

/** Obrázok dosky: X čierny, O biely, bodka prázdny. */
const doska = (...r: readonly string[]): DoskaGo => Uint8Array.from(r.join('').replaceAll(' ', ''), (z) => '.XO'.indexOf(z))
const partia = (d: DoskaGo, naTahu: Farba): PartiaGo => ({ ...zaciatok(Math.sqrt(d.length)), doska: d, naTahu, tahy: Array(20).fill(PAS).with(19, 0), kamene: [...d].flatMap((f, p) => (f ? [{ id: p + 1, pole: p, f: f as Farba }] : [])) })

describe('pravidlá Go', () => {
  it('skupina bez voľností sa zoberie, aj v rohu', () => {
    const d = doska('XO...', '.....', '.....', '.....', '.....')
    const v = poloz(d, 5, 5, 2)!
    expect(v.zobrate).toEqual([0])
    expect(v.doska[0]).toBe(0)
    expect(skupina(d, 5, 0).volnosti).toEqual(new Set([5]))
  })
  it('samovražda je zakázaná, ale branie má prednosť', () => {
    const d = doska('.O...', 'O....', '.....', '.....', '.....')
    expect(poloz(d, 5, 0, 1)).toBeUndefined()
    expect(poloz(d, 5, 0, 2)).toBeDefined()
    // Ťah do posledného oka zoberie bielych skôr, ako by čierny sám ostal bez voľností.
    expect([...poloz(doska('.OX..', 'OX...', 'X....', '.....', '.....'), 5, 0, 1)!.zobrate].sort()).toEqual([1, 5])
  })
  it('ko: hneď zobrať späť sa nesmie, po inom ťahu áno', () => {
    // . X O .      čierny zoberie bieleho na (1,1) ťahom na (1,2)
    const h = prehraj(9, [1, 2, 9, 12, 19, 20, 80, 10, 11])!
    expect(h.zajal[1]).toBe(1)
    expect(precoNie(h, 10)).toBe('opakovanie')
    expect(tahaj(h, 10)).toBeUndefined()
    const potom = tahaj(tahaj(h, 70)!, 72)!
    expect(precoNie(potom, 10)).toBeUndefined()
  })
  it('dva pasy, pokazený záznam a číslovanie kameňov', () => {
    const h = prehraj(9, [40, PAS, PAS])!
    expect(h.pasov).toBe(2)
    expect(h.kamene).toEqual([{ id: 1, pole: 40, f: 1 }])
    expect(prehraj(9, [40, 40])).toBeUndefined()
    expect(prehraj(9, [99])).toBeUndefined()
  })
  it('čínske počítanie: kamene a územie, mŕtve sa vezmú, spoločné miesto nie je ničie', () => {
    const d = doska('..X.O', '..X.O', 'O.X.O', '..X.O', '..X.O')
    const r = zrataj(d, 5, new Set([10]), 5.5)
    expect(r.cierny).toBe(15)
    expect(r.biely).toBe(5 + 5.5)
    expect(r.pan[3]).toBe(0)
    expect(zrataj(d, 5, new Set(), 0).cierny).toBe(5)
    expect(celok(d, 5, 10)).toEqual([10])
  })
})

it('prvé kroky: riešenie každej úlohy naozaj platí', () => {
  const [chyt, zachran, obklic] = ULOHY.map((u) => {
    const d = new Uint8Array(u.n * u.n)
    for (const k of kameneUlohy(u)) d[k.pole] = k.f
    return { u, d, po: poloz(d, u.n, u.riesenie, 1)! }
  })
  expect(chyt!.po.zobrate).toEqual([12])
  expect(skupina(zachran!.d, 5, 12).volnosti).toEqual(new Set([17]))
  expect(skupina(zachran!.po.doska, 5, 12).volnosti.size).toBeGreaterThan(2)
  expect(zrataj(obklic!.d, 5, new Set(), 0).cierny).toBe(4)
  expect(zrataj(obklic!.po.doska, 5, new Set(), 0).cierny).toBe(5 + 6)
})

describe('počítač v Go', () => {
  it('rýchla doska sa nikdy nerozíde s pravidlami', () => {
    const r = nahodaZo(5)
    for (let k = 0; k < 6; k++) {
      let h = zaciatok(9)
      const b = new Plocha(9, k + 3)
      for (let i = 0; i < 140; i++) {
        const mozne = [...h.doska.keys()].filter((p) => precoNie(h, p) === undefined)
        for (const p of h.doska.keys()) {
          const ko = b.dnu(p) === b.ko
          const proti = precoNie(h, p)
          if (!ko && proti !== 'opakovanie') expect(b.smie(b.dnu(p), h.naTahu), `${i} ${p}`).toBe(proti === undefined)
          if (h.doska[p]) expect(b.poslednaVolnost(b.hlava[b.dnu(p)]!) > 0).toBe(skupina(h.doska, 9, p).volnosti.size === 1)
        }
        const p = mozne[Math.floor(r() * mozne.length)]
        if (p === undefined) break
        b.poloz(b.dnu(p), h.naTahu)
        h = tahaj(h, p)!
        expect([...h.doska.keys()].map((q) => b.farba[b.dnu(q)])).toEqual([...h.doska])
      }
    }
  })
  it('stredný poráža ľahkého a hra sa sama skončí dvoma pasmi', () => {
    const r = nahodaZo(21)
    for (let i = 0; i < 4; i++) {
      const stredny: Farba = i % 2 === 0 ? 1 : 2
      let h = zaciatok(9)
      while (h.pasov < 2) h = tahaj(h, hned(najdiTah(h, h.naTahu === stredny ? 'stredna' : 'lahka', r)).tah)!
      expect(h.tahy.length).toBeLessThan(200)
      const v = zrataj(h.doska, 9, hned(odhadniMrtve(h, r)), 5.5)
      expect(v.cierny > v.biely ? 1 : 2, `${v.cierny} : ${v.biely}`).toBe(stredny)
    }
  }, 30000)
  it('hotovú hru po pase súpera ukončí a spozná mŕtve kamene', () => {
    const d = doska(
      '..X.XO...', '.X.XXO.O.', 'XXXXOO...', '...XO..O.', '.O.XOOOO.', '...XXXXO.', 'XXXX..XOO', '.X.X.XXXO', 'X.XX.X.XO')
    const h = { ...partia(d, 2), pasov: 1, tahy: [...Array(30).fill(PAS)] }
    const m = hned(odhadniMrtve(h, nahodaZo(3)))
    expect([...m]).toEqual([37])
    const vyhrava = zrataj(d, 9, m, 5.5)
    const n = hned(najdiTah({ ...h, naTahu: vyhrava.cierny > vyhrava.biely ? 1 : 2 }, 'stredna', nahodaZo(4)))
    expect(n.tah).toBe(PAS)
  })
})
