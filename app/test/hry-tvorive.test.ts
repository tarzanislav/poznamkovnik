// SPDX-License-Identifier: MPL-2.0
import { describe, expect, it } from 'vitest'
import { bodov, type Kresba, kopie, NAJVIAC_BODOV, PRAZDNA, pridajTah, rozbal, rozbalTah, type Tah, type Usek, useky, vrat, ZACIATOK, Zberac, zbal, zbalTah, znova } from '../src/moduly/hry/mandala/kreslenie'
import * as vzory from '../src/moduly/hry/omalovanky/vzory'
import { duha, DUHA, farba, hex, POSLEDNA } from '../src/moduly/hry/tvorive/farby'

const { ID_MANDAL, mandala, podPrstom, vyfarbi, prazdne, hotova, susedna, rovnake } = vzory
const pouzi = ([a, b, c, d]: readonly number[], x: number, y: number) => [a! * x + c! * y, b! * x + d! * y] as const
const blizko = (a: readonly number[], b: readonly number[]) => a.every((v, i) => Math.abs(v - b[i]!) < 1e-6)
const tah = (body: number[], z: Partial<Tah> = {}): Tah => ({ lucov: 8, zrkadlo: true, farba: 3, hrubka: 1, body, ...z })

describe('súmernosť', () => {
  it.each([6, 8, 12, 16])('%i lúčov: každá kópia je otočená o rovnaký diel a vzdialenosť od stredu ostane', (n) => {
    const k = kopie(n, false)
    expect(k).toHaveLength(n)
    for (const [i, m] of k.entries()) {
      const [x, y] = pouzi(m, 0, -500)
      expect(Math.hypot(x, y)).toBeCloseTo(500)
      expect(blizko([x, y], [500 * Math.sin((i * 2 * Math.PI) / n), -500 * Math.cos((i * 2 * Math.PI) / n)])).toBe(true)
    }
  })
  it('zrkadlo: ku každému bodu je aj jeho obraz cez zvislú os, bod na osi sa nezdvojí vedľa', () => {
    const body = kopie(12, true).map((m) => pouzi(m, 120, -340))
    expect(body).toHaveLength(24)
    for (const [x, y] of body) expect(body.some((b) => blizko(b, [-x, y]))).toBe(true)
    expect(new Set(kopie(12, true).map((m) => pouzi(m, 0, -300).map((v) => Math.round(v)).join())).size).toBe(12)
  })
})

describe('ťah', () => {
  it('kreslenie po kúskoch dá presne to isté ako hotový ťah naraz', () => {
    const body = [0, 0, 40, 10, 90, 60, 130, 20, 200, 90, 260, 400]
    const poKuskoch: Usek[] = []
    for (let n = 1; n <= body.length / 2; n++) poKuskoch.push(...useky(body.slice(0, n * 2), poKuskoch.length, false, poKuskoch.at(-1)?.cesta ?? 0))
    poKuskoch.push(...useky(body, poKuskoch.length, true, poKuskoch.at(-1)!.cesta))
    expect(poKuskoch).toEqual(useky(body))
  })
  it('úseky na seba nadväzujú bez zlomu a končia pod prstom', () => {
    const u = useky([0, 0, 50, 80, 120, 40, 300, 300])
    for (let i = 1; i < u.length; i++) {
      expect([u[i]!.x0, u[i]!.y0]).toEqual([u[i - 1]!.x1, u[i - 1]!.y1])
      // Smer na konci jedného úseku a na začiatku ďalšieho je rovnaký.
      const [a, b] = [Math.atan2(u[i - 1]!.y1 - u[i - 1]!.ry, u[i - 1]!.x1 - u[i - 1]!.rx), Math.atan2(u[i]!.ry - u[i]!.y0, u[i]!.rx - u[i]!.x0)]
      if (i < u.length - 1) expect(a).toBeCloseTo(b)
    }
    expect([u.at(-1)!.x1, u.at(-1)!.y1]).toEqual([300, 300])
  })
  it('ťuknutie bez pohybu je jeden bod a dá sa nakresliť', () => {
    const z = new Zberac()
    expect(z.pridaj(10.4, -3.6)).toBe(true)
    expect(z.ukonci(10.4, -3.6)).toBe(false)
    expect(z.body).toEqual([10, -4])
    expect(useky(z.body)).toHaveLength(1)
  })
  it('chvenie vyhladí, husté body vynechá a skončí tam, kde prst', () => {
    const z = new Zberac()
    for (let i = 0; i <= 400; i++) z.pridaj(i, i % 2 ? 6 : -6)
    z.ukonci(400, 0)
    expect(z.body.length / 2).toBeLessThan(50)
    expect(Math.max(...z.body.filter((_, i) => i % 2 === 1).map(Math.abs))).toBeLessThanOrEqual(6)
    expect(z.body.slice(-2)).toEqual([400, 0])
  })
})

