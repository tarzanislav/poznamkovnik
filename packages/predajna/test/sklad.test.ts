// SPDX-License-Identifier: MPL-2.0
import { describe, expect, it } from 'vitest'
import {
  bezchybnaDodavka, cenaZMarze, cenaZPrirazky, cenovka, type Dodavka, type Dodane, doloz, hmotnostKartonu, jednotkovaCena, jeVPoradi, marzaZPrirazky, najnizsiaCena, navrhObjednavky,
  obvyklyDatum, overDodavatelov, percentoZlavy, type PodkladObjednavky, poradieVydaja, posudCenovku, posudDodavku, posudObjednavku, posudUlozenie, PRAZDNE, predaSaZa, prepadnute,
  prijmiSarzu, prirazkaZMarze, rozpisCeny, type Sarza, skladovaKarta, stav, stavSarzi, type Tovar, vezmiSpredu, vydaj, vyrad, vzoroveUlozenie, zapisDoklad, zapisPrijem, zastavene, type Zasoby, zorad,
} from '../src/index'
import { CAS, DNES, DNESNA, mam, O, odmietne, otvorena, t, TOVAR, urob } from './pomocky'

const T = (id: string): Tovar => O.tovar.get(id)!
const prijmi = (z: Zasoby, tovar: string, mnozstvo: number, datum: string | null, zapisane = mnozstvo): Zasoby => prijmiSarzu(z, { tovar, datum, skutocne: mnozstvo, zapisane, cas: CAS, doklad: 'P-1' })

