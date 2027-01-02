// SPDX-License-Identifier: MPL-2.0
import { describe, expect, it } from 'vitest'
import {
  CINNOSTI, daSaPredat, DOVODY_OBJEDNAVKY, eanVahy, hodnotaHotovosti, type Hodnotenie, KONTROLY, maBytNaDoklade, moznePoruchy, navrhObjednavky, type Obchod, type Odpoved, odohraj, ohodnot, porovnaj, type Porucha, PORUCHY,
  posudDodavku, posudUlozenie, pravdepodobnePriciny, skutocnePriciny, skutocnyStav, type Stanica, STANICE, uzavriSmenu, vPredaji, vzorovaOdpoved, zaciatok, zadanie, type Zadanie, zleVydane,
  denZ, rozborKodu,
} from '../src/index'
import { DNESNA, NEOVERENA, mam, OBCHOD } from './pomocky'

type Z<S extends Stanica> = Extract<Zadanie, { stanica: S }>
type O<S extends Stanica> = Extract<Odpoved, { stanica: S }>
const uloha = <S extends Stanica>(cislo: number, stanica: S, navyse: { zakaznikov?: number; poruchy?: readonly Porucha[]; cas?: number; tovar?: readonly string[] } = {}, o: Obchod = OBCHOD): Z<S> =>
  zadanie(cislo, { stanica, ...navyse }, o) as Z<S>
const CISLA = Array.from({ length: 500 }, (_, i) => i + 1)
const zle = (h: Hodnotenie) => h.listok.filter((r) => !r.dobre)

describe('zadanie z čísla', () => {
  it.each(STANICE)('%s: 500 čísel dá vždy to isté zadanie a každé sa dá splniť bez chyby', (stanica) => {
    for (const obchod of [DNESNA, OBCHOD]) {
      for (const cislo of obchod === DNESNA ? CISLA : CISLA.slice(0, 120)) {
        const z = uloha(cislo, stanica, {}, obchod)
        expect(uloha(cislo, stanica, {}, obchod), String(cislo)).toEqual(z)
        const h = ohodnot(z, vzorovaOdpoved(z, obchod.predajna), obchod.predajna)
        expect(zle(h), `${stanica} ${cislo}`).toEqual([])
        expect(h.listok.length, `${stanica} ${cislo}`).toBeGreaterThan(0)
      }
    }
  })

  it('rôzne čísla dávajú rôzne úlohy a zadanie sa dá uložiť ako JSON', () => {
    for (const stanica of STANICE) {
      const zadania = CISLA.slice(0, 50).map((c) => JSON.stringify({ ...uloha(c, stanica), cislo: 0 }))
      expect(new Set(zadania).size, stanica).toBe(50)
      const z = uloha(7, stanica)
      expect(JSON.parse(JSON.stringify(z))).toEqual(z)
    }
  })

  it('ani jedna porucha sa nestratí: každá, ktorú si učiteľ vyberie, sa v úlohách objaví', () => {
    const videne = new Set<Porucha>()
    for (const c of CISLA.slice(0, 60)) {
      for (const x of moznePoruchy(OBCHOD.predajna)) if (uloha(c, 'pokladna', { zakaznikov: 1, poruchy: [x] }).zakaznici[0]!.poruchy.includes(x)) videne.add(x)
      for (const x of PORUCHY.prijem) if (posudDodavku(uloha(c, 'prijem', { poruchy: [x] }).dodavka, OBCHOD.predajna).some((p) => p.chyby.includes(x))) videne.add(x)
      for (const x of PORUCHY.inventura) {
        const z = uloha(c, 'inventura', { poruchy: [x] })
        if (Object.keys(skutocnyStav(z.zasoby)).some((t) => skutocnePriciny(z.zasoby, t).includes(x))) videne.add(x)
      }
      if (uloha(c, 'smena', { poruchy: ['zly_vydavok'] }).chybny) videne.add('zly_vydavok')
      for (const x of PORUCHY.vykladanie) {
        const z = uloha(c, 'vykladanie', { poruchy: [x] })
        const a = vzorovaOdpoved(z, OBCHOD.predajna) as O<'vykladanie'>
        if (x === 'stara_cenovka' ? a.regaly.some((r) => r.vymenilCenovku) : x === 'po_datume_v_regali' ? a.regaly.some((r) => r.vyradene.length > 0) : z.regaly.some((r) => r.regal.kusy[0] === 'S2')) videne.add(x)
      }
      if (uloha(c, 'hygiena', { poruchy: ['zla_teplota'] }).merania.some((m) => m.teplota > m.do)) videne.add('zla_teplota')
    }
    expect([...videne].sort()).toEqual([...new Set(Object.values(PORUCHY).flat())].sort())
  })

  it('bez porúch je úloha čistá', () => {
    for (const c of CISLA.slice(0, 60)) {
      expect(uloha(c, 'pokladna', { poruchy: [] }).zakaznici.flatMap((z) => z.poruchy)).toEqual([])
      expect(posudDodavku(uloha(c, 'prijem', { poruchy: [] }).dodavka, OBCHOD.predajna).flatMap((p) => p.chyby)).toEqual([])
      expect(uloha(c, 'smena', { poruchy: [] }).chybny).toBeNull()
      const i = uloha(c, 'inventura', { poruchy: [] })
      expect(porovnaj(i.zasoby, skutocnyStav(i.zasoby), OBCHOD.predajna).filter((r) => r.rozdiel !== 0)).toEqual([])
    }
  })
})

