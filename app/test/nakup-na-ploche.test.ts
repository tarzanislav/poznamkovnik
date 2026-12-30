// SPDX-License-Identifier: MPL-2.0
// Nákup na ploche telefónu s Androidom (0020): čo na ňom je a čo na ňom nikdy byť nesmie.
import type { Jadro, Polozka, Priestor, Zoznam } from '@poznamkovnik/jadro'
import { readFileSync } from 'node:fs'
import { describe, expect, it, vi } from 'vitest'
import { casPlochy, obnovPlochu, obsahPlochy, type VstupPlochy, zlozPlochu, zoznamNaPlochu } from '../src/lib/nakup-na-ploche'
import { plochaAndroid, ukazPlochu, type Volaj } from '../src/platforma/android-most'
import type { ObsahPlochy } from '../src/platforma/rozhranie'
import { cs } from '../src/texty/cs'
import { de } from '../src/texty/de'
import { en } from '../src/texty/en'
import { ru } from '../src/texty/ru'
import { sk, type Texty } from '../src/texty/sk'

const vec = (nazov: string, zvysok: Partial<Polozka> = {}): Polozka => ({ id: nazov, nazov, odskrtnute: false, pridal: 'mama', ...zvysok })
const slova = { t: sk, jazyk: 'sk', hodiny: '24' } as const
const KEDY = new Date(2026, 11, 30, 17, 5).getTime()
const vstup = (polozky: readonly Polozka[], zvysok: Partial<VstupPlochy> = {}): VstupPlochy => ({
  zoznam: { id: 'z1', nazov: '', triedenie: 'kategoria', priestor: 'p1' } as Zoznam, polozky, skryte: false, rodina: undefined, kedy: KEDY, ...zvysok,
})

describe('obsah plochy', () => {
  it('veci v poradí ako v aplikácii, kúpené nie, dvojníci raz', () => {
    const o = zlozPlochu(vstup([vec('Mlieko', { mnozstvo: '2', jednotka: 'l' }), vec('Jablká'), vec('Chlieb', { odskrtnute: true }), vec('Jablká', { id: 'j2' })]), slova)
    expect(o).toEqual({ nadpis: 'Nákup', kedy: '30. 12. 17:05', veci: [{ nazov: 'Jablká', mnozstvo: '' }, { nazov: 'Mlieko', mnozstvo: '2 l' }], spolu: 2, veta: '', kam: 'nakupy/z1' })
  })
  it('dlhý zoznam sa skráti, počet ostane pravdivý', () => {
    const o = zlozPlochu(vstup(Array.from({ length: 60 }, (_, i) => vec(`Vec ${i} ${'x'.repeat(200)}`))), slova)
    expect([o.veci.length, o.spolu]).toEqual([40, 60])
    expect(o.veci.every((v) => v.nazov.length <= 80)).toBe(true)
  })
  it('prázdny a celý kúpený zoznam to povedia vetou', () => {
    expect(zlozPlochu(vstup([]), slova)).toMatchObject({ veta: 'Zoznam je prázdny', veci: [], spolu: 0 })
    expect(zlozPlochu(vstup([vec('Chlieb', { odskrtnute: true })]), slova)).toMatchObject({ veta: 'Všetko je kúpené', veci: [], spolu: 0 })
  })
  it('kto nechce ukazovať, o čo ide, má na ploche len počet', () => {
    const o = zlozPlochu(vstup([vec('Tehotenský test'), vec('Mlieko')], { skryte: true }), slova)
    expect(o).toMatchObject({ veta: 'Ostávajú 2 veci', veci: [], spolu: 0 })
    expect(JSON.stringify(o)).not.toContain('Tehotenský')
  })
  it('deň aj čas v každom jazyku, bez overenia nič', () => {
    const text = (t: Texty, hodiny: '12' | '24' = '24') => casPlochy(KEDY, { t, hodiny }).replaceAll(/\s/g, ' ')
    expect([sk, cs, de, ru, en].map((t) => text(t))).toEqual(['30. 12. 17:05', '30. 12. 17:05', '30.12. 17:05', '30.12 17:05', '30 Dec 17:05'])
    expect(text(sk, '12')).toBe('30. 12. 5:05 PM')
    expect(zlozPlochu(vstup([], { kedy: undefined }), slova).kedy).toBe('')
  })
})

const sledovane = <T,>(v: T) => ({ hodnota: () => v, pripravene: async () => v })
function priestor(id: string, zoznamy: readonly Partial<Zoznam>[], predvoleny: string, polozky: Record<string, readonly Polozka[]> = {}): Priestor {
  return {
    info: sledovane({ id }),
    zoznamy: {
      predvoleny: sledovane(predvoleny),
      hlavicky: { vsetky: sledovane(zoznamy.map((z) => ({ okruh: 'vsetci', nazov: '', triedenie: 'kategoria', priestor: id, ...z }))) },
      polozky: (z: string) => sledovane(polozky[z] ?? []),
      pamat: sledovane(new Map()),
      obchody: { vsetky: sledovane([]) },
    },
  } as unknown as Priestor
}
function jadro(moj: Priestor, rodina?: Priestor, zvoleny?: { priestor: string; zoznam: string }, aktualne = true) {
  const priestory = rodina ? [moj, rodina] : [moj]
  return {
    sukromny: moj, rodina: { priestor: sledovane(rodina) }, priestory: sledovane(priestory),
    priestor: (id: string) => priestory.find((p) => p.info.hodnota().id === id),
    nastavenia: { ucet: sledovane({ predvoleny_zoznam: zvoleny, skryt_text_upozorneni: false }) },
    synchronizacia: { cerstvost: () => sledovane(aktualne ? { aktualne, caka: [] } : { aktualne, k: KEDY, caka: [] }), dotiahni: async () => aktualne },
  } as unknown as Jadro
}

