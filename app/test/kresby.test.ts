// SPDX-License-Identifier: MPL-2.0
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { KATEGORIE_ROZPOCTU } from '@poznamkovnik/jadro'
import { describe, expect, it } from 'vitest'
import { obrazPlanu } from '../src/moduly/dni/logika'
import { CASTI } from '../src/moduly/recepty/kategorie'
import { ODDELENIA } from '../src/moduly/nakupy/slovnik'
import { obrazKategorie } from '../src/moduly/rozpocet/logika'
import { sk } from '../src/texty/pripomienky/sk'

const SRC = join(import.meta.dirname, '../src')
const OBRAZKY = readdirSync(join(SRC, 'obrazky')).filter((s) => s.startsWith('kresba-'))
const KRESBY = OBRAZKY.map((s) => s.slice('kresba-'.length, -'.webp'.length))
const zdrojaky = readdirSync(SRC, { recursive: true, encoding: 'utf8' }).filter((s) => s.endsWith('.svelte'))

describe('kresby', () => {
  it('každé oddelenie, kategória rozpočtu, druh dňa a termínu má svoju', () => {
    for (const o of ODDELENIA) expect(KRESBY).toContain(`nakup-${o}`)
    for (const id of Object.keys(KATEGORIE_ROZPOCTU)) expect(KRESBY).toContain(obrazKategorie({ id, druh: 'vydavok' }))
    for (const d of Object.keys(sk.den.druhy)) expect(KRESBY).toContain(`den-${d}`)
    // Emisná kontrola má obrázok STK, „iné“ nemá žiadny.
    for (const k of Object.keys(sk.kategorie).filter((x) => x !== 'ek' && x !== 'ine')) expect(KRESBY).toContain(`termin-${k}`)
  })
  it('prázdne obrazovky žiadajú len to, čo je nakreslené', () => {
    const ziadane = zdrojaky.flatMap((s) => [...readFileSync(join(SRC, s), 'utf8').matchAll(/<Prazdne obraz="([^"]+)"|meno="prazdne-([a-z-]+)"/g)].map((m) => `prazdne-${m[1] ?? m[2]}`))
    expect(ziadane.length).toBeGreaterThan(8)
    expect([...new Set(ziadane)].sort()).toEqual(KRESBY.filter((k) => k.startsWith('prazdne-')).sort())
  })
  it('kresbu, ktorú žiada obrazovka, máme a nakreslenú obrazovka používa', () => {
    const zdroj = zdrojaky.map((s) => readFileSync(join(SRC, s), 'utf8')).join('\n')
    const ziadane = [...[...zdroj.matchAll(/<Kresba meno="(zaciatok-[a-z]+)"/g)].map((m) => m[1]!), ...[...zdroj.matchAll(/<Nastroj meno="([a-z]+)"/g)].map((m) => `nastroj-${m[1]}`), 'nastroj-caka', 'nastroj-odoslane', ...[...zdroj.matchAll(/\bkresba: '([a-z]+)'/g)].map((m) => `zaciatok-${m[1]}`)]
    expect([...new Set(ziadane)].sort()).toEqual(KRESBY.filter((k) => /^(zaciatok|nastroj)-/.test(k)).sort())
    for (const c of [...CASTI.map((x) => x.replace('_', '-')), 'obed', 'vecera', 'olovrant', 'chladnicka']) expect(KRESBY).toContain(`cast-${c}`)
    for (const p of ['rano', 'den', 'vecer', 'noc', 'sviatok', 'oslava']) expect(KRESBY).toContain(`pozdrav-${p}`)
  })
  it('vlastná kategória má znak ostatných', () => {
    expect(obrazKategorie({ id: 'abc', druh: 'vydavok' })).toBe('rozpocet-ostatne')
    expect(obrazKategorie({ id: 'abc', druh: 'prijem' })).toBe('rozpocet-ine_prijmy')
  })
  it.each([['Vianoce 2026', 'den-vianoce'], ['Weihnachten 2026', 'den-vianoce'], ['Рождество', 'den-vianoce'], ['Veľká noc', 'den-velka-noc'], ['Easter', 'den-velka-noc'], ['Svadba Zuzky', 'rozpocet-darceky']])('plán „%s“ má %s', (nazov, meno) => {
    expect(obrazPlanu(nazov)).toBe(meno)
    expect(KRESBY).toContain(meno)
  })
  it('sú malé', () => {
    for (const s of OBRAZKY) expect(statSync(join(SRC, 'obrazky', s)).size, s).toBeLessThanOrEqual(/^kresba-(prazdne|pozdrav|zaciatok)-/.test(s) ? 32_000 : 9_000)
  })
})
