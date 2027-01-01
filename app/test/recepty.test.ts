// SPDX-License-Identifier: MPL-2.0
import { kolkoPolozky, mnozstvoPolozky, type Polozka, pridajPrispevky, type Surovina } from '@poznamkovnik/jadro'
import { describe, expect, it } from 'vitest'
import { odpocet, useky } from '../src/moduly/recepty/cas'
import { JEDNOTKY, textMiery } from '../src/moduly/recepty/jednotky'
import { nazovNaZoznam, novaPolozka, planReceptov, scitajSuroviny, type VarenyRecept, type VecNaNakup, zCohoJe, zReceptov } from '../src/moduly/recepty/nakup'
import { najdeRecept, surovinyKroku } from '../src/moduly/recepty/krok'
import { jePecenie, prepocitaj } from '../src/moduly/recepty/porcie'
import { receptAkoText, riadokSuroviny, rozoberSurovinu, rozoberSuroviny, textSurovin } from '../src/moduly/recepty/suroviny'
import { jeCelyRecept, krokyZTextu, rozdelText } from '../src/moduly/recepty/text-receptu'
import { dniTyzdna, jeDatum, pondelok, rozsahTyzdna, volneJedlo } from '../src/moduly/recepty/tyzden'
import { priradId, rovnake, spoj, zmenaReceptu } from '../src/moduly/recepty/uprava'
import { type Jazyk, JAZYKY } from '../src/texty/jazyky'
import { cs } from '../src/texty/recepty/cs'
import { de } from '../src/texty/recepty/de'
import { en } from '../src/texty/recepty/en'
import { ru } from '../src/texty/recepty/ru'
import { sk, type TextyReceptov } from '../src/texty/recepty/sk'

const T: Readonly<Record<Jazyk, TextyReceptov>> = { sk, cs, en, de, ru }
const KOD: Readonly<Record<Jazyk, string>> = { sk: 'sk-SK', cs: 'cs-CZ', en: 'en-GB', de: 'de-DE', ru: 'ru-RU' }

