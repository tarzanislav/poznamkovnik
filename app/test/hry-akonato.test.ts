// SPDX-License-Identifier: MPL-2.0
// Praktické rady. Uzol na kresbe sa tu naozaj vypočíta: z krížení sa urobí Jonesov polynóm a ten musí patriť správnemu uzlu.
// Keby sa pri úprave kresby prehodilo, ktorý prameň ide navrchu, skúška to zistí, aj keď to oko prehliadne.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { TAHY } from '../src/moduly/hry/akonato/kravata'
import { navrchu } from '../src/moduly/hry/akonato/dom'
import { KRESBY, najde, RADY } from '../src/moduly/hry/akonato/kresby'
import { AMBULANCNY_TUHY, ambulancny, draciaSlucka, krivka, OSMICKA, OSMICKA_TUHA, POLOVICA, type Pramen, udalosti } from '../src/moduly/hry/akonato/lano'
import { type Latka, obsahPlochy, otoc, prehni } from '../src/moduly/hry/akonato/skladanie'
import type { Bod } from '../src/moduly/hry/kroky/tvary'
import { JAZYKY } from '../src/texty/jazyky'

type Poly = Map<number, number>
interface Udalost { readonly c: number; readonly nad: boolean; readonly smer: Bod }

/** Jeden uzavretý okruh: pramene sa spoja za sebou, druhý ide opačne. */
function okruh(pramene: readonly Pramen[]): Udalost[] {
  const u = udalosti(pramene)
  return pramene.flatMap((p, i) => {
    const k = krivka(p.body)
    const e = u[i]!.map((x): Udalost => {
      const [a, b] = [k[x.kedy]!, k[x.kedy + 1]!]
      return { c: x.krizenie, nad: x.nad, smer: i === 0 ? [b[0] - a[0], a[1] - b[1]] : [a[0] - b[0], b[1] - a[1]] }
    })
    return i === 0 ? e : e.reverse()
  })
}
/** Jonesov polynóm cez Kauffmanovu zátvorku; kľúče sú mocniny `t`. */
function jones(e: readonly Udalost[]): Record<string, number> {
  const n = e.length / 2
  const X = Array.from({ length: n }, (_, c) => {
    const o = e.findIndex((x) => x.c === c && x.nad)
    const u = e.findIndex((x) => x.c === c && !x.nad)
    const pred = (i: number) => (i + e.length - 1) % e.length
    const uhol = (d: Bod, s: number) => Math.atan2(d[1] * s, d[0] * s)
    // Štyri konce okolo kríženia proti smeru hodín od prichádzajúceho dolného prameňa.
    const od = uhol(e[u]!.smer, -1)
    const konce = ([[pred(u), 0], [u, uhol(e[u]!.smer, 1) - od], [pred(o), uhol(e[o]!.smer, -1) - od], [o, uhol(e[o]!.smer, 1) - od]] as const).map(([h, a]) => [h, (a + 4 * Math.PI) % (2 * Math.PI)] as const).sort((a, b) => a[1] - b[1])
    return { h: konce.map((k) => k[0]), znamienko: Math.sign(e[o]!.smer[0] * e[u]!.smer[1] - e[o]!.smer[1] * e[u]!.smer[0]) }
  })
  const sucet: Poly = new Map()
  for (let stav = 0; stav < 1 << n; stav++) {
    const rod = e.map((_, i) => i)
    const koren = (i: number): number => (rod[i] === i ? i : koren(rod[i]!))
    let slucky = e.length
    const spoj = (a: number, b: number) => {
      const [x, y] = [koren(a), koren(b)]
      if (x === y) return
      rod[x] = y
      slucky--
    }
    let a = 0
    X.forEach(({ h }, c) => {
      const A = ((stav >> c) & 1) === 1
      a += A ? 1 : -1
      spoj(h[0]!, h[A ? 1 : 3]!)
      spoj(h[2]!, h[A ? 3 : 1]!)
    })
    // (−A² − A⁻²) na počet slučiek bez jednej.
    let p: Poly = new Map([[a, 1]])
    for (let i = 1; i < slucky; i++) {
      const q: Poly = new Map()
      for (const [m, k] of p) for (const d of [2, -2]) q.set(m + d, (q.get(m + d) ?? 0) - k)
      p = q
    }
    for (const [m, k] of p) sucet.set(m, (sucet.get(m) ?? 0) + k)
  }
  const w = X.reduce((s, x) => s + x.znamienko, 0)
  return Object.fromEntries([...sucet].filter(([, k]) => k !== 0).map(([m, k]) => [String((m - 3 * w) / -4 + 0), k * (w % 2 === 0 ? 1 : -1)]))
}
const zrkadlo = (p: Record<string, number>) => Object.fromEntries(Object.entries(p).map(([m, k]) => [String(0 - Number(m)), k]))
const otocene = (p: Pramen): Pramen => ({ ...p, kod: [...p.kod].map((x) => (x === 'n' ? 'p' : 'n')).join('') })
const TROJLISTOK = { 1: 1, 3: 1, 4: -1 }

