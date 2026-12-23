// SPDX-License-Identifier: MPL-2.0
// Kontrola obsahu zbierky: čo sa dá overiť strojom. Či recept naozaj chutí, povie až ten, kto ho uvarí (`vyskusane`).
import { describe, expect, it } from 'vitest'
import csZnenie from '../../obsah/recepty/cs.json'
import skZnenie from '../../obsah/recepty/sk.json'
import surove from '../../obsah/recepty/zbierka.json'
import { normalizuj } from '../src/lib/text'
import { najdiHeslo } from '../src/moduly/nakupy/slovnik'
import { useky } from '../src/moduly/recepty/cas'
import { jazykTextu, vyberHlas } from '../src/moduly/recepty/hlas'
import { scitajSuroviny } from '../src/moduly/recepty/nakup'
import { surovinyKroku } from '../src/moduly/recepty/krok'
import { maStitok, novyZoZbierky, type ReceptZbierky, STITKY, type UdajeReceptu, type ZnenieReceptu, zlozZbierku } from '../src/moduly/recepty/zbierka'
import { cs } from '../src/texty/recepty/cs'
import { sk } from '../src/texty/recepty/sk'

const T = { sk, cs }
const udaje = surove as Record<string, UdajeReceptu>
const ZNENIA: Readonly<Record<'sk' | 'cs', Record<string, ZnenieReceptu>>> = { sk: skZnenie, cs: csZnenie }
const zbierka = { sk: zlozZbierku(udaje, ZNENIA.sk, 'zdroj'), cs: zlozZbierku(udaje, ZNENIA.cs, 'zdroj') }
/** Pre každý recept v oboch jazykoch; chyby naraz, aby sa dali opraviť naraz. */
const chyby = (over: (r: ReceptZbierky, jazyk: 'sk' | 'cs') => readonly string[]) => (['sk', 'cs'] as const).flatMap((j) => zbierka[j].flatMap((r) => over(r, j).map((ch) => `${j} ${r.id}: ${ch}`)))
const kroky = (r: ReceptZbierky) => r.kroky.map((k) => k.text)
const cele = (r: ReceptZbierky) => [r.nazov, ...r.suroviny.flatMap((s) => [s.nazov, s.poznamka ?? '']), ...kroky(r)].join('\n')
const slova = (t: string) => normalizuj(t).split(/[^\p{L}]+/u).filter(Boolean)

