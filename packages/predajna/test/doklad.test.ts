// SPDX-License-Identifier: MPL-2.0
import { describe, expect, it } from 'vitest'
import {
  bezZalohy, type Doklad, daSa, eanKusu, eanVahy, type Hotovost, hodnotaHotovosti, jePrazdny, medzi, nahodaZo, najlepsiVydavok, novaPokladnica, odohraj, type Pokladnica, type Povel,
  pravidlo, scitaj, sumaZa, UDAJE_DOKLADU, uzVratene, vypisDokladu, zostava, zostavaHotovost,
} from '../src/index'
import { CAS, mam, nedaSa, O, odmietne, NEOVERENE_PRAVIDLA, otvorena, PRAVIDLA, predajna, t, TOVAR, urob } from './pomocky'

const cena = (id: string): number => O.tovar.get(id)!.cena
const posledny = (p: Pokladnica): Doklad => p.doklady.at(-1)!
const sedi = (d: Doklad): void => {
  expect(d.platby.reduce((n, x) => n + x.suma, 0)).toBe(d.spolu + d.zaokruhlenie)
  expect(d.dph.reduce((n, x) => n + x.zaklad + x.dan, 0)).toBe(d.spolu)
  expect(d.riadky.reduce((n, x) => n + x.spolu + x.zaloha, 0)).toBe(d.spolu)
  for (const r of d.riadky) expect(r.suma - r.zlava).toBe(r.spolu)
}
const M: Povel = { co: 'medzisucet' }
const D: Povel = { co: 'dokonci' }
const KARTA: Povel = { co: 'karta', schvalena: true }
const hotovost = (prijate: Hotovost): Povel => ({ co: 'hotovost', prijate })