describe('zásoby', () => {
  const z = prijmi(prijmi(prijmi(PRAZDNE, 'jogurt', 10, '2027-03-20'), 'jogurt', 5, '2027-03-12'), 'jogurt', 8, '2027-03-16')

  it('stav je súčet denníka a von ide najprv to, čomu skôr končí dátum', () => {
    expect([stav(z, 'jogurt', 'skutocnost'), stav(z, 'jogurt', 'evidencia'), stav(z, 'mlieko', 'evidencia')]).toEqual([23, 23, 0])
    expect(stavSarzi(z, 'jogurt', 'skutocnost').map((s) => [s.sarza.datum, s.mnozstvo])).toEqual([['2027-03-12', 5], ['2027-03-16', 8], ['2027-03-20', 10]])
    const po = mam(vydaj(z, { tovar: 'jogurt', mnozstvo: 7, druh: 'predaj', cas: CAS }))
    expect(stavSarzi(po, 'jogurt', 'skutocnost').map((s) => [s.sarza.id, s.mnozstvo])).toEqual([['S3', 6], ['S1', 10]])
    expect(po.dennik.slice(3).map((p) => [p.sarza, p.mnozstvo])).toEqual([['S2', -5], ['S3', -2]])
  })

  it('viac, než v predajni naozaj je, sa vydať nedá, evidencia do mínusu ísť môže', () => {
    odmietne(vydaj(z, { tovar: 'jogurt', mnozstvo: 24, druh: 'predaj', cas: CAS }), 'malo_zasob')
    odmietne(vydaj(z, { tovar: 'mlieko', mnozstvo: 1, druh: 'predaj', cas: CAS, plati: 'evidencia' }), 'malo_zasob')
    odmietne(vydaj(z, { tovar: 'jogurt', mnozstvo: 0, druh: 'predaj', cas: CAS }), 'zle_mnozstvo')
    odmietne(vydaj(z, { tovar: 'jogurt', mnozstvo: 1, druh: 'odpis', cas: CAS, sarza: 'S9' }), 'neznama_sarza')
    odmietne(vydaj(z, { tovar: 'jogurt', mnozstvo: 6, druh: 'odpis', cas: CAS, sarza: 'S2' }), 'malo_zasob')
    const malo = prijmi(PRAZDNE, 'mlieko', 12, '2027-03-20', 6)
    const po = mam(vydaj(malo, { tovar: 'mlieko', mnozstvo: 10, druh: 'predaj', cas: CAS }))
    expect([stav(po, 'mlieko', 'skutocnost'), stav(po, 'mlieko', 'evidencia')]).toEqual([2, -4])
  })

  it('tovar po dátume sa nájde, aj keď o ňom evidencia nevie', () => {
    const w = prijmi(prijmi(z, 'muka', 3, '2027-03-01'), 'jogurt', 2, '2027-03-07', 0)
    expect(prepadnute(w, O, DNES).map((p) => [p.sarza.tovar, p.mnozstvo, p.co])).toEqual([['jogurt', 2, 'vyradit'], ['muka', 3, 'stiahnut']])
    expect(prepadnute(w, O, '2027-03-01')).toEqual([])
  })

  it('doklad ubral z oboch stavov, zámena a dvojité skenovanie ich rozídu a vrátenie ide do pôvodnej šarže', () => {
    const w = prijmi(prijmi(z, 'maslo', 10, '2027-04-10'), 'mlieko', 10, '2027-03-20')
    const p = urob(otvorena(), [t('jogurt', 6), t('maslo'), { co: 'medzisucet' }, { co: 'karta', schvalena: true }, { co: 'dokonci' }])
    const d = p.doklady[0]!
    const rovno = mam(zapisDoklad(w, d))
    expect([stav(rovno, 'jogurt', 'skutocnost'), stav(rovno, 'maslo', 'evidencia')]).toEqual([17, 9])
    const zamena = mam(zapisDoklad(w, d, [{ tovar: 'jogurt', mnozstvo: 6 }, { tovar: 'mlieko', mnozstvo: 1 }]))
    expect((['maslo', 'mlieko'] as const).map((x) => [stav(zamena, x, 'skutocnost'), stav(zamena, x, 'evidencia')])).toEqual([[10, 9], [9, 10]])
    expect(zamena.dennik.flatMap((x) => (x.pricina ? [[x.tovar, x.pricina]] : []))).toEqual([['maslo', 'zamena'], ['mlieko', 'zamena']])
    const dvakrat = mam(zapisDoklad(w, d, [{ tovar: 'jogurt', mnozstvo: 3 }, { tovar: 'maslo', mnozstvo: 1 }]))
    expect([stav(dvakrat, 'jogurt', 'skutocnost'), stav(dvakrat, 'jogurt', 'evidencia')]).toEqual([20, 17])
    expect(dvakrat.dennik.find((x) => x.pricina)).toMatchObject({ tovar: 'jogurt', pricina: 'dvakrat', plati: 'evidencia' })
    const nenaskenovane = mam(zapisDoklad(w, d, [...d.riadky, { tovar: 'mlieko', mnozstvo: 2 }]))
    expect(nenaskenovane.dennik.find((x) => x.pricina)).toMatchObject({ tovar: 'mlieko', pricina: 'nenaskenovane', plati: 'skutocnost', mnozstvo: -2 })

    const vrat = (q: typeof p, mnozstvo: number) => urob(q, [{ co: 'vratenie', doklad: d.cislo, polozky: [{ riadok: 1, mnozstvo }], sposob: 'karta', veduci: true }, { co: 'dokonci' }])
    const [p2, p3] = [vrat(p, 5), vrat(vrat(p, 5), 1)]
    const po = mam(zapisDoklad(mam(zapisDoklad(rovno, p2.doklady[1]!)), p3.doklady[2]!))
    expect(stavSarzi(po, 'jogurt', 'skutocnost')).toEqual(stavSarzi(w, 'jogurt', 'skutocnost'))
    odmietne(zapisDoklad(w, p2.doklady[1]!), 'neznama_sarza')
  })

  it('skladová karta má zostatok po každom riadku a neukáže, o čom evidencia nevie', () => {
    const w = mam(vydaj(mam(vydaj(z, { tovar: 'jogurt', mnozstvo: 2, druh: 'strata', cas: CAS, plati: 'skutocnost', pricina: 'kradez' })), { tovar: 'jogurt', mnozstvo: 4, druh: 'predaj', cas: CAS }))
    expect(skladovaKarta(w, 'jogurt').map((r) => r.zostatok)).toEqual([10, 15, 23, 20, 19])
  })
})