describe('história', () => {
  const plna = Array.from({ length: 40 }, (_, i) => tah([i, 0, i, 50])).reduce(pridajTah, PRAZDNA)
  it('vráti všetkých 40 ťahov a zopakuje ich v tom istom poradí', () => {
    let k: Kresba = plna
    for (let i = 0; i < 45; i++) k = vrat(k)
    expect(k.tahy).toHaveLength(0)
    for (let i = 0; i < 45; i++) k = znova(k)
    expect(k).toEqual(plna)
  })
  it('nový ťah zahodí, čo sa dalo zopakovať', () => expect(pridajTah(vrat(plna), tah([1, 1])).vratene).toEqual([]))
})

describe('uloženie mandaly', () => {
  it('ťah prejde zápisom bez zmeny', () => {
    for (const t of [tah([10, -20, 15, -40, 300, 2]), tah([5, 5], { zrkadlo: false, lucov: 16, farba: DUHA, hrubka: 3 })]) expect(rozbalTah(JSON.parse(JSON.stringify(zbalTah(t))))).toEqual(t)
  })
  it('poškodený záznam kreslenie nezhodí a dobré ťahy ostanú', () => {
    for (const x of [null, 7, 'a', [], {}, { n: 5, t: 'x' }]) expect(rozbal(x)).toEqual({ kresba: PRAZDNA, nastavenie: ZACIATOK })
    const dobry = tah([0, 0, 9, 9])
    const r = rozbal({ n: { lucov: 7, farba: 99, hrubka: -1, sada: 'x', noc: true }, t: [zbalTah(dobry), [1, 2], [8, 3, 9, 0, 0], [8, 3, 1, 0], [8, 3, 1, 1e9, 0], null] })
    expect(r.kresba.tahy).toEqual([dobry])
    expect(r.nastavenie).toEqual({ ...ZACIATOK, noc: true })
  })
  it('aj plný papier má rozumnú veľkosť', () => {
    const kolo = Array.from({ length: 200 }, (_, i) => [Math.round(900 * Math.sin(i / 9)), Math.round(900 * Math.cos(i / 11))]).flat()
    const k = { tahy: Array.from({ length: NAJVIAC_BODOV / 200 }, () => tah(kolo)), vratene: [] }
    expect(bodov(k)).toBe(NAJVIAC_BODOV)
    expect(JSON.stringify(zbal(k, ZACIATOK)).length).toBeLessThan(260_000)
  })
})

describe('farby', () => {
  it('každá pastelka je platná farba, vo dne a v noci rozoznateľná od papiera', () => {
    const jas = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i]!, 0)
    for (let f = 1; f <= POSLEDNA; f++) {
      expect(farba(f, false)).toMatch(/^#[0-9a-f]{6}$/)
      expect((jas(farba(f, true)) + 0.05) / (jas('#191630') + 0.05), `v noci ${f}`).toBeGreaterThan(3)
    }
    expect(new Set(Array.from({ length: 36 }, (_, i) => farba(i + 1, false))).size).toBe(36)
  })
  it('prevod a dúha dookola', () => {
    expect([hex(1, 0, 0), hex(0, 0, 0)]).toEqual(['#ffffff', '#000000'])
    expect(duha(2.25, false)).toBe(duha(0.25, false))
  })
})

