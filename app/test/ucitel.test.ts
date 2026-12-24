// SPDX-License-Identifier: MPL-2.0
// Údaje a rozhodovanie modulu Pre učiteľov (0016). Dátumy samotné strojom overiť nejdú, len to, že si neodporujú.
import type { Pripomienka } from '@poznamkovnik/jadro'
import { describe, expect, it } from 'vitest'
import { denSlovne } from '../src/lib/cas'
import { jeVypnuty } from '../src/lib/lista.svelte'
import { MODULY } from '../src/moduly/register'
import { doSkoly, jarne, jePrazdninami, KRAJINY_SKOLY, menoOblasti, mesiaceRoka, OBLASTI, obdobia, oDni, platiRok, prazdninyTeraz, ROK, rozoberOblast, zlozOblast } from '../src/moduly/ucitel/skola'
import { rozsah } from '../src/moduly/ucitel/slovom'
import { buduceTerminy, denPripomienky, denUlohy, druhUdalosti, kdeVedie, menoPripomienky, najdiOdkazy, navrhyUloh, nazvyTerminu, OBLASTI_ODKAZOV, ODKAZY, prevzata, TERMINY, ULOHY } from '../src/moduly/ucitel/udaje'
import { nezlom, sNezlomitelnymi } from '../src/texty/medzery'
import { cs } from '../src/texty/ucitel/cs'
import { sk } from '../src/texty/ucitel/sk'

const T = { sk, cs }
const skutocny = (d: string) => new Date(`${d}T00:00:00Z`).toISOString().slice(0, 10) === d
const pripomienka = (nazov: string, datum: string, zmena: Partial<Pripomienka> = {}): Pripomienka => ({ id: nazov, nazov, termin: { datum, pasmo: 'Europe/Bratislava' }, stav: 'aktivna', predstihy: [0], ...zmena }) as unknown as Pripomienka

