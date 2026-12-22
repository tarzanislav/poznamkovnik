// SPDX-License-Identifier: MPL-2.0
import { describe, expect, test } from 'vitest'
import { holyText, presnaZhoda, slovaTextu, uryvokOkolo, zhodaKorena } from '../src/hladany-text'
import type { VysledokHladania } from '../src'
import { rozbalZip } from '../src/zip'
import { pockaj, posun, simulovanyCas } from './pomocky/cas'
import { sukromny } from './pomocky/scenare'
import { ServerVPamati } from './pomocky/server'
import { Zariadenie } from './pomocky/zariadenie'

simulovanyCas()

/** Kúsky pôvodného textu, ktoré by obrazovka zvýraznila. */
function zvyraznene(cely: string, dotaz: string): string[] {
  const holy = holyText(cely)
  const miesta = slovaTextu(dotaz).map((s) => presnaZhoda(holy, s) ?? zhodaKorena(holy, s))
  if (miesta.some((m) => m === undefined)) return []
  const { uryvok, zhody } = uryvokOkolo(cely, miesta.filter((m) => m !== undefined))
  return zhody.map(([od, d]) => uryvok.slice(od, od + d))
}

describe('text na hľadanie', () => {
  test.each([
    ['Žiarovka do kuchyne', 'ziarovka', 'Žiarovka'],
    ['Příliš žluťoučký kůň', 'kun', 'kůň'],
    ['ľúbiť, vŕba, ô', 'vrba', 'vŕba'],
    // Nemčina: ß a ss sú to isté oboma smermi, prehlásky netreba písať.
    ['Neue Straße 5', 'strasse', 'Straße'],
    ['Neue Strasse 5', 'straße', 'Strasse'],
    ['GROẞE Tüte', 'grosse', 'GROẞE'],
    ['Straße', 'stras', 'Straß'],
    ['Käse, Öl, Übung', 'ol', 'Öl'],
    ['Käse, Öl, Übung', 'Kase', 'Käse'],
    // Ruština: ё = е oboma smermi.
    ['Ёлка и мёд', 'елка', 'Ёлка'],
    ['Елка и мед', 'мёд', 'мед'],
    ['купить молоко', 'мол', 'мол'],
    ['МОЙ ДОМ', 'мой', 'МОЙ'],
  ])('%s: „%s“ nájde „%s“', (cely, dotaz, kusok) => {
    expect(zvyraznene(cely, dotaz)).toEqual([kusok])
    // Rovnaký text so znamienkami zapísanými zvlášť (iPhone, niektoré klávesnice).
    expect(zvyraznene(cely.normalize('NFD'), dotaz.normalize('NFD')).map((x) => x.normalize('NFC'))).toEqual([kusok])
  })
  test.each([
    ['мои вещи', 'мой'],
    ['мой дом', 'мои'],
    ['йод', 'иод'],
    ['Straße', 'strabe'],
  ])('%s: „%s“ sa nenájde', (cely, dotaz) => expect(zvyraznene(cely, dotaz)).toEqual([]))

  test('pozície sedia aj za znakmi, ktoré menia dĺžku', () => {
    expect(zvyraznene('ß ẞ ё й 👩‍👩‍👧 e\u0301 a\u0308 cieľ', 'ciel')).toEqual(['cieľ'])
    expect(zvyraznene(`${'ß'.repeat(100)} žena`, 'zena')).toEqual(['žena'])
  })
})

async function sPoznamkami(kolko: number): Promise<Zariadenie> {
  const s = new ServerVPamati()
  s.offline.add('A')
  const a = new Zariadenie('A', s)
  await a.novyUcet()
  const p = sukromny(a).poznamky
  for (let i = 0; i < kolko; i++) await pockaj(p.vytvor({ nazov: i === 3 ? 'Ihla v názve' : `Kopa ${i}`, text: `${'seno '.repeat(60)}${i % 10 === 7 ? 'ihla' : 'slama'}` })).then(() => posun(10, 10))
  await pockaj(a.jadro.zatvor())
  await a.znova()
  return a
}

