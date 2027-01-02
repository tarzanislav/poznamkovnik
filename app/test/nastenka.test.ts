// SPDX-License-Identifier: MPL-2.0
import type { Karticka } from '@poznamkovnik/jadro'
import { describe, expect, it } from 'vitest'
import { mriezkaQr } from '../src/moduly/rodina/qr'
import { ciary, platnyEan, typKodu } from '../src/moduly/nastenka/kody'
import { kartickaZTextu } from '../src/moduly/nastenka/ukony'
import { castiOznamu, dalsiaNaTabuli, druhZapisu, idDna, inaFarba, jePlatna, menoWifi, minutyZTextu, ostavaOdpoctu, pomerFotky, prepniOdpocet, striedanie, symbolKodu, zoradKarticky } from '../src/moduly/nastenka/logika'

describe('miesto na fotku', () => {
  it('má pomer strán fotky aj po otočení; na nástenke nie je privysoké ani priúzke, na tabuli je fotka celá', () => {
    expect(pomerFotky({ sirka: 1200, vyska: 1600 }, false)).toBe(0.75)
    expect(pomerFotky({ sirka: 1200, vyska: 1600, otocenie: 90 }, false)).toBeCloseTo(4 / 3)
    expect(pomerFotky({ sirka: 1200, vyska: 1600, otocenie: 180 }, true)).toBe(0.75)
    expect([pomerFotky({ sirka: 500, vyska: 2000 }, false), pomerFotky({ sirka: 4000, vyska: 1000 }, false)]).toEqual([0.7, 1.8])
    expect([pomerFotky({ sirka: 500, vyska: 2000 }, true), pomerFotky({ sirka: 4000, vyska: 1000 }, true)]).toEqual([0.25, 4])
    expect(pomerFotky(undefined, true)).toBeCloseTo(4 / 3)
  })
})

describe('čo je napísaný text', () => {
  it('odkaz, kód alebo oznam', () => {
    for (const t of ['kahoot.it', 'https://skola.example/a?b=1', 'www.edupage.org', 'Kvíz: https://kahoot.it/x', 'jedalen@skola.example'.replace('@', '.')]) expect(druhZapisu(t), t).toBe('odkaz')
    for (const t of ['8594001021499', 'WIFI:S:Doma;T:WPA;P:x;;', ' 12345678 ']) expect(druhZapisu(t), t).toBe('kod')
    for (const t of ['Plavky v piatok', '14.', '8.30', '0905 123 456', 'Test\nhttps://skola.example', 'Prídem.', 'javascript:alert(1)', '']) expect(druhZapisu(t), t).toBe('oznam')
    expect(druhZapisu('ABC-1', true)).toBe('kod')
  })
  it('kde sa druh nedá opraviť, slovo s bodkou odkaz nie je', () => {
    for (const t of ['Dr.Max', 'faktura.pdf', 'kup.mlieko']) expect(kartickaZTextu(t), t).toMatchObject({ druh: 'oznam', nazov: t })
    for (const t of ['kahoot.it', 'skola.example/a', 'Kvíz https://a.example/']) expect(kartickaZTextu(t).druh, t).toBe('odkaz')
  })
  it('prvý riadok oznamu je veľký a nič sa nestratí', () => {
    expect(castiOznamu('Test bude 14. januára\nzopakovať si siete')).toEqual({ nazov: 'Test bude 14. januára', text: 'zopakovať si siete' })
    expect(castiOznamu('Plavky')).toEqual({ nazov: 'Plavky', text: '' })
    const dlhy = 'slovo '.repeat(60).trim()
    expect(castiOznamu(dlhy).text).toBe(dlhy)
  })
  it('meno Wi-Fi siete z kódu, aj so špeciálnymi znakmi; heslo sa neukazuje', () => {
    expect(menoWifi('WIFI:S:Doma-hostia;T:WPA;P:tajne;;')).toBe('Doma-hostia')
    expect(menoWifi('WIFI:T:WPA;P:a;S:U\\;nas\\\\;;')).toBe('U;nas\\')
    expect(menoWifi('https://a.example')).toBeUndefined()
    expect(symbolKodu('WIFI:S:x;;', 'qr')).toBe('internet')
  })
})

