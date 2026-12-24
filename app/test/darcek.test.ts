// SPDX-License-Identifier: MPL-2.0
// L1 z KONTROLY-7: výdavok, ktorý vyzerá ako darček, sa v rýchlom zápise ponúkne len do môjho rozpočtu. Je 24. 12. 2026.
import { type Darcek, dniRoka, type Osoba } from '@poznamkovnik/jadro'
import { describe, expect, it } from 'vitest'
import { jeDarcek } from '../src/moduly/rozpocet/darcek'
import { type Jazyk, JAZYKY } from '../src/texty/jazyky'

const zaznam = { vytvorene: 0, upravene: 0, vytvoril: '', priestor: 'p', okruh: 'vsetci' as const }
const osoba = (meno: string, x: Partial<Osoba> = {}): Osoba => ({ ...zaznam, id: meno, meno, ...x }) as Osoba
const osoby = [
  osoba('Katka', { narodeniny: '01-12', vztah: 'manželka' }), osoba('Peter', { meniny: '01-05' } as Partial<Osoba>), osoba('Eva', { narodeniny: '01-20' }), osoba('Pavol', { narodeniny: '12-24' }),
  osoba('Zuzana', { narodeniny: '07-01' }), osoba('Dedko', { narodeniny: '01-02', pamiatka: true }),
]
const darceky = [{ ...zaznam, id: 'd1', osoba: 'Zuzana', nazov: 'Teplé papuče', stav: 'napad' }, { ...zaznam, id: 'd2', osoba: 'Zuzana', nazov: 'Hodinky', stav: 'odovzdane' }] as Darcek[]
const dni = dniRoka({ osoby, prilezitosti: [], darceky }, { kroky_narodenin: [7, 0], kroky_menin: [0] })
const je = (text: string, jazyk: Jazyk = 'sk', prazdne = false): boolean => jeDarcek(text, { jazyk, dnes: '2026-12-24', ...(prazdne ? { osoby: [], darceky: [], dni: [] } : { osoby, darceky, dni }) })

describe('výdavok vyzerá ako darček', () => {
  it('slovo v každom jazyku, aj bez jediného človeka v Dňoch', () => {
    const slova: Readonly<Record<Jazyk, readonly string[]>> = {
      sk: ['darček 80', '80 darčeky', 'Dar babke 20 €', 'prekvapenie 15,50'], cs: ['dárek 800', 'dárky 500 Kč', 'dárkový balíček 300'],
      en: ['gift 80', '£20 presents', 'birthday present 15.50'], de: ['Geschenk 80', 'Geburtstagsgeschenk 25 €', 'Überraschung 12,50'], ru: ['подарок 80', 'подарки 1200'],
    }
    for (const j of JAZYKY) for (const s of slova[j]) expect(je(s, j, true), `${j}: ${s}`).toBe(true)
  })
  it('meno alebo vzťah človeka, ktorý má do mesiaca svoj deň, v ktoromkoľvek páde', () => {
    for (const s of ['náušnice pre Katku 80', 'Katke kvety 25', 'kniha Petrovi 12,50', 'pre Petra 30', 'Eve čaj 8', 'manželke náušnice 80', 'Pavlovi víno 14']) expect(je(s), s).toBe(true)
  })
  it('nápad, ktorý som ešte nedal', () => {
    expect([je('papuče 25'), je('teplé papuče 25 €'), je('hodinky 120')]).toEqual([true, true, false])
  })
  it('bežný výdavok nie: ani človek, ktorého deň je ďaleko, ani spomienkový deň', () => {
    for (const s of ['23,40 potraviny', 'nájom 550', 'benzín 40', 'obed 12,50', 'Zuzana krúžok 40', 'sviečka pre dedka 3', 'evidencia vozidla 33', 'petržlen 1', 'elektrina 78']) expect(je(s), s).toBe(false)
    for (const s of ['darina kurz 40', 'data 10', '']) expect(je(s, 'sk', true), s).toBe(false)
  })
})
