// SPDX-License-Identifier: MPL-2.0
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { NovaVerzia } from '../platforma/rozhranie'
import { Aktualizacia, DLHO, ODSTUP, smieSamocinne, zapisSamocinne } from './aktualizacia'

const pamatOkna = () => {
  const m = new Map<string, string>()
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }
}

function priprava(navyse: { robi?: string; ineOkna?: string; uloz?: () => Promise<boolean>; prejdi?: () => Promise<void>; pamat?: ReturnType<typeof pamatOkna> } = {}) {
  const s = { robi: navyse.robi, ineOkna: navyse.ineOkna, dotyk: -Infinity }
  const kroky: string[] = []
  let nova!: (n: NovaVerzia) => void
  let pozadie!: (v: boolean) => void
  const a = new Aktualizacia({
    platforma: {
      priNovejVerzii: (f) => ((nova = f), () => {}),
      priPozadi: (f) => ((pozadie = f), () => {}),
      prejdiNaNovuVerziu: async () => (kroky.push('prejdi'), navyse.prejdi?.()),
    },
    teraz: () => Date.now(),
    pamat: navyse.pamat ?? pamatOkna(),
    coRobi: () => s.robi,
    smiePonuknut: () => s.robi === undefined,
    coRobiaIneOkna: async () => s.ineOkna,
    dotyk: () => s.dotyk,
    uloz: async () => (kroky.push('uloz'), (await navyse.uloz?.()) ?? true),
    ulozMiesto: () => kroky.push('miesto'),
    zahodMiesto: () => kroky.push('zahod'),
    ostalaStara: () => kroky.push('ostala'),
    zmraz: (ano) => kroky.push(ano ? 'zmraz' : 'pusti'),
    ponukni: () => kroky.push('ponuka'),
    stahuje: () => kroky.push('stahuje'),
    nepodarilaSa: () => kroky.push('nepodarila'),
  })
  /** Človek odišiel na `ms` a vrátil sa; v telefóne časovač na pozadí nebeží. */
  const odisiel = async (ms: number, spi = true) => {
    pozadie(true)
    if (spi) vi.setSystemTime(Date.now() + ms)
    else await vi.advanceTimersByTimeAsync(ms)
    pozadie(false)
    await vi.advanceTimersByTimeAsync(0)
  }
  return { a, s, kroky, nova: (n: NovaVerzia = { sama: true }) => nova(n), pozadie: (v: boolean) => pozadie(v), odisiel }
}
const PRESLO = ['zmraz', 'uloz', 'miesto', 'prejdi', 'pusti']