describe('riadok suroviny', () => {
  it.each<[string, string, string?]>([
    // [napísané, množstvo jednotka | názov | poznámka]
    ['200 g múky', '200 g|múky'],
    ['2 vajcia', '2|vajcia'],
    ['štipka soli', 'stipka|soli'],
    ['- 1/2 kg zemiakov', '0.5 kg|zemiakov'],
    ['1 1/2 hrnčeka mlieka', '1.5 hrncek|mlieka'],
    ['1½ PL oleja', '1.5 lyzica|oleja'],
    ['½ ČL sódy', '0.5 lyzicka|sódy'],
    ['2-3 strúčiky cesnaku', '2-3 strucik|cesnaku'],
    ['2 až 3 lyžice medu', '2-3 lyzica|medu'],
    ['1,5 l vývaru', '1.5 l|vývaru'],
    ['200g masla (zmäknutého)', '200 g|masla|zmäknutého'],
    ['200 g hladkej múky, preosiatej', '200 g|hladkej múky|preosiatej'],
    ['20 dkg cukru', '20 dkg|cukru'],
    ['1 polievková lyžica octu', '1 lyzica|octu'],
    ['2 kávové lyžičky škorice', '2 lyzicka|škorice'],
    ['pol hrnčeka vody', '0.5 hrncek|vody'],
    ['štvrť litra mlieka', '0.25 l|mlieka'],
    ['pol kila mletého mäsa', '0.5 kg|mletého mäsa'],
    ['hrsť orechov', '1 hrst|orechov'],
    ['1 balíček prášku do pečiva', '1 bal|prášku do pečiva'],
    ['1 vanilkový cukor', '1|vanilkový cukor'],
    ['3 ks vajec', '3|vajec'],
    ['soľ podľa chuti', '|soľ|podľa chuti'],
    ['soľ, čierne korenie, rasca', '|soľ, čierne korenie, rasca'],
    ['múka 200 g', '200 g|múka'],
    ['vajcia: 3', '3|vajcia'],
    ['cca 150 ml vody', '150 ml|vody|cca'],
    ['maslo na vymastenie', '|maslo na vymastenie'],
    ['múka 00', '|múka 00'],
    ['100% kakao', '|100% kakao'],
    // česky
    ['3 lžíce cukru', '3 lyzica|cukru'],
    ['1 lžička skořice', '1 lyzicka|skořice'],
    ['půl hrnku mouky', '0.5 hrncek|mouky'],
    ['2 stroužky česneku', '2 strucik|česneku'],
    ['špetka soli', 'stipka|soli'],
    ['sůl dle chuti', '|sůl|dle chuti'],
    // anglicky
    ['1 cup plain flour', '1 hrncek|plain flour'],
    ['2 tbsp olive oil', '2 lyzica|olive oil'],
    ['1/4 tsp. salt', '0.25 lyzicka|salt'],
    ['a pinch of salt', 'stipka|salt'],
    ['half a cup of milk', '0.5 hrncek|milk'],
    ['8 oz cream cheese, softened', '8 oz|cream cheese|softened'],
    ['3 cloves garlic, finely chopped', '3 strucik|garlic|finely chopped'],
    ['salt and pepper to taste', '|salt and pepper|to taste'],
    // nemecky
    ['250 g Mehl', '250 g|Mehl'],
    ['2 EL Öl', '2 lyzica|Öl'],
    ['1 Prise Salz', '1 stipka|Salz'],
    ['1 Pck. Backpulver', '1 bal|Backpulver'],
    ['3 Eier (Größe M)', '3|Eier|Größe M'],
    // rusky
    ['Мука — 200 г', '200 g|Мука'],
    ['2 ст. л. сахара', '2 lyzica|сахара'],
    ['1 ч.л. соды', '1 lyzicka|соды'],
    ['3 яйца', '3|яйца'],
    ['1 стакан молока', '1 hrncek|молока'],
    ['соль — по вкусу', '|соль|по вкусу'],
    ['Яйца - 2 шт.', '2|Яйца'],
    // Druhá miera a súčet
    ['1 a 1/2 hrnčeka cukru', '1.5 hrncek|cukru'],
    ['150g/1 hrnček orechov', '150 g|orechov|1 hrnček'],
    ['1 lyžica (15 g) masla', '1 lyzica|masla|15 g'],
    ['1 l + 200 ml vody', '|1 l + 200 ml vody'],
    ['250 ml smotany na šľahanie (33 %)', '250 ml|smotany na šľahanie|33 %'],
  ])('%s', (napisane, ma) => {
    const s = rozoberSurovinu(napisane)!
    const miera = [[s.mnozstvo, s.mnozstvo_do].filter(Boolean).join('-'), s.jednotka].filter(Boolean).join(' ')
    expect([miera, s.nazov, s.poznamka].filter((x) => x !== undefined).join('|')).toBe(ma)
  })

  it('riadok na úpravu dá po rozobratí presne tú istú surovinu, v každom jazyku a pri každej miere', () => {
    for (const j of JAZYKY) {
      for (const jednotka of [undefined, ...JEDNOTKY])
        for (const mnozstvo of ['0.25', '0.333', '0.5', '1', '1.5', '2', '3', '5', '21', '250']) {
          const s = { nazov: 'surovina', mnozstvo, ...(jednotka === undefined ? {} : { jednotka }), poznamka: 'jemne' }
          const riadok = riadokSuroviny(s, T[j].jednotky, KOD[j])
          const spat = rozoberSurovinu(riadok)!
          expect({ ...spat, mnozstvo: Number(spat.mnozstvo).toFixed(2) }, `${j}: ${riadok}`).toEqual({ ...s, mnozstvo: Number(mnozstvo).toFixed(2) })
        }
      for (const s of [{ nazov: 'sol', jednotka: 'stipka' }, { nazov: 'sol', poznamka: 'podľa chuti' }, { nazov: 'dzem', poznamka: 'marhuľový' }, { nazov: 'cesnak', mnozstvo: '2', mnozstvo_do: '3', jednotka: 'strucik' }]) expect(rozoberSurovinu(riadokSuroviny(s, T[j].jednotky, KOD[j])), j).toEqual(s)
    }
  })

  it('časti receptu a dve suroviny v jednom riadku', () => {
    const text = 'Cesto:\n200 g múky\n2 vajcia, 3 PL cukru\n\nNa plnku:\n• 1,5 l mlieka'
    const s = rozoberSuroviny(text)
    expect(s.map((x) => [x.skupina, x.mnozstvo, x.nazov])).toEqual([['Cesto', '200', 'múky'], ['Cesto', '2', 'vajcia'], ['Cesto', '3', 'cukru'], ['Na plnku', '1.5', 'mlieka']])
    expect(textSurovin(s, sk.jednotky, KOD.sk)).toBe('Cesto:\n200 g múky\n2 vajcia\n3 lyžice cukru\nNa plnku:\n1,5 l mlieka')
    expect(rozoberSuroviny(textSurovin(s, sk.jednotky, KOD.sk))).toEqual(s)
  })

  it('celý zoznam v jednom riadku', () => {
    expect(rozoberSuroviny('200 g ryže, 1 l mlieka, 3 vajcia, soľ').map((s) => s.nazov)).toEqual(['ryže', 'mlieka', 'vajcia', 'soľ'])
    expect(rozoberSuroviny('3 žĺtky + 1 celé vajce').map((s) => [s.mnozstvo, s.nazov])).toEqual([['3', 'žĺtky'], ['1', 'celé vajce']])
    expect(rozoberSuroviny('1 l + 200 ml vody')).toEqual([{ nazov: '1 l + 200 ml vody' }])
  })

  it('miera v jazyku aplikácie a so správnym tvarom', () => {
    const m = (j: Jazyk, mnozstvo: string, jednotka?: string, do_?: string) => textMiery({ mnozstvo, ...(jednotka ? { jednotka } : {}), ...(do_ ? { mnozstvo_do: do_ } : {}) }, T[j].jednotky, KOD[j])
    expect(['0.5', '1', '1.5', '2', '5'].map((n) => m('sk', n, 'lyzica'))).toEqual(['½ lyžice', '1 lyžica', '1½ lyžice', '2 lyžice', '5 lyžíc'])
    expect(JAZYKY.map((j) => m(j, '2', 'lyzica'))).toEqual(['2 lyžice', '2 PL', '2 tbsp', '2 EL', '2 ст. л.'])
    expect(JAZYKY.map((j) => m(j, '1.5', 'kg'))).toEqual(['1,5 kg', '1,5 kg', '1.5 kg', '1,5 kg', '1,5 кг'])
    expect(['0.5', '1', '1.5', '3'].map((n) => m('en', n, 'hrncek'))).toEqual(['½ cup', '1 cup', '1½ cups', '3 cups'])
    expect(m('sk', '2', 'strucik', '3')).toBe('2 – 3 strúčiky')
    expect(m('sk', '0.333', 'hrncek')).toBe('⅓ hrnčeka')
    expect(m('ru', '21', 'strucik')).toBe('21 зубчик')
  })
})