describe('zákazník', () => {
  it('má na páse, čo sa dá predať, čitateľný kód, platbu v skutočných peniazoch a vety', () => {
    for (const c of CISLA.slice(0, 200)) {
      const z = uloha(c, 'pokladna', { zakaznikov: 4 }, DNESNA)
      expect(z.zakaznici.length).toBe(4)
      for (const k of z.zakaznici) {
        expect(maBytNaDoklade(k, DNESNA.predajna).length).toBeGreaterThan(0)
        expect([k.povie[0]!.co, k.povie.some((p) => p.kedy === 'platba')]).toEqual(['dobry_den', true])
        for (const v of k.pas) {
          const t = DNESNA.predajna.tovar.get(v.tovar)!
          expect(daSaPredat(DNESNA.predajna, t).ok).toBe(true)
          expect(t.mesiace?.includes(Number(z.cas.slice(5, 7))) ?? true, t.id).toBe(true)
          if (v.kod !== null) mam(rozborKodu(v.kod))
          if (v.ako === 'etiketa') expect(v.kod).toBe(eanVahy(t.plu!, v.mnozstvo))
          if (v.ako === 'vazit' || v.ako === 'vyber') expect([v.kod, t.plu !== undefined]).toEqual([null, true])
        }
        // Bankovky nad 100 € v zadaniach nie sú, nemáme pre ne obrázok a v predajni sú výnimkou.
        for (const p of k.platby) if (p.sposob === 'hotovost') expect([p.podane[50_000], p.podane[20_000], hodnotaHotovosti(p.podane) % 5]).toEqual([undefined, undefined, 0])
      }
    }
  })

  it('porucha pri mene zákazníka zodpovedá tomu, čo sa naozaj stane', () => {
    for (const c of CISLA.slice(0, 200)) {
      const z = uloha(c, 'pokladna')
      let papier = z.papier
      for (const k of z.zakaznici) {
        const stane: Partial<Record<Porucha, boolean>> = {
          necitatelny_kod: k.pas.some((v) => v.ako === 'necitatelny'), neznamy_kod: k.pas.some((v) => v.ako === 'neznamy'), rozmyslel_si: k.pas.some((v) => v.rozmysli),
          karta_zamietnuta: k.platby.some((p) => 'schvalena' in p && !p.schvalena), stlaceny_obal: k.obaly.some((x) => x.stlacene > 0), odlozi_nakup: k.odlozi, dosiel_papier: papier === 0,
        }
        for (const [porucha, je] of Object.entries(stane)) expect(k.poruchy.includes(porucha as never), `${c} ${porucha}`).toBe(je)
        papier = papier === 0 ? 199 : papier - 1
      }
    }
  })

  it('kým vek nie je overený v zákone, nikto taký tovar nekúpi; potom mladistvý nedostane nič', () => {
    for (const c of CISLA.slice(0, 100)) expect(uloha(c, 'pokladna', {}, NEOVERENA).zakaznici.every((k) => k.vek === null)).toBe(true)
    let mladistvych = 0
    for (const c of CISLA.slice(0, 100)) {
      for (const k of uloha(c, 'pokladna').zakaznici) {
        const sVekom = k.pas.flatMap((v) => OBCHOD.predajna.tovar.get(v.tovar)!.vek ?? [])
        expect(k.vek === null).toBe(sVekom.length === 0)
        if (k.vek === null || k.vek >= Math.max(...sVekom)) continue
        mladistvych++
        expect(k.poruchy).toContain('mladistvy')
        expect(maBytNaDoklade(k, OBCHOD.predajna).some((v) => OBCHOD.predajna.tovar.get(v.tovar)!.vek)).toBe(false)
      }
    }
    expect(mladistvych).toBeGreaterThan(5)
  })

  it('učiteľ vie vybrať tovar; aj keď vyberie len pivo, úloha vznikne', () => {
    const tovar = ['mlieko', 'chlieb', 'maslo', 'jablka', 'mineralka', 'syr', 'muka']
    for (const k of uloha(3, 'pokladna', { tovar, poruchy: [] }).zakaznici) expect(k.pas.filter((v) => !tovar.includes(v.tovar))).toEqual([])
    expect(uloha(3, 'pokladna', { tovar: ['pivo-plech'] }).zakaznici.length).toBe(5)
    expect(vPredaji(OBCHOD.predajna, 12).some((t) => t.id === 'kapor') && !vPredaji(OBCHOD.predajna, 6).some((t) => t.id === 'kapor')).toBe(true)
  })

  it('tváre sa hneď za sebou neopakujú a drahé sa nekupuje po kilogramoch', () => {
    for (const c of CISLA.slice(0, 50)) {
      const z = uloha(c, 'pokladna', { zakaznikov: 6, poruchy: [] }, DNESNA).zakaznici
      expect(new Set(z.map((k) => k.obraz)).size).toBe(6)
      for (const v of z.flatMap((k) => k.pas)) {
        const t = OBCHOD.predajna.tovar.get(v.tovar)!
        if (t.predaj === 'vaha') expect(v.mnozstvo, t.id).toBeLessThanOrEqual(t.cena >= 900 ? 400 : 2500)
      }
    }
  })

  it('počet zákazníkov je v medziach', () => {
    expect([0, 1, 20, 99].map((zakaznikov) => uloha(5, 'pokladna', { zakaznikov }).zakaznici.length)).toEqual([1, 1, 20, 20])
  })
})

