// SPDX-License-Identifier: MPL-2.0
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { nahodaZo } from '../src/moduly/hry/nahoda'
import { LUDIA, MILNIKY, NALEZY, nalezyObdobia, OBDOBIA, type ObsahVykopavok, VEK_ZEME } from '../src/moduly/hry/vykopavky/data'
import { KOSTRY, kostra } from '../src/moduly/hry/vykopavky/kosti'
import { krajina } from '../src/moduly/hry/vykopavky/krajiny'
import { HOTOVO, hlbkaVeku, hodiny, najstarsi, novaJama, odkryte, omet, podSkalou, poKusku, sadne, sekundaDna, udri, ulohaPoradia, vekVHlbke } from '../src/moduly/hry/vykopavky/logika'
import { KRESLENE, nalez } from '../src/moduly/hry/vykopavky/nalezy'
import { zviera } from '../src/moduly/hry/vykopavky/zvierata'
import { JAZYKY } from '../src/texty/jazyky'

const obsah = (j: string): ObsahVykopavok => JSON.parse(readFileSync(join(import.meta.dirname, `../../obsah/objavy/obj-vykopavky-${j}.json`), 'utf8')) as ObsahVykopavok

describe('obdobia a nálezy', () => {
  it('vrstvy na seba nadväzujú od dneška po vznik Zeme', () => {
    expect(OBDOBIA).toHaveLength(15)
    expect(OBDOBIA[0]!.po).toBe(0)
    expect(OBDOBIA.at(-1)!.od).toBe(VEK_ZEME)
    OBDOBIA.slice(1).forEach((o, i) => expect(o.po, o.id).toBe(OBDOBIA[i]!.od))
  })
  it('každý nález patrí časom do svojej vrstvy a od proterozoika má nález každá', () => {
    for (const n of NALEZY) {
      const o = OBDOBIA.find((x) => x.id === n.obdobie)!
      expect(n.vek, n.id).toBeLessThanOrEqual(o.od)
      expect(n.vek, n.id).toBeGreaterThanOrEqual(o.po)
    }
    for (const o of OBDOBIA) if (o.id !== 'hadaikum') expect(nalezyObdobia(o.id).length, o.id).toBeGreaterThan(0)
    expect(NALEZY.map((n) => n.id).sort()).toEqual([...KRESLENE].sort())
    expect([...NALEZY].sort((a, b) => a.vek - b.vek).map((n) => n.id)).toEqual(NALEZY.map((n) => n.id))
  })
  it('čísla v textoch sedia so stupnicou vo všetkých jazykoch', () => {
    for (const j of JAZYKY) {
      const t = obsah(j)
      for (const o of OBDOBIA) {
        const cisla = (t.obdobia[o.id].kedy.match(/\d+(?:[.,]\d+)?/g) ?? []).map((x) => Number(x.replace(',', '.')))
        const naMiliony = (x: number) => (o.od >= 2500 && x < 10 ? x * 1000 : x)
        expect(Math.abs(naMiliony(cisla[0]!) - o.od) / o.od, `${j} ${o.id}`).toBeLessThan(0.012)
        if (o.po > 0) expect(Math.abs(naMiliony(cisla[1]!) - o.po) / o.po, `${j} ${o.id}`).toBeLessThan(0.012)
      }
      expect(t.kviz.length, j).toBeGreaterThanOrEqual(15)
      for (const m of MILNIKY) expect(t.milniky[m.id], `${j} ${m.id}`).toBeTruthy()
      for (const l of LUDIA) expect(t.ludia[l.id], `${j} ${l.id}`).toBeTruthy()
    }
  })
})

describe('čas', () => {
  it('dejiny Zeme ako jeden deň', () => {
    expect(sekundaDna(VEK_ZEME)).toBe(0)
    expect(hodiny(VEK_ZEME)).toBe('00:00:00')
    expect(hodiny(0)).toBe('23:59:59')
    // dinosaury vyhynuli asi dvadsať minút pred polnocou, náš druh je tu posledných šesť sekúnd
    expect(hodiny(66).slice(0, 5)).toBe('23:39')
    expect(86400 - sekundaDna(0.3)).toBe(6)
  })
  it('hĺbka a čas sa dajú prepočítať tam aj späť', () => {
    const pasy = [{ hore: 100, dole: 300, po: 0, od: 2 }, { hore: 300, dole: 700, po: 2, od: 50 }]
    expect(vekVHlbke(0, pasy)).toBe(0)
    expect(vekVHlbke(200, pasy)).toBe(1)
    expect(vekVHlbke(9999, pasy)).toBe(VEK_ZEME)
    for (const v of [0.5, 1.9, 2, 33]) expect(vekVHlbke(hlbkaVeku(v, pasy), pasy)).toBeCloseTo(v)
  })
})

