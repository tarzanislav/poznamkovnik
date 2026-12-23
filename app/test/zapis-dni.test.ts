// SPDX-License-Identifier: MPL-2.0
// Zápis človeka, výročia a darčeka jedným riadkom v piatich jazykoch. Je streda 23. 12. 2026. Mená sú vymyslené.
import { describe, expect, it } from 'vitest'
import { rozpoznajDarcek, rozpoznajRiadok } from '../src/moduly/dni/rozpoznaj'
import type { Jazyk } from '../src/texty/jazyky'

const MENA = new Set(['Katka', 'katka', 'Peter', 'Eva', 'Anna', 'Mária', 'Honza', 'Jana'])
/** „meno|priezvisko|vzťah|narodeniny|rok|meniny“, pri dni „druh: názov|deň|rok“; prázdne na konci sa vynechajú. */
function v(text: string, jazyk: Jazyk = 'sk', mesiacPrvy = false): string {
  const r = rozpoznajRiadok(text, { jazyk, dnes: new Date(2026, 11, 23), mesiacPrvy, jeMeno: (m) => MENA.has(m) })
  const casti = r.co === 'den' ? [`${r.druh}: ${r.nazov}`, r.den, r.rok] : [r.meno, r.priezvisko, r.vztah, r.narodeniny, r.rok, r.meniny]
  return casti.map((x) => x ?? '').join('|').replace(/\|+$/, '')
}

describe('človek jedným riadkom', () => {
  it.each([
    ['Katka, sestra, 12. 3. 1985', 'Katka||sestra|03-12|1985'],
    ['Katka sestra 12.3.1985', 'Katka||sestra|03-12|1985'],
    ['sestra Katka 12. 3.', 'Katka||sestra|03-12'],
    ['12. 3. 1985 Katka, sestra', 'Katka||sestra|03-12|1985'],
    ['Katka 12.3.85', 'Katka|||03-12|1985'],
    ['Katka 12. 3. 12', 'Katka|||03-12|2012'],
    ['Katka 12. marca 1985', 'Katka|||03-12|1985'],
    ['katka nar. 1985-03-12', 'Katka|||03-12|1985'],
    ['Katka (sestra) 12/3/1985', 'Katka||sestra|03-12|1985'],
    ['Katka – kolegyňa z práce – 5. 11.', 'Katka||kolegyňa z práce|11-05'],
    ['Eva kolegyňa z práce', 'Eva||kolegyňa z práce'],
    ['Katka Nováková, sestra, 12. 3. 1985', 'Katka|Nováková|sestra|03-12|1985'],
    ['katka nováková 12. 3.', 'Katka|Nováková||03-12'],
    ['Anna Mária 1. 1.', 'Anna Mária|||01-01'],
    ['teta Eva 24. 12. 1950', 'Teta Eva|||12-24|1950'],
    ['stará mama 5. 1. 1937', 'Stará mama|||01-05|1937'],
    ['mama 5. 5.', 'Mama|||05-05'],
    ['Peter 29. 2. 2000', 'Peter|||02-29|2000'],
    ['Peter má narodeniny 1. 7.', 'Peter|||07-01'],
    ['Eva meniny 24. 12.', 'Eva|||||12-24'],
    ['Katka', 'Katka'],
    ['Katka, 1985', 'Katka||||1985'],
    // Čo nie je dátum, z textu nezmizne.
    ['Katka 31. 2.', 'Katka 31. 2.'],
    ['Katka, byt 12', 'Katka||byt 12'],
    ['12. 3. 1985', '|||03-12|1985'],
  ])('%s', (text, ma) => expect(v(text)).toBe(ma))

  it.each([
    ['Výročie svadby 14. 6. 2001', 'vyrocie: Výročie svadby|06-14|2001'],
    ['svadba Katky a Petra, 14. 6.', 'vyrocie: Svadba Katky a Petra|06-14'],
    ['Stará mama zomrela 3. 11. 2010', 'pamiatka: Stará mama|11-03|2010'],
    ['spomienka na dedka 3. 11.', 'pamiatka: Spomienka na dedka|11-03'],
    ['výročie svadby', 'vyrocie: Výročie svadby'],
  ])('deň bez človeka: %s', (text, ma) => expect(v(text)).toBe(ma))

  it.each([
    ['cs', 'Honza, bratr, 1. září 1990', 'Honza||bratr|09-01|1990'],
    ['cs', 'Honza svátek 24. 6.', 'Honza|||||06-24'],
    ['cs', 'výročí svatby 14. 6. 2001', 'vyrocie: Výročí svatby|06-14|2001'],
    ['en', 'Kate, sister, 12 March 1985', 'Kate||sister|03-12|1985'],
    ['en', 'Kate, March 12th, 1985', 'Kate|||03-12|1985'],
    ['en', 'Uncle Bob 3/12', 'Uncle Bob|||12-03'],
    ['en', 'wedding anniversary 14 June 2001', 'vyrocie: Wedding anniversary|06-14|2001'],
    ['de', 'Katja, Schwester, 12. März 1985', 'Katja||Schwester|03-12|1985'],
    ['de', 'Oma gestorben 3. 11. 2010', 'pamiatka: Oma|11-03|2010'],
    ['ru', 'Катя, сестра, 12 марта 1985', 'Катя||сестра|03-12|1985'],
    ['ru', 'годовщина свадьбы 14. 6. 2001', 'vyrocie: Годовщина свадьбы|06-14|2001'],
  ] as const)('%s: %s', (jazyk, text, ma) => expect(v(text, jazyk)).toBe(ma))

  it('v Spojených štátoch je prvý mesiac; keď taký deň nie je, platí naopak', () => {
    expect([v('Kate 3/12/1985', 'en', true), v('Kate 3/12/1985', 'en'), v('Kate 13/3', 'en', true)]).toEqual(['Kate|||03-12|1985', 'Kate|||12-03|1985', 'Kate|||03-13'])
  })
  it('rok z budúcnosti sa nevezme', () => {
    expect(v('Katka 12. 3. 2031')).not.toContain('2031|')
  })
})

describe('darček jedným riadkom', () => {
  it.each([
    ['teplé papuče 25 €', { nazov: 'Teplé papuče', cena: 2500, mena: 'EUR' }],
    ['teplé papuče, veľkosť 38, 24,90 eur', { nazov: 'Teplé papuče, veľkosť 38', cena: 2490, mena: 'EUR' }],
    ['warm slippers €25', { nazov: 'Warm slippers', cena: 2500, mena: 'EUR' }],
    ['papuče 1 200 Kč', { nazov: 'Papuče', cena: 120_000, mena: 'CZK' }],
    ['тапочки 600 крон', { nazov: 'Тапочки', cena: 60_000, mena: 'CZK' }],
    ['kniha 1984', { nazov: 'Kniha 1984' }],
    ['25 €', { nazov: '25 €' }],
  ])('%s', (text, ma) => expect(rozpoznajDarcek(text)).toEqual(ma))
})
