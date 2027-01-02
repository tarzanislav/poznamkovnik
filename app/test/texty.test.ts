// SPDX-License-Identifier: MPL-2.0
import { describe, expect, it } from 'vitest'
import { sPoctom, tvar, tvarDvoch, tvarRu } from '../src/texty/mnozne'
import { cs } from '../src/texty/cs'
import { de } from '../src/texty/de'
import { en } from '../src/texty/en'
import { cestaStranky, type Jazyk, JAZYKY, jazykZariadenia, kodPreZariadenie, MENA_JAZYKOV } from '../src/texty/jazyky'
import { nezlom, sNezlomitelnymi } from '../src/texty/medzery'
import { ru } from '../src/texty/ru'
import { cs as pcs } from '../src/texty/pripomienky/cs'
import { de as pde } from '../src/texty/pripomienky/de'
import { en as pen } from '../src/texty/pripomienky/en'
import { ru as pru } from '../src/texty/pripomienky/ru'
import { sk as psk, type TextyPripomienok } from '../src/texty/pripomienky/sk'
import { cs as dcs } from '../src/texty/dni/cs'
import { de as dde } from '../src/texty/dni/de'
import { en as den } from '../src/texty/dni/en'
import { ru as dru } from '../src/texty/dni/ru'
import { sk as dsk, type TextyDni } from '../src/texty/dni/sk'
import { cs as fcs } from '../src/texty/fotky/cs'
import { de as fde } from '../src/texty/fotky/de'
import { en as fen } from '../src/texty/fotky/en'
import { ru as fru } from '../src/texty/fotky/ru'
import { sk as fsk, type TextyFotiek } from '../src/texty/fotky/sk'
import { cs as gcs } from '../src/texty/hry/cs'
import { de as gde } from '../src/texty/hry/de'
import { en as gen } from '../src/texty/hry/en'
import { ru as gru } from '../src/texty/hry/ru'
import { sk as gsk, type TextyHier } from '../src/texty/hry/sk'
import { cs as ncs } from '../src/texty/napady/cs'
import { de as nde } from '../src/texty/napady/de'
import { en as nen } from '../src/texty/napady/en'
import { ru as nru } from '../src/texty/napady/ru'
import { sk as nsk, type TextyNapadov } from '../src/texty/napady/sk'
import { cs as hcs } from '../src/texty/prehlad/cs'
import { de as hde } from '../src/texty/prehlad/de'
import { en as hen } from '../src/texty/prehlad/en'
import { ru as hru } from '../src/texty/prehlad/ru'
import { sk as hsk, type TextyPrehladu } from '../src/texty/prehlad/sk'
import { cs as rcs } from '../src/texty/recepty/cs'
import { de as rde } from '../src/texty/recepty/de'
import { en as ren } from '../src/texty/recepty/en'
import { ru as rru } from '../src/texty/recepty/ru'
import { sk as rsk, type TextyReceptov } from '../src/texty/recepty/sk'
import { cs as bcs } from '../src/texty/rozpocet/cs'
import { de as bde } from '../src/texty/rozpocet/de'
import { en as ben } from '../src/texty/rozpocet/en'
import { ru as bru } from '../src/texty/rozpocet/ru'
import { sk as bsk, type TextyRozpoctu } from '../src/texty/rozpocet/sk'
import { sk, type Texty } from '../src/texty/sk'
import { cs as wcs } from '../src/texty/windows/cs'
import { de as wde } from '../src/texty/windows/de'
import { en as wen } from '../src/texty/windows/en'
import { ru as wru } from '../src/texty/windows/ru'
import { sk as wsk, type TextyWindows } from '../src/texty/windows/sk'
import { ODDELENIA } from '../src/moduly/nakupy/slovnik'

type Strom = { readonly [k: string]: unknown }