describe('položky', () => {
  it('kód, rýchla voľba, číslo na váhe a etiketa z váhy pridajú riadok', () => {
    const p = urob(otvorena(), [
      { co: 'kod', kod: O.tovar.get('mlieko')!.ean! }, { co: 'kod', kod: O.tovar.get('maslo')!.ean!, ks: 3, rucne: true }, t('rozok', 10),
      { co: 'plu', plu: O.tovar.get('banany')!.plu!, mnozstvo: 1235 }, { co: 'kod', kod: eanVahy(O.tovar.get('jablka')!.plu!, 480) },
    ])
    const s = scitaj(p.nakup)
    expect(s.riadky.map((r) => [r.tovar, r.mnozstvo, r.spolu])).toEqual([
      ['mlieko', 1, cena('mlieko')], ['maslo', 3, 3 * cena('maslo')], ['rozok', 10, 10 * cena('rozok')],
      ['banany', 1235, sumaZa(O.tovar.get('banany')!, 1235)], ['jablka', 480, sumaZa(O.tovar.get('jablka')!, 480)],
    ])
    // Vážený tovar je jeden kus, nech váži koľkokoľvek.
    expect(s.kusov).toBe(16)
    expect(s.spolu).toBe(s.riadky.reduce((n, r) => n + r.spolu, 0))
  })

  it('čo sa nedá prečítať alebo nájsť, povie prečo', () => {
    const p = otvorena()
    nedaSa(p, { co: 'kod', kod: '123' }, 'kod_tvar')
    nedaSa(p, { co: 'kod', kod: '2000000000018' }, 'kod_kontrola')
    nedaSa(p, { co: 'kod', kod: '8580000000017' }, 'kod_kontrola')
    nedaSa(p, { co: 'kod', kod: '8580000000016' }, 'kod_cudzi')
    nedaSa(p, { co: 'kod', kod: eanKusu(9_999_999_999) }, 'neznamy_kod')
    nedaSa(p, { co: 'kod', kod: eanVahy(99_999, 500) }, 'neznamy_kod')
    nedaSa(p, { co: 'kod', kod: eanVahy(O.tovar.get('rozok')!.plu!, 500) }, 'neznamy_kod')
    nedaSa(p, { co: 'kod', kod: eanVahy(O.tovar.get('jablka')!.plu!, 500), ks: 2 }, 'len_kusy')
    nedaSa(p, t('nic-take'), 'neznamy_tovar')
    nedaSa(p, { co: 'plu', plu: 99_999 }, 'neznamy_tovar')
    nedaSa(p, t('jablka'), 'prazdna_vaha')
    for (const zle of [0, -1, 1.5, 1000]) nedaSa(p, t('mlieko', zle), 'zle_mnozstvo')
  })

  it('množstvo sa dá len zvýšiť, ubrať sa dá stornom', () => {
    const p = urob(otvorena(), [t('mlieko', 2), t('jablka', 500), { co: 'mnozstvo', riadok: 1, ks: 5 }])
    expect(scitaj(p.nakup).riadky[0]!.mnozstvo).toBe(5)
    nedaSa(p, { co: 'mnozstvo', riadok: 1, ks: 4 }, 'len_storno')
    nedaSa(p, { co: 'mnozstvo', riadok: 2, ks: 4 }, 'len_kusy')
    nedaSa(p, { co: 'mnozstvo', riadok: 9, ks: 4 }, 'neznamy_riadok')
    nedaSa(p, { co: 'mnozstvo', riadok: 1, ks: 1000 }, 'zle_mnozstvo')
  })

  it('záloha za plast a plechovku sa pridá sama a je mimo DPH', () => {
    const s = scitaj(urob(otvorena(), [t('mineralka', 6), t('plechovka')]).nakup)
    expect([s.zalohy, s.spolu]).toEqual([7 * 15, 6 * cena('mineralka') + cena('plechovka') + 105])
    expect(s.dph.find((r) => r.sadzba === 0)).toEqual({ sadzba: 0, zaklad: 105, dan: 0, spolu: 105 })
  })

  it('pri ručných zálohách ju treba pridať klávesom a zabudnutá sa dá nájsť', () => {
    const o = predajna(undefined, { zalohy: 'rucne' })
    const p = urob(otvorena(undefined, o), [t('mineralka', 2), t('mlieko')], o)
    expect(scitaj(p.nakup).zalohy).toBe(0)
    expect(bezZalohy(p.nakup).map((x) => x.tovar)).toEqual(['mineralka'])
    const s = urob(p, [{ co: 'zaloha', riadok: 1 }], o)
    expect([scitaj(s.nakup).zalohy, bezZalohy(s.nakup)]).toEqual([30, []])
    nedaSa(s, { co: 'zaloha', riadok: 1 }, 'nema_zalohu', o)
    nedaSa(s, { co: 'zaloha', riadok: 2 }, 'nema_zalohu', o)
  })

  it('vrátené obaly znížia sumu a môžu byť aj samy', () => {
    const p = urob(otvorena(), [{ co: 'obal', druh: 'plast', ks: 4 }, M])
    expect([zostava(p.nakup), scitaj(p.nakup).kusov, scitaj(p.nakup).vrateneObaly]).toEqual([-60, 0, 60])
    nedaSa(p, KARTA, 'len_hotovost')
    nedaSa(p, { co: 'poukaz', hodnota: 100 }, 'len_hotovost')
    nedaSa(p, hotovost({ 100: 1 }), 'zla_suma')
    const q = urob(p, [hotovost({}), { co: 'vydavok', vydane: { 50: 1, 10: 1 } }, D])
    sedi(posledny(q))
    expect([posledny(q).vydavok, hodnotaHotovosti(q.zasuvka) - hodnotaHotovosti(otvorena().zasuvka)]).toEqual([60, -60])
    nedaSa(otvorena(), { co: 'obal', druh: 'plast', ks: 0 }, 'zle_mnozstvo')
  })

  it('nákup, v ktorom obaly presne zaplatia tovar, netreba platiť', () => {
    const o = predajna()
    // 13 centov za sklo a 15 za plast: 14-centový rožok s 1-centovou zľavou zaplatí jedna fľaša zo skla.
    const p = urob(otvorena(undefined, o), [t('rozok'), { co: 'zlava_polozky', riadok: 1, zlava: { centy: 1 } }, { co: 'obal', druh: 'sklo', ks: 1 }, M], o)
    expect([p.stav, posledny(urob(p, [D], o)).spolu]).toEqual(['hotovo', 0])
  })
})