describe('školský rok', () => {
  it('obdobia idú po sebe, neprekrývajú sa a sú v školskom roku', () => {
    for (const k of KRAJINY_SKOLY) {
      for (const oblast of OBLASTI[k]) {
        const v = obdobia(k, oblast)
        expect(v.map((o) => o.druh), oblast).toEqual(['zaciatok', 'jesenne', 'vianocne', 'polrok', 'polrocne', 'jarne', 'velkonocne', 'koniec', 'letne'])
        v.forEach((o, i) => {
          expect(skutocny(o.od) && skutocny(o.do) && o.od <= o.do && o.od >= ROK.od && o.do <= ROK.do, `${oblast} ${o.druh}`).toBe(true)
          if (i > 0) expect(o.od > v[i - 1]!.do, `${oblast} ${o.druh}`).toBe(true)
        })
      }
    }
  })
  it('každý z ôsmich krajov a každý okres má jarné prázdniny práve raz', () => {
    expect([...jarne('SK').flatMap((o) => o.oblasti!)].sort()).toEqual(['BA', 'BB', 'KE', 'NR', 'PO', 'TN', 'TT', 'ZA'])
    const okresy = jarne('CZ').flatMap((o) => o.oblasti!)
    // 76 okresov a Praha rozdelená na dve časti.
    expect(okresy).toHaveLength(78)
    expect(new Set(okresy).size).toBe(78)
    expect(OBLASTI.CZ.slice(0, 2)).toEqual(['Benešov', 'Beroun'])
  })
  it('deň návratu do školy sedí s tým, čo uvádza ministerstvo', () => {
    const NASTUP = { jesenne: '2026-11-02', vianocne: '2027-01-08', polrocne: '2027-02-02', velkonocne: '2027-03-31', letne: '2027-09-01' }
    const JARNE = { BB: '2027-02-22', ZA: '2027-02-22', TN: '2027-02-22', KE: '2027-03-01', PO: '2027-03-01', BA: '2027-03-08', NR: '2027-03-08', TT: '2027-03-08' }
    for (const [kraj, den] of Object.entries(JARNE)) {
      const v = obdobia('SK', kraj)
      expect(Object.fromEntries(v.filter(jePrazdninami).map((o) => [o.druh, doSkoly(o, 'SK', v)])), kraj).toEqual({ ...NASTUP, jarne: den })
    }
    // Česko: po Zelenom štvrtku je Veľký piatok a Veľkonočný pondelok.
    const cz = obdobia('CZ', 'Praha 1–5')
    expect(doSkoly(cz.find((o) => o.druh === 'velkonocne')!, 'CZ', cz)).toBe('2027-03-30')
  })
  it('počas prázdnin povie, kedy do školy, inak ktoré prídu', () => {
    const co = (dnes: string, k: 'SK' | 'CZ', oblast?: string) => {
      const { prebiehaju, dalsie } = prazdninyTeraz(dnes, k, oblast)
      return [prebiehaju && `${prebiehaju.druh} ${prebiehaju.skola}`, dalsie && `${dalsie.druh} ${oDni(dnes, dalsie.od)}`]
    }
    expect(co('2026-12-24', 'SK', 'KE')).toEqual(['vianocne 2027-01-08', 'polrocne 39'])
    expect(co('2026-12-24', 'CZ', 'Kladno')).toEqual(['vianocne 2027-01-04', 'polrocne 36'])
    expect(co('2027-01-08', 'SK', 'KE')).toEqual([undefined, 'polrocne 24'])
    expect(co('2027-02-10', 'SK', 'KE')).toEqual([undefined, 'jarne 12'])
    // Víkend po prázdninách je ešte voľno.
    expect(co('2027-02-27', 'SK', 'KE')).toEqual(['jarne 2027-03-01', 'velkonocne 26'])
    // Polročné a hneď po nich jarné: do školy sa ide až po oboch.
    expect(co('2027-01-30', 'CZ', 'Liberec')).toEqual(['polrocne 2027-02-08', 'jarne 2'])
    expect(co('2027-02-03', 'CZ', 'Liberec')).toEqual(['jarne 2027-02-08', 'velkonocne 50'])
    expect(co('2027-08-31', 'SK', 'KE')).toEqual(['letne 2027-09-01', undefined])
    // Bez kraja sa cudzie jarné prázdniny neukážu.
    expect(co('2027-02-10', 'SK')).toEqual([undefined, 'velkonocne 43'])
  })
  it('mimo školského roka 2026/2027 nič neplatí', () => {
    for (const dnes of ['2026-08-31', '2027-09-01', '2028-02-01']) {
      expect(platiRok(dnes)).toBe(false)
      expect(prazdninyTeraz(dnes, 'SK', 'KE')).toEqual({})
      expect(buduceTerminy(dnes, 'SK')).toEqual([])
      expect(navrhyUloh(dnes, 'SK', [], [])).toEqual([])
    }
  })
  it('uložený kraj sa prečíta späť a neznámy je, akoby nebol', () => {
    for (const krajina of KRAJINY_SKOLY) for (const oblast of OBLASTI[krajina]) expect(rozoberOblast(zlozOblast({ krajina, oblast }))).toEqual({ krajina, oblast })
    for (const zle of [undefined, null, 5, '', 'SK/', 'SK/XX', 'PL/BA', 'CZ/BA', 'BA', { krajina: 'SK' }]) expect(rozoberOblast(zle)).toBeUndefined()
    expect(menoOblasti({ krajina: 'SK', oblast: 'KE' })).toBe('Košický kraj')
  })
  it('kalendár na tlač má všetky dni, prázdniny aj sviatky na svojom mieste', () => {
    const m = mesiaceRoka('SK', 'KE')
    expect(m.map((x) => x.prvy.slice(0, 7))).toEqual(['2026-09', '2026-10', '2026-11', '2026-12', '2027-01', '2027-02', '2027-03', '2027-04', '2027-05', '2027-06', '2027-07', '2027-08'])
    for (const x of m) for (const t of x.tyzdne) expect(t).toHaveLength(7)
    const dni = new Map(m.flatMap((x) => x.tyzdne.flat()).flatMap((d) => (d ? [[d.datum, d] as const] : [])))
    expect(dni.size).toBe(365)
    // V roku 2026 sa 15. septembra pracuje, v roku 2027 je 8. máj zasa voľný (0010). 1. september 2026 je utorok.
    expect(m[0]!.tyzdne[0]!.map((d) => d?.den)).toEqual([undefined, 1, 2, 3, 4, 5, 6])
    expect([...dni.values()].filter((d) => d.prazdniny && d.datum < '2027-07-01')).toHaveLength(2 + 16 + 1 + 5 + 6)
    expect(['2026-09-01', '2026-09-15', '2026-12-25', '2027-05-08', '2027-03-26'].map((d) => dni.get(d)!.volno)).toEqual([false, false, true, true, true])
    expect([...dni.values()].filter((d) => d.vyznacny).map((d) => d.datum)).toEqual(['2027-01-29', '2027-06-30'])
  })
})