describe('porcie', () => {
  // Z koľkých porcií, na koľko, čo je v recepte, čo má vyjsť.
  it.each<[number, number, string, string]>([
    [4, 4, '333 g', '333 g'],
    [4, 6, '200 g', '300 g'],
    [4, 6, '250 g', '380 g'],
    [4, 2, '250 g', '130 g'],
    [4, 3, '110 g', '85 g'],
    [4, 1, '30 g', '8 g'],
    [8, 1, '7 g', '1 g'],
    [8, 1, '3 g', '0.5 g'],
    [4, 10, '500 g', '1.25 kg'],
    [4, 2, '1 kg', '500 g'],
    [4, 6, '1 kg', '1.5 kg'],
    [4, 8, '20 dkg', '40 dkg'],
    [4, 20, '25 dkg', '1.25 kg'],
    [4, 6, '500 ml', '750 ml'],
    [4, 2, '1 l', '500 ml'],
    [4, 6, '1 l', '1.5 l'],
    [4, 6, '3 dl', '4.5 dl'],
    [4, 1, '1 dl', '25 ml'],
    [4, 6, '2', '3'],
    [4, 3, '2', '2'],
    [8, 1, '3', '1'],
    [4, 5, '3', '4'],
    [4, 6, '0.5', '1'],
    [4, 2, '0.5', '0.5'],
    [4, 6, '1 lyzica', '1.5 lyzica'],
    [4, 6, '3 lyzica', '4.5 lyzica'],
    [4, 5, '3 lyzica', '4 lyzica'],
    [8, 1, '1 lyzica', '0.5 lyzicka'],
    [8, 1, '1 lyzicka', '0.25 lyzicka'],
    [4, 8, '0.5 lyzicka', '1 lyzicka'],
    [4, 3, '1 hrncek', '0.75 hrncek'],
    [3, 1, '1 hrncek', '0.333 hrncek'],
    [4, 6, '1 hrncek', '1.5 hrncek'],
    [6, 1, '1 bal', '1 bal'],
    [4, 8, '1 stipka', '1 stipka'],
    [4, 8, '2-3 strucik', '4-6 strucik'],
    [4, 1, '2-3 strucik', '1 strucik'],
  ])('zo %i na %i: %s → %s', (z, na, ma, bude) => {
    const [, od, do_, jednotka] = /^([\d.]+)(?:-([\d.]+))?(?: (\S+))?$/.exec(ma)!
    const v = prepocitaj({ mnozstvo: od, ...(do_ ? { mnozstvo_do: do_ } : {}), ...(jednotka ? { jednotka } : {}) }, z, na)
    expect(`${v.mnozstvo}${v.mnozstvo_do ? `-${v.mnozstvo_do}` : ''}${v.jednotka ? ` ${v.jednotka}` : ''}`).toBe(bude)
  })
  it('bez čísla sa nič nemení a nikdy nevyjde nula', () => {
    const s: Omit<Surovina, 'id'> = { nazov: 'soľ', poznamka: 'podľa chuti' }
    expect(prepocitaj(s, 4, 12)).toBe(s)
    for (const jednotka of [undefined, ...JEDNOTKY]) for (const mnozstvo of ['0.1', '0.25', '1', '3']) for (const na of [1, 2, 3]) expect(Number(prepocitaj({ mnozstvo, ...(jednotka ? { jednotka } : {}) }, 24, na).mnozstvo), `${mnozstvo} ${jednotka}`).toBeGreaterThan(0)
  })
  it('pečenie sa pozná v každom jazyku, varenie nie', () => {
    for (const t of ['Peč 45 minút.', 'Vlož do rúry.', 'Těsto nalij do formy.', 'Dej do trouby.', 'Bake for 20 minutes.', 'Preheat the oven.', 'Im Ofen 20 Minuten.', '30 Minuten backen.', 'Выпекай 40 минут.', 'Поставь в духовку.']) expect(jePecenie([{ text: t }]), t).toBe(true)
    for (const t of ['Var 20 minút.', 'Podľa receptu osoľ.', 'Pridaj prášok do pečiva.', 'Mit Backpulver mischen.', 'Informuj sa.', 'Свари кашу.']) expect(jePecenie([{ text: t }]), t).toBe(false)
  })
})

