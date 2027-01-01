// SPDX-License-Identifier: MPL-2.0
import { describe, expect, it } from 'vitest'
import { type Chlpacik, doSkratky, GENY, hviezdy, kolkoZoStyroch, kriz, MIEST, najlepsiPar, overStado, PAR, potomok, sedi, sPreklepmi, ULOHY_G, type UlohaG, vlakno, VRH, vyberChov, vzhlad, zoSkratky } from '../src/moduly/hry/genetik/logika'
import { nahodaZo } from '../src/moduly/hry/nahoda'

const A = zoSkratky('Mm Rr Bb Uu Cc Hh')

describe('dedičnosť', () => {
  it('z dvoch zelených je modrá, zelená a žltá v pomere 1 : 2 : 1 a rohy má jeden zo štyroch', () => {
    expect(kriz(A, A, 'farba')).toEqual([[true, true], [true, false], [false, true], [false, false]])
    expect((['modra', 'zelena', 'zlta'] as const).map((f) => kolkoZoStyroch(A, A, 'farba', f))).toEqual([1, 2, 1])
    expect(kolkoZoStyroch(A, A, 'rohy', true)).toBe(1)
    expect(kolkoZoStyroch(A, A, 'bodky', true)).toBe(3)
  })
  it('skrytá vlastnosť sa ukáže, len keď sú obe alely skryté', () => {
    expect(vzhlad(zoSkratky('MM RR BB UU CC HH'))).toEqual({ farba: 'modra', rohy: false, bodky: true, usi: true, chvost: true, srst: false })
    expect(vzhlad(zoSkratky('mm rr bb uu cc hh'))).toEqual({ farba: 'zlta', rohy: true, bodky: false, usi: false, chvost: false, srst: true })
    expect(vzhlad(A)).toEqual({ farba: 'zelena', rohy: false, bodky: true, usi: true, chvost: true, srst: false })
  })
  it('mláďa má vždy jednu alelu od mamy a jednu od otca a pomery vychádzajú', () => {
    const r = nahodaZo(5)
    const [m, o] = [zoSkratky('MM Rr bb UU cc Hh'), zoSkratky('mm Rr Bb uu CC HH')]
    let rohatych = 0
    for (let i = 0; i < 4000; i++) {
      const p = potomok(m, o, r)
      for (const gen of GENY) expect(m[gen].includes(p[gen][0]) && o[gen].includes(p[gen][1])).toBe(true)
      if (vzhlad(p).rohy) rohatych++
    }
    expect(rohatych / 4000).toBeGreaterThan(0.22)
    expect(rohatych / 4000).toBeLessThan(0.28)
  })
  it('skratka tam a späť', () => {
    for (const u of ULOHY_G) for (const s of u.stado) expect(doSkratky(zoSkratky(s))).toBe(s)
  })
})

/** Chovateľ, ktorý vždy spáruje najlepšiu dvojicu a nechá si najvhodnejších. */
function chovaj(u: UlohaG, zarodok: number): number {
  const r = nahodaZo(zarodok)
  let id = 0
  let stado: Chlpacik[] = u.stado.map((s) => ({ id: id++, g: zoSkratky(s), generacia: 0 }))
  for (let vrhov = 1; vrhov <= 200; vrhov++) {
    const par = najlepsiPar(stado, u.chcem)!
    const mladata = Array.from({ length: VRH }, (): Chlpacik => ({ id: id++, g: potomok(par[0].g, par[1].g, r), generacia: vrhov }))
    if (mladata.filter((m) => sedi(vzhlad(m.g), u.chcem)).length >= u.naraz) return vrhov
    stado = [...vyberChov([...stado, ...mladata], u.chcem)]
  }
  return Infinity
}

describe('úlohy', () => {
  it('nikto zo stáda ešte nesplňa žiadosť a obe potrebné alely v stáde sú', () => {
    expect(new Set(ULOHY_G.map((u) => u.id)).size).toBe(ULOHY_G.length)
    for (const u of ULOHY_G) if (u.naraz === 1) for (const s of u.stado) expect(sedi(vzhlad(zoSkratky(s)), u.chcem), u.id).toBe(false)
  })
  it('každá sa dá splniť a na tri hviezdy to vychádza častejšie než nie', () => {
    for (const u of ULOHY_G) {
      const v = Array.from({ length: 60 }, (_, i) => chovaj(u, 100 + i))
      expect(Math.max(...v), u.id).toBeLessThan(80)
      const stredny = [...v].sort((a, b) => a - b)[30]!
      if (process.env['UKAZ']) console.log(u.id, stredny, Math.max(...v))
      expect(stredny, `${u.id}: ${stredny}`).toBeLessThanOrEqual(u.vrhov)
    }
  })
  it('hviezdy', () => {
    const u = ULOHY_G[1]!
    expect([1, 2, 3, 4, 5].map((n) => hviezdy(u, n))).toEqual([3, 3, 2, 2, 1])
  })
})

describe('DNA', () => {
  it('páry sú A–T a C–G, vlákno nemá tri rovnaké za sebou a preklepov je presne toľko', () => {
    for (let z = 0; z < 80; z++) {
      const v = vlakno(14, nahodaZo(z))
      expect(v).toHaveLength(14)
      for (let i = 2; i < v.length; i++) expect(v[i] === v[i - 1] && v[i] === v[i - 2]).toBe(false)
      const { dolne, chyby } = sPreklepmi(v, 3, nahodaZo(z + 500))
      expect(v.flatMap((p, i) => (dolne[i] === PAR[p] ? [] : [i]))).toEqual(chyby)
      expect(chyby).toHaveLength(3)
    }
  })
  it('pokazené stádo sa odmietne', () => {
    const c = { id: 1, g: A, generacia: 0 }
    expect(overStado(JSON.parse(JSON.stringify([c])))).toBeDefined()
    for (const zle of [undefined, [], [{ ...c, g: {} }], [c, c], Array.from({ length: 9 }, (_, id) => ({ ...c, id }))]) expect(overStado(zle)).toBeUndefined()
  })
})
