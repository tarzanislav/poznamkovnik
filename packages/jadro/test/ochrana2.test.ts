// SPDX-License-Identifier: MPL-2.0
//
// Ochrana 2 (0026): úradné vektory knižnice, podpis dvojicou kľúčov, zapečatenie dvojicou tajomstiev, karta a osvedčenie.
// Kľúče v tomto súbore sú TESTOVACIE.

import {
  DLZKA_KARTY2, DLZKA_OSVEDCENIA2, DLZKA_PODPISU, DLZKA_PODPISU2, dekodujKartu, dekodujKartu2, dekodujOsvedcenie, naHex, spoj, textNaBajty, zHex,
} from '@poznamkovnik/protokol'
import { ml_dsa65 } from '@noble/post-quantum/ml-dsa.js'
import { describe, expect, test } from 'vitest'
import { overKartu, overKartu2, overOsvedcenie2, vyrobKartu, vyrobKartu2, vyrobOsvedcenie2 } from '../src/sifrovanie/karta'
import { kluceUctu, kluceUctu2, kluceZariadenia } from '../src/sifrovanie/kluce'
import { nahodne, overPodpis2, parPodpisuPq, parZapuzdrenia, podpis2, rozbal, sha256, zapuzdri } from '../src/sifrovanie/primitiva'
import { odpecat, odpecat2, REZIA_PECATE2, zapecat, zapecat2 } from '../src/sifrovanie/zapecat'
import v from './vektory/fips-203-204.json'

const otlac = (b: Uint8Array): string => naHex(sha256(b))
const preklop = (b: Uint8Array, i: number): Uint8Array<ArrayBuffer> => {
  const von = Uint8Array.from(b)
  von[i]! ^= 1
  return von
}
const A = kluceUctu(new Uint8Array(32).fill(1))
const B = kluceUctu(new Uint8Array(32).fill(2))
const [A2, B2] = [kluceUctu2(A), kluceUctu2(B)]
const pkA = { krivka: A2.identita.krivka.verejny, pq: A2.identita.pq.verejny }
const pkB = { krivka: B2.identita.krivka.verejny, pq: B2.identita.pq.verejny }
const ZA = kluceZariadenia(new Uint8Array(32).fill(3), new Uint8Array(32).fill(4))
const zariadenie = { podpisPk: ZA.podpis.verejny, podpisPqPk: parPodpisuPq(new Uint8Array(32).fill(5)).verejny, kxPk: ZA.kx.verejny }