describe('uzly na kresbe', () => {
  it('kód každého prameňa sedí s krížením a v každom je jeden hore a jeden dole', () => {
    for (const u of [[OSMICKA], [OSMICKA_TUHA], POLOVICA, ambulancny(), AMBULANCNY_TUHY, [draciaSlucka()]]) {
      const e = udalosti(u)
      u.forEach((p, i) => expect(p.kod.length).toBe(e[i]!.length))
      const vsetky = e.flat()
      for (const c of new Set(vsetky.map((x) => x.krizenie))) expect(vsetky.filter((x) => x.krizenie === c).map((x) => x.nad).sort()).toEqual([false, true])
    }
  })
  it('polovičný uzol je trojlístok', () => {
    expect([TROJLISTOK, zrkadlo(TROJLISTOK)]).toContainEqual(jones(okruh(POLOVICA)))
  })
  it('osmička je uzol so štyrmi kríženiami, voľná aj utiahnutá', () => {
    for (const u of [OSMICKA, OSMICKA_TUHA]) expect(jones(okruh([u]))).toEqual({ '-2': 1, '-1': -1, 0: 1, 1: -1, 2: 1 })
  })
  it('ambulančný uzol je plochý, nie babský: druhá polovica je zrkadlom prvej', () => {
    // Súčin trojlístka a jeho zrkadla; babský uzol má dva rovnaké trojlístky a polynóm nie je súmerný.
    const plochy = { '-3': -1, '-2': 1, '-1': -1, 0: 3, 1: -1, 2: 1, 3: -1 }
    for (const u of [ambulancny(), AMBULANCNY_TUHY]) expect(jones(okruh(u))).toEqual(plochy)
    const babsky = ambulancny().map((p) => ({ ...p, kod: p.kod.slice(0, 3) + [...p.kod.slice(3)].map((x) => (x === 'n' ? 'p' : 'n')).join('') }))
    expect(jones(okruh(babsky))).not.toEqual(plochy)
  })
  it('dračia slučka: koniec ide očkom hore, za lano a späť dolu, a uzol sa sám nerozpadne', () => {
    const d = draciaSlucka()
    // Hlavné lano s očkom; potom koniec: zospodu do očka (p), cez jeho horný okraj (n), poza lano (p), späť cez okraj (n, n) a dolu očkom (p).
    expect(d.kod).toBe('nppnnpnp' + 'pnpnnp')
    const j = jones(okruh([d]))
    expect(Object.keys(j).length).toBeGreaterThan(1)
    expect(jones(okruh([otocene(d)]))).toEqual(zrkadlo(j))
  })
})

describe('kravata', () => {
  it('ťahy uzla sa striedajú a končia prevlečením cez predný pás', () => {
    for (const t of Object.values(TAHY) as readonly (readonly string[])[]) {
      const bez = t.slice(0, -1)
      expect(t.at(-1)).toBe('T')
      bez.slice(1).forEach((x, i) => {
        expect(x[0], t.join(' ')).not.toBe(bez[i]![0])
        expect(x[1], t.join(' ')).not.toBe(bez[i]![1])
      })
      // Pred prevlečením ide koniec krížom cez prednú stranu a zospodu stredom hore.
      expect(['Ro Li Co', 'Lo Ri Co']).toContain(bez.slice(-3).join(' '))
    }
  })
})