function listy(strom: Strom, cesta = ''): Map<string, unknown> {
  const v = new Map<string, unknown>()
  for (const [k, h] of Object.entries(strom)) {
    const kde = cesta ? `${cesta}.${k}` : k
    if (typeof h === 'object' && h !== null && !Array.isArray(h)) for (const [a, b] of listy(h as Strom, kde)) v.set(a, b)
    else v.set(kde, h)
  }
  return v
}

const VSETKY: Readonly<Record<Jazyk, Texty>> = { sk, cs, en, de, ru }
/** Texty, ktoré sa načítajú až s modulom; platia pre ne tie isté pravidlá. */
const PRIPOMIENKY: Readonly<Record<Jazyk, TextyPripomienok>> = { sk: psk, cs: pcs, en: pen, de: pde, ru: pru }
const PREHLAD: Readonly<Record<Jazyk, TextyPrehladu>> = { sk: hsk, cs: hcs, en: hen, de: hde, ru: hru }
const RECEPTY: Readonly<Record<Jazyk, TextyReceptov>> = { sk: rsk, cs: rcs, en: ren, de: rde, ru: rru }
const DNI: Readonly<Record<Jazyk, TextyDni>> = { sk: dsk, cs: dcs, en: den, de: dde, ru: dru }
const NAPADY: Readonly<Record<Jazyk, TextyNapadov>> = { sk: nsk, cs: ncs, en: nen, de: nde, ru: nru }
const FOTKY: Readonly<Record<Jazyk, TextyFotiek>> = { sk: fsk, cs: fcs, en: fen, de: fde, ru: fru }
const ROZPOCET: Readonly<Record<Jazyk, TextyRozpoctu>> = { sk: bsk, cs: bcs, en: ben, de: bde, ru: bru }
const HRY: Readonly<Record<Jazyk, TextyHier>> = { sk: gsk, cs: gcs, en: gen, de: gde, ru: gru }
const WINDOWS: Readonly<Record<Jazyk, TextyWindows>> = { sk: wsk, cs: wcs, en: wen, de: wde, ru: wru }
const L = Object.fromEntries(JAZYKY.map((j) => [j, listy({ ...VSETKY[j], m2: FOTKY[j], m7: PRIPOMIENKY[j], m8: DNI[j], m9: NAPADY[j], m12: WINDOWS[j], m13: RECEPTY[j], m14: ROZPOCET[j], m15: PREHLAD[j], m17: HRY[j] } as unknown as Strom)])) as Record<Jazyk, Map<string, unknown>>
const PREKLADY = JAZYKY.filter((j) => j !== 'sk')
const text = (h: unknown): string => {
  if (typeof h === 'function') return String((h as (...a: unknown[]) => unknown)(3, '1. 1. 2026', '1. 1. 2026'))
  return Array.isArray(h) ? h.join('\n') : String(h)
}
/** Text bez mena aplikácie, ktoré je vo všetkých jazykoch rovnaké. */
const bezMena = (h: unknown) => text(h).replace(/Poznámkovník\p{L}*/gu, '')

