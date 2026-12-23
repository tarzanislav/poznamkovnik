// SPDX-License-Identifier: MPL-2.0
//
// Balík Web Push a lístok (0009 B1): vzorka z RFC 8291, rovnaká dĺžka, kto ho otvorí a či ho služba prijme.
import { DLZKA_BALIKA_UPOZORNENIA, naB64, textNaBajty, zB64 } from '@poznamkovnik/protokol'
import { describe, expect, test } from 'vitest'
import { novyKlucListkov, podpisovacListkov, zasifrujUpozornenie } from '../src/pripomienky/balik'
import { novyOdber, overListok } from './pomocky/prehliadac'

const P256 = { name: 'ECDH', namedCurve: 'P-256' } as const

describe('balík upozornenia', () => {
  test('K12 vzorka z prílohy A RFC 8291 vyjde bajt po bajte', async () => {
    const verejny = zB64('BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8')
    const jwk = { kty: 'EC', crv: 'P-256', x: naB64(verejny.subarray(1, 33)), y: naB64(verejny.subarray(33)) }
    const par = {
      publicKey: await crypto.subtle.importKey('raw', verejny, P256, true, []),
      privateKey: await crypto.subtle.importKey('jwk', { ...jwk, d: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw' }, P256, false, ['deriveBits']),
    }
    const text = textNaBajty('When I grow up, I want to be a watermelon')
    const balik = await zasifrujUpozornenie(
      { p256dh: zB64('BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4'), auth: zB64('BTBZMqHH6r4Tts7J_aSIgg') },
      text, par, zB64('DGv6ra1nlYgDCS1FRnbzlw'), text.length + 1,
    )
    expect(naB64(balik)).toBe('DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN')
  })

  test('K13 (časť) balík je vždy rovnako dlhý, otvorí ho len správny prehliadač a dva rovnaké texty nemajú nič spoločné', async () => {
    const p = await novyOdber()
    const baliky = []
    for (const t of ['', 'a', 'Zobrať lieky', 'ž'.repeat(500), 'Zobrať lieky']) {
      const balik = await zasifrujUpozornenie(p, textNaBajty(t))
      expect(balik).toHaveLength(DLZKA_BALIKA_UPOZORNENIA)
      expect(await p.otvor(balik)).toBe(t)
      baliky.push(balik)
    }
    expect(baliky[2]!.subarray(0, 16)).not.toEqual(baliky[4]!.subarray(0, 16))
    expect(baliky[2]!.subarray(21, 86)).not.toEqual(baliky[4]!.subarray(21, 86))
    await expect(zasifrujUpozornenie(p, new Uint8Array(1024))).rejects.toThrow()
    // Bez tajomstva odberu (server, služba) balík nevznikne a iný prehliadač ho neotvorí.
    await expect(p.otvor(await zasifrujUpozornenie({ p256dh: p.p256dh, auth: new Uint8Array(16) }, textNaBajty('podvrh')))).rejects.toThrow()
    await expect((await novyOdber()).otvor(baliky[0]!)).rejects.toThrow()
  })

  test('K13 lístok podpísaný dopredu platí v čase upozornenia a patrí jednej službe', async () => {
    const k = await novyKlucListkov()
    const kedy = Date.UTC(2027, 0, 20, 6)
    const listok = await (await podpisovacListkov(k, 'https://web.push.apple.com/QGk3', 'https://aplikacia.example'))(kedy)
    expect(await overListok(listok, zB64(k.verejny))).toEqual({ aud: 'https://web.push.apple.com', exp: kedy / 1000 + 12 * 3600, sub: 'https://aplikacia.example' })
    await expect(overListok(listok, zB64((await novyKlucListkov()).verejny))).rejects.toThrow()
  })
})
