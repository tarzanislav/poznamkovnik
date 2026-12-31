// SPDX-License-Identifier: MPL-2.0
import { describe, expect, it } from 'vitest'
import { hned } from '../src/moduly/hry/doska/hladanie'
import { nahodaZo } from '../src/moduly/hry/nahoda'
import { menoPola, naPole, prehraj, zPola } from '../src/moduly/hry/sach/partia'
import { najdiTah } from '../src/moduly/hry/sach/pocitac'
import { kam, odkial, perft, premena, Sach, type Tah } from '../src/moduly/hry/sach/pravidla'

/** Ťahy písané políčkami: „e2e4 e7e5“, premena „a7a8n“. */
function zahraj(zapis: string): Tah[] {
  const tahy: Tah[] = []
  for (const z of zapis.split(' ')) {
    const t = prehraj(tahy)!.mozne.find((m) => menoPola(naPole(odkial(m))) + menoPola(naPole(kam(m))) + ['', '', 'n', 'b', 'r', 'q'][premena(m)]! === z)
    if (t === undefined) throw new Error(`Ťah ${z} nejde`)
    tahy.push(t)
  }
  return tahy
}
const koniec = (zapis: string) => prehraj(zahraj(zapis))!.koniec

describe('pravidlá šachu', () => {
  // Počty pozícií, na ktorých sa zhodujú všetky šachové programy; pokrývajú rošády, branie mimochodom, premeny aj väzby.
  it.each([
    ['začiatok', 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', [20, 400, 8902, 197281]],
    ['rošády a väzby', 'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1', [48, 2039, 97862]],
    ['mimochodom v koncovke', '8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1', [14, 191, 2812, 43238]],
    ['premeny', 'r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1', [6, 264, 9467]],
    ['premena s braním', 'rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8', [44, 1486, 62379]],
    ['stred hry', 'r4rk1/1pp1qppp/p1np1n2/2b1p1B1/2B1P1b1/P1NP1N2/1PP1QPPP/R4RK1 w - - 0 10', [46, 2079, 89890]],
  ])('počet pozícií: %s', (_, fen, pocty) => {
    expect(pocty.map((__, i) => perft(new Sach(fen), i + 1))).toEqual(pocty)
  })
  it('vrátenie ťahov vráti celú pozíciu aj s odtlačkom', () => {
    const s = new Sach('r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1')
    const pred = JSON.stringify([...s.d, s.odtlacok(), s.hodnota()])
    perft(s, 2)
    expect(JSON.stringify([...s.d, s.odtlacok(), s.hodnota()])).toBe(pred)
  })
  it('mat, pat, trojité opakovanie a málo figúr', () => {
    expect(koniec('f2f3 e7e5 g2g4 d8h4')).toBe('mat')
    expect(koniec('e2e3 a7a5 d1h5 a8a6 h5a5 h7h5 h2h4 a6h6 a5c7 f7f6 c7d7 e8f7 d7b7 d8d3 b7b8 d3h7 b8c8 f7g6 c8e6')).toBe('pat')
    expect(koniec('g1f3 g8f6 f3g1 f6g8 g1f3 g8f6 f3g1')).toBeUndefined()
    expect(koniec('g1f3 g8f6 f3g1 f6g8 g1f3 g8f6 f3g1 f6g8')).toBe('opakovanie')
    expect(new Sach('8/8/4k3/8/8/3NK3/8/8 w - - 0 1').malofiguriek()).toBe(true)
    expect(new Sach('8/8/4kb2/8/8/2B1K3/8/8 w - - 0 1').malofiguriek()).toBe(true)
    expect(new Sach('8/8/4k1b1/8/8/2B1K3/8/8 w - - 0 1').malofiguriek()).toBe(false)
    expect(new Sach('8/8/4k3/8/8/3NKN2/8/8 w - - 0 1').malofiguriek()).toBe(false)
    expect(new Sach('8/8/4k3/8/7P/4K3/8/8 w - - 0 1').malofiguriek()).toBe(false)
  })
  it('figúrky si držia totožnosť: rošáda, branie mimochodom, premena', () => {
    const p = prehraj(zahraj('e2e4 a7a6 e4e5 d7d5 e5d6 g8f6 g1f3 h7h6 f1c4 h6h5 e1g1 h5h4 d6c7 h4h3 c7b8n'))!
    const kde = (id: number) => p.figurky.find((f) => f.id === id)!
    expect(menoPola(kde(60).pole)).toBe('g1')
    expect(menoPola(kde(63).pole)).toBe('f1')
    expect(kde(52)).toMatchObject({ f: 2, pole: 1 })
    expect(p.zobrate).toEqual([-1, -1, -2])
    expect(prehraj([zPola(52) | (zPola(28) << 7)])).toBeUndefined()
  })
})

describe('počítač', () => {
  const najdi = (zapis: string, u: 'lahka' | 'stredna' | 'tazka', krokov?: number) => hned(najdiTah(zahraj(zapis), u, nahodaZo(3)), krokov)
  const meno = (t: Tah) => menoPola(naPole(odkial(t))) + menoPola(naPole(kam(t)))
  it('stredný aj ťažký dajú mat jedným ťahom', () => {
    const zapis = 'e2e4 e7e5 f1c4 b8c6 d1h5 g8f6'
    expect(meno(najdi(zapis, 'stredna'))).toBe('h5f7')
    expect(meno(najdi(zapis, 'tazka', 400))).toBe('h5f7')
  })
  it('ťažký vezme visiacu dámu a nenechá si vziať svoju', () => {
    expect(meno(najdi('e2e4 e7e5 g1f3 d8g5', 'tazka', 2000))).toBe('f3g5')
    expect(meno(najdi('e2e4 d7d5 e4d5 d8d5 b1c3', 'tazka', 3000)).slice(0, 2)).toBe('d5')
  })
  it('každá úroveň ťahá vždy podľa pravidiel', () => {
    for (const u of ['lahka', 'stredna'] as const) {
      const r = nahodaZo(11)
      const tahy: Tah[] = []
      for (let i = 0; i < 60; i++) {
        const p = prehraj(tahy)!
        if (p.koniec) break
        const t = hned(najdiTah(tahy, u, r))
        expect(p.mozne).toContain(t)
        tahy.push(t)
      }
    }
  })
})
