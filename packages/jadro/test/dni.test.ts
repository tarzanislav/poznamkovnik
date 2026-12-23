// SPDX-License-Identifier: MPL-2.0
//
// Dôležité dni bez zariadení: kedy je výročie, koľko rokov, kto má kedy meniny a čo je v pláne darčekov (0011).
// Mená aj dátumy sú vymyslené.

import { describe, expect, test } from 'vitest'
import cz from '../../../obsah/meniny/cz.json'
import sk from '../../../obsah/meniny/sk.json'
import zdrobnenineCz from '../../../obsah/meniny/zdrobneniny-cz.json'
import zdrobnenineSk from '../../../obsah/meniny/zdrobneniny-sk.json'
import { datumVRoku, dniRoka, jeJubileum, menoOsoby, minulyPlan, najblizsieDni, najdiMeniny, podobnyDarcek, prehladPlanu } from '../src/dni'
import { planUpozorneni } from '../src/pripomienky'
import { jeTiche, kamVedie } from '../src/pripomienky/plan'
import type { Darcek, DenRoka, NastaveniaPlanu, Osoba, PlanDarcekov, Prilezitost, Upozornenie, Zaznelo } from '../src/rozhranie'

const PASMO = 'Europe/Bratislava'
const DEN = 86_400_000
const utc = (text: string): number => Date.parse(`${text}Z`)
const spolocne = { vytvorene: 0, upravene: 0, vytvoril: 'ja', priestor: 'p', okruh: 'vsetci' } as const
const NASTAVENIA = { kroky_narodenin: [14, 1, 0], kroky_menin: [0] }
let cislo = 0
const osoba = (meno: string, navyse: Partial<Osoba> = {}): Osoba => ({ ...spolocne, id: `o${++cislo}`, meno, ...navyse })
const prilezitost = (nazov: string, navyse: Partial<Prilezitost>): Prilezitost => ({ ...spolocne, id: `r${++cislo}`, druh: 'vyrocie', den: '06-14', nazov, ...navyse })
const darcek = (o: Osoba, nazov: string, navyse: Partial<Darcek> = {}): Darcek => ({ ...spolocne, id: `d${++cislo}`, osoba: o.id, nazov, stav: 'napad', ...navyse })
const dni = (osoby: readonly Osoba[], prilezitosti: readonly Prilezitost[] = [], darceky: readonly Darcek[] = []): readonly DenRoka[] => dniRoka({ osoby, prilezitosti, darceky }, NASTAVENIA)

