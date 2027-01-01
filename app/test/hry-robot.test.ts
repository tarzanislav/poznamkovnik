// SPDX-License-Identifier: MPL-2.0
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { spusti } from '../src/moduly/hry/robot/beh'
import type { ObsahRobota } from '../src/moduly/hry/robot/obsah'
import { dopln, odsad, vlozRiadok, vymaz } from '../src/moduly/hry/robot/pisanie'
import { hviezd, JAZYKY_UKAZKY, KAPITOLY, KARTY, miera, naucil, overPostup, ZACIATOK } from '../src/moduly/hry/robot/postup'
import { bez, type Blok, DRUHY, kdeJe, klucRiadka, miestoPri, naJavaScript, naPython, novyBlok, pocet, pocetRiadkov, posun, PRAZDNY, presun, type Program, riadky, riadokMiesta, vloz, zmen, zmenenych, zPythonu } from '../src/moduly/hry/robot/program'
import { ChybaKodu, podobneMeno, precitaj } from '../src/moduly/hry/robot/python'
import { chyba, jeNehoda, odtlacok, policko, PRIKAZY, riadkov, type Stav, urob, zMapy } from '../src/moduly/hry/robot/svet'
import { ULOHY } from '../src/moduly/hry/robot/urovne'
import { JAZYKY } from '../src/texty/jazyky'

const KOCKY = ULOHY.filter((u) => u.cast === 'kocky')
const ostrovy = (u: (typeof ULOHY)[number]) => u.mapy.map((m) => zMapy(m, u.podRobotom))
const prejde = (u: (typeof ULOHY)[number], program: string) => ostrovy(u).every((s) => spusti(program, s).koniec.druh === 'hotovo')

/** Najkratší spoločný sled príkazov, ktorý vyrieši všetky ostrovy naraz; `undefined`, keď žiadny nie je. */
function spolocnyPostup(zac: readonly Stav[], najviac = 150_000): string | undefined {
  const ok = (s: readonly Stav[]) => s.every((x) => chyba(x) === undefined)
  const kluc = (s: readonly Stav[]) => s.map(odtlacok).join('|')
  const boli = new Set([kluc(zac)])
  let vlna: [readonly Stav[], string][] = [[zac, '']]
  while (vlna.length > 0 && boli.size < najviac) {
    const nova: [readonly Stav[], string][] = []
    for (const [s, cesta] of vlna) {
      for (const [i, p] of PRIKAZY.entries()) {
        const v = s.map((x) => urob(x, p))
        if (v.some(([, u]) => jeNehoda(u))) continue
        const n = v.map(([x]) => x)
        if (boli.has(kluc(n))) continue
        boli.add(kluc(n))
        if (ok(n)) return cesta + i
        nova.push([n, cesta + i])
      }
    }
    vlna = nova
  }
  return undefined
}
/** Na koľko kociek sa dá sled príkazov stlačiť, ak má človek len Opakuj N-krát. */
function stlacene(s: string): number {
  const pam = new Map<string, number>()
  const f = (t: string): number => {
    if (t.length <= 1) return t.length
    const bolo = pam.get(t)
    if (bolo !== undefined) return bolo
    let naj = t.length
    for (let i = 1; i < t.length; i++) naj = Math.min(naj, f(t.slice(0, i)) + f(t.slice(i)))
    for (let d = 1; d <= t.length / 2; d++) if (t.length % d === 0 && t === t.slice(0, d).repeat(t.length / d)) naj = Math.min(naj, 1 + f(t.slice(0, d)))
    pam.set(t, naj)
    return naj
  }
  return f(s)
}