describe('čas v kroku', () => {
  const casy = (t: string) => useky(t).flatMap((u) => (u.sekund === undefined ? [] : [u.sekund / 60]))
  it.each<[string, number[]]>([
    ['Peč 45 minút.', [45]],
    ['Var asi 20 min.', [20]],
    ['Nechaj pol hodiny odpočívať.', [30]],
    ['Dus 1 hodinu.', [60]],
    ['Nechaj hodinu kysnúť.', [60]],
    ['Dus hodinu a pol.', [90]],
    ['Peč 1 a pol hodiny.', [90]],
    ['Var 1 h 20 min.', [80]],
    ['Peč 1 hodinu a 15 minút.', [75]],
    ['Var 10 – 15 minút.', [10]],
    ['Var 10-15 minút.', [10]],
    ['Smaž 2 až 3 minúty.', [2]],
    ['Štvrťhodinu miešaj.', [15]],
    ['Nechaj štvrť hodiny.', [15]],
    ['Tri štvrte hodiny peč.', [45]],
    ['Dve hodiny v chladničke.', [120]],
    ['Miešaj minútu.', [1]],
    ['Smaž 30 sekúnd z každej strany.', [0.5]],
    ['Var 1,5 hodiny.', [90]],
    ['Polhodinu odlež.', [30]],
    ['Orestuj 5 minút, prilej vodu a var 20 minút.', [5, 20]],
    ['Peč při 180 °C 25 minut.', [25]],
    ['Vař půl hodiny.', [30]],
    ['Nech hodinu kynout.', [60]],
    ['Dus hodinu a půl.', [90]],
    ['Čtvrt hodiny míchej.', [15]],
    ['Peč 1 hodinu 10 minut.', [70]],
    ['Smaž 3–4 minuty.', [3]],
    ['Vař 2 hodiny.', [120]],
    ['Nech tři čtvrtě hodiny.', [45]],
    ['Minutu povař.', [1]],
    ['Osoľ 2 vajcia a 200 g múky.', []],
    ['Podávaj o 12 hodín.', []],
    ['Rozdeľ na 4 časti.', []],
    ['Bake for 20 minutes.', [20]],
    ['Simmer for an hour and a half.', [90]],
    ['Rest for half an hour.', [30]],
    ['Cook 1 hr 20 mins.', [80]],
    ['20 Minuten backen.', [20]],
    ['Eine halbe Stunde ruhen lassen.', [30]],
    ['1 Std. 30 Min. garen.', [90]],
    ['Варить 20 минут.', [20]],
    ['Оставь на полчаса.', [30]],
    ['Туши полтора часа.', [90]],
    ['Выпекай 1 час 10 минут.', [70]],
  ])('%s', (t, ma) => {
    expect(casy(t)).toEqual(ma)
    expect(useky(t).map((u) => u.text).join('')).toBe(t)
  })
  it('odpočet', () => {
    expect([59_000, 60_000, 2_699_100, 5_400_000, -5].map(odpocet)).toEqual(['0:59', '1:00', '45:00', '1:30:00', '0:00'])
  })
})

