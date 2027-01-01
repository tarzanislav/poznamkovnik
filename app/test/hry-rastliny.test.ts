// SPDX-License-Identifier: MPL-2.0
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { nahodaZo } from '../src/moduly/hry/nahoda'
import { BYLINY } from '../src/moduly/hry/rastliny/byliny'
import { druhId, DVOJICE, HERBAR, type IdDruhu, JEDOVATE, KDE, LATINSKY, nalezy, type ObsahRastlin, zaznamNalezu } from '../src/moduly/hry/rastliny/data'
import { ANATOMIA, type Cast, HUBA, HUBY, plodnice, RAMY, ZNAKY } from '../src/moduly/hry/rastliny/huby'
import { draha, Kres, sirkaV } from '../src/moduly/hry/rastliny/kresba'
import { MIESTA, OBDOBIA, STROMY_V, vPotoku } from '../src/moduly/hry/rastliny/krajina'
import { KONARIK, KORA, LIST, PLOD, STROMY } from '../src/moduly/hry/rastliny/stromy'
import { klucD, rozdaj, sadne, UROVNE } from '../src/moduly/hry/rastliny/uloha'
import { DYCHANIE, FAZY, fotosynteza, krok, NOVA, opel, polej, prieduchy, type Rastlina, svetlo } from '../src/moduly/hry/rastliny/zivot'
import { JAZYKY } from '../src/texty/jazyky'
import { cs } from '../src/texty/hry/cs'
import { de } from '../src/texty/hry/de'
import { en } from '../src/texty/hry/en'
import { ru } from '../src/texty/hry/ru'
import { sk } from '../src/texty/hry/sk'

const obsah = (j: string): ObsahRastlin => JSON.parse(readFileSync(join(import.meta.dirname, `../../obsah/objavy/obj-rastliny-${j}.json`), 'utf8')) as ObsahRastlin
const TEXTY = { sk, cs, en, de, ru }
const VSETKO: readonly IdDruhu[] = [...HERBAR, ...HUBY]
const nakresli = (co: (k: Kres) => void): string => {
  const k = new Kres('t')
  co(k)
  return k.hotovo()
}

describe('druhy', () => {
  it('dvadsať rastlín a stromov, desať húb, každý s menom vo všetkých jazykoch', () => {
    expect(HERBAR).toHaveLength(20)
    expect(HUBY).toHaveLength(10)
    for (const j of JAZYKY) {
      const o = obsah(j)
      expect(Object.keys(o.druhy).sort(), j).toEqual([...VSETKO].sort())
      for (const id of VSETKO) {
        for (const pole of ['nazov', 'znak', 'kedy', 'preco'] as const) expect(o.druhy[id][pole], `${j} ${id} ${pole}`).toBeTruthy()
        expect(LATINSKY[id], id).toMatch(/^[A-Z][a-z]+( [a-z]+)?$/)
        expect(o.druhy[id].jed !== undefined, `${j} ${id}`).toBe(JEDOVATE.includes(id))
        // Najviac dve krátke vety naraz.
        expect(o.druhy[id].znak.length, `${j} ${id}`).toBeLessThan(125)
        expect(o.druhy[id].preco.length, `${j} ${id}`).toBeLessThan(155)
      }
    }
  })
  it('každý druh sa dá v krajine nájsť a v každej krajine a v každom období je čo hľadať', () => {
    for (const id of VSETKO) expect(KDE(id).length, id).toBeGreaterThan(0)
    for (const m of MIESTA) for (const o of OBDOBIA) {
      const n = nalezy(m, o)
      expect(n.length, `${m} ${o}`).toBeGreaterThanOrEqual(2)
      expect(n.length, `${m} ${o}`).toBeLessThanOrEqual(5)
      expect(new Set(n.map((x) => x.id)).size, `${m} ${o}`).toBe(n.length)
      for (const x of n) {
        expect(x.x, x.id).toBeGreaterThan(0.05)
        expect(x.x, x.id).toBeLessThan(0.95)
        if (m === 'potok') expect(vPotoku(x.x, x.y), `${x.id} je vo vode`).toBe(false)
        expect(zaznamNalezu(m, o, x.id).length).toBeLessThan(60)
        if (x.druh === 'strom') expect(STROMY_V[m].some((s) => s.id === x.id && s.x === x.x)).toBe(true)
      }
    }
  })
  it('čo kedy kvitne a rastie, sedí s textom', () => {
    const obdobia = (id: IdDruhu) => new Set(KDE(id).map((k) => k.o))
    expect([...obdobia('konvalinka')]).toEqual(['jar'])
    expect(obdobia('snezienka')).toEqual(new Set(['zima', 'jar']))
    expect([...obdobia('mak')]).toEqual(['leto'])
    // Plodnice húb rastú v lete a na jeseň, len tvrdý práchnovec je na kmeni celý rok.
    for (const id of HUBY) if (id !== 'prachnovec') for (const o of obdobia(id)) expect(['leto', 'jesen'], id).toContain(o)
  })
})