describe('zbierka receptov', () => {
  it('je ich 40 až 50, v oboch jazykoch tie isté, každý má porcie, čas, druh a štítok', () => {
    expect(zbierka.sk.length).toBeGreaterThanOrEqual(40)
    expect(zbierka.sk.length).toBeLessThanOrEqual(50)
    for (const j of ['sk', 'cs'] as const) expect(Object.keys(ZNENIA[j])).toEqual(Object.keys(udaje))
    for (const [k, u] of Object.entries(udaje)) {
      expect(k).toMatch(/^[a-z]+(?:-[a-z]+)*$/)
      expect(['polievka', 'hlavne', 'priloha', 'sladke', 'ranajky'], k).toContain(u.druh)
      expect(u.porcie >= 1 && u.porcie <= 20 && Number.isInteger(u.porcie), k).toBe(true)
      expect(u.minut >= 5 && u.minut <= 240 && u.minut % 5 === 0, k).toBe(true)
      expect(typeof u.vyskusane, k).toBe('boolean')
    }
    for (const s of STITKY) expect(zbierka.sk.filter((r) => maStitok(r, s)).length, s).toBeGreaterThanOrEqual(5)
    expect(new Set(zbierka.sk.map((r) => r.nazov)).size).toBe(zbierka.sk.length)
  })
  it('každá surovina sa rozoberie na množstvo a názov', () => {
    expect(chyby((r) => r.suroviny.filter((s) => (s.mnozstvo === undefined && s.jednotka !== 'stipka') || /\d/.test(s.nazov) || s.nazov.length < 3).map((s) => JSON.stringify(s)))).toEqual([])
    // Rozbor nič nepridal ani nezlial: riadkov bez nadpisov je presne toľko, koľko surovín.
    expect(chyby((r, j) => (ZNENIA[j][r.id.slice(3)]!.suroviny.filter((x) => !x.endsWith(':')).length === r.suroviny.length ? [] : ['iný počet surovín']))).toEqual([])
  })
  it('po slovensky a po česky sú rovnaké množstvá, porcie aj počet krokov a časov', () => {
    const miery = (r: ReceptZbierky) => r.suroviny.map((s) => [s.mnozstvo, s.mnozstvo_do, s.jednotka, s.skupina !== undefined])
    const casy = (r: ReceptZbierky) => r.kroky.map((k) => useky(k.text).flatMap((u) => u.sekund ?? []))
    const stupne = (r: ReceptZbierky) => kroky(r).map((k) => k.match(/\d+(?:,\d+)?/g) ?? [])
    zbierka.sk.forEach((sk, i) => {
      const cs = zbierka.cs[i]!
      expect(miery(cs), sk.id).toEqual(miery(sk))
      expect(casy(cs), sk.id).toEqual(casy(sk))
      expect(stupne(cs), sk.id).toEqual(stupne(sk))
    })
  })
  it('každá surovina je v postupe', () => {
    expect(chyby((r) => r.suroviny.filter((s) => !kroky(r).some((k) => surovinyKroku(k, [s]).length > 0)).map((s) => s.nazov))).toEqual([])
  })
  it('čo je v postupe, je aj v surovinách', () => {
    /** Voda na varenie a chlieb či príloha k jedlu sa nevážia; ostatné sú slová, ktoré znamenajú aj niečo iné než surovinu. */
    const SMIE: Readonly<Record<string, RegExp>> = {
      '': /^(?:vod|zelenin|prilo|utier|uter|papier|papir|cest|test|kost|platk|kus|semen|kol|para|par|obal|uden|uzen|mlet)/,
      'zb-kuraci-paprikas': /^(?:halusk|knedl|cestovin|testovin)/, 'zb-svieckova': /^knedl/, 'zb-lokse': /^(?:kapust|zel|mak)/, 'zb-leco': /^(?:chleb|zemiak|brambor)/,
      'zb-prazenica': /^chleb/, 'zb-bryndzova-natierka': /^(?:chlieb|chleb)/, 'zb-vyprazany-syr': /^syr/, 'zb-kapustnica': /^s[ou]l/, 'zb-bryndzove-halusky': /^(?:mast|sadl)/,
    }
    const slovo = (r: ReceptZbierky) => [r.nazov, ...r.suroviny.flatMap((s) => [s.nazov, s.poznamka ?? ''])].flatMap(slova).map((nazov) => ({ nazov }))
    expect(
      chyby((r) =>
        [...new Set(kroky(r).flatMap(slova))].filter((x) => x.length > 2 && najdiHeslo(x) !== undefined && !SMIE['']!.test(x) && !SMIE[r.id]?.test(x) && !(/^mas/.test(x) && !r.udaje.bez_masa) && surovinyKroku(x, slovo(r)).length === 0),
      ),
    ).toEqual([])
  })
  it('každý čas v kroku spozná časovač a celkový čas nie je kratší než najdlhší z nich', () => {
    expect(chyby((r) => kroky(r).flatMap((k) => useky(k).filter((u) => u.sekund === undefined && /\d\s*(?:min|hod)/i.test(u.text)).map((u) => u.text)))).toEqual([])
    expect(chyby((r) => (Math.max(0, ...kroky(r).flatMap((k) => useky(k).map((u) => u.sekund ?? 0))) <= r.udaje.minut * 60 ? [] : ['krátky čas']))).toEqual([])
  })
  it('hydina, mleté mäso, rezne a ryby povedia, ako spoznať, že sú hotové', () => {
    const MASO = /(?<!\p{L})(?:kurac|kurca|kurec|kure(?!n)|kapr|kare(?!n)|kotlet)|mleteho (?:\S+ )?mas/u
    const HOTOVE = /75 °C|bez ružových miest|bez růžových míst/
    const ma = zbierka.sk.concat(zbierka.cs).filter((r) => MASO.test(normalizuj(r.suroviny.map((s) => s.nazov).join('\n'))))
    expect(ma.length).toBe(18)
    expect(ma.filter((r) => !HOTOVE.test(cele(r))).map((r) => r.nazov)).toEqual([])
    expect(chyby((r) => (/fazul|fazol|sosovic|cock/.test(normalizuj(r.suroviny[0]!.nazov)) && !/namočen/.test(cele(r)) ? ['strukovina bez namáčania'] : []))).toEqual([])
  })
  it('nesľubuje nič o zdraví a nie je v nej nič, čo doma nemá byť bez skúseností', () => {
    const ZAKAZANE = /alerg|di[eé]t|lepk|lakt[oó]z|veg[aá]n|vegetari|zdrav|bezpe[cč]|pre deti|pro d[eě]ti|v[yý]živ|kal[oó]ri|zav[aá]ra|zava[rř]|konzerv|lesn|sur[oó]v[eé] (?:vaj|vej|m[aä]s)|syrov[eéá] (?:vej|mas)/i
    expect(chyby((r) => ZAKAZANE.exec(cele(r)) ?? [])).toEqual([])
    const MASO = /(?<!\p{L})(?:mäs|mas[aoe](?!\p{L})|slanin|klobás|kapr|karé|kotlet|kur[aeč]|kuř|plec|pliec|masti|sádl)/iu
    expect(chyby((r) => (r.udaje.bez_masa === !MASO.test(r.suroviny.map((s) => s.nazov).join('\n')) || (!r.udaje.bez_masa && MASO.test(cele(r))) ? [] : ['štítok Bez mäsa nesedí']))).toEqual([])
  })
  it('texty sú úhľadné: veta s bodkou, bez výkričníkov, dvojitých medzier a preklepov v úvodzovkách', () => {
    expect(chyby((r) => kroky(r).filter((k) => !/^\p{Lu}.*\.$/u.test(k) || /!| {2}|"|'/.test(k) || k.length > 260))).toEqual([])
    // Česká veta v slovenskom znení a naopak.
    expect(chyby((r, j) => (j === 'sk' ? /[řěů]/ : /[ľĺŕäô]/).exec(cele(r)) ?? [])).toEqual([])
  })
  it('na nákupný zoznam idú názvy tak, ako sa volajú v obchode, a voda nie', () => {
    const mena = (j: 'sk' | 'cs') => [...new Set(scitajSuroviny(zbierka[j].map((r) => ({ id: r.id, suroviny: r.suroviny, krat: 1 })), j, T[j].jednotky, 'sk-SK').map((v) => v.nazov))].sort((a, b) => a.localeCompare(b, 'sk'))
    const druhyPad = /(?:ého|ieho|ých|ích|(?<!ol)ej|ov|iek|ien|ů|ku|mu|[cč]e)(?= |$)|^(?:vod|celé)/iu
    expect(mena('sk').filter((x) => druhyPad.test(x))).toEqual(['Celé čierne korenie', 'Polievkové rezance'])
    expect(mena('cs').filter((x) => druhyPad.test(x))).toEqual(['Hořčice', 'Mletá skořice', 'Vejce'].sort((a, b) => a.localeCompare(b, 'sk')))
  })
  it('kópia je celý vlastný recept so zdrojom a licenciou', () => {
    const n = novyZoZbierky(zbierka.sk[0]!)
    expect(n).toMatchObject({ nazov: 'Kurací vývar s rezancami', porcie: 6, kopia_z: 'zb-kuraci-vyvar', zdroj_nazov: 'zdroj', licencia: 'CC BY-SA 4.0' })
    expect([...n.suroviny, ...n.kroky].every((x) => !('id' in x))).toBe(true)
    expect('udaje' in n).toBe(false)
  })
})

describe('čítanie nahlas', () => {
  const h = (lang: string, localService: boolean, d = false) => ({ lang, localService, default: d })
  it('hlas, ktorý by text poslal na internet, sa nepoužije nikdy', () => {
    expect(vyberHlas([h('sk-SK', false, true)], 'sk')).toBeUndefined()
    expect(vyberHlas([h('sk-SK', false, true), h('cs-CZ', true), h('sk_SK', true)], 'sk')).toEqual(h('sk_SK', true))
    expect(vyberHlas([h('en-GB', true), h('en-US', true, true)], 'en')).toEqual(h('en-US', true, true))
    expect(vyberHlas([h('ru-RU', true)], 'sk')).toBeUndefined()
  })
  it('jazyk receptu spozná podľa písmen, inak platí jazyk aplikácie', () => {
    expect([jazykTextu('Přidej mouku', 'sk'), jazykTextu('Osoľ a pridaj múku', 'cs'), jazykTextu('Добавь муку', 'sk'), jazykTextu('Mehl zugeben', 'de'), jazykTextu('Guláš', 'en')]).toEqual(['cs', 'sk', 'ru', 'de', 'en'])
    for (const j of ['sk', 'cs'] as const) for (const r of zbierka[j]) expect(jazykTextu(cele(r), j), `${j} ${r.id}`).toBe(j)
  })
})
