// SPDX-License-Identifier: MPL-2.0
import type { Clen, Poznamka, Predzvest, StavSynchronizacie, Zosit } from '@poznamkovnik/jadro'
import { describe, expect, it } from 'vitest'
import { dniDozadu, kedy, naOkraj, obnovaServera, odpocet, videneZariadenie } from '../src/lib/cas'
import { rozober, zloz } from '../src/lib/cesta.svelte'
import { popisPredzvesti, preZoznam } from '../src/lib/predzvest'
import { rozbehnutyNakup, skonciNakup, zapisNakup } from '../src/lib/rozbehnuty-nakup'
import { popisStavu } from '../src/lib/sync'
import { iniciala, normalizuj, obsahuje, useky, zhody } from '../src/lib/text'
import { overVzhlad } from '../src/lib/vzhlad.svelte'
import { rozmery } from '../src/moduly/poznamky/fotky'
import { dniVKosi, nahlad, nazovZosita, poradieNaKoniec, riadkyUryvku, vyber, zlucZosity, zRychlehoZapisu } from '../src/moduly/poznamky/logika'
import { menoProstredia } from '../src/platforma/web'
import { cs } from '../src/texty/cs'
import { de } from '../src/texty/de'
import { en } from '../src/texty/en'
import { ru } from '../src/texty/ru'
import { sk } from '../src/texty/sk'

describe('hľadanie bez diakritiky', () => {
  it('normalizuje', () => expect(normalizuj('  Šťavnatá   ČUČORIEDKA ')).toBe('stavnata cucoriedka'))
  it('nájde slová v ľubovoľnom poradí', () => {
    expect(obsahuje('Triedna schôdzka v máji', 'maj schodz')).toBe(true)
    expect(obsahuje('Triedna schôdzka', 'jun')).toBe(false)
  })
  it('zvýrazní pôvodný text aj s diakritikou', () => {
    expect(useky('Čučoriedky a čaj', 'cuc caj')).toEqual([
      { text: 'Čuč', zhoda: true }, { text: 'oriedky a ', zhoda: false }, { text: 'čaj', zhoda: true },
    ])
  })
  it('zvládne rozložené znaky, emoji a prekrytia', () => {
    const rozlozene = 'c\u030caj 🧺 čaj'
    for (const [od, po] of zhody(rozlozene, 'caj')) expect(normalizuj(rozlozene.slice(od, po))).toContain('aj')
    expect(zhody('aaaa', 'aa a')).toEqual([[0, 4]])
    expect(zhody('text', '  ')).toEqual([])
  })
  it('úseky sú čistý text, nič sa nestratí', () => {
    const zly = '<img src=x onerror=alert(1)> mlieko'
    expect(useky(zly, 'mlieko').map((u) => u.text).join('')).toBe(zly)
  })
  it('nemčina: prehlásky ako bez bodiek, ß ako ss', () => {
    expect(obsahuje('Käse und Brötchen', 'kase brot')).toBe(true)
    expect(obsahuje('Große Straße', 'grosse strasse')).toBe(true)
    expect(useky('Straße 5', 'strasse')).toEqual([{ text: 'Straße', zhoda: true }, { text: ' 5', zhoda: false }])
  })
  it('ruština: ё je e, ale й ostáva й', () => {
    expect(normalizuj('Ёлка, ещё МОЙ чай')).toBe('елка, еще мой чай')
    expect(obsahuje('Зелёный чай', 'зеленый')).toBe(true)
    expect(obsahuje('Мои заметки', 'мой')).toBe(false)
    expect(useky('Щётка', 'щетка')).toEqual([{ text: 'Щётка', zhoda: true }])
  })
  it('začiatočné písmeno', () => {
    expect(iniciala(' ľudka')).toBe('Ľ')
    expect(iniciala('')).toBe('?')
  })
})

