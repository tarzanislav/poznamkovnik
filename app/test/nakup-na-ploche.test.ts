// SPDX-License-Identifier: MPL-2.0
// Nákup na ploche telefónu s Androidom (0020): čo na ňom je a čo na ňom nikdy byť nesmie.
import type { Jadro, Polozka, Priestor, Zoznam } from '@poznamkovnik/jadro'
import { readFileSync } from 'node:fs'
import { describe, expect, it, vi } from 'vitest'
import { pockaj, simulovanyCas } from '../../packages/jadro/test/pomocky/cas'
import { polozky, rodina, rodinny } from '../../packages/jadro/test/pomocky/scenare'
import { type Zariadenie, zosynchronizovane } from '../../packages/jadro/test/pomocky/zariadenie'
import { casPlochy, obnovPlochu, obsahPlochy, prevezmiOdskrtnute, type VstupPlochy, zlozPlochu, zoznamNaPlochu } from '../src/lib/nakup-na-ploche'
import { plochaAndroid, type Volaj, vystupAndroid } from '../src/platforma/android-most'
import type { ObsahPlochy, OdskrtnuteNaPloche } from '../src/platforma/rozhranie'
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
    const podoba = expect.any(Number)
    expect(o).toEqual({
      nadpis: 'Nákup', kedy: '30. 12. 17:05', spolu: 2, veta: '', kam: 'nakupy/z1',
      veci: [{ id: 'Jablká', nazov: 'Jablká', mnozstvo: '', podoba, kupene: 'Kúpené: Jablká' }, { id: 'Mlieko', nazov: 'Mlieko', mnozstvo: '2 l', podoba, kupene: 'Kúpené: Mlieko, 2 l' }],
    })
  })
  it('poznámka sa na plochu nedostane, len to, že sa zmenila', () => {
    const s = (poznamka: string) => zlozPlochu(vstup([vec('Mlieko', { poznamka })]), slova)
    expect(JSON.stringify(s('bez laktózy'))).not.toContain('lakt')
    expect(s('bez laktózy').veci[0]!.podoba).not.toBe(s('polotučné').veci[0]!.podoba)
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
    expect(await obsahPlochy(jadro(moj, r, undefined, false), slova)).toMatchObject({ kedy: '30. 12. 17:05', veci: [{ id: 'Mlieko', nazov: 'Mlieko', mnozstvo: '' }] })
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
    const sNovinkou = obnovPlochu(pomaly(() => (veci[1] = vec('Chlieb'))), plocha, slova)
    await vi.advanceTimersByTimeAsync(20_000)
    await sNovinkou
    expect(kreslene).toEqual([1, 1, 1, 2])
    vi.useRealTimers()
  })
})

