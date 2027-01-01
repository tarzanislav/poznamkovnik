// SPDX-License-Identifier: MPL-2.0
//
// Ochrana 2 (0026): úradné vektory knižnice, podpis dvojicou kľúčov, zapečatenie dvojicou tajomstiev, karta a osvedčenie.
// Kľúče v tomto súbore sú TESTOVACIE.

import {
  DLZKA_KARTY2, DLZKA_OSVEDCENIA2, DLZKA_PODPISU, DLZKA_PODPISU2, dekodujKartu, dekodujKartu2, dekodujOsvedcenie, dekodujZaznam, dekodujSpravuKlienta, dekodujSpravuServera, kodujSpravuKlienta, kodujSpravuServera, kodujZaznam, kodujZoznam, LIMITY, naHex, type SpravaKlienta, spoj, textNaBajty, textZaznamu, type ZaznamClenstva, zHex,
} from '@poznamkovnik/protokol'
import { ml_dsa65 } from '@noble/post-quantum/ml-dsa.js'
import { describe, expect, test } from 'vitest'
import { otvorBalik, posudBalik, vyrobBalik } from '../src/sifrovanie/balik'
import { overKartu, overKartu2, overOsvedcenie2, vyrobKartu, vyrobKartu2, vyrobOsvedcenie2 } from '../src/sifrovanie/karta'
import { kluceUctu, kluceUctu2, kluceZariadenia } from '../src/sifrovanie/kluce'
import { nahodne, overPodpis2, parPodpisuPq, parZapuzdrenia, podpis2, rozbal, sha256, zapuzdri } from '../src/sifrovanie/primitiva'
import { Retaz } from '../src/sifrovanie/retaz'
import { overZablokovanie, overZmazaniePriestoru, vyrokZablokuj, vyrokZmazPriestor } from '../src/sifrovanie/vyroky'
import { odpecat, odpecat2, REZIA_PECATE2, zapecat, zapecat2 } from '../src/sifrovanie/zapecat'
import { StavRodiny } from '../src/ucet/stav-rodiny'
import type { Databaza } from '../src/ulozisko/databaza'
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
  const R = 'ab'.repeat(16)
  const C = kluceUctu(new Uint8Array(32).fill(6))
  const C2 = kluceUctu2(C)
  const [k1A, k1B, k1C] = [A, B, C].map((u) => overKartu(vyrobKartu(u, 1))) as [ReturnType<typeof overKartu>, ReturnType<typeof overKartu>, ReturnType<typeof overKartu>]
  const [k2A, k2B, k2C] = [A2, B2, C2].map((u) => overKartu2(vyrobKartu2(u, 2))) as [ReturnType<typeof overKartu2>, ReturnType<typeof overKartu2>, ReturnType<typeof overKartu2>]
  /** Rodina ochrany 1: A hlavný, B dospelý. */
  const rodina = (...dalsie: ((r: Retaz) => Uint8Array)[]): Retaz => {
    const r = new Retaz(R, A.identita.verejny)
    for (const f of [
      (x: Retaz) => x.vyrob({ ukon: 'pridaj', karta: k1A, rola: 'hlavny' }, A.identita),
      (x: Retaz) => x.vyrob({ ukon: 'pridaj', karta: k1B, rola: 'dospely' }, A.identita),
      ...dalsie,
    ]) expect(r.pridaj(f(r))).toBeUndefined()
    return r
  }
  const povys = (r: Retaz) => r.vyrob({ ukon: 'povys', clen: A.idClena, karty: [k2A, k2B] }, A2)

  test('prechod rodiny: role ostanú, karty sú nové, kľúče oboch okruhov treba vymeniť a späť sa nedá', () => {
    const r = rodina(povys)
    expect([r.n, r.stav.ochrana, [...r.stav.vymena]]).toEqual([2, 2, [2, 2]])
    expect([...r.stav.clenovia].map(([id, c]) => [id, c.rola])).toEqual([[A.idClena, 'hlavny'], [B.idClena, 'dospely']])
    expect(naHex(r.karta2(B.idClena)!.ucetKemPk)).toBe(naHex(B2.kem.verejny))
    // Ďalej sa ide len po novom.
    for (const [zaznam, chyba] of [
      [r.vyrob({ ukon: 'pridaj', karta: k1C, rola: 'dieta' }, A.identita), 'ochrana'],
      [r.vyrob({ ukon: 'odober', clen: B.idClena }, A.identita), 'ochrana'],
      [povys(r), 'ochrana'],
      [r.vyrob({ ukon: 'pridaj', karta: k2C, rola: 'dieta' }, B2), 'bez_prava'],
      [r.vyrob({ ukon: 'pridaj', karta: k2C, rola: 'dieta' }, C2), 'podpis'],
    ] as const) expect(r.pridaj(zaznam)).toBe(chyba)
    expect(() => r.vyrob({ ukon: 'pridaj', karta: k1C, rola: 'dieta' }, A2)).toThrow('dĺžka karty')
    expect(r.pridaj(r.vyrob({ ukon: 'pridaj', karta: k2C, rola: 'dieta' }, A2))).toBeUndefined()
    expect(r.pridaj(r.vyrob({ ukon: 'zmen_rolu', clen: C.idClena, rola: 'dospely' }, A2))).toBeUndefined()
    // Člen smie sám odísť.
    expect(r.pridaj(r.vyrob({ ukon: 'odober', clen: B.idClena }, B2))).toBeUndefined()
    expect([...r.stav.clenovia.keys()]).toEqual([A.idClena, C.idClena])
  })

  test('záznam o prechode s cudzím druhým kľúčom pod mojím menom člen neprijme, hoci ho ostatní overia', async () => {
    const db = { citaj: () => Promise.resolve([]), zapis: () => Promise.resolve() } as unknown as Databaza
    const stavB = () => StavRodiny.nacitaj(db, B, { priestor: R, kartaZakladatela: vyrobKartu(A, 1), hlava: { n: 0, odtlacok: rodina().stav.hlava }, okruhy: {} })
    const r = rodina()
    // Krivku B má aj ten, kto ju prelomil; karta je platná a reťaz s ňou v poriadku.
    const podvrhB = overKartu2(vyrobKartu2({ ...C2, identita: { krivka: B2.identita.krivka, pq: C2.identita.pq } }, 3))
    const [dobry, zly] = [k2B, podvrhB].map((k) => r.vyrob({ ukon: 'povys', clen: A.idClena, karty: [k2A, k] }, A2)) as [Uint8Array, Uint8Array]
    expect(r.over(zly)).not.toHaveProperty('chyba')
    // Hlava, ktorú mám pripnutú, nech je tá zo skutočnej reťaze.
    const zacni = async () => {
      const stav = await stavB()
      stav.prevezmi({ ...stav.kluce, hlava: { n: r.n, odtlacok: r.hlava } })
      return stav
    }
    for (const naraz of [false, true]) {
      const stav = await zacni()
      if (!naraz) expect(await stav.prijmiZaznamy(0, r.zaznamy, 1)).toEqual({ nove: expect.anything() })
      const v = await (naraz ? stav.prijmiZaznamy(0, [...r.zaznamy, zly], 1) : stav.prijmiZaznamy(2, [zly], 1))
      expect([v.rozpor, v.nove.length]).toEqual(['v reťazi je pod mojím menom cudzia karta', naraz ? 2 : 0])
      expect([stav.retaz.n, stav.retaz.stav.ochrana]).toEqual([1, 1])
      // Pravý prechod sa potom prijme.
      expect((await stav.prijmiZaznamy(2, [dobry], 2)).rozpor).toBeUndefined()
      expect([stav.retaz.n, stav.retaz.stav.ochrana]).toEqual([2, 2])
    }
  })

  test('rodina s 12 členmi: záznam o prechode, balíky pre všetkých aj celá reťaz sa zmestia do limitov správ', () => {
    const ucty = Array.from({ length: LIMITY.clenovRodiny }, (_, i) => (i === 0 ? A : kluceUctu(new Uint8Array(32).fill(100 + i))))
    const r = new Retaz(R, A.identita.verejny)
    for (const [i, u] of ucty.entries()) expect(r.pridaj(r.vyrob({ ukon: 'pridaj', karta: overKartu(vyrobKartu(u, 1)), rola: i === 0 ? 'hlavny' : 'dospely' }, A.identita))).toBeUndefined()
    const karty = ucty.map((u) => overKartu2(vyrobKartu2(kluceUctu2(u), 2)))
    const zaznam = r.vyrob({ ukon: 'povys', clen: A.idClena, karty }, A2)
    expect(zaznam.length).toBeLessThan(LIMITY.zaznam2)
    expect(r.pridaj(zaznam)).toBeUndefined()
    expect([r.stav.ochrana, r.stav.clenovia.size, r.n]).toEqual([2, 12, 12])
    const kluc = { epocha: 1, kluc: nahodne(32), n: r.n }
    const baliky = karty.map((k) => vyrobBalik(r, 0, kluc, nahodne(32), k, A2))
    for (const m of [
      { typ: 'clenstvo', n: r.n, zaznam },
      { typ: 'epocha', okruh: 0, nova: 1, n: r.n, baliky },
      { typ: 'zaloz', protokol: 2, aplikacia: '1.0.0', druh: 'rodina', karta: vyrobKartu(A, 1), osvedcenie: vyrobOsvedcenie2(A2, zariadenie, 'web', 1), podpis: new Uint8Array(DLZKA_PODPISU2), zaznamy: r.zaznamy },
    ] as const satisfies readonly SpravaKlienta[]) expect(dekodujSpravuKlienta(kodujSpravuKlienta(m)), m.typ).toEqual(m)
    const zaznamy = { typ: 'zaznamy', od: 0, zaznamy: r.zaznamy } as const
    expect(dekodujSpravuServera(kodujSpravuServera(zaznamy))).toEqual(zaznamy)
    // Trinásty sa nezmestí ani po prechode.
    expect(r.pridaj(r.vyrob({ ukon: 'pridaj', karta: k2C, rola: 'dieta' }, A2))).toBe('plno')
  })

  test('prechod rodiny odmietne chýbajúcu, cudziu, podvrhnutú aj zle zoradenú kartu a toho, kto naň nemá právo', () => {
    const r = rodina()
    const podvrhB = overKartu2(vyrobKartu2({ ...B2, identita: { krivka: C.identita, pq: B2.identita.pq } }, 3))
    const vyrob = (karty: (typeof k2A)[], kto = A2, clen = A.idClena) => r.vyrob({ ukon: 'povys', clen, karty }, kto)
    for (const [zaznam, chyba] of [
      [vyrob([k2A]), 'karta'], [vyrob([k2A, k2B, k2C]), 'karta'], [vyrob([k2A, k2C]), 'karta'], [vyrob([k2A, k2A]), 'karta'], [vyrob([k2A, podvrhB]), 'karta'],
      [vyrob([k2A, k2B], A2, B.idClena), 'karta'], [vyrob([k2A, k2B], B2, B.idClena), 'bez_prava'], [vyrob([k2A, k2B], C2), 'podpis'],
    ] as const) expect(r.pridaj(zaznam)).toBe(chyba)
    // Poradie kariet je dané, inak by mal ten istý prechod viac zápisov.
    const z: ZaznamClenstva = { ...dekodujZaznam(vyrob([k2A, k2B])), karta: kodujZoznam([k2A, k2B].sort((a, b) => (a.id < b.id ? 1 : -1)).map((k) => k.bajty)) }
    expect(r.pridaj(kodujZaznam(z, podpis2(A2.identita, textZaznamu(z))))).toBe('karta')
    // Starý podpis na prechod nestačí a bez karty sa nedá ani zapísať.
    expect(() => r.vyrob({ ukon: 'povys', clen: A.idClena, karty: [k2A, k2B] }, A.identita)).toThrow('úkon nepatrí k ochrane')
    const dobry = vyrob([k2A, k2B])
    for (let i = 0; i < dobry.length; i += 97) expect(r.over(preklop(dobry, i))).toHaveProperty('chyba')
    expect(r.pridaj(dobry)).toBeUndefined()
  })

  test('rodina založená rovno s ochranou 2 a jej pripnutý zakladateľ', () => {
    const r = new Retaz(R, A2.odtlacok)
    const z = r.vyrob({ ukon: 'pridaj', karta: k2A, rola: 'hlavny' }, A2)
    expect(new Retaz(R, B2.odtlacok).pridaj(z)).toBe('iny_zakladatel')
    expect(new Retaz(R, A.identita.verejny).pridaj(z)).toBe('iny_zakladatel')
    expect(r.pridaj(z)).toBeUndefined()
    expect(r.stav.ochrana).toBe(2)
    expect(new Retaz(R, A2.odtlacok).pridaj(rodina().zaznamy[0]!)).toBe('iny_zakladatel')
  })

  test('balík kľúča ochrany 2 otvorí príjemca a po prechode už neplatí žiadny starý', () => {
    const r = rodina(povys)
    const kluc = { epocha: 1, kluc: nahodne(32), n: 2 }
    const semienko = nahodne(32)
    const komu = { id: B.idClena, ucetKxPk: k2B.ucetKxPk, ucetKemPk: k2B.ucetKemPk }
    const balik = vyrobBalik(r, 0, kluc, semienko, komu, A2)
    const b = otvorBalik(R, balik, B, r)
    expect([naHex(b.kluc), naHex(b.semienko), b.vznik, b.ochrana]).toEqual([naHex(kluc.kluc), naHex(semienko), 2, 2])
    expect(posudBalik(r, b)).toBe('dobry')
    expect(() => otvorBalik(R, balik, C, r)).toThrow()
    expect(() => otvorBalik(R, balik, B)).toThrow()
    expect(() => otvorBalik('cd'.repeat(16), balik, B, r)).toThrow()
    for (let i = 0; i < balik.length; i += 41) expect(() => otvorBalik(R, preklop(balik, i), B, r), String(i)).toThrow()
    expect(posudBalik(r, otvorBalik(R, vyrobBalik(r, 0, kluc, semienko, komu, B2), B, r))).toBe('zly')
    // Balík podpísaný po starom, hoci ho podpísal ten istý hlavný účet.
    const stary = vyrobBalik(rodina(), 0, { ...kluc, epocha: 0, n: 0 }, semienko, { id: B.idClena, ucetKxPk: k1B.ucetKxPk }, A.identita)
    expect(posudBalik(rodina(), otvorBalik(R, stary, B))).toBe('dobry')
    expect(posudBalik(r, otvorBalik(R, stary, B, r))).toBe('zly')
    expect(posudBalik(r, otvorBalik(R, vyrobBalik(r, 0, kluc, semienko, { id: B.idClena, ucetKxPk: k1B.ucetKxPk }, A.identita), B, r))).toBe('zly')
    // Novým podpisom sa nedá zapečatiť po starom ani naopak.
    expect(() => vyrobBalik(r, 0, kluc, semienko, { id: B.idClena, ucetKxPk: k1B.ucetKxPk }, A2)).toThrow('karta nesedí')
    expect(() => vyrobBalik(r, 0, kluc, semienko, komu, A.identita)).toThrow('karta nesedí')
  })

  test('výroky: kto čaká formát 2, formát 1 nezoberie, a naopak', () => {
    const zab = [vyrokZablokuj(A.identita, ZA.id, 5), vyrokZablokuj(A2, ZA.id, 5)] as const
    const zmaz = [vyrokZmazPriestor(A.identita, R, 5), vyrokZmazPriestor(A2, R, 5)] as const
    expect([overZablokovanie(zab[0], A.identita.verejny, ZA.id), overZablokovanie(zab[1], k2A, ZA.id)]).toEqual([{ cas: 5 }, { cas: 5 }])
    expect([overZmazaniePriestoru(zmaz[0], R, A.identita.verejny), overZmazaniePriestoru(zmaz[1], R, k2A)]).toEqual([{ cas: 5 }, { cas: 5 }])
    for (const v of [overZablokovanie(zab[0], k2A, ZA.id), overZablokovanie(zab[1], A.identita.verejny, ZA.id), overZablokovanie(zab[1], A2.odtlacok, ZA.id), overZablokovanie(zab[1], k2B, ZA.id),
      overZmazaniePriestoru(zmaz[0], R, k2A), overZmazaniePriestoru(zmaz[1], R, A.identita.verejny), overZmazaniePriestoru(zmaz[1], R, k2B)]) expect(v).toBeUndefined()
    for (let i = 0; i < zab[1].length; i += 53) expect(overZablokovanie(preklop(zab[1], i), k2A, ZA.id)).toBeUndefined()
  })
})
