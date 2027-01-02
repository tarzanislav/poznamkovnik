// SPDX-License-Identifier: MPL-2.0
// Historik: poradie dejín, rozdávanie kariet, „nepatrí“ je naozaj mladšie než výjav a všetko má text v piatich jazykoch.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { hviezdyZa, jeSpravne, KOLA, kluc, nepatri, OBJAVY, rokNaRieke, rozdaj, rozdajVsetko, SIRKA_VYJAVU, spravneMiesto, type Udalost, UDALOSTI, vloz, votrelci, VYJAVY, VYSKA_VYJAVU, ZASTAVKY } from '../src/moduly/hry/historik/logika'
import { VECI } from '../src/moduly/hry/historik/predmety'
import { cistyPostup } from '../src/moduly/hry/historik/postup.svelte'
import type { ObsahHistorika } from '../src/moduly/hry/historik/typy'
import { nahodaZo } from '../src/moduly/hry/nahoda'
import { JAZYKY } from '../src/texty/jazyky'

const obsah = (j: string) => JSON.parse(readFileSync(join(import.meta.dirname, `../../obsah/objavy/obj-historik-${j}.json`), 'utf8')) as ObsahHistorika
const rastie = (a: readonly number[]) => a.every((x, i) => i === 0 || a[i - 1]! <= x)

describe('Historik: časová os', () => {
  it('zastávky rieky idú od najstaršej po najmladšiu a počítadlo rokov sa nikdy nevráti', () => {
    expect(rastie(ZASTAVKY.map((z) => z.rok))).toBe(true)
    const roky = Array.from({ length: (ZASTAVKY.length - 1) * 20 + 1 }, (_, i) => rokNaRieke(i / 20))
    expect(rastie(roky)).toBe(true)
    for (const [i, z] of ZASTAVKY.entries()) expect(rokNaRieke(i), z.id).toBe(z.rok)
  })
  it('udalosti sú v zozname zoradené a id sa neopakujú', () => {
    expect(rastie(UDALOSTI.map((u) => u.rok))).toBe(true)
    expect(new Set(UDALOSTI.map((u) => u.id)).size).toBe(UDALOSTI.length)
  })
  it('kolo rozdá svoj počet kariet s rozostupom a nikdy dve s rovnakým rokom', () => {
    for (const k of KOLA) {
      const zasoba = UDALOSTI.filter(k.patri)
      expect(zasoba.length, k.id).toBeGreaterThan(k.pocet)
      const videne = new Set<string>()
      for (let z = 1; z <= 120; z++) {
        const ruka = rozdaj(k, nahodaZo(z))
        expect(ruka, k.id).toHaveLength(k.pocet)
        const roky = ruka.map((u) => u.rok).sort((a, b) => a - b)
        roky.forEach((r, i) => i > 0 && expect(r - roky[i - 1]!, k.id).toBeGreaterThanOrEqual(k.rozostup))
        ruka.forEach((u) => videne.add(u.id))
      }
      expect(videne.size, `${k.id}: strieda karty`).toBeGreaterThan(k.pocet + 1)
    }
  })
  it('kolá sú čoraz ťažšie: viac kariet alebo bližšie roky', () => {
    expect(rastie(KOLA.map((k) => k.pocet))).toBe(true)
    expect(KOLA[0]!.rozostup).toBeGreaterThan(KOLA.at(-1)!.rozostup)
  })
  it('správne miesto je jediné, pri rovnakom roku stačí ktorékoľvek vedľa', () => {
    const r = nahodaZo(5)
    let os: readonly Udalost[] = []
    for (const u of rozdajVsetko(r)) {
      const miesta = Array.from({ length: os.length + 1 }, (_, i) => i).filter((i) => jeSpravne(os, i, u))
      expect(miesta).toContain(spravneMiesto(os, u))
      expect(miesta).toHaveLength(1 + os.filter((x) => x.rok === u.rok).length)
      os = vloz(os, u)
      expect(rastie(os.map((x) => x.rok))).toBe(true)
    }
    expect(os).toHaveLength(UDALOSTI.length)
  })
  it('hviezdy', () => expect([0, 1, 2, 3, 9].map(hviezdyZa)).toEqual([3, 2, 2, 1, 1]))
})