describe('celý skopírovaný recept', () => {
  it('s nadpismi', () => {
    expect(rozdelText('Babičkina bábovka\n\nTento recept mám od babky.\nPočet porcií: 12\n\nSuroviny:\n4 vajcia\n200 g cukru\nNa polevu:\n100 g čokolády\n\nPostup:\n1. Vyšľahaj vajcia s cukrom.\n2) Upeč.\n\nhttps://recepty.example/babovka')).toEqual({
      nazov: 'Babičkina bábovka', porcie: 12, suroviny: ['4 vajcia', '200 g cukru', 'Na polevu:', '100 g čokolády'], kroky: ['Tento recept mám od babky.', 'Vyšľahaj vajcia s cukrom.', 'Upeč.'], odkaz: 'https://recepty.example/babovka',
    })
  })
  it('bez nadpisov', () => {
    expect(rozdelText('Palacinky\n250 g múky\n500 ml mlieka\n2 vajcia\nsoľ\nVšetko spolu vymiešaj na hladké cesto.\nPeč na panvici z oboch strán.')).toEqual({ nazov: 'Palacinky', suroviny: ['250 g múky', '500 ml mlieka', '2 vajcia', 'soľ'], kroky: ['Všetko spolu vymiešaj na hladké cesto.', 'Peč na panvici z oboch strán.'] })
  })
  it('suroviny v jednom riadku a postup v jednom odseku', () => {
    const r = rozdelText('Lečo\nSuroviny: 500 g paradajok, 3 papriky, 1 cibuľa, soľ\nPostup: Cibuľu nakrájaj nadrobno a na oleji ju pomaly opraž dozlatista. Pridaj papriku nakrájanú na prúžky a dus asi 10 min. prikryté. Nakoniec pridaj paradajky, osoľ a dus, kým sa neodparí voda.')
    expect(r.suroviny).toEqual(['500 g paradajok', '3 papriky', '1 cibuľa', 'soľ'])
    expect(r.kroky).toEqual(['Cibuľu nakrájaj nadrobno a na oleji ju pomaly opraž dozlatista.', 'Pridaj papriku nakrájanú na prúžky a dus asi 10 min. prikryté.', 'Nakoniec pridaj paradajky, osoľ a dus, kým sa neodparí voda.'])
  })
  it.each<[string, string, number, number, number]>([
    ['cs', 'Svíčková\nIngredience (4 porce)\n800 g hovězího\n2 mrkve\nPostup\nMaso osol a opeč.\nDus 2 hodiny.', 4, 2, 2],
    ['en', 'Banana bread\nServes 8\nIngredients\n3 bananas\n250 g flour\n1 tsp baking soda\nMethod\nMash the bananas.\nBake for 50 minutes.', 8, 3, 2],
    ['de', 'Apfelkuchen\nZutaten für 6 Personen:\n4 Äpfel\n200 g Mehl\nZubereitung:\n1. Äpfel schälen.\n2. 40 Minuten backen.', 6, 2, 2],
    ['ru', 'Сырники\nИнгредиенты:\nТворог — 500 г\nЯйца - 2 шт.\nМука — 3 ст. л.\nНа 3 порции\nПриготовление:\nСмешай всё.\nЖарь на среднем огне.', 3, 3, 2],
  ])('%s', (_, text, porcie, suroviny, kroky) => {
    const r = rozdelText(text)
    expect([r.porcie, r.suroviny.length, r.kroky.length]).toEqual([porcie, suroviny, kroky])
    expect(jeCelyRecept(text)).toBe(true)
  })
  it('číslo kroku na vlastnom riadku a nadpis s menom časti', () => {
    const r = rozdelText('Koláč\nHodnotenie: 4.8\nPorcie: 4\nIngrediencie na cesto\n200 g múky\nsoľ\nPostup prípravy\n1\nVymiesime cesto.\n2\nPečieme 20 minút.\nTip: podávame teplé')
    expect(r).toEqual({ nazov: 'Koláč', porcie: 4, suroviny: ['Na cesto:', '200 g múky', 'soľ'], kroky: ['Hodnotenie: 4.8', 'Vymiesime cesto.', 'Pečieme 20 minút.', 'Tip: podávame teplé'] })
  })
  it('nič sa nestratí: každé slovo je v názve, surovinách alebo v postupe', () => {
    const text = 'Zvláštny text\nniečo nejasné\nČas prípravy: 30 minút\n2 vajcia\nPríprava: 20 minút\nObtiažnosť: ľahká\nUvar vajcia natvrdo, ošúp a nakrájaj.\nDobrú chuť\n— Jana'
    const r = rozdelText(text)
    const spolu = [r.nazov, ...r.suroviny, ...r.kroky].join(' ')
    for (const slovo of text.match(/[\p{L}\d]+/gu)!) expect(spolu, slovo).toContain(slovo)
  })
  it('obyčajný text recept nie je a číslovanie krokov sa odstráni', () => {
    expect(jeCelyRecept('mlieko\nchlieb\nmaslo\nvajcia\nsyr')).toBe(false)
    expect(krokyZTextu('1. Zmiešaj.\n\n2) Peč 20 minút.\nKrok 3: Podávaj.\n- 2 vajcia pridaj')).toEqual(['Zmiešaj.', 'Peč 20 minút.', 'Podávaj.', '2 vajcia pridaj'])
  })
})

