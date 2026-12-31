// SPDX-License-Identifier: MPL-2.0
// Čo nové od rodiny povie telefón s Androidom po zobudení (0020) a kedy mlčí.
import type { Clen, Jadro, NoveVNakupe, Polozka, Pripomienka } from '@poznamkovnik/jadro'
import { describe, expect, it } from 'vitest'
import { type Nove, ohlasNaPozadi, uzVie, zlozHlasenia } from '../src/lib/ohlas-na-pozadi'
import type { Hlasenie } from '../src/platforma/rozhranie'
import { sk } from '../src/texty/pripomienky/sk'

const clenovia = [{ id: 'mama', meno: 'Mama' }, { id: 'otec', meno: 'Otec' }] as unknown as readonly Clen[]
const vec = (nazov: string, pridal = 'otec', zoznam = 'z1') => ({ id: nazov, nazov, odskrtnute: false, pridal, zoznam }) as Polozka & { zoznam: string }
const uloha = (nazov: string, zvysok: Partial<Pripomienka> = {}) => ({ id: nazov, nazov, priestor: 'r', komu: 'mama', pridelil: 'otec', termin: {}, ...zvysok }) as Pripomienka
const zloz = (n: Partial<Nove>, skryte = false) => zlozHlasenia({ nakup: [], pridelene: [], ...n }, clenovia, skryte, sk)

describe('znenie', () => {
  it('nákup: čo a od koho; od viacerých bez mena, dlhší zoznam skráti', () => {
    expect(zloz({ nakup: [vec('Mlieko'), vec('Chlieb')] })).toEqual([{ kluc: 'nakup', nadpis: 'Nákup', text: 'Do nákupu pribudlo: Mlieko, Chlieb (Otec)', verejny: 'Máš niečo nové v rodine', kam: 'nakupy/z1' }])
    expect(zloz({ nakup: [vec('A'), vec('B', 'dcera'), vec('C'), vec('D'), vec('E')] })[0]!.text).toBe('Do nákupu pribudlo: A, B, C a ešte 2')
  })
  it('pridelené: jedna pripomienka sa otvorí rovno, viac je zoznam', () => {
    expect(zloz({ pridelene: [uloha('Zubár')] })).toEqual([{ kluc: 'pridelene', nadpis: 'Zubár', text: 'Od: Otec', verejny: 'Máš pripomienku', kam: 'pripomienky/Zubár' }])
    expect(zloz({ pridelene: ['A', 'B', 'C', 'D'].map((n) => uloha(n)) })[0]).toMatchObject({ nadpis: '4 pripomienky', text: 'A (Otec), B (Otec), C (Otec) a ešte 1', kam: 'pripomienky/' })
  })
  it('kto nechce ukazovať, o čo ide, nemá v upozornení názov ani meno', () => {
    const von = JSON.stringify(zloz({ nakup: [vec('Tajná vec')], pridelene: [uloha('Tajný lekár')] }, true).map(({ kam: _, ...h }) => h))
    expect(von).not.toMatch(/Tajn|Otec/)
    expect(von).toContain('Niekto z rodiny ti pridelil pripomienku.')
  })
  it('verejná podoba neprezradí nič nikdy', () => {
    for (const h of zloz({ nakup: [vec('Tajná vec')], pridelene: [uloha('Tajný lekár')] })) expect(h.verejny).not.toMatch(/Tajn|Otec/)
  })
})

