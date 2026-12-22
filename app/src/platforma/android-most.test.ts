// SPDX-License-Identifier: MPL-2.0
import { describe, expect, it, vi } from 'vitest'
import { Aktualizacie, ChybaObalu, KONTROLA, naBase64, naChybu, PONUKA, ukon, uschovaAndroid, vzhladPozadia, zBase64, type Volaj } from './android-most'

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
  function priprava(odpovede: Parameters<typeof falosny>[0], sklad = new Map<string, string>()) {
    const cas = { teraz: 1_000_000_000 }
    const { volaj, volania } = falosny(odpovede)
    const navrat = vi.fn(async () => {})
    const pamat = { getItem: (k: string) => sklad.get(k) ?? null, setItem: (k: string, v: string) => void sklad.set(k, v) }
    const a = new Aktualizacie(volaj, { teraz: () => cas.teraz, navrat, pamat })
    const nova = vi.fn()
    a.priNovej(nova)
    return { a, cas, volania, navrat, nova, sklad }
  }
  const NOVA = { verzia: '0.2.0', velkost: 11_000_000, stiahnute: false, merane: false }

  it('pýta sa raz za niekoľko hodín, aj keď aplikácia ostáva otvorená', async () => {
    const { a, cas, volania } = priprava({})
    await a.skontroluj()
    await a.skontroluj()
    expect(volania).toEqual(['aktualizacia_zisti'])
    cas.teraz += KONTROLA
    await a.skontroluj()
    expect(volania).toEqual(['aktualizacia_zisti', 'aktualizacia_zisti'])
  })

  it('bez internetu skúsi pri ďalšej príležitosti znova', async () => {
    const { a, volania, nova } = priprava({ aktualizacia_zisti: () => { throw new ChybaObalu('io') } })
    await a.skontroluj()
    await a.skontroluj()
    expect(volania).toHaveLength(2)
    expect(nova).not.toHaveBeenCalled()
  })

  it('cez Wi-Fi stiahne potichu a ponúkne hotové; okno systému sama neotvorí', async () => {
    const { a, volania, nova } = priprava({ aktualizacia_zisti: () => NOVA })
    await a.skontroluj()
    expect(volania).toEqual(['aktualizacia_zisti', 'aktualizacia_stiahni'])
    expect(nova.mock.calls).toEqual([[{ sama: false }]])
  })

  it('cez mobilné dáta nestiahne nič, len povie veľkosť', async () => {
    const { a, volania, nova } = priprava({ aktualizacia_zisti: () => ({ ...NOVA, merane: true }) })
    await a.skontroluj()
    expect(volania).toEqual(['aktualizacia_zisti'])
    expect(nova.mock.calls).toEqual([[{ sama: false, stiahnut: 11_000_000 }]])
  })

  it('poškodené alebo prerušené sťahovanie neponúkne nič', async () => {
    for (const kod of ['nesedi_sucet', 'io', 'iny_podpis', 'malo_miesta']) {
      const { a, nova } = priprava({ aktualizacia_zisti: () => NOVA, aktualizacia_stiahni: () => { throw new ChybaObalu(kod) } })
      await a.skontroluj()
      expect(nova, kod).not.toHaveBeenCalled()
    }
  })

  it('tú istú verziu ponúkne znova až po troch dňoch, novšiu hneď', async () => {
    const s = priprava({ aktualizacia_zisti: () => ({ ...NOVA, stiahnute: true }) })
    await s.a.skontroluj()
    expect(s.nova).toHaveBeenCalledOnce()
    // Aplikácia sa medzitým zatvorila a znova otvorila.
    const druha = priprava({ aktualizacia_zisti: () => ({ ...NOVA, stiahnute: true }) }, s.sklad)
    await druha.a.skontroluj()
    expect(druha.nova).not.toHaveBeenCalled()
    druha.cas.teraz += PONUKA
    await druha.a.skontroluj()
    expect(druha.nova).toHaveBeenCalledOnce()
    const novsia = priprava({ aktualizacia_zisti: () => ({ ...NOVA, stiahnute: true, verzia: '0.3.0' }) }, s.sklad)
    await novsia.a.skontroluj()
    expect(novsia.nova).toHaveBeenCalledOnce()
  })

  it('na otázku človeka odpovie pravdivo', async () => {
    const odpoved = (zisti: () => unknown) => priprava({ aktualizacia_zisti: zisti }).a.skontrolujHned()
    const chyba = (kod: string) => () => { throw new ChybaObalu(kod) }
    expect(await odpoved(() => ({}))).toEqual({ stav: 'najnovsia' })
    expect(await odpoved(() => NOVA)).toEqual({ stav: 'pripravena' })
    expect(await odpoved(() => ({ ...NOVA, merane: true }))).toEqual({ stav: 'pripravena', stiahnut: 11_000_000 })
    expect(await odpoved(chyba('nenajdene'))).toEqual({ stav: 'najnovsia' })
    expect(await odpoved(chyba('io'))).toEqual({ stav: 'bez_internetu' })
    expect(await odpoved(chyba('neplatna_verzia'))).toEqual({ stav: 'nezistene' })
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

  it('stratené okno systému sa dá ďalším ťuknutím otvoriť znova', async () => {
    const s = priprava({ aktualizacia_stiahni: () => ({ povolenie: true }), aktualizacia_nainstaluj: () => new Promise(() => {}) })
    void s.a.prejdi()
    await vi.waitFor(() => expect(s.volania).toHaveLength(2))
    void s.a.prejdi()
    await Promise.resolve()
    expect(s.volania).toHaveLength(2)
    s.cas.teraz += 10_000
    void s.a.prejdi()
    await vi.waitFor(() => expect(s.volania.filter((v) => v === 'aktualizacia_nainstaluj')).toHaveLength(2))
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