describe('úlohy robota', () => {
  it('je ich dosť a mená aj mapy sú v poriadku', () => {
    expect(KOCKY.length).toBeGreaterThanOrEqual(24)
    for (const c of ['pisem', 'chyby'] as const) expect(ULOHY.filter((u) => u.cast === c).length).toBeGreaterThanOrEqual(8)
    expect(new Set(ULOHY.map((u) => u.id)).size).toBe(ULOHY.length)
    for (const u of ULOHY) {
      for (const m of u.mapy) {
        expect(new Set(m.map((r) => r.length)).size, u.id).toBe(1)
        expect(m.join('').replace(/[^^>v<]/g, '').length, u.id).toBe(1)
        expect(m.join(''), u.id).toMatch(/^[ .=TRos2-9kBDCN^>v<]+$/)
        expect(m[0]!.length, u.id).toBeLessThanOrEqual(8)
        expect(m.length, u.id).toBeLessThanOrEqual(6)
      }
    }
    expect(KAPITOLY.flatMap((k) => k.ulohy)).toHaveLength(ULOHY.length)
  })
  it('riešenie sa naozaj vykoná a prejde všetky ostrovy, začiatok ani prázdny program nie', () => {
    for (const u of ULOHY) {
      for (const s of ostrovy(u)) expect(spusti(u.riesenie, s).koniec, u.id).toEqual({ druh: 'hotovo' })
      expect(prejde(u, u.zaciatok ?? ''), u.id).toBe(false)
      expect(prejde(u, ''), u.id).toBe(false)
    }
  })
  it('najlepší výsledok je výsledok riešenia, zmestí sa do stropu a dá tri hviezdy', () => {
    for (const u of ULOHY) {
      const p = u.bloky ? zPythonu(u.riesenie) : undefined
      if (u.bloky) expect(p, u.id).toBeDefined()
      const m = miera(u, u.riesenie, u.cast === 'kocky' ? p : undefined)
      expect(m, u.id).toBe(u.najlepsie)
      expect(u.strop ?? Infinity, u.id).toBeGreaterThanOrEqual(u.cast === 'kocky' ? m : pocetRiadkov(u.riesenie))
      expect(hviezd(u, m)).toBe(3)
      expect(hviezd(u, m + 1)).toBeLessThan(3)
      expect(hviezd(u, m * 3 + 3)).toBe(1)
    }
  })
  it('kocky riešenia aj začiatku sú na poličke', () => {
    for (const u of ULOHY.filter((x) => x.bloky)) {
      for (const t of [u.riesenie, u.zaciatok ?? '']) {
        const p = zPythonu(t)!
        for (const r of riadky(p)) {
          if (r.druh !== 'blok') continue
          const b = r.blok!
          expect(u.bloky!.includes(b.inak ? 'akinak' : b.druh), `${u.id} ${b.druh}`).toBe(true)
          if (b.ked) expect(u.podmienky, u.id).toContain(b.ked)
          if (b.krat === 'n') expect(u.podlaN, u.id).toBe(true)
        }
      }
    }
  })
  it('obísť sa nedajú: bez nového pojmu sa riešenie do stropu nezmestí alebo neexistuje', () => {
    for (const u of KOCKY.filter((x) => x.pojem !== 'postupnost')) {
      const postup = spolocnyPostup(ostrovy(u))
      if (u.mapy.length > 1) expect(postup, u.id).toBeUndefined()
      else if (postup !== undefined) expect(u.pojem === 'cyklus' || !u.bloky!.includes('opakuj') ? postup.length : stlacene(postup), u.id).toBeGreaterThan(u.strop!)
    }
  }, 30_000)
  it('pri hľadaní chyby sa program pokazí presne tak, ako hovorí zadanie', () => {
    const konce = Object.fromEntries(ULOHY.filter((u) => u.cast === 'chyby').map((u) => {
      const k = spusti(u.zaciatok!, ostrovy(u)[0]!).koniec
      return [u.id, k.druh === 'chyba' ? `${k.chyba.kod} ${k.chyba.riadok}` : 'co' in k ? k.co : k.druh]
    }))
    expect(konce).toEqual({ 'o-krok': 'voda', 'zla-strana': 'voda', poradie: 'nicTu', 'mimo-cyklu': 'voda', otocena: 'ciel', odsadenie: 'dookola', hranica: 'voda', 'nula-v-cykle': 'debna', 'opacne-vetvy': 'dookola', 'dve-chyby': 'bezZatvoriek 4' })
  })
})