describe('kedy a koľko rokov', () => {
  test('R48 29. február je v nepriestupnom roku 28. februára, inak je deň vždy ten istý', () => {
    expect([2027, 2028, 2100, 2096].map((r) => datumVRoku('02-29', r))).toEqual(['2027-02-28', '2028-02-29', '2100-02-28', '2096-02-29'])
    const d = dni([osoba('Ela', { narodeniny: '02-29', rok_narodenia: 2016 })])
    expect(najblizsieDni(d, '2027-02-20')[0]).toMatchObject({ datum: '2027-02-28', o: 8, rokov: 11 })
    expect(najblizsieDni(d, '2027-03-01')[0]).toMatchObject({ datum: '2028-02-29', rokov: 12 })
    expect(najblizsieDni(d, '2028-02-29')[0]).toMatchObject({ datum: '2028-02-29', o: 0 })
  })
  test('R48 každý deň roka: najbližší výskyt je dnes alebo do roka a nikdy nie v minulosti', () => {
    for (let i = 0; i < 366; i++) {
      const den = new Date(Date.UTC(2028, 0, 1 + i)).toISOString().slice(5, 10)
      for (const od of ['2026-12-23', '2027-02-28', '2028-02-29', '2028-12-31']) {
        const [v] = najblizsieDni(dni([osoba('X', { narodeniny: den })]), od)
        expect(v!.datum >= od && v!.o >= 0 && v!.o <= 366, `${den} od ${od}`).toBe(true)
      }
    }
  })
  test('R48 vek a jubileum len pri známom roku; v roku narodenia sa vek nehovorí', () => {
    const [katka, bez, dieta] = [osoba('Katka', { narodeniny: '03-12', rok_narodenia: 1977 }), osoba('Eva', { narodeniny: '03-12' }), osoba('Miško', { narodeniny: '12-30', rok_narodenia: 2026 })]
    const v = najblizsieDni(dni([katka, bez, dieta]), '2026-12-23')
    expect(v.map((x) => [x.den.nazov, x.rokov, x.jubileum])).toEqual([['Miško', undefined, false], ['Eva', undefined, false], ['Katka', 50, true]])
    expect([10, 20, 45, 50, 55, 61].map((r) => jeJubileum('narodeniny', r))).toEqual([true, true, false, true, true, false])
    expect([1, 5, 25, 26].map((r) => jeJubileum('vyrocie', r))).toEqual([false, true, true, false])
    expect(jeJubileum('meniny', 50)).toBe(false)
  })
  test('R48 60 dní je od dneška do 59. dňa, od najskoršieho', () => {
    const d = dni([osoba('A', { narodeniny: '12-23' }), osoba('B', { narodeniny: '02-20' }), osoba('C', { narodeniny: '02-21' }), osoba('D', { narodeniny: '12-22' })])
    expect(najblizsieDni(d, '2026-12-23', 60).map((x) => [x.den.nazov, x.o])).toEqual([['A', 0], ['B', 59]])
  })
  test('R48 dvaja rovnakého mena sa líšia priezviskom alebo vzťahom', () => {
    const osoby = [osoba('Eva', { vztah: 'kolegyňa' }), osoba('Eva', { priezvisko: 'Lesná' }), osoba('eva'), osoba('Peter', { vztah: 'brat' })]
    expect(osoby.map((o) => menoOsoby(o, osoby))).toEqual(['Eva (kolegyňa)', 'Eva Lesná', 'eva', 'Peter'])
  })
  test('R48 zosnulý človek má jeden tichý deň bez veku a bez menín', () => {
    const d = dni([osoba('Stará mama', { narodeniny: '01-05', rok_narodenia: 1937, meniny: '07-26', pamiatka: true, kroky_dni: [14, 0] })])
    expect(d).toMatchObject([{ druh: 'pamiatka', ticho: true, kroky: [0] }])
    expect(najblizsieDni(d, '2026-12-23')[0]).toMatchObject({ jubileum: false })
    expect(najblizsieDni(d, '2026-12-23')[0]!.rokov).toBeUndefined()
  })
  test('R48 príležitosť zmazaného človeka a nečitateľný deň sa nepripomínajú; z dvoch vlastných dní menín platí jeden', () => {
    const o = osoba('Peter', { meniny: '06-29', meniny_rucne: ['08-01', '07-01'] })
    const d = dni([o], [prilezitost('Svadba', {}), prilezitost('Prvý deň v práci', { osoba: 'niet' }), prilezitost('Pokazené', { den: '13-40' })])
    expect(d.map((x) => [x.nazov, x.den])).toEqual([['Peter', '07-01'], ['Svadba', '06-14']])
  })
})

