// SPDX-License-Identifier: MPL-2.0
import { describe, expect, it, vi } from 'vitest'
import { Aktualizacie, ChybaObalu, DEN, naBase64, naChybu, ukon, uschovaAndroid, vzhladPozadia, zBase64, type Volaj } from './android-most'

function falosny(odpovede: Record<string, (a: Record<string, unknown>) => unknown>) {
  const volania: string[] = []
  const volaj = (async (prikaz: string, argumenty: Record<string, unknown> = {}) => {
    volania.push(prikaz)
    return odpovede[prikaz]?.(argumenty) ?? {}
  }) as Volaj
  return { volaj, volania }
}

describe('úschova', () => {
  it('prenesie všetky hodnoty bajtov aj väčší obsah', async () => {
    const sklad = new Map<string, string>()
    const { volaj } = falosny({
      uschova_uloz: (a) => void sklad.set(a.nazov as string, a.bajty as string),
      uschova_nacitaj: (a) => ({ bajty: sklad.get(a.nazov as string) }),
      uschova_zmaz: (a) => void sklad.delete(a.nazov as string),
    })
    const uschova = uschovaAndroid(volaj)
    const bajty = Uint8Array.from({ length: 70_000 }, (_, i) => i % 256)
    await uschova.uloz('koren', bajty)
    expect(await uschova.nacitaj('koren')).toEqual(bajty)
    await uschova.zmaz('koren')
    expect(await uschova.nacitaj('koren')).toBeUndefined()
  })

  it('prázdny obsah nie je to isté ako chýbajúci', async () => {
    const uschova = uschovaAndroid(falosny({ uschova_nacitaj: () => ({ bajty: '' }) }).volaj)
    expect(await uschova.nacitaj('koren')).toEqual(new Uint8Array())
  })

  it('poškodená úschova je chyba, nie prázdne zariadenie', async () => {
    const uschova = uschovaAndroid(falosny({ uschova_nacitaj: () => { throw new ChybaObalu('uschova_poskodena') } }).volaj)
    await expect(uschova.nacitaj('koren')).rejects.toMatchObject({ kod: 'uschova_poskodena' })
  })

  it('base64 tam a späť', () => {
    expect(naBase64(Uint8Array.of(0, 255, 16))).toBe('AP8Q')
    expect(zBase64('AP8Q')).toEqual(Uint8Array.of(0, 255, 16))
  })
})

describe('chyby', () => {
  it('z odmietnutia Tauri vezme len kód', () => {
    expect(naChybu({ message: 'zrusene', code: 'zrusene' }).kod).toBe('zrusene')
    expect(naChybu('Command not allowed').kod).toBe('nejde')
  })
  it('zrušenie človekom nie je zlyhanie', async () => {
    expect(await ukon(Promise.reject({ code: 'zrusene' }))).toBe('zrusene')
    expect(await ukon(Promise.reject({ code: 'io' }))).toBe('nejde')
    expect(await ukon(Promise.resolve())).toBe('hotovo')
  })
})

describe('aktualizácie', () => {
  function priprava(odpovede: Parameters<typeof falosny>[0]) {
    const cas = { teraz: 1_000_000, pisanie: -Infinity }
    const { volaj, volania } = falosny(odpovede)
    const navrat = vi.fn(async () => {})
    const a = new Aktualizacie(volaj, {
      teraz: () => cas.teraz,
      pisanie: () => cas.pisanie,
      pockaj: async (ms) => void (cas.teraz += ms),
      navrat,
    })
    return { a, cas, volania, navrat }
  }

  it('zistí najviac raz za deň a nič sama nestiahne', async () => {
    const { a, cas, volania } = priprava({})
    await a.skontroluj()
    await a.skontroluj()
    expect(volania).toEqual(['aktualizacia_zisti'])
    cas.teraz += DEN
    await a.skontroluj()
    expect(volania).toEqual(['aktualizacia_zisti', 'aktualizacia_zisti'])
  })

  it('bez internetu skúsi pri ďalšej príležitosti znova', async () => {
    const { a, volania } = priprava({ aktualizacia_zisti: () => { throw new ChybaObalu('io') } })
    await a.skontroluj()
    await a.skontroluj()
    expect(volania).toHaveLength(2)
  })

  it('počas písania počká na 10 sekúnd ticha', async () => {
    const { a, cas } = priprava({ aktualizacia_zisti: () => ({ verzia: '0.2.0' }) })
    const nova = vi.fn(() => expect(cas.teraz - cas.pisanie).toBeGreaterThanOrEqual(10_000))
    a.priNovej(nova)
    cas.pisanie = cas.teraz - 1_000
    await a.skontroluj()
    expect(nova).toHaveBeenCalledOnce()
    const neskor = vi.fn()
    a.priNovej(neskor)
    expect(neskor).toHaveBeenCalledOnce()
  })

  it('nainštaluje až po stiahnutí; povolenie pýta len keď chýba', async () => {
    const s = priprava({ aktualizacia_stiahni: () => ({ povolenie: true }) })
    await Promise.all([s.a.prejdi(), s.a.prejdi()])
    expect(s.volania).toEqual(['aktualizacia_stiahni', 'aktualizacia_nainstaluj'])
    expect(s.navrat).not.toHaveBeenCalled()

    const bez = priprava({ aktualizacia_stiahni: () => ({ povolenie: false }) })
    await bez.a.prejdi()
    expect(bez.volania).toEqual(['aktualizacia_stiahni', 'aktualizacia_povolenie', 'aktualizacia_nainstaluj'])
    expect(bez.navrat).toHaveBeenCalledOnce()
  })

  it('nesprávny súčet inštaláciu nespustí a dá sa skúsiť znova', async () => {
    const { a, volania } = priprava({ aktualizacia_stiahni: () => { throw new ChybaObalu('nesedi_sucet') } })
    await expect(a.prejdi()).rejects.toMatchObject({ kod: 'nesedi_sucet' })
    await expect(a.prejdi()).rejects.toMatchObject({ kod: 'nesedi_sucet' })
    expect(volania).toEqual(['aktualizacia_stiahni', 'aktualizacia_stiahni'])
  })
})

it('ikony v lištách podľa jasu pozadia', () => {
  expect(vzhladPozadia(255, 255, 255)).toEqual({ tmavy: false, farba: '#ffffff' })
  expect(vzhladPozadia(18, 20, 23)).toEqual({ tmavy: true, farba: '#121417' })
})
