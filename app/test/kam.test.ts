// SPDX-License-Identifier: MPL-2.0
// Kam patrí rýchly zápis: vety v piatich jazykoch. Je streda 23. 12. 2026, 14:19. Riadok je „veta | kam“; mená sú vymyslené.
import { beforeAll, describe, expect, it } from 'vitest'
import { CIELE, type Kam, kamPatri, textNakupu, textNapadu } from '../src/kostra/kam'
import { jeKrstneMeno, pripravMeniny } from '../src/moduly/dni/meniny'
import { type Jazyk, JAZYKY } from '../src/texty/jazyky'

const TERAZ = new Date(2026, 11, 23, 14, 19)
const kam = (veta: string, jazyk: Jazyk = 'sk', zapnute?: (k: Kam) => boolean): Kam => kamPatri(veta, { jazyk, teraz: TERAZ, jeMeno: jeKrstneMeno }, zapnute)
beforeAll(pripravMeniny)

const VETY: Readonly<Record<Jazyk, string>> = {
  sk: `
zajtra 7:00 zobrať kostým | pripomienka
v piatok o 15:00 rodičovské | pripomienka
zubár 14. 1. 8:30 | pripomienka
každý prvý pondelok 18:00 krúžok | pripomienka
o dva týždne zavolať poisťovni | pripomienka
pozajtra zaplatiť nájom | pripomienka
večer o siedmej kino | pripomienka
o hodinu vyvesiť prádlo | pripomienka
zajtra kúpiť mlieko | pripomienka
v stredu plávanie | pripomienka
12.10 zubár | pripomienka
Katka 12. 3. | pripomienka
oslava Katkiných narodenín v sobotu o 15:00 | pripomienka
zajtra zaplatiť 550 € nájom | pripomienka
10. 1. odovzdať projekt | pripomienka
mlieko, chlieb | nakup
Mlieko, chlieb, 6 vajec, maslo | nakup
mlieko | nakup
2 l mlieka | nakup
kúpiť baterky | nakup
kúp mlieko a chlieb | nakup
Kúpiť sviečky | nakup
treba kúpiť hrebienok | nakup
rožky, šunka, syr, jogurt | nakup
paradajky do nákupu | nakup
soľ, korenie, olej | nakup
banány 1 kg, jablká | nakup
nákup: ryža, cestoviny, fazuľa | nakup
kúpiť darček pre Katku | nakup
múka 2x, cukor, droždie | nakup
23,40 potraviny | vydavok
potraviny 23,40 | vydavok
nájom 550 | vydavok
+50 predaj bicykla | vydavok
12 € kino | vydavok
káva 3,20 | vydavok
včera 8,90 lekáreň | vydavok
benzín 60 | vydavok
dnes 45,00 oblečenie | vydavok
mzda 1 200 | vydavok
taxi 7€ | vydavok
obed 8,50 | vydavok
chlieb 2,40 | vydavok
Katka, sestra, 12. 3. 1985 | den
sestra Katka 12. 3. | den
Peter 5. 5. 1980 | den
Eva meniny 24. 12. | den
výročie svadby 14. 6. 2012 | den
stará mama narodeniny 3. 8. | den
Jana Horská 1. 2. 1999 | den
Katka narodeniny 12. 3. | den
nápad: záhradka na balkóne | napad
Nápad na výlet: hrad a jaskyňa | napad
nápad kniha receptov od babky | napad
nápad zajtra o tom porozprávať | napad
Nápady: karavan, chata, stan | napad
Zavolať Eve | poznamka
kľúče visia na klinci | poznamka
číslo na inštalatéra je v zošite | poznamka
Wi-Fi heslo je na chladničke | poznamka
Rozmýšľam, že by sme predali auto | poznamka
kniha od Petra je v poličke | poznamka
recept na koláč pre 8 ľudí | poznamka
https://priklad.sk/recept 12. 3. | nastenka
Jedálny lístok https://skola.example/jedalen | nastenka
www.kahoot.it | nastenka
zaplatiť nájom 550 € | poznamka
Ako sa volá ten film o mori? | poznamka
izba má 4 x 5 m | poznamka
káva s Evou bola príjemná | poznamka
v byte 12 býva pani Nováková | poznamka
mliečna dráha je krásna | poznamka
prečítať si článok o včelách | poznamka
`,
  cs: `
zítra 7:00 vzít kostým | pripomienka
ve čtvrtek v 15:30 třídní schůzky | pripomienka
každé pondělí 18:00 kroužek | pripomienka
za týden zavolat pojišťovně | pripomienka
14. 1. zubař | pripomienka
mléko, chléb, máslo | nakup
koupit baterky | nakup
kup mléko a chléb | nakup
rohlíky, šunka, sýr | nakup
nájem 12 500 | vydavok
65 Kč káva | vydavok
včera 189,90 lékárna | vydavok
+300 prodej kola | vydavok
Honza, bratr, 5. 6. 1990 | den
výročí svatby 14. 6. | den
Jana narozeniny 12. 3. | den
nápad: zahrádka na balkoně | napad
nápad výlet na hrad | napad
klíče visí na háčku | poznamka
heslo k Wi-Fi je na ledničce | poznamka
jídelníček https://skola.example/jidelna | nastenka
kniha od Petra je v polici | poznamka
zaplatit nájem 12 500 Kč | poznamka
`,
  en: `
tomorrow 7:00 bring the costume | pripomienka
Friday at 3pm parents evening | pripomienka
every Monday 6pm football | pripomienka
in two weeks call the insurance | pripomienka
dentist on 14 January | pripomienka
milk, bread, butter | nakup
buy batteries | nakup
buy milk and bread | nakup
eggs, cheese, ham | nakup
23.40 groceries | vydavok
rent 1,200 | vydavok
yesterday lunch 12.10 | vydavok
£ | poznamka
cinema €12 | vydavok
Anna, sister, 12 March 1985 | den
wedding anniversary 14 June | den
Peter birthday 5 May | den
idea: a garden on the balcony | napad
Idea for a trip to the castle | napad
the keys are on the hook | poznamka
school menu https://school.example/menu | nastenka
the wifi password is on the fridge | poznamka
pay the rent 1,200 | poznamka
what was that film about the sea | poznamka
`,
  de: `
morgen 7:00 Kostüm mitnehmen | pripomienka
Freitag um 15 Uhr Elternabend | pripomienka
jeden Montag 18:00 Fußball | pripomienka
in zwei Wochen Versicherung anrufen | pripomienka
Zahnarzt am 14. Januar | pripomienka
Milch, Brot, Butter | nakup
Batterien kaufen | nakup
Milch und Brot kaufen | nakup
Eier, Käse, Schinken | nakup
Miete 850 | vydavok
23,40 Lebensmittel | vydavok
gestern Bäcker 4,80 | vydavok
12 € Kino | vydavok
Anna, Schwester, 12.3.1985 | den
Hochzeitstag 14. Juni | den
Peter Geburtstag 5. 5. | den
Idee: ein Garten auf dem Balkon | napad
Idee für einen Ausflug zur Burg | napad
die Schlüssel hängen am Haken | poznamka
das WLAN-Passwort klebt am Kühlschrank | poznamka
Speiseplan https://schule.example/essen | nastenka
Miete 850 € überweisen | poznamka
Wie hieß der Film über das Meer? | poznamka
`,
  ru: `
завтра 7:00 взять костюм | pripomienka
в пятницу в 15:00 родительское собрание | pripomienka
каждый понедельник 18:00 кружок | pripomienka
через две недели позвонить в страховую | pripomienka
14 января стоматолог | pripomienka
молоко, хлеб, масло | nakup
купить батарейки | nakup
купить молоко и хлеб | nakup
яйца, сыр, ветчина | nakup
продукты 23,40 | vydavok
вчера кофе 3 евро | vydavok
аренда 550 | vydavok
Анна, сестра, 12.3.1985 | den
годовщина свадьбы 14 июня | den
мама день рождения 5 мая | den
идея: сад на балконе | napad
идея съездить в замок | napad
ключи висят на крючке | poznamka
пароль от вайфая на холодильнике | poznamka
меню https://shkola.example/menu | nastenka
книга Петра на полке | poznamka
заплатить за аренду 550 евро | poznamka
как назывался тот фильм о море | poznamka
`,
}
const riadky = (jazyk: Jazyk): readonly (readonly [string, Kam])[] => VETY[jazyk].trim().split('\n').map((r) => r.split(' | ') as [string, Kam])