describe('čas', () => {
  const teraz = new Date(2026, 11, 22, 18, 0).getTime()
  it('okraj zošita: dnes čas, inak dátum, staré len rok', () => {
    expect(naOkraj(new Date(2026, 11, 22, 9, 5).getTime(), teraz, sk)).toBe('9:05')
    expect(naOkraj(new Date(2026, 11, 21, 23, 59).getTime(), teraz, sk)).toBe('21. 12.')
    expect(naOkraj(new Date(2025, 2, 1).getTime(), teraz, sk)).toBe('2025')
  })
  it('počíta kalendárne dni aj cez zmenu času', () => {
    expect(dniDozadu(new Date(2026, 11, 21, 23, 59).getTime(), teraz)).toBe(1)
    expect(dniDozadu(new Date(2026, 2, 28, 12).getTime(), new Date(2026, 2, 30, 1).getTime())).toBe(2)
  })
  it('vety', () => {
    expect(kedy(teraz - 1000, teraz, sk)).toBe('práve teraz')
    expect(kedy(new Date(2026, 11, 21, 9, 30).getTime(), teraz, cs)).toBe('včera v 9:30')
    expect(kedy(new Date(2026, 11, 3).getTime(), teraz, sk)).toBe('3. 12. 2026')
  })
  it('každý jazyk píše dátum a hodiny po svojom', () => {
    const vcera = new Date(2026, 11, 21, 14, 5).getTime()
    const davno = new Date(2026, 11, 3).getTime()
    expect([en, de, ru].map((t) => kedy(vcera, teraz, t))).toEqual(['yesterday at 14:05', 'gestern um 14:05', 'вчера в 14:05'])
    expect([en, de, ru].map((t) => kedy(davno, teraz, t))).toEqual(['3 Dec 2026', '3.12.2026', '03.12.2026'])
    // Server si aktivitu zariadenia zapisuje raz za týždeň, preto veta nesľubuje deň ani hodinu.
    const den = 86_400_000
    expect([0, 6.9 * den].map((d) => videneZariadenie(teraz - d, teraz, sk))).toEqual(['aktívne v poslednom týždni', 'aktívne v poslednom týždni'])
    expect([sk, cs, en].map((t) => videneZariadenie(davno, teraz, t))).toEqual(['naposledy aktívne v týždni od 3. 12. 2026', 'naposledy aktivní v týdnu od 3. 12. 2026', 'last active in the week of 3 Dec 2026'])
    expect([en, { kod: 'en-US' }, de, ru].map((t) => naOkraj(davno, teraz, t))).toEqual(['3 Dec', 'Dec 3', '3.12.', '03.12'])
    expect(naOkraj(teraz, teraz, { kod: 'en-US' })).toBe('18:00')
  })
  it('denný limit servera sa obnoví o polnoci UTC, nie o miestnej', () => {
    const polnoc = Date.UTC(2026, 11, 23)
    expect(obnovaServera(teraz, sk)).toBe(new Date(polnoc).toLocaleTimeString('sk-SK', { hour: 'numeric', minute: '2-digit' }))
  })
  it('odpočet', () => expect([300_000, 61_000, 500, -5].map(odpocet)).toEqual(['5:00', '1:01', '0:01', '0:00']))
})

describe('stav odosielania nikdy neklame', () => {
  const stav = (z: Partial<StavSynchronizacie>): StavSynchronizacie => ({ stav: 'synchronizovane', caka: 0, cakajucePrilohy: 0, nezobrazitelneZmeny: false, plne: false, fotkyBezMiesta: 0, prilohyNaServeri: false, cakaNaKluc: false, ...z })
  it('fotka bez miesta na serveri nie je „všetko odoslané“, ale ani plný server', () => {
    const p = popisStavu(stav({ fotkyBezMiesta: 2 }), Date.now(), sk)
    expect(p).toMatchObject({ druh: 'caka', kratko: 'Fotky čakajú' })
    expect(p.dlho).toContain('2 fotky čakajú na miesto na serveri. Texty a nákupy sú odoslané.')
    expect(popisStavu(stav({ fotkyBezMiesta: 2, caka: 1 }), Date.now(), sk).kratko).toBe('1 zmena čaká na odoslanie')
  })
  it('„Všetko odoslané“ len keď naozaj nič nečaká a server je dostupný', () => {
    const stavy = ['synchronizovane', 'synchronizuje', 'offline', 'pozastavene', 'stara_verzia', 'chyba'] as const
    for (const s of stavy) for (const caka of [0, 3]) for (const plne of [false, true]) {
      const p = popisStavu(stav({ stav: s, caka, plne }), Date.now(), sk)
      const smie = s === 'synchronizovane' && caka === 0 && !plne
      expect(p.kratko === sk.sync.synchronizovane, `${s} ${caka} ${plne}`).toBe(smie)
      expect(p.druh === 'vsetko').toBe(smie)
    }
  })
  it('čakajúce zmeny a plný server povie ľudsky', () => {
    expect(popisStavu(stav({ caka: 3 }), 0, sk).kratko).toBe('3 zmeny čakajú na odoslanie')
    expect(popisStavu(stav({ stav: 'pozastavene', caka: 3 }), 0, sk).dlho).toMatch(/^Server dnes už nič viac neprijme\. Zmeny sú v zariadení a odošlú sa v noci po \d+:00, alebo keď aplikáciu potom otvoríš\. Čo tu chýba, príde tiež vtedy\.$/)
  })
})