describe('ochrana 2', () => {
  test('K1 úradné vektory ML-DSA-65 a ML-KEM-768', () => {
    for (const t of v.mldsaKluce) {
      const k = parPodpisuPq(zHex(t.seed))
      expect([otlac(k.verejny), otlac(k.tajny)]).toEqual([t.pkSha, t.skSha])
    }
    expect(v.mldsaPodpisy.some((t) => t.plati) && v.mldsaPodpisy.some((t) => !t.plati)).toBe(true)
    for (const t of v.mldsaPodpisy) {
      expect(ml_dsa65.verify(zHex(t.podpis), zHex(t.text), zHex(t.pk), { context: zHex(t.kontext) }), t.preco).toBe(t.plati)
    }
    for (const t of v.mlkemKluce) {
      const k = parZapuzdrenia(spoj(zHex(t.d), zHex(t.z)))
      expect([otlac(k.verejny), otlac(k.tajny)]).toEqual([t.ekSha, t.dkSha])
    }
    for (const t of v.mlkemZapuzdri) {
      const { tajomstvo, sifrotext } = zapuzdri(zHex(t.ek), zHex(t.m))
      expect([otlac(sifrotext), naHex(tajomstvo)]).toEqual([t.cSha, t.k])
    }
    // Aj podvrhnutý šifrotext dá predpísané (iné) tajomstvo, nie chybu.
    for (const t of v.mlkemRozbal) expect(naHex(rozbal(zHex(t.dk), zHex(t.c))), t.preco).toBe(t.k)
    for (const t of v.mlkemKontrola) {
      if (t.plati) zapuzdri(zHex(t.ek))
      else expect(() => zapuzdri(zHex(t.ek))).toThrow('nesprávny verejný kľúč')
    }
  })

  test('podpis platí, len ak platia oba', () => {
    const text = textNaBajty('pn2-skuska')
    const p = podpis2(A2.identita, text)
    expect(p.length).toBe(DLZKA_PODPISU2)
    expect(overPodpis2(pkA, text, p)).toBe(true)
    const cudzi = podpis2(B2.identita, text)
    for (const [kto, t, zly] of [
      [pkA, text, preklop(p, 5)], [pkA, text, preklop(p, 900)], [pkA, text, p.subarray(0, DLZKA_PODPISU)], [pkA, text, spoj(p, new Uint8Array(1))],
      [pkA, text, spoj(p.subarray(0, DLZKA_PODPISU), cudzi.subarray(DLZKA_PODPISU))], [pkA, text, spoj(cudzi.subarray(0, DLZKA_PODPISU), p.subarray(DLZKA_PODPISU))],
      [pkA, textNaBajty('pn2-skuskA'), p], [pkB, text, p], [{ krivka: pkA.krivka, pq: pkB.pq }, text, p], [{ krivka: pkB.krivka, pq: pkA.pq }, text, p],
      [{ krivka: pkA.krivka, pq: new Uint8Array(3) }, text, p],
    ] as const) expect(overPodpis2(kto, t, zly)).toBe(false)
  })

  test('pečať otvorí len príjemca s oboma kľúčmi a každý zmenený bajt ju zneplatní', () => {
    const text = nahodne(64)
    const aad = textNaBajty('okolnosti')
    const komu = { kx: B2.kx.verejny, kem: B2.kem.verejny }
    const z = zapecat2(komu, text, aad)
    expect(z.length).toBe(REZIA_PECATE2 + text.length)
    expect(naHex(odpecat2(B2, z, aad))).toBe(naHex(text))
    expect(naHex(zapecat2(komu, text, aad))).not.toBe(naHex(z))
    for (const i of [0, 31, 32, 700, 1119, 1120, 1143, 1144, z.length - 1]) expect(() => odpecat2(B2, preklop(z, i), aad), String(i)).toThrow()
    expect(() => odpecat2(B2, z, textNaBajty('okolnostI'))).toThrow()
    expect(() => odpecat2(B2, z.subarray(0, REZIA_PECATE2 - 1), aad)).toThrow()
    // Jeden z dvoch kľúčov nestačí.
    expect(() => odpecat2({ kx: B2.kx, kem: A2.kem }, z, aad)).toThrow()
    expect(() => odpecat2({ kx: A2.kx, kem: B2.kem }, z, aad)).toThrow()
    // Formáty sa nemiešajú.
    expect(() => odpecat(B.kx, z, aad)).toThrow()
    expect(() => odpecat2(B2, spoj(zapecat(B.kx.verejny, text, aad), new Uint8Array(REZIA_PECATE2)), aad)).toThrow()
    expect(() => zapecat2({ kx: new Uint8Array(32), kem: komu.kem }, text, aad)).toThrow('nesprávny verejný kľúč')
    expect(() => zapecat2({ kx: komu.kx, kem: komu.kem.subarray(1) }, text, aad)).toThrow('nesprávny verejný kľúč')
  })

  test('kľúče 2 vždy vyjdú z toho istého koreňa rovnako a Id člena sa nemení', () => {
    const znova = kluceUctu2(kluceUctu(new Uint8Array(32).fill(1)))
    expect(naHex(znova.odtlacok)).toBe(naHex(A2.odtlacok))
    expect(naHex(znova.kem.verejny)).toBe(naHex(A2.kem.verejny))
    expect(overKartu2(vyrobKartu2(A2, 7)).id).toBe(overKartu(vyrobKartu(A, 7)).id)
  })

  test('karta 2 a osvedčenie 2: overenie, každý zmenený bajt, cudzia identita, staré formáty', () => {
    const karta = vyrobKartu2(A2, 1_800_000_000_000)
    expect(karta.length).toBe(DLZKA_KARTY2)
    const k = overKartu2(karta)
    expect([k.id, naHex(k.odtlacok), naHex(k.ucetKemPk), k.vydana]).toEqual([A.idClena, naHex(A2.odtlacok), naHex(A2.kem.verejny), 1_800_000_000_000])
    for (const i of [0, 1, 33, 1985, 2017, 3201, 3209, 3300, karta.length - 1]) expect(() => overKartu2(preklop(karta, i)), String(i)).toThrow()
    expect(() => dekodujKartu(karta)).toThrow()
    expect(() => dekodujKartu2(vyrobKartu(A, 7))).toThrow()

    const osv = vyrobOsvedcenie2(A2, zariadenie, 'android', 1_800_000_000_001)
    expect(osv.length).toBe(DLZKA_OSVEDCENIA2)
    const o = overOsvedcenie2(osv, k)
    expect([o.id, o.platforma, o.vydane, naHex(o.zarPodpisPqPk)]).toEqual([ZA.id, 'android', 1_800_000_000_001, naHex(zariadenie.podpisPqPk)])
    for (const i of [0, 1, 33, 1985, 2017, 2049, 2081, 2082, 2090, 2200, osv.length - 1]) expect(() => overOsvedcenie2(preklop(osv, i), k), String(i)).toThrow()
    expect(() => overOsvedcenie2(osv, overKartu2(vyrobKartu2(B2, 7)))).toThrow('neplatné osvedčenie')
    expect(() => dekodujOsvedcenie(osv)).toThrow()
    // Karta s rovnakou krivkou, ale iným druhým kľúčom má to isté Id, no iný odtlačok; osvedčenie s ňou neplatí.
    const podvrh = overKartu2(vyrobKartu2({ ...A2, identita: { krivka: A2.identita.krivka, pq: B2.identita.pq } }, 7))
    expect(podvrh.id).toBe(k.id)
    expect(naHex(podvrh.odtlacok)).not.toBe(naHex(k.odtlacok))
    expect(() => overOsvedcenie2(osv, podvrh)).toThrow('neplatné osvedčenie')
  })
})
