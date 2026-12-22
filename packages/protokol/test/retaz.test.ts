// SPDX-License-Identifier: MPL-2.0
import { describe, expect, it } from 'vitest'
import {
  type Bajty, type DovodRetaze, naHex, type Overene, pouziZaznam, PRAZDNA_RETAZ, type RolaClena, type StavRetaze, type UkonClenstva,
  type ZaznamClenstva,
} from '../src/index'

const P = 'aa'.repeat(16)
const odtlacok = (n: number, vetva = 0): Bajty => new Uint8Array(32).fill(n + 1 + vetva * 100)
const pk = (kto: number): Bajty => new Uint8Array(32).fill(kto)
const idClena = (kto: number): string => naHex(new Uint8Array(16).fill(kto))

function krok(stav: StavRetaze, kto: number, ukon: UkonClenstva, koho: number, rola?: RolaClena, zmena: Partial<ZaznamClenstva> = {}) {
  const z: ZaznamClenstva = {
    priestor: P, n: stav.n + 1, pred: stav.hlava, ukon, clen: idClena(koho), podpisal: pk(kto),
    ...(rola ? { rola } : {}), ...(ukon === 'pridaj' ? { karta: new Uint8Array(137) } : {}), ...zmena,
  }
  const overene: Overene = {
    odtlacok: odtlacok(z.n), idPodpisujuceho: idClena(kto),
    ...(ukon === 'pridaj' ? { karta: { identitaPk: pk(koho), id: idClena(koho) } } : {}),
  }
  return pouziZaznam(stav, P, z, overene)
}
const ok = (v: ReturnType<typeof krok>): StavRetaze => {
  if ('chyba' in v) throw new Error(v.chyba)
  return v.stav
}
const chyba = (v: ReturnType<typeof krok>): DovodRetaze | undefined => ('chyba' in v ? v.chyba : undefined)

const H = 1
const D = 2
const X = 3
const zaklad = ok(krok(ok(krok(PRAZDNA_RETAZ, H, 'pridaj', H, 'hlavny')), H, 'pridaj', D, 'dospely'))

describe('pravidlá reťaze členstva', () => {
  it('záznam 0 je len pridanie seba ako hlavný', () => {
    expect(chyba(krok(PRAZDNA_RETAZ, H, 'pridaj', D, 'hlavny'))).toBe('zakladatel')
    expect(chyba(krok(PRAZDNA_RETAZ, H, 'pridaj', H, 'dospely'))).toBe('zakladatel')
    expect(chyba(krok(PRAZDNA_RETAZ, H, 'odober', H))).toBe('zakladatel')
  })
  it('odmietne iné poradie, iného predchodcu a iný priestor', () => {
    expect(chyba(krok(zaklad, H, 'odober', D, undefined, { n: 1 }))).toBe('poradie')
    expect(chyba(krok(zaklad, H, 'odober', D, undefined, { n: 3 }))).toBe('poradie')
    expect(chyba(krok(zaklad, H, 'odober', D, undefined, { pred: odtlacok(1, 1) }))).toBe('poradie')
    expect(chyba(krok(zaklad, H, 'odober', D, undefined, { priestor: 'bb'.repeat(16) }))).toBe('priestor')
  })
  it('meniť smie len hlavný účet, odobrať seba smie každý člen', () => {
    expect(chyba(krok(zaklad, D, 'pridaj', X, 'dieta'))).toBe('bez_prava')
    expect(chyba(krok(zaklad, D, 'zmen_rolu', D, 'hlavny'))).toBe('bez_prava')
    expect(chyba(krok(zaklad, D, 'odober', H))).toBe('bez_prava')
    expect(chyba(krok(zaklad, X, 'odober', X))).toBe('bez_prava')
    expect(ok(krok(zaklad, D, 'odober', D)).clenovia.has(idClena(D))).toBe(false)
  })
  it('posledný hlavný účet sa nedá odobrať ani znížiť', () => {
    expect(chyba(krok(zaklad, H, 'odober', H))).toBe('posledny_hlavny')
    expect(chyba(krok(zaklad, H, 'zmen_rolu', H, 'dospely'))).toBe('posledny_hlavny')
    const dvaja = ok(krok(zaklad, H, 'zmen_rolu', D, 'hlavny'))
    expect(ok(krok(dvaja, H, 'zmen_rolu', H, 'dospely')).clenovia.get(idClena(H))?.rola).toBe('dospely')
    // Odobratý hlavný účet už podpisovať nesmie.
    const bezH = ok(krok(dvaja, D, 'odober', H))
    expect(chyba(krok(bezH, H, 'pridaj', X, 'dieta'))).toBe('bez_prava')
  })
  it('karta musí patriť pridávanému, člen sa nepridá dvakrát, neznámy sa nemení', () => {
    expect(chyba(krok(zaklad, H, 'pridaj', X, 'dieta', { clen: idClena(9) }))).toBe('karta')
    expect(chyba(krok(zaklad, H, 'pridaj', D, 'dieta'))).toBe('uz_je_clen')
    expect(chyba(krok(zaklad, H, 'zmen_rolu', X, 'dieta'))).toBe('nie_je_clen')
    expect(chyba(krok(zaklad, H, 'odober', X))).toBe('nie_je_clen')
    expect(chyba(krok(zaklad, H, 'zmen_rolu', D, 'dospely'))).toBe('rola')
    expect(chyba(krok(zaklad, H, 'zmen_rolu', D, 'zariadenie'))).toBe('rola')
  })
  it('trinásty člen sa nezmestí', () => {
    let s = zaklad
    for (let k = 10; s.clenovia.size < 12; k++) s = ok(krok(s, H, 'pridaj', k, 'dieta'))
    expect(chyba(krok(s, H, 'pridaj', 99, 'dieta'))).toBe('plno')
  })
  it('pamätá si, po ktorom zázname treba vymeniť kľúč okruhu', () => {
    expect(zaklad.vymena).toEqual([-1, -1])
    const dieta = ok(krok(zaklad, H, 'zmen_rolu', D, 'dieta'))
    expect(dieta.vymena).toEqual([-1, 2])
    const dospely = ok(krok(dieta, H, 'zmen_rolu', D, 'dospely'))
    expect(dospely.vymena).toEqual([-1, 2])
    expect(ok(krok(dospely, H, 'odober', D)).vymena).toEqual([4, 4])
  })
})