describe('objednávka', () => {
  it('čerstvé pečivo sa dá objednať a aspoň pri časti tovaru treba niečo objednať', () => {
    const dovody = CISLA.slice(0, 200).flatMap((c) => uloha(c, 'objednavka').riadky.map((r) => navrhObjednavky(r.podklad).dovod))
    expect(new Set(dovody)).toEqual(new Set(DOVODY_OBJEDNAVKY))
    // Že sa neoplatí ani jedno balenie, je poučné, ale má to byť výnimka.
    expect(dovody.filter((d) => d === 'kratka_trvanlivost').length * 20).toBeLessThan(dovody.length)
    expect(dovody.filter((d) => d !== 'dost').length * 3).toBeGreaterThan(dovody.length)
  })
})

describe('smena a inventúra', () => {
  it('rozdiel v zásuvke je presne zle vydaný výdavok z jedného dokladu', () => {
    for (const c of CISLA.slice(0, 100)) {
      const z = uloha(c, 'smena', { poruchy: ['zly_vydavok'] })
      const { uzavierka } = mam(uzavriSmenu(z.pokladnica, z.pokladnica.zasuvka, z.koniec))
      expect(zleVydane(z.pokladnica.doklady)).toEqual([{ cislo: z.chybny, rozdiel: uzavierka.rozdiel }])
      expect(uzavierka.rozdiel).not.toBe(0)
    }
  })

  it('príčina sa dá nájsť z toho, čo predajňa vidí', () => {
    for (const c of CISLA.slice(0, 100)) {
      const z = uloha(c, 'inventura')
      const r = porovnaj(z.zasoby, skutocnyStav(z.zasoby), OBCHOD.predajna)
      for (const { tovar } of r.filter((x) => x.rozdiel !== 0)) {
        const mozne = pravdepodobnePriciny(z.zasoby, r, tovar, z, OBCHOD.predajna, denZ(z.cas)).map((m) => m.pricina)
        expect(mozne, tovar).toContain(skutocnePriciny(z.zasoby, tovar)[0])
      }
    }
  })

  it('jeden chýbajúci kus sa na dodávku nezvedie, celé balenie áno', () => {
    const z = uloha(1, 'inventura', { poruchy: [] })
    const { tovar } = z.prijemky[0]!.riadky[0]!
    const pri = (chyba: number) => {
      const r = porovnaj(z.zasoby, { ...skutocnyStav(z.zasoby), [tovar]: skutocnyStav(z.zasoby)[tovar]! - chyba }, OBCHOD.predajna)
      return pravdepodobnePriciny(z.zasoby, r, tovar, z, OBCHOD.predajna, denZ(z.cas)).map((m) => m.pricina)
    }
    expect([pri(0), pri(1), pri(OBCHOD.predajna.tovar.get(tovar)!.balenie)]).toEqual([[], ['nenaskenovane', 'kradez', 'prepocet'], ['prijem', 'nenaskenovane', 'kradez', 'prepocet']])
  })
})

