// SPDX-License-Identifier: MPL-2.0
import { describe, expect, it, vi } from 'vitest'
import { Aktualizacie, ChybaObalu, hlasAndroid, KONTROLA, naBase64, naChybu, NAVRAT, ODSTUPY, PONUKA, ukon, telefonAndroid, uschovaAndroid, vezmiZdielane, vzhladPozadia, zBase64, type Volaj } from './android-most'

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

describe('zdieľanie z inej aplikácie', () => {
  const telefon = (...odpovede: unknown[]) => {
    const { volaj, volania } = falosny({ vezmi_zdielane: () => odpovede.shift() ?? {} })
    return { volaj, volania }
  }

  it('text príde sám, bez fotiek', async () => {
    expect(await vezmiZdielane(telefon().volaj)).toBeUndefined()
    expect(await vezmiZdielane(telefon({ zdielane: { nazov: 'Recept', text: 'x' } }).volaj)).toEqual({ nazov: 'Recept', text: 'x' })
    expect(await vezmiZdielane(telefon({ zdielane: { nazov: '', text: 'x', fotiek: 0 } }).volaj)).toEqual({ nazov: '', text: 'x' })
  })

  it('fotky prídu po jednej až po texte; nečitateľná je prázdna a neprekazí ostatné', async () => {
    const { volaj, volania } = telefon({ zdielane: { nazov: '', text: 'výlet', fotiek: 3 } }, { typ: 'image/png', fotka: naBase64(new Uint8Array([1, 2])) }, { typ: 'image/jpeg', fotka: '' })
    const z = await vezmiZdielane(volaj)
    expect(z?.text).toBe('výlet')
    const fotky = await z!.fotky!
    expect(fotky.map((f) => [f.type, f.size])).toEqual([['image/png', 2], ['image/jpeg', 0], ['image/jpeg', 0]])
    expect(volania).toHaveLength(4)
  })

  it('fotky, ktoré si predošlá stránka nestihla vziať, sa k novému textu neprimiešajú', async () => {
    const z = await vezmiZdielane(telefon({ typ: 'image/png', fotka: 'AQI=' }, { zdielane: { nazov: '', text: 'nové' } }).volaj)
    expect(z).toEqual({ nazov: '', text: 'nové' })
  })
})

describe('Vložiť skopírované', () => {
  it('schránku číta vlastný príkaz a fotka potom príde rovnako ako pri zdieľaní', async () => {
    const { volaj, volania } = falosny({ vezmi_schranku: () => ({ zdielane: { nazov: '', text: '', fotiek: 1 } }), vezmi_zdielane: () => ({ typ: 'image/png', fotka: 'AQI=' }) })
    const z = await vezmiZdielane(volaj, 'vezmi_schranku')
    expect((await z!.fotky!).map((f) => [f.type, f.size])).toEqual([['image/png', 2]])
    expect(volania.map((v) => (Array.isArray(v) ? v[0] : v))).toEqual([expect.stringContaining('vezmi_schranku'), expect.stringContaining('vezmi_zdielane')])
  })
})