describe('robot na ostrove', () => {
  const s = zMapy(['.k.', '>Bo', 'sD '])
  it('narazí, spadne do vody, stúpi do kaluže a všetko je nehoda', () => {
    expect(urob(s, 'forward')[1]).toBe('naraz')
    expect(urob({ ...s, smer: 3 }, 'forward')[1]).toBe('voda')
    expect(urob({ ...s, x: 2, y: 0, smer: 2 }, 'forward')[1]).toBe('kaluz')
    for (const u of ['naraz', 'voda', 'kaluz', 'nicTu', 'bezKluca'] as const) expect(jeNehoda(u)).toBe(true)
  })
  it('bránu otvorí len kľúčom a do debny vloží len to, čo má', () => {
    expect(urob(s, 'open_gate')[1]).toBe('bezKluca')
    const [sKlucom, u] = urob({ ...s, x: 1, y: 0 }, 'take')
    expect(u).toBe('kluc')
    const [otvorena] = urob({ ...sKlucom, x: 0, y: 1, smer: 1 }, 'open_gate')
    expect(policko(otvorena, 1, 1)).toBe('b')
    expect(otvorena.kluce).toBe(0)
    expect(urob(otvorena, 'forward')[1]).toBe('krok')
    const priDebne: Stav = { ...s, x: 0, y: 2 }
    expect(urob(priDebne, 'drop')[1]).toBe('nicMas')
    const [so] = urob(priDebne, 'take')
    expect(urob(so, 'drop')).toEqual([{ ...so, ma: 0, vDebne: 1 }, 'vloz'])
    expect(chyba(s)).toBe('suciastky')
    expect(chyba(so)).toBe('debna')
  })
  it('kopa sa berie po jednej', () => {
    let k: Stav = zMapy(['>'], '3')
    for (const z of ['2', 's', '.']) expect(policko((k = urob(k, 'take')[0]), 0, 0)).toBe(z)
    expect(k.ma).toBe(3)
    expect(riadkov(k)).toBe(1)
  })
})

