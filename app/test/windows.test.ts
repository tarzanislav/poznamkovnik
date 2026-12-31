// SPDX-License-Identifier: MPL-2.0
// Aplikácia pre Windows bez Windows: skratka, slová o doručení a zhoda príkazov medzi stránkou a obalom.
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { jePlatna, klavesy, PREDVOLENA, zKlavesov } from '../src/moduly/windows/skratka'
import { preWindows } from '../src/moduly/windows/texty.svelte'
import { JAZYKY } from '../src/texty/jazyky'
import { sk } from '../src/texty/pripomienky/sk'

const koren = join(import.meta.dirname, '../..')
const text = (cesta: string) => readFileSync(join(koren, cesta), 'utf8')

describe('skratka na rýchly zápis', () => {
  const s = (ctrl: boolean, alt: boolean, shift: boolean, kod: number) => ({ ctrl, alt, shift, kod })
  it('nedá sa zvoliť taká, ktorá by zobrala kopírovanie, zavináč alebo písanie', () => {
    expect([PREDVOLENA, s(false, true, true, 90), s(true, true, true, 112)].map(jePlatna)).toEqual([true, true, true])
    // Ctrl + C, AltGr + V (zavináč), Shift + A, F12, Ctrl + Shift + Delete.
    expect([s(true, false, false, 67), s(true, true, false, 86), s(false, false, true, 65), s(true, false, true, 123), s(true, false, true, 46)].map(jePlatna)).toEqual([false, false, false, false, false])
  })
  it('kým sú stlačené len pomocné klávesy, čaká sa ďalej', () => {
    const e = (key: string, keyCode: number) => zKlavesov({ key, keyCode, ctrlKey: true, altKey: false, shiftKey: true })
    expect([e('Control', 17), e('Shift', 16), e('AltGraph', 18), e('Meta', 91)]).toEqual([undefined, undefined, undefined, undefined])
    expect(e(' ', 32)).toEqual(PREDVOLENA)
  })
  it('volá sa tak, ako je na klávesnici', () => {
    expect(klavesy(PREDVOLENA, 'Medzerník', false)).toEqual(['Ctrl', 'Shift', 'Medzerník'])
    expect(klavesy(s(true, true, true, 113), 'Leertaste', true)).toEqual(['Strg', 'Alt', 'Umschalt', 'F2'])
    expect(klavesy(s(false, true, true, 75), 'x', false).at(-1)).toBe('K')
  })
})

describe('slová o doručení', () => {
  it('v každom jazyku povie, že po ukončení sa neozve, a o telefóne sa nehovorí', async () => {
    const poUkonceni = { sk: /ukončíš, neozve sa/, cs: /ukončíš, neozve se/, en: /once you quit it, it stays silent/i, de: /beendest, meldet es sich nicht/, ru: /выйти из него, он промолчит/ }
    for (const j of JAZYKY) {
      const { dorucenie } = await preWindows(sk, j)
      for (const veta of [dorucenie.prepinacPopis, dorucenie.vTelefone, dorucenie.vTelefoneNepresne]) expect(veta, j).toMatch(poUkonceni[j])
      // `inemu` a `clenovi` sú o zariadeniach iných ľudí a tie telefóny sú.
      const { navod: _navod, preco, inemu: _inemu, clenovi: _clenovi, ...ostatne } = dorucenie
      expect([...Object.values(ostatne), preco.telefon_odmietnute].join('\n'), j).not.toMatch(/telef|phone|handy|телефон/i)
    }
    // Čo Windows nemení, ostane z Pripomienok.
    expect((await preWindows(sk, 'sk')).dorucenie.preco.nezapnute).toBe(sk.dorucenie.preco.nezapnute)
  })
})

describe('príkazy obalu', () => {
  const zoznam = (t: string, od: string, po: string) => [...t.slice(t.indexOf(od) + od.length).split(po)[0]!.matchAll(/\w+/g)].map(([m]) => m).sort()
  it('povolené sú presne tie, ktoré v Ruste sú, a stránka nevolá žiadny iný', () => {
    const povolene = zoznam(text('src-tauri/build.rs'), 'const WINDOWS: &[&str] = &[', ']')
    expect(povolene.length).toBeGreaterThan(10)
    expect(zoznam(text('src-tauri/src/windows/mod.rs'), 'tauri::generate_handler![', ']')).toEqual(povolene)
    const volane = [...text('app/src/platforma/windows.ts').matchAll(/volaj(?:<[^(]*>)?\('(\w+)'/g)].map(([, m]) => m!)
    expect(volane.length).toBeGreaterThan(5)
    for (const p of volane) expect(povolene, p).toContain(p)
  })
  it('stránka nemá prístup k ničomu z Tauri', () => {
    expect(JSON.parse(text('src-tauri/capabilities/windows.json'))).toMatchObject({ windows: ['main'], permissions: ['obal:default'] })
  })
})

describe('inštalátor', () => {
  it('má všetky vety v každom jazyku a každý súbor vo svojom', () => {
    const { nsis } = JSON.parse(text('src-tauri/tauri.windows.conf.json')).bundle.windows
    expect(Object.keys(nsis.customLanguageFiles).sort()).toEqual([...nsis.languages].sort())
    expect(readdirSync(join(koren, 'src-tauri/nsis')).filter((s) => s !== 'ukony.nsh').sort()).toEqual(nsis.languages.map((j: string) => `${j}.nsh`).sort())
    const mena = (j: string) => text(`src-tauri/nsis/${j}.nsh`).trim().split('\n').map((r) => {
      const m = /^LangString (\w+) \$\{LANG_(\w+)\} "([^"]+)"$/.exec(r)
      expect(m, r).toBeTruthy()
      expect(m![2]).toBe(j.toUpperCase())
      return [m![1], [...m![3]!.matchAll(/\$\{?\w+\}?|\{\{\w+\}\}/g)].filter(([z]) => z !== '$').map(([z]) => z).sort().join()].join(':')
    })
    for (const j of nsis.languages) expect(mena(j), j).toEqual(mena('Slovak'))
  })
})