describe('meniny', () => {
  const najdi = (meno: string, k: 'SK' | 'CZ' = 'SK') => (k === 'SK' ? najdiMeniny(meno, sk, zdrobnenineSk) : najdiMeniny(meno, cz, zdrobnenineCz))
  test('R49 zdrobneniny, viac slov, diakritika a meno s viacerými dňami', () => {
    expect(najdi('Katka')).toEqual({ meno: 'Katarína', dni: ['11-25'] })
    expect(najdi('zuzka')).toEqual({ meno: 'Zuzana', dni: ['08-11'] })
    expect(najdi('Honza', 'CZ')).toEqual({ meno: 'Jan', dni: ['06-24'] })
    expect(najdi('Káťa', 'CZ')?.meno).toBe('Kateřina')
    expect(najdi('teta Eva')).toEqual({ meno: 'Eva', dni: ['12-24'] })
    expect(najdi('Katarina')).toEqual({ meno: 'Katarína', dni: ['11-25'] })
    expect([najdi('Věrunka', 'CZ')?.meno, najdi('Verunka', 'CZ')?.meno]).toEqual(['Věra', 'Veronika'])
    expect(najdi('Petr', 'CZ')?.dni).toEqual(['02-22', '06-29'])
    expect(najdi('Danka')?.dni).toEqual(['01-03', '04-16'])
    for (const m of ['Stará mama', 'Brunhilda', '', '  ', 'Vlastná']) expect(najdi(m), m).toBeUndefined()
  })
  test.each([['SK', sk, zdrobnenineSk], ['CZ', cz, zdrobnenineCz]] as const)('R49 %s: aspoň 150 zdrobnenín a každá nájde svoje meno', (k, kalendar, tabulka) => {
    const { _popis: _, ...zdrobneniny } = tabulka as Record<string, string>
    const vsetky = Object.entries(zdrobneniny).flatMap(([zaklad, tvary]) => tvary.split(', ').map((t) => [zaklad, t] as const))
    expect(new Set(vsetky.map(([, t]) => t)).size).toBeGreaterThanOrEqual(150)
    const mena = new Set(Object.values(kalendar as Record<string, string>).flatMap((x) => x.split(', ')))
    for (const [zaklad, tvar] of vsetky) {
      expect(mena.has(zaklad), zaklad).toBe(true)
      expect(mena.has(tvar), `${tvar} má vlastné meniny`).toBe(false)
      const dniMena = Object.entries(kalendar).filter(([, x]) => x.split(', ').includes(zaklad)).map(([d]) => d)
      expect(najdi(tvar, k)?.dni, tvar).toEqual(expect.arrayContaining(dniMena))
    }
  })
  test.each([
    ['SK', 'Mária Anna Zuzana Katarína Eva Jana Helena Monika Martina Ivana Lucia Petra Lenka Veronika Michaela Andrea Alena Kristína Daniela Viera Margita Marta Emília Darina Renáta Anastázia Alžbeta Natália Barbora Gabriela Simona Silvia Erika Beáta Ľubica Marcela Iveta Dana Elena Božena Irena Oľga Jarmila Magdaléna Ružena Júlia Terézia Miroslava Jozefína Milena Viktória Dominika Denisa Ingrid Slavomíra Adriana Nikola Nina Ema Sofia Nela Laura Karolína Klaudia Zdenka Soňa Tatiana Valéria Paulína Agnesa Edita Ľudmila Františka Rozália Eliška Sára Tamara Diana Radka Vlasta Blanka Drahomíra Lýdia Hana Stanislava Jaroslava Zlatica Bibiána Sabína Timea Lea Olívia Liliana Alexandra Bianka Stela Vanesa Lívia Linda Dáša', 'Ján Peter Jozef Michal Martin Pavol Miroslav Tomáš Štefan Ladislav Marek Jaroslav Juraj Milan František Vladimír Ľubomír Lukáš Stanislav Jakub Roman Rastislav Branislav Dušan Igor Andrej Róbert Daniel Matej Karol Patrik Ivan Filip Adam Samuel Marián Matúš Dominik Kristián Richard Viliam Rudolf Erik Dávid Viktor Emil Anton Maroš Július Tibor Vojtech Imrich Eduard Radoslav Slavomír Gabriel Adrián Sebastián Oliver Alexander Boris Norbert René Alojz Zoltán Ondrej Ľuboš Pavel Ľudovít Miloš Jaromír Bohuš Mário Denis Marcel Radovan Timotej Šimon Tobias Alex Max Hugo Leo Teo Alan Tadeáš Benjamín Oskar Leonard Vincent Arnold Gejza Bohumil Drahoslav Miloslav Oto Albert Augustín Ignác Kornel Aleš'],
    ['CZ', 'Marie Jana Eva Hana Anna Věra Lenka Kateřina Alena Petra Lucie Jaroslava Ludmila Helena Martina Jitka Zdeňka Jarmila Veronika Ivana Jiřina Michaela Monika Tereza Božena Zuzana Vlasta Markéta Marcela Dagmar Dana Libuše Růžena Miroslava Barbora Irena Pavla Olga Miluše Andrea Kristýna Nikola Iveta Šárka Blanka Milada Zdenka Renata Klára Gabriela Adéla Milena Iva Daniela Radka Eliška Simona Drahomíra Denisa Miloslava Naděžda Stanislava Natálie Květoslava Ilona Romana Karolína Aneta Soňa Štěpánka Emilie Kamila Bohumila Magdaléna Alžběta Radmila Dominika Marta Magda Sabina Julie Viktorie Anežka Ema Sofie Nela Karla Laura Johana Rozálie Erika Žaneta Jolana Světlana Oldřiška Ivona Bohuslava Silvie Alexandra Linda', 'Jiří Jan Petr Josef Pavel Martin Jaroslav Tomáš Miroslav Zdeněk František Václav Michal Milan Karel Jakub Lukáš David Vladimír Ladislav Ondřej Roman Stanislav Marek Radek Daniel Antonín Vojtěch Filip Adam Miloslav Matěj Aleš Jaromír Libor Dominik Patrik Vlastimil Jindřich Oldřich Miloš Rudolf Luboš Robert Štěpán Vít Ivan Dušan Kamil Bohumil Radim Vladislav Richard Matyáš Šimon Viktor Ivo Rostislav Bohuslav Luděk Leoš Vilém Vratislav Alois Tadeáš Denis Marcel Samuel Radovan Bohumír Emil Eduard Erik Otakar Kryštof Jonáš René Dalibor Igor Albert Zbyněk Hynek Alexandr Tobiáš Břetislav Arnošt Oto Hubert Lubomír Felix Oliver Boris Čestmír Gabriel Adrian Mikuláš Artur Julius Norbert Max'],
  ] as const)('%s: sto bežných ženských a sto mužských mien nájde svoj deň', (k, zeny, muzi) => {
    for (const zoznam of [zeny, muzi]) {
      const mena = zoznam.split(' ')
      expect(new Set(mena).size).toBeGreaterThanOrEqual(100)
      expect(mena.filter((m) => najdi(m, k) === undefined)).toEqual([])
    }
  })
})