describe('vek a neoverené pravidlá', () => {
  it('tovar od 18 a 16 rokov čaká na overenie a overenie platí pre celý nákup', () => {
    const p = urob(otvorena(), [t('energeticky')])
    expect([p.stav, jePrazdny(p.nakup), scitaj(p.nakup).spolu]).toEqual(['vek', false, 0])
    nedaSa(p, t('mlieko'), 'najprv_vek')
    nedaSa(p, M, 'najprv_vek')
    const q = urob(p, [{ co: 'vek', ano: true }, t('energeticky')])
    expect([q.stav, scitaj(q.nakup).kusov, q.nakup.vek]).toEqual(['nakup', 2, 16])
    // Šestnásť rokov na pivo nestačí, pýta sa znova.
    const r = urob(q, [t('pivo-plech')])
    expect(r.stav).toBe('vek')
    const s = urob(r, [{ co: 'vek', ano: false }])
    expect([s.stav, scitaj(s.nakup).kusov, s.nakup.vek]).toEqual(['nakup', 2, 16])
    expect(urob(s, [t('cigarety'), { co: 'vek', ano: true }, t('pivo-plech')]).nakup.vek).toBe(18)
    nedaSa(s, { co: 'vek', ano: true }, 'nic_na_overenie')
  })

  it('čo potrebuje neoverené pravidlo, sa nepredá a povie to', () => {
    const o = predajna(NEOVERENE_PRAVIDLA)
    const p = otvorena(undefined, o)
    for (const id of ['energeticky', 'pivo-sklo', 'pivo-plech', 'cigarety']) nedaSa(p, t(id), 'pravidlo_neoverene', o)
    nedaSa(p, { co: 'obal', druh: 'sklo', ks: 1 }, 'pravidlo_neoverene', o)
    odmietne(pravidlo(NEOVERENE_PRAVIDLA, 'vek_alkohol_tabak'), 'pravidlo_neoverene')
    odmietne(pravidlo({}, 'hotovost_krok'), 'pravidlo_chyba')
    urob(p, [t('mineralka'), { co: 'obal', druh: 'plech', ks: 1 }], o)
  })
})

describe('zľavy', () => {
  it('zľava na riadok a na nákup sa rozpočíta tak, že DPH aj riadky sedia', () => {
    const p = urob(otvorena(), [
      t('mlieko', 3), t('cokolada', 2), t('jablka', 777), t('mineralka', 6), { co: 'obal', druh: 'plech', ks: 2 },
      { co: 'zlava_polozky', riadok: 2, zlava: { percent: 30 }, veduci: true }, { co: 'zlava_nakupu', zlava: { percent: 7 } }, M, KARTA, D,
    ])
    const d = posledny(p)
    sedi(d)
    const bezZlavy = d.riadky.filter((r) => r.druh === 'tovar').reduce((n, r) => n + r.suma, 0)
    const poRiadkovej = bezZlavy - Math.round(2 * cena('cokolada') * 0.3)
    expect(d.zlavy).toBe(bezZlavy - poRiadkovej + Math.round(poRiadkovej * 0.07))
    // Záloha za obal sa zľavou nemení.
    expect([d.zalohy, d.vrateneObaly]).toEqual([90, 30])
  })

  it('nad hranicu treba vedúceho, nezmyselná zľava sa nedá, obal zľavu nemá', () => {
    const p = urob(otvorena(), [t('kava'), { co: 'obal', druh: 'plast', ks: 1 }])
    nedaSa(p, { co: 'zlava_polozky', riadok: 1, zlava: { percent: 11 } }, 'treba_veduceho')
    nedaSa(p, { co: 'zlava_polozky', riadok: 1, zlava: { centy: 55 } }, 'treba_veduceho')
    nedaSa(p, { co: 'zlava_nakupu', zlava: { centy: 55 } }, 'treba_veduceho')
    urob(p, [{ co: 'zlava_polozky', riadok: 1, zlava: { centy: 54 } }, { co: 'zlava_nakupu', zlava: { percent: 50 }, veduci: true }])
    for (const percent of [0, 101, 2.5]) nedaSa(p, { co: 'zlava_polozky', riadok: 1, zlava: { percent }, veduci: true }, 'zla_zlava')
    nedaSa(p, { co: 'zlava_polozky', riadok: 1, zlava: { centy: cena('kava') + 1 }, veduci: true }, 'zla_zlava')
    nedaSa(p, { co: 'zlava_polozky', riadok: 2, zlava: { percent: 5 } }, 'zla_zlava')
    nedaSa(p, { co: 'zlava_polozky', riadok: 7, zlava: { percent: 5 } }, 'neznamy_riadok')
    nedaSa(otvorena(), { co: 'zlava_nakupu', zlava: { percent: 5 } }, 'prazdny_nakup')
    const q = urob(p, [{ co: 'zlava_polozky', riadok: 1, zlava: { percent: 5 } }, { co: 'zlava_polozky', riadok: 1, zlava: null }])
    expect(scitaj(q.nakup).zlavy).toBe(0)
  })
})