const sledovane = <T,>(v: () => T) => ({ hodnota: v, pripravene: async () => v() })
const poludnie = new Date(2026, 11, 30, 12).getTime()
/** Zariadenie s jedným zoznamom; `nove` a `ulohy` sa dajú za behu meniť. */
function telefon(zaciatok: Record<string, unknown> = {}, ucet: Record<string, unknown> = {}) {
  const s = { nove: [] as (Polozka & { zoznam: string })[], ulohy: [] as Pripomienka[], nastavenia: new Map<string, unknown>(Object.entries(zaciatok)), povedane: [] as Hlasenie[] }
  const jadro = {
    ja: () => 'mama',
    nastavenia: {
      ucet: sledovane(() => ({ moduly: {}, tiche_hodiny: [], skryt_text_upozorneni: false, ...ucet })),
      zariadenie: (k: string, inak: unknown) => sledovane(() => s.nastavenia.get(k) ?? inak),
      nastavZariadenie: async (k: string, v: unknown) => void s.nastavenia.set(k, v),
    },
    nakup: { nove: sledovane((): readonly NoveVNakupe[] => (s.nove.length ? [{ zoznam: 'z1', priestor: 'r', polozky: s.nove }] : [])) },
    rodina: { priestor: sledovane(() => ({ pripomienky: { vsetky: sledovane(() => s.ulohy) }, terminy: { vsetky: sledovane(() => []) } })), clenovia: sledovane(() => clenovia) },
  } as unknown as Jadro
  return { s, jadro, zobud: async (teraz = poludnie, opakovat = true) => { s.povedane = []; await ohlasNaPozadi(jadro, { ohlas: async ({ hlasenia }) => void (s.povedane = [...hlasenia]) }, sk, teraz, opakovat); return s.povedane.map((h) => h.kluc) } }
}

describe('kedy sa ozve', () => {
  it('raz; znova, až keď pribudne ďalšie', async () => {
    const { s, zobud } = telefon()
    expect(await zobud()).toEqual([])
    s.nove = [vec('Mlieko')]
    s.ulohy = [uloha('Zubár')]
    expect(await zobud()).toEqual(['nakup', 'pridelene'])
    expect(await zobud()).toEqual([])
    s.nove = [vec('Mlieko'), vec('Chlieb')]
    expect(await zobud()).toEqual(['nakup'])
    expect(s.povedane[0]!.text).toContain('Mlieko, Chlieb')
  })
  it('čo bolo v otvorenej aplikácii, to po odchode z nej nehlási', async () => {
    const { s, jadro, zobud } = telefon()
    s.nove = [vec('Mlieko')]
    await uzVie(jadro)
    expect(await zobud()).toEqual([])
  })
  it('v tichých hodinách mlčí a povie to po nich', async () => {
    const { s, zobud } = telefon({}, { tiche_hodiny: [{ od: '21:00', do: '07:00', dni: [1, 2, 3, 4, 5, 6, 7] }] })
    s.nove = [vec('Mlieko')]
    expect(await zobud(new Date(2026, 11, 30, 23, 30).getTime())).toEqual([])
    expect(await zobud(new Date(2026, 11, 31, 7, 10).getTime())).toEqual(['nakup'])
  })
  it('vypnuté voľby a moduly platia aj tu; „každú polhodinu“ pripomína pri každom zobudení', async () => {
    const vypnute = telefon({ 'nakup-zvoni': 'nie', 'pridelene-zvoni': 'nie' })
    vypnute.s.nove = [vec('Mlieko')]
    vypnute.s.ulohy = [uloha('Zubár')]
    expect(await vypnute.zobud()).toEqual([])
    const bezModulov = telefon({}, { moduly: { nakupy: false, pripomienky: false } })
    bezModulov.s.nove = [vec('Mlieko')]
    bezModulov.s.ulohy = [uloha('Zubár')]
    expect(await bezModulov.zobud()).toEqual([])
    const opakovane = telefon({ 'nakup-zvoni': 'opakovane' })
    opakovane.s.nove = [vec('Mlieko')]
    expect([await opakovane.zobud(), await opakovane.zobud()]).toEqual([['nakup'], ['nakup']])
    // Počítač sa pozerá každých pár sekúnd; opakuje, až keď mu to dovolí čas, nové však povie hneď.
    expect(await opakovane.zobud(poludnie, false)).toEqual([])
    opakovane.s.nove = [vec('Mlieko'), vec('Syr')]
    expect(await opakovane.zobud(poludnie, false)).toEqual(['nakup'])
  })
  it('moje vlastné, videné a vybavené pripomienky nie sú novinka', async () => {
    const { s, zobud } = telefon()
    s.ulohy = [uloha('Moja', { pridelil: 'mama' }), uloha('Cudzia', { komu: 'otec', pridelil: 'dcera' }), uloha('Videná', { videne: 1 }), uloha('Hotová', { hotovo_kedy: 1 }), uloha('Všetkým', { komu: undefined })]
    expect(await zobud()).toEqual([])
  })
})