describe('čítanie nahlas', () => {
  function priprava(odpovede: Parameters<typeof falosny>[0] = {}) {
    let docitane!: (cislo: number) => void
    const prihlas = vi.fn(async (prijemca: typeof docitane) => void (docitane = prijemca))
    const { volaj, volania } = falosny(odpovede)
    return { hlas: hlasAndroid(volaj, prihlas), volania, prihlas, docitane: (n: number) => docitane(n) }
  }

  it('pošle text s jazykom, koniec ohlási raz a na udalosti sa prihlási len raz', async () => {
    const poslane: unknown[] = []
    const { hlas, docitane, prihlas } = priprava({ hlas_citaj: (a) => void poslane.push(a) })
    const koniec = vi.fn()
    expect(await hlas.citaj('Osoľ vodu.', 'sk', koniec)).toBe(true)
    expect(poslane).toEqual([{ cislo: 1, text: 'Osoľ vodu.', jazyk: 'sk' }])
    docitane(1)
    docitane(1)
    expect(koniec).toHaveBeenCalledTimes(1)
    await hlas.citaj('Vlož cestoviny.', 'sk', koniec)
    expect(prihlas).toHaveBeenCalledTimes(1)
  })

  it('nové čítanie nahradí staré a oneskorený koniec starého nič neohlási', async () => {
    const { hlas, docitane } = priprava()
    const [stare, nove] = [vi.fn(), vi.fn()]
    await hlas.citaj('a', 'sk', stare)
    await hlas.citaj('b', 'sk', nove)
    docitane(1)
    expect([stare.mock.calls.length, nove.mock.calls.length]).toEqual([0, 0])
    docitane(2)
    expect([stare.mock.calls.length, nove.mock.calls.length]).toEqual([0, 1])
  })

  it('zastaví sa len to, čo sa číta, a koniec sa po zastavení neohlási', async () => {
    const { hlas, volania, docitane } = priprava()
    const koniec = vi.fn()
    hlas.zastav()
    expect(volania).toEqual([])
    await hlas.citaj('a', 'sk', koniec)
    hlas.zastav()
    hlas.zastav()
    docitane(1)
    expect(volania).toEqual(['hlas_citaj', 'hlas_zastav'])
    expect(koniec).not.toHaveBeenCalled()
  })

  it('zastavenie skôr, než sa čítanie stihlo začať, ho nezačne', async () => {
    const { hlas, volania } = priprava()
    const citanie = hlas.citaj('a', 'sk', () => {})
    hlas.zastav()
    expect(await citanie).toBe(true)
    expect(volania).not.toContain('hlas_citaj')
  })

  it('chýbajúci hlas je odpoveď, iná chyba je chyba', async () => {
    const bez = priprava({ hlas_citaj: () => { throw new ChybaObalu('bez_hlasu') } }).hlas
    expect(await bez.citaj('a', 'sk', () => {})).toBe(false)
    const zle = priprava({ hlas_citaj: () => { throw new ChybaObalu('nejde') } }).hlas
    await expect(zle.citaj('a', 'sk', () => {})).rejects.toMatchObject({ kod: 'nejde' })
  })
})