describe('zoznam poznámok', () => {
  const p = (id: string, z: Partial<Poznamka> = {}): Poznamka => ({ id, vytvorene: 0, upravene: 0, vytvoril: 'mama', priestor: 'x', okruh: 'vsetci', nazov: id, uryvok: '', stitky: [], prilohy: [], ...z })
  it('pripnuté navrchu, potom najnovšie; filter podľa zošita a štítka', () => {
    const v = [p('a', { upravene: 1 }), p('b', { upravene: 3, zosit: 'z' }), p('c', { upravene: 2, pripnuta: true, stitky: ['s'] }), p('d', { archivovana: true })]
    expect(vyber(v, {}).map((x) => x.id)).toEqual(['c', 'b', 'a'])
    expect(vyber(v, { zosit: 'z' }).map((x) => x.id)).toEqual(['b'])
    expect(vyber(v, { stitok: 's' }).map((x) => x.id)).toEqual(['c'])
  })
  it('ukážka bez značiek', () => {
    expect(riadkyUryvku('# Program\n- výlet\n  - [ ] kľúč\n- [x] pozvánky\n1. prvé\n\n#dovolenka')).toEqual([
      { druh: 'text', text: 'Program' }, { druh: 'bod', text: 'výlet' }, { druh: 'caka', text: 'kľúč' }, { druh: 'hotovo', text: 'pozvánky' }, { druh: 'bod', text: 'prvé' }, { druh: 'text', text: '#dovolenka' },
    ])
  })
  it('bez názvu sa volá podľa prvého riadka', () => {
    expect(nahlad(p('', { nazov: '', uryvok: '- [ ] mlieko\nchlieb' }), sk)).toEqual({ nazov: 'mlieko', riadky: [{ druh: 'text', text: 'chlieb' }] })
    expect(nahlad(p('', { nazov: ' ' }), cs).nazov).toBe('Prázdná poznámka')
  })
  it('rýchly zápis', () => {
    expect(zRychlehoZapisu(' jeden riadok ')).toEqual({ text: 'jeden riadok' })
    expect(zRychlehoZapisu('Výlet\r\n\r\nspacák\nbaterka')).toEqual({ nazov: 'Výlet', text: 'spacák\nbaterka' })
    const dlhy = 'x'.repeat(90) + '\ny'
    expect(zRychlehoZapisu(dlhy)).toEqual({ text: dlhy })
  })
  it('predvolený zošit raz, preložený a na začiatku', () => {
    const z = (id: string, x: Partial<Zosit> = {}): Zosit => ({ id, vytvorene: 0, upravene: 0, vytvoril: 'm', priestor: 'x', okruh: 'vsetci', nazov: '', poradie: 'a', ...x })
    const v = zlucZosity([z('vlastny', { nazov: 'Chata', poradie: '0' }), z('zosit-domov'), z('zosit-domov', { priestor: 'r' }), z('stary', { archivovany: true })])
    expect(v.map((x) => nazovZosita(x, cs))).toEqual(['Domov', 'Chata'])
    expect(poradieNaKoniec(v) > 'a').toBe(true)
  })
  it('kôš', () => {
    const den = 86_400_000
    expect([0, 1, 29.5, 31].map((d) => dniVKosi(0, d * den))).toEqual([30, 29, 1, 0])
  })
})

describe('rozbehnutý nákup po otvorení aplikácie odznova', () => {
  const uloz = (v = new Map<string, string>()) => ({ getItem: (k: string) => v.get(k) ?? null, setItem: (k: string, h: string) => void v.set(k, h), removeItem: (k: string) => void v.delete(k) })
  it('platí hodinu a po „Hotovo“ zmizne', () => {
    const u = uloz()
    expect(rozbehnutyNakup(u, 0)).toBeUndefined()
    zapisNakup('z1', u, 1000)
    expect(rozbehnutyNakup(u, 1000 + 59 * 60_000)).toBe('z1')
    expect(rozbehnutyNakup(u, 1000 + 61 * 60_000)).toBeUndefined()
    expect(rozbehnutyNakup(u, 0)).toBeUndefined()
    skonciNakup(u)
    expect(rozbehnutyNakup(u, 1000)).toBeUndefined()
  })
  it('poškodený záznam aplikáciu nezastaví', () => {
    for (const h of ['', 'x', '3', '{"zoznam":1,"kedy":2}']) expect(rozbehnutyNakup(uloz(new Map([['poznamkovnik-obchod', h]])), 5)).toBeUndefined()
  })
})