describe('malý Python', () => {
  const dlhy = zMapy(['>.......'])
  const x = (t: string) => spusti(t, dlhy).kroky.at(-1)
  const kod = (t: string) => {
    const k = spusti(t, dlhy).koniec
    return k.druh === 'chyba' ? `${k.chyba.kod} ${k.chyba.riadok}` : k.druh
  }
  it('počíta ako Python: prednosť, celé delenie, zvyšok, porovnania za sebou, logika', () => {
    for (const [vyraz, v] of [['2 + 3 * 4', 14], ['(2 + 3) * 4', 20], ['-7 // 2', -4], ['-7 % 3', 2], ['10 - 3 - 2', 5]] as const) expect(x(`a = ${vyraz}`)!.premenne['a'], vyraz).toBe(v)
    for (const [vyraz, ano] of [['1 < 2 < 3', true], ['3 > 2 > 2', false], ['not 1 == 2', true], ['True and 0 == 1 or 2 != 2', false], ['5 >= 5 and 4 <= 3', false], ['True == 1', true], ['None == 0', false]] as const) {
      const b = spusti(`if ${vyraz}:\n    forward()`, dlhy)
      expect(b.kroky[0]!.ano, vyraz).toBe(ano)
    }
  })
  it('cykly, break, continue, vnorené funkcie s hodnotou a vlastné premenné', () => {
    expect(x('for i in range(2, 7, 2):\n    forward()')!.stav.x).toBe(3)
    expect(x('for i in range(9):\n    if i == 2:\n        break\n    forward()')!.stav.x).toBe(2)
    expect(x('for i in range(4):\n    if i % 2 == 0:\n        continue\n    forward()')!.stav.x).toBe(2)
    expect(x('def dva(n):\n    return n * 2\n\ndef chod(k):\n    for i in range(k):\n        forward()\n\nchod(dva(dva(1)))')!.stav.x).toBe(4)
    expect(x('def f(n):\n    if n > 0:\n        forward()\n        f(n - 1)\nf(3)')!.stav.x).toBe(3)
    expect(kod('n = 1\ndef f():\n    n = n + 1\nf()')).toBe('prazdnaPremenna 3')
  })
  it('chyba má číslo riadka a povie, čo je zle', () => {
    for (const [t, k] of [
      ['forward()\nturn_left', 'bezZatvoriek 2'], ['for i in range(3)\n    forward()', 'dvojbodka 1'], ['while path_ahead():\nforward()', 'chybaOdsadenie 2'], ['forward()\n  forward()', 'odsadenieNavyse 2'],
      ['if path_ahead():\n        forward()\n    forward()', 'odsadenieNesedi 3'], ['else:\n    forward()', 'inakSamo 1'], ['forwrd()', 'meno 1'], ['n = m + 1', 'prazdnaPremenna 1'], ['forward(3)', 'argumenty 1'],
      ['forward(', 'zatvorka 1'], ['forward())', 'zatvorka 1'], ['if n = 3:\n    take()', 'rovnaSa 1'], ['import os', 'podpora 1'], ['a = 5 // 0', 'nula 1'], ['def f():\n    f()\nf()', 'rekurzia 2'], ['forward(); take()', 'znak 1'],
      ['a = forward() + 1', 'cislo 1'], ['a = 99999 * 99999', 'velke 1'], ['break', 'mimoCyklu 1'], ['for i in 5:\n    take()', 'nerozumiem 1'], ['while True:', 'chybaOdsadenie 1'],
    ] as const) expect(kod(t), t).toBe(k)
  })
  it('nekonečný cyklus sa zastaví a ukáže sa len prvé kolo', () => {
    const b = spusti('while True:\n    turn_left()', dlhy)
    expect(b.koniec.druh).toBe('dookola')
    expect(b.kroky.length).toBeLessThan(61)
    expect(spusti('n = 0\nwhile True:\n    n = n + 1', dlhy).koniec.druh).toBe('dookola')
    expect(spusti('while True: pass', dlhy).koniec.druh).toBe('dookola')
  })
  it('preklep a zápis z iného jazyka nájde správne meno', () => {
    const zname = ['forward', 'turn_left', 'turn_right', 'take']
    expect(podobneMeno('turnLeft', zname)).toBe('turn_left')
    expect(podobneMeno('fowardd', zname)).toBe('forward')
    expect(podobneMeno('banana', zname)).toBeUndefined()
  })
  it('nič sa nevykonáva cez eval ani Function', () => {
    for (const s of ['python', 'beh', 'program', 'svet', 'pisanie']) expect(readFileSync(join(import.meta.dirname, `../src/moduly/hry/robot/${s}.ts`), 'utf8').replace(/^\s*\/\/.*$/gm, '')).not.toMatch(/\beval\b|\bFunction\b|innerHTML|createElement\('script/)
    expect(() => precitaj('__import__("os")')).toThrow(ChybaKodu)
  })
})

describe('kocky', () => {
  const sad = (t: string) => zPythonu(t)!
  const bezId = (p: Program): string => JSON.stringify(p, (k, v: unknown) => (k === 'id' ? undefined : v))
  it('kocky, Python a späť je ten istý program', () => {
    for (const u of ULOHY.filter((x) => x.bloky)) expect(naPython(sad(u.riesenie)), u.id).toBe(u.riesenie)
    expect(zPythonu('n = 5')).toBeUndefined()
    expect(zPythonu('def iny():\n    take()')).toBeUndefined()
  })
  it('kód v JavaScripte má vyvážené zátvorky a každá kocka svoj riadok', () => {
    for (const u of ULOHY.filter((x) => x.bloky)) {
      const js = naJavaScript(sad(u.riesenie))
      expect(js.split('{').length, u.id).toBe(js.split('}').length)
      for (const r of riadky(sad(u.riesenie))) if (r.druh === 'blok') expect(r.js.trim(), u.id).not.toBe('')
    }
    expect(naJavaScript(sad('n = 0\nfor i in range(n):\n    if not at_goal():\n        take()\n    else:\n        n = n + 1'))).toBe('let n = 0;\nfor (let i = 0; i < n; i++) {\n  if (!atGoal()) {\n    take();\n  } else {\n    n = n + 1;\n  }\n}')
  })
  it('číslo riadka kódu patrí správnej kocke aj s prázdnym telom a vlastným príkazom', () => {
    const p = sad('def my_move():\n    take()\n\nmy_move()\nfor i in range(3):\n    pass\ntake()')
    const r = riadky(p)
    expect(naPython(p).split('\n')).toHaveLength(7)
    expect(r.find((q) => q.kluc === klucRiadka(r, 7))!.blok!.druh).toBe('vezmi')
    expect(r.find((q) => q.kluc === klucRiadka(r, 5))!.blok!.druh).toBe('opakuj')
    expect(precitaj(naPython(p))).toHaveLength(4)
    expect(naPython(PRAZDNY, true)).toBe('def my_move():\n    pass\n\n')
  })
  it('vloženie, presun, zmena a zmazanie; do seba samého sa kocka nevloží', () => {
    const p = sad('forward()\nfor i in range(3):\n    take()\nturn_left()')
    const [a, c, l] = p.hlavny as [Blok, Blok, Blok]
    expect(naPython(presun(p, l.id, { kde: c.id, i: 0 }))).toBe('forward()\nfor i in range(3):\n    turn_left()\n    take()')
    expect(naPython(presun(p, a.id, { kde: 'hlavny', i: 3 }))).toBe('for i in range(3):\n    take()\nturn_left()\nforward()')
    expect(presun(p, c.id, { kde: c.id, i: 0 })).toBe(p)
    expect(presun(p, a.id, { kde: 'hlavny', i: 1 })).toBe(p)
    expect(pocet(bez(p, c.id))).toBe(2)
    expect(naPython(zmen(p, c.id, { krat: 'n' }))).toContain('range(n)')
    expect(naPython(vloz(PRAZDNY, { kde: 'hlavny', i: 0 }, novyBlok('akinak', 'brana')))).toBe('if gate_ahead():\n    pass\nelse:\n    pass')
    expect(kdeJe(p, 99999)).toBeUndefined()
  })
  it('šípkami sa kocka dostane cez celý program tam aj späť a nič sa nestratí', () => {
    let p = sad('take()\nfor i in range(3):\n    forward()\nif path_ahead():\n    forward()\nelse:\n    turn_left()')
    const id = p.hlavny[0]!.id
    const zaciatok = bezId(p)
    const boli = [zaciatok]
    for (let i = 0; i < 20; i++) {
      const n = posun(p, id, 1)
      if (n === p) break
      p = n
      boli.push(bezId(p))
    }
    expect(p.hlavny.at(-1)!.id).toBe(id)
    expect(new Set(boli).size).toBe(9)
    for (let i = 0; i < 20; i++) p = posun(p, id, -1)
    expect(bezId(p)).toBe(zaciatok)
  })
  it('každé miesto pod prstom je na obrazovke a dá sa naň vložiť', () => {
    const p = sad('def my_move():\n    take()\n\nfor i in range(3):\n    if path_ahead():\n        forward()\n    else:\n        pass\nmy_move()')
    const r = riadky(p)
    for (const q of r) {
      for (const dolu of [false, true]) {
        const m = miestoPri(q, dolu, p)
        expect(riadokMiesta(r, m), `${q.kluc} ${dolu}`).toBeDefined()
        expect(pocet(vloz(p, m, novyBlok('dopredu')))).toBe(pocet(p) + 1)
      }
    }
    expect(DRUHY).toHaveLength(13)
  })
  it('zmenené riadky: presun je jedna zmena, poznámky sa nerátajú', () => {
    expect(zmenenych('a()\nb()\nc()', 'b()\na()\nc()')).toBe(1)
    expect(zmenenych('if x():\n    a()', 'if x():\n    a()  # dobre\n')).toBe(0)
    expect(zmenenych('a()', 'a()\nb()\nc()')).toBe(2)
  })
})

describe('písanie tlačidlami', () => {
  const na = (t: string): Parameters<typeof dopln>[0] => ({ text: t.replace('|', ''), od: t.indexOf('|'), po: t.indexOf('|') })
  const von = (p: ReturnType<typeof dopln>) => p.text.slice(0, p.od) + '|' + p.text.slice(p.od)
  it('príkaz pribudne na novom riadku so správnym odsadením', () => {
    expect(von(vlozRiadok(na('|'), 'forward()'))).toBe('forward()|')
    expect(von(vlozRiadok(na('for i in range(3):|'), 'take()'))).toBe('for i in range(3):\n    take()|')
    expect(von(vlozRiadok(na('if path_ahead():\n    for|ward()'), 'else:'))).toBe('if path_ahead():\n    forward()\nelse:|')
    expect(von(vlozRiadok(na('a = 1|'), '', true))).toBe('a = 1\n|')
    expect(von(vlozRiadok(na('while at_goal():|'), '', true))).toBe('while at_goal():\n    |')
  })
  it('podmienka, číslo a porovnanie nahradia to, na čom stojí kurzor', () => {
    expect(von(dopln(na('while path_ah|ead():'), 'at_goal()'))).toBe('while at_goal()|:')
    expect(von(dopln(na('if path_ahead():|'), 'item_here()'))).toBe('if item_here()|:')
    expect(von(dopln(na('for i in range(3|):'), '6'))).toBe('for i in range(6|):')
    expect(von(dopln(na('for i in range(1|):'), '2', true))).toBe('for i in range(12|):')
    expect(von(dopln(na('while n <|= 4:'), '<'))).toBe('while n <| 4:')
    expect(von(dopln(na('n = |'), '5'))).toBe('n = 5|')
  })
  it('odsadenie a mazanie po stupňoch', () => {
    expect(von(odsad(na('a()\nb|()'), 1))).toBe('a()\n    b|()')
    expect(von(odsad(na('    a|()'), -1))).toBe('a|()')
    expect(von(odsad(na('a|()'), -1))).toBe('a|()')
    expect(von(vymaz(na('a()\n    |b()')))).toBe('a()\n|b()')
    expect(von(vymaz(na('a()\n|b()')))).toBe('a()|b()')
    expect(von(vymaz(na('|a()')))).toBe('|a()')
  })
})

describe('postup a obsah', () => {
  it('pokazený záznam sa vyčistí', () => {
    for (const zle of [null, 5, 'x', [], { hviezdy: 7, programy: null }]) expect(overPostup(zle)).toMatchObject({ hviezdy: {}, programy: {} })
    expect(overPostup({ hviezdy: { krok: 3, nieco: 3, most: 9 }, programy: { krok: 'forward()', most: 4 }, kod: true, jazyk: 'js', rychlost: 7 })).toEqual({ hviezdy: { krok: 3 }, programy: { krok: 'forward()' }, kod: true, jazyk: 'js', rychlost: 0 })
  })
  it('karta príde po celej kapitole, jednu úlohu smie človek vynechať', () => {
    const ulohy = ULOHY.filter((u) => u.pojem === 'cyklus')
    const cyklus = ulohy.map((u) => u.id)
    const s = (ids: string[]) => ({ ...ZACIATOK, hviezdy: Object.fromEntries(ids.map((i) => [i, 1])) })
    expect(naucil(s(cyklus.slice(2)), ulohy.at(-1)!)).toBe(false)
    expect(naucil(s(cyklus.slice(1)), ulohy.at(-1)!)).toBe(true)
    expect(naucil(s(cyklus.slice(0, -1)), ulohy.at(-2)!)).toBe(false)
    expect(naucil(s(cyklus), ulohy[0]!)).toBe(true)
  })
  it('každý jazyk má znenie každej úlohy, karty a chyby a aspoň dvanásť otázok', () => {
    const KODY = ['znak', 'dvojbodka', 'zatvorka', 'nerozumiem', 'podpora', 'rovnaSa', 'chybaOdsadenie', 'odsadenieNavyse', 'odsadenieNesedi', 'inakSamo', 'meno', 'prazdnaPremenna', 'bezZatvoriek', 'argumenty', 'cislo', 'nula', 'rekurzia', 'velke', 'mimoCyklu']
    for (const j of JAZYKY) {
      const o = JSON.parse(readFileSync(join(import.meta.dirname, `../../obsah/objavy/obj-robot-${j}.json`), 'utf8')) as ObsahRobota
      expect(Object.keys(o.ulohy).sort(), j).toEqual(ULOHY.map((u) => u.id).sort())
      expect(Object.keys(o.kod).sort(), j).toEqual([...KODY].sort())
      expect(Object.keys(o.karty).sort(), j).toEqual([...KARTY].sort())
      expect(o.jazyky.zoznam.map((x) => x.id), j).toEqual(Object.keys(JAZYKY_UKAZKY))
      expect(o.kviz.length, j).toBeGreaterThanOrEqual(12)
      for (const [id, u] of Object.entries(o.ulohy)) expect(u.co.length, `${j} ${id}`).toBeLessThanOrEqual(105)
    }
  })
})
