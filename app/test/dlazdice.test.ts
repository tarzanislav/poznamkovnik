// SPDX-License-Identifier: MPL-2.0
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { precitaj } from '../src/listok/spravy'
import { jeZjavnaAdresa, nazovSuboru, nazovZAdresy, odkazZTextu, textyDlazdic } from '../src/lib/dlazdice'
import { farbaPodla, jeSymbol, SYMBOLY_FAREBNE, SYMBOLY_NA_ZAFARBENIE, symbolOdkazu, symbolSuboru } from '../src/lib/symboly'
import { novySubor, overSubory } from '../src/moduly/windows/subory'

const koren = join(import.meta.dirname, '../..')

describe('symboly', () => {
  it('každé meno má svoj obrázok, žiadny obrázok nie je navyše a mená sa nemenia', () => {
    const mena = [...SYMBOLY_NA_ZAFARBENIE, ...SYMBOLY_FAREBNE]
    const subory = readdirSync(join(koren, 'app/src/obrazky')).flatMap((s) => /^symbol-(.+)\.webp$/.exec(s)?.[1] ?? [])
    expect([...mena].sort()).toEqual(subory.sort())
    expect(mena).toHaveLength(120)
    expect(mena.every((m) => /^[a-z0-9][a-z0-9-]{0,39}$/.test(m))).toBe(true)
    // Meno je uložené pri odkazoch ľudí; pribudnúť smie, zmiznúť ani zmeniť sa nie.
    for (const m of ['glob', 'dokument', 'tabulka', 'prezentacia', 'priecinok', 'hry', 'rozvrh', 'fotoaparat', 'slonik', 'zasielka']) expect(jeSymbol(m), m).toBe(true)
    expect(jeSymbol('__proto__') || jeSymbol('') || jeSymbol(5)).toBe(false)
  })
  it('odkaz dostane symbol podľa názvu, potom podľa adresy; krátke slovo musí sedieť celé', () => {
    expect(symbolOdkazu('Matematika 5. ročník', 'https://kahoot.it/')).toBe('matematika')
    expect(symbolOdkazu('Na štvrtok', 'https://kahoot.it/')).toBe('hry')
    expect(symbolOdkazu('Rozvrh hodín')).toBe('rozvrh')
    expect(symbolOdkazu('', 'https://youtu.be/x')).toBe('film')
    expect(symbolOdkazu('Angličtina: slovíčka')).toBe('cudzi-jazyk')
    expect(symbolOdkazu('Business plán', 'https://example.com/')).toBe('glob')
    expect(symbolOdkazu('Autobus do školy')).toBe('autobus')
    expect(symbolOdkazu('Wi-Fi doma')).toBe('internet')
  })
  it('súbor podľa prípony, stránka má stále rovnakú farbu', () => {
    expect(symbolSuboru('PDF')).toEqual({ symbol: 'dokument', farba: 0 })
    expect(symbolSuboru('xlsx').symbol).toBe('tabulka')
    expect(symbolSuboru('')).toEqual({ symbol: 'priecinok', farba: 2 })
    expect(symbolSuboru('ggb')).toEqual({ symbol: 'dokument', farba: 7 })
    expect(farbaPodla('kahoot.it')).toBe(farbaPodla('kahoot.it'))
    expect(new Set(['a.sk', 'b.sk', 'c.sk', 'd.sk', 'e.sk'].map(farbaPodla)).size).toBeGreaterThan(2)
  })
})