describe('ostatné', () => {
  it('adresa obrazovky', () => {
    expect(rozober('#/poznamky/a%2Fb/nova')).toEqual({ modul: 'poznamky', casti: ['a/b', 'nova'] })
    expect(rozober('#/%E0%A4%A')).toEqual({ modul: '%E0%A4%A', casti: [] })
    expect(rozober(zloz('nakupy', 'ž/1')).casti).toEqual(['ž/1'])
  })
  it('vzhľad z neznámych údajov', () => {
    expect(overVzhlad({ rezim: 'zlý', farba: 'slivka', pismo: 5 }, 'cs')).toEqual({ jazyk: 'cs', rezim: 'auto', farba: 'slivka', pismo: 'bezne', riadky: 'bezne', hodiny: '24' })
    expect(overVzhlad(null, 'sk').rezim).toBe('auto')
    expect(overVzhlad({ jazyk: 'ru' }, 'sk').jazyk).toBe('ru')
    expect(overVzhlad({ jazyk: 'fr' }, 'de').jazyk).toBe('de')
  })
  it('fotka sa nezväčšuje a drží pomer strán', () => {
    expect(rozmery(4000, 3000, 2000)).toEqual({ sirka: 2000, vyska: 1500 })
    expect(rozmery(100, 50, 2000)).toEqual({ sirka: 100, vyska: 50 })
    expect(rozmery(10_000, 1, 100)).toEqual({ sirka: 100, vyska: 1 })
  })
  it('názov zariadenia bez verzií a údajov navyše', () => {
    expect(menoProstredia('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Version/18.0 Mobile Safari/604.1')).toBe('iPhone')
    expect(menoProstredia('Mozilla/5.0 (Macintosh; Intel Mac OS X) Version/18 Safari/605', 5)).toBe('iPad')
    expect(menoProstredia('Mozilla/5.0 (Windows NT 10.0) Chrome/140.0 Safari/537.36 Edg/140.0')).toBe('Windows, Edge')
    expect(menoProstredia('Mozilla/5.0 (Linux; Android 15; SM-A546B) Chrome/140 Mobile Safari/537')).toBe('Android, Chrome')
  })
})

describe('zmeny, ktoré ešte neprišli (0008)', () => {
  const teraz = new Date(2026, 11, 23, 15, 0).getTime()
  const od = new Date(2026, 11, 23, 14, 32).getTime()
  const p = (z: Partial<Predzvest> = {}): Predzvest => ({ zariadenie: 'z1', nazov: 'Počítač', clen: 'ja', moje: true, dokumenty: ['nakup'], pocet: 2, od, kod: 2, ticha: false, ...z })
  const clenovia = [{ id: 'mama', meno: 'Mama' }] as unknown as Clen[]

  it('povie, čo sa deje, odkedy a čo s tým; číslo len pri známej príčine', () => {
    expect(popisPredzvesti(p(), clenovia, teraz, sk)).toEqual({
      veta: 'Na zariadení Počítač sú zmeny, ktoré sem ešte neprišli.',
      dalej: 'Čakajú od 14:32. Odpojilo sa skôr, než všetko odoslalo. Treba ho zapnúť, pripojiť na internet a otvoriť na ňom aplikáciu.',
      kod: 'kód 2',
    })
    expect(popisPredzvesti(p({ kod: 0 }), clenovia, teraz, sk)).toMatchObject({ dalej: 'Čakajú od 14:32.', kod: '' })
    // Kód z novšej aplikácie: príčinu si nevymyslí, číslo povie.
    expect(popisPredzvesti(p({ kod: 42 }), clenovia, teraz, sk)).toMatchObject({ dalej: 'Čakajú od 14:32.', kod: 'kód 42' })
    expect(popisPredzvesti(p({ moje: false, clen: 'mama', nazov: undefined }), clenovia, teraz, sk).veta).toBe('Mama má na svojom zariadení zmeny, ktoré sem ešte neprišli.')
  })
  it('každý jazyk má vetu ku každému kódu, ktorý môže prísť', () => {
    for (const t of [sk, cs, en, de, ru]) for (const kod of [1, 2, 3, 5, 6, 7]) expect(t.sync.ine.pricina[kod], String(kod)).toBeTruthy()
  })
  it('nad zoznamom je len výstraha, ktorá sa ho týka, a nie tá stará', () => {
    const vsetky = [p(), p({ zariadenie: 'z2', dokumenty: [] }), p({ zariadenie: 'z3', ticha: true })]
    expect(preZoznam(vsetky, 'nakup').map((x) => x.zariadenie)).toEqual(['z1'])
    expect(preZoznam(vsetky, 'drogeria')).toEqual([])
  })
})
