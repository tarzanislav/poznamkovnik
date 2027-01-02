// SPDX-License-Identifier: MPL-2.0
import { casTerminu, dalsiVyskyt, type MiestnyTermin, type Pripomienka, type Termin } from '@poznamkovnik/jadro'
import { describe, expect, it, vi } from 'vitest'
import { zoradModuly } from '../src/lib/lista.svelte'
import { kategoriaPodlaNazvu, kedySlovom, opakovanieSlovom, pravidloPreDen, prvyVyskyt, rozdelPripomienky, rozdelTerminy, volbyOpakovania } from '../src/moduly/pripomienky/logika'
import { najblizsiDen, zostavNavrh } from '../src/moduly/pripomienky/navrh'
import { rozpoznaj } from '../src/moduly/pripomienky/rozpoznaj'
import { MODULY } from '../src/moduly/register'
import { sk } from '../src/texty/pripomienky/sk'

// Register pozná obrazovky a tie platformu; tá sa už pri načítaní pýta prehliadača, ktorý tu nie je.
vi.mock('../src/platforma', () => ({ platforma: {} }))

const PASMO = new Intl.DateTimeFormat().resolvedOptions().timeZone
/** Streda. */
const TERAZ = new Date(2026, 11, 23, 14, 19).getTime()
const termin = (datum: string, cas?: string) => ({ datum, cas, pasmo: PASMO })
let n = 0
const p = (datum: string, cas?: string, navyse: Partial<Pripomienka> = {}) => ({ id: `p${n++}`, nazov: `${datum} ${cas ?? ''}`.trim(), termin: termin(datum, cas), predstihy: [0], stav: 'aktivna', ...navyse }) as Pripomienka
const mena = (v: readonly { readonly nazov: string }[]) => v.map((x) => x.nazov)
const vidno = (t: string) => t.replaceAll('\u00a0', ' ')

describe('skupiny', () => {
  it('zmeškané, dnes, zajtra a neskôr; celodenná je zmeškaná až na druhý deň', () => {
    const v = rozdelPripomienky([p('2027-01-14', '08:30'), p('2026-12-24', '07:00'), p('2026-12-23'), p('2026-12-23', '18:00'), p('2026-12-23', '14:18'), p('2026-12-22'), p('2026-12-24')], TERAZ)
    expect(v.skupiny.map((s) => [s.id, mena(s.veci)])).toEqual([
      ['zmeskane', ['2026-12-22', '2026-12-23 14:18']],
      ['dnes', ['2026-12-23', '2026-12-23 18:00']],
      ['zajtra', ['2026-12-24 07:00', '2026-12-24']],
      ['neskor', ['2027-01-14 08:30']],
    ])
  })
  it('odložená je tam, kam ju človek odložil; vybavené sú od najnovšej', () => {
    const v = rozdelPripomienky([p('2026-12-22', '08:00', { stav: 'odlozena', odlozene_do: new Date(2026, 11, 24, 8).getTime() }), p('2026-12-20', '08:00', { stav: 'hotova', hotovo_kedy: 1 }), p('2026-12-21', '08:00', { stav: 'hotova', hotovo_kedy: 2 })], TERAZ)
    expect(v.skupiny.map((s) => s.id)).toEqual(['zajtra'])
    expect(mena(v.vybavene)).toEqual(['2026-12-21 08:00', '2026-12-20 08:00'])
  })
  it('do 30 dní patrí aj to, čo je po termíne', () => {
    const t = (d: string) => ({ id: d, nazov: d, do: d }) as Termin
    const v = rozdelTerminy([t('2027-01-23'), t('2027-01-22'), t('2026-12-01')], TERAZ)
    expect([mena(v.do30), mena(v.neskor)]).toEqual([['2026-12-01', '2027-01-22'], ['2027-01-23']])
  })
})

describe('slovom', () => {
  it('dnes, zajtra, deň v týždni a iný rok', () => {
    const slovom = (d: string, c?: string) => vidno(kedySlovom({ datum: d, cas: c }, TERAZ, 'sk-SK', sk))
    expect(slovom('2026-12-23', '18:00')).toBe('dnes 18:00')
    expect(slovom('2026-12-24')).toBe('zajtra')
    expect(slovom('2027-01-14', '08:30')).toBe('štvrtok 14. 1. 8:30')
    expect(slovom('2027-07-14')).toBe('streda 14. 7. 2027')
  })
  it('opakovanie', () => {
    const slovom = (r: string, d = '2026-12-28') => opakovanieSlovom(termin(d), r, sk)
    expect(slovom('FREQ=DAILY')).toBe('každý deň')
    expect(slovom('FREQ=WEEKLY')).toBe('každý týždeň: pondelok')
    expect(slovom('FREQ=WEEKLY;BYDAY=MO,WE')).toBe('každý týždeň: po, st')
    expect(slovom('FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR')).toBe('každý pracovný deň')
    expect(slovom('FREQ=MONTHLY;BYDAY=1MO')).toBe('každý mesiac: prvý pondelok')
    expect(slovom('FREQ=MONTHLY;INTERVAL=3;BYMONTHDAY=-1')).toBe('každé 3 mesiace: posledný deň')
    expect(slovom('FREQ=YEARLY')).toBe('každý rok')
    expect(slovom('FREQ=SECONDLY')).toBe('opakuje sa')
  })
})

