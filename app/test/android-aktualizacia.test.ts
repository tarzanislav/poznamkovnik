// SPDX-License-Identifier: MPL-2.0
//
// Android a pravidlo „nikdy neprerušiť činnosť“: lib/aktualizacia.ts a platforma/android-most.ts spolu, nahradený je len
// most do Kotlinu. Podľa druhej spoločnej kontroly (U1, U2, U8), v ktorej tieto situácie aplikáciu zmrazili.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Aktualizacia } from '../src/lib/aktualizacia'
import { Aktualizacie, ChybaObalu, type Volaj } from '../src/platforma/android-most'

const MINUTA = 60_000
const NAVZDY = () => new Promise<never>(() => {})
const MERANA = { verzia: '0.2.0', sucet: 'a', velkost: 18_000_000, mame: 0, stiahnute: false, merane: true }

function priprava(odpovede: Record<string, () => unknown>, smiePonuknut = () => true) {
  const volania: string[] = []
  const volaj = (async (prikaz: string) => {
    volania.push(prikaz)
    return (await odpovede[prikaz]?.()) ?? {}
  }) as Volaj
  const sklad = new Map<string, string>()
  const pamat = { getItem: (k: string) => sklad.get(k) ?? null, setItem: (k: string, v: string) => void sklad.set(k, v) }
  const clovek = { dotyk: 0, vPozadi: (_: boolean) => {} }
  let postup: ((p: number) => void) | undefined
  const most = new Aktualizacie(volaj, { teraz: () => Date.now(), navrat: async () => {}, pamat, priPostupe: (f) => ((postup = f), () => void (postup = undefined)) })
  const kroky: string[] = []
  const priebeh: (number | undefined)[] = []
  const chyby: unknown[] = []
  let zmrazena = false
  const a = new Aktualizacia({
    platforma: {
      priNovejVerzii: (f) => most.priNovej(f),
      priPozadi: (f) => ((clovek.vPozadi = f), () => {}),
      pripravNovuVerziu: (p, z) => most.priprav(p, z),
      prejdiNaNovuVerziu: () => most.prejdi(),
    },
    teraz: () => Date.now(),
    pamat,
    coRobi: () => undefined,
    smiePonuknut,
    coRobiaIneOkna: async () => undefined,
    dotyk: () => clovek.dotyk,
    uloz: async () => (kroky.push('uloz'), true),
    ulozMiesto: () => kroky.push('miesto'),
    zahodMiesto: () => kroky.push('zahod'),
    ostalaStara: () => kroky.push('ostala'),
    zmraz: (ano) => (kroky.push(ano ? 'zmraz' : 'pusti'), (zmrazena = ano)),
    ponukni: (n) => kroky.push(n.stiahnut ? 'ponuka na stiahnutie' : 'ponuka'),
    stahuje: (p) => priebeh.push(p),
    nepodarilaSa: (ch) => chyby.push((ch as ChybaObalu).kod),
  })
  return { a, most, kroky, volania, priebeh, chyby, clovek, postup: (p: number) => postup?.(p), zmrazena: () => zmrazena, okien: () => volania.filter((v) => v === 'aktualizacia_nainstaluj').length }
}
const OTVORILO_SA = ['zmraz', 'uloz', 'miesto', 'pusti', 'zahod', 'ostala']