describe('odkaz a súbor dostanú samy', () => {
  it('názov z adresy aj z textu, s ktorým prišla', () => {
    expect(nazovZAdresy('https://www.edupage.org/x')).toBe('Edupage')
    expect(nazovZAdresy('https://moja.skola.edupage.org/')).toBe('Edupage')
    expect(nazovZAdresy('https://www.bbc.co.uk/')).toBe('Bbc')
    expect(nazovZAdresy('http://192.168.1.1/')).toBe('192.168.1.1')
    expect(nazovZAdresy('mailto:a@b.sk')).toBe('a@b.sk')
    expect(odkazZTextu('kahoot.it')).toMatchObject({ adresa: 'https://kahoot.it/', nazov: 'Kahoot', symbol: 'hry' })
    expect(odkazZTextu('Rozvrh 7. B: https://skola.example/rozvrh.')).toMatchObject({ adresa: 'https://skola.example/rozvrh', nazov: 'Rozvrh 7. B', symbol: 'rozvrh' })
    expect(odkazZTextu('mlieko, chlieb')).toBeUndefined()
    expect(odkazZTextu('javascript:alert(1)')).toBeUndefined()
  })
  it('do riadku napísané slovo s bodkou adresou nie je', () => {
    for (const a of ['www.skola.sk', 'https://a.example/x', 'kahoot.com/abc', 'skola.sk']) expect(jeZjavnaAdresa(a), a).toBe(true)
    for (const a of ['kup.mlieko', 'o 8.30', 'pozri www.skola.sk', 'a.b', 'javascript:x']) expect(jeZjavnaAdresa(a), a).toBe(false)
  })
  it('meno súboru bez prípony, podčiarkovníkov a „final2“', () => {
    expect(nazovSuboru('Pisomka_7B_final2.docx', 'docx')).toBe('Pisomka 7B')
    expect(nazovSuboru('Plán - kópia (2).pdf', 'pdf')).toBe('Plán - kópia (2)')
    expect(nazovSuboru('final.pdf', 'pdf')).toBe('final')
    expect(nazovSuboru('Fotky', '')).toBe('Fotky')
  })
  it('texty sú vo všetkých jazykoch celé', () => {
    for (const j of ['sk', 'cs', 'en', 'de', 'ru'] as const) for (const [k, v] of Object.entries(textyDlazdic(j))) expect(typeof v === 'function' ? v('X') : v, `${j} ${k}`).toMatch(/\S/)
  })
})

describe('súbory na lístkoch', () => {
  it('uložené sa prečíta späť, pokazené sa vynechá a chýbajúci symbol doplní', () => {
    const s = novySubor({ id: 'a1', meno: 'Rozpis_dozorov.xlsx', pripona: 'xlsx' })
    expect(s).toEqual({ id: 'a1', nazov: 'Rozpis dozorov', pripona: 'xlsx', symbol: 'tabulka', farba: 3 })
    expect(overSubory(JSON.parse(JSON.stringify({ p: [s] })))).toEqual({ p: [s] })
    expect(overSubory({ p: [{ id: 'x', nazov: 'N', pripona: 'pdf', symbol: 'niet', farba: 99 }, { id: '', nazov: 'x' }, null, 5], q: 'nič' })).toEqual({ p: [{ id: 'x', nazov: 'N', pripona: 'pdf', symbol: 'dokument', farba: 0 }] })
    for (const zle of [undefined, null, 5, 'x', []]) expect(overSubory(zle)).toEqual({})
  })
  it('stránka cestu k súboru nikdy nedostane ani neposiela', () => {
    const rust = readFileSync(join(koren, 'src-tauri/src/windows/subory.rs'), 'utf8')
    expect(/pub struct Subor \{([^}]*)\}/.exec(rust)![1]!.match(/\w+(?=:)/g)).toEqual(['id', 'meno', 'pripona'])
    expect(readFileSync(join(koren, 'app/src/platforma/windows.ts'), 'utf8')).not.toMatch(/cesta/)
  })
  it('správy z lístka majú hranice', () => {
    const z = (x: unknown) => precitaj(JSON.stringify(x))
    expect(z({ co: 'upravDlazdicu', id: 'a', nazov: 'N', symbol: 'sova', farba: 3, adresa: 'javascript:x' })).toEqual({ co: 'upravDlazdicu', id: 'a', nazov: 'N', symbol: 'sova', farba: 3 })
    expect([z({ co: 'otvor' }), z({ co: 'otvor', karticka: '01a2-b' }), z({ co: 'otvor', karticka: '../x' })]).toEqual([{ co: 'otvor' }, { co: 'otvor', karticka: '01a2-b' }, { co: 'otvor' }])
    expect(z({ co: 'zmazDlazdice', ids: ['a', 'b'] })).toEqual({ co: 'zmazDlazdice', ids: ['a', 'b'] })
    for (const zla of [{ co: 'upravDlazdicu', id: 'a', nazov: 'N', symbol: '../x', farba: 3 }, { co: 'upravDlazdicu', id: 'a', nazov: 'x'.repeat(121), symbol: 'sova', farba: 3 }, { co: 'zmazDlazdice', ids: [5] }, { co: 'zmazDlazdice' }, { co: 'pridajOdkaz', text: 'x'.repeat(4001) }, { co: 'otvorDlazdicu', id: 5 }]) expect(z(zla), JSON.stringify(zla).slice(0, 50)).toBeUndefined()
  })
})