describe('suroviny do nákupu', () => {
  const recept = (id: string, text: string, krat = 1): VarenyRecept => ({ id, krat, suroviny: rozoberSuroviny(text) })
  const spocitaj = (...r: VarenyRecept[]) => scitajSuroviny(r, 'sk', sk.jednotky, KOD.sk)
  const strucne = (v: readonly { nazov: string; mnozstvo?: string; jednotka?: string; poznamka?: string }[]) => v.map((x) => [x.nazov, [x.mnozstvo, x.jednotka].filter(Boolean).join(' '), x.poznamka].filter(Boolean).join(' | '))
  /** Vec na zozname po tom, čo na ňu recepty poslali svoje; to isté robí jadro nad dokumentom. */
  const dopln = (p: Polozka, vec: VecNaNakup): Polozka => ({ ...p, ...mnozstvoPolozky(pridajPrispevky(kolkoPolozky(p), zReceptov(vec), vec.jednotka)) })
  const naZozname = (n: Partial<Polozka> & { nazov: string }): Polozka => ({ id: n.nazov, odskrtnute: false, pridal: 'ja', ...n })

  it('rovnaké sa sčítajú aj v rôznych jednotkách, kuchynské miery sú v poznámke', () => {
    expect(strucne(spocitaj(recept('a', '200 g múky\n1/2 l mlieka\n2 vajcia\n2 PL oleja\nštipka soli'), recept('b', '0,3 kg múky\n250 ml mlieka\n3 vajcia\n1 PL oleja\n1 ČL oleja\nsoľ')))).toEqual([
      'Múka | 500 g', 'Mlieko | 750 ml', 'Vajcia | 5', 'Olej | 3 lyžice + 1 lyžička', 'Soľ',
    ])
    expect(strucne(spocitaj(recept('a', '600 g múky', 2)))).toEqual(['Múka | 1.2 kg'])
    expect(strucne(spocitaj(recept('a', '800 g ryže\n1 l mlieka\n100 ml vody\n30 g masla\n3 vajcia', 7 / 6)))).toEqual(['Ryža | 940 g', 'Mlieko | 1.17 l', 'Maslo | 35 g', 'Vajcia | 4'])
    expect(strucne(spocitaj(recept('a', '1/2 cibule\n2 - 3 papriky\n200 g cibule')))).toEqual(['Cibuľa | 1', 'Cibuľa | 200 g', 'Paprika | 3'])
    expect(strucne(spocitaj(recept('a', 'soľ, čierne korenie, rasca')))).toEqual(['Soľ', 'Čierne korenie', 'Rasca'])
  })
  it('názov ako na zozname', () => {
    for (const [ma, bude] of [['hladkej múky', 'Hladká múka'], ['vlažného mlieka', 'Mlieko'], ['vody', 'Voda'], ['kyslej smotany', 'Kyslá smotana'], ['hovädzieho mäsa', 'Hovädzie mäso'], ['prášku do pečiva', 'Prášok do pečiva'], ['mletej papriky', 'Mletá paprika'], ['olivového oleja', 'Olivový olej'], ['kryštálového cukru', 'Kryštálový cukor'], ['cesnaku', 'Cesnak'], ['bieleho cukru', 'Biely cukor'], ['cherry paradajok', 'Cherry paradajky'], ['čerstvej cibule', 'Čerstvá cibuľa'], ['kvasnicovej múky', 'Kvasnicová múka'], ['quinoy', 'Quinoy'], ['masla na vymastenie', 'Maslo na vymastenie']] as const) expect(nazovNaZoznam(ma, 'sk'), ma).toBe(bude)
    expect(nazovNaZoznam('polotučného mléka', 'cs')).toBe('Polotučné mléko')
    expect(zCohoJe([{ nazov: 'hnedej šošovice' }, { nazov: 'vody (z vodovodu)' }, { nazov: 'soli' }, { nazov: 'bazalky' }, { nazov: 'masla' }, { nazov: 'masla' }], 'sk')).toBe('hnedá šošovica, bazalka, maslo')
    expect(zCohoJe([{ nazov: 'Mehl' }, { nazov: 'Salz' }], 'de')).toBe('Mehl')
  })
  it('opakované odoslanie nič nezmení, iný počet porcií množstvo nahradí a ručne pridané ostane', () => {
    const TERAZ = 1_000_000_000
    const posli = (zoznam: readonly Polozka[], ...r: VarenyRecept[]): readonly Polozka[] => {
      const plan = planReceptov(zoznam, spocitaj(...r), TERAZ)
      const nove = plan.filter((p) => p.stav === 'nova').map((p) => naZozname(novaPolozka(p.vec)))
      return [...zoznam.map((z) => plan.find((p) => p.stav === 'zmena' && p.polozka === z)).map((p, i) => (p ? dopln(zoznam[i]!, p.vec) : zoznam[i]!)), ...nove]
    }
    const a = recept('a', '200 g múky\n2 vajcia\nsoľ')
    let z = posli([naZozname({ nazov: 'Múka', mnozstvo: '1', jednotka: 'kg' })], a)
    expect(strucne(z)).toEqual(['Múka | 1.2 kg', 'Vajcia | 2', 'Soľ'])
    expect(planReceptov(z, spocitaj(a), TERAZ).map((p) => p.stav)).toEqual(['uz_je', 'uz_je', 'uz_je'])
    const siedmi = { ...a, krat: 7 / 6 }
    expect(planReceptov(posli([], siedmi), spocitaj(siedmi), TERAZ).every((p) => p.stav === 'uz_je')).toBe(true)
    z = posli(z, recept('b', '300 g múky'))
    expect(strucne(z)[0]).toBe('Múka | 1.5 kg')
    z = posli(z, { ...a, krat: 2 })
    expect(strucne(z).slice(0, 2)).toEqual(['Múka | 1.7 kg', 'Vajcia | 4'])
    // Celý týždeň naraz: to isté, čo už poslali recepty po jednom.
    expect(planReceptov(z, spocitaj({ ...a, krat: 2 }, recept('b', '300 g múky')), TERAZ).every((p) => p.stav === 'uz_je')).toBe(true)
  })
  describe('niekto pri veci z receptu zmenil jednotku (aj v 0.1.2, ktorá o receptoch nevie)', () => {
    const TERAZ = 1_000_000_000
    const zemiaky = recept('a', '2 kg zemiakov')
    /** Vec z receptu, ako ju po úprave množstva a jednotky vidí nová verzia; potom sa recept pošle znova pre `krat` porcií. */
    const poUprave = (uprava: Pick<Polozka, 'mnozstvo' | 'jednotka'>, krat: number, r = zemiaky) => {
      const { mnozstvo: _, jednotka: __, ...bez } = naZozname(novaPolozka(spocitaj(r)[0]!))
      const p: Polozka = { ...bez, ...uprava }
      const [plan] = planReceptov([p], spocitaj({ ...r, krat }), TERAZ)
      return plan!.stav === 'zmena' ? strucne([dopln(p, plan!.vec)])[0] : plan!.stav
    }
    it('to isté v gramoch: nič nepribudne, dvojnásobok je dvojnásobok', () => {
      expect(poUprave({ mnozstvo: '2000', jednotka: 'g' }, 1)).toBe('uz_je')
      expect(poUprave({ mnozstvo: '2000', jednotka: 'g' }, 2)).toBe('Zemiaky | 4000 g')
      expect(poUprave({ mnozstvo: '1', jednotka: 'kg' }, 2, recept('a', '800 g zemiakov'))).toBe('Zemiaky | 1.8 kg')
    })
    it('čo človek pridal navyše, ostane; čo ubral, sa doplní na to, čo treba', () => {
      expect(poUprave({ mnozstvo: '2500', jednotka: 'g' }, 2)).toBe('Zemiaky | 4500 g')
      expect(poUprave({ mnozstvo: '500', jednotka: 'g' }, 1)).toBe('uz_je')
      expect(poUprave({ mnozstvo: '500', jednotka: 'g' }, 2)).toBe('Zemiaky | 4000 g')
    })
    it('kusy, balenie a gramy sa sčítať nedajú: pribudne nová vec', () => {
      expect(poUprave({ mnozstvo: '3', jednotka: 'ks' }, 1)).toBe('nova')
      expect(poUprave({ mnozstvo: '3' }, 2)).toBe('nova')
      expect(poUprave({ mnozstvo: '1', jednotka: 'bal' }, 2)).toBe('nova')
    })
    it('ďalší recept si pamätá aj to, čo poslal prvý', () => {
      const p = naZozname({ ...novaPolozka(spocitaj(zemiaky)[0]!), mnozstvo: '2000', jednotka: 'g' })
      const druhy = recept('b', '500 g zemiakov')
      const v = dopln(p, spocitaj(druhy)[0]!)
      expect(strucne([v])).toEqual(['Zemiaky | 2500 g'])
      expect(planReceptov([v], spocitaj(zemiaky, druhy), TERAZ)[0]!.stav).toBe('uz_je')
    })
  })
  it('kúpené pred chvíľou sa neponúka znova, o týždeň áno', () => {
    const TERAZ = 100 * 86_400_000
    const kupene = (dni: number) => [naZozname({ nazov: 'Múka', mnozstvo: '200', jednotka: 'g', odskrtnute: true, odskrtnute_kedy: TERAZ - dni * 86_400_000 })]
    const [vec] = spocitaj(recept('a', '200 g múky'))
    expect(planReceptov(kupene(1), [vec!], TERAZ)[0]!.stav).toBe('kupena')
    expect(planReceptov(kupene(7), [vec!], TERAZ)[0]!.stav).toBe('nova')
  })
})