describe('storno a odloženie', () => {
  it('poslednej, vybranej, časti riadka aj celého nákupu; riadok po ňom ostane viditeľný', () => {
    const p = urob(otvorena(), [t('mlieko', 3), t('maslo'), t('kava'), { co: 'storno_poslednej' }, { co: 'storno_polozky', riadok: 1, mnozstvo: 2 }])
    expect(scitaj(p.nakup).riadky.map((r) => [r.riadok, r.tovar, r.mnozstvo])).toEqual([[1, 'mlieko', 1], [2, 'maslo', 1]])
    expect(p.nakup.polozky.filter((x) => x.storno).map((x) => [x.tovar, x.mnozstvo])).toEqual([['kava', 1], ['mlieko', 2]])
    // Posledná platná je teraz maslo, nie stornovaný riadok pod ním.
    expect(scitaj(urob(p, [{ co: 'storno_poslednej' }]).nakup).riadky.map((r) => r.tovar)).toEqual(['mlieko'])
    nedaSa(p, { co: 'storno_polozky', riadok: 3 }, 'riadok_stornovany')
    nedaSa(p, { co: 'storno_polozky', riadok: 1, mnozstvo: 2 }, 'zle_mnozstvo')
    nedaSa(p, { co: 'storno_polozky', riadok: 8 }, 'neznamy_riadok')
    nedaSa(urob(otvorena(), [t('jablka', 500)]), { co: 'storno_polozky', riadok: 1, mnozstvo: 200 }, 'zle_mnozstvo')
    const q = urob(p, [{ co: 'storno_nakupu' }])
    expect([jePrazdny(q.nakup), q.smena!.stornovanych, q.doklady.length]).toEqual([true, 1, 0])
    nedaSa(q, { co: 'storno_poslednej' }, 'prazdny_nakup')
    nedaSa(q, { co: 'storno_nakupu' }, 'prazdny_nakup')
  })

  it('po medzisúčte chce každé storno vedúceho, aj keď sa pokladník vráti k položkám', () => {
    const p = urob(otvorena(), [t('mlieko'), t('maslo'), M])
    const veduci = true
    for (const q of [p, urob(p, [{ co: 'spat' }])]) {
      nedaSa(q, { co: 'storno_poslednej' }, 'treba_veduceho')
      nedaSa(q, { co: 'storno_polozky', riadok: 1 }, 'treba_veduceho')
      nedaSa(q, { co: 'storno_nakupu' }, 'treba_veduceho')
      expect(scitaj(urob(q, [{ co: 'storno_polozky', riadok: 1, veduci }, M]).nakup).spolu).toBe(cena('maslo'))
      expect(urob(q, [{ co: 'storno_nakupu', veduci }]).stav).toBe('nakup')
    }
    nedaSa(p, t('kava'), 'po_medzisucte')
  })

  it('odložený nákup sa vráti taký, aký bol, a neprepíše rozrobený', () => {
    const p = urob(otvorena(), [t('mlieko', 2), t('energeticky'), { co: 'vek', ano: true }, { co: 'zlava_nakupu', zlava: { percent: 5 } }])
    const q = urob(p, [{ co: 'odloz' }, t('kava'), { co: 'odloz' }, t('rozok')])
    expect(q.odlozene.map((x) => x.cislo)).toEqual([1, 2])
    nedaSa(q, { co: 'vyvolaj', cislo: 1 }, 'rozrobeny_nakup')
    const r = urob(q, [M, KARTA, D, { co: 'vyvolaj', cislo: 1 }])
    expect([r.nakup, r.odlozene.length]).toEqual([p.nakup, 1])
    nedaSa(otvorena(), { co: 'odloz' }, 'prazdny_nakup')
    nedaSa(otvorena(), { co: 'vyvolaj', cislo: 1 }, 'neznamy_doklad')
  })
})