describe('dôležité termíny', () => {
  it('každý má skutočný dátum, oba jazyky a odkaz na oficiálny zdroj', () => {
    expect(new Set(TERMINY.terminy.map((t) => t.id)).size).toBe(TERMINY.terminy.length)
    for (const t of TERMINY.terminy) {
      expect(skutocny(t.do) && (t.od === undefined || (skutocny(t.od) && t.od <= t.do)), t.id).toBe(true)
      expect(t.sk.nazov && t.cs.nazov && (t.sk.popis === undefined) === (t.cs.popis === undefined), t.id).toBeTruthy()
      expect(new URL(t.zdroj).protocol).toBe('https:')
      expect(['minedu.sk', 'nucem.sk', 'eprihlasky.iedu.sk', 'static.slov-lex.sk'], t.id).toContain(kdeVedie(t.zdroj))
    }
    // Maturitné dni sú v poradí jazyk, cudzie jazyky, matematika; Testovanie 9 ich nekríži.
    expect(['ms-jazyk', 'ms-cudzie', 'ms-mat', 't9'].map((id) => TERMINY.terminy.find((t) => t.id === id)!.od)).toEqual(['2027-03-09', '2027-03-10', '2027-03-11', '2027-03-17'])
  })
  it('prešlý sa neukáže, trvajúci áno a pripomienka je na deň, ktorý ešte len bude', () => {
    const ids = (dnes: string) => buduceTerminy(dnes, 'SK').map((t) => t.id)
    expect(ids('2026-12-24').slice(0, 3)).toEqual(['ms-zmeny', 'ps-pocty', 'ps-prihlasky'])
    expect(ids('2027-02-08')).not.toContain('ps-pocty')
    expect(ids('2027-02-20')[0]).toBe('ps-prihlasky')
    expect(ids('2027-02-21')[0]).toBe('ms-jazyk')
    expect(buduceTerminy('2027-01-10', 'CZ')).toEqual([])
    const prihlasky = TERMINY.terminy.find((t) => t.id === 'ps-prihlasky')!
    expect(denPripomienky(prihlasky, '2027-01-10')).toBe('2027-02-08')
    expect(denPripomienky(prihlasky, '2027-02-10')).toBe('2027-02-20')
    expect(menoPripomienky(TERMINY.terminy.find((t) => t.id === 't9')!, 'sk', sk).replaceAll('\u00a0', ' ')).toBe('Testovanie 9, do 18. marca')
  })
  it('termín, z ktorého už pripomienka je, sa spozná aj po zmene jazyka a hodiny', () => {
    const t9 = TERMINY.terminy.find((t) => t.id === 't9')!
    const nazvy = nazvyTerminu(t9, sk)
    expect(prevzata(nazvy, [pripomienka('Testovanie 9, do 18. marca', '2027-03-17')])).toBeDefined()
    expect(prevzata(nazvy, [pripomienka('Testovanie 9, do 18. března', '2027-03-16', { stav: 'hotova' })])).toBeDefined()
    expect(prevzata(nazvy, [pripomienka('Testovanie 9', '2027-03-17'), pripomienka('Testovanie 9, do 18. marca', '2028-03-17')])).toBeUndefined()
  })
})