describe('poradie, platnosť a farba', () => {
  const k = (id: string, poradie: string, do_?: string) => ({ id, poradie, ...(do_ ? { do: do_ } : {}) }) as Karticka
  it('nová je prvá, v posledný deň ešte platí', () => {
    expect(zoradKarticky([k('1', 'a0'), k('2', 'a2'), k('3', 'a1')]).map((x) => x.id)).toEqual(['2', '3', '1'])
    expect(jePlatna(k('1', 'a', '2026-12-31'), '2026-12-31' as never)).toBe(true)
    expect(jePlatna(k('1', 'a', '2026-12-30'), '2026-12-31' as never)).toBe(false)
    expect(jePlatna(k('1', 'a'), '2026-12-31' as never)).toBe(true)
  })
  it('z dôležitého dňa sa pripne človek alebo príležitosť', () => {
    expect(['o1:narodeniny', 'o1:meniny', 'p7'].map((id) => idDna({ id }))).toEqual(['o1', 'o1', 'p7'])
  })
  it('dve kartičky za sebou nemajú rovnakú farbu', () => {
    for (let i = 0; i < 1; i += 0.05) expect(inaFarba(3, () => i)).not.toBe(3)
  })
})

describe('striedanie kartičiek na tabuli', () => {
  const k = (id: string, druh: Karticka['druh'] = 'oznam') => ({ id, druh }) as Karticka
  it('ide po kartičkách, po poslednej je celá nástenka a potom odznova; časti aplikácie sa samy neukazujú', () => {
    const karticky = [k('a'), k('sach', 'cast'), k('b', 'vec')]
    expect([undefined, 'a', 'b', 'sach'].map((x) => dalsiaNaTabuli(karticky, x))).toEqual(['a', 'b', undefined, 'a'])
    expect(dalsiaNaTabuli([k('sach', 'cast')], undefined)).toBeUndefined()
  })
  it('čomu nerozumie, to neplatí', () => {
    expect([0, 10, 30, 60, 5, '10', null].map(striedanie)).toEqual([0, 10, 30, 60, 0, 0, 0])
  })
})

describe('odpočet na tabuli', () => {
  it('ráta z hodín: sedí po uspaní okna aj po zastavení', () => {
    const o = { koniec: 60_000 }
    expect([0, 45_000, 60_000, 3_600_000].map((t) => ostavaOdpoctu(o, t))).toEqual([60_000, 15_000, 0, 0])
    const stoji = prepniOdpocet(o, 20_000)
    expect(ostavaOdpoctu(stoji, 3_600_000)).toBe(40_000)
    expect(prepniOdpocet(stoji, 100_000)).toEqual({ koniec: 140_000 })
  })
  it('vlastný počet minút', () => {
    expect(['7', ' 1,5 ', '0.5', '180'].map(minutyZTextu)).toEqual([7, 1.5, 0.5, 180])
    for (const t of ['', ' ', '0', '-3', '181', 'päť', '1e9']) expect(minutyZTextu(t), t).toBeUndefined()
  })
})

describe('čiarové kódy', () => {
  it('pridlhý text sa do QR kódu nezmestí, ale nič nezhodí', () => {
    expect(mriezkaQr('ж'.repeat(1300))).toBeDefined()
    expect(mriezkaQr('ж'.repeat(1500))).toBeUndefined()
  })
  // Šírky podľa noriem GS1; tie isté obrazce prečítala aj nezávislá čítačka (zxing).
  it('EAN má pevnú dĺžku, okrajové a stredné čiary; zlá kontrolná číslica sa nenakreslí', () => {
    const s = ciary('8594001021499', 'ean13')!
    expect(s).toHaveLength(59)
    expect(s.reduce((a, b) => a + b, 0)).toBe(95)
    expect([...s.slice(0, 3), ...s.slice(27, 32), ...s.slice(-3)]).toEqual([1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1])
    expect(ciary('8594001021498', 'ean13')).toBeUndefined()
    expect(ciary('96385074', 'ean8')!.reduce((a, b) => a + b, 0)).toBe(67)
    expect(platnyEan('96385074')).toBe(true)
  })
  it('Code 128: číslice úsporne, písmená aj zmes, začiatok a koniec podľa normy', () => {
    const s = ciary('1234567890', 'code128')!
    expect(s.slice(0, 6).join('')).toBe('211232')
    expect(s.slice(-7).join('')).toBe('2331112')
    expect(s.reduce((a, b) => a + b, 0)).toBe(11 * (1 + 5 + 1) + 13)
    for (const t of ['A', 'AB-12345', '12345', 'x'.repeat(60)]) expect(ciary(t, 'code128'), t).toBeDefined()
    for (const t of ['ž', '', 'x'.repeat(61)]) expect(ciary(t, 'code128'), t).toBeUndefined()
  })
  it('ručne napísané číslo dostane kód, aký býva na karte', () => {
    expect([typKodu('8594001021499'), typKodu('96385074'), typKodu('1234567890'), typKodu('Ahoj svet'), typKodu('WIFI:S:x;;')]).toEqual(['ean13', 'ean8', 'code128', 'qr', 'qr'])
  })
})