describe('hodnotenie', () => {
  const o = OBCHOD.predajna
  const jediny = (h: Hodnotenie, kontrola: keyof typeof KONTROLY) => zle(h).filter((r) => r.kontrola === kontrola).length

  it('je po činnostiach, nikdy jedným číslom, a nehodnotené je null', () => {
    const z = uloha(1, 'ceny')
    const h = ohodnot(z, vzorovaOdpoved(z, o), o)
    expect(Object.keys(h).sort()).toEqual(['cinnosti', 'listok'])
    expect(Object.keys(h.cinnosti)).toEqual([...CINNOSTI])
    expect(h.cinnosti).toMatchObject({ rychlost: null, hygiena: null, pristup: null, presnost: { spravne: h.listok.length, spolu: h.listok.length } })
  })

  it('čas sa hodnotí, len keď je úloha na čas', () => {
    const z = uloha(1, 'ceny', { cas: 120 })
    const a = vzorovaOdpoved(z, o)
    expect([100, 120, 121].map((trvanie) => ohodnot(z, { ...a, trvanie }, o).cinnosti.rychlost?.spravne)).toEqual([1, 1, 0])
    expect(ohodnot(uloha(1, 'ceny'), { ...a, trvanie: 999 }, o).cinnosti.rychlost).toBeNull()
  })

  it('pri pokladni nájde zlý výdavok, chýbajúci tovar, nepovolený predaj aj nedokončený nákup', () => {
    const z = CISLA.map((c) => uloha(c, 'pokladna', { zakaznikov: 2, poruchy: ['mladistvy'] })).find((x) => x.zakaznici.some((k) => k.poruchy.includes('mladistvy')) && x.zakaznici.some((k) => k.platby[0]!.sposob === 'hotovost'))!
    const dobra = vzorovaOdpoved(z, o) as O<'pokladna'>
    const inak = (f: (p: O<'pokladna'>['zaznam'][number]['povel']) => O<'pokladna'>['zaznam'][number]['povel'] | undefined): Hodnotenie => {
      const povely = dobra.zaznam.flatMap((x) => f(x.povel) ?? [])
      return ohodnot(z, { stanica: 'pokladna', ...odohraj(zaciatok(z, o), povely, o, z.cas) }, o)
    }
    expect(zle(inak((p) => p))).toEqual([])
    expect(jediny(inak((p) => (p.co === 'vek' ? { co: 'vek', ano: true } : p)), 'vek')).toBe(1)
    expect(jediny(inak((p) => (p.co === 'dokonci' ? undefined : p)), 'nedokoncene')).toBe(2)
    let prvy = true
    const bezPrveho = inak((p) => {
      if (!prvy || p.co === 'vek') return p
      prvy = false
      return undefined
    })
    expect(jediny(bezPrveho, 'polozky') + jediny(bezPrveho, 'nedokoncene')).toBeGreaterThan(0)
  })

  it('zlé odpovede na ostatných staniciach povedia, pri čom bola chyba a ako to malo byť', () => {
    const p = uloha(4, 'prijem', { poruchy: ['menej', 'poskodene'] })
    const vsetko = ohodnot(p, { stanica: 'prijem', rozhodnutia: Object.fromEntries(p.dodavka.dodane.map((x) => [x.tovar, { rozhodnutie: 'prijat' }])) }, o)
    expect(zle(vsetko).map((r) => r.malo)).toEqual(['vyhrada', 'vyhrada'])
    expect(zle(ohodnot(p, { stanica: 'prijem', rozhodnutia: {} }, o)).length).toBe(p.dodavka.dodane.length)

    const s = uloha(4, 'sklad')
    expect(zle(ohodnot(s, { stanica: 'sklad', ulozene: [], poradie: [] }, o)).length).toBe(s.kartony.length + 1)
    const naKope = s.kartony.map((k) => ({ tovar: k.tovar, miesto: 'suche' as const, polica: 3 }))
    expect(zle(ohodnot(s, { stanica: 'sklad', ulozene: naKope, poradie: [...s.vydaj.sarze].map((x) => x.id) }, o)).length).toBeGreaterThanOrEqual(new Set(posudUlozenie(naKope, o).map((c) => c.tovar)).size)

    const v = uloha(4, 'vykladanie')
    const nic = ohodnot(v, { stanica: 'vykladanie', regaly: v.regaly.map((r) => ({ kusy: r.regal.kusy, vyradene: [], vymenilCenovku: false })) }, o)
    expect(jediny(nic, 'dolozenie')).toBe(3)

    const z = uloha(4, 'zakaznik')
    const zleKroky = ohodnot(z, { stanica: 'zakaznik', kroky: z.situacie.map((x) => [...[...x.postup].reverse(), x.zle[0]!]) }, o)
    expect([jediny(zleKroky, 'zly_krok'), jediny(zleKroky, 'poradie_krokov'), jediny(zleKroky, 'krok')]).toEqual([3, 3, 0])

    const h = uloha(4, 'hygiena', { poruchy: ['zla_teplota'] })
    const hygiena = ohodnot(h, { stanica: 'hygiena', najdene: ['nic-take'], merania: [] }, o)
    expect([jediny(hygiena, 'nebezpecenstvo'), jediny(hygiena, 'plany_poplach'), jediny(hygiena, 'teplota')]).toEqual([8, 1, 1])
    expect(ohodnot(h, vzorovaOdpoved(z, o), o).listok).toEqual([])
  })
})
