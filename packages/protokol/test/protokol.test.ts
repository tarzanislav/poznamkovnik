// SPDX-License-Identifier: MPL-2.0
import { describe, expect, it } from 'vitest'
import {
  aadObalky, bajtyNaText, ChybaProtokolu, dekodujBalik, dekodujKartu, dekodujObalku, dekodujOsvedcenie, dekodujPrepisZachrany,
  dekodujSpravuKlienta, dekodujSpravuServera, dekodujZablokuj, dekodujZaznam, dekodujZmazPriestor, DLZKA_HLAVICKY,
  type HlavickaObalky, kodujBalik, kodujBezPodpisu, kodujHlavicku, kodujKartu, kodujOsvedcenie, kodujPrepisZachrany,
  kodujSpravuKlienta, kodujSpravuServera, kodujZablokuj, kodujZaznam, kodujZmazPriestor, LIMITY, naB64, naHex,
  NAJDLHSI_SIFROTEXT, NAJKRATSIA_OBALKA, NULOVA_HLAVA, pripojPodpis, spoj, textAhoj, textNaBajty, textObalky, textPrijatejObalky,
  textZaloz, UCEL, zB64, zHex, type ZaznamClenstva,
} from '../src/index'
import { nahoda } from './pomocky'
import { spravyKlienta, spravyServera } from './vzorky'

const n = nahoda(20261222)
const id = () => naHex(n.bajty(16))

/** Dekodér smie vrátiť hodnotu alebo vyhodiť `ChybaProtokolu`, nič iné. */
function skus(f: () => unknown): 'preslo' | ChybaProtokolu['dovod'] {
  try {
    f()
    return 'preslo'
  } catch (e) {
    if (e instanceof ChybaProtokolu) return e.dovod
    throw e
  }
}

