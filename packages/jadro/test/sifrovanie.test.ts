// SPDX-License-Identifier: MPL-2.0
//
// K1–K7, K9, K10 z docs/testy-jadra.md. Kľúče v tomto súbore a vo vektoroch sú TESTOVACIE.

import {
  dekodujObalku,
  dekodujPrepisZachrany,
  type HlavickaObalky,
  LIMITY,
  naB64,
  naHex,
  type PlnaObalka,
  rovnakeBajty,
  spoj,
  textAhoj,
  textBalika,
  textKarty,
  textNaBajty,
  textObalky,
  textOsvedcenia,
  textPoziadavky,
  textPrilohy,
  textZablokuj,
  textZachranaPrepis,
  textZaloz,
  textZaznamu,
  textZmazPriestor,
  zHex,
} from '@poznamkovnik/protokol'
import { readdirSync, readFileSync } from 'node:fs'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { noveId } from '../src/pomocky'
import { otvorBalik, posudBalik, vyrobBalik } from '../src/sifrovanie/balik'
import { overKartu, overOsvedcenie, vyrobKartu, vyrobOsvedcenie } from '../src/sifrovanie/karta'
import { idDokumentu, kluceUctu, kluceZariadenia, kluceZPrehliadaca, nahodneIdDokumentu, noveKluceZariadenia } from '../src/sifrovanie/kluce'
import { dekodujNahrobok, kodujNahrobok, NAJDLHSI_TEXT, otvor, overPodpisObalky, zabal } from '../src/sifrovanie/obalky'
import { dekodujQr, KanalParovania, kodujQr, kontrolneKody, odtlacokUvodu } from '../src/sifrovanie/parovanie'
import { desifruj, dohoda, hkdf, hmac, nahodne, overPodpis, parDohody, parPodpisu, podpis, sha256, sifruj } from '../src/sifrovanie/primitiva'
import { Retaz } from '../src/sifrovanie/retaz'
import { overZablokovanie, overZmazaniePriestoru, vyrokZablokuj, vyrokZmazPriestor } from '../src/sifrovanie/vyroky'
import { kluceZachrany, kodNaText, novyKod, otvorZalohu, podpisanyPrepis, textNaKod, vyrobZalohu } from '../src/sifrovanie/zachrana'
import { odpecat, zapecat } from '../src/sifrovanie/zapecat'
import { citajZariadenie, novyUcet, ulozZariadenie } from '../src/ucet/zariadenie'
import { uschovaVPamati } from '../src/ulozisko/uschova'
import { Nahoda } from './pomocky/nahoda'
import vektory from './vektory/sifrovanie-v1.json'

const hex = (t: string): Uint8Array<ArrayBuffer> => zHex(t.replace(/\s/gu, ''))
const preklop = (b: Uint8Array, i: number, bit = 1): Uint8Array<ArrayBuffer> => {
  const v = Uint8Array.from(b)
  v[i]! ^= bit
  return v
}
/** Dva pevné testovacie účty a zariadenia. */
const A = kluceUctu(new Uint8Array(32).fill(1))
const B = kluceUctu(new Uint8Array(32).fill(2))
const ZA = kluceZariadenia(new Uint8Array(32).fill(3), new Uint8Array(32).fill(4))

