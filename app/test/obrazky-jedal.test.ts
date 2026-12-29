// SPDX-License-Identifier: MPL-2.0
import { existsSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import zbierka from '../../obsah/recepty/zbierka.json'
import FARBY from '../src/moduly/recepty/jedla.json'
import { druhVlastneho, farbaObrazka, obrazokReceptu } from '../src/moduly/recepty/obrazok'
import { rozoberSuroviny } from '../src/moduly/recepty/suroviny'

const subor = (kluc: string, male = false) => join(import.meta.dirname, `../src/obrazky/jedlo-${kluc}${male ? '-male' : ''}.webp`)
const recept = (nazov: string, suroviny = '') => ({ nazov, suroviny: rozoberSuroviny(suroviny).map((s, i) => ({ ...s, id: `s${i}` })) })

describe('obrázky jedál', () => {
  it('každý recept zo zbierky má svoj obrázok v oboch veľkostiach a v limite', () => {
    for (const k of Object.keys(zbierka)) expect(Object.keys(FARBY), k).toContain(k)
    for (const k of Object.keys(FARBY)) {
      expect(statSync(subor(k)).size, k).toBeLessThanOrEqual(25_000)
      expect(statSync(subor(k, true)).size, k).toBeLessThanOrEqual(6_000)
    }
  })
  it('vlastná kópia má obrázok pôvodného receptu, aj keď si ju človek premenuje', () => {
    expect(obrazokReceptu({ id: 'zb-svieckova', ...recept('Sviečková na smotane') })).toBe('svieckova')
    expect(obrazokReceptu({ id: 'abc', kopia_z: 'zb-svieckova', ...recept('Babkina sviečková') })).toBe('svieckova')
  })
  it('neznámy recept zo zbierky novšej verzie dostane všeobecný obrázok', () => {
    const k = obrazokReceptu({ id: 'abc', kopia_z: 'zb-este-nie-je', ...recept('Niečo') })
    expect(k).toBe('vlastny-hlavne')
    expect(existsSync(subor(k))).toBe(true)
    expect(farbaObrazka(k)).toMatch(/^#[0-9a-f]{6}$/)
    expect(obrazokReceptu({ id: 'abc', kopia_z: 'zb-constructor', ...recept('Niečo') })).toBe('vlastny-hlavne')
  })
  it.each([
    ['Tvarohový koláč', '', 'vlastny-sladke'],
    ['Zemiakový šalát', '1 kg zemiakov', 'vlastny-priloha'],
    ['Babkin chlieb', '500 g múky', 'vlastny-pecivo'],
    ['Pizza od Zuzky', '500 g múky\n20 g droždia', 'vlastny-hlavne'],
    ['Guláš', '1 kg mäsa\n1 lyžica cukru', 'vlastny-hlavne'],
    ['Nedeľný obed', '', 'vlastny-hlavne'],
    ['Od susedy', '200 g cukru\n3 vajcia', 'vlastny-sladke'],
    ['Od susedy', '500 g múky\n7 g sušeného droždia', 'vlastny-pecivo'],
    ['Paradajková polievka', '100 g cukru', 'vlastny-hlavne'],
    ['Apple pie', '', 'vlastny-sladke'],
    ['Reisauflauf', '', 'vlastny-hlavne'],
    ['Kartoffelsalat', '', 'vlastny-priloha'],
    ['Apfelkuchen', '', 'vlastny-sladke'],
    ['Eisbein', '', 'vlastny-hlavne'],
    ['Tortilly s kuracím mäsom', '', 'vlastny-hlavne'],
    ['Mäsová roláda', '', 'vlastny-hlavne'],
    ['Orechová torta', '', 'vlastny-sladke'],
    ['Блины', '', 'vlastny-sladke'],
    ['Салат', '', 'vlastny-priloha'],
  ])('vlastný recept „%s“ (%s) → %s', (nazov, suroviny, druh) => {
    expect(druhVlastneho(recept(nazov, suroviny))).toBe(druh)
  })
})