describe('bajty', () => {
  it('base64url a hex sa vrátia rovnaké a majú jediný zápis', () => {
    for (let i = 0; i < 300; i++) {
      const b = n.bajty(n.cele(70))
      expect(naB64(b)).toBe(btoa(String.fromCharCode(...b)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', ''))
      expect(zB64(naB64(b))).toEqual(b)
      expect(zHex(naHex(b))).toEqual(b)
    }
    for (const zle of ['A', 'AB=', 'AB', 'A+', 'á']) expect(skus(() => zB64(zle))).toBe('poskodene')
    for (const zle of ['a', 'AB', 'zz', ' 0']) expect(skus(() => zHex(zle))).toBe('poskodene')
    expect(skus(() => bajtyNaText(Uint8Array.of(0xff)))).toBe('poskodene')
  })
})

describe('správy', () => {
  it('každá správa sa vráti rovnaká', () => {
    for (const s of spravyKlienta(n)) expect(dekodujSpravuKlienta(kodujSpravuKlienta(s))).toEqual(s)
    for (const s of spravyServera(n)) expect(dekodujSpravuServera(kodujSpravuServera(s))).toEqual(s)
  })

  it('vzorky pokrývajú všetky typy', () => {
    expect(new Set(spravyKlienta(n).map((s) => s.typ)).size).toBe(13)
    expect(new Set(spravyServera(n).map((s) => s.typ)).size).toBe(13)
  })

  it('správa jednej strany sa nedá prečítať ako správa druhej', () => {
    for (const s of spravyKlienta(n)) expect(skus(() => dekodujSpravuServera(kodujSpravuKlienta(s)))).toBe('neznamy_typ')
    for (const s of spravyServera(n)) expect(skus(() => dekodujSpravuKlienta(kodujSpravuServera(s)))).toBe('neznamy_typ')
  })

  const ramec = (typ: number, hlavicka: string, telo: Uint8Array = new Uint8Array()) => {
    const h = textNaBajty(hlavicka)
    return spoj(Uint8Array.of(typ, h.length >>> 24, (h.length >>> 16) & 255, (h.length >>> 8) & 255, h.length & 255), h, telo)
  }

  it('odmietne neznáme, chýbajúce a zle typované pole', () => {
    expect(skus(() => dekodujSpravuKlienta(ramec(9, '{"okruh":0}')))).toBe('preslo')
    for (const zle of [
      '{"okruh":0,"navyse":1}', '{}', '{"okruh":2}', '{"okruh":"0"}', '{"okruh":null}', '[]', 'null', '0', '', '{"okruh":0',
      '{"okruh":0,"__proto__":{}}', '{"okruh":0.5}', '{"okruh":-0}',
    ]) expect(skus(() => dekodujSpravuKlienta(ramec(9, zle))), zle).toBe('poskodene')
    // Telo pri správe, ktorá ho nemá.
    expect(skus(() => dekodujSpravuKlienta(ramec(9, '{"okruh":0}', Uint8Array.of(0))))).toBe('poskodene')
    // Neznámy typ má vlastný dôvod, aby ho prijímateľ mohol ignorovať.
    expect(skus(() => dekodujSpravuKlienta(ramec(200, '{}')))).toBe('neznamy_typ')
    // Mapa príloh: kľúč musí byť Id.
    expect(skus(() => dekodujSpravuKlienta(ramec(3, '{"cislo":1,"okruh":0,"prilohy":{"__proto__":[]}}')))).toBe('poskodene')
  })

  it('odmietne priveľké správy skôr, než ich rozoberie', () => {
    expect(skus(() => dekodujSpravuKlienta(new Uint8Array(LIMITY.ramec + 1)))).toBe('velke')
    expect(skus(() => dekodujSpravuKlienta(Uint8Array.of(3, 0xff, 0xff, 0xff, 0xff)))).toBe('velke')
    expect(skus(() => dekodujSpravuKlienta(Uint8Array.of(9, 0, 0, 0, 5, 1)))).toBe('poskodene')
    const obalky = Array.from({ length: LIMITY.obalokVDavke + 1 }, () => new Uint8Array())
    expect(skus(() => dekodujSpravuKlienta(kodujSpravuKlienta({ typ: 'posli', cislo: 1, okruh: 0, obalky })))).toBe('velke')
  })

  it('najväčšia obálka sa zmestí do jednej správy v oboch smeroch', () => {
    const obalka = new Uint8Array(LIMITY.obalka)
    expect(skus(() => dekodujSpravuKlienta(kodujSpravuKlienta({ typ: 'posli', cislo: 1, okruh: 0, obalky: [obalka] })))).toBe('preslo')
    const zmeny = { typ: 'zmeny', okruh: 0, od: 1, do: 1, koniec: true, stopa: '00'.repeat(8), obalky: [obalka] } as const
    expect(skus(() => dekodujSpravuServera(kodujSpravuServera(zmeny)))).toBe('preslo')
  })

  it('náhodné a poškodené bajty nikdy nevyhodia nič iné než ChybaProtokolu', () => {
    const vsetky = [...spravyKlienta(n).map(kodujSpravuKlienta), ...spravyServera(n).map(kodujSpravuServera)]
    const dekodery = [
      dekodujSpravuKlienta, dekodujSpravuServera, dekodujObalku, dekodujKartu, dekodujOsvedcenie, dekodujZaznam, dekodujBalik,
      dekodujZablokuj, dekodujZmazPriestor, dekodujPrepisZachrany,
    ]
    for (let i = 0; i < 4_000; i++) {
      const vzor = n.vyber(vsetky)
      const b = n.cele(3) === 0 ? n.bajty(n.cele(400)) : new Uint8Array(vzor)
      if (b.length === 0) continue
      for (let k = n.cele(4); k >= 0; k--) b[n.cele(b.length)] = n.cele(256)
      const orezane = n.cele(2) === 0 ? b : b.slice(0, n.cele(b.length + 1))
      for (const d of dekodery) skus(() => d(orezane))
    }
  })

  it('každé skrátenie a každý pridaný bajt sa odmietne', () => {
    for (const s of spravyKlienta(n)) {
      const b = kodujSpravuKlienta(s)
      if (b.length > 2_000) continue
      // Zoznamy bez poslednej položky a kratší výrok sú platné rámce; všetko ostatné musí zlyhať.
      if (!['posli', 'zaloz', 'epocha', 'odovzdaj_okruh', 'clenstvo', 'zablokuj', 'zmaz_priestor'].includes(s.typ)) {
        for (let i = 0; i < b.length; i++) expect(skus(() => dekodujSpravuKlienta(b.slice(0, i)))).not.toBe('preslo')
        expect(skus(() => dekodujSpravuKlienta(spoj(b, Uint8Array.of(0))))).toBe('poskodene')
      }
    }
  })
})

describe('obálka', () => {
  const hlavicka = (h: Partial<HlavickaObalky> = {}): HlavickaObalky =>
    ({ druh: 1, dok: id(), okruh: 0, epocha: 3, zariadenie: id(), hned: false, ...h })

  it('vráti sa rovnaká a podpisuje sa účel, priestor a všetko predošlé', () => {
    for (const h of [hlavicka(), hlavicka({ druh: 3, okruh: 1, hned: true }), hlavicka({ druh: 4, epocha: 0xffffffff })]) {
      const nonce = n.bajty(24)
      const sifrotext = n.bajty(16 + n.cele(100))
      const podpis = n.bajty(64)
      const bez = kodujBezPodpisu(h, nonce, sifrotext)
      const cela = pripojPodpis(bez, podpis)
      expect(dekodujObalku(cela)).toEqual({ ...h, prazdna: false, nonce, sifrotext, podpis })
      const priestor = id()
      expect(textPrijatejObalky(priestor, cela)).toEqual(textObalky(priestor, bez))
      expect(textObalky(priestor, bez)).toEqual(spoj(textNaBajty('pn1-obalka'), zHex(priestor), bez))
      expect(aadObalky(priestor, h)).toEqual(spoj(textNaBajty('pn1-obalka'), zHex(priestor), bez.slice(0, 40)))
    }
  })

  it('vyprázdnený riadok má presne 40 bajtov hlavičky', () => {
    const h = hlavicka()
    expect(DLZKA_HLAVICKY).toBe(40)
    expect(dekodujObalku(kodujHlavicku(h))).toEqual({ ...h, prazdna: true })
    expect(skus(() => dekodujObalku(kodujHlavicku({ ...h, druh: 3 })))).toBe('poskodene')
  })

  it('neznáma verzia, druh a príznak sú „verzia“, nie poškodenie', () => {
    const dobra = pripojPodpis(kodujBezPodpisu(hlavicka(), n.bajty(24), n.bajty(20)), n.bajty(64))
    const zmen = (i: number, h: number) => Uint8Array.from(dobra, (b, j) => (i === j ? h : b))
    expect(skus(() => dekodujObalku(zmen(0, 2)))).toBe('verzia')
    expect(skus(() => dekodujObalku(zmen(1, 2)))).toBe('verzia')
    expect(skus(() => dekodujObalku(zmen(39, 2)))).toBe('verzia')
    expect(skus(() => dekodujObalku(zmen(18, 2)))).toBe('poskodene')
    // `hned` smie mať len náhrobok v okruhu `dospeli`.
    expect(skus(() => dekodujObalku(zmen(39, 1)))).toBe('poskodene')
    expect(skus(() => kodujHlavicku(hlavicka({ druh: 3, okruh: 0, hned: true })))).toBe('poskodene')
  })

  it('každé skrátenie, predĺženie a prekročenie limitu sa odmietne', () => {
    const cela = pripojPodpis(kodujBezPodpisu(hlavicka(), n.bajty(24), n.bajty(16)), n.bajty(64))
    expect(cela.length).toBe(NAJKRATSIA_OBALKA)
    for (let i = 0; i < cela.length; i++) if (i !== DLZKA_HLAVICKY) expect(skus(() => dekodujObalku(cela.slice(0, i)))).toBe('poskodene')
    expect(skus(() => dekodujObalku(spoj(cela, Uint8Array.of(0))))).toBe('poskodene')
    const najvacsia = pripojPodpis(kodujBezPodpisu(hlavicka(), n.bajty(24), new Uint8Array(NAJDLHSI_SIFROTEXT)), n.bajty(64))
    expect(najvacsia.length).toBe(LIMITY.obalka)
    expect(skus(() => dekodujObalku(najvacsia))).toBe('preslo')
    expect(skus(() => kodujBezPodpisu(hlavicka(), n.bajty(24), new Uint8Array(NAJDLHSI_SIFROTEXT + 1)))).toBe('velke')
    expect(skus(() => dekodujObalku(new Uint8Array(LIMITY.obalka + 1)))).toBe('velke')
  })
})

describe('texty na podpis', () => {
  it('karta, osvedčenie, záznam, balík, výroky a prepis zálohy sa vrátia rovnaké', () => {
    const podpis = n.bajty(64)
    const karta = { identitaPk: n.bajty(32), ucetKxPk: n.bajty(32), vydana: 1_797_000_000_123 }
    const kartaBajty = kodujKartu(karta, podpis)
    expect(dekodujKartu(kartaBajty)).toMatchObject({ ...karta, podpis })
    expect(dekodujKartu(kartaBajty).text).toEqual(spoj(textNaBajty('pn1-karta'), kartaBajty.slice(0, -64)))

    const osv = { zarPodpisPk: n.bajty(32), zarKxPk: n.bajty(32), identitaPk: n.bajty(32), platforma: 'web', vydane: 5 } as const
    expect(dekodujOsvedcenie(kodujOsvedcenie(osv, podpis))).toMatchObject({ ...osv, podpis })

    const zaklad = { priestor: id(), n: 3, pred: n.bajty(32), clen: id(), podpisal: n.bajty(32) }
    const zaznamy: ZaznamClenstva[] = [
      { ...zaklad, ukon: 'pridaj', rola: 'dieta', karta: kartaBajty },
      { ...zaklad, ukon: 'zmen_rolu', rola: 'dospely' },
      { ...zaklad, ukon: 'odober' },
    ]
    for (const z of zaznamy) {
      const b = kodujZaznam(z, podpis)
      expect(b.length).toBeLessThanOrEqual(LIMITY.zaznam)
      expect(dekodujZaznam(b)).toEqual({ ...z, podpis, text: b.slice(0, -64) })
    }
    expect(skus(() => kodujZaznam({ ...zaklad, ukon: 'pridaj', rola: 'dieta' }, podpis))).toBe('poskodene')
    expect(skus(() => kodujZaznam({ ...zaklad, ukon: 'odober', rola: 'dieta' }, podpis))).toBe('poskodene')

    const balik = {
      okruh: 1, epocha: 2, n: 3, hlava: n.bajty(32), vznik: 1, odtlacokKluca: n.bajty(32), prijemca: id(), podpisal: n.bajty(32),
    } as const
    const zapecatene = n.bajty(152)
    expect(dekodujBalik(kodujBalik(balik, podpis, zapecatene))).toEqual({ ...balik, podpis, zapecatene })
    // Kľúč nemôže byť mladší než balík; dekodér to nepustí, ani keď to niekto pošle.
    expect(skus(() => kodujBalik({ ...balik, vznik: 4 }, podpis, zapecatene))).toBe('poskodene')
    const mladsi = Uint8Array.from(kodujBalik(balik, podpis, zapecatene))
    new DataView(mladsi.buffer).setUint32(1 + 4 + 4 + 32, 4)
    expect(skus(() => dekodujBalik(mladsi))).toBe('poskodene')

    const blok = { identitaPk: n.bajty(32), zariadenie: id(), cas: 77 }
    expect(dekodujZablokuj(kodujZablokuj(blok, podpis))).toMatchObject({ ...blok, podpis })
    const zmaz = { priestor: id(), cas: 78, identitaPk: n.bajty(32) }
    expect(dekodujZmazPriestor(kodujZmazPriestor(zmaz, podpis))).toMatchObject({ ...zmaz, podpis })
    for (const zaloha of [n.bajty(72), new Uint8Array()]) {
      const p = { identitaPk: n.bajty(32), cas: 79, podpis, zaloha }
      expect(dekodujPrepisZachrany(kodujPrepisZachrany(p))).toEqual(p)
    }
  })

  it('žiadny účel podpisu nie je začiatkom iného', () => {
    const ucely = Object.values(UCEL)
    for (const a of ucely) for (const b of ucely) if (a !== b) expect(b.startsWith(a), `${a} / ${b}`).toBe(false)
  })

  it('pevný tvar textov (zmena by znamenala iné podpisy)', () => {
    const nuly = '00'.repeat(16)
    expect(naHex(textAhoj(nuly, new Uint8Array(32)))).toBe(naHex(textNaBajty('pn1-ahoj')) + '00'.repeat(48))
    const zaloz = textZaloz(nuly, new Uint8Array(32), 'sukromny', new Uint8Array(137), NULOVA_HLAVA)
    expect(naHex(zaloz)).toBe(naHex(textNaBajty('pn1-zaloz')) + '00'.repeat(48) + '01' + '00'.repeat(137 + 32))
  })
})