describe('omaľovánky', () => {
  it('je ich aspoň osem, vždy rovnaké, celé na papieri a spolu s plôškami pod 110', () => {
    expect(ID_MANDAL.length).toBeGreaterThanOrEqual(8)
    for (const id of ID_MANDAL) {
      const m = mandala(id)
      expect(m.plosky.length, id).toBe(m.kruhy.reduce((s, k) => s + k.pocet, 0))
      expect(m.plosky.length, id).toBeLessThan(110)
      for (const p of m.plosky) for (const [x, y] of p.obrys) expect(Math.hypot(x, y), id).toBeLessThan(vzory.PAPIER)
    }
  })

  /** Koľko z plôšky naozaj vidno, po štvorčekoch 10 × 10. */
  const vidno = (id: vzory.IdMandaly) => {
    const m = mandala(id)
    const v = m.plosky.map(() => ({ kusov: 0, x: [Infinity, -Infinity], y: [Infinity, -Infinity] }))
    for (let x = -1000; x <= 1000; x += 20) for (let y = -1000; y <= 1000; y += 20) {
      const i = podPrstom(m, x, y)
      if (i === undefined) continue
      const o = v[i]!
      const { uhol } = m.plosky[i]!
      // Rozmer v osi plôšky, nie obrazovky.
      const [a, b] = [x * Math.cos(-uhol) - y * Math.sin(-uhol), x * Math.sin(-uhol) + y * Math.cos(-uhol)]
      o.kusov++
      o.x = [Math.min(o.x[0]!, a), Math.max(o.x[1]!, a)]
      o.y = [Math.min(o.y[0]!, b), Math.max(o.y[1]!, b)]
    }
    return { m, v }
  }
  it('na najužšom telefóne (papier 304 bodov) sa každá samostatná plôška dá trafiť prstom', () => {
    const bod = 304 / (2 * vzory.PAPIER)
    let [velkych, vsetkych] = [0, 0]
    for (const id of ID_MANDAL) {
      const { m, v } = vidno(id)
      for (const [i, p] of m.plosky.entries()) {
        const o = v[i]!
        const k = m.kruhy[p.kruh]!
        expect(o.kusov, `${id} ${p.kruh}/${p.vKruhu} nie je zakrytá`).toBeGreaterThan(0)
        if (k.drobne) continue
        const [sirka, vyska] = [(o.x[1]! - o.x[0]! + 20) * bod, (o.y[1]! - o.y[0]! + 20) * bod]
        expect(Math.sqrt(o.kusov * 400) * bod, `${id} kruh ${p.kruh}`).toBeGreaterThan(22)
        vsetkych++
        if (Math.max(sirka, vyska) >= 44 && Math.min(sirka, vyska) >= 30) velkych++
      }
    }
    expect(velkych / vsetkych, `${velkych} z ${vsetkych}`).toBeGreaterThan(0.6)
  }, 60_000)
  it('pod prstom je to, čo leží navrchu; mimo papiera nič', () => {
    const m = mandala('ruza')
    expect(podPrstom(m, 0, 0)).toBe(m.plosky.length - 1)
    expect(podPrstom(m, 1030, 1030)).toBeUndefined()
    const g = mandala('srdiecka').plosky.find((p) => p.kruh === 1)!
    expect(podPrstom(mandala('srdiecka'), g.stred[0] + 60, g.stred[1])).toBe(mandala('srdiecka').plosky.indexOf(g))
  })
  it('vyfarbí jednu, celý kruh a drobné vždy spolu', () => {
    const m = mandala('lekno')
    const [lupen, drobna] = [1, m.kruhy[3]!.prva]
    expect(vyfarbi(m, prazdne(m), lupen, 5, false).filter(Boolean)).toHaveLength(1)
    expect(vyfarbi(m, prazdne(m), lupen, 5, true).filter(Boolean)).toHaveLength(12)
    expect(vyfarbi(m, prazdne(m), drobna + 2, 5, false).filter(Boolean)).toHaveLength(12)
    const v = vyfarbi(m, prazdne(m), lupen, 5, false)
    expect(vyfarbi(m, v, lupen, 5, false)).toBe(v)
  })
  it('dúha dá kruhu rôzne odtiene, ďalšie ťuknutie ich posunie a čísla ostanú platné', () => {
    const m = mandala('lekno')
    let v = vyfarbi(m, prazdne(m), 4, DUHA, true)
    const prve = rovnake(m, 4).map((i) => v[i]!)
    expect(new Set(prve).size).toBe(12)
    for (let i = 0; i < 9; i++) {
      const dalej = vyfarbi(m, v, 4, DUHA, true)
      expect(dalej).not.toEqual(v)
      v = dalej
      for (const j of rovnake(m, 4)) expect(v[j]! >= DUHA && v[j]! <= POSLEDNA).toBe(true)
    }
  })
  it('každá mandala sa dá vyfarbiť celá', () => {
    for (const id of ID_MANDAL) {
      const m = mandala(id)
      const v = m.kruhy.reduce((x, k) => vyfarbi(m, x, k.prva, 7, true), prazdne(m))
      expect(hotova(v), id).toBe(true)
    }
  })
  it('šípkami sa dá dostať na každý kruh a po kruhu dookola', () => {
    for (const id of ID_MANDAL) {
      const m = mandala(id)
      const kruhy = new Set<number>()
      let i = 0
      for (let n = 0; n < m.kruhy.length; n++) kruhy.add(m.plosky[(i = susedna(m, i, 'hore'))]!.kruh)
      expect(kruhy.size, id).toBe(m.kruhy.length)
    }
    const m = mandala('ruza')
    expect(susedna(m, susedna(m, 5, 'vpravo'), 'vlavo')).toBe(5)
    expect(susedna(m, 1, 'vlavo')).toBe(10)
  })
  it('uložené farby: čo nesedí, sa zahodí a ostatné ostane', () => {
    const v = prazdne(mandala('ruza')).map((_, i) => (i % POSLEDNA) + 1)
    const r = vzory.rozbal(JSON.parse(JSON.stringify({ n: { ...vzory.ZACIATOK, vsetky: true }, v: { ruza: v, pav: [1, 2], lekno: 'x', ina: [1] }, o: 'ruza' })))
    expect(r).toEqual({ nastavenie: { ...vzory.ZACIATOK, vsetky: true }, vyplne: { ruza: v }, otvorena: 'ruza' })
    for (const x of [null, 3, [], { v: 1, o: 5, n: null }]) expect(vzory.rozbal(x)).toEqual({ nastavenie: vzory.ZACIATOK, vyplne: {}, otvorena: undefined })
  })
})
