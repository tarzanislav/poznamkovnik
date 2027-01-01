// SPDX-License-Identifier: MPL-2.0
//
// Ochrana 2 (0026): pevná vzorka kľúčov a formátov 2. Keď ju zmena kódu zhodí, zmena rozbíja účty a rodiny, ktoré už prešli.
// Kľúče v tomto súbore sú TESTOVACIE. Podpisy a pečate majú v sebe náhodu, preto sa vzorka číta, nie vyrába znova.

import { dekodujPrepisZachrany, naHex, textAhoj, textNaBajty, textZachranaPrepis, zHex } from '@poznamkovnik/protokol'
import { expect, test } from 'vitest'
import { otvorBalik, posudBalik } from '../src/sifrovanie/balik'
import { overKartu2, overOsvedcenie2 } from '../src/sifrovanie/karta'
import { kluceUctu, kluceUctu2, kluceZariadenia } from '../src/sifrovanie/kluce'
import { aadUctu, aadVstupu } from '../src/sifrovanie/parovanie'
import { overPodpis2, sha256 } from '../src/sifrovanie/primitiva'
import { Retaz } from '../src/sifrovanie/retaz'
import { overZablokovanie, overZmazaniePriestoru } from '../src/sifrovanie/vyroky'
import { odpecat2 } from '../src/sifrovanie/zapecat'
import { Ochrana2 } from '../src/ucet/ochrana'
import vzorka from './vektory/sifrovanie-v2.json'

const hex = (h: string) => zHex(h)
const odtlacok = (b: Uint8Array): string => naHex(sha256(b))

test('K4 kľúče a formáty ochrany 2 sa nezmenili', () => {
  const [a, b] = [kluceUctu(new Uint8Array(32)), kluceUctu(new Uint8Array(32).fill(1))]
  const [a2, b2] = [kluceUctu2(a), kluceUctu2(b)]
  const zar = kluceZariadenia(new Uint8Array(32).fill(1), new Uint8Array(32).fill(2))
  const o = new Ochrana2({ ucet: a, kluce: zar, osvedcenie: hex(vzorka.osvedcenie1) })
  // Kľúče sa odvodia bajt po bajte rovnako.
  expect({ identita_pq: odtlacok(a2.identita.pq.verejny), kem: odtlacok(a2.kem.verejny), identita: naHex(a2.odtlacok), zariadenie_pq: odtlacok(overOsvedcenie2(o.osvedcenie, o.karta).zarPodpisPqPk) }).toEqual(vzorka.kluce)

  const karta = overKartu2(hex(vzorka.karta))
  expect([karta.id, naHex(karta.odtlacok), odtlacok(karta.ucetKemPk), karta.vydana]).toEqual([a.idClena, vzorka.kluce.identita, vzorka.kluce.kem, 1_800_000_000_000])
  const osv = overOsvedcenie2(hex(vzorka.osvedcenie), karta)
  expect([osv.id, osv.platforma, odtlacok(osv.zarPodpisPqPk)]).toEqual([zar.id, 'android', vzorka.kluce.zariadenie_pq])

  const sprava = textNaBajty('Poznámkovník')
  expect(naHex(odpecat2(a2, hex(vzorka.pecat), textNaBajty('aad')))).toBe(naHex(sprava))
  expect(naHex(odpecat2(a2, hex(vzorka.pecat_uctu), aadUctu('05'.repeat(16), zar.podpis.verejny, 2)))).toBe(naHex(sprava))
  expect(naHex(odpecat2(a2, hex(vzorka.pecat_vstupu), aadVstupu('05'.repeat(16), b.identita.verejny, 2)))).toBe(naHex(sprava))
  expect(overPodpis2({ krivka: osv.zarPodpisPk, pq: osv.zarPodpisPqPk }, textAhoj('ab'.repeat(16), new Uint8Array(32).fill(9), 2), hex(vzorka.prihlasenie))).toBe(true)

  // Rodina, ktorá začala po starom a prešla.
  const r = new Retaz(vzorka.rodina, a.identita.verejny)
  for (const z of vzorka.retaz) expect(r.pridaj(hex(z))).toBeUndefined()
  expect([r.stav.ochrana, naHex(r.hlava)]).toEqual([2, vzorka.hlava])
  const balik = otvorBalik(vzorka.rodina, hex(vzorka.balik), b, r)
  expect([posudBalik(r, balik), naHex(balik.kluc), naHex(balik.semienko), balik.ochrana]).toEqual(['dobry', '07'.repeat(32), '08'.repeat(32), 2])
  expect(naHex(r.karta2(b.idClena)!.odtlacok)).toBe(naHex(b2.odtlacok))

  expect(overZablokovanie(hex(vzorka.zablokuj), karta, zar.id)).toEqual({ cas: 5 })
  expect(overZmazaniePriestoru(hex(vzorka.zmaz_priestor), vzorka.rodina, karta)).toEqual({ cas: 5 })
  const p = dekodujPrepisZachrany(hex(vzorka.prepis_zalohy))
  expect(naHex(p.zaloha)).toBe('0c'.repeat(72))
  expect(naHex(p.identitaPq!)).toBe(naHex(a2.identita.pq.verejny))
  expect(overPodpis2({ krivka: p.identitaPk, pq: p.identitaPq! }, textZachranaPrepis('0d'.repeat(16), sha256(p.zaloha), p.cas, 2), p.podpis)).toBe(true)
})