describe('darčeky', () => {
  const [katka, peter, eva, mama] = [osoba('Katka'), osoba('Peter'), osoba('Eva'), osoba('Stará mama', { pamiatka: true })]
  test('R50 podobný darček: iný tvar slova áno, nápad a iná vec nie', () => {
    const bolo = [darcek(katka, 'Teplé papuče, veľkosť 38', { stav: 'odovzdane', rok: 2024 }), darcek(katka, 'Kniha o vtákoch', { stav: 'kupene' }), darcek(katka, 'Šál', { stav: 'napad' })]
    const n = (x: string): string | undefined => podobnyDarcek(x, bolo)?.nazov
    expect([n('papuče'), n('TEPLE PAPUCE 39'), n('kniha o vtákoch'), n('knihy o vtákoch')]).toEqual([bolo[0]!.nazov, bolo[0]!.nazov, bolo[1]!.nazov, bolo[1]!.nazov])
    expect([n('kniha o rybách'), n('šál'), n('hrnček'), n('38'), n('')]).toEqual([undefined, undefined, undefined, undefined, undefined])
    expect(podobnyDarcek('papuče', bolo, bolo[0]!.id)).toBeUndefined()
  })
  test('R50 plán: súčet, rozpočet, kto nič nemá a kto chýba oproti minulému roku', () => {
    const plan = (sezona: string, osoby: readonly Osoba[], navyse: Partial<PlanDarcekov> = {}): PlanDarcekov => ({ ...spolocne, id: `p${++cislo}`, sezona, osoby: Object.fromEntries(osoby.map((o) => [o.id, 'bez'])), ...navyse })
    const plany = [plan('Vianoce 2024', [mama]), plan('Vianoce 2025', [katka, peter, eva, mama]), plan('Mikuláš 2025', [mama]), plan('vianoce 2026', [katka, peter], { rozpocet: 5000, mena: 'EUR' })]
    const teraz = plany[3]!
    const darceky = [
      darcek(katka, 'papuče', { plan: teraz.id, stav: 'kupene', cena: 2490, mena: 'EUR' }),
      darcek(katka, 'kniha', { plan: teraz.id, stav: 'zabalene', cena: 3000, mena: 'EUR' }),
      darcek(katka, 'čaj', { plan: teraz.id, stav: 'odovzdane', cena: 50000, mena: 'CZK' }),
      darcek(peter, 'čelovka', { plan: teraz.id, cena: 3500, mena: 'EUR' }),
      darcek(eva, 'nie je v pláne', { plan: teraz.id, stav: 'kupene', cena: 100, mena: 'EUR' }),
      darcek(katka, 'k narodeninám', { stav: 'kupene', cena: 100, mena: 'EUR' }),
    ]
    const v = prehladPlanu(teraz, { osoby: [katka, peter, eva, mama], darceky, plany })
    expect(v.ludia.map((x) => [x.osoba.meno, x.darceky.length, x.ma])).toEqual([['Katka', 3, true], ['Peter', 1, false]])
    expect(v.kupene).toEqual([{ suma: 5490, mena: 'EUR' }, { suma: 50000, mena: 'CZK' }])
    expect(v.napady).toEqual([{ suma: 3500, mena: 'EUR' }])
    expect(v.ostava).toBe(-490)
    // Zosnulý človek sa do plánu neponúka.
    expect(v.chybaju.map((o) => o.meno)).toEqual(['Eva'])
    expect([minulyPlan('Vianoce 2026', plany)?.sezona, minulyPlan('Vianoce 2025', plany)?.sezona, minulyPlan('Vianoce', plany), minulyPlan('Krstiny 2026', plany)]).toEqual(['Vianoce 2025', 'Vianoce 2024', undefined, undefined])
  })
})

