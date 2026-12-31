// SPDX-License-Identifier: MPL-2.0
import { describe, expect, it } from 'vitest'
import { ChybaProtokolu, dekodujSpravuKlienta, dekodujSpravuServera, DLZKA_BALIKA_UPOZORNENIA, kodujSpravuKlienta, kodujSpravuServera, LIMITY, naHex, type OknoZvonceka, type SpravaZvoncek, ZVONCEK } from '../src/index'
import { nahoda } from './pomocky'

const n = nahoda(20261229)
const HODINA = 3_600_000
const LISTOK = `${'a'.repeat(36)}.${'b'.repeat(150)}.${'c'.repeat(86)}`
const OD = 1_800_000_000_000
const okna = (pocet: number): OknoZvonceka[] => Array.from({ length: pocet }, (_, i) => ({ od: OD + i * ZVONCEK.okno, do: OD + (i + 1) * ZVONCEK.okno, listok: LISTOK }))
const zvoncek = (co: Partial<SpravaZvoncek> = {}): SpravaZvoncek => ({
  podpis: naHex(n.bajty(8)), adresa: 'https://fcm.googleapis.com/fcm/send/a:b', kluc: n.bajty(65), opakovat: true, okna: okna(2), upozornenia: [n.bajty(DLZKA_BALIKA_UPOZORNENIA)], ...co,
})
const prejde = (s: SpravaZvoncek): boolean => {
  try {
    expect(dekodujSpravuKlienta(kodujSpravuKlienta({ typ: 'zvoncek', ...s }))).toMatchObject({ typ: 'zvoncek', podpis: s.podpis, adresa: s.adresa, okna: s.okna })
    return true
  } catch (e) {
    if (e instanceof ChybaProtokolu) return false
    throw e
  }
}

describe('zvonček nákupu', () => {
  it('správy prejdú tam aj späť a sú malé', () => {
    expect(prejde(zvoncek())).toBe(true)
    // Najväčší možný zvonček sa zmestí do hlavičky.
    expect(prejde(zvoncek({ okna: okna(ZVONCEK.okien), adresa: `https://web.push.apple.com/${'x'.repeat(996)}` }))).toBe(true)
    expect(kodujSpravuKlienta({ typ: 'zvoncek', ...zvoncek({ okna: okna(ZVONCEK.okien) }) }).length).toBeLessThan(LIMITY.hlavicka)
    for (const s of [{ typ: 'zazvon', okruh: 0 }, { typ: 'zazvon', okruh: 1 }, { typ: 'videne' }] as const) {
      expect(dekodujSpravuKlienta(kodujSpravuKlienta(s))).toEqual(s)
      expect(kodujSpravuKlienta(s).length).toBeLessThan(30)
    }
    for (const s of [{ typ: 'zvoncek_mam', podpis: null, do: 0, zruseny: true }, { typ: 'zvoncek_mam', podpis: naHex(n.bajty(8)), do: OD, zruseny: false }] as const) expect(dekodujSpravuServera(kodujSpravuServera(s))).toEqual(s)
  })

  it('zrušenie nenesie nič ďalšie a celý zvonček má všetko', () => {
    const nic = { adresa: null, kluc: null, okna: [], upozornenia: [] }
    expect(prejde(zvoncek(nic))).toBe(true)
    for (const navyse of [{ kluc: n.bajty(65) }, { okna: okna(1) }, { upozornenia: [n.bajty(DLZKA_BALIKA_UPOZORNENIA)] }]) expect(prejde(zvoncek({ ...nic, ...navyse }))).toBe(false)
    for (const chyba of [{ kluc: null }, { okna: [] }, { upozornenia: [] }]) expect(prejde(zvoncek(chyba))).toBe(false)
    expect(prejde(zvoncek({ upozornenia: [n.bajty(DLZKA_BALIKA_UPOZORNENIA), n.bajty(DLZKA_BALIKA_UPOZORNENIA)] }))).toBe(false)
    for (const dlzka of [0, 1125, 1127]) expect(prejde(zvoncek({ upozornenia: [n.bajty(dlzka)] })), String(dlzka)).toBe(false)
  })

  it('okná idú za sebou, neprekrývajú sa, nie sú dlhé a nie je ich priveľa', () => {
    const [a, b] = okna(2) as [OknoZvonceka, OknoZvonceka]
    expect(prejde(zvoncek({ okna: [a, { ...b, od: b.od + HODINA }] }))).toBe(true)
    for (const zle of [[b, a], [a, a], [a, { ...b, od: b.od - 1 }], [{ ...a, do: a.od }], [{ ...a, do: a.od - 1 }], [{ ...a, do: a.do + 1 }], okna(ZVONCEK.okien + 1)]) expect(prejde(zvoncek({ okna: zle }))).toBe(false)
    for (const listok of ['', 'a.b.c', `${LISTOK}\r\nx: y`, `${LISTOK}, k=abc`]) expect(prejde(zvoncek({ okna: [{ ...a, listok }] })), listok).toBe(false)
  })
})

describe('zvonček pridelenej pripomienky', () => {
  it('druhý zvonček má rovnaký tvar aj pravidlá a vlastné čísla správ, takže si ho verzia 0.3.0 s nákupom nepomýli', () => {
    const s = zvoncek({ opakovat: false })
    const ramec = kodujSpravuKlienta({ typ: 'zvoncek_pripomienky', ...s })
    expect(dekodujSpravuKlienta(ramec)).toMatchObject({ typ: 'zvoncek_pripomienky', podpis: s.podpis, okna: s.okna })
    expect(() => dekodujSpravuKlienta(kodujSpravuKlienta({ typ: 'zvoncek_pripomienky', ...s, upozornenia: [] }))).toThrow(ChybaProtokolu)
    const komu = Array.from({ length: LIMITY.clenovRodiny }, () => naHex(n.bajty(16)))
    const mam = { typ: 'zvoncek_pripomienky_mam', podpis: null, do: 0, zruseny: false } as const
    const spravy = [{ typ: 'pridelene', komu }, { typ: 'pridelene_videne' }] as const
    for (const x of spravy) expect(dekodujSpravuKlienta(kodujSpravuKlienta(x))).toEqual(x)
    expect(dekodujSpravuServera(kodujSpravuServera(mam))).toEqual(mam)
    expect([ramec, ...spravy.map((x) => kodujSpravuKlienta(x)), kodujSpravuServera(mam)].map((x) => x[0])).toEqual([18, 19, 20, 79])
    expect(kodujSpravuKlienta(spravy[0]).length).toBeLessThan(500)
  })

  it('príjemcov nie je viac než členov rodiny a nič navyše sa pribaliť nedá', () => {
    const hlavicka = (h: object): Uint8Array => {
      const json = new TextEncoder().encode(JSON.stringify(h))
      return Uint8Array.of(19, 0, 0, json.length >> 8, json.length & 255, ...json)
    }
    const clen = naHex(n.bajty(16))
    expect(dekodujSpravuKlienta(hlavicka({ komu: [clen] }))).toEqual({ typ: 'pridelene', komu: [clen] })
    for (const zla of [{}, { komu: clen }, { komu: ['Mama'] }, { komu: Array(LIMITY.clenovRodiny + 1).fill(clen) }, { komu: [clen], text: 'príď domov' }]) {
      expect(() => dekodujSpravuKlienta(hlavicka(zla)), JSON.stringify(zla)).toThrow(ChybaProtokolu)
    }
  })
})