describe('Historik: čo sem nepatrí', () => {
  it('v každom výjave sú štyri veci mladšie ako výjav a aspoň tri, ktoré tam patria', () => {
    expect(VYJAVY.length).toBeGreaterThanOrEqual(5)
    expect(rastie(VYJAVY.map((v) => v.rok))).toBe(true)
    for (const v of VYJAVY) {
      expect(votrelci(v), v.id).toHaveLength(4)
      for (const x of votrelci(v)) expect(x.rok! - v.rok, `${v.id} ${x.vec}`).toBeGreaterThan(5)
      expect(v.veci.filter((x) => x.id && !nepatri(v, x)).length, v.id).toBeGreaterThanOrEqual(3)
      for (const x of v.veci.filter((y) => y.id)) expect(typeof x.rok, `${v.id} ${x.vec}`).toBe('number')
    }
  })
  it('všetko, čo sa dá nájsť, je celé vnútri výjavu', () => {
    for (const v of VYJAVY) for (const x of v.veci.filter((y) => y.id)) {
      const k = x.k ?? 1
      expect(x.x, `${v.id} ${x.vec}`).toBeGreaterThan(0)
      expect(x.x, `${v.id} ${x.vec}`).toBeLessThan(SIRKA_VYJAVU)
      expect((x.y ?? 0) - VECI[x.vec].h * k, `${v.id} ${x.vec}`).toBeGreaterThanOrEqual(0)
      expect(x.y ?? 0, `${v.id} ${x.vec}`).toBeLessThanOrEqual(VYSKA_VYJAVU)
    }
  })
})

describe('Historik: obsah v piatich jazykoch', () => {
  for (const j of JAZYKY) {
    it(j, () => {
      const o = obsah(j)
      expect(Object.keys(o.zastavky)).toEqual(ZASTAVKY.map((z) => z.id))
      for (const z of ZASTAVKY) expect(Object.keys(o.zastavky[z.id]!.veci).sort(), z.id).toEqual(z.veci.flatMap((v) => v.id ?? []).sort())
      expect(Object.keys(o.udalosti).sort()).toEqual(UDALOSTI.map((u) => u.id).sort())
      expect(Object.keys(o.vyjavy)).toEqual(VYJAVY.map((v) => v.id))
      for (const v of VYJAVY) expect(Object.keys(o.vyjavy[v.id]!.veci).sort(), v.id).toEqual(v.veci.flatMap((x) => x.id ?? []).sort())
      expect(o.kviz).toHaveLength(12)
      // Najviac dve vety naraz; bodka po roku, skratke alebo poradí vetu nekončí.
      const vety = (t: string) => t.replace(/\d+\.|[IVX]+\.|sv\.|\b[A-Z]\./g, '').match(/[.!?](\s|$)/g)?.length ?? 0
      for (const t of [...Object.values(o.zastavky).flatMap((z) => Object.values(z.veci)), ...Object.values(o.udalosti), ...Object.values(o.vyjavy).flatMap((v) => Object.values(v.veci))]) {
        expect(vety(t.text), t.text).toBeLessThanOrEqual(2)
        expect(t.text.length, t.text).toBeLessThan(200)
        expect(t.nazov.length, t.nazov).toBeLessThan(54)
      }
    })
  }
  it('objavy majú vlastné kľúče', () => {
    expect(new Set(OBJAVY).size).toBe(OBJAVY.length)
    expect(OBJAVY).toContain(kluc(ZASTAVKY[0]!, ZASTAVKY[0]!.veci.find((v) => v.id)!))
  })
  it('pokazený postup sa vyčistí', () => {
    expect(cistyPostup({ kola: { kroky: 3, ine: 2, mesta: 9 }, rekord: -4, vyjavy: ['trh', 'nic'] })).toEqual({ kola: { kroky: 3 }, rekord: 0, vyjavy: ['trh'] })
    for (const zle of [null, [], 'x', 3]) expect(cistyPostup(zle)).toEqual({ kola: {}, rekord: 0, vyjavy: [] })
  })
})