describe('ktorý zoznam', () => {
  const moj = priestor('m', [{ id: 'moj' }], 'moj')
  const rodina = priestor('r', [{ id: 'spolocny' }, { id: 'darceky', okruh: 'dospeli' }, { id: 'drogeria' }], 'spolocny')
  const ktory = async (j: Jadro, zvoleny?: { priestor: string; zoznam: string }) => (await zoznamNaPlochu(j, zvoleny))?.zoznam.id
  it('bez rodiny môj, v rodine spoločný, inak ten z nastavení', async () => {
    expect(await ktory(jadro(moj))).toBe('moj')
    expect(await ktory(jadro(moj, rodina))).toBe('spolocny')
    expect(await ktory(jadro(moj, rodina), { priestor: 'r', zoznam: 'drogeria' })).toBe('drogeria')
  })
  it('len pre dospelých a zmazaný nikdy', async () => {
    expect(await ktory(jadro(moj, rodina), { priestor: 'r', zoznam: 'darceky' })).toBe('spolocny')
    expect(await ktory(jadro(moj, rodina), { priestor: 'r', zoznam: 'zmazany' })).toBe('spolocny')
    expect(await ktory(jadro(moj, priestor('r', [{ id: 'darceky', okruh: 'dospeli' }], 'darceky')))).toBeUndefined()
  })
  it('bez spojenia hovorí, z kedy zoznam je', async () => {
    const r = priestor('r', [{ id: 'spolocny' }], 'spolocny', { spolocny: [vec('Mlieko')] })
    expect(await obsahPlochy(jadro(moj, r, undefined, false), slova)).toMatchObject({ kedy: '30. 12. 17:05', veci: [{ nazov: 'Mlieko', mnozstvo: '' }] })
  })
  it('zobudenie kreslí raz; bez odpovede servera najprv to, čo v zariadení je, a len ak sa potom niečo zmenilo, znova', async () => {
    const kreslene: (number | undefined)[] = []
    const plocha = { ukaz: async (o: ObsahPlochy | undefined) => void kreslene.push(o?.spolu) }
    const veci = [vec('Mlieko')]
    const r = priestor('r', [{ id: 'spolocny' }], 'spolocny', { spolocny: veci })
    expect(await obnovPlochu(jadro(moj, r), plocha, slova)).toBe(2)
    expect(kreslene).toEqual([1])

    vi.useFakeTimers()
    const pomaly = (potom: () => void) => {
      const j = jadro(moj, r, undefined, false)
      Object.assign(j.synchronizacia, { dotiahni: () => new Promise((s) => setTimeout(() => (potom(), s(false)), 20_000)) })
      return j
    }
    const bezNovinky = obnovPlochu(pomaly(() => {}), plocha, slova)
    await vi.advanceTimersByTimeAsync(20_000)
    expect([await bezNovinky, ...kreslene]).toEqual([0, 1, 1])
    const sNovinkou = obnovPlochu(pomaly(() => veci.push(vec('Chlieb', { id: 'c' }))), plocha, slova)
    await vi.advanceTimersByTimeAsync(20_000)
    await sNovinkou
    expect(kreslene).toEqual([1, 1, 1, 2])
    vi.useRealTimers()
  })
})

describe('príkazy telefónu', () => {
  it('bez obsahu telefón uložené zmaže', async () => {
    const volania: unknown[] = []
    const ukaz = ukazPlochu((async (prikaz: string, a: unknown) => void volania.push([prikaz, a])) as Volaj)
    await ukaz(undefined)
    await ukaz({ nadpis: 'Nákup' } as ObsahPlochy)
    expect(volania).toEqual([['plocha_ukaz', { obsah: '' }], ['plocha_ukaz', { obsah: '{"nadpis":"Nákup"}' }]])
  })
  it('telefón sa dozvie, že sa skončilo, aj keď sa to nepodarilo; inak by aplikáciu nemohol uspať', async () => {
    const volania: string[] = []
    let zobud = () => {}
    const plocha = plochaAndroid((async (prikaz: string) => void volania.push(prikaz)) as Volaj, (prijemca) => ((zobud = prijemca), () => {}))
    plocha.priZobudeni(async () => { throw new Error('bez internetu') })
    zobud()
    await expect.poll(() => volania).toEqual(['pozadie_hotovo'])
  })
  it('názov v ponuke okienok je rovnaký ako v aplikácii', () => {
    for (const [priecinok, t] of [['values', en], ['values-sk', sk], ['values-cs', cs], ['values-de', de], ['values-ru', ru]] as const) {
      const xml = readFileSync(new URL(`../../src-tauri/gen/android/app/src/main/res/${priecinok}/strings.xml`, import.meta.url), 'utf8')
      expect(/name="plocha_nazov">([^<]*)</.exec(xml)?.[1], priecinok).toBe(t.nakupy.predvolenyNazov)
    }
  })
  it('zamknutá obrazovka zoznam neukáže', () => {
    const xml = (kde: string) => readFileSync(new URL(`../../src-tauri/gen/android/app/src/main/res/${kde}/plocha_nakup.xml`, import.meta.url), 'utf8')
    expect(xml('xml-v36')).toContain('widgetCategory="home_screen|not_keyguard"')
    const bezna = xml('xml')
    expect(bezna).toContain('widgetCategory="home_screen"')
    const bezRozdielu = (s: string) => s.replace(/<!--.*?-->/, '').replace('|not_keyguard', '')
    expect(bezRozdielu(xml('xml-v36'))).toBe(bezRozdielu(bezna))
  })
})