describe('kam patrí rýchly zápis', () => {
  it.each(JAZYKY.flatMap((j) => riadky(j).map(([veta, ma]) => [j, veta, ma] as const)))('%s: %s → %s', (jazyk, veta, ma) => expect(kam(veta, jazyk)).toBe(ma))
  it('viet je dosť a v každom jazyku je každý cieľ', () => {
    for (const j of JAZYKY) {
      expect(riadky(j).length, j).toBeGreaterThanOrEqual(j === 'sk' ? 60 : 20)
      expect(new Set(riadky(j).map(([, k]) => k)), j).toEqual(new Set(CIELE))
    }
  })

  /** Bežné vety, v ktorých je číslo, miera, rok, meno alebo slovo podobné dňu, ale žiadny deň ani čas. */
  const BEZ_DATUMU = `
Kľúč od pivnice má suseda na 3. poschodí
Izba má 4,5 x 3,2 metra
Recept je na 8 porcií
Kód od brány je 4711
Heslo má mať aspoň 12 znakov
Auto má najazdených 145 000 km
Detské topánky číslo 28
Tričko veľkosť 140
Číslo zmluvy 2024/118
Bratislava má 5 mostov
Kapitola 12 je najlepšia
Strana 45 v učebnici
Dom číslo 7 je na predaj
Rúru predhriať na 180 stupňov
Piecť, kým nie je zlatistý
Zemiaky sadiť plytko
Pondelková polievka bola dobrá
Sobotné trhy bývajú na námestí
Májka sa má dobre
Augustína pozdravuj
Marec sa volá podľa boha Marsa
Ranný vták ďalej doskáče
Večernica svieti na západe
Deň sa kráti
Rok má štyri obdobia
Minútka stojí na polici
Hodinár má dielňu za rohom
Týždenník je v schránke
Poradové číslo 15
Tretia skúška bola ťažká
Druhý kľúč je u mamy
Prvá pomoc je v aute
Päť kníh treba vrátiť do knižnice
Dve deky sú na chate
Vysávač hlučí pri zapnutí
Program praje aj deťom
Verzia 1.2.3 je v poriadku
IP adresa tlačiarne 192.168.1.20
Telefón na školu 02/123 45 67
Kniha má 312 strán
Do kufra patrí nabíjačka
Ďakujem za pekné chvíle
Strýko má nové auto
Film trvá primerane dlho
Pes má rád mrkvu
Obraz visí nakrivo
Pri okne fúka
Susedia majú mladé mačky
Lepidlo je v zásuvke
Sklenice sú v pivnici
Teplomer ukazuje 21,5 °C
Paralelka 9.B má výlet
Spálňu vymaľovať na 2 krát
Skrinka má 3 poličky a 2 zásuvky
Kino Lumière má novú sálu
Vlak IC 505 býva plný
Volať na 0905 123 456
Zubná kefka číslo 3
V tretej kapitole zomrie kapitán
Desať minút miešať a nechať vychladnúť
Obedy v jedálni bývajú slané
Film Piata vlna
Penzión má raňajky v cene
Pieseň Yesterday
Hodina klavíra stojí 15 eur
Na jar presadiť levanduľu
`.trim().split('\n')
  it('v bežných vetách bez dňa nenavrhne pripomienku ani raz', () => {
    expect(BEZ_DATUMU.length).toBeGreaterThanOrEqual(50)
    expect(BEZ_DATUMU.filter((v) => kam(v) === 'pripomienka')).toEqual([])
    expect(BEZ_DATUMU.filter((v) => kam(v) !== 'poznamka').map((v) => `${v} → ${kam(v)}`)).toEqual([])
  })

  it.each([
    ['cs', ['Klíč od sklepa je ve 3. patře', 'Kód od brány je 4711', 'Dům číslo 7 je na prodej', 'Troubu předehřát na 180 stupňů', 'Pondělní polévka byla dobrá', 'Den se krátí', 'Druhý klíč je u mámy', 'Kniha má 312 stran', 'Květen je krásný obraz', 'Vysavač hučí']],
    ['en', ['We may paint the room', 'The cat sat on the sofa', 'The sun is lovely on the terrace', 'Second drawer on the left', 'Flat 12 is for sale', 'The gate code is 4711', 'Preheat the oven to 180 degrees', 'The book has 312 pages', 'March past the old mill', 'An hour is not enough']],
    ['de', ['Der Schlüssel liegt im 3. Stock', 'Der Code ist 4711', 'Haus Nummer 7 steht zum Verkauf', 'Backofen auf 180 Grad vorheizen', 'Die Montagssuppe war gut', 'Das Buch hat 312 Seiten', 'Zweite Schublade links', 'Frau Mai wohnt oben', 'Eine Stunde reicht nicht', 'Der Morgenmantel ist blau']],
    ['ru', ['Ключ от подвала на 3 этаже', 'Код от ворот 4711', 'Дом 7 продаётся', 'Духовку нагреть до 180 градусов', 'В книге 312 страниц', 'Второй ящик слева', 'Майка синяя', 'День короткий', 'Субботник был весёлый', 'Одного часа мало']],
  ] as const)('%s: ani v iných jazykoch si deň nedomyslí', (jazyk, vety) => expect(vety.filter((v) => kam(v, jazyk) === 'pripomienka')).toEqual([]))

  it('vypnutý modul sa nenavrhne; veta ide na ďalšie vhodné miesto alebo do poznámok', () => {
    const bez = (...vypnute: Kam[]) => (k: Kam) => !vypnute.includes(k)
    expect(kam('kúpiť mlieko zajtra')).toBe('pripomienka')
    expect(kam('kúpiť mlieko zajtra', 'sk', bez('pripomienka'))).toBe('nakup')
    expect(kam('kúpiť mlieko zajtra', 'sk', bez('pripomienka', 'nakup'))).toBe('poznamka')
    expect(kam('nápad: karavan', 'sk', bez('napad'))).toBe('poznamka')
    expect(kam('nájom 550', 'sk', bez('vydavok'))).toBe('poznamka')
    expect(kam('Katka, sestra, 12. 3. 1985', 'sk', bez('den', 'pripomienka'))).toBe('poznamka')
  })
  it('viac riadkov: zoznam vecí je nákup, všetko ostatné poznámka, aj keď je v nej deň', () => {
    expect(kam('mlieko\nchlieb\nmaslo')).toBe('nakup')
    expect(kam('- mlieko 2 l\n- 6 vajec')).toBe('nakup')
    expect(kam('Zbaliť\nstan')).toBe('poznamka')
    expect(kam('Porada\nzajtra 7:00 u riaditeľa')).toBe('poznamka')
    expect(kam('Recept na bublaninu\n200 g múky')).toBe('poznamka')
    expect(kam('Nápad\nkaravan')).toBe('napad')
  })
  it('dlhé rozprávanie je poznámka, aj keď sa v ňom spomína deň alebo cena', () => {
    expect(kam('Včera sme boli na prechádzke a rozprávali sme sa o tom, že v piatok príde Eva a že by sme mohli ísť spolu do kina alebo na výstavu')).toBe('poznamka')
    expect(kam('Ten kabát stál 89,90 a aj tak sa po roku na rukáve roztrhol')).toBe('poznamka')
    expect(kam('')).toBe('poznamka')
    expect(kam('x'.repeat(100_000))).toBe('poznamka')
  })
  it('návrh je hotový skôr, než človek napíše ďalšie písmeno', () => {
    kam('zajtra 7:00 zobrať kostým')
    const zaciatok = performance.now()
    for (const [veta] of riadky('sk')) kam(veta)
    expect((performance.now() - zaciatok) / riadky('sk').length).toBeLessThan(15)
  })
})

describe('čo z textu ostane', () => {
  it.each([
    ['kúpiť mlieko a chlieb', 'mlieko, chlieb'],
    ['Kúp mlieko', 'mlieko'],
    ['nákup: ryža, cestoviny', 'ryža, cestoviny'],
    ['pridaj maslo do nákupu', 'pridaj maslo'],
    ['treba kúpiť soľ a niečo na zub', 'soľ a niečo na zub'],
    ['mlieko\nchlieb', 'mlieko\nchlieb'],
    ['múka 1,5 kg a cukor', 'múka 1,5 kg, cukor'],
    ['kúpiť', 'kúpiť'],
  ])('nákup: %s → %s', (text, ma) => expect(textNakupu(text, 'sk')).toBe(ma))
  it('nemecké sloveso je na konci', () => expect(textNakupu('Milch und Brot kaufen', 'de')).toBe('Milch, Brot'))
  it.each([['nápad: záhradka', 'záhradka'], ['Nápad na výlet', 'na výlet'], ['karavan', 'karavan'], ['nápad', 'nápad']])('nápad: %s → %s', (text, ma) => expect(textNapadu(text, 'sk')).toBe(ma))
})