describe('preklady', () => {
  it.each(PREKLADY)('%s má presne tie isté texty ako slovenčina', (j) => {
    expect([...L[j].keys()].sort()).toEqual([...L.sk.keys()].sort())
    for (const [k, h] of L.sk) expect(typeof L[j].get(k), k).toBe(typeof h)
  })
  it.each(JAZYKY)('%s: žiadny text nie je prázdny a postupy majú rovnaký počet krokov', (j) => {
    for (const [k, h] of L[j]) expect(text(h).trim(), k).not.toBe('')
    for (const [k, h] of L.sk) if (Array.isArray(h)) expect((L[j].get(k) as string[]).length, k).toBe(h.length)
  })
  it.each(PREKLADY)('%s: doplní presne tie isté hodnoty ako slovenčina', (j) => {
    const znacky = ['⟦prvá⟧', '⟦druhá⟧']
    const doplnene = (h: unknown) => {
      const v = String((h as (...a: string[]) => unknown)(...znacky))
      return znacky.map((z) => v.split(z).length - 1)
    }
    for (const [k, h] of L.sk) if (typeof h === 'function') expect(doplnene(L[j].get(k)), k).toEqual(doplnene(h))
  })
  it.each(JAZYKY)('%s: návody menujú tlačidlá presne tak, ako sa volajú', (j) => {
    const t = VSETKY[j]
    const dvojice: readonly (readonly [string, readonly string[]])[] = [
      [t.pripojenie.snimajZariadenie, [t.moduly.rodina, t.rodina.pridatZariadenie]],
      [t.pripojenie.ukazZariadenie, [t.moduly.rodina, t.rodina.pridatZariadenie]],
      [t.pripojenie.snimajClena, [t.moduly.rodina, t.rodina.pridatClena]],
      [t.pripojenie.ukazClena, [t.moduly.rodina, t.rodina.pridatClena]],
      [t.rodina.pridatClenaText, [t.pripojenie.clen]],
      [t.rodina.pridatZariadenieText, [t.start.uzMam]],
      [t.rodina.kodDokument('X', 'Y'), [t.start.uzMam, t.pripojenie.kod]],
      [t.pripojenie.snimajSpolocne, [t.moduly.rodina, t.rodina.pridatSpolocne]],
      [t.pripojenie.ukazSpolocne, [t.moduly.rodina, t.rodina.pridatSpolocne]],
      [t.rodina.pridatSpolocneText, [t.start.uzMam, t.pripojenie.spolocne]],
      [t.rodina.odistPosledny, [t.rodina.rolyDlhe.hlavny]],
      [t.nastavenia.zmazatPosledny, [t.moduly.rodina, t.rodina.rolyDlhe.hlavny]],
      [t.udalosti.odpojeneText, [t.udalosti.nacitatZnova]],
      [t.poznamky.prazdneText, [t.zapis.tlacidlo]],
      [t.nastavenia.naPlochuPrazdna, [t.rodina.kodNadpis, t.start.uzMam, t.pripojenie.kod]],
    ]
    const p = PRIPOMIENKY[j]
    expect(p.upozornenie.kalendar).toContain(p.detail.kalendar)
    expect(p.dorucenie.skrytPopis).toContain(p.balik.skryte)
    expect(p.dorucenie.navod.bateria).toContain(p.dorucenie.nastaveniaTelefonu)
    for (const x of [t.nastavenia.lista.text, t.nastavenia.lista.podViac]) expect(x).toContain(t.moduly.viac)
    for (const [veta, mena] of dvojice) for (const m of mena) expect(veta).toContain(m)
  })
  it('šípka na predošlú obrazovku a vrátenie zmazaného sa volajú inak', () => {
    for (const j of JAZYKY) expect(VSETKY[j].spolocne.vziatSpat, j).not.toBe(VSETKY[j].spolocne.spat)
  })
  it('v žiadnom jazyku neostal text iného jazyka', () => {
    for (const [k, h] of L.cs) expect(bezMena(h), k).not.toMatch(/[ľĺŕôäĽĹŔÔÄ]|\b(alebo|ktor|sa|nie je|že by)\b/)
    for (const [k, h] of L.sk) expect(text(h), k).not.toMatch(/[ěřůĚŘŮ]/)
    for (const [k, h] of L.en) expect(bezMena(h), k).not.toMatch(/[^\p{Script=Common}a-zA-Z]/u)
    for (const [k, h] of L.de) expect(bezMena(h), k).not.toMatch(/[^\p{Script=Common}a-zA-ZäöüßÄÖÜ]/u)
    // V ruštine smie byť latinkou len meno zariadenia, systému alebo služby, kláves, súbor a značka jazyka.
    for (const [k, h] of L.ru) if (!['kod', 'rodina.kodSubor'].includes(k)) expect(bezMena(h).replace(/iPhone|iPad|Safari|Chrome|Poznámkovník|\bDock\b|Open-Meteo(\.com)?|Google|Windows( и H\b)?|Win \+ Shift \+ T|\b(Shift|Ctrl|Alt|Esc|Tab)\b/g, ''), k).not.toMatch(/\p{Script=Latin}/u)
  })
  it('text zhodný so slovenčinou je vedomý, nie zabudnutý', () => {
    /** Každá zhoda bola posúdená. Nová zhoda tu test zhodí: buď ju preložte, alebo sem pribudne. */
    const VEDOME: Readonly<Record<'en' | 'de' | 'ru', readonly string[]>> = {
      en: ['aplikacia', 'm13.jednotky.cl', 'm13.jednotky.dl', 'm13.jednotky.g', 'm13.jednotky.kg', 'm13.jednotky.l', 'm13.jednotky.lb', 'm13.jednotky.ml', 'm13.jednotky.oz', 'm14.nastavenie.eur', 'm17.dielna.level', 'm17.elektrina.meranie', 'm17.elektrina.meranieMili', 'm17.elektrina.suciastky.led', 'm17.elektrina.zadania.led.nazov', 'm17.genetik.pismena.A', 'm17.genetik.pismena.C', 'm17.genetik.pismena.G', 'm17.genetik.pismena.T', 'm17.hry.go.nazov', 'm17.hry.mahjong.nazov', 'm17.hry.reversi.nazov', 'm17.hry.robot.nazov', 'm17.hry.sudoku.nazov', 'm17.hudba.nastroje.marimba', 'm17.hudba.tempo', 'm17.hydraulika.kg', 'm17.hydraulika.stop', 'm17.mestecko.stavby.park.nazov', 'm17.meteorolog.atlas', 'm17.remeselnik.kovacSprava.para', 'm17.robot.polica.nula', 'm17.robot.polica.plus', 'm17.robot.program', 'm17.sedmove.znaky.h6', 'm17.vysivka.stehov', 'm17.zahradka.album', 'nakupy.jednotky.g', 'nakupy.jednotky.kg', 'nakupy.jednotky.l', 'nakupy.jednotky.ml'],
      de: ['aplikacia', 'm13.jednotky.cl', 'm13.jednotky.dl', 'm13.jednotky.g', 'm13.jednotky.kg', 'm13.jednotky.l', 'm13.jednotky.lb', 'm13.jednotky.ml', 'm13.jednotky.oz', 'm14.nastavenie.eur', 'm17.dielna.level', 'm17.dielna.suciastky.domino', 'm17.elektrina.meranie', 'm17.elektrina.meranieMili', 'm17.elektrina.suciastky.led', 'm17.elektrina.zadania.led.nazov', 'm17.genetik.pismena.A', 'm17.genetik.pismena.C', 'm17.genetik.pismena.G', 'm17.genetik.pismena.T', 'm17.hry.go.nazov', 'm17.hry.mahjong.nazov', 'm17.hry.reversi.nazov', 'm17.hry.sudoku.nazov', 'm17.hudba.nastroje.marimba', 'm17.hudba.tempo', 'm17.hydraulika.kg', 'm17.hydraulika.suciastky.ventil', 'm17.mestecko.stavby.park.nazov', 'm17.meteorolog.atlas', 'm17.pohladnice.casti.papier', 'm17.pohladnice.casti.text', 'm17.remeselnik.kovacSprava.para', 'm17.remeselnik.latky.atlas.nazov', 'm17.remeselnik.latky.panama.nazov', 'm17.robot.polica.nula', 'm17.robot.polica.plus', 'm17.robot.tempo', 'm17.sedmove.znaky.h6', 'm17.vysivka.stehov', 'm17.zahradka.album', 'nakupy.jednotky.g', 'nakupy.jednotky.kg', 'nakupy.jednotky.l', 'nakupy.jednotky.ml'],
      ru: ['m17.vysivka.stehov', 'aplikacia'],
    }
    for (const j of ['en', 'de', 'ru'] as const) {
      const zhodne = [...L[j]].filter(([k, h]) => text(h) === text(L.sk.get(k))).map(([k]) => k)
      expect(zhodne.sort(), j).toEqual([...VEDOME[j]].sort())
    }
  })
  it('nepoužíva odborné slová ani vykanie', () => {
    const zakazane: Readonly<Record<Jazyk, RegExp>> = {
      sk: /synchroniz|kryptogra|autentif|token|cache|klient|databáz|end-to-end|(?<!\p{L})(vaš|vám(?!\p{L})|vas(?!\p{L}))|kliknite|zadajte/iu,
      cs: /synchroniz|kryptogra|autentif|token|cache|klient|databáz|end-to-end|(?<!\p{L})(vaš|vám(?!\p{L})|vas(?!\p{L}))|kliknite|zadejte/iu,
      en: /\bsync|cryptogra|authentic|token|cache|client|database|end-to-end|\bplease\b/i,
      // „Sie“ na začiatku vety znamená „ony“, uprostred vety by to bolo vykanie.
      de: /synchronis|kryptogra|authentif|token|cache|client|datenbank|\b(Ihnen|Ihren?|Ihrem|Ihrer)\b|[\p{L},] Sie\b/u,
      ru: /синхрониз|криптогра|аутентиф|токен|кэш|клиент|база данных|(?<!\p{L})(вы|вас|вам|ваш\p{L}*)(?!\p{L})/iu,
    }
    for (const j of JAZYKY) for (const [k, h] of L[j]) expect(text(h), `${j} ${k}`).not.toMatch(zakazane[j])
  })
  it('úvodzovky a výpustka podľa jazyka', () => {
    const cudzie: Readonly<Record<Jazyk, RegExp>> = { sk: /["”«»]|'/, cs: /["”«»]|'/, en: /["„«»]|'/, de: /["”«»]|'/, ru: /["”]|'/ }
    for (const j of JAZYKY) {
      for (const [k, h] of L[j]) {
        const t = text(h)
        expect(t, `${j} ${k}`).not.toMatch(cudzie[j])
        expect(t, `${j} ${k}`).not.toContain('...')
        const pocet = (z: string) => t.split(z).length - 1
        const [a, b] = j === 'en' ? ['“', '”'] : j === 'ru' ? ['«', '»'] : ['„', '“']
        expect(pocet(a), `${j} ${k}`).toBe(pocet(b))
      }
    }
  })
  it('krátke miesta majú krátke texty', () => {
    /** Najviac znakov, ktoré sa na najužšom telefóne (360 px) zmestia do jedného riadku. */
    const miesta: readonly (readonly [number, (t: Texty) => readonly string[]])[] = [
      [13, (t) => [t.moduly.prehlad, t.moduly.poznamky, t.moduly.nakupy, t.moduly.pripomienky, t.moduly.rodina, t.moduly.recepty, t.moduly.dni, t.moduly.rozpocet, t.moduly.napady, t.moduly.hry, t.moduly.nastavenia]],
      // „Viac“ je na lište piate, navyše k štyrom častiam.
      [5, (t) => [t.moduly.viac]],
      [12, (t) => [t.zapis.tlacidlo, t.spolocne.spat, t.spolocne.vziatSpat, t.nakupy.koniecNakupu, t.verzia.obnovit, t.zapis.otvorit]],
      // Stav odosielania v hlavičke vedľa nadpisu a troch bodiek.
      [15, (t) => [t.sync.pozastaveneKratko, t.sync.staraVerziaKratko, t.sync.chybaKratko, t.sync.plneKratko, t.sync.plneZariadenieKratko]],
      [17, (t) => [t.nakupy.doObchodu, t.nakupy.vyprazdnit, t.spolocne.ulozit, t.spolocne.zmazat, t.spolocne.zrusit]],
      [15, (t) => [...Object.values(t.nastavenia.pisma), ...Object.values(t.nastavenia.rezimy)].filter((x) => x !== t.nastavenia.rezimy.auto)],
      [17, (t) => [t.nastavenia.rezimy.auto, t.nakupy.vidiRodina, t.nakupy.lenJa]],
      [20, (t) => [t.zapis.doPoznamok, t.zapis.doNakupu, t.zapis.pripomenut]],
      [
        31,
        (t) => [
          t.start.zacat, t.start.uzMam, t.start.plochaAdresa, t.start.otvoritTu, t.start.skusitZnova, t.pripojenie.nasnimat, t.pripojenie.ukazat, t.pripojenie.obnovaHotovo,
          t.parovanie.potvrdit, t.parovanie.novyKod, t.rodina.zalozit, t.rodina.pripojitSa, t.rodina.pridatClena, t.rodina.pridatZariadenie, t.rodina.odobrat, t.rodina.odist,
          t.rodina.odistSKopiou, t.rodina.odistBez, t.rodina.zmazatRodinu, t.rodina.odpojit, t.rodina.kodUkazat, t.rodina.kodUlozit, t.rodina.kodVytlacit, t.rodina.kodSkopirovat,
          t.rodina.kodOdlozilSom, t.rodina.kodNovy, t.rodina.pridatSpolocne, t.rodina.spolocneOdpojit, t.rodina.spolocneVymazat, t.nastavenia.naPlochu, t.nastavenia.zmazatTlacidlo, t.nastavenia.zmazatNajprvExport, t.sync.teraz, t.odkazy.odoslat, t.odkazy.napisatOTom, t.odkazy.autor.vybavit, t.odkazy.autor.odpovedat,
        ],
      ],
    ]
    for (const j of JAZYKY) for (const x of [FOTKY[j].odstranit, FOTKY[j].poslatRodine, FOTKY[j].poslatDospelym, FOTKY[j].poslatMne]) expect([...x].length, `${j}: ${x}`).toBeLessThanOrEqual(31)
    for (const j of JAZYKY) for (const [najviac, daj] of miesta) for (const t of daj(VSETKY[j])) expect([...t].length, `${j}: ${t}`).toBeLessThanOrEqual(najviac)
  })
  it('každé oddelenie má názov v každom jazyku', () => {
    for (const j of JAZYKY) for (const id of ODDELENIA) expect(VSETKY[j].nakupy.kategorie[id], j).toBeTruthy()
  })
})

describe('množné čísla', () => {
  it('tvary sedia s pravidlami jazykov pre všetky počty', () => {
    const tri: Readonly<Record<string, string>> = { one: 'jeden', few: 'dva', many: 'vela', other: 'vela' }
    for (let n = 0; n <= 250; n++) {
      for (const j of ['sk', 'cs']) expect(tvar(n, 'jeden', 'dva', 'vela'), `${j} ${n}`).toBe(tri[new Intl.PluralRules(j).select(n)])
      expect(tvarRu(n, 'jeden', 'dva', 'vela'), `ru ${n}`).toBe(tri[new Intl.PluralRules('ru').select(n)])
      for (const j of ['en', 'de']) expect(tvarDvoch(n, 'one', 'other'), `${j} ${n}`).toBe(new Intl.PluralRules(j).select(n))
    }
  })
  it('nula, jeden a viac v každom jazyku', () => {
    expect([0, 1, 3, 5].map(sk.nastavenia.importHotovo)).toEqual(['Všetko z tohto súboru tu už je', 'Pridaná 1 vec', 'Pridané 3 veci', 'Pridaných 5 vecí'])
    expect([1, 3, 5].map(cs.nakupy.vyprazdnene)).toEqual(['Smazána 1 věc', 'Smazány 3 věci', 'Smazáno 5 věcí'])
    expect([1, 2].map(de.nakupy.vyprazdnene)).toEqual(['1 Sache gelöscht', '2 Sachen gelöscht'])
    expect([1, 2, 5, 11, 21].map(ru.nakupy.vyprazdnene)).toEqual(['Удалён 1 товар', 'Удалено 2 товара', 'Удалено 5 товаров', 'Удалено 11 товаров', 'Удалён 21 товар'])
    for (const j of JAZYKY) expect(VSETKY[j].nastavenia.importHotovo(0), j).not.toContain('0')
  })
  it('počty vo vetách', () => {
    expect([0, 1, 2, 4, 5, 21, 22].map((n) => sPoctom(n, 'vec', 'veci', 'vecí'))).toEqual(['0 vecí', '1 vec', '2 veci', '4 veci', '5 vecí', '21 vecí', '22 vecí'])
    expect(sk.sync.caka(3)).toBe('3 zmeny čakajú na odoslanie')
    expect(cs.sync.caka(1)).toBe('1 změna čeká na odeslání')
    expect([1, 2].map(en.sync.caka)).toEqual(['1 change waiting to be sent', '2 changes waiting to be sent'])
    expect([1, 2].map(de.sync.caka)).toEqual(['1 Änderung noch nicht gesendet', '2 Änderungen noch nicht gesendet'])
    expect([1, 2, 5, 11, 21, 22].map(ru.sync.caka)).toEqual([
      '1 изменение ждёт отправки', '2 изменения ждут отправки', '5 изменений ждут отправки', '11 изменений ждут отправки', '21 изменение ждёт отправки', '22 изменения ждут отправки',
    ])
    expect([1, 3, 30].map(ru.poznamky.zmazane)).toEqual(['Остался 1 день', 'Осталось 3 дня', 'Осталось 30 дней'])
    expect([0, 1, 2].map(en.nakupy.ostava)).toEqual(['Everything’s bought', '1 item left', '2 items left'])
  })
})

describe('pripomienky slovom', () => {
  it('ostávajúce dni a opakovanie v každom jazyku', () => {
    expect([0, 1, 2, 5].map(psk.cas.ostava)).toEqual(['dnes', 'zajtra', 'o 2 dni', 'o 5 dní'])
    expect([1, 2, 5, 21].map(pru.cas.ostava)).toEqual(['завтра', 'через 2 дня', 'через 5 дней', 'через 21 день'])
    expect([1, 2, 5].map(psk.cas.po)).toEqual(['1 deň po termíne', '2 dni po termíne', '5 dní po termíne'])
    expect([1, 2, 5].map(pcs.opakovanie.tyzdne)).toEqual(['každý týden', 'každé 2 týdny', 'každých 5 týdnů'])
    expect([1, 2, 3, 11, 21, 31].map(pen.opakovanie.denVMesiaci)).toEqual(['on the 1st', 'on the 2nd', 'on the 3rd', 'on the 11th', 'on the 21st', 'on the 31st'])
  })
  it('poradie v mesiaci má rod podľa dňa', () => {
    const dni = (p: TextyPripomienok, n: number) => p.cas.dni.map((meno, d) => p.opakovanie.poradie(n, d, meno))
    expect(dni(psk, 2)).toEqual(['druhý pondelok', 'druhý utorok', 'druhá streda', 'druhý štvrtok', 'druhý piatok', 'druhá sobota', 'druhá nedeľa'])
    expect(dni(psk, -1)[2]).toBe('posledná streda')
    expect(dni(pcs, 2)).toEqual(['druhé pondělí', 'druhé úterý', 'druhá středa', 'druhý čtvrtek', 'druhý pátek', 'druhá sobota', 'druhá neděle'])
    expect(dni(pru, 1)).toEqual(['первый понедельник', 'первый вторник', 'первая среда', 'первый четверг', 'первая пятница', 'первая суббота', 'первое воскресенье'])
    expect(dni(pde, -1)[0]).toBe('letzter Montag')
  })
})

describe('dôležité dni slovom', () => {
  it('vek má správny tvar v každom jazyku', () => {
    expect([1, 3, 42].map(psk.den.rokov)).toEqual(['1 rok', '3 roky', '42 rokov'])
    expect([1, 3, 42].map(pcs.den.rokov)).toEqual(['1 rok', '3 roky', '42 let'])
    expect([1, 3, 42, 51].map(pru.den.rokov)).toEqual(['1 год', '3 года', '42 года', '51 год'])
    expect([1, 2, 13, 21].map(pen.den.vyrocie)).toEqual(['1st anniversary', '2nd anniversary', '13th anniversary', '21st anniversary'])
  })
  it('pri pamätnom dni a človeku, ktorý už nie je, niet gratulácie', () => {
    for (const j of JAZYKY) expect(DNI[j].kroky.ticho).not.toMatch(/narodenin|narozenin|birthday|Geburtstag|рожден/i)
  })
})

describe('nezlomiteľné medzery', () => {
  const vidno = (t: string) => t.replaceAll('\u00a0', '~')
  it('jednopísmenové slová, čísla a pomlčka', () => {
    expect(vidno(nezlom('Zmeny sú v zariadení a odošlú sa v noci po 1:00', 'sk'))).toBe('Zmeny sú v~zariadení a~odošlú sa v~noci po 1:00')
    expect(vidno(nezlom('Otevře se i bez internetu, a v noci taky', 'cs'))).toBe('Otevře se i~bez internetu, a~v~noci taky')
    expect(vidno(nezlom('Твои заметки — только твои, и в корзине', 'ru'))).toBe('Твои заметки~— только твои, и~в~корзине')
    expect(vidno(nezlom('Čakajú od 22. 12. 2026, ostáva 30 dní', 'sk'))).toBe('Čakajú od 22.~12.~2026, ostáva 30~dní')
    expect(vidno(nezlom('Put a note for 30 days', 'en'))).toBe('Put a note for 30~days')
  })
  it('platia aj pre vety s doplnenou hodnotou, zoznamy krokov a nemenia slová', () => {
    const t = sNezlomitelnymi(sk, 'sk')
    expect(vidno(t.sync.pozastavene('1:00'))).toContain('v~noci po 1:00')
    expect(vidno(t.nastavenia.naPlochuIphone[0]!)).toBe('Ťukni na „Zdieľať“ (štvorec so šípkou nahor). Ak ho nevidíš, najprv ťukni na tri bodky.')
    expect(t.rodina.kodDokument('X', 'Y')).toBe(sk.rodina.kodDokument('X', 'Y'))
    for (const j of JAZYKY) for (const [k, h] of listy(sNezlomitelnymi({ ...VSETKY[j], m2: FOTKY[j], m7: PRIPOMIENKY[j], m8: DNI[j], m9: NAPADY[j], m12: WINDOWS[j], m13: RECEPTY[j], m14: ROZPOCET[j], m15: PREHLAD[j] }, j) as unknown as Strom)) expect(text(h).replaceAll('\u00a0', ' '), `${j} ${k}`).toBe(text(L[j].get(k)))
  })
})

describe('jazyk zariadenia', () => {
  it('prvý známy v poradí zariadenia, inak angličtina', () => {
    expect(jazykZariadenia(['pl', 'cs-CZ', 'sk'])).toBe('cs')
    expect(jazykZariadenia(['de-AT', 'en'])).toBe('de')
    expect(jazykZariadenia(['ru'])).toBe('ru')
    expect(jazykZariadenia(['fr-FR', 'es'])).toBe('en')
    expect(jazykZariadenia([])).toBe('en')
    // „csb“ (kašubčina) nie je čeština.
    expect(jazykZariadenia(['csb'])).toBe('en')
  })
  it('dátumy a hodiny podľa krajiny zariadenia, ak hovorí tým istým jazykom', () => {
    expect(kodPreZariadenie('en', 'en-GB', ['sk-SK', 'en-US'])).toBe('en-US')
    expect(kodPreZariadenie('en', 'en-GB', ['sk-SK', 'en'])).toBe('en-GB')
  })
  it('každý jazyk má svoje meno a priečinok návodov', () => {
    expect(JAZYKY.map((j) => MENA_JAZYKOV[j])).toEqual(['Slovenčina', 'Čeština', 'English', 'Deutsch', 'Русский'])
    expect(JAZYKY.map(cestaStranky)).toEqual(['/', '/cs/', '/en/', '/de/', '/ru/'])
  })
})