describe('Android: nová verzia nikdy nepreruší činnosť', () => {
  beforeEach(() => void vi.useFakeTimers({ now: 1_800_000_000_000 }))
  afterEach(() => void vi.useRealTimers())

  it('U1: sťahovanie cez mobilné dáta trvá päť minút a aplikácia sa celý čas dá používať', async () => {
    const p = priprava({
      aktualizacia_zisti: () => MERANA,
      aktualizacia_stiahni: () => new Promise((h) => setTimeout(() => h({ povolenie: true }), 5 * MINUTA)),
    })
    await p.most.skontroluj()
    expect(p.kroky).toEqual(['ponuka na stiahnutie'])
    const praca = p.a.prejdi()
    // Že sa niečo deje, vidno hneď, nie až po prvých percentách.
    await vi.advanceTimersByTimeAsync(500)
    expect(p.priebeh).toEqual([0])
    p.postup(0.5)
    await vi.advanceTimersByTimeAsync(5 * MINUTA - 1_000)
    expect(p.zmrazena()).toBe(false)
    expect(p.kroky).toEqual(['ponuka na stiahnutie'])
    // Človek sa odvtedy ničoho nedotkol, čaká na výsledok: okno systému sa otvorí samo.
    await vi.advanceTimersByTimeAsync(1_000)
    await praca
    expect(p.priebeh).toEqual([0, 0.5, undefined])
    expect(p.kroky.slice(1)).toEqual(OTVORILO_SA)
    expect(p.okien()).toBe(1)
  })

  it.each([
    ['medzitým píše', (c: { dotyk: number }) => void (c.dotyk = 5)],
    ['medzitým odišiel z aplikácie', (c: { vPozadi: (v: boolean) => void }) => c.vPozadi(true)],
  ])('U1: keď človek %s, okno systému mu do toho neskočí, len sa ponúkne', async (_, urob) => {
    let smie = false
    const p = priprava({ aktualizacia_stiahni: () => new Promise((h) => setTimeout(() => h({ povolenie: true }), MINUTA)) }, () => smie)
    const praca = p.a.prejdi()
    await vi.advanceTimersByTimeAsync(1_000)
    urob(p.clovek)
    await vi.advanceTimersByTimeAsync(MINUTA)
    await praca
    expect(p.okien()).toBe(0)
    expect(p.kroky).toEqual([])
    // Ponuka počká, kým dopíše.
    smie = true
    await vi.advanceTimersByTimeAsync(5_000)
    expect(p.kroky).toEqual(['ponuka'])
    p.clovek.vPozadi(false)
    const druhe = p.a.prejdi()
    await vi.advanceTimersByTimeAsync(MINUTA)
    await druhe
    expect(p.okien()).toBe(1)
  })

  it('U1: sťahovanie sa dá zrušiť a začať znova; nič sa nezmrazí', async () => {
    let zastav!: () => void
    const p = priprava({
      aktualizacia_stiahni: () => new Promise((_h, zle) => (zastav = () => zle(new ChybaObalu('zrusene')))),
      aktualizacia_zrus: () => zastav(),
    })
    for (let i = 1; i <= 2; i++) {
      const praca = p.a.prejdi()
      praca.catch(() => {})
      await vi.advanceTimersByTimeAsync(MINUTA)
      // Druhé ťuknutie počas sťahovania nespustí druhé sťahovanie.
      await p.a.prejdi()
      p.a.zrusStahovanie()
      await expect(praca).rejects.toMatchObject({ kod: 'zrusene' })
      expect(p.volania.filter((v) => v === 'aktualizacia_stiahni')).toHaveLength(i)
    }
    expect(p.priebeh).toEqual([0, undefined, 0, undefined])
    expect(p.kroky).toEqual([])
  })

  it('hotový súbor sa len overí a priebeh neblikne', async () => {
    const p = priprava({ aktualizacia_stiahni: () => new Promise((h) => setTimeout(() => h({ povolenie: true }), 200)) })
    const praca = p.a.prejdi()
    await vi.advanceTimersByTimeAsync(1_000)
    await praca
    expect(p.priebeh).toEqual([])
    expect(p.okien()).toBe(1)
  })

  it('U2: človek z okna systému odišiel. Aplikácia nie je zmrazená, ponuka sa vráti a ďalšie ťuknutie okno otvorí znova', async () => {
    const p = priprava({ aktualizacia_stiahni: () => ({ povolenie: true }), aktualizacia_vysledok: NAVZDY })
    await p.a.prejdi()
    expect(p.kroky).toEqual(OTVORILO_SA)
    // Kým je navrchu okno systému, nič sa neponúka.
    await vi.advanceTimersByTimeAsync(24 * 60 * MINUTA)
    expect(p.kroky).toEqual(OTVORILO_SA)
    p.clovek.dotyk = 7
    await vi.advanceTimersByTimeAsync(5_000)
    expect(p.kroky.slice(OTVORILO_SA.length)).toEqual(['ponuka'])
    await p.a.prejdi()
    expect(p.okien()).toBe(2)
    expect(p.zmrazena()).toBe(false)
  })

  it('U2: systém sa neozve vôbec: po pol minúte sa aplikácia odmrazí a povie to', async () => {
    const p = priprava({ aktualizacia_stiahni: () => ({ povolenie: true }), aktualizacia_nainstaluj: NAVZDY })
    const praca = p.a.prejdi()
    praca.catch(() => {})
    await vi.advanceTimersByTimeAsync(29_000)
    expect(p.zmrazena()).toBe(true)
    await vi.advanceTimersByTimeAsync(1_000)
    await expect(praca).rejects.toMatchObject({ kod: 'nejde' })
    expect(p.zmrazena()).toBe(false)
    expect(p.kroky).toEqual(['zmraz', 'uloz', 'miesto', 'zahod', 'ostala', 'pusti'])
  })

  it('U2: nastavenia telefónu, z ktorých sa človek nevráti, aplikáciu nezmrazia', async () => {
    const p = priprava({ aktualizacia_stiahni: () => ({ povolenie: false }), aktualizacia_povolenie: NAVZDY })
    const praca = p.a.prejdi()
    praca.catch(() => {})
    await vi.advanceTimersByTimeAsync(3 * MINUTA)
    expect(p.kroky).toEqual([])
    await expect(praca).rejects.toMatchObject({ kod: 'treba_povolenie' })
    // Ďalšie ťuknutie platí.
    p.a.prejdi().catch(() => {})
    await vi.advanceTimersByTimeAsync(0)
    expect(p.volania.filter((v) => v === 'aktualizacia_stiahni')).toHaveLength(3)
  })

  it('výsledok z okna systému: zrušenie sa nevnucuje znova, chyba sa povie; stratené okno neprehovorí za nové', async () => {
    const vysledky: ((kod: string) => void)[] = []
    const p = priprava({ aktualizacia_stiahni: () => ({ povolenie: true }), aktualizacia_vysledok: () => new Promise((_h, zle) => vysledky.push((kod) => zle(new ChybaObalu(kod)))) })
    await p.a.prejdi()
    vysledky[0]!('zrusene')
    p.clovek.dotyk = 1
    await vi.advanceTimersByTimeAsync(MINUTA)
    expect(p.chyby).toEqual(['zrusene'])
    expect(p.kroky).toEqual(OTVORILO_SA)

    await p.a.prejdi()
    await p.a.prejdi()
    vysledky[1]!('zrusene')
    vysledky[2]!('instalacia_zlyhala')
    await vi.advanceTimersByTimeAsync(0)
    expect(p.chyby).toEqual(['zrusene', 'instalacia_zlyhala'])
  })

  it('U8: plné miesto cez Wi-Fi neskúša pri každom návrate do aplikácie', async () => {
    const p = priprava({ aktualizacia_zisti: () => ({ ...MERANA, merane: false }), aktualizacia_stiahni: () => { throw new ChybaObalu('malo_miesta') } })
    for (let i = 0; i < 20; i++) {
      await p.most.skontroluj()
      await vi.advanceTimersByTimeAsync(3 * MINUTA)
    }
    expect(p.volania.filter((v) => v === 'aktualizacia_stiahni')).toHaveLength(2)
    expect(p.kroky).toEqual([])
  })
})