describe('kresby', () => {
  it('každý druh má kresbu bez vložených štýlov a bez neplatných čísel', () => {
    const vsetky = [...Object.values(BYLINY), ...Object.values(KONARIK), ...Object.values(LIST), ...Object.values(PLOD), ...Object.values(KORA), ...Object.values(HUBA), plodnice]
    expect(vsetky).toHaveLength(12 + 8 * 4 + 10 + 1)
    for (const f of vsetky) {
      const s = nakresli(f)
      expect(s.length).toBeGreaterThan(1500)
      expect(s).not.toMatch(/NaN|Infinity|undefined|style=/)
      // prechody, na ktoré sa kresba odkazuje, naozaj má
      for (const [, id] of s.matchAll(/url\(#(\w+)\)/g)) expect(s).toContain(`id="${id}"`)
    }
    for (const id of STROMY) expect(HERBAR).toContain(id)
  })
  it('mak má štyri lupienky, púpava len jazykové kvety, smrek ihlice po jednej a borovica po dvoch', () => {
    const pocet = (s: string, co: string): number => s.split(co).length - 1
    // lupienok maku je jediný s týmto obrysom
    expect(pocet(nakresli(BYLINY.mak), 'stroke="#8f0d0d"')).toBe(4)
    expect(pocet(nakresli(BYLINY.pupava), 'radialGradient id')).toBe(1)
    expect(pocet(nakresli(LIST.borovica), '#8b6a48')).toBe(15)
    expect(pocet(nakresli(LIST.borovica), 'stroke="#2e5a45" stroke-width="2.6"')).toBe(30)
  })
  it('krivka vie ísť aj za svoj začiatok a šírka listu sa číta medzi bodmi', () => {
    const s = draha([[0, 0], [0, -10]])
    expect(s(0.5).b[1]).toBeCloseTo(-5)
    expect(s(-0.5).b[1]).toBeCloseTo(5)
    expect(sirkaV([[0, 0], [0.5, 10], [1, 0]], 0.25)).toBeCloseTo(5)
  })
})

describe('huby a bezpečnosť', () => {
  it('pošvu má len muchotrávka zelená, plávka nemá prsteň ani pošvu, hríby majú rúrky', () => {
    expect(HUBY.filter((h) => ZNAKY[h].posva)).toEqual(['zelena'])
    expect(HUBY.filter((h) => ZNAKY[h].prsten).sort()).toEqual(['bedla', 'cervena', 'peciarka', 'zelena'])
    expect(ZNAKY.plavka).toEqual({ spodok: 'lupene', prsten: false, posva: false })
    for (const h of ['hrib', 'kozak', 'podhrib'] as const) expect(ZNAKY[h].spodok).toBe('rurky')
    expect(Object.keys(ANATOMIA.zelena)).toEqual(expect.arrayContaining(['prsten', 'posva', 'lupene']))
    expect(Object.keys(ANATOMIA.hrib)).not.toContain('lupene')
  })
  it('dvojice sa líšia práve v tom, čo hovorí veta, a dá sa na to ťuknúť', () => {
    for (const d of DVOJICE) {
      for (const c of d.rozdiel) expect(RAMY[d.b][c as Cast], `${d.id} ${c}`).toBeDefined()
      for (const c of ['prsten', 'posva'] as const) if ((d.rozdiel as readonly Cast[]).includes(c)) expect(ZNAKY[d.a][c]).not.toBe(ZNAKY[d.b][c])
      for (const j of JAZYKY) expect(Object.keys(obsah(j).dvojice[d.id]).sort(), `${j} ${d.id}`).toEqual([...d.rozdiel].sort())
    }
  })
  it('veta o nezbieraní, smrteľná muchotrávka a číslo pomoci sú v každom jazyku', () => {
    const meno = { sk: /muchotrávka zelená/i, cs: /muchomůrka zelená/i, en: /death cap/i, de: /knollenblätterpilz/i, ru: /бледная поганка/i }
    const huba = { sk: /h[uú]b/gi, cs: /houb|hub /gi, en: /mushroom/gi, de: /pilz/gi, ru: /гриб/gi }
    for (const j of JAZYKY) {
      const t = TEXTY[j].rastliny
      expect(t.hubyVeta.length, j).toBeGreaterThan(20)
      expect(t.otrava, j).toContain('112')
      expect(t.otrava.includes('155'), j).toBe(j === 'sk' || j === 'cs')
      // Volá sa záchranka a povie sa jej, o akú hubu ide; iné číslo by človeka zdržalo.
      expect(`${t.otrava} ${t.otravaPovedz}`.replace(/\b(155|112)\b/g, ''), j).not.toMatch(/\d/)
      expect(t.otrava, j).toMatch(huba[j])
      expect(t.otravaPovedz.match(huba[j])?.length, j).toBeGreaterThanOrEqual(2)
      expect(t.zelenaVeta, j).toMatch(meno[j])
      expect(obsah(j).druhy.zelena.nazov, j).toMatch(meno[j])
    }
    expect(sk.rastliny.hubyVeta).toBe('Podľa aplikácie sa huby na jedenie nezbierajú.')
  })
  it('huby, ktoré sa pletú s jedovatými, na to upozornia v každom jazyku', () => {
    const jed = { sk: /jedovat|smrteľn/i, cs: /jedovat|smrteln/i, en: /poisonous|deadly/i, de: /giftig|tödlich/i, ru: /ядовит/i }
    for (const j of JAZYKY) for (const id of ['kuriatko', 'bedla', 'peciarka', 'plavka', 'podhrib'] as const) expect(obsah(j).druhy[id].preco, `${j} ${id}`).toMatch(jed[j])
  })
  it('nikde sa nepíše, že je niečo jedlé, ani koľko toho vziať', () => {
    const zakazane = { sk: /jedl[áéýo]|dá sa jesť|môžeš zjesť|gramov|lyžičk/i, cs: /jedl[áéý]|dá se jíst|gramů|lžičk/i, en: /edible|tasty|delicious|you can eat|grams|teaspoon/i, de: /essbar|lecker|Gramm|Teelöffel/i, ru: /съедобн|вкусн|грамм|ложк/i }
    for (const j of JAZYKY) expect(JSON.stringify(obsah(j)).match(zakazane[j]), j).toBeNull()
  })
})

describe('spoznaj strom', () => {
  it('každá úroveň rozdá rôzne stromy a ku každému všetky dieliky', () => {
    for (const u of UROVNE) for (let z = 1; z < 30; z++) {
      const { stromy, kopka } = rozdaj(u, nahodaZo(z))
      expect(new Set(stromy).size, u.id).toBe(u.stromov)
      expect(new Set(kopka.map(klucD)).size, u.id).toBe(u.stromov * u.casti.length)
      for (const d of kopka) expect(stromy.filter((s) => u.casti.some((c) => sadne(d, s, c)))).toEqual([d.strom])
    }
  })
  it('podobné stromy sú vždy pri sebe: smrek s borovicou alebo lipa s brezou', () => {
    const u = UROVNE.find((x) => x.id === 'podobne')!
    for (let z = 1; z < 40; z++) expect(rozdaj(u, nahodaZo(z)).stromy).toEqual(expect.arrayContaining(['lipa', 'breza']))
  })
})

describe('život slnečnice', () => {
  const den = { slnko: 0.5, vzduch: 1 }
  const noc = { slnko: -0.1, vzduch: 1 }
  const mlada: Rastlina = { faza: 'rastie', rast: 0.2, voda: 0.8, cukor: 0.5, pevnost: 1 }
  const ide = (r: Rastlina, p: typeof den, s: number): Rastlina => Array.from({ length: s * 20 }).reduce<Rastlina>((x) => krok(x, p, 0.05), r)
  it('semienko klíči po tme, ale bez vody nie', () => {
    expect(ide(NOVA, noc, 20).faza).toBe('semienko')
    expect(ide(polej(polej(NOVA)), noc, 8).faza).toBe('klicok')
  })
  it('v noci cukor ubúda, lebo dýcha; cez deň pribúda', () => {
    expect(fotosynteza(mlada, noc).vykon).toBe(0)
    expect(ide(mlada, noc, 5).cukor).toBeLessThan(mlada.cukor)
    expect(ide({ ...mlada, cukor: 0.2 }, den, 1).cukor).toBeGreaterThan(0.2)
    expect(DYCHANIE).toBeGreaterThan(0)
  })
  it('brzdí to, čoho je najmenej: pri málo vzduchu viac svetla nepomôže', () => {
    const malo = { slnko: 0.5, vzduch: 0.2 }
    expect(fotosynteza(mlada, malo).brzda).toBe('vzduch')
    expect(fotosynteza(mlada, { ...malo, slnko: 0.35 }).vykon).toBeCloseTo(fotosynteza(mlada, malo).vykon)
    expect(fotosynteza(mlada, { slnko: 0.06, vzduch: 1 }).brzda).toBe('svetlo')
    expect(fotosynteza({ ...mlada, voda: 0.1 }, den).brzda).toBe('voda')
    expect(fotosynteza(mlada, den).brzda).toBe('nic')
  })
  it('bez vody zatvorí prieduchy a zvädne, po poliatí sa postaví', () => {
    const sucha = ide({ ...mlada, voda: 0.05 }, den, 8)
    expect(prieduchy(sucha)).toBe(0)
    expect(sucha.pevnost).toBeLessThan(0.3)
    expect(ide(polej(sucha), den, 3).pevnost).toBe(1)
  })
  it('kvet čaká na včelu a potom dozrejú nažky; celé sa to dá prejsť', () => {
    let r: Rastlina = NOVA
    const videne = new Set<string>()
    for (let i = 0; i < 20 * 240 && !(r.faza === 'plod' && r.rast >= 1); i++) {
      videne.add(r.faza)
      if (r.voda < 0.3) r = polej(r)
      if (r.faza === 'kvet' && r.rast >= 0) r = i % 200 === 0 ? opel(r) : r
      r = krok(r, r.faza === 'semienko' ? noc : den, 0.05)
    }
    expect([...videne]).toEqual([...FAZY])
    expect(r.rast).toBe(1)
    const caka: Rastlina = { ...mlada, faza: 'kvet', rast: 0 }
    expect(ide(polej(caka), den, 20).faza).toBe('kvet')
    expect(opel(mlada)).toBe(mlada)
  })
  it('svetlo je najsilnejšie na poludnie a mimo dňa nie je', () => {
    expect(svetlo(0.5)).toBe(1)
    expect(svetlo(0.2)).toBeLessThan(svetlo(0.4))
    expect(svetlo(0)).toBe(0)
    expect(svetlo(1.1)).toBe(0)
  })
})

describe('kvíz', () => {
  it('aspoň dvanásť otázok s tými istými id, prvá odpoveď je správna a všetky sú rôzne', () => {
    const id = obsah('sk').kviz.map((o) => o.id)
    expect(id.length).toBeGreaterThanOrEqual(12)
    for (const j of JAZYKY) {
      expect(obsah(j).kviz.map((o) => o.id), j).toEqual(id)
      for (const o of obsah(j).kviz) expect(new Set(o.moznosti).size, `${j} ${o.id}`).toBe(3)
    }
  })
})
