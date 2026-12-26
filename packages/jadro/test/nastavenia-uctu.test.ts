// SPDX-License-Identifier: MPL-2.0
//
// Kraj školy a zapnutie časti pre učiteľov sú nastavenia účtu (0016): vyberú sa raz a platia na všetkých zariadeniach.

import { expect, test } from 'vitest'
import { kym, pockaj, simulovanyCas } from './pomocky/cas'
import { dveZariadenia, rodina } from './pomocky/scenare'
import { zosynchronizovane } from './pomocky/zariadenie'

simulovanyCas()

test('R75 kraj školy a zapnutý modul prídu na druhé zariadenie, súbežná zmena iného nastavenia ostane a kraj sa dá zrušiť', async () => {
  const { a, b } = await dveZariadenia()
  const ucet = (z: typeof a) => z.jadro.nastavenia.ucet.hodnota()
  expect(ucet(a).oblast_skoly).toBeUndefined()
  expect(ucet(a).moduly['ucitel']).toBeUndefined()
  await pockaj(a.jadro.nastavenia.upravUcet({ oblast_skoly: 'CZ/Praha 1–5' }))
  await pockaj(a.jadro.nastavenia.nastavModul('ucitel', true))
  await pockaj(b.jadro.nastavenia.upravUcet({ pamatas_si: false }))
  await zosynchronizovane(a, b)
  await kym(async () => ucet(b).oblast_skoly !== undefined && !ucet(a).pamatas_si, 'nastavenia na oboch')
  for (const z of [a, b]) expect(ucet(z)).toMatchObject({ oblast_skoly: 'CZ/Praha 1–5', pamatas_si: false, moduly: { ucitel: true } })
  await pockaj(b.jadro.nastavenia.upravUcet({ oblast_skoly: null }))
  await zosynchronizovane(a, b)
  await kym(async () => ucet(a).oblast_skoly === undefined, 'zrušený kraj')
  expect(ucet(a)).toMatchObject({ pamatas_si: false, moduly: { ucitel: true } })
})

test('R75 v rodine si časť pre učiteľov nezapne jeden druhému', async () => {
  const { a, otec } = await rodina({ otec: 'dospely' })
  await pockaj(a.jadro.nastavenia.nastavModul('ucitel', true))
  await pockaj(a.jadro.nastavenia.upravUcet({ oblast_skoly: 'SK/KE' }))
  await zosynchronizovane(a, otec)
  const { oblast_skoly, moduly } = otec.jadro.nastavenia.ucet.hodnota()
  expect([oblast_skoly, moduly['ucitel']]).toEqual([undefined, undefined])
})