describe('navrhované úlohy', () => {
  it('deň je pracovný, v čase, keď sa úloha ponúka, a nie je v prázdninách celej krajiny', () => {
    expect(new Set(ULOHY.map((u) => u.id)).size).toBe(ULOHY.length)
    for (const u of ULOHY) {
      expect([u.od, u.do, u.den].every(skutocny) && u.od <= u.den && u.den <= u.do && u.od >= ROK.od && u.do <= ROK.do, u.id).toBe(true)
      expect([0, 6], u.id).not.toContain(new Date(`${u.den}T00:00:00Z`).getUTCDay())
      if (u.den < '2027-07-01') for (const k of KRAJINY_SKOLY) if ((u.krajina ?? k) === k) expect(obdobia(k).some((o) => jePrazdninami(o) && o.od <= u.den && u.den <= o.do), `${u.id} ${k}`).toBe(false)
    }
  })
  it('ponúkne sa len v svojom čase, prevzatá ani skrytá sa nevráti', () => {
    const ids = (dnes: string, p: readonly Pripomienka[] = [], s: readonly string[] = [], k: 'SK' | 'CZ' = 'SK') => navrhyUloh(dnes, k, p, s).map((u) => u.id)
    expect(ids('2026-12-24')).toEqual(['do-polroka'])
    expect(ids('2027-01-12')).toEqual(['do-polroka', 'rada-polrok', 'hodnotenie-polrok', 'opakovanie-maturita', 'forma-t9'])
    expect(ids('2027-01-12', [], [], 'CZ')).toEqual(['do-polroka', 'rada-polrok', 'hodnotenie-polrok'])
    expect(ids('2027-01-12', [pripomienka('Uzavrieť hodnotenie za 1. polrok', '2027-01-20', { stav: 'hotova' })], ['do-polroka'])).toEqual(['rada-polrok', 'opakovanie-maturita', 'forma-t9'])
    // Prevzatá po česky sa po prepnutí jazyka neponúkne druhý raz.
    expect(ids('2027-01-12', [pripomienka('Uzavřít hodnocení za 1. pololetí', '2027-01-20')])).not.toContain('hodnotenie-polrok')
  })
  it('keď navrhnutý deň už bol, vezme sa najbližší pracovný', () => {
    const u = ULOHY.find((x) => x.id === 'hodnotenie-polrok')!
    expect(denUlohy(u, '2027-01-10')).toBe('2027-01-20')
    expect(denUlohy(u, '2027-01-22')).toBe('2027-01-25')
    expect(denUlohy(u, '2027-01-26')).toBe('2027-01-27')
    expect(denUlohy(u, '2027-01-27')).toBe('2027-01-27')
  })
})

describe('školské udalosti podľa názvu', () => {
  it('spozná vlastné tlačidlá v oboch jazykoch aj to, čo človek napíše sám', () => {
    for (const j of ['sk', 'cs'] as const) for (const [druh, nazov] of Object.entries(T[j].udalosti.druhy)) expect(druhUdalosti(nazov), nazov).toBe(druh)
    const VETY: Readonly<Record<string, string>> = {
      'Porada k maturite': 'porada', 'pracovná porada': 'porada', 'Pripraviť sa na poradu': 'porada', 'predmetová komisia': 'porada', 'pedagogická porada': 'rada', 'klasifikačná porada': 'rada', 'Pedagogická rada polročná': 'rada',
      'rodičovské 3.B': 'rodicia', 'třídní schůzky': 'rodicia', 'dozor na chodbe': 'dozor', 'exkurzia do planetária': 'akcia', 'Vianočná besiedka': 'akcia', 'lyžiarsky kurz': 'akcia', 'koncoročný výlet': 'akcia', 'škola v prírode': 'akcia', 'školní výlet': 'akcia',
    }
    for (const [veta, druh] of Object.entries(VETY)) expect(druhUdalosti(veta), veta).toBe(druh)
  })
  it('bežné pripomienky medzi školské nepatria', () => {
    for (const v of ['Poradiť sa s mamou', 'akcia v obchode', 'zavolať do školy', 'Zubár', 'kúpiť radu na kvety', 'výlet s deťmi', 'poradovník u lekára', 'Rada mesta']) expect(druhUdalosti(v), v).toBeUndefined()
  })
})