describe('príjem', () => {
  const dodavka = bezchybnaDodavka(O, [{ tovar: 'mlieko', mnozstvo: 24 }, { tovar: 'jogurt', mnozstvo: 40 }, { tovar: 'mrazena', mnozstvo: 0 }].filter((x) => O.tovar.has(x.tovar)), 'mliekaren', CAS, 1)
  const so = (tovar: string, zmena: Partial<Dodane>): Dodavka => ({ ...dodavka, dodane: dodavka.dodane.map((x) => (x.tovar === tovar ? { ...x, ...zmena } : x)) })
  const prvy = (d: Dodavka, tovar = 'mlieko') => posudDodavku(d, O).find((p) => p.tovar === tovar)!

  it('bezchybná dodávka každého tovaru sa prijme', () => {
    for (const x of TOVAR) {
      const [p] = posudDodavku(bezchybnaDodavka(O, [{ tovar: x.id, mnozstvo: x.balenie }], x.dodavatel, CAS, 1), O)
      expect([x.id, p!.chyby, p!.spravne, p!.prijat]).toEqual([x.id, [], ['prijat'], x.balenie])
    }
    mam(overDodavatelov(O, DNESNA.dodavatelia))
    odmietne(overDodavatelov(O, DNESNA.dodavatelia.slice(1)), 'neznamy_dodavatel')
  })

  it('každá chyba vedie k inému rozhodnutiu', () => {
    expect(prvy(so('mlieko', { mnozstvo: 12 }))).toMatchObject({ chyby: ['menej'], spravne: ['vyhrada'], prijat: 12 })
    expect(prvy(so('mlieko', { mnozstvo: 36 }))).toMatchObject({ chyby: ['viac'], spravne: ['vyhrada'], prijat: 24 })
    expect(prvy(so('mlieko', { poskodene: 3 }))).toMatchObject({ chyby: ['poskodene'], spravne: ['vyhrada'], prijat: 21 })
    expect(prvy(so('mlieko', { poskodene: 24 }))).toMatchObject({ spravne: ['odmietnut'], prijat: 0 })
    expect(prvy(so('mlieko', { teplota: 9 }))).toMatchObject({ chyby: ['teplota'], spravne: ['odmietnut'] })
    expect(prvy(so('mlieko', { datum: '2027-03-07' }))).toMatchObject({ chyby: ['po_datume'], spravne: ['odmietnut'] })
    expect(prvy(so('mlieko', { datum: '2027-03-12' }))).toMatchObject({ chyby: ['kratky_datum'], spravne: ['odmietnut', 'vyhrada'] })
    // Mlieko vydrží štrnásť dní: päť je ešte dosť, štyri už nie.
    expect([prvy(so('mlieko', { datum: '2027-03-13' })).chyby, prvy(so('mlieko', { datum: DNES })).chyby]).toEqual([[], ['kratky_datum']])
    expect(prvy({ ...dodavka, objednavka: { ...dodavka.objednavka, riadky: [] } })).toMatchObject({ chyby: ['neobjednane'], spravne: ['odmietnut'] })
  })

  it('mrazené smie byť pri preberaní najviac o tri stupne teplejšie', () => {
    const d = bezchybnaDodavka(O, [{ tovar: 'hranolky', mnozstvo: 12 }], 'maso-a-mraz', CAS, 1)
    const pri = (teplota: number | null) => posudDodavku({ ...d, dodane: [{ ...d.dodane[0]!, teplota }] }, O)[0]!.spravne[0]
    expect([-20, -18, -15, -14, 2, null].map(pri)).toEqual(['prijat', 'prijat', 'prijat', 'odmietnut', 'odmietnut', 'odmietnut'])
  })

  it('rozhodnutie má následok: neskontrolovaná dodávka rozíde evidenciu a skutočnosť, výhrada nie', () => {
    const d = so('mlieko', { mnozstvo: 12 })
    const zapis = (mlieko: Parameters<typeof zapisPrijem>[2][string]) => mam(zapisPrijem(PRAZDNE, d, { mlieko, jogurt: { rozhodnutie: 'prijat' } }, O, CAS))
    const zle = zapis({ rozhodnutie: 'prijat' })
    expect([stav(zle.zasoby, 'mlieko', 'skutocnost'), stav(zle.zasoby, 'mlieko', 'evidencia'), zle.prijemka.riadky[0]!.zapisane]).toEqual([12, 24, 24])
    const dobre = zapis({ rozhodnutie: 'vyhrada', mnozstvo: 12 })
    expect([stav(dobre.zasoby, 'mlieko', 'skutocnost'), stav(dobre.zasoby, 'mlieko', 'evidencia')]).toEqual([12, 12])
    const nic = zapis({ rozhodnutie: 'odmietnut' })
    expect([stav(nic.zasoby, 'mlieko', 'skutocnost'), nic.prijemka.riadky[0]!.zapisane, stav(nic.zasoby, 'jogurt', 'evidencia')]).toEqual([0, 0, 40])
    odmietne(zapisPrijem(PRAZDNE, d, { mlieko: { rozhodnutie: 'prijat' } }, O, CAS), 'chyba_rozhodnutie')
    odmietne(zapisPrijem(PRAZDNE, d, { mlieko: { rozhodnutie: 'prijat', mnozstvo: -1 }, jogurt: { rozhodnutie: 'prijat' } }, O, CAS), 'zle_mnozstvo')
    // Prijatý tovar po dátume sa nájde o dva dni v regáli.
    const stary = mam(zapisPrijem(PRAZDNE, so('mlieko', { datum: '2027-03-09' }), { mlieko: { rozhodnutie: 'prijat' }, jogurt: { rozhodnutie: 'prijat' } }, O, CAS)).zasoby
    expect(prepadnute(stary, O, '2027-03-10').map((p) => p.sarza.tovar)).toEqual(['mlieko'])
  })
})

