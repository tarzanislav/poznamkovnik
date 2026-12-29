// SPDX-License-Identifier: MPL-2.0
import type { OdkazOdCloveka } from '@poznamkovnik/jadro'
import { otvorNahradu, ovladanieNahrady } from '@poznamkovnik/jadro/nahrada'
import { describe, expect, it } from 'vitest'
import { popisChyby } from '../src/lib/chyby'
import { overVzhlad } from '../src/lib/vzhlad.svelte'
import { rozdel } from '../src/moduly/odkazy/logika'
import { systemAPrehliadac, udajeOZariadeni } from '../src/moduly/odkazy/udaje'
import { cs } from '../src/texty/cs'
import { de } from '../src/texty/de'
import { en } from '../src/texty/en'
import { ru } from '../src/texty/ru'
import { sk } from '../src/texty/sk'

const ANDROID = 'Mozilla/5.0 (Linux; Android 16; SM-A546B Build/BP2A.250605.031) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.7415.12 Mobile Safari/537.36'

describe('údaje o zariadení', () => {
  it('O6 neobsahujú obsah, názvy, mená, čísla účtu ani model telefónu, len vymenované údaje', async () => {
    const K = 'KANARIK'
    const s = await otvorNahradu({ oneskorenie: 0, nazovZariadenia: `${K} telefón` })
    if (s.stav !== 'pripravene') throw new Error(s.stav)
    const { jadro } = s
    await jadro.ucet.upravProfil({ meno: `${K} meno` })
    await jadro.rodina.premenuj(`${K} rodina`)
    const p = await jadro.sukromny!.poznamky.vytvor({ nazov: `${K} názov`, text: `${K} text` })
    ovladanieNahrady(jadro).nastavStav({ stav: 'offline', caka: 3, naposledy: 1_797_983_811_678 })
    const zla = Object.assign(new Error(`${K} v texte chyby`), { stack: `TypeError: ${K} v zásobníku\n    at f (https://x.example/assets/index-Dx3k_1.js:12:3456)` })
    const chyby = [zla, Object.assign(new Error(K), { kod: 'plne' }), { name: `${K} nie je slovo` }, `${K} text`, undefined, new Error(K, { cause: new DOMException(K, 'QuotaExceededError') })].map(popisChyby)
    const vstup = {
      verzia: '0.1.0', platforma: 'web', agent: ANDROID, dotyk: 5, vzhlad: overVzhlad({ jazyk: 'sk', rezim: 'noc', farba: 'pastel', pismo: 'vacsie', navyse: K }, 'sk'),
      sync: jadro.synchronizacia.stav.hodnota(), chyby,
    }
    expect(udajeOZariadeni(vstup, sk)).toBe(
      [
        'Verzia: 0.1.0 (web)',
        'Systém: Android 16, Chrome 158',
        'Jazyk: sk',
        'Vzhľad: pastel, noc, vacsie, bezne',
        'Odosielanie: offline, 3',
        'Posledné chyby: Error index-Dx3k_1.js:12:3456; plne; ine; ine; ine; Error/QuotaExceededError',
      ].join('\n'),
    )
    for (const t of [sk, cs, en, de, ru]) {
      const u = udajeOZariadeni(vstup, t)
      expect(u.split('\n')).toHaveLength(6)
      for (const zakazane of [K, 'SM-A546B', p.id, jadro.sukromny!.info.hodnota().id, jadro.ja(''), '7415', '1797983811678']) expect(u, zakazane).not.toContain(zakazane)
      // Zmestia sa aj s najdlhšími chybami.
      expect(udajeOZariadeni({ ...vstup, chyby: Array(5).fill(`TypeError/QuotaExceededError ${'x'.repeat(60)}.js:1234567:1234567`) }, t).length).toBeLessThanOrEqual(1_000)
    }
  })

  it('systém a prehliadač len s hlavnou verziou', () => {
    expect(systemAPrehliadac(ANDROID, 5)).toBe('Android 16, Chrome 158')
    expect(systemAPrehliadac('Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1', 5)).toBe('iPhone 18')
    expect(systemAPrehliadac('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36 Edg/158.0.0.0', 0)).toBe('Windows, Edge 158')
    expect(systemAPrehliadac('Mozilla/5.0 (X11; Linux x86_64; rv:148.0) Gecko/20100101 Firefox/148.0', 0)).toBe('Linux, Firefox 148')
    expect(systemAPrehliadac('', 0)).toBe('Web')
  })
})

it('odkazy od ľudí: podľa druhu, neprečítané hore, vybavené a nečitateľné zvlášť', () => {
  const o = (id: string, druh: OdkazOdCloveka['druh'], prislo: number, zmena: Partial<OdkazOdCloveka> = {}): OdkazOdCloveka => ({ id, prislo, ...(druh ? { druh, text: id } : {}), precitane: false, odpovedane: false, vybavene: false, ...zmena })
  const s = rozdel([o('a', 'chyba', 9, { precitane: true }), o('b', 'chyba', 1), o('c', 'chyba', 2), o('d', 'napad', 5), o('e', 'pochvala', 7, { vybavene: true, precitane: true }), o('f', undefined, 3)])
  expect(s.podlaDruhu.map((x) => [x.druh, x.odkazy.map((y) => y.id)])).toEqual([['napad', ['d']], ['chyba', ['c', 'b', 'a']]])
  expect(s.vybavene.map((x) => x.id)).toEqual(['e'])
  expect(s.necitatelne.map((x) => x.id)).toEqual(['f'])
})