describe('odkazy', () => {
  it('sú len oficiálne alebo s otvorenou licenciou, každý raz a cez https', () => {
    expect(new Set(ODKAZY.odkazy.map((o) => o.url)).size).toBe(ODKAZY.odkazy.length)
    for (const o of ODKAZY.odkazy) {
      expect(['oficialne', 'CC0-1.0', 'CC-BY-4.0', 'CC-BY-SA-4.0', 'etalab-2.0'], o.id).toContain(o.preco)
      expect(new URL(o.url).protocol, o.id).toBe('https:')
      expect(o.oblasti.length > 0 && o.oblasti.every((x) => OBLASTI_ODKAZOV.includes(x)), o.id).toBe(true)
      expect(o.sk.endsWith('.') && o.cs.endsWith('.'), o.id).toBe(true)
    }
    for (const x of OBLASTI_ODKAZOV) expect(ODKAZY.odkazy.some((o) => o.oblasti.includes(x)), x).toBe(true)
  })
  it('hľadá v názve, opise, adrese aj oblasti bez diakritiky; prvé sú z krajiny školy', () => {
    const ids = (h: string, oblast?: (typeof OBLASTI_ODKAZOV)[number], k: 'SK' | 'CZ' = 'SK', j: 'sk' | 'cs' = 'sk') => najdiOdkazy(h, oblast, k, j, T[j].odkazy).map((o) => o.id)
    expect(ids('financna')).toEqual(['5penazi'])
    expect(ids('skolsky zakon')[0]).toBe('skolsky-zakon')
    expect(ids('nemecky')).toEqual(['zum'])
    expect(ids('slov-lex')).toHaveLength(4)
    expect(ids('', 'financie')).toEqual(['5penazi'])
    expect(ids('')).toHaveLength(ODKAZY.odkazy.length)
    expect(ids('', undefined, 'CZ', 'cs')[0]).toBe('msmt')
    expect(ids('xyz')).toEqual([])
  })
})