describe('inteligentná aktualizácia', () => {
  beforeEach(() => void vi.useFakeTimers({ now: 1_800_000_000_000 }))
  afterEach(() => void vi.useRealTimers())

  it('počas používania sa len ponúkne', async () => {
    const p = priprava()
    p.nova()
    await vi.advanceTimersByTimeAsync(24 * 60 * 60_000)
    expect(p.kroky).toEqual(['ponuka'])
  })

  it('po dlhšom čase na pozadí a v pokoji sa použije sama: uloží, zapamätá miesto, prejde', async () => {
    const p = priprava()
    p.nova()
    await p.odisiel(DLHO)
    expect(p.kroky).toEqual(['ponuka', ...PRESLO])
  })

  it('kde časovač na pozadí beží, prejde skôr, než sa človek vráti', async () => {
    const p = priprava()
    p.nova()
    p.pozadie(true)
    await vi.advanceTimersByTimeAsync(DLHO + 2_000)
    expect(p.kroky).toEqual(['ponuka', ...PRESLO])
  })

  it('vo Windows sa v pozadí najprv overí stiahnutý súbor a potom sa prejde; kto sa medzitým vrátil, tomu sa len ponúkne', async () => {
    for (const vrati of [false, true]) {
      const p = priprava()
      const o = (p.a as unknown as { o: { platforma: { pripravNovuVerziu?: () => Promise<void> } } }).o
      o.platforma.pripravNovuVerziu = async () => (p.kroky.push('priprav'), vrati && p.pozadie(false), undefined)
      p.nova()
      p.pozadie(true)
      await vi.advanceTimersByTimeAsync(DLHO + 2_000)
      expect(p.kroky, String(vrati)).toEqual(vrati ? ['ponuka', 'priprav', 'ponuka'] : ['ponuka', 'priprav', ...PRESLO])
      p.a.zatvor()
    }
  })

  it('verzia, ktorá sa stiahla až počas dlhého pobytu na pozadí, sa použije tiež', async () => {
    const p = priprava()
    p.pozadie(true)
    vi.setSystemTime(Date.now() + DLHO)
    p.nova()
    await vi.advanceTimersByTimeAsync(0)
    expect(p.kroky).toEqual(['ponuka', ...PRESLO])
  })

  it('krátky odchod nestačí', async () => {
    const p = priprava()
    p.nova()
    for (let i = 0; i < 5; i++) await p.odisiel(DLHO - 1_000)
    expect(p.kroky).toEqual(['ponuka'])
  })

  it('keď človek niečo robí, neprejde ani po dlhom čase', async () => {
    const p = priprava({ robi: 'pise' })
    p.nova()
    await p.odisiel(10 * DLHO)
    expect(p.kroky).toEqual([])
    // Ponuka počká, kým dopíše.
    p.s.robi = undefined
    await vi.advanceTimersByTimeAsync(20_000)
    expect(p.kroky).toEqual(['ponuka'])
  })

  it('keď niečo robí v inom okne, neprejde', async () => {
    const p = priprava({ ineOkna: 'ine_okno:parovanie' })
    p.nova()
    await p.odisiel(DLHO)
    expect(p.kroky).toEqual(['ponuka'])
  })

  it('keď sa človek vráti a začne počas rozhodovania, neprejde', async () => {
    for (const zacne of [(s: { robi?: string; dotyk: number }) => (s.robi = 'okno'), (s: { robi?: string; dotyk: number }) => (s.dotyk = 5)]) {
      const p = priprava()
      p.nova()
      p.pozadie(true)
      vi.setSystemTime(Date.now() + DLHO)
      p.pozadie(false)
      zacne(p.s)
      await vi.advanceTimersByTimeAsync(0)
      expect(p.kroky).toEqual(['ponuka'])
    }
  })

  it('keď sa rozpísané neuloží, ostáva stará verzia a obrazovka sa dá ovládať', async () => {
    for (const uloz of [async () => false, async () => { throw new Error('plné') }]) {
      const p = priprava({ uloz })
      p.nova()
      await p.odisiel(DLHO)
      expect(p.kroky).toEqual(['ponuka', 'zmraz', 'uloz', 'zahod', 'ostala', 'pusti'])
      await expect(p.a.prejdi()).rejects.toThrow()
    }
  })

  it('ručné „Použiť“ prejde hneď, ale tiež najprv uloží', async () => {
    const p = priprava({ robi: 'pise' })
    p.nova()
    await p.a.prejdi()
    expect(p.kroky).toEqual(PRESLO)
  })

  it('dvojité ťuknutie prejde raz', async () => {
    const p = priprava()
    await Promise.all([p.a.prejdi(), p.a.prejdi()])
    expect(p.kroky).toEqual(PRESLO)
  })

  it('žiadna slučka: sama prejde najviac raz za hodinu, aj keď sa stránka medzitým obnovila', async () => {
    const pamat = pamatOkna()
    const p = priprava({ pamat })
    p.nova()
    await p.odisiel(DLHO)
    expect(p.kroky.filter((k) => k === 'prejdi')).toHaveLength(1)
    // Po obnovení čaká nová verzia stále (napr. sa ju nepodarilo prevziať).
    const po = priprava({ pamat })
    po.nova()
    await po.odisiel(DLHO)
    expect(po.kroky).toEqual(['ponuka'])
    await po.odisiel(ODSTUP)
    expect(po.kroky.filter((k) => k === 'prejdi')).toHaveLength(1)
  })

  it('bez pamäti okna sa sama nepoužije nikdy', async () => {
    const pokazena = { getItem: () => { throw new Error('zakázané') }, setItem: () => { throw new Error('zakázané') } }
    expect(smieSamocinne(pokazena, 1)).toBe(false)
    expect(zapisSamocinne(pokazena, 1)).toBe(false)
    const p = priprava({ pamat: pokazena })
    p.nova()
    await p.odisiel(DLHO)
    expect(p.kroky).toEqual(['ponuka'])
  })

  it('oneskorené hlásenie o postupe po zrušení oznam nevráti', async () => {
    const stahuje: (number | undefined)[] = []
    let postup!: (podiel: number) => void
    const a = new Aktualizacia({
      platforma: {
        priNovejVerzii: () => () => {},
        priPozadi: () => () => {},
        prejdiNaNovuVerziu: async () => {},
        pripravNovuVerziu: (p, zrus) => ((postup = p), new Promise((_, zle) => zrus.addEventListener('abort', () => zle(new Error('zrusene'))))),
      },
      teraz: () => Date.now(),
      pamat: pamatOkna(),
      coRobi: () => undefined,
      smiePonuknut: () => true,
      coRobiaIneOkna: async () => undefined,
      dotyk: () => 0,
      uloz: async () => true,
      ulozMiesto: () => {},
      zahodMiesto: () => {},
      ostalaStara: () => {},
      zmraz: () => {},
      ponukni: () => {},
      stahuje: (podiel) => stahuje.push(podiel),
      nepodarilaSa: () => {},
    })
    const prechod = a.prejdi().catch(() => {})
    postup(0.07)
    a.zrusStahovanie()
    postup(0.08)
    await prechod
    postup(0.09)
    expect(stahuje).toEqual([0.07, undefined])
  })

  it('Android sa sám nikdy nepoužije, len ponúkne', async () => {
    const p = priprava()
    p.nova({ sama: false })
    await p.odisiel(10 * DLHO)
    expect(p.kroky).toEqual(['ponuka'])
  })
})
