// SPDX-License-Identifier: MPL-2.0
import { describe, expect, it } from 'vitest'
import { hned } from '../src/moduly/hry/hladanie'
import { cervena, farba, hodnota } from '../src/moduly/hry/karty/karty'
import { jeStav, najlepsieMiesto, type Pravidla, type Rada, type StavKariet, urob } from '../src/moduly/hry/karty/pasians'
import { nahodaZo } from '../src/moduly/hry/nahoda'
import { CIEL, daSaVyhrat, ODPAD, PASIANS, STOL, ZASOBA } from '../src/moduly/hry/pasians/logika'
import { PAVUK } from '../src/moduly/hry/pavuk/logika'
import { najviacNaraz, VOLNE_POLIA, vyries } from '../src/moduly/hry/volne/logika'

const vsetky = (s: StavKariet) => s.kopy.flatMap((k) => k.karty).sort((a, b) => a - b)
/** Karty písané skratkou: „s1“ srdcové eso, „k“ káry, „z“ kríže, „p“ piky. */
const K = (x: string) => 'skzp'.indexOf(x[0]!) * 13 + Number(x.slice(1)) - 1

/** Hrá podľa rady, kým je čo; po každom ťahu musia sedieť pravidlá aj počet kariet. */
function dohraj(p: Pravidla, s: StavKariet, volby: Record<string, string>, najviac = 800): StavKariet {
  const karty = vsetky(s).join()
  for (let i = 0; i < najviac && !p.vyhra(s); i++) {
    const t = p.rada(s, volby) as Rada
    if (!t) return s
    if (t === 'zasoba') s = p.zoZasoby!(s, volby)!
    else {
      expect(p.smieVziat(s, t.z, t.od) && p.smiePolozit(s, t)).toBe(true)
      s = urob(p, s, t)
    }
    expect(vsetky(s).join()).toBe(karty)
  }
  return s
}

describe('pasians', () => {
  it('rozdá 28 kariet do stĺpcov, vrchné lícom, a rovnaký zárodok dá rovnaké rozdanie', () => {
    const s = PASIANS.rozdaj(nahodaZo(4), { tahanie: 'jedna' })
    expect(s.kopy.slice(STOL).map((k) => [k.karty.length, k.rubom])).toEqual([[1, 0], [2, 1], [3, 2], [4, 3], [5, 4], [6, 5], [7, 6]])
    expect(vsetky(s)).toEqual(Array.from({ length: 52 }, (_, i) => i))
    expect(s).toEqual(PASIANS.rozdaj(nahodaZo(4), { tahanie: 'jedna' }))
  })
  it('každé rozdanie sa dá vyhrať, po jednej aj po troch', () => {
    for (const tahanie of ['jedna', 'tri']) {
      for (let z = 1; z <= 12; z++) expect(daSaVyhrat(PASIANS.rozdaj(nahodaZo(z), { tahanie }), { tahanie }), `${tahanie} ${z}`).toBe(true)
    }
  })
  it('rada vedie len dovolenými ťahmi a dovedie až k výhre', () => {
    let vyhier = 0
    for (let z = 1; z <= 8; z++) if (PASIANS.vyhra(dohraj(PASIANS, PASIANS.rozdaj(nahodaZo(z), { tahanie: 'jedna' }), { tahanie: 'jedna' }))) vyhier++
    expect(vyhier).toBe(8)
  })
  it('na stĺpec opačná farba o jednu nižšia, na prázdny len kráľ, na cieľ od esa', () => {
    const prazdne = PASIANS.rozdaj(nahodaZo(1), {})
    const s: StavKariet = { ...prazdne, kopy: prazdne.kopy.map((k, i) => ({ ...k, rubom: 0, karty: ({ [ODPAD]: ['s1'], [STOL]: ['p9', 's8'], [STOL + 1]: ['k9'], [STOL + 2]: ['p8'], [STOL + 3]: ['p13'], [CIEL]: ['z1'] } as Record<number, string[]>)[i]?.map(K) ?? [] })) }
    const smie = (z: number, od: number, na: number) => PASIANS.smieVziat(s, z, od) && PASIANS.smiePolozit(s, { z, od, na })
    expect(smie(STOL + 2, 0, STOL + 1)).toBe(true)
    expect(smie(STOL + 1, 0, STOL + 2)).toBe(false)
    expect(smie(STOL, 1, STOL + 2)).toBe(false)
    expect(smie(STOL + 3, 0, STOL + 5)).toBe(true)
    expect(smie(STOL + 1, 0, STOL + 5)).toBe(false)
    expect(smie(ODPAD, 0, CIEL)).toBe(false)
    expect(smie(ODPAD, 0, CIEL + 1)).toBe(true)
    expect(najlepsieMiesto(PASIANS, s, ODPAD, 0)?.na).toBe(CIEL + 1)
    expect(najlepsieMiesto(PASIANS, s, STOL + 3, 0)).toBeUndefined()
  })
  it('zásoba po troch: vidno tri, vziať sa dá vrchná, po prejdení sa obráti v pôvodnom poradí', () => {
    let s = PASIANS.rozdaj(nahodaZo(2), { tahanie: 'tri' })
    const pred = s.kopy[ZASOBA]!.karty
    s = PASIANS.zoZasoby!(s, { tahanie: 'tri' })!
    expect(s.vidno).toBe(3)
    expect(s.kopy[ODPAD]!.karty.at(-1)).toBe(pred.at(-3))
    expect(PASIANS.smieVziat(s, ODPAD, 0)).toBe(false)
    while (s.kopy[ZASOBA]!.karty.length > 0) s = PASIANS.zoZasoby!(s, { tahanie: 'tri' })!
    expect(PASIANS.zoZasoby!(s, { tahanie: 'tri' })!.kopy[ZASOBA]!.karty).toEqual(pred)
  })
})