describe('šifrovanie', () => {
  test('K1 známe vektory a zhoda s WebCrypto', async () => {
    // draft-irtf-cfrg-xchacha, A.3.1
    const kluc = hex('808182838485868788898a8b8c8d8e8f909192939495969798999a9b9c9d9e9f')
    const nonce = hex('404142434445464748494a4b4c4d4e4f5051525354555657')
    const aad = hex('50515253c0c1c2c3c4c5c6c7')
    const text = textNaBajty(
      "Ladies and Gentlemen of the class of '99: If I could offer you only one tip for the future, sunscreen would be it.",
    )
    const sifra = hex(`bd6d179d3e83d43b9576579493c0e939572a1700252bfaccbed2902c21396cbb
      731c7f1b0b4aa6440bf3a82f4eda7e39ae64c6708c54c216cb96b72e1213b452
      2f8c9ba40db5d945b11b69b982c1bb9e3f3fac2bc369488f76b2383565d3fff9
      21f9664c97637da9768812f615c68b13b52e c0875924c1c7987947deafd8780acf49`)
    expect(naHex(sifruj(kluc, nonce, text, aad))).toBe(naHex(sifra))
    expect(naHex(desifruj(kluc, nonce, sifra, aad))).toBe(naHex(text))

    // RFC 8032, 7.1 TEST 1–3
    const ed = [
      ['9d61b19deffd5a60ba844af492ec2cc44449c5697b326919703bac031cae7f60', 'd75a980182b10ab7d54bfed3c964073a0ee172f3daa62325af021a68f707511a', '',
        'e5564300c360ac729086e2cc806e828a84877f1eb8e5d974d873e065224901555fb8821590a33bacc61e39701cf9b46bd25bf5f0595bbe24655141438e7a100b'],
      ['4ccd089b28ff96da9db6c346ec114e0f5b8a319f35aba624da8cf6ed4fb8a6fb', '3d4017c3e843895a92b70aa74d1b7ebc9c982ccf2ec4968cc0cd55f12af4660c', '72',
        '92a009a9f0d4cab8720e820b5f642540a2b27b5416503f8fb3762223ebdb69da085ac1e43e15996e458f3613d0f11d8c387b2eaeb4302aeeb00d291612bb0c00'],
      ['c5aa8df43f9f837bedb7442f31dcb7b166d38535076f094b85ce3a2e0b4458f7', 'fc51cd8e6218a1a38da47ed00230f0580816ed13ba3303ac5deb911548908025', 'af82',
        '6291d657deec24024827e69c3abe01a30ce548a284743a445e3680d7db5ac3ac18ff9b538d16f290ae67f760984dc6594a7c15e9716ed28dc027beceea1ec40a'],
    ] as const
    for (const [tajny, verejny, sprava, podpisHex] of ed) {
      expect(naHex(parPodpisu(hex(tajny)).verejny)).toBe(verejny)
      expect(naHex(podpis(hex(tajny), hex(sprava)))).toBe(podpisHex)
      expect(overPodpis(hex(verejny), hex(sprava), hex(podpisHex))).toBe(true)
      expect(overPodpis(hex(verejny), spoj(hex(sprava), Uint8Array.of(0)), hex(podpisHex))).toBe(false)
      const k = await crypto.subtle.importKey('raw', hex(verejny), 'Ed25519', false, ['verify'])
      expect(await crypto.subtle.verify('Ed25519', k, hex(podpisHex), hex(sprava))).toBe(true)
    }

    // RFC 7748, 6.1
    const a = parDohody(hex('77076d0a7318a57d3c16c17251b26645df4c2f87ebc0992ab177fba51db92c2a'))
    const b = parDohody(hex('5dab087e624a8a4b79e17f8b83800ee66f3bb1292618b6fd1c2f8b27ff88e0eb'))
    expect(naHex(a.verejny)).toBe('8520f0098930a754748b7ddcb43ef75a0dbf3a0d26381af4eba4a98eaa9b4e6a')
    expect(naHex(b.verejny)).toBe('de9edb7d7b7dc1b4d35b61c2ece435373f8343c85b78674dadfc7e146f882b4f')
    const spolocne = '4a5d9d5ba4ce2de1728e3bf480350f25e07e21c947d19e3376f09b3c1e161742'
    expect(naHex(dohoda(a.tajny, b.verejny))).toBe(spolocne)
    expect(naHex(dohoda(b.tajny, a.verejny))).toBe(spolocne)
    // Kľúč malého rádu by dal tajomstvo zo samých núl.
    expect(() => dohoda(a.tajny, new Uint8Array(32))).toThrow()

    // RFC 5869, A.1
    expect(naHex(hkdf(new Uint8Array(22).fill(0x0b), hex('f0f1f2f3f4f5f6f7f8f9'), hex('000102030405060708090a0b0c'), 42))).toBe(
      '3cb25f25faacd57a90434f64d0362f2a2d2d0a90cf1a5a4c5db02d56ecc4c5bf34007208d5b887185865',
    )
    // RFC 4231, prípad 1
    expect(naHex(hmac(new Uint8Array(20).fill(0x0b), textNaBajty('Hi There')))).toBe(
      'b0344c61d8db38535ca8afceaf0bf12b881dc200c9833da726e9376c2e32cff7',
    )

    // To, čo podpíše klient, overí server cez WebCrypto; odtlačky sa zhodujú.
    const n = new Nahoda(1)
    for (let i = 0; i < 20; i++) {
      const sprava = n.bajty(n.cele(300))
      const p = podpis(ZA.podpis.tajny, sprava)
      const k = await crypto.subtle.importKey('raw', ZA.podpis.verejny, 'Ed25519', false, ['verify'])
      expect(await crypto.subtle.verify('Ed25519', k, p, sprava)).toBe(true)
      expect(naHex(sha256(sprava))).toBe(naHex(new Uint8Array(await crypto.subtle.digest('SHA-256', sprava))))
    }
  })

  test('K2 obálka: čo sa zabalí, to sa aj otvorí (semienko 2)', () => {
    const n = new Nahoda(2)
    const velky = n.bajty(NAJDLHSI_TEXT)
    const druhy = [1, 3, 4] as const
    for (let i = 0; i < 1000; i++) {
      // Dĺžky rovnomerne v logaritme od 0 po 4 MB; veľkých je menej, najväčšia a prázdna sú určite.
      const dlzka = i === 0 ? 0 : i === 1 ? NAJDLHSI_TEXT : Math.floor(2 ** (n.dalsie() * (i % 50 === 0 ? 21.9 : 13)))
      const text = velky.subarray(0, dlzka)
      const druh = druhy[i % 3]!
      const okruh = (i % 2) as 0 | 1
      const h: HlavickaObalky = { druh, dok: naHex(n.bajty(16)), okruh, epocha: n.cele(1000), zariadenie: ZA.id, hned: druh === 3 && okruh === 1 }
      const kluc = n.bajty(32)
      const bajty = zabal(A.sukromny.id, h, kluc, ZA.podpis.tajny, text)
      const o = dekodujObalku(bajty)
      expect(o).toMatchObject(h)
      const von = otvor(A.sukromny.id, o as PlnaObalka, kluc)
      expect(rovnakeBajty(von, text), `i=${i}, dĺžka=${dlzka}`).toBe(true)
      if (i < 100) expect(overPodpisObalky(A.sukromny.id, bajty, ZA.podpis.verejny)).toBe(true)
    }
    expect(() => zabal(A.sukromny.id, { druh: 1, dok: ZA.id, okruh: 0, epocha: 0, zariadenie: ZA.id, hned: false }, nahodne(32), ZA.podpis.tajny, new Uint8Array(NAJDLHSI_TEXT + 1))).toThrow()
  }, 60_000)

  test('K3 zmenená obálka sa neotvorí', () => {
    const kluc = A.sukromny.kluc
    const text = textNaBajty('tajný obsah')
    const h: HlavickaObalky = { druh: 3, dok: B.idClena, okruh: 1, epocha: 1, zariadenie: ZA.id, hned: false }
    const bajty = zabal(A.sukromny.id, h, kluc, ZA.podpis.tajny, text)
    const otvorBajty = (priestor: string, b: Uint8Array): Uint8Array => otvor(priestor, dekodujObalku(b) as PlnaObalka, kluc)
    expect(naHex(otvorBajty(A.sukromny.id, bajty))).toBe(naHex(text))
    // Každý bajt hlavičky, nonce, dĺžky a šifrotextu a v ňom každý bit; podpis obsah nešifruje.
    for (let i = 0; i < bajty.length - 64; i++) {
      for (let bit = 0; bit < 8; bit++) {
        expect(() => otvorBajty(A.sukromny.id, preklop(bajty, i, 1 << bit)), `bajt ${i}, bit ${bit}`).toThrow()
      }
    }
    for (let i = 0; i < bajty.length; i++) {
      expect(overPodpisObalky(A.sukromny.id, preklop(bajty, i), ZA.podpis.verejny)).toBe(false)
    }
    // Príznak `hned` sa nedá pridať ani zmeniť druh náhrobku na jeho zrušenie.
    const plna = dekodujObalku(bajty) as PlnaObalka
    expect(() => otvor(A.sukromny.id, { ...plna, hned: true }, kluc)).toThrow()
    expect(() => otvor(A.sukromny.id, { ...plna, druh: 4 }, kluc)).toThrow()
    expect(() => otvor(A.sukromny.id, { ...plna, okruh: 0 }, kluc)).toThrow()
    expect(() => otvor(A.sukromny.id, { ...plna, epocha: 0 }, kluc)).toThrow()
    // Iný priestor, iný kľúč, skrátený obsah.
    expect(() => otvorBajty(B.sukromny.id, bajty)).toThrow()
    expect(overPodpisObalky(B.sukromny.id, bajty, ZA.podpis.verejny)).toBe(false)
    expect(() => otvor(A.sukromny.id, plna, B.sukromny.kluc)).toThrow()
    expect(() => otvor(A.sukromny.id, { ...plna, sifrotext: plna.sifrotext.slice(0, -1) }, kluc)).toThrow()
  })

  test('K4 odvodenia z koreňa sú pevné a na každom zariadení rovnaké', () => {
    const odvod = (koren: Uint8Array): Record<string, string> => {
      const u = kluceUctu(koren)
      const s = u.sukromny.semienko
      return {
        identita: naHex(u.identita.verejny),
        ucet_kx: naHex(u.kx.verejny),
        kluc_sukromneho: naHex(u.sukromny.kluc),
        semienko_sukromneho: naHex(s),
        id_priestoru: u.sukromny.id,
        id_clena: u.idClena,
        dok_ucet: idDokumentu(s, 'ucet'),
        dok_zosity: idDokumentu(s, 'zosity'),
        dok_nakup: idDokumentu(s, 'nakup'),
        dok_predvoleny_zoznam: idDokumentu(s, 'zoznam', 'predvoleny'),
        dok_pripomienky: idDokumentu(s, 'pripomienky'),
        dok_jedalnicek_2027: idDokumentu(s, 'jedalnicek', '2027'),
        dok_zdravie_0: idDokumentu(s, 'zdravie', '', 0),
        dok_zdravie_1: idDokumentu(s, 'zdravie', '', 1),
      }
    }
    expect(odvod(new Uint8Array(32))).toEqual(vektory.odvodenia)
    expect(odvod(new Uint8Array(32))).toEqual(odvod(new Uint8Array(32)))
    const vsetky = Object.values(vektory.odvodenia)
    expect(new Set(vsetky).size).toBe(vsetky.length)
    // Hranica medzi druhom a rozlíšením je jednoznačná.
    expect(idDokumentu(A.sukromny.semienko, 'ab', 'c')).not.toBe(idDokumentu(A.sukromny.semienko, 'a', 'bc'))
    const z = kluceZariadenia(hex(vektory.zariadenie.podpis), hex(vektory.zariadenie.kx))
    expect({ id: z.id, podpis_pk: naHex(z.podpis.verejny), kx_pk: naHex(z.kx.verejny) }).toEqual(vektory.zariadenie.verejne)
  })

  test('K4 formát obálky, pečate, karty, osvedčenia, záznamu, balíka a zálohy sa nezmenil', () => {
    const u = kluceUctu(new Uint8Array(32))
    const f = vektory.formaty
    const o = dekodujObalku(hex(f.obalka)) as PlnaObalka
    expect(naHex(otvor(u.sukromny.id, o, u.sukromny.kluc))).toBe(naHex(textNaBajty('Poznámkovník')))
    expect(naHex(odpecat(u.kx, hex(f.pecat), textNaBajty('aad')))).toBe(naHex(textNaBajty('Poznámkovník')))
    const karta = overKartu(hex(f.karta))
    expect(karta.id).toBe(u.idClena)
    expect(overOsvedcenie(hex(f.osvedcenie), u.identita.verejny).id).toBe(vektory.zariadenie.verejne.id)
    const r = new Retaz(f.rodina, u.identita.verejny)
    expect(r.pridaj(hex(f.zaznam0))).toBeUndefined()
    expect(naHex(r.hlava)).toBe(f.hlava0)
    const b = otvorBalik(f.rodina, hex(f.balik), u)
    expect(posudBalik(r, b)).toBe('dobry')
    expect(naHex(b.kluc)).toBe('07'.repeat(32))
    expect(naHex(b.semienko)).toBe('08'.repeat(32))
    const kod = textNaKod(f.zachranny_kod)!
    expect(kluceZachrany(kod).id).toBe(f.zachrana_id)
    expect(naHex(otvorZalohu(kluceZachrany(kod), hex(f.zaloha)))).toBe('00'.repeat(32))
    // Deterministické výstupy sa vyrobia bajt po bajte rovnako.
    expect(naHex(vyrobKartu(u, 1_800_000_000_000))).toBe(f.karta)
  })

  test('K4 párovanie: QR kód, číslice a kľúče oboch častí kanála sa nezmenili', () => {
    const v = vektory.parovanie
    const pevne = (x: number): Uint8Array => new Uint8Array(32).fill(x)
    const q = dekodujQr(v.qr)!
    expect(q).toEqual({ ucel: 'zariadenie', schranka: '05'.repeat(16), t: pevne(6) })
    expect(kodujQr(q)).toBe(v.qr)
    const strany = { ukazuje: new KanalParovania(q, 'ukazuje'), snima: new KanalParovania(q, 'snima') }
    // Úvod otvorí každý, kto pozná T.
    expect(strany.ukazuje.otvor(hex(v.prva_snima))).toEqual({ typ: 'zavazok' })
    expect(strany.snima.otvor(hex(v.prva_ukazuje))).toEqual({ typ: 'cislo' })
    const uvod = odtlacokUvodu(hex(v.prva_snima), hex(v.prva_ukazuje), pevne(9), pevne(10))
    expect(naHex(uvod)).toBe(v.uvod)
    expect(kontrolneKody(q.t, uvod)).toEqual(v.kody)
    // Po úvode treba aj čerstvý kľúč jednej zo strán; T, odtlačok úvodu ani cudzí kľúč nestačia.
    const [kx, kxDruhej, cudzi] = [parDohody(pevne(7)), parDohody(pevne(8)), parDohody(pevne(11))]
    const po = (moj: typeof kx, druhej: typeof kx, u = uvod, t = q.t): KanalParovania => {
      const k = new KanalParovania({ ...q, t }, 'ukazuje')
      k.zasifruj({})
      k.otvor(naUvod(t))
      k.poUvode(moj, druhej.verejny, u)
      return k
    }
    const naUvod = (t: Uint8Array): Uint8Array => new KanalParovania({ ...q, t: Uint8Array.from(t) }, 'snima').zasifruj({})
    const T = Uint8Array.from(q.t)
    expect(po(kx, kxDruhej).otvor(hex(v.po_uvode_snima))).toEqual({ typ: 'suhlas' })
    for (const [co, k] of [
      ['cudzí kľúč', po(cudzi, kxDruhej)],
      ['iný úvod', po(kx, kxDruhej, preklop(uvod, 0))],
      ['iné T', po(kx, kxDruhej, uvod, preklop(T, 0))],
    ] as const) expect(() => k.otvor(hex(v.po_uvode_snima)), co).toThrow()
    expect(() => {
      const k = new KanalParovania(q, 'ukazuje')
      k.otvor(naUvod(T))
      k.otvor(hex(v.po_uvode_snima))
    }).toThrow()
    strany.snima.poUvode(kxDruhej, kx.verejny, uvod)
    expect(strany.snima.otvor(hex(v.po_uvode_ukazuje))).toEqual({ typ: 'tajomstva' })
    // Smery majú rôzne kľúče: vlastná správa sa nedá vrátiť odosielateľovi.
    expect(() => po(kx, kxDruhej).otvor(hex(v.po_uvode_ukazuje))).toThrow()
    // Kľúč malého rádu by dal tajomstvo, ktoré pozná každý.
    expect(() => new KanalParovania(q, 'snima').poUvode(kxDruhej, new Uint8Array(32), uvod)).toThrow()
  })

  test('K5 zapečatenie otvorí len príjemca s rovnakým aad', () => {
    const text = textNaBajty('kľúč okruhu')
    const aad = textNaBajty('účel')
    const z = zapecat(A.kx.verejny, text, aad)
    expect(naHex(odpecat(A.kx, z, aad))).toBe(naHex(text))
    expect(() => odpecat(B.kx, z, aad)).toThrow()
    expect(() => odpecat(A.kx, z, textNaBajty('iný účel'))).toThrow()
    for (let i = 0; i < z.length; i++) expect(() => odpecat(A.kx, preklop(z, i), aad), `bajt ${i}`).toThrow()
    expect(() => odpecat(A.kx, z.subarray(0, 40), aad)).toThrow()
    expect(naHex(zapecat(A.kx.verejny, text, aad))).not.toBe(naHex(z))
  })

  test('K6 záchranný kód (semienko 6)', () => {
    const n = new Nahoda(6)
    const ABC = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'
    let zmenene = 0
    let nezachytene = 0
    for (let i = 0; i < 10_000; i++) {
      const kod = novyKod()
      const text = kodNaText(kod)
      expect(text).toMatch(/^([0-9A-HJKMNP-TV-Z]{4}-){7}[0-9A-HJKMNP-TV-Z]{4}$/)
      expect(naHex(textNaKod(text)!)).toBe(naHex(kod))
      const znaky = [...text.replaceAll('-', '')]
      const kde = n.cele(32)
      const iny = [...znaky]
      iny[kde] = n.vyber([...ABC].filter((z) => z !== znaky[kde]))
      zmenene++
      if (textNaKod(iny.join('')) !== undefined) nezachytene++
      const j = n.cele(31)
      if (znaky[j] !== znaky[j + 1]) {
        const prehodene = [...znaky]
        ;[prehodene[j], prehodene[j + 1]] = [znaky[j + 1]!, znaky[j]!]
        zmenene++
        if (textNaKod(prehodene.join('')) !== undefined) nezachytene++
      }
    }
    expect(nezachytene / zmenene).toBeLessThan(0.005)

    // Rôzne zápisy toho istého kódu; tento má v sebe 0 aj 1.
    const kod = hex(vektory.zapisy.kod)
    const spravne = kluceZachrany(kod)
    for (const zapis of vektory.zapisy.zapisy) {
      const k = kluceZachrany(textNaKod(zapis)!)
      expect(k.id, zapis).toBe(spravne.id)
      expect(naHex(k.kluc)).toBe(naHex(spravne.kluc))
    }
    for (const zle of ['', 'PN1:abc', `${kodNaText(kod)}0`, kodNaText(kod).slice(1), kodNaText(kod).replace(/^./u, 'U')]) {
      expect(textNaKod(zle)).toBeUndefined()
    }
    // Záloha: len správny kód; zmenený bajt a cudzia záloha sa neotvoria.
    const zaloha = vyrobZalohu(spravne, A.koren)
    expect(naHex(otvorZalohu(spravne, zaloha))).toBe(naHex(A.koren))
    expect(() => otvorZalohu(kluceZachrany(novyKod()), zaloha)).toThrow()
    for (let i = 0; i < zaloha.length; i++) expect(() => otvorZalohu(spravne, preklop(zaloha, i))).toThrow()
    expect(() => otvorZalohu({ ...spravne, id: kluceZachrany(novyKod()).id }, zaloha)).toThrow()
    const prepis = dekodujPrepisZachrany(podpisanyPrepis(spravne.id, A.identita, zaloha, 5))
    expect(overPodpis(A.identita.verejny, textZachranaPrepis(spravne.id, sha256(zaloha), 5), prepis.podpis)).toBe(true)
  })

  test('K7 karta a osvedčenie', () => {
    const karta = vyrobKartu(A, 5)
    expect(overKartu(karta).id).toBe(A.idClena)
    for (let i = 0; i < karta.length; i++) expect(() => overKartu(preklop(karta, i)), `bajt ${i}`).toThrow()
    const zar = { podpisPk: ZA.podpis.verejny, kxPk: ZA.kx.verejny }
    const osv = vyrobOsvedcenie(A, zar, 'web', 5)
    expect(overOsvedcenie(osv, A.identita.verejny).id).toBe(ZA.id)
    for (let i = 0; i < osv.length; i++) expect(() => overOsvedcenie(preklop(osv, i), A.identita.verejny), `bajt ${i}`).toThrow()
    expect(() => overOsvedcenie(osv, B.identita.verejny)).toThrow()
    // Karta s cudzou identitou, ale platným vlastným podpisom.
    const cudzia = Uint8Array.from(karta)
    cudzia.set(B.identita.verejny, 1)
    expect(() => overKartu(cudzia)).toThrow()
  })

  test('K9 nonce a Id sa neopakujú a kód nevolá Math.random', () => {
    const nonce = new Set<string>()
    for (let i = 0; i < 100_000; i++) nonce.add(naHex(nahodne(24)))
    expect(nonce.size).toBe(100_000)
    const ids = new Set<string>()
    for (let i = 0; i < 10_000; i++) ids.add(noveId(1)).add(nahodneIdDokumentu())
    expect(ids.size).toBe(20_000)
    // Nonce sa naozaj berú z tejto funkcie: dve obálky toho istého textu majú rôzne nonce.
    const h: HlavickaObalky = { druh: 1, dok: ZA.id, okruh: 0, epocha: 0, zariadenie: ZA.id, hned: false }
    const dve = [0, 1].map(() => dekodujObalku(zabal(A.sukromny.id, h, A.sukromny.kluc, ZA.podpis.tajny, new Uint8Array(3))) as PlnaObalka)
    expect(naHex(dve[0]!.nonce)).not.toBe(naHex(dve[1]!.nonce))
    const korene = [new URL('../src/', import.meta.url), new URL('../../protokol/src/', import.meta.url)]
    for (const koren of korene) {
      for (const subor of readdirSync(koren, { recursive: true, encoding: 'utf8' })) {
        if (subor.endsWith('.ts')) expect(readFileSync(new URL(subor, koren), 'utf8'), subor).not.toMatch(/Math\s*\.\s*random/)
      }
    }
  })

  test('K10 podpis jedného účelu neplatí na iný ani v inej rodine', () => {
    const priestor = A.sukromny.id
    const karta = vyrobKartu(A, 5)
    const nonce = new Uint8Array(32).fill(9)
    const hlava = new Uint8Array(32).fill(8)
    const h: HlavickaObalky = { druh: 1, dok: ZA.id, okruh: 0, epocha: 0, zariadenie: ZA.id, hned: false }
    // Všetky texty podpisuje ten istý kľúč, aby zlyhanie nespôsobil iný kľúč, ale iný účel.
    const pk = A.identita.verejny
    const texty: Record<string, Uint8Array> = {
      karta: textKarty({ identitaPk: pk, ucetKxPk: A.kx.verejny, vydana: 5 }),
      osvedcenie: textOsvedcenia({ zarPodpisPk: ZA.podpis.verejny, zarKxPk: ZA.kx.verejny, identitaPk: pk, platforma: 'web', vydane: 5 }),
      ahoj: textAhoj(priestor, nonce),
      zaloz: textZaloz(priestor, nonce, 'rodina', karta, hlava),
      obalka: textObalky(priestor, dekodujBezPodpisu(zabal(priestor, h, A.sukromny.kluc, ZA.podpis.tajny, new Uint8Array(5)))),
      clenstvo: textZaznamu({ priestor, n: 0, pred: new Uint8Array(32), ukon: 'pridaj', clen: A.idClena, rola: 'hlavny', karta, podpisal: pk }),
      epocha: textBalika(priestor, { okruh: 0, epocha: 1, n: 0, vznik: 0, hlava, odtlacokKluca: hlava, prijemca: A.idClena, podpisal: pk }),
      zablokuj: textZablokuj({ identitaPk: pk, zariadenie: ZA.id, cas: 5 }),
      zmazPriestor: textZmazPriestor({ priestor, cas: 5 }),
      priloha: textPrilohy(priestor, ZA.id, 100, 5),
      zachranaPrepis: textZachranaPrepis(ZA.id, hlava, 5),
      autor: textPoziadavky(nonce, { ukon: 'zmaz', ids: [ZA.id] }),
    }
    const mena = Object.keys(texty)
    expect(mena).toHaveLength(12)
    for (const a of mena) {
      const p = podpis(A.identita.tajny, texty[a]!)
      for (const b of mena) expect(overPodpis(pk, texty[b]!, p), `${a} ako ${b}`).toBe(a === b)
    }

    // Dve rodiny toho istého zakladateľa.
    const [R1, R2] = ['aa'.repeat(16), 'bb'.repeat(16)] as const
    const r1 = new Retaz(R1, pk)
    const r2 = new Retaz(R2, pk)
    const z1 = r1.vyrob({ ukon: 'pridaj', karta: overKartu(karta), rola: 'hlavny' }, A.identita)
    const z2 = r2.vyrob({ ukon: 'pridaj', karta: overKartu(karta), rola: 'hlavny' }, A.identita)
    expect(r2.pridaj(z1)).toBe('priestor')
    expect(r1.pridaj(z1)).toBeUndefined()
    expect(r2.pridaj(z2)).toBeUndefined()
    const pridajB = r1.vyrob({ ukon: 'pridaj', karta: overKartu(vyrobKartu(B, 6)), rola: 'dospely' }, A.identita)
    expect(r2.pridaj(pridajB)).toBe('priestor')
    const balik = vyrobBalik(r1, 0, { epocha: 1, kluc: nahodne(32), n: 0 }, nahodne(32), { id: A.idClena, ucetKxPk: A.kx.verejny }, A.identita)
    expect(posudBalik(r1, otvorBalik(R1, balik, A))).toBe('dobry')
    expect(() => otvorBalik(R2, balik, A)).toThrow()
    // Výroky platia len pre svoj cieľ.
    const vz = vyrokZmazPriestor(A.identita, R1, 5)
    expect(overZmazaniePriestoru(vz, R1, pk)).toEqual({ cas: 5 })
    expect(overZmazaniePriestoru(vz, R2, pk)).toBeUndefined()
    expect(overZmazaniePriestoru(vz, R1, B.identita.verejny)).toBeUndefined()
    const vb = vyrokZablokuj(A.identita, ZA.id, 5)
    expect(overZablokovanie(vb, pk, ZA.id)).toEqual({ cas: 5 })
    expect(overZablokovanie(vb, pk, noveKluceZariadenia().id)).toBeUndefined()
    expect(overZablokovanie(vb, B.identita.verejny, ZA.id)).toBeUndefined()
    expect(overZablokovanie(vz, pk, ZA.id)).toBeUndefined()
    for (let i = 0; i < vb.length; i++) expect(overZablokovanie(preklop(vb, i), pk, ZA.id)).toBeUndefined()
  })

  test('náhrobok sa zakóduje a prečíta', () => {
    expect(dekodujNahrobok(kodujNahrobok({ zmazane: 5, prilohy: ['a'] }))).toEqual({ zmazane: 5, prilohy: ['a'] })
    expect(() => dekodujNahrobok(textNaBajty('null'))).toThrow()
    // Aj náhrobok dokumentu s najväčším počtom príloh sa zmestí do limitu servera.
    const h: HlavickaObalky = { druh: 3, dok: ZA.id, okruh: 0, epocha: 0, zariadenie: ZA.id, hned: false }
    const text = kodujNahrobok({ zmazane: Number.MAX_SAFE_INTEGER, prilohy: Array.from({ length: 300 }, () => 'ab'.repeat(16)) })
    expect(zabal(A.sukromny.id, h, A.sukromny.kluc, ZA.podpis.tajny, text).length).toBeLessThanOrEqual(LIMITY.nahrobok)
  })
})