describe('aktualizácie', () => {
  function priprava(odpovede: Parameters<typeof falosny>[0], sklad = new Map<string, string>(), sama = false) {
    const cas = { teraz: 1_000_000_000 }
    const { volaj, volania } = falosny(odpovede)
    const navrat = vi.fn(async () => {})
    const pamat = { getItem: (k: string) => sklad.get(k) ?? null, setItem: (k: string, v: string) => void sklad.set(k, v) }
    let postup: ((podiel: number) => void) | undefined
    const priPostupe = (f: (podiel: number) => void) => ((postup = f), () => void (postup = undefined))
    const a = new Aktualizacie(volaj, { teraz: () => cas.teraz, navrat, pamat, priPostupe, sama })
    const nova = vi.fn()
    a.priNovej(nova)
    /** Človek ťukol na „Použiť“: stiahnuť, povoliť, otvoriť okno systému. */
    const pouzi = async (zrus = new AbortController()) => (await a.priprav(() => {}, zrus.signal), await a.prejdi())
    const stiahnuti = () => volania.filter((v) => v === 'aktualizacia_stiahni').length
    return { a, cas, volania, navrat, nova, sklad, pouzi, stiahnuti, postup: (p: number) => postup?.(p) }
  }
  const NOVA = { verzia: '0.2.0', sucet: 'a', velkost: 11_000_000, mame: 0, stiahnute: false, merane: false }

  it('vo Windows sa stiahnutá verzia smie použiť sama; po nepodarenom pokuse sa už len ponúka', async () => {
    const sklad = new Map<string, string>()
    const odpovede = { aktualizacia_zisti: () => NOVA, aktualizacia_stiahni: () => ({ povolenie: true }), aktualizacia_vysledok: () => new Promise(() => {}) }
    const prvy = priprava(odpovede, sklad, true)
    await prvy.a.skontroluj()
    expect(prvy.nova.mock.calls).toEqual([[{ sama: true }]])
    // Nové spustenie o chvíľu: ponuka spred pár minút ju nezdrží.
    const druhy = priprava(odpovede, sklad, true)
    await druhy.a.skontroluj()
    expect(druhy.nova.mock.calls).toEqual([[{ sama: true }]])
    await druhy.a.prejdi()
    // Aplikácia sa znova spustila a stále je stará. Sama to viac neskúša, ponúkne ju ako inokedy.
    const treti = priprava(odpovede, sklad, true)
    await treti.a.skontroluj()
    expect(treti.nova).not.toHaveBeenCalled()
    treti.cas.teraz += PONUKA
    await treti.a.skontroluj()
    expect(treti.nova.mock.calls).toEqual([[{ sama: false }]])
    // Ďalšia verzia má znova čisté konto.
    const dalsi = priprava({ ...odpovede, aktualizacia_zisti: () => ({ ...NOVA, verzia: '0.3.0' }) }, sklad, true)
    await dalsi.a.skontroluj()
    expect(dalsi.nova.mock.calls).toEqual([[{ sama: true }]])
  })
  it('kým sa má sťahovať cez platené pripojenie, sama sa nepoužije ani vo Windows', async () => {
    const { a, nova } = priprava({ aktualizacia_zisti: () => ({ ...NOVA, merane: true }) }, new Map(), true)
    await a.skontroluj()
    expect(nova.mock.calls).toEqual([[{ sama: false, stiahnut: NOVA.velkost }]])
  })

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

  it('rozpísané sťahovanie povie len to, čo ešte chýba', async () => {
    const { a, nova } = priprava({ aktualizacia_zisti: () => ({ ...NOVA, merane: true, mame: 8_000_000 }) })
    await a.skontroluj()
    expect(nova.mock.calls).toEqual([[{ sama: false, stiahnut: 3_000_000 }]])
    expect(await a.skontrolujHned()).toEqual({ stav: 'pripravena', stiahnut: 3_000_000 })
  })

  it('zlý súbor sa potichu nesťahuje druhý raz, ani po reštarte; opravený áno', async () => {
    for (const kod of ['nesedi_sucet', 'iny_podpis', 'neplatna_apk']) {
      const zle = { aktualizacia_zisti: () => NOVA, aktualizacia_stiahni: () => { throw new ChybaObalu(kod) } }
      const s = priprava(zle)
      for (let i = 0; i < 7 * 48; i++) (await s.a.skontroluj(), (s.cas.teraz += 30 * 60_000))
      expect(s.stiahnuti(), kod).toBe(1)
      const po = priprava(zle, s.sklad)
      await po.a.skontroluj()
      expect(po.stiahnuti()).toBe(0)
      // Pod tým istým číslom vyšiel iný súbor, alebo vyššia verzia.
      for (const zmena of [{ sucet: 'b' }, { verzia: '0.2.1' }]) {
        const iny = priprava({ aktualizacia_zisti: () => ({ ...NOVA, ...zmena }) }, new Map(s.sklad))
        await iny.a.skontroluj()
        expect(iny.stiahnuti()).toBe(1)
        expect(iny.nova).toHaveBeenCalledOnce()
      }
    }
  })

  it('po plnom mieste a výpadku čaká stále dlhšie, najviac deň, aj cez reštart', async () => {
    for (const kod of ['io', 'malo_miesta']) {
      const zle = { aktualizacia_zisti: () => NOVA, aktualizacia_stiahni: () => { throw new ChybaObalu(kod) } }
      let s = priprava(zle)
      const zaciatok = s.cas.teraz
      const kedy: number[] = []
      for (let minuta = 0; minuta <= 4 * 24 * 60; minuta += 5) {
        // Aplikácia sa každú pol hodinu zatvorí a znova otvorí.
        if (minuta % 30 === 0) s = priprava(zle, s.sklad)
        s.cas.teraz = zaciatok + minuta * 60_000
        const pred = s.stiahnuti()
        await s.a.skontroluj()
        if (s.stiahnuti() > pred) kedy.push(minuta)
      }
      const h = 60
      expect(kedy, kod).toEqual([0, 15, 15 + h, 15 + 5 * h, 15 + 29 * h, 15 + 53 * h, 15 + 77 * h])
    }
  })

  it('kým z prerušeného sťahovania pribúda, skúša ďalej v najkratšom odstupe a nakoniec ponúkne', async () => {
    let mame = 0
    const s = priprava({
      aktualizacia_zisti: () => ({ ...NOVA, mame }),
      aktualizacia_stiahni: () => { mame += 2_000_000; if (mame < NOVA.velkost) throw new ChybaObalu('io') },
    })
    for (let i = 0; i < 6; i++) (await s.a.skontroluj(), (s.cas.teraz += ODSTUPY[0]))
    expect(s.stiahnuti()).toBe(6)
    expect(s.nova).toHaveBeenCalledOnce()
  })

  it('hodiny posunuté dozadu ani plná pamäť okna sťahovanie nezablokujú natrvalo', async () => {
    const zle = { aktualizacia_zisti: () => NOVA, aktualizacia_stiahni: () => { throw new ChybaObalu('io') } }
    const s = priprava(zle)
    await s.a.skontroluj()
    const potom = priprava({ aktualizacia_zisti: () => NOVA }, s.sklad)
    potom.cas.teraz = s.cas.teraz - 365 * 24 * 60 * 60_000
    await potom.a.skontroluj()
    expect(potom.nova).toHaveBeenCalledOnce()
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
    expect(await odpoved(() => ({ ...NOVA, stiahnute: true }))).toEqual({ stav: 'pripravena' })
    // Ani cez Wi-Fi netvrdí, že je stiahnutá, kým nie je.
    expect(await odpoved(() => NOVA)).toEqual({ stav: 'pripravena', stiahnut: 11_000_000 })
    expect(await odpoved(() => ({ ...NOVA, merane: true }))).toEqual({ stav: 'pripravena', stiahnut: 11_000_000 })
    expect(await odpoved(chyba('nenajdene'))).toEqual({ stav: 'najnovsia' })
    expect(await odpoved(chyba('io'))).toEqual({ stav: 'bez_internetu' })
    expect(await odpoved(chyba('neplatna_verzia'))).toEqual({ stav: 'nezistene' })
  })

  it('nainštaluje až po stiahnutí; povolenie pýta len keď chýba', async () => {
    const s = priprava({ aktualizacia_stiahni: () => ({ povolenie: true }) })
    await s.pouzi()
    expect(s.volania).toEqual(['aktualizacia_stiahni', 'aktualizacia_nainstaluj', 'aktualizacia_vysledok'])
    expect(s.navrat).not.toHaveBeenCalled()

    let povolene = false
    const bez = priprava({ aktualizacia_stiahni: () => ({ povolenie: povolene }), aktualizacia_povolenie: () => void (povolene = true) })
    await bez.pouzi()
    expect(bez.volania).toEqual(['aktualizacia_stiahni', 'aktualizacia_povolenie', 'aktualizacia_stiahni', 'aktualizacia_nainstaluj', 'aktualizacia_vysledok'])
    expect(bez.navrat).toHaveBeenCalledOnce()

    const odmietol = priprava({ aktualizacia_stiahni: () => ({ povolenie: false }) })
    await expect(odmietol.pouzi()).rejects.toMatchObject({ kod: 'treba_povolenie' })
    expect(odmietol.volania).not.toContain('aktualizacia_nainstaluj')
  })

  it('na návrat z nastavení telefónu čaká najviac dve minúty', async () => {
    vi.useFakeTimers()
    try {
      const s = priprava({ aktualizacia_stiahni: () => ({ povolenie: false }) })
      s.navrat.mockImplementation(() => new Promise(() => {}))
      const koniec = vi.fn()
      s.pouzi().catch(koniec)
      await vi.advanceTimersByTimeAsync(NAVRAT - 1)
      expect(koniec).not.toHaveBeenCalled()
      await vi.advanceTimersByTimeAsync(1)
      expect(koniec.mock.calls).toMatchObject([[{ kod: 'treba_povolenie' }]])
    } finally {
      vi.useRealTimers()
    }
  })

  it('sťahovanie hlási priebeh, dá sa zrušiť a potom ho potichu nezačne skôr než o deň', async () => {
    let zastav!: () => void
    const s = priprava({
      aktualizacia_zisti: () => NOVA,
      aktualizacia_stiahni: () => new Promise((_, zle) => (zastav = () => zle(new ChybaObalu('zrusene')))),
      aktualizacia_zrus: () => zastav(),
    })
    const tiche = s.a.skontroluj()
    await vi.waitFor(() => expect(s.stiahnuti()).toBe(1))
    zastav()
    await tiche
    const priebeh: number[] = []
    const zrus = new AbortController()
    const praca = s.a.priprav((p) => priebeh.push(p), zrus.signal)
    s.postup(0.2)
    s.postup(0.4)
    zrus.abort()
    await expect(praca).rejects.toMatchObject({ kod: 'zrusene' })
    s.postup(0.6)
    expect(priebeh).toEqual([0.2, 0.4])
    expect(s.volania).toContain('aktualizacia_zrus')
    // Keď sieť mlčí a sťahovanie v pozadí sa ešte nezastavilo, človek na to nečaká.
    const nema = priprava({ aktualizacia_stiahni: () => new Promise(() => {}) })
    const zrusHned = new AbortController()
    const caka = nema.a.priprav(() => {}, zrusHned.signal)
    zrusHned.abort()
    await expect(caka).rejects.toMatchObject({ kod: 'zrusene' })
    for (let i = 0; i < 47; i++) (s.cas.teraz += 30 * 60_000), await s.a.skontroluj()
    expect(s.stiahnuti()).toBe(2)
    await expect(s.a.priprav(() => {}, zrus.signal)).rejects.toMatchObject({ kod: 'zrusene' })
    expect(s.stiahnuti()).toBe(2)
  })

  it('kto chcel novú verziu a aplikácia sa medzitým zatvorila, dostane ponuku hneď; kto ju odmietol, až o tri dni', async () => {
    const zisti = { aktualizacia_zisti: () => ({ ...NOVA, stiahnute: true }), aktualizacia_stiahni: () => ({ povolenie: true }) }
    const s = priprava({ ...zisti, aktualizacia_vysledok: () => new Promise(() => {}) })
    await s.a.skontroluj()
    await s.pouzi()
    const po = priprava({ ...zisti, aktualizacia_vysledok: () => { throw new ChybaObalu('zrusene') } }, s.sklad)
    await po.a.skontroluj()
    expect(po.nova).toHaveBeenCalledOnce()
    const { vysledok } = await po.pouzi()
    await expect(vysledok).rejects.toMatchObject({ kod: 'zrusene' })
    const dalsia = priprava(zisti, s.sklad)
    await dalsia.a.skontroluj()
    expect(dalsia.nova).not.toHaveBeenCalled()
  })

  it('keď systém okno neukáže, po pol minúte sa nečaká', async () => {
    vi.useFakeTimers()
    try {
      const s = priprava({ aktualizacia_stiahni: () => ({ povolenie: true }), aktualizacia_nainstaluj: () => new Promise(() => {}) })
      const koniec = vi.fn()
      s.pouzi().catch(koniec)
      await vi.advanceTimersByTimeAsync(30_000)
      expect(koniec.mock.calls).toMatchObject([[{ kod: 'nejde' }]])
    } finally {
      vi.useRealTimers()
    }
  })

  it('nesprávny súčet inštaláciu nespustí a dá sa skúsiť znova', async () => {
    const { pouzi, volania } = priprava({ aktualizacia_stiahni: () => { throw new ChybaObalu('nesedi_sucet') } })
    await expect(pouzi()).rejects.toMatchObject({ kod: 'nesedi_sucet' })
    await expect(pouzi()).rejects.toMatchObject({ kod: 'nesedi_sucet' })
    expect(volania).toEqual(['aktualizacia_stiahni', 'aktualizacia_stiahni'])
  })
})