describe('prvé hľadanie po otvorení', () => {
  test('názvy ukáže hneď, texty dočíta a povie, ako ďaleko je', async () => {
    const a = await sPoznamkami(30)
    const stavy: { vysledky: readonly VysledokHladania[]; hotove: number; spolu: number }[] = []
    const hlada = a.jadro.hladanie.hladaj('ihla', { druhy: ['poznamka'] }, { priebezne: (x) => stavy.push(x) })
    // Prvé výsledky sú tu ešte skôr, než sa prečítal prvý dokument.
    expect(stavy).toHaveLength(1)
    expect(stavy[0]!.vysledky.map((x) => x.nazov)).toEqual(['Ihla v názve'])
    expect(stavy[0]).toMatchObject({ hotove: 0, spolu: 30 })
    const v = await pockaj(hlada)
    expect(v.map((x) => x.nazov)).toEqual(['Ihla v názve', 'Kopa 27', 'Kopa 17', 'Kopa 7'])
    for (const x of v) expect(x.uryvok.slice(x.zhody[0]![0], x.zhody[0]![0] + x.zhody[0]![1]).toLowerCase()).toBe('ihla')
    // Druhé hľadanie už nič nečíta.
    stavy.length = 0
    expect((await pockaj(a.jadro.hladanie.hladaj('slama', { druhy: ['poznamka'], najviac: 100 }, { priebezne: (x) => stavy.push(x) }))).length).toBe(27)
    expect(stavy).toEqual([])
  })

  test('zrušené hľadanie prestane čítať', async () => {
    const a = await sPoznamkami(30)
    const zrus = new AbortController()
    const cita: string[] = []
    const { spravca } = a.jadro
    const pouzi = spravca.pouzi.bind(spravca)
    spravca.pouzi = (kam, f) => (cita.push(kam.dok), pouzi(kam, f))
    const hlada = a.jadro.hladanie.hladaj('ihla', {}, { signal: zrus.signal })
    zrus.abort()
    await expect(pockaj(hlada)).rejects.toMatchObject({ kod: 'zrusene' })
    expect(cita.length).toBeLessThan(10)
    await expect(pockaj(a.jadro.hladanie.hladaj('ihla', {}, { signal: zrus.signal }))).rejects.toMatchObject({ kod: 'zrusene' })
  })

  test('príprava vopred: dá sa zastaviť, a po nej prvé hľadanie nič nečíta', async () => {
    const a = await sPoznamkami(12)
    let este = 5
    await pockaj(a.jadro.hladanie.priprav(async () => este-- > 0))
    const stavy: number[] = []
    const priebezne = ({ hotove }: { hotove: number }): void => void stavy.push(hotove)
    const zrus = new AbortController()
    const h = a.jadro.hladanie.hladaj('ihla', {}, { priebezne, signal: zrus.signal })
    expect(stavy[0]).toBe(5)
    zrus.abort()
    await expect(pockaj(h)).rejects.toMatchObject({ kod: 'zrusene' })
    await pockaj(a.jadro.hladanie.priprav(async () => true))
    stavy.length = 0
    expect((await pockaj(a.jadro.hladanie.hladaj('ihla', {}, { priebezne }))).map((x) => x.nazov)).toEqual(['Ihla v názve', 'Kopa 7'])
    expect(stavy).toEqual([])
    // Zmena poznámky pripravený text zahodí.
    const p = sukromny(a).poznamky
    const id = (await pockaj(p.hlavicky.pripravene())).find((x) => x.nazov === 'Kopa 1')!.id
    await pockaj(p.dopln(id, 'ihla na konci', 'koniec'))
    expect((await pockaj(a.jadro.hladanie.hladaj('konci'))).map((x) => x.id)).toEqual([id])
  })
})

test('export má priečinky v jazyku aplikácie a dovoz sa nimi neriadi', async () => {
  const a = new Zariadenie('A', new ServerVPamati())
  a.vypniSiet()
  await a.novyUcet()
  const p = sukromny(a)
  const f = await pockaj(p.poznamky.vytvor({ nazov: 'Рецепт', text: 'мёд' }))
  await pockaj(p.poznamky.vytvor({}))
  await pockaj(a.jadro.prilohy.uloz(new Blob([Uint8Array.of(0xff, 0xd8, 1, 2)], { type: 'image/jpeg' }), new Blob([]), { priestor: p.kontext.id, druh: 'poznamka', id: f.id }))
  await pockaj(p.zoznamy.pridajPolozky(p.zoznamy.predvoleny.hodnota(), [{ nazov: 'хлеб' }]))
  const mena = async (z: Blob): Promise<string[]> => (await rozbalZip(z)).map((x) => x.nazov.replace(/^(prilohy\/).+/u, '$1*')).sort()

  const ru = await pockaj(a.jadro.zaloha.exportuj({ nazvy: { poznamky: 'Заметки', zoznamy: 'Покупки', moje: 'Мои', rodina: 'Семья', nakup: 'Покупки', bezNazvu: 'Без названия' } }))
  expect(await mena(ru)).toEqual(['poznamkovnik.json', 'prilohy/*', 'Заметки/Мои/Без названия.md', 'Заметки/Мои/Рецепт.md', 'Покупки/Мои/Покупки.md'].sort())
  // Bez parametra ostáva všetko ako doteraz; takto vyzerajú aj staršie súbory.
  const stary = await pockaj(a.jadro.zaloha.exportuj())
  expect(await mena(stary)).toEqual(['poznamkovnik.json', 'poznamky/Moje/Bez názvu.md', 'poznamky/Moje/Рецепт.md', 'prilohy/*', 'zoznamy/Moje/Nákup.md'].sort())
  // Nepoužiteľný preklad súbor nepokazí.
  expect(await mena(await pockaj(a.jadro.zaloha.exportuj({ nazvy: { poznamky: 'Prilohy', moje: '???', bezNazvu: '' } })))).toEqual(await mena(stary))

  for (const zip of [ru, stary]) {
    const b = new Zariadenie('B', new ServerVPamati())
    b.vypniSiet()
    await b.novyUcet()
    const v = await pockaj(b.jadro.zaloha.importuj(zip))
    expect(v.chyby).toEqual([])
    const dovezene = await pockaj(sukromny(b).poznamky.hlavicky.pripravene())
    expect(dovezene.map((x) => x.nazov).sort()).toEqual(['', 'Рецепт'])
    expect(dovezene.find((x) => x.nazov === 'Рецепт')!.prilohy).toHaveLength(1)
    await pockaj(b.jadro.zatvor())
  }
})
