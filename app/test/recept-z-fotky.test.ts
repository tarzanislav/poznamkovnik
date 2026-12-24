// SPDX-License-Identifier: MPL-2.0
import { statSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { navody } from '../src/moduly/recepty/fotka/navod'
import { akoPgm, naruby, naSedu, vyrovnajSvetlo } from '../src/moduly/recepty/fotka/obraz'
import { opravText, riadkyZTabulky } from '../src/moduly/recepty/fotka/oprav'
import { rozoberSurovinu } from '../src/moduly/recepty/suroviny'
import { rozdelText } from '../src/moduly/recepty/text-receptu'

/** Riadok pred postupom, kde býva množstvo. */
const surovina = (r: string) => opravText(['Suroviny:', r, 'Postup:', 'Všetko zmiešame.']).split('\n')[1]
const krok = (...r: string[]) => opravText(['Postup:', ...r]).split('\n').slice(1)

describe('oprava množstiev', () => {
  it.each([
    // Naozaj prečítané z vyrobených fotiek.
    ['1] vody', '1 l vody'],
    ['11 vody', '1 l vody'],
    ['31vody', '3 l vody'],
    ['1.51 vody', '1.5 l vody'],
    ['1,5 |vody', '1,5 l vody'],
    ['1 | vývaru', '1 l vývaru'],
    ['1] kg švestek', '1 kg švestek'],
    ['l vejce', '1 vejce'],
    ['| cibuľa', '1 cibuľa'],
    ['S strúčikov cesnaku', '5 strúčikov cesnaku'],
    ['200 mi smotany', '200 ml smotany'],
    ['150.9 práškového cukru', '150 g práškového cukru'],
    ['2 Ižičky soli', '2 lžičky soli'],
    ['14 lžičky mletého pepře', '¼ lžičky mletého pepře'],
    // Zvyčajné zámeny znakov.
    ['5OO g múky', '500 g múky'],
    ['l00 g cukru', '100 g cukru'],
    ['1O dkg masla', '10 dkg masla'],
    ['S0 g masla', '50 g masla'],
    ['l/2 lyžičky soli', '1/2 lyžičky soli'],
    ['12 lyžičky soli', '½ lyžičky soli'],
    ['2 lyz. oleja', '2 lyž. oleja'],
    ['3 PI oleja', '3 PL oleja'],
    ['2 k9 zemiakov', '2 kg zemiakov'],
    ['e 500 g múky', '500 g múky'],
    ['+1,5 | vody', '1,5 l vody'],
    ['* | kg zemiakov', '1 kg zemiakov'],
    ['e | vajce', '1 vajce'],
    ['= 2 cibule', '2 cibule'],
    ['»« 1 lyžička rasce', '1 lyžička rasce'],
    ['e« 1 lyžica hladkej múky', '1 lyžica hladkej múky'],
    ['= soľ', 'soľ'],
    ['» štipka soli', 'štipka soli'],
  ])('„%s“ → „%s“', (precitane, spravne) => expect(surovina(precitane)).toBe(spravne))

  it.each(['% lyžičky mletej rasce', '16 lyžičky mletej rasce', '/2 lyžičky soli', '/ lyžičky soli', '1% lžičky kmínu', '“PL octu'])('kde sa množstvo určiť nedá, ostane otáznik a nie vymyslené číslo: „%s“', (precitane) => {
    const v = surovina(precitane)!
    expect(v).toMatch(/^\? /)
    expect(rozoberSurovinu(v)?.mnozstvo).toBeUndefined()
  })

  it.each(['500 g múky', '1/2 lyžičky korenia', '1½ hrnčeka mlieka', '2 lyžičky soli', '12 lyžičiek cukru', '14 vajec', '100% džús', '3 l vody', '250 ml vody', '10 sušených sliviek', 'soľ podľa chuti', '19 g droždia', '1 kg múky', '2 – 3 strúčiky cesnaku', 'S cukrom vyšľahaný sneh', '(na posypanie) mak', 'l vody'])(
    'čo je dobre, sa nemení: „%s“', (r) => expect(surovina(r)).toBe(r))

  it('skratku lyž. rozbor pozná', () => {
    expect(rozoberSurovinu('2 lyž. oleja')).toMatchObject({ nazov: 'oleja', mnozstvo: '2', jednotka: 'lyzica' })
    expect(rozoberSurovinu('5 lyžíc oleja')).toMatchObject({ mnozstvo: '5', jednotka: 'lyzica' })
  })
})

describe('oprava postupu', () => {
  it.each([
    ['Pečieme 30 minút pri 180 "C.', 'Pečieme 30 minút pri 180 °C.'],
    ['Pečeme 35 minut při 175 C.', 'Pečeme 35 minut při 175 °C.'],
    ['Pečieme pri 180 “Č a sledujeme.', 'Pečieme pri 180 °C a sledujeme.'],
    ['Varíme 2O minút v 1 l vody.', 'Varíme 20 minút v 1 l vody.'],
  ])('„%s“', (precitane, spravne) => expect(krok(precitane)).toEqual([spravne]))

  it('veta zalomená na strane sa spojí, aj so slovom rozdeleným na konci riadku', () => {
    expect(krok('Pridáme mäso a sprudka ho ope-', 'čieme z oboch', 'strán.', 'Podlejeme vodou.')).toEqual(['Pridáme mäso a sprudka ho opečieme z oboch strán.', 'Podlejeme vodou.'])
  })
  it('bez nadpisu postupu sa spoja len vety, nie suroviny', () => {
    const v = opravText(['Lokše', '500 g zemiakov', 'soľ podľa chuti', 'masť na potretie', 'Zemiaky uvaríme v šupke, ošúpeme a za', 'tepla ich popučíme.'])
    expect(v.split('\n')).toEqual(['Lokše', '500 g zemiakov', 'soľ podľa chuti', 'masť na potretie', 'Zemiaky uvaríme v šupke, ošúpeme a za tepla ich popučíme.'])
  })
  it('surovina zalomená v úzkom stĺpci ostane jedna', () => {
    expect(opravText(['Suroviny:', '500 g hladkej múky (alebo', 'chlebovej)', '30 g masla na', 'vymazanie', 'soľ']).split('\n')).toEqual(['Suroviny:', '500 g hladkej múky (alebo chlebovej)', '30 g masla na vymazanie', 'soľ'])
  })
  it('číslo strany hore ani dolu nie je krok', () => {
    expect(opravText(['126', 'Guláš', 'Postup:', 'Varíme.', '- 226 -'])).toBe('Guláš\n\nPostup:\nVaríme.')
  })
})

describe('tabuľka rozpoznania', () => {
  const riadok = (n: number, [x, y, w, h]: number[], ...slova: string[]) => [`4\t1\t1\t1\t${n}\t0\t${x}\t${y}\t${w}\t${h}\t-1\t`, ...slova.map((s, i) => `5\t1\t1\t1\t${n}\t${i + 1}\t${x}\t${y}\t9\t${h}\t90\t${s}`)]
  it('kraj papiera a vzor stola nie sú text, malé číslo áno', () => {
    const t = ['1\t1\t0\t0\t0\t0\t0\t0\t1800\t2400\t-1\t', ...riadok(1, [118, 152, 8, 130], 'až', 'ši'), ...riadok(2, [250, 230, 800, 76], 'Makový', 'koláč'), ...riadok(3, [94, 112, 35, 2172], ' '), ...riadok(4, [250, 400, 500, 38], '5', 'vajec'), ...riadok(5, [250, 500, 12, 30], '1'), ...riadok(6, [250, 540, 400, 38], '100', 'g', 'masla')].join('\n')
    expect(riadkyZTabulky(t)).toEqual(['Makový koláč', '5 vajec', '1', '100 g masla'])
  })
  it('názov nad dvoma stĺpcami je prvý, aj keď sa prečítal až po surovinách', () => {
    const t = [...riadok(1, [250, 330, 200, 36], '4', 'porcie'), ...riadok(2, [250, 430, 200, 36], '2', 'vajcia'), ...riadok(3, [250, 230, 900, 64], 'Palacinky'), ...riadok(4, [700, 430, 500, 36], 'Postup:')].join('\n')
    expect(riadkyZTabulky(t)).toEqual(['Palacinky', '4 porcie', '2 vajcia', 'Postup:'])
  })
  it('prázdna fotka nedá nič', () => expect(opravText(riadkyZTabulky('1\t1\t0\t0\t0\t0\t0\t0\t10\t10\t-1\t'))).toBe(''))
})

it('opravený text sa rozdelí na recept ako skopírovaný', () => {
  const r = rozdelText(opravText(['Zelňačka', '6 porcí', 'Ingredience:', '500 g kysaného zelí', '1.51 vody', '% lžičky kmínu', 'Postup:', 'Zelí vaříme 20 minut v osolené', 'vodě.', 'Zjemníme smetanou.', '48']))
  expect(r).toEqual({ nazov: 'Zelňačka', porcie: 6, suroviny: ['500 g kysaného zelí', '1.5 l vody', '? lžičky kmínu'], kroky: ['Zelí vaříme 20 minut v osolené vodě.', 'Zjemníme smetanou.'] })
})

describe('obraz', () => {
  it('papier v tieni aj na svetle vyjde rovnako biely a písmo ostane tmavé', () => {
    const [s, v] = [400, 200]
    // Vľavo svetlo 230, vpravo tieň 90; každý desiaty stĺpec je písmo s tretinovou svetlosťou.
    const seda = Uint8Array.from({ length: s * v }, (_, i) => Math.round((i % s < s / 2 ? 230 : 90) * (i % 10 === 0 ? 0.3 : 1)))
    const rovna = vyrovnajSvetlo(seda, s, v)
    const [svetlo, tien] = [rovna[100 * s + 45]!, rovna[100 * s + 355]!]
    expect(svetlo).toBeGreaterThan(245)
    expect(tien).toBeGreaterThan(245)
    expect(rovna[100 * s + 40]).toBeLessThan(90)
    expect(rovna[100 * s + 350]).toBeLessThan(90)
  })
  it('malý aj jednofarebný obraz prejde', () => {
    expect([...vyrovnajSvetlo(Uint8Array.of(7, 7, 7), 3, 1)]).toHaveLength(3)
    expect(new Set(vyrovnajSvetlo(new Uint8Array(100), 10, 10))).toEqual(new Set([0]))
  })
  it('sivá, otočenie a hlavička súboru', () => {
    expect([...naSedu(Uint8ClampedArray.of(255, 255, 255, 255, 0, 0, 0, 255), 2)]).toEqual([255, 0])
    expect([...naruby(Uint8Array.of(1, 2, 3))]).toEqual([3, 2, 1])
    const pgm = akoPgm(Uint8Array.of(9, 8), 2, 1)
    expect(new TextDecoder().decode(pgm.slice(0, -2))).toBe('P5\n2 1\n255\n')
    expect([...pgm.slice(-2)]).toEqual([9, 8])
  })
})

it('návod je pre toto zariadenie; kde nie je jasné, sú všetky tri', () => {
  expect(navody('Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X)', 5)).toEqual(['iphone'])
  expect(navody('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 5)).toEqual(['iphone'])
  expect(navody('Mozilla/5.0 (Linux; Android 16) Chrome/158', 5)).toEqual(['android'])
  expect(navody('Mozilla/5.0 (Windows NT 10.0; Win64; x64)', 0)).toEqual(['windows'])
  expect(navody('Mozilla/5.0 (X11; Linux x86_64)', 0)).toEqual(['iphone', 'android', 'windows'])
})

it('priebeh sťahovania počíta so skutočnou veľkosťou súborov', async () => {
  const { BAJTOV } = await import('../src/moduly/recepty/fotka/velkost')
  const m = new URL('../node_modules/', import.meta.url)
  const subory = ['tesseract.js-core/tesseract-core-simd-lstm.wasm', '@tesseract.js-data/slk/4.0.0_best_int/slk.traineddata.gz', '@tesseract.js-data/ces/4.0.0_best_int/ces.traineddata.gz']
  expect(subory.reduce((n, s) => n + statSync(new URL(s, m)).size, 0)).toBe(BAJTOV)
})