describe('platba', () => {
  const na = (id: string, ks = 1): Pokladnica => urob(otvorena(), [t(id, ks), M])

  it('hotovosť sa zaokrúhli, karta nie', () => {
    const p = na('kava')
    expect([zostava(p.nakup), zostavaHotovost(p.nakup, O)]).toEqual([549, 550])
    const h = urob(p, [hotovost({ 1000: 1 })])
    expect([h.stav, h.nakup.vydavok]).toEqual(['vydavok', 450])
    nedaSa(h, D, 'caka_vydavok')
    nedaSa(h, { co: 'vydavok', vydane: {} }, 'chyba_vydavok')
    nedaSa(h, { co: 'vydavok', vydane: { 50_000: 1 } }, 'nie_je_v_zasuvke')
    nedaSa(h, { co: 'vydavok', vydane: { 3: 1 } as Hotovost }, 'zla_suma')
    const d = posledny(urob(h, [{ co: 'vydavok', vydane: { 200: 2, 50: 1 } }, D]))
    sedi(d)
    expect([d.spolu, d.zaokruhlenie, d.prijate, d.vydavok, hodnotaHotovosti(d.vydane)]).toEqual([549, 1, 1000, 450, 450])
    const k = posledny(urob(p, [KARTA, D]))
    expect([k.zaokruhlenie, k.platby]).toEqual([0, [{ sposob: 'karta', suma: 549, zaokruhlenie: 0 }]])
  })

  it('presná hotovosť výdavok nečaká a prázdna ruka sa neprijme', () => {
    expect(urob(na('kava'), [hotovost({ 500: 1, 50: 1 })]).stav).toBe('hotovo')
    nedaSa(na('kava'), hotovost({}), 'zla_suma')
    nedaSa(na('kava'), hotovost({ 7: 1 } as Hotovost), 'zla_suma')
  })

  it('pri zmiešanej platbe sa zaokrúhli len hotovostná časť', () => {
    const p = urob(na('kava', 2), [{ co: 'karta', suma: 700, schvalena: true }])
    expect([p.stav, zostava(p.nakup), zostavaHotovost(p.nakup, O)]).toEqual(['medzisucet', 398, 400])
    const d = posledny(urob(p, [hotovost({ 200: 2 }), D]))
    sedi(d)
    expect([d.zaokruhlenie, d.platby.map((x) => x.suma)]).toEqual([2, [700, 400]])
    // Naopak: najprv časť v hotovosti, zvyšok kartou na cent presne.
    const e = posledny(urob(na('kava'), [hotovost({ 500: 1 }), KARTA, D]))
    sedi(e)
    expect([e.zaokruhlenie, e.platby.map((x) => x.suma)]).toEqual([0, [500, 49]])
    nedaSa(na('kava'), hotovost({ 200: 1, 1: 1 }), 'hotovost_na_5')
  })

  it('poukaz uhradí najviac sumu nákupu, QR a štyri spôsoby naraz sedia', () => {
    const d = posledny(urob(na('kava'), [{ co: 'poukaz', hodnota: 1000 }, D]))
    expect(d.platby).toEqual([{ sposob: 'poukaz', suma: 549, zaokruhlenie: 0, prepadlo: 451 }])
    const e = posledny(urob(na('kava', 3), [
      { co: 'poukaz', hodnota: 500 }, { co: 'qr', suma: 333, schvalena: true }, { co: 'karta', suma: 300, schvalena: true }, hotovost({ 1000: 1 }), { co: 'vydavok', vydane: { 200: 2, 50: 1, 20: 1, 10: 1, 5: 1 } }, D,
    ]))
    sedi(e)
    expect(e.platby.map((x) => x.sposob)).toEqual(['poukaz', 'qr', 'karta', 'hotovost'])
    nedaSa(na('kava'), { co: 'poukaz', hodnota: 0 }, 'zla_suma')
  })

  it('zamietnutá karta nič neuhradí, privysoká suma na terminál nejde', () => {
    const p = urob(na('kava'), [{ co: 'karta', schvalena: false }])
    expect([p.stav, p.nakup.platby, p.nakup.zamietnute, zostava(p.nakup)]).toEqual(['medzisucet', [], 1, 549])
    nedaSa(p, { co: 'karta', suma: 550, schvalena: true }, 'zla_suma')
    nedaSa(p, { co: 'qr', suma: 0, schvalena: true }, 'zla_suma')
    nedaSa(p, D, 'po_medzisucte')
  })

  it('začatá platba zamkne nákup, vedúci ju vie zrušiť a zákazník dostane späť to, čo dal', () => {
    const p = urob(na('kava', 2), [hotovost({ 500: 1 })])
    for (const povel of [{ co: 'spat' }, { co: 'storno_nakupu', veduci: true }, { co: 'storno_poslednej', veduci: true }, { co: 'zlava_nakupu', zlava: { percent: 5 } }, { co: 'zlava_polozky', riadok: 1, zlava: null }] as Povel[]) nedaSa(p, povel, 'uz_platene')
    nedaSa(p, { co: 'zrus_platby' }, 'treba_veduceho')
    nedaSa(na('kava'), { co: 'zrus_platby', veduci: true }, 'nie_je_platba')
    const q = urob(p, [{ co: 'zrus_platby', veduci: true }, { co: 'storno_nakupu', veduci: true }])
    expect(q.zasuvka).toEqual(otvorena().zasuvka)
    // Aj keď sa už čaká na výdavok.
    const r = urob(na('kava'), [hotovost({ 2000: 1 }), { co: 'zrus_platby', veduci: true }, KARTA, D])
    expect([r.zasuvka, posledny(r).vydavok]).toEqual([otvorena().zasuvka, 0])
  })

  it('nesprávny výdavok prejde, lebo zákazník ho naozaj dostal, a na doklade ostane stopa', () => {
    const d = posledny(urob(na('kava'), [hotovost({ 1000: 1 }), { co: 'vydavok', vydane: { 500: 1 } }, D]))
    expect([d.vydavok, hodnotaHotovosti(d.vydane)]).toEqual([450, 500])
  })
})