describe('skladanie látky', () => {
  const stvorec: Latka = [{ rub: false, body: [[0, 0], [100, 0], [100, 100], [0, 100]] }]
  const plocha = (l: Latka) => l.reduce((s, v) => s + obsahPlochy(v.body), 0)
  it('prehnutím látky nepribudne ani neubudne', () => {
    let l = stvorec
    for (const [p, q, s] of [[[50, 0], [50, 100], 1], [[0, 40], [100, 55], -1], [[20, 0], [60, 100], 1]] as const) {
      l = prehni(l, p, q, s)
      expect(plocha(l)).toBeCloseTo(10_000, 3)
    }
  })
  it('prehnutá časť je navrchu a rubom hore, dozadu prehnutá naspodku', () => {
    const l = prehni(stvorec, [50, 0], [50, 100], -1)
    expect(l.map((v) => v.rub)).toEqual([false, true])
    expect(prehni(stvorec, [50, 0], [50, 100], -1, { dozadu: true }).map((v) => v.rub)).toEqual([true, false])
    expect(otoc(l, 50).map((v) => v.rub)).toEqual([false, true])
  })
})

describe('obsah rád', () => {
  const obsah = (j: string) => JSON.parse(readFileSync(join(import.meta.dirname, `../../obsah/objavy/obj-akonato-${j}.json`), 'utf8')) as { skupiny: { id: string }[]; rady: { id: string; vzor?: string[]; kroky: { text: string; pozn?: string }[] }[] }
  it('každá rada má v každom jazyku text ku každej kresbe a skupinu, ktorá existuje', () => {
    for (const j of JAZYKY) {
      const o = obsah(j)
      expect(o.rady.map((r) => r.id)).toEqual(RADY.map((r) => r.id))
      for (const r of o.rady) expect(r.kroky.length, `${j} ${r.id}`).toBe(KRESBY[r.id]!.length)
    }
    const skupiny = obsah('sk').skupiny.map((s) => s.id)
    for (const r of RADY) expect(skupiny).toContain(r.skupina)
    expect(Object.keys(KRESBY).sort()).toEqual(RADY.map((r) => r.id).sort())
  })
  it('na obálke je adresa v reči používateľa, celá a zjavne vymyslená', () => {
    for (const j of JAZYKY) {
      const r = obsah(j).rady.find((x) => x.id === 'adresa')!
      expect(r.vzor).toHaveLength(6)
      const kresba = (i: number) => KRESBY.adresa![i]!(r.vzor).map((t) => t.t)
      // Prvé tri kroky píšu príjemcu po riadkoch, od štvrtého je tam aj odosielateľ.
      for (let i = 0; i < 6; i++) expect(kresba(i).filter((t) => t !== undefined).sort(), `${j} ${i}`).toEqual((i < 3 ? r.vzor!.slice(0, i + 1) : [...r.vzor!]).sort())
      // Smerovacie číslo zo samých núl neexistuje a príklad v texte je ten istý ako na kresbe.
      for (const obec of [r.vzor![2]!, r.vzor![5]!]) expect(obec.replace(/\D/g, ''), j).toMatch(/^0{5,6}$/)
      expect(`${r.kroky[2]!.text} ${r.kroky[2]!.pozn}`, j).toContain(r.vzor![2])
    }
  })
  it('pri štopkaní niť strieda ponad a popod v rade aj medzi radmi', () => {
    for (let rad = 0; rad < 4; rad++) for (let s = 0; s < 4; s++) for (const sused of [navrchu(rad + 1, s), navrchu(rad, s + 1)]) expect(sused).toBe(!navrchu(rad, s))
  })
  it('v kresbách nie je pokazené číslo', () => {
    for (const [id, kroky] of Object.entries(KRESBY)) kroky.forEach((k, i) => expect(JSON.stringify(k(['a', 'b', 'c', 'd', 'e', 'f']).map((t) => [t.d, t.m, t.t ?? ''])), `${id} ${i}`).not.toMatch(/NaN|undefined|null,null,""/))
  })
  it('hľadanie nepozerá na dĺžne a chce všetky slová', () => {
    expect(najde('sluc drac', 'Dračia slučka')).toBe(true)
    expect(najde('ГАЛСТУК', 'Галстук: простой узел')).toBe(true)
    expect(najde('kravata motyl', 'Kravata: štvorka')).toBe(false)
    expect(najde('собеседование', 'Собесе\u00ADдование')).toBe(true)
  })
})