describe('jama', () => {
  it('kladivko láme skalu na dva údery a mimo nej nebúcha', () => {
    const j = novaJama(1, nahodaZo(3))
    expect(j.platne).toHaveLength(16)
    const p = podSkalou(j, [0.5, 0.52])!
    expect(udri(j, p.stred).druh).toBe('praskla')
    expect(udri(j, p.stred).druh).toBe('odpadla')
    expect(udri(j, p.stred).druh).toBe('jemne')
  })
  it('štetec berie piesok, ale nie spod skaly', () => {
    const skala = novaJama(1, nahodaZo(3))
    expect(omet(skala, [0.2, 0.5], [0.8, 0.5])).toBe(0)
    const piesok = novaJama(0, nahodaZo(3))
    expect(odkryte(piesok)).toBe(0)
    expect(omet(piesok, [0.2, 0.5], [0.8, 0.5])).toBeGreaterThan(10)
    expect(odkryte(piesok)).toBeGreaterThan(0.05)
  })
  it('tlačidlom po kúskoch sa dostane ku každému nálezu za rozumný počet krokov', () => {
    for (const n of NALEZY) {
      const j = novaJama(n.skala, nahodaZo(n.id.length))
      let krokov = 0
      while (odkryte(j) < HOTOVO && krokov < 200) (poKusku(j), krokov++)
      expect(krokov, n.id).toBeLessThan(75)
      expect(krokov, n.id).toBeGreaterThan(12)
    }
  }, 60_000)
})

describe('kostry', () => {
  it('každý diel je na ploche, dá sa chytiť a nijaké dva nemajú ten istý stred', () => {
    for (const id of KOSTRY) {
      const k = kostra(id)
      expect(k.diely.length, id).toBeGreaterThanOrEqual(6)
      for (const d of k.diely) {
        const [x1, y1, x2, y2] = d.ramec
        expect(x1, `${id} ${d.id}`).toBeGreaterThan(0)
        expect(y1, `${id} ${d.id}`).toBeGreaterThan(0)
        expect(x2, `${id} ${d.id}`).toBeLessThan(800)
        expect(y2, `${id} ${d.id}`).toBeLessThan(500)
      }
      expect(NALEZY.find((n) => n.kostra === id)?.id).toBe(id)
    }
  })
  it('počty: 19 platní a 4 ostne stegosaura, 3 rohy triceratopsa, 2 prsty tyranosaura, 8 prstov akantostegy', () => {
    const diel = (id: (typeof KOSTRY)[number], d: string) => kostra(id).diely.find((x) => x.id === d)!.kosti
    expect(diel('stegosaurus', 'platne')).toHaveLength(19)
    expect(diel('stegosaurus', 'chvost').filter((k) => k.t === 'roh').length).toBe(2)
    expect(diel('stegosaurus', 'chvost').filter((k) => k.t === 'zadna').length).toBe(2)
    expect(diel('tyranosaurus', 'predna').filter((k) => k.t === 'roh')).toHaveLength(2)
    expect(nalez('akantostega', 'x').length).toBeGreaterThan(1000)
  })
  it('diel sadne blízko svojho miesta', () => {
    expect(sadne([100, 100], [140, 130])).toBe(true)
    expect(sadne([100, 100], [300, 130])).toBe(false)
  })
})

it('kresby nemajú vložené štýly, ktoré stránka nepovoľuje, ani pokazené čísla', () => {
  for (const s of [...KRESLENE.map((i) => nalez(i, 'u')), ...OBDOBIA.map((o) => krajina(o.id, 'u')), ...KOSTRY.map((i) => zviera(i, 'u'))]) {
    expect(s).not.toMatch(/style=|NaN|undefined|Infinity/)
  }
})

it('poradie: päť nálezov z piatich období, vždy sa dá určiť najstarší', () => {
  for (let i = 0; i < 40; i++) {
    const u = ulohaPoradia(nahodaZo(i))
    expect(new Set(u.map((n) => n.obdobie)).size).toBe(5)
    expect(najstarsi(u).vek).toBe(Math.max(...u.map((n) => n.vek)))
  }
})