describe('doklad', () => {
  it('bez papiera sa nedokončí a po výmene áno', () => {
    const p = urob({ ...otvorena(), papier: 1 }, [t('mlieko'), M, KARTA, D, t('mlieko'), M, KARTA])
    nedaSa(p, D, 'dosiel_papier')
    expect(urob(p, [{ co: 'papier' }, D]).doklady.length).toBe(2)
  })

  it('má všetky údaje, ktoré doklad mať musí, a je zjavne cvičný', () => {
    const p = urob(otvorena(), [t('kava'), t('mineralka'), M, hotovost({ 2000: 1 })])
    const d = posledny(urob(p, [{ co: 'vydavok', vydane: najlepsiVydavok(p.nakup.vydavok, p.zasuvka)! }, D]))
    const v = vypisDokladu(d, O)
    const kde = { kod_pokladnice: v.kodPokladnice, qr: v.qr, cislo: v.cislo, cas: v.cas, tovar: v.riadky, sadzby: v.dph, zaokruhlenie: v.zaokruhlenie, spolu: v.spolu }
    for (const u of mam(pravidlo(PRAVIDLA, 'udaje_dokladu'))) expect(kde[u], u).toBeTruthy()
    expect(Object.keys(kde).sort()).toEqual([...UDAJE_DOKLADU].sort())
    expect([v.cvicny, v.qr.startsWith('CVICNY DOKLAD;CVICNA'), v.naUhradu, v.cas, v.cislo]).toEqual([true, true, d.spolu + d.zaokruhlenie, CAS, '20270308-0001'])
    expect(v.qr).not.toMatch(/:\/\//)
  })
})

describe('vrátenie', () => {
  const veduci = true
  const predane = urob(otvorena(), [t('kava', 3), t('mineralka', 2), t('jablka', 750), { co: 'zlava_nakupu', zlava: { percent: 10 } }, M, KARTA, D])
  const d = posledny(predane)

  it('po častiach vráti spolu presne to, čo zákazník zaplatil, aj so zálohou', () => {
    let p = predane
    let vratene = 0
    for (let i = 0; i < 3; i++) {
      p = urob(p, [{ co: 'vratenie', doklad: d.cislo, polozky: [{ riadok: 1, mnozstvo: 1 }, ...(i < 2 ? [{ riadok: 2, mnozstvo: 1 }] : [{ riadok: 3, mnozstvo: 750 }])], sposob: 'karta', veduci }, D])
      sedi(posledny(p))
      vratene += posledny(p).spolu
    }
    expect([vratene, uzVratene(p, d.cislo, 1)]).toEqual([-d.spolu, 3])
    nedaSa(p, { co: 'vratenie', doklad: d.cislo, polozky: [{ riadok: 1, mnozstvo: 1 }], sposob: 'karta', veduci }, 'uz_vratene')
  })

  it('v hotovosti sa zaokrúhli, peniaze idú zo zásuvky a doklad sa viaže na pôvodný', () => {
    const p = urob(predane, [{ co: 'vratenie', doklad: d.cislo, polozky: [{ riadok: 1, mnozstvo: 1 }], sposob: 'hotovost', veduci }])
    expect([p.stav, p.nakup.vydavok]).toEqual(['vydavok', 495])
    const q = urob(p, [{ co: 'vydavok', vydane: najlepsiVydavok(495, p.zasuvka)! }, D])
    sedi(posledny(q))
    expect(posledny(q)).toMatchObject({ druh: 'vratenie', povodny: d.cislo, spolu: -494, zaokruhlenie: -1, vydavok: 495, kusov: -1 })
    expect(hodnotaHotovosti(predane.zasuvka) - hodnotaHotovosti(q.zasuvka)).toBe(495)
    expect(urob(p, [{ co: 'zrus_platby', veduci }]).stav).toBe('nakup')
  })

  it('bez vedúceho, dokladu alebo so zlým množstvom sa nedá', () => {
    const v = (doklad: string, riadok: number, mnozstvo: number): Povel => ({ co: 'vratenie', doklad, polozky: [{ riadok, mnozstvo }], sposob: 'karta', veduci })
    nedaSa(predane, { ...v(d.cislo, 1, 1), veduci: undefined } as Povel, 'treba_veduceho')
    nedaSa(predane, v('20270308-9999', 1, 1), 'neznamy_doklad')
    nedaSa(predane, v(d.cislo, 9, 1), 'neznamy_riadok')
    nedaSa(predane, v(d.cislo, 1, 4), 'zle_mnozstvo')
    nedaSa(predane, { ...v(d.cislo, 1, 1), polozky: [] } as Povel, 'zle_mnozstvo')
    nedaSa(predane, { ...v(d.cislo, 1, 1), polozky: [{ riadok: 1, mnozstvo: 1 }, { riadok: 1, mnozstvo: 1 }] } as Povel, 'zle_mnozstvo')
    nedaSa(urob(predane, [t('mlieko')]), v(d.cislo, 1, 1), 'rozrobeny_nakup')
    const vratka = urob(predane, [v(d.cislo, 1, 1), D])
    nedaSa(vratka, v(posledny(vratka).cislo, 1, 1), 'neznamy_doklad')
  })
})

describe('zamknutie a poradie krokov', () => {
  it('zamknutá pokladnica počká presne tam, kde bola', () => {
    const p = urob(otvorena(), [t('mlieko'), M, { co: 'zamkni' }])
    nedaSa(p, KARTA, 'zamknuta')
    nedaSa(p, { co: 'odomkni', kod: '2222' }, 'zly_kod')
    expect(urob(p, [{ co: 'odomkni', kod: '1111' }]).stav).toBe('medzisucet')
    expect(daSa(p, 'odomkni') && !daSa(p, 'zamkni')).toBe(true)
  })

  it('bez smeny, bez medzisúčtu ani s prázdnym nákupom sa platiť nedá', () => {
    nedaSa(novaPokladnica(), t('mlieko'), 'nie_je_smena')
    nedaSa(otvorena(), KARTA, 'najprv_medzisucet')
    nedaSa(otvorena(), D, 'najprv_medzisucet')
    nedaSa(otvorena(), M, 'prazdny_nakup')
    nedaSa(urob(otvorena(), [t('mlieko'), M, KARTA]), t('mlieko'), 'caka_doklad')
  })

  it('odohratie zapíše aj odmietnuté povely a stav nimi nezmení', () => {
    const { pokladnica, zaznam } = odohraj(otvorena(), [t('mlieko'), D, M, KARTA, D], O, CAS)
    expect([zaznam.map((z) => z.odmietnute), pokladnica.doklady.length]).toEqual([[null, 'najprv_medzisucet', null, null, null], 1])
  })

  it('náhodné povely nikdy nevyhodia výnimku a peniaze aj tak sedia', () => {
    const r = nahodaZo(42)
    const kus = (p: Pokladnica): Povel => {
      const riadok = medzi(r, 1, 4)
      const v = { veduci: r() < 0.7 ? (true as const) : undefined }
      const tovar = TOVAR[medzi(r, 0, TOVAR.length - 1)]!
      const suma = medzi(r, 1, 1500)
      const mince: Hotovost = { 2000: medzi(r, 0, 1), 200: medzi(r, 0, 3), 20: medzi(r, 0, 3), 5: medzi(r, 0, 2), 1: medzi(r, 0, 1) }
      const moznosti: readonly Povel[] = [
        t(tovar.id, medzi(r, 1, 900)), t(tovar.id, 1), t(tovar.id, 2), { co: 'obal', druh: 'plast', ks: medzi(r, 1, 9) }, { co: 'vek', ano: r() < 0.5 }, { co: 'mnozstvo', riadok, ks: medzi(r, 1, 9) },
        { co: 'zlava_polozky', riadok, zlava: { percent: medzi(r, 1, 100) }, ...v }, { co: 'zlava_nakupu', zlava: { centy: suma }, ...v }, { co: 'storno_poslednej', ...v }, { co: 'storno_polozky', riadok, mnozstvo: medzi(r, 1, 3), ...v },
        { co: 'storno_nakupu', ...v }, { co: 'odloz' }, { co: 'vyvolaj', cislo: medzi(r, 1, 3) }, M, M, M, { co: 'spat' }, hotovost(mince), hotovost(mince), hotovost({}), { co: 'karta', schvalena: r() < 0.7 }, { co: 'qr', suma, schvalena: true },
        { co: 'poukaz', hodnota: suma }, { co: 'zrus_platby', ...v }, { co: 'vydavok', vydane: mince }, { co: 'vydavok', vydane: mince }, D, D, { co: 'zamkni' }, { co: 'odomkni', kod: '1111' }, { co: 'papier' }, { co: 'vklad', hotovost: mince }, { co: 'odvod', hotovost: mince },
        { co: 'vratenie', doklad: `20270308-000${medzi(r, 1, 9)}`, polozky: [{ riadok, mnozstvo: 1 }], sposob: r() < 0.5 ? 'karta' : 'hotovost', ...v },
      ]
      // Väčšinou to, čo sa v tomto stave dá, aby sa nákupy aj dokončili; občas čokoľvek.
      const teraz = r() < 0.9 ? moznosti.filter((x) => daSa(p, x.co)) : moznosti
      return teraz[medzi(r, 0, teraz.length - 1)]!
    }
    for (let i = 0; i < 40; i++) {
      let p = otvorena()
      for (let j = 0; j < 300; j++) p = odohraj(p, [kus(p)], O, CAS).pokladnica
      p.doklady.forEach(sedi)
      // Zásuvka = začiatok + vklady − odvody + všetko, čo sa prijalo a vydalo.
      const pohyby = p.smena!.pohyby.reduce((n, x) => n + (x.druh === 'vklad' ? 1 : -1) * hodnotaHotovosti(x.hotovost), 0)
      const doklady = p.doklady.reduce((n, x) => n + x.prijate - hodnotaHotovosti(x.vydane), 0)
      const rozrobene = p.nakup.platby.reduce((n, x) => n + hodnotaHotovosti(x.prijate ?? {}), 0) - hodnotaHotovosti(p.nakup.vydane ?? {})
      expect(hodnotaHotovosti(p.zasuvka)).toBe(hodnotaHotovosti(p.smena!.pociatok) + pohyby + doklady + rozrobene)
      expect(p.doklady.length).toBeGreaterThan(0)
    }
  })
})