describe('odškrtnuté na ploche', () => {
  simulovanyCas()
  /** Telefón okolo skutočného jadra; rad drží tak ako Plocha.kt. */
  function telefon(z: Zariadenie) {
    const s = { obsah: undefined as ObsahPlochy | undefined, rad: [] as OdskrtnuteNaPloche[], padni: false }
    const plocha = {
      odskrtnute: async () => [...s.rad],
      ukaz: async (o: ObsahPlochy | undefined, prevzate: readonly string[] = []) => {
        if (s.padni) throw new Error('telefón proces ukončil')
        s.obsah = o
        s.rad = s.rad.filter((x) => !prevzate.includes(x.id))
      },
    }
    return {
      s,
      kresli: async () => plocha.ukaz(await pockaj(obsahPlochy(z.jadro, slova))),
      tukni: (nazov: string) => {
        const v = s.obsah!.veci.find((x) => x.nazov === nazov)!
        s.rad.push({ id: v.id, podoba: v.podoba, kam: s.obsah!.kam })
      },
      prevezmi: () => pockaj(prevezmiOdskrtnute(z.jadro, plocha, slova, true)),
    }
  }
  async function dvaja(...veci: readonly string[]) {
    const { a, b } = await rodina({ b: 'dospely' })
    const l = rodinny(a).zoznamy.predvoleny.hodnota()
    await pockaj(rodinny(a).zoznamy.pridajPolozky(l, veci.map((nazov) => ({ nazov }))))
    await zosynchronizovane(a, b)
    const t = telefon(a)
    await t.kresli()
    const kupene = async (z: Zariadenie) => (await polozky(rodinny(z), l)).filter((p) => p.odskrtnute).map((p) => p.nazov)
    const uprav = async (z: Zariadenie, nazov: string, praca: (id: string) => Promise<unknown>) => pockaj(praca((await polozky(rodinny(z), l)).find((p) => p.nazov === nazov)!.id))
    return { a, b, l, t, kupene, uprav }
  }

  it('odškrtne sa v zozname, dozvie sa to rodina a telefón na to zabudne', async () => {
    const { a, b, l, t, kupene } = await dvaja('Mlieko', 'Chlieb')
    t.tukni('Mlieko')
    expect(await t.prevezmi()).toBe(1)
    expect(t.s.rad).toEqual([])
    expect(t.s.obsah!.veci.map((v) => v.nazov)).toEqual(['Chlieb'])
    await zosynchronizovane(a, b)
    expect(await kupene(b)).toEqual(['Mlieko'])
    expect((await polozky(rodinny(b), l)).find((p) => p.odskrtnute)!.odskrtol).toBe(a.jadro.ja(rodinny(a).info.hodnota().id))
  })
  it('po páde medzi uložením a potvrdením sa zopakuje a nič nezmení', async () => {
    const { a, l, t, kupene } = await dvaja('Mlieko', 'Chlieb')
    t.tukni('Mlieko')
    t.s.padni = true
    await expect(t.prevezmi()).rejects.toThrow()
    expect([await kupene(a), t.s.rad.length]).toEqual([['Mlieko'], 1])
    const kedy = (await polozky(rodinny(a), l)).find((p) => p.odskrtnute)!.odskrtnute_kedy
    t.s.padni = false
    expect(await t.prevezmi()).toBe(1)
    expect([await kupene(a), t.s.rad.length]).toEqual([['Mlieko'], 0])
    expect((await polozky(rodinny(a), l)).find((p) => p.odskrtnute)!.odskrtnute_kedy).toBe(kedy)
  })
  it('čo medzitým niekto zmenil, zmazal alebo čo na zozname nikdy nebolo, sa neodškrtne; ostatné áno', async () => {
    const { a, b, l, t, kupene, uprav } = await dvaja('Mlieko', 'Chlieb', 'Vajcia', 'Maslo')
    for (const n of ['Mlieko', 'Chlieb', 'Vajcia', 'Maslo']) t.tukni(n)
    t.s.rad.push({ id: 'vymyslene', podoba: 1, kam: t.s.obsah!.kam }, { id: t.s.rad[0]!.id, podoba: t.s.rad[0]!.podoba, kam: 'nakupy/iny' })
    await uprav(b, 'Mlieko', (id) => rodinny(b).zoznamy.upravPolozku(l, id, { mnozstvo: '3', jednotka: 'l' }))
    await uprav(b, 'Chlieb', (id) => rodinny(b).zoznamy.upravPolozku(l, id, { poznamka: 'celozrnný' }))
    await uprav(b, 'Vajcia', (id) => rodinny(b).zoznamy.zmazPolozku(l, id))
    await zosynchronizovane(a, b)
    await t.prevezmi()
    expect(await kupene(a)).toEqual(['Maslo'])
    expect(t.s.rad).toEqual([])
    expect(t.s.obsah!.veci.map((v) => `${v.nazov} ${v.mnozstvo}`.trim()).sort()).toEqual(['Chlieb', 'Mlieko 3 l'])
  })
  it('riadok, ktorý zastupuje dvojníkov, platí za všetkých', async () => {
    const { a, l, t, kupene } = await dvaja('Mlieko')
    await pockaj(rodinny(a).zoznamy.pridajPolozky(l, [{ nazov: 'Mlieko' }]))
    await t.kresli()
    expect(t.s.obsah!.spolu).toBe(1)
    t.tukni('Mlieko')
    await t.prevezmi()
    expect(await kupene(a)).toEqual(['Mlieko', 'Mlieko'])
  })
  it('čo sa nedalo uložiť alebo prečítať, čaká ďalej a ostatné nezdrží', async () => {
    const { a, l, t, kupene } = await dvaja('Mlieko', 'Chlieb')
    t.tukni('Mlieko')
    t.tukni('Chlieb')
    const z = rodinny(a).zoznamy
    const prve = t.s.rad[0]!.id
    const odskrtni = vi.spyOn(z, 'odskrtni').mockImplementationOnce(() => Promise.reject(new Error('plné úložisko')))
    expect(await t.prevezmi()).toBe(1)
    expect([await kupene(a), t.s.rad.map((x) => x.id)]).toEqual([['Chlieb'], [prve]])
    odskrtni.mockRestore()
    const necitatelny = vi.spyOn(z, 'polozky').mockReturnValue(sledovane([]) as never)
    expect(await t.prevezmi()).toBe(0)
    expect(t.s.rad).toHaveLength(1)
    necitatelny.mockRestore()
    await t.prevezmi()
    expect([(await polozky(rodinny(a), l)).every((p) => p.odskrtnute), t.s.rad]).toEqual([true, []])
  })
})

