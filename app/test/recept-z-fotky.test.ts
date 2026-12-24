// SPDX-License-Identifier: MPL-2.0
import { expect, it } from 'vitest'
import { navody } from '../src/moduly/recepty/navod'
import { rozoberSurovinu } from '../src/moduly/recepty/suroviny'

it('návod na text z fotky je pre toto zariadenie; kde nie je jasné, sú všetky tri', () => {
  expect(navody('Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X)', 5)).toEqual(['iphone'])
  expect(navody('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 5)).toEqual(['iphone'])
  expect(navody('Mozilla/5.0 (Linux; Android 16) Chrome/158', 5)).toEqual(['android'])
  expect(navody('Mozilla/5.0 (Windows NT 10.0; Win64; x64)', 0)).toEqual(['windows'])
  expect(navody('Mozilla/5.0 (X11; Linux x86_64)', 0)).toEqual(['iphone', 'android', 'windows'])
})

it('skratka z kuchárky „lyž.“ je lyžica a „lyžíc“ ňou ostáva', () => {
  expect(rozoberSurovinu('2 lyž. oleja')).toMatchObject({ nazov: 'oleja', mnozstvo: '2', jednotka: 'lyzica' })
  expect(rozoberSurovinu('2 lyz. oleja')).toMatchObject({ nazov: 'oleja', jednotka: 'lyzica' })
  expect(rozoberSurovinu('1 lž. cukru')).toMatchObject({ nazov: 'cukru', jednotka: 'lyzica' })
  expect(rozoberSurovinu('5 lyžíc oleja')).toMatchObject({ mnozstvo: '5', jednotka: 'lyzica' })
})