describe('úprava receptu', () => {
  const s = (id: string, nazov: string, mnozstvo?: string) => ({ id, nazov, ...(mnozstvo ? { mnozstvo } : {}) })
  const meno = (x: { nazov: string }) => x.nazov
  const povodne = [s('1', 'múka', '200'), s('2', 'cukor', '100'), s('3', 'vajcia', '2')]
  it('riadky si nechajú svoje Id: rovnaké, so zmeneným množstvom aj s opraveným menom', () => {
    const id = (...nove: { nazov: string; mnozstvo?: string }[]) => priradId<{ id?: string; nazov: string; mnozstvo?: string }>(povodne, nove, meno).map((x) => (/^\d$/.test(x.id) ? x.id : 'nove'))
    expect(id({ nazov: 'vajcia', mnozstvo: '3' }, { nazov: 'múka', mnozstvo: '200' }, { nazov: 'kakao' })).toEqual(['3', '1', 'nove'])
    expect(id({ nazov: 'múka', mnozstvo: '200' }, { nazov: 'cukor trstinový', mnozstvo: '100' }, { nazov: 'vajcia', mnozstvo: '2' })).toEqual(['1', '2', '3'])
    expect(id({ nazov: 'múka' }, { nazov: 'múka' })).toEqual(['1', 'nove'])
  })
  it('cudzia zmena, ktorá prišla počas písania, sa uložením neprepíše', () => {
    const teraz = [s('1', 'múka', '200'), s('4', 'droždie'), s('2', 'cukor', '150')]
    const moje = [s('1', 'múka', '300'), s('2', 'cukor', '100'), s('3', 'vajcia', '2'), { nazov: 'soľ' }]
    // Moja múka, cudzie droždie aj cukor; vajcia niekto odstránil a ja som ich nemenil; soľ pribudla.
    expect(spoj<{ id?: string; nazov: string }>(povodne, moje, teraz)).toEqual([s('1', 'múka', '300'), s('4', 'droždie'), s('2', 'cukor', '150'), { nazov: 'soľ' }])
    expect(spoj(povodne, [povodne[0]!, s('3', 'vajcia', '5')], teraz)).toEqual([s('1', 'múka', '200'), s('4', 'droždie'), s('3', 'vajcia', '5')])
    expect(rovnake(spoj(povodne, povodne, povodne), povodne)).toBe(true)
    expect(rovnake(povodne, [povodne[1]!, povodne[0]!, povodne[2]!])).toBe(false)
  })
  it('druhé uloženie ani vrátenie nezoberie, čo medzitým zmenil niekto iný', () => {
    const r = (nazov: string, ...suroviny: ReturnType<typeof s>[]) => ({ nazov, porcie: 4, suroviny, kroky: [{ id: 'k', text: 'Zmiešaj.' }], stitky: [] as readonly string[] })
    const predtym = r('Koláč', ...povodne)
    const cudzie = r('Koláč', s('1', 'hladká múka', '200'), s('2', 'cukor', '100'), s('3', 'vajcia', '2'), s('4', 'olej'))
    const moje = r('Koláč od babky', povodne[0]!, povodne[1]!, s('3', 'vajcia', '3'), s('5', 'soľ'))
    const prve = { ...cudzie, ...zmenaReceptu(predtym, moje, cudzie) }
    expect(prve).toEqual(r('Koláč od babky', s('1', 'hladká múka', '200'), s('2', 'cukor', '100'), s('3', 'vajcia', '3'), s('4', 'olej'), s('5', 'soľ')))
    expect(zmenaReceptu(moje, moje, prve)).toBeUndefined()
    expect({ ...prve, ...zmenaReceptu(moje, predtym, prve) }).toEqual(cudzie)
    // Obaja opravili názov rovnako: zapísať netreba nič.
    expect(zmenaReceptu(predtym, { ...predtym, nazov: 'Iný' }, { ...predtym, nazov: 'Iný' })).toBeUndefined()
  })
  it('zmena kategórie nechá na pokoji iné štítky a dá sa vrátiť', () => {
    const r = (...stitky: string[]) => ({ nazov: 'Lečo', porcie: 4, suroviny: [], kroky: [], stitky })
    expect(zmenaReceptu(r(), r('cast:ranajky'), r('iny'))).toEqual({ stitky: ['iny', 'cast:ranajky'] })
    expect(zmenaReceptu(r('cast:ranajky'), r(), r('iny', 'cast:ranajky'))).toEqual({ stitky: ['iny'] })
    // Nedotkol som sa jej: čo medzitým zvolil niekto iný, platí.
    expect(zmenaReceptu(r(), r(), r('cast:sladke'))).toBeUndefined()
  })
  it('poslaný recept sa u druhého človeka rozdelí presne tak, ako bol', () => {
    for (const j of JAZYKY) {
      const suroviny = rozoberSuroviny('200 g cukru\n2 vajcia\nsoľ')
      const text = receptAkoText({ nazov: 'Koláč', suroviny, kroky: [{ text: 'Zmiešaj všetko spolu.' }, { text: 'Upeč.' }], zdroj_odkaz: 'https://a.example/x' }, T[j].porcie(6), T[j], KOD[j])
      const r = rozdelText(text)
      expect({ ...r, suroviny: rozoberSuroviny(r.suroviny.join('\n')) }, j).toEqual({ nazov: 'Koláč', porcie: 6, suroviny, kroky: ['Zmiešaj všetko spolu.', 'Upeč.'], odkaz: 'https://a.example/x' })
    }
  })
  it('suroviny, ktoré krok spomína', () => {
    const suroviny = rozoberSuroviny('200 g hladkej múky\n2 vajcia\n100 g masla\nštipka soli\n1 balíček prášku do pečiva')
    const mena = (t: string) => surovinyKroku(t, suroviny).map((x) => x.nazov)
    expect(mena('Múku zmiešaj s práškom do pečiva.')).toEqual(['hladkej múky', 'prášku do pečiva'])
    expect(mena('Pridaj vajcia a rozpustené maslo.')).toEqual(['vajcia', 'masla'])
    expect(mena('Vymiešaj hladké cesto.')).toEqual([])
    const gulas = rozoberSuroviny('800 g hovädzieho mäsa\n3 cibule\n3 lyžice masti')
    expect(surovinyKroku('Cibuľu nakrájaj a na masti ju restuj.', gulas).map((x) => x.nazov)).toEqual(['cibule', 'masti'])
    // Pády, v ktorých sa mení aj kmeň.
    const ine = rozoberSuroviny('1 kg zemiakov\n6 vajec\n500 g jabĺk\n2 lyžice cukru\n100 g vločiek\nštipka soli')
    expect(surovinyKroku('Zemiaky a jablká posyp cukrom, vločky zalej vajcami, pridaj soľ.', ine)).toHaveLength(6)
    expect(surovinyKroku('Obal v mouce a ve vejcích, přidej sůl.', rozoberSuroviny('100 g hladké mouky\n6 vajec\n1 lžička soli\n200 g moučkového cukru')).map((x) => x.nazov)).toEqual(['hladké mouky', 'vajec', 'soli'])
    const kolac = { nazov: 'Jablkový koláč', suroviny: ine }
    expect(['', 'jabl', 'zemiaky', 'vajcia', 'ryža'].map((x) => najdeRecept(kolac, x))).toEqual([true, true, true, true, false])
  })
})

describe('týždeň jedálnička', () => {
  it('začína sa pondelkom, aj cez Nový rok a zmenu času', () => {
    expect(['2026-12-28', '2027-01-01', '2027-01-03'].map(pondelok)).toEqual(['2026-12-28', '2026-12-28', '2026-12-28'])
    expect(dniTyzdna('2027-03-22').at(-1)).toBe('2027-03-28')
    expect(rozsahTyzdna('2026-12-28', 'sk-SK').replaceAll('\u00a0', ' ')).toBe('28. 12. – 3. 1.')
    expect([jeDatum('2027-02-30'), jeDatum('novy'), jeDatum(undefined), jeDatum('2027-02-28')]).toEqual([false, false, false, true])
  })
  it('ponúkne prvé voľné miesto', () => {
    expect([[], ['obed'], ['obed', 'vecera'], ['obed', 'vecera', 'ranajky', 'ine']].map((x) => volneJedlo(x as never))).toEqual(['obed', 'vecera', 'ranajky', undefined])
  })
})