describe('príkazy telefónu', () => {
  it('bez obsahu telefón uložené zmaže', async () => {
    const volania: unknown[] = []
    const { ukaz } = vystupAndroid((async (prikaz: string, a: unknown) => void volania.push([prikaz, a])) as Volaj)
    await ukaz(undefined)
    await ukaz({ nadpis: 'Nákup' } as ObsahPlochy)
    await ukaz({ nadpis: 'Nákup' } as ObsahPlochy, ['v1'])
    expect(volania).toEqual([['plocha_ukaz', { obsah: '', prevzate: [] }], ['plocha_ukaz', { obsah: '{"nadpis":"Nákup"}', prevzate: [] }], ['plocha_ukaz', { obsah: '{"nadpis":"Nákup"}', prevzate: ['v1'] }]])
  })
  it('kým človek ťuká, čaká sa toľko, koľko povie telefón; potom vydá všetko naraz', async () => {
    vi.useFakeTimers()
    const veci = [{ id: 'v1', podoba: 1, kam: 'nakupy/z1' }]
    const odpovede = [{ pockaj: 4000 }, { pockaj: 2500 }, { veci }]
    const volania: unknown[] = []
    const { odskrtnute } = vystupAndroid((async (prikaz: string, a: unknown) => (volania.push([prikaz, a]), odpovede[volania.length - 1])) as Volaj)
    const vysledok = odskrtnute(false)
    await vi.advanceTimersByTimeAsync(6499)
    expect(volania).toHaveLength(2)
    await vi.advanceTimersByTimeAsync(1)
    expect(await vysledok).toEqual(veci)
    expect(volania[2]).toEqual(['plocha_prevezmi', { hned: false }])
    vi.useRealTimers()
  })
  it('telefón sa dozvie, že sa skončilo, aj keď sa to nepodarilo; inak by aplikáciu nemohol uspať', async () => {
    const volania: string[] = []
    let zobud = () => {}
    const plocha = plochaAndroid((async (prikaz: string) => void volania.push(prikaz)) as Volaj, (prijemca) => ((zobud = prijemca), () => {}))
    plocha.priZobudeni(async () => { throw new Error('bez internetu') })
    zobud()
    await expect.poll(() => volania).toEqual(['pozadie_hotovo'])
  })
  it('kým sa pracuje pre ďalšie ťuknutie, telefón aplikáciu neuspí', async () => {
    const volania: string[] = []
    const prace: (() => void)[] = []
    let zobud = () => {}
    plochaAndroid((async (prikaz: string) => void volania.push(prikaz)) as Volaj, (prijemca) => ((zobud = prijemca), () => {})).priZobudeni(() => new Promise((s) => prace.push(s)))
    zobud()
    zobud()
    await new Promise((s) => setTimeout(s))
    // Druhá práca začne až po prvej, inak by obe prevzali a hlásili to isté.
    expect(prace).toHaveLength(1)
    prace[0]!()
    await expect.poll(() => prace.length).toBe(2)
    expect(volania).toEqual([])
    prace[1]!()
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
