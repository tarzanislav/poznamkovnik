// SPDX-License-Identifier: MPL-2.0
import { describe, expect, it } from 'vitest'
import { ean13, pasy } from './ciarovy'

describe('čiarový kód', () => {
  it('EAN-13 má 95 modulov a ochranné pásy', () => {
    for (const kod of ['2000000000015', '2800123004560', '4003994155486']) {
      const m = ean13(kod)
      expect(m).toHaveLength(95)
      expect(m.slice(0, 3) + m.slice(45, 50) + m.slice(92)).toBe('10101010101')
    }
  })
  it('pásy pokrývajú presne jednotky', () => {
    const m = ean13('2000000000015')
    const spat = Array.from({ length: 95 }, () => '0')
    for (const [od, sirka] of pasy(m)) for (let i = 0; i < sirka; i++) spat[od + i] = '1'
    expect(spat.join('')).toBe(m)
  })
  it('číslice sa dajú prečítať späť', () => {
    // Pravá polovica má pevný zápis; ľavú si čítačka overí kontrolnou číslicou.
    const prava = ['1110010', '1100110', '1101100', '1000010', '1011100', '1001110', '1010000', '1000100', '1001000', '1110100']
    const m = ean13('2000000123455')
    expect(Array.from({ length: 6 }, (_, i) => prava.indexOf(m.slice(50 + i * 7, 57 + i * 7))).join('')).toBe('123455')
  })
  it('zlý kód odmietne', () => expect(() => ean13('123')).toThrow())
})