describe('texty', () => {
  type Strom = { readonly [k: string]: unknown }
  const listy = (s: Strom, cesta = ''): [string, string][] => Object.entries(s).flatMap(([k, h]) => (typeof h === 'object' && h !== null ? listy(h as Strom, `${cesta}${k}.`) : [[cesta + k, typeof h === 'function' ? String((h as (...a: unknown[]) => unknown)(3)) : String(h)]] as [string, string][]))
  const zUdajov = (j: 'sk' | 'cs'): [string, string][] => [
    ...ULOHY.map((u) => [`uloha ${u.id}`, u[j]] as [string, string]),
    ...ODKAZY.odkazy.map((o) => [`odkaz ${o.id}`, o[j]] as [string, string]),
    ...TERMINY.terminy.flatMap((t) => [[`termin ${t.id}`, t[j].nazov], [`termin ${t.id} popis`, t[j].popis ?? '-']] as [string, string][]),
  ]
  const VSETKO = { sk: [...listy(sk as unknown as Strom), ...zUdajov('sk')], cs: [...listy(cs as unknown as Strom), ...zUdajov('cs')] }
  it('čeština má to isté čo slovenčina, bez slovenských slov, a naopak', () => {
    expect(VSETKO.cs.map(([k]) => k)).toEqual(VSETKO.sk.map(([k]) => k))
    // Testovanie 9 je slovenská skúška a volá sa rovnako aj po česky.
    for (const [k, h] of VSETKO.cs) expect(h.replaceAll('Testovanie 9', ''), k).not.toMatch(/[ľĺŕôäĽĹŔÔÄ]|\b(alebo|ktor|sa|nie je|že by)\b/)
    for (const [k, h] of VSETKO.sk) expect(h, k).not.toMatch(/[ěřůĚŘŮ]/)
  })
  it('tykajú, nemajú odborné slová, prázdne miesta ani zlé úvodzovky', () => {
    for (const j of ['sk', 'cs'] as const) {
      for (const [k, h] of VSETKO[j]) {
        expect(h.trim(), `${j} ${k}`).not.toBe('')
        expect(h, `${j} ${k}`).not.toMatch(/synchroniz|token|cache|klient|databáz|(?<!\p{L})(vaš|vám(?!\p{L})|vas(?!\p{L}))|kliknite|zadajte|zadejte|\.\.\.|["”«»]|'/iu)
      }
      expect(listy(sNezlomitelnymi(T[j], j) as unknown as Strom).map(([, h]) => h.replaceAll('\u00a0', ' '))).toEqual(listy(T[j] as unknown as Strom).map(([, h]) => h))
    }
  })
  it('počty a dátumy sú v správnom tvare', () => {
    expect([1, 3, 32].map(sk.odkazy.popis)).toEqual(['1 overený zdroj podľa oblasti', '3 overené zdroje podľa oblasti', '32 overených zdrojov podľa oblasti'])
    const cisty = (t: string) => t.replaceAll('\u00a0', ' ')
    expect(cisty(rozsah('2027-02-15', '2027-02-19', { kod: 'sk' }))).toBe('15. – 19. februára')
    expect(cisty(rozsah('2026-12-23', '2027-01-07', { kod: 'sk' }))).toBe('23. decembra – 7. januára')
    expect(cisty(rozsah('2027-02-15', '2027-02-21', { kod: 'cs' }))).toBe('15. – 21. února')
    expect(cisty(rozsah('2027-02-01', '2027-02-01', { kod: 'sk' }))).toBe(cisty(denSlovne('2027-02-01', { kod: 'sk' })))
    expect(nezlom(sk.udalosti.sukromie, 'sk')).toContain('žiakov')
  })
  it('modul je o školskom roku, nie o žiakoch: na ich údaje sa nikde nepýta', () => {
    const komponenty = import.meta.glob<string>('../src/moduly/ucitel/*.svelte', { query: '?raw', import: 'default', eager: true })
    expect(Object.keys(komponenty).length).toBeGreaterThan(8)
    // Jediné pole, do ktorého sa v module píše, je hľadanie v odkazoch.
    const polia = Object.entries(komponenty).flatMap(([f, t]) => [...t.matchAll(/<(?:input|textarea)\b[^>]*>/g)].map((m) => `${f.split('/').at(-1)} ${/type="(\w+)"/.exec(m[0])?.[1]}`))
    expect(polia).toEqual(['Odkazy.svelte search'])
    for (const j of ['sk', 'cs'] as const) expect(T[j].udalosti.sukromie).toMatch(/známky/)
  })
})

describe('zapnutie', () => {
  it('je vypnutý, kým ho človek nezapne, a len po slovensky a po česky', () => {
    const m = MODULY.find((x) => x.id === 'ucitel')!
    expect([jeVypnuty(m, undefined), jeVypnuty(m, {}), jeVypnuty(m, { ucitel: false }), jeVypnuty(m, { ucitel: true })]).toEqual([true, true, true, false])
    expect(m.jazyky).toEqual(['sk', 'cs'])
    // Ostatné časti sa nezmenili: chýbajúci údaj znamená zapnuté.
    for (const x of MODULY.filter((y) => y !== m)) expect(jeVypnuty(x, {}), x.id).toBe(false)
    expect(MODULY.filter((x) => x.predvoleneVypnuty).map((x) => x.id)).toEqual(['ucitel'])
  })
})