describe('opakovanie', () => {
  it('prvý výskyt ešte len bude; pravidlo bez dňa si ho nedomyslí', () => {
    const prvy = (r: string, od?: string, cas?: string) => prvyVyskyt(r, od, cas, TERAZ)
    expect(prvy('FREQ=DAILY', undefined, '07:00')).toBe('2026-12-24')
    expect(prvy('FREQ=DAILY', undefined, '18:00')).toBe('2026-12-23')
    expect(prvy('FREQ=MONTHLY;BYDAY=1MO', undefined, '18:00')).toBe('2027-01-04')
    // Interval sa ráta až od prvého výskytu.
    expect(prvy('FREQ=WEEKLY;INTERVAL=2;BYDAY=MO')).toBe('2026-12-28')
    expect(prvy('FREQ=WEEKLY;BYDAY=MO', '2027-02-01')).toBe('2027-02-01')
    expect(prvy('FREQ=MONTHLY')).toBeUndefined()
    expect(prvy('FREQ=YEARLY', '2027-01-14')).toBe('2027-01-14')
  })
  it('ponuka pre zvolený deň pozná posledný deň aj posledný pondelok v mesiaci', () => {
    expect(volbyOpakovania('2026-12-28', undefined)).toContain('FREQ=MONTHLY;BYDAY=-1MO')
    expect(volbyOpakovania('2026-12-31', undefined)).toContain('FREQ=MONTHLY;BYMONTHDAY=-1')
    expect(volbyOpakovania('2026-12-07', 'FREQ=DAILY;INTERVAL=3').at(-1)).toBe('FREQ=DAILY;INTERVAL=3')
    expect(new Set(volbyOpakovania('2026-12-31', 'FREQ=DAILY')).size).toBe(volbyOpakovania('2026-12-31', undefined).length)
  })
})

describe('29. február', () => {
  const POSLEDNY = 'FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=-1'
  const roky = (r: string, datum: string, kolko: number) => {
    const von = [datum]
    for (let t: MiestnyTermin = termin(datum); von.length < kolko; von.push(t.datum)) t = dalsiVyskyt(t, r, casTerminu(t))!
    return von
  }
  it('„každý rok“ je v nepriestupnom roku 28. 2.; platí to v okne aj v zápise jedným riadkom', () => {
    const v = volbyOpakovania('2028-02-29', undefined)
    expect(v.at(-1)).toBe(POSLEDNY)
    expect(v).not.toContain('FREQ=YEARLY')
    expect(roky(POSLEDNY, '2028-02-29', 6)).toEqual(['2028-02-29', '2029-02-28', '2030-02-28', '2031-02-28', '2032-02-29', '2033-02-28'])
    const navrh = (text: string) => zostavNavrh(text, rozpoznaj(text, 'sk', new Date(TERAZ)), 'sk', TERAZ)
    expect(navrh('29. 2. narodeniny každý rok')).toEqual({ nazov: 'Narodeniny', datum: '2028-02-29', cas: undefined, opakovanie: POSLEDNY })
    expect(navrh('28. 2. narodeniny každý rok')).toMatchObject({ datum: '2027-02-28', opakovanie: 'FREQ=YEARLY' })
    expect(navrh('29. 2. kontrola každé 2 roky').opakovanie).toBe('FREQ=YEARLY;INTERVAL=2;BYMONTH=2;BYMONTHDAY=-1')
  })
  it('po „Hotovo“ je vec na 28. 2. a v ponuke ostane jediné „každý rok“', () => {
    const v = volbyOpakovania('2029-02-28', POSLEDNY)
    expect(v.filter((r) => r && opakovanieSlovom(termin('2029-02-28'), r, sk) === 'každý rok')).toEqual([POSLEDNY])
    expect(pravidloPreDen(POSLEDNY, '2029-02-28', '2029-03-05')).toBe('FREQ=YEARLY')
    expect(pravidloPreDen('FREQ=YEARLY', '2027-03-05', '2028-02-29')).toBe(POSLEDNY)
  })
})