describe('sklad a regál', () => {
  it('nájde zlé miesto, drogériu pri potravinách, ťažké hore a surové nad hotovým', () => {
    const chyby = (...u: [string, 'suche' | 'chladene' | 'mrazene' | 'drogeria', number][]) =>
      posudUlozenie(u.map(([tovar, miesto, polica]) => ({ tovar, miesto, polica })), O).map((c) => [c.tovar, c.chyba, c.pri])
    expect(chyby(['mlieko', 'suche', 0])).toEqual([['mlieko', 'zle_miesto', undefined]])
    expect(chyby(['muka', 'suche', 0], ['wc-cistic', 'suche', 0])).toEqual([['wc-cistic', 'drogeria_pri_potravinach', 'muka']])
    expect(chyby(['muka', 'drogeria', 0], ['wc-cistic', 'drogeria', 0])).toEqual([['muka', 'drogeria_pri_potravinach', 'wc-cistic']])
    expect(chyby(['muka', 'suche', 3])).toEqual([['muka', 'tazke_hore', undefined]])
    expect(hmotnostKartonu(T('muka'))).toBe(10_000)
    expect(chyby(['kura', 'chladene', 2], ['sunka', 'chladene', 1])).toEqual([['kura', 'surove_nad_hotovym', 'sunka']])
    expect(chyby(['kura', 'chladene', 0], ['sunka', 'chladene', 1])).toEqual([])
  })

  it('pre každý tovar naraz existuje uloženie bez chyby', () => {
    expect(posudUlozenie(vzoroveUlozenie(TOVAR), O)).toEqual([])
  })

  const sarze: Record<string, Sarza> = Object.fromEntries([['A', '2027-03-07'], ['B', '2027-03-10'], ['C', '2027-03-15'], ['D', null]].map(([id, datum]) => [id!, { id: id!, tovar: 'jogurt', datum: datum!, prijate: '2027-03-01' }]))
  it('poradie, dokladanie dozadu, vyradenie a kapacita', () => {
    expect([jeVPoradi([sarze.A!, sarze.B!, sarze.D!]), jeVPoradi([sarze.B!, sarze.A!]), poradieVydaja([sarze.D!, sarze.C!, sarze.A!]).map((s) => s.id)]).toEqual([true, false, ['A', 'C', 'D']])
    const r = { tovar: 'jogurt', kapacita: 5, kusy: ['A', 'B'] }
    const { regal, vyradene } = vyrad(r, sarze, T('jogurt'), DNES)
    expect([regal.kusy, vyradene]).toEqual([['B'], ['A']])
    expect(zastavene(mam(doloz(regal, ['C', 'C'], 'dozadu')), sarze)).toEqual([])
    const zle = mam(doloz(regal, ['C', 'C'], 'dopredu'))
    expect([zastavene(zle, sarze), zorad(zle, sarze).kusy]).toEqual([[2], ['B', 'C', 'C']])
    odmietne(doloz(r, ['C', 'C', 'C', 'C'], 'dozadu'), 'plny_regal')
    expect(mam(vezmiSpredu(r, 1))).toEqual({ regal: { ...r, kusy: ['B'] }, kusy: ['A'] })
    odmietne(vezmiSpredu(r, 3), 'malo_zasob')
  })

  it('cenovka má jednotkovú cenu a zľavu z najnižšej ceny za 30 dní', () => {
    expect([jednotkovaCena(T('jogurt')), jednotkovaCena(T('voda-mala')), jednotkovaCena(T('vajcia')), jednotkovaCena(T('jablka')), jednotkovaCena(T('taska'))]).toEqual([
      { cena: 407, za: 'kg' }, { cena: 118, za: 'l' }, { cena: 32, za: 'ks' }, { cena: 179, za: 'kg' }, { cena: 39, za: 'ks' },
    ])
    const historia = [{ od: '2026-10-01', cena: 250 }, { od: '2027-01-10', cena: 180 }, { od: '2027-02-10', cena: 200 }, { od: '2027-02-20', cena: 250 }]
    // Cena 180 platila do 9. februára, okno začína 6. februára, takže sa ráta.
    expect(najnizsiaCena(historia, DNES, 30)).toBe(180)
    expect(najnizsiaCena(historia, '2027-03-20', 30)).toBe(200)
    expect(najnizsiaCena(historia, '2027-04-20', 30)).toBe(250)
    expect(najnizsiaCena([], DNES, 30)).toBeUndefined()
    expect([percentoZlavy(150, 200), percentoZlavy(199, 300), percentoZlavy(210, 200)]).toEqual([25, 33, 0])
    const ma = cenovka(T('kava'), 600)
    expect(ma).toEqual({ tovar: 'kava', cena: 549, jednotkova: { cena: 2196, za: 'kg' }, zlava: { najnizsia: 600, percent: 8 } })
    expect([posudCenovku(ma, ma), posudCenovku({ ...ma, cena: 500, jednotkova: { cena: 2000, za: 'kg' } }, ma), posudCenovku(cenovka(T('kava')), ma)]).toEqual([[], ['cena', 'jednotkova'], ['zlava']])
  })
})

