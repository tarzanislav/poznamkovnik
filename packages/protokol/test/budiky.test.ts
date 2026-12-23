// SPDX-License-Identifier: MPL-2.0
import { describe, expect, it } from 'vitest'
import {
  adresaSluzby, BUDIKY, ChybaProtokolu, dekodujSpravuKlienta, DLZKA_BALIKA_UPOZORNENIA, kodujSpravuKlienta, naHex, type NovyBudik,
  type SpravaBudiky, type ZmenaBudikov,
} from '../src/index'
import { nahoda } from './pomocky'

const n = nahoda(20261223)
const LISTOK = `${'a'.repeat(36)}.${'b'.repeat(150)}.${'c'.repeat(86)}`
const novy = (): NovyBudik => ({ id: naHex(n.bajty(8)), kedy: 1_800_000_000_000, listok: LISTOK })
const zmena = (nove: number, co: Partial<ZmenaBudikov> = {}): ZmenaBudikov =>
  ({ zariadenie: naHex(n.bajty(16)), adresa: 'https://fcm.googleapis.com/fcm/send/a:b', kluc: n.bajty(65), ostavaju: [], nove: Array.from({ length: nove }, novy), ...co })
const baliky = (pocet: number, dlzka = DLZKA_BALIKA_UPOZORNENIA) => Array.from({ length: pocet }, () => n.bajty(dlzka))
const prejde = (s: SpravaBudiky): boolean => {
  try {
    dekodujSpravuKlienta(kodujSpravuKlienta({ typ: 'budiky', ...s }))
    return true
  } catch (e) {
    if (e instanceof ChybaProtokolu) return false
    throw e
  }
}

describe('budíky', () => {
  it('V28 (časť) balík inej dĺžky, iný počet balíkov a priveľký zoznam sa odmietnu', () => {
    expect(DLZKA_BALIKA_UPOZORNENIA).toBe(1126)
    expect(prejde({ zoznamy: [zmena(2)], upozornenia: baliky(2) })).toBe(true)
    for (const dlzka of [0, 1, 1125, 1127, 4096]) expect(prejde({ zoznamy: [zmena(1)], upozornenia: baliky(1, dlzka) }), String(dlzka)).toBe(false)
    expect(prejde({ zoznamy: [zmena(2)], upozornenia: baliky(1) })).toBe(false)
    expect(prejde({ zoznamy: [zmena(1)], upozornenia: baliky(2) })).toBe(false)
    expect(prejde({ zoznamy: [zmena(BUDIKY.naZariadenie)], upozornenia: baliky(BUDIKY.naZariadenie) })).toBe(true)
    expect(prejde({ zoznamy: [zmena(BUDIKY.naZariadenie + 1)], upozornenia: baliky(BUDIKY.naZariadenie + 1) })).toBe(false)
    const ostavaju = Array.from({ length: BUDIKY.naZariadenie }, () => naHex(n.bajty(8)))
    // Najväčšia možná správa sa zmestí, šieste zariadenie nie.
    const plne = Array.from({ length: BUDIKY.zariadeni }, (_, i) => zmena(i === 0 ? BUDIKY.naZariadenie : 0, { ostavaju, adresa: `https://web.push.apple.com/${'x'.repeat(996)}` }))
    expect(prejde({ zoznamy: plne, upozornenia: baliky(BUDIKY.naZariadenie) })).toBe(true)
    expect(prejde({ zoznamy: [...plne, zmena(0)], upozornenia: baliky(BUDIKY.naZariadenie) })).toBe(false)
  })

  it('V28 (časť) zrušenie odberu nenesie nič ďalšie a zariadenie je v správe raz', () => {
    const nic = { adresa: null, kluc: null }
    expect(prejde({ zoznamy: [zmena(0, nic)], upozornenia: [] })).toBe(true)
    expect(prejde({ zoznamy: [zmena(1, nic)], upozornenia: baliky(1) })).toBe(false)
    expect(prejde({ zoznamy: [zmena(0, { ...nic, ostavaju: ['00'.repeat(8)] })], upozornenia: [] })).toBe(false)
    expect(prejde({ zoznamy: [zmena(0, { adresa: null })], upozornenia: [] })).toBe(false)
    expect(prejde({ zoznamy: [zmena(0, { kluc: null })], upozornenia: [] })).toBe(false)
    const z = zmena(0)
    expect(prejde({ zoznamy: [z, z], upozornenia: [] })).toBe(false)
  })

  it('V28 (časť) lístok a adresa nemôžu do požiadavky vložiť nič cudzie', () => {
    const sListkom = (listok: string) => prejde({ zoznamy: [zmena(0, { nove: [{ ...novy(), listok }] })], upozornenia: baliky(1) })
    expect(sListkom(LISTOK)).toBe(true)
    for (const zly of ['', 'a.b.c', `${LISTOK}\r\nx: y`, `${LISTOK}, k=abc`, `${LISTOK}a`, `a.${'b'.repeat(600)}.${'c'.repeat(86)}`]) expect(sListkom(zly), zly).toBe(false)
    for (const zla of ['', 'https://web.push.apple.com/a b', 'https://web.push.apple.com/á', `https://web.push.apple.com/${'x'.repeat(1000)}`]) {
      expect(prejde({ zoznamy: [zmena(0, { adresa: zla })], upozornenia: [] }), zla).toBe(false)
    }
  })

  it('V28 adresa odberu vedie len na známe služby', () => {
    for (const dobra of [
      'https://fcm.googleapis.com/fcm/send/abc:def', 'https://updates.push.services.mozilla.com/wpush/v2/gAAAA', 'https://web.push.apple.com/QGk3',
      'https://wns2-db5p.notify.windows.com/w/?token=BQYAAAB', 'https://FCM.GOOGLEAPIS.COM/fcm/send/abc', 'https://fcm.googleapis.com:443/x',
    ]) expect(adresaSluzby(dobra)?.protocol, dobra).toBe('https:')
    for (const zla of [
      'https://fcm.googleapis.com@zly.example/x', 'https://a:b@fcm.googleapis.com/x', 'https://a@fcm.googleapis.com/x', 'https://fcm.googleapis.com.zly.example/x',
      'https://zly.example/fcm.googleapis.com', 'https://zly.example/?a=web.push.apple.com', 'http://fcm.googleapis.com/fcm/send/abc', 'https://fcm.googleapis.com:8443/x',
      'https://fcm.googleapis.com./x', 'https://xnotify.windows.com/x', 'https://.notify.windows.com/x', 'https://notify.windows.com/x', 'https://zly-notify.windows.com.zly.example/x',
      'https://poznamkovnik-sync.ucet.workers.dev/s/00000000000000000000000000000000', 'https://[::1]/x', 'https://169.254.169.254/latest/meta-data', 'https://web.push.apple.com%2f@zly.example/',
      'javascript:alert(1)', 'web.push.apple.com/x', '',
    ]) expect(adresaSluzby(zla), zla).toBeUndefined()
    // Prehliadač aj server zvrátenú lomku čítajú rovnako: volá sa rozobratá adresa, nie text.
    expect(adresaSluzby('https://fcm.googleapis.com\\@zly.example/x')?.hostname).toBe('fcm.googleapis.com')
  })
})