describe('plán upozornení na dni', () => {
  const plan = (d: readonly DenRoka[], teraz: string, navyse: Partial<NastaveniaPlanu> = {}): readonly Upozornenie[] =>
    planUpozorneni(utc(teraz), { pripomienky: [], terminy: [], dni: d }, { ja: 'ja', pasmo: PASMO, tiche_hodiny: [{ od: '22:00', do: '07:00', dni: [1, 2, 3, 4, 5, 6, 7] }], zaznelo: new Map(), ...navyse })
  const kratko = (p: readonly Upozornenie[]): string[] => p.map((u) => `${new Date(u.kedy).toISOString().slice(0, 16)} ${u.kluc.split('|')[2]} ${u.druh}`)
  const katka = osoba('Katka', { narodeniny: '03-28', rok_narodenia: 1985, meniny: '11-25' })

  test('R51 14 dní vopred, deň vopred a v ten deň o 8:00 miestneho času, aj cez zmenu času; meniny len v ten deň', () => {
    // 28. 3. 2027 sa mení čas; ráno je už letný.
    expect(kratko(plan(dni([katka]), '2027-03-10T12:00', { dopredu: 30 * DEN }))).toEqual(['2027-03-14T07:00 14 den', '2027-03-27T07:00 1 den', '2027-03-28T06:00 0 den'])
    expect(kratko(plan(dni([katka]), '2027-11-20T12:00'))).toEqual(['2027-11-25T07:00 0 den'])
    expect(plan(dni([katka]), '2027-03-10T12:00')[0]).toMatchObject({ kluc: `${katka.id}:narodeniny|2027-03-28|14`, polozky: [{ co: 'den', vyskyt: { datum: '2027-03-28' } }] })
  })
  test('R51 kroky sa dajú zmeniť pri osobe aj vypnúť; 29. februára aj v nepriestupnom roku', () => {
    expect(kratko(plan(dni([osoba('A', { narodeniny: '03-28', kroky_dni: [3] })]), '2027-03-10T12:00', { dopredu: 30 * DEN }))).toEqual(['2027-03-25T07:00 3 den'])
    expect(plan(dni([osoba('B', { narodeniny: '03-28', kroky_dni: [], meniny: '03-28', kroky_menin: [] })]), '2027-03-20T12:00')).toEqual([])
    expect(kratko(plan(dni([osoba('C', { narodeniny: '02-29' })]), '2027-02-26T12:00'))).toEqual(['2027-02-26T12:00 14 den', '2027-02-27T07:00 1 den', '2027-02-28T07:00 0 den'])
  })
  test('R51 kto aplikáciu otvorí neskôr, dozvie sa to raz a podľa toho, čo platí teraz; do zavretej sa to neposiela', () => {
    const d = dni([katka])
    expect(kratko(plan(d, '2027-03-18T12:00'))).toEqual(['2027-03-18T12:00 14 den', '2027-03-27T07:00 1 den', '2027-03-28T06:00 0 den'])
    expect(kratko(plan(d, '2027-03-28T15:00'))).toEqual(['2027-03-28T15:00 0 den'])
    // Dva dni po narodeninách sa to ešte dá dobehnúť, potom už nie.
    expect(kratko(plan(d, '2027-03-30T15:00'))).toEqual(['2027-03-30T15:00 0 den'])
    expect(plan(d, '2027-03-31T05:00')).toEqual([])
    expect(plan(d, '2027-03-28T15:00', { lenBuduce: true })).toEqual([])
    const zaznelo = new Map<string, Zaznelo>(plan(d, '2027-03-28T15:00').flatMap((u) => u.kluce.map((k) => [k, { kedy: 0 }])))
    expect(plan(d, '2027-03-28T16:00', { zaznelo })).toEqual([])
  })
  test('R51 človek zapísaný dnes o svojom dni hneď neruší', () => {
    const d = dni([{ ...katka, vytvorene: utc('2027-03-20T10:00') }])
    expect(kratko(plan(d, '2027-03-20T10:01'))).toEqual(['2027-03-27T07:00 1 den', '2027-03-28T06:00 0 den'])
  })
  test('R51 tiché hodiny: viac vecí naraz po nich, v jednom súhrne', () => {
    const p = plan(dni([katka, osoba('Peter', { narodeniny: '03-28' })]), '2027-03-27T12:00', { tiche_hodiny: [{ od: '20:00', do: '10:00', dni: [1, 2, 3, 4, 5, 6, 7] }] })
    expect(p.map((u) => [new Date(u.kedy).toISOString().slice(0, 16), u.druh, u.polozky.length])).toEqual([['2027-03-27T12:00', 'den', 1], ['2027-03-27T12:00', 'den', 1], ['2027-03-28T08:00', 'po_tichu', 2]])
  })
  test('R51 pamätný deň je bez zvuku a dodatočne sa nepripomína; ťuknutie vedie na človeka', () => {
    const mama = osoba('Stará mama', { narodeniny: '03-28', pamiatka: true })
    const [u] = plan(dni([mama]), '2027-03-20T12:00')
    expect([jeTiche(u!), kamVedie(u)]).toEqual([true, ['dni', mama.id]])
    expect(kratko(plan(dni([mama]), '2027-03-28T21:00', { tiche_hodiny: [] }))).toEqual(['2027-03-28T21:00 0 den'])
    expect(plan(dni([mama]), '2027-03-29T09:00')).toEqual([])
    const svadba = prilezitost('Výročie svadby', { den: '03-28', rok: 2012 })
    const [s] = plan(dni([], [svadba]), '2027-03-20T12:00')
    expect([jeTiche(s!), kamVedie(s)]).toEqual([false, ['dni', svadba.id]])
  })
})