describe('ceny a objednávka', () => {
  it('prirážka a marža nie sú to isté a rozpis vždy sedí', () => {
    expect(rozpisCeny(100, 154, 23)).toEqual({ nakup: 100, rozpatie: 25, zaklad: 125, dan: 29, cena: 154, prirazka: 250, marza: 200 })
    expect([cenaZPrirazky(100, 25, 23), cenaZMarze(100, 20, 23), marzaZPrirazky(250), prirazkaZMarze(200)]).toEqual([154, 154, 200, 250])
    for (const x of TOVAR) {
      const r = rozpisCeny(x.nakup, x.cena, x.dph)
      expect(r.nakup + r.rozpatie + r.dan, x.id).toBe(x.cena)
      expect(r.prirazka, x.id).toBeGreaterThan(r.marza)
    }
  })

  const p: PodkladObjednavky = { predaje: [10, 12, 8, 10, 10, 9, 11], zasoba: 15, naCeste: 0, lehota: 2, interval: 3, poistna: 10, balenie: 12 }
  it('objedná, čo sa predá do ďalšej dodávky, v celých baleniach', () => {
    expect(predaSaZa(p, 5)).toBe(50)
    expect(navrhObjednavky(p)).toEqual({ balenia: 4, mnozstvo: 48, chyba: 45, dovod: 'podla_predaja' })
    expect(navrhObjednavky({ ...p, naCeste: 24 })).toMatchObject({ balenia: 2, chyba: 21 })
    expect(navrhObjednavky({ ...p, zasoba: 60 })).toEqual({ balenia: 0, mnozstvo: 0, chyba: 0, dovod: 'dost' })
    expect(navrhObjednavky({ ...p, predaje: [] })).toMatchObject({ balenia: 0 })
  })

  it('trvanlivosť objednávku zastropuje a posudok povie, čo by sa stalo', () => {
    expect(navrhObjednavky({ ...p, trvanlivost: 3 })).toEqual({ balenia: 2, mnozstvo: 24, chyba: 45, dovod: 'obmedzila_trvanlivost' })
    expect(navrhObjednavky({ ...p, balenie: 60, trvanlivost: 3 })).toMatchObject({ balenia: 0, dovod: 'kratka_trvanlivost' })
    expect(posudObjednavku(p, 48)).toEqual({ vysledok: 'dobre', kolko: 0 })
    expect(posudObjednavku(p, 60)).toEqual({ vysledok: 'dobre', kolko: 0 })
    expect(posudObjednavku(p, 24)).toEqual({ vysledok: 'prazdny_regal', kolko: 24 })
    expect(posudObjednavku(p, 84)).toEqual({ vysledok: 'odpis', kolko: 24 })
    expect(posudObjednavku(p, 50)).toEqual({ vysledok: 'nie_balenie', kolko: 2 })
    expect(posudObjednavku({ ...p, trvanlivost: 3 }, 36)).toEqual({ vysledok: 'odpis', kolko: 12 })
  })

  it('obvyklý dátum vychádza z trvanlivosti', () => {
    expect([obvyklyDatum(T('jogurt'), DNES), obvyklyDatum(T('banany'), DNES)]).toEqual(['2027-04-01', null])
  })
})