describe('zmena dňa opakovanej veci', () => {
  it('pravidlo sa posunie s dňom a ostane toho istého druhu', () => {
    // 14. je druhý štvrtok, 31. posledný deň aj posledná nedeľa: ponuka má na každý deň iný počet riadkov.
    expect(pravidloPreDen('FREQ=YEARLY', '2027-01-14', '2027-01-31')).toBe('FREQ=YEARLY')
    expect(pravidloPreDen('FREQ=WEEKLY;BYDAY=TH', '2027-01-14', '2027-01-31')).toBe('FREQ=WEEKLY;BYDAY=SU')
    expect(pravidloPreDen('FREQ=MONTHLY;BYDAY=2TH', '2027-01-14', '2027-01-04')).toBe('FREQ=MONTHLY;BYDAY=1MO')
    expect(pravidloPreDen('FREQ=MONTHLY;BYMONTHDAY=-1', '2027-01-31', '2027-02-28')).toBe('FREQ=MONTHLY;BYMONTHDAY=-1')
    // Čo nový deň nemá, ostane aspoň mesačné.
    expect(pravidloPreDen('FREQ=MONTHLY;BYMONTHDAY=-1', '2027-01-31', '2027-01-14')).toBe('FREQ=MONTHLY;BYMONTHDAY=14')
    expect(pravidloPreDen('FREQ=YEARLY;INTERVAL=2', '2027-03-05', '2028-02-29')).toBe('FREQ=YEARLY;INTERVAL=2;BYMONTH=2;BYMONTHDAY=-1')
    // Vlastné pravidlo a „neopakovať“ sa nemenia.
    expect(pravidloPreDen('FREQ=DAILY;INTERVAL=3', '2027-01-14', '2027-01-31')).toBe('FREQ=DAILY;INTERVAL=3')
    expect(pravidloPreDen('', '2027-01-14', '2027-01-31')).toBe('')
  })
})

describe('návrh z jedného riadka', () => {
  const navrh = (text: string, lenDatum = false) => zostavNavrh(text, rozpoznaj(text, 'sk', new Date(TERAZ)), 'sk', TERAZ, lenDatum)
  it('na nič sa nepýta: „o piatej“ je poobede, napísané „5:00“ platí presne', () => {
    expect(navrh('zajtra o piatej zubár')).toEqual({ nazov: 'Zubár', datum: '2026-12-24', cas: '17:00', opakovanie: undefined })
    expect(navrh('zajtra 5:00 na letisko')).toMatchObject({ nazov: 'Na letisko', cas: '05:00' })
  })
  it('samotná hodina je dnes, ak ešte len bude, inak zajtra', () => {
    expect(navrh('18:00 kino').datum).toBe('2026-12-23')
    expect(navrh('7:00 vstať').datum).toBe('2026-12-24')
    expect(najblizsiDen('14:19', TERAZ)).toBe('2026-12-24')
  })
  it('bez dňa a času nevznikne nič', () => {
    expect(navrh('kúpiť mlieko')).toEqual({ nazov: 'Kúpiť mlieko', datum: undefined, cas: undefined, opakovanie: undefined })
  })
  it('pri termíne sa berie len deň, zvyšok ostane v názve', () => {
    expect(navrh('STK 15. 3. 2027 o 8:00', true)).toMatchObject({ nazov: 'STK o 8:00', datum: '2027-03-15', cas: undefined })
  })
  it('druh termínu podľa názvu, inak „iné“', () => {
    expect(['STK auto', 'Pas dieťa', 'Pasta', 'Poistenie domu', 'Zubárka', 'TÜV', 'техосмотр', 'Mäsiarstvo'].map(kategoriaPodlaNazvu)).toEqual(['stk', 'doklad', 'ine', 'poistka', 'zubar', 'stk', 'stk', 'ine'])
  })
  it('očkovanie zvieraťa patrí veterinárovi, človeka lekárovi', () => {
    expect(['očkovanie psa', 'Prehliadka mačky', 'očkování kočky', 'dog vaccination', 'Impfung Hund', 'прививка собаке'].map(kategoriaPodlaNazvu)).toEqual(Array(6).fill('veterinar'))
    expect(['očkovanie', 'očkovanie Petra', 'preventívna prehliadka', 'прививка котлеты', 'vaccination'].map(kategoriaPodlaNazvu)).toEqual(Array(5).fill('lekar'))
    expect(['krmivo pre psa', 'zubár a pes'].map(kategoriaPodlaNazvu)).toEqual(['ine', 'zubar'])
  })
})

describe('lišta', () => {
  const ids = (v: readonly { readonly id: string }[]) => v.map((m) => m.id)
  it('predvolene poznámky, nákupy, pripomienky a prehľad, ostatné pod Viac; rodina je hneď nad nastaveniami', () => {
    expect(ids(zoradModuly(MODULY, [])).slice(0, 4)).toEqual(['poznamky', 'nakupy', 'pripomienky', 'prehlad'])
    expect(ids(MODULY).slice(-2)).toEqual(['rodina', 'nastavenia'])
  })
  it('modul, ktorý pribudol s novou verziou, ide za tie, ktoré si človek zoradil', () => {
    expect(ids(zoradModuly([{ id: 'a' }, { id: 'nove' }, { id: 'b' }], ['b', 'zaniknute', 'a']))).toEqual(['b', 'a', 'nove'])
  })
  it('vypnúť sa nedá to, bez čoho by sa človek nedostal k poznámkam, účtu a nastaveniam', () => {
    expect(ids(MODULY.filter((m) => m.daSaVypnut))).toEqual(['nakupy', 'pripomienky', 'nastenka', 'recepty', 'dni', 'rozpocet', 'napady', 'hry', 'ucitel'])
  })
})