describe('pavúk', () => {
  it('rozdá 54 kariet, ostane päť pridaní; farieb je toľko, koľko sa vybralo', () => {
    for (const [farby, n] of [['jedna', 1], ['dve', 2], ['styri', 4]] as const) {
      const s = PAVUK.rozdaj(nahodaZo(3), { farby })
      expect(s.kopy.slice(9).map((k) => k.karty.length)).toEqual([6, 6, 6, 6, 5, 5, 5, 5, 5, 5])
      expect(s.kopy[0]!.karty).toHaveLength(50)
      expect(new Set(vsetky(s)).size).toBe(104)
      expect(new Set(vsetky(s).map(farba)).size).toBe(n)
    }
  })
  const stol = (...stlpce: string[][]): StavKariet => {
    const s = PAVUK.rozdaj(nahodaZo(1), {})
    return { ...s, kopy: s.kopy.map((k, i) => ({ ...k, rubom: 0, karty: i >= 9 ? (stlpce[i - 9] ?? []).map(K) : [] })) }
  }
  it('naraz sa berie len rad jednej farby, položiť sa dá na ktorúkoľvek farbu', () => {
    const s = stol(['p9', 'p8', 's7'], ['k10'], ['p8', 'p7'])
    expect(PAVUK.smieVziat(s, 9, 2)).toBe(true)
    expect(PAVUK.smieVziat(s, 9, 1)).toBe(false)
    expect(PAVUK.smieVziat(s, 11, 0)).toBe(true)
    expect(PAVUK.smiePolozit(s, { z: 11, od: 0, na: 9 })).toBe(false)
    expect(PAVUK.smiePolozit(stol(['p9'], ['k10']), { z: 9, od: 0, na: 10 })).toBe(true)
  })
  it('hotový rad od kráľa po eso sa odloží sám a odkryje kartu pod ním', () => {
    const rad = Array.from({ length: 12 }, (_, i) => `p${13 - i}`)
    const zaklad = stol(['k5', ...rad], ['p1'])
    const s = urob(PAVUK, { ...zaklad, kopy: zaklad.kopy.map((k, i) => (i === 9 ? { ...k, rubom: 1 } : k)) }, { z: 10, od: 0, na: 9 })
    expect(s.kopy[1]!.karty).toHaveLength(13)
    expect(s.kopy[9]).toMatchObject({ karty: [K('k5')], rubom: 0 })
  })
  it('pridať sa dá, len keď nie je prázdny stĺpec', () => {
    const s = PAVUK.rozdaj(nahodaZo(1), {})
    expect(PAVUK.zoZasoby!(s, {})!.kopy[0]!.karty).toHaveLength(40)
    expect(PAVUK.zoZasoby!({ ...s, kopy: s.kopy.map((k, i) => (i === 9 ? { ...k, karty: [], rubom: 0 } : k)) }, {})).toBeUndefined()
  })
  it('rada sa drží pravidiel a pri jednej farbe zvyčajne vyhrá', () => {
    let vyhier = 0
    for (let z = 1; z <= 12; z++) if (PAVUK.vyhra(dohraj(PAVUK, PAVUK.rozdaj(nahodaZo(z), { farby: 'jedna' }), {}, 400))) vyhier++
    expect(vyhier).toBeGreaterThan(8)
  })
})

describe('voľné polia', () => {
  it('koľko kariet sa presunie naraz', () => {
    const s = VOLNE_POLIA.rozdaj(nahodaZo(1), {})
    expect(najviacNaraz(s, 9)).toBe(5)
    const jeden = { ...s, kopy: s.kopy.map((k, i) => (i === 15 ? { ...k, karty: [] } : k)) }
    expect(najviacNaraz(jeden, 9)).toBe(10)
    expect(najviacNaraz(jeden, 15)).toBe(5)
  })
  it('počítač vie vyriešiť bežné rozdania a rada k riešeniu dovedie', () => {
    let vyriesene = 0
    for (let z = 1; z <= 6; z++) {
      const s = VOLNE_POLIA.rozdaj(nahodaZo(z), {})
      const cesta = hned(vyries(s, 40)) ?? hned(vyries(s, 160))
      if (!cesta) continue
      vyriesene++
      let x = s
      for (const t of cesta) {
        expect(VOLNE_POLIA.smieVziat(x, t.z, t.od) && VOLNE_POLIA.smiePolozit(x, t)).toBe(true)
        x = urob(VOLNE_POLIA, x, t)
      }
      expect(VOLNE_POLIA.vyhra(x)).toBe(true)
    }
    expect(vyriesene).toBe(6)
  })
})

it('uložený stav: poškodený alebo cudzí sa odmietne', () => {
  const s = PASIANS.rozdaj(nahodaZo(1), {})
  expect(jeStav(JSON.parse(JSON.stringify(s)), s)).toBe(true)
  for (const x of [null, {}, { ...s, kopy: s.kopy.slice(1) }, { ...s, kopy: s.kopy.map((k, i) => (i === 0 ? { ...k, karty: k.karty.slice(1) } : k)) }]) expect(jeStav(x, s)).toBe(false)
  expect([K('s1'), K('k13')].map((k) => [farba(k), hodnota(k), cervena(k)])).toEqual([[0, 0, true], [1, 12, true]])
})