it('ikony v lištách podľa jasu pozadia', () => {
  expect(vzhladPozadia(255, 255, 255)).toEqual({ tmavy: false, farba: '#ffffff' })
  expect(vzhladPozadia(18, 20, 23)).toEqual({ tmavy: true, farba: '#121417' })
})

describe('budíky v telefóne', () => {
  const plan = { zapnute: true, budiky: [], ticho: [], slova: { kanal: 'Pripomienky', odlozit: '', zmeskane: '', zmeskaneNadpis: '', zmeskaneText: '' } }
  function telefon(odpovede: Record<string, unknown> = {}) {
    const volania: [string, unknown][] = []
    let tuknutie: (() => void) | undefined
    const volaj = (async (prikaz: string, argumenty?: unknown) => {
      volania.push([prikaz, argumenty])
      return odpovede[prikaz] ?? {}
    }) as Volaj
    const t = telefonAndroid(volaj, (prijemca) => ((tuknutie = prijemca), () => void (tuknutie = undefined)))
    return { t, volania, tukni: () => tuknutie?.(), pocuva: () => tuknutie !== undefined }
  }

  it('plán ide ako text spolu s tým, čo jadro už vie a čo má zhasnúť', async () => {
    const { t, volania } = telefon()
    await t.budiky.naplanuj(plan, 7, ['a|d|0'])
    expect(volania).toEqual([['budiky_naplanuj', { plan: JSON.stringify(plan), potvrdene: 7, zhasni: ['a|d|0'] }]])
  })
  it('chyba telefónu sa dostane k jadru, aby nič nesľúbilo', async () => {
    const t = telefonAndroid(async () => { throw new ChybaObalu('uschova_nedostupna') }, () => () => {})
    await expect(t.budiky.naplanuj(plan, 0, [])).rejects.toMatchObject({ kod: 'uschova_nedostupna' })
    expect(await t.nastavenia('aplikacia')).toBe('nejde')
  })
  it('ťuknutie, ktorým sa aplikácia otvorila, počká na obrazovku a otvorí sa raz', async () => {
    const udalosti = [{ cislo: 1, druh: 'zaznelo', kedy: 5, kluce: ['a|d|0'], zaznam: '', dokedy: 0 }]
    const odpovede: Record<string, unknown> = { budiky_zaznelo: { udalosti, ukazane: ['b|d|0'], otvorit: 'a' } }
    const { t, tukni, pocuva } = telefon(odpovede)
    expect(await t.budiky.zaznelo()).toEqual({ udalosti, ukazane: ['b|d|0'] })
    const otvorene: string[] = []
    let otazok = 0
    const zrus = t.pocuvaj({ ukazane: () => otazok++, otvor: (id) => otvorene.push(id) })
    expect([otvorene, otazok]).toEqual([['a'], 1])
    // Ďalšie ťuknutie pri bežiacej aplikácii: najprv sa ohlási, potom sa povie, čo otvoriť; prázdne je zoznam.
    tukni()
    expect([otvorene, otazok]).toEqual([['a'], 2])
    odpovede.budiky_zaznelo = { udalosti: [], ukazane: [], otvorit: '' }
    await t.budiky.zaznelo()
    odpovede.budiky_zaznelo = { udalosti: [], ukazane: [] }
    await t.budiky.zaznelo()
    expect(otvorene).toEqual(['a', ''])
    zrus()
    expect(pocuva()).toBe(false)
  })
  it('nastavenia telefónu: upozornenia, alebo celá stránka aplikácie s batériou', async () => {
    const { t, volania } = telefon({ budiky_stav: { vyrobca: 'samsung' } })
    await t.nastavenia('upozornenia')
    await t.nastavenia('aplikacia')
    expect(volania.map(([, a]) => a)).toEqual([{ aplikacia: false }, { aplikacia: true }])
    expect(await t.jeSamsung()).toBe(true)
  })
})