const dekodujBezPodpisu = (o: Uint8Array): Uint8Array => o.subarray(0, o.length - 64)

describe('K11 vlastné kľúče pri štarte', () => {
  afterEach(() => void vi.restoreAllMocks())

  /** Záznam `zariadenie` v úschove; `zmen` v ňom niečo vymení. */
  const zaznam = async (z = novyUcet('web', 1), zmen: Record<string, unknown> = {}): Promise<Uint8Array> => {
    const u = uschovaVPamati()
    await ulozZariadenie(u, z)
    return textNaBajty(JSON.stringify({ ...(JSON.parse(new TextDecoder().decode(u.obsah.get('zariadenie'))) as object), ...zmen }))
  }
  const PREHLIADACE: Readonly<Record<string, () => void>> = {
    'krivky pozná': () => {},
    'krivky nepozná': () => void vi.spyOn(crypto.subtle, 'importKey').mockRejectedValue(new DOMException('', 'NotSupportedError')),
    'vráti cudzí verejný kľúč': () => {
      const vyvez = crypto.subtle.exportKey.bind(crypto.subtle)
      vi.spyOn(crypto.subtle, 'exportKey').mockImplementation((async (f: 'jwk', k: CryptoKey) => ({ ...(await vyvez(f, k)), x: naB64(nahodne(32)) })) as never)
    },
    'podpis neoverí': () => void vi.spyOn(crypto.subtle, 'verify').mockResolvedValue(false),
  }

  test('K11 prehliadač spočíta presne tie isté kľúče ako knižnica', async () => {
    for (let i = 0; i < 20; i++) {
      const [koren, podpisTajny, kx] = [nahodne(32), nahodne(32), nahodne(32)]
      expect(await kluceZPrehliadaca(koren, podpisTajny, kx)).toEqual({ ucet: kluceUctu(koren), kluce: kluceZariadenia(podpisTajny, kx) })
    }
  })

  test.each(Object.entries(PREHLIADACE))('K11 prehliadač, ktorý %s: rovnaký účet, a poškodený záznam vždy skončí chybou', async (_, nastav) => {
    const [z, iny] = [novyUcet('web', 1), novyUcet('web', 2)]
    const dobry = await zaznam(z)
    const zle = await Promise.all([
      zaznam(z, { koren: naB64(nahodne(32)) }),
      zaznam(z, { podpis: naB64(nahodne(32)) }),
      zaznam(z, { kx: naB64(nahodne(32)) }),
      zaznam(z, { karta: naB64(iny.karta) }),
      zaznam(z, { osvedcenie: naB64(iny.osvedcenie) }),
      zaznam(z, { karta: naB64(preklop(z.karta, z.karta.length - 1)) }),
      zaznam(z, { osvedcenie: naB64(preklop(z.osvedcenie, z.osvedcenie.length - 1)) }),
      // Celý cudzí záznam okrem koreňa: kľúče zariadenia sedia navzájom, k účtu nepatria.
      zaznam(iny, { koren: naB64(z.ucet.koren) }),
    ])
    nastav()
    const { ucet, kluce } = await citajZariadenie(dobry)
    expect({ ucet, kluce }).toEqual({ ucet: z.ucet, kluce: z.kluce })
    for (const [i, zly] of zle.entries()) await expect(citajZariadenie(zly), `poškodený záznam ${i}`).rejects.toThrow()
  })
})
