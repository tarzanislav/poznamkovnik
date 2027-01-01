// SPDX-License-Identifier: MPL-2.0
import { describe, expect, it } from 'vitest'
import { type Izba, IZBY, krokSpat, krokZnova, type Kus, najblizsie, NAJVIAC, novyKus, opora, otocKus, plochy, podBodom, podorys, posun, precitaj, prekaza, premiestni, pridaj, skupina, vIzbe, VELKOSTI, zacni, zapamataj, zapis, zmaz, zmenVelkost, zmesti } from '../src/moduly/hry/izba/logika'
import { naX, naY, zObrazu } from '../src/moduly/hry/izba/pohlad'
import { prazdna, UKAZKY } from '../src/moduly/hry/izba/ukazky'
import { FARBY, ID_VECI, SKUPINY, VECI, vSkupine } from '../src/moduly/hry/izba/veci'

const s = (i: Izba, ...kusy: readonly Partial<Kus>[]): Izba => ({ ...i, kusy: [...i.kusy, ...kusy.map((k) => ({ ...novyKus(k.id!), ...k }))] })
const P = prazdna('stredna')

describe('Návrh izby', () => {
  it('kódy vecí a farieb sú jedinečné, každá skupina má z čoho vyberať', () => {
    expect(ID_VECI.length).toBeGreaterThanOrEqual(45)
    expect(new Set(ID_VECI.map((i) => VECI[i].k)).size).toBe(ID_VECI.length)
    expect(new Set(Object.values(FARBY).map((f) => f.k)).size).toBe(Object.keys(FARBY).length)
    for (const g of SKUPINY) expect(vSkupine(g).length, g).toBeGreaterThanOrEqual(5)
    for (const i of ID_VECI) {
      expect(new Set(VECI[i].f).size, i).toBe(VECI[i].f.length)
      // Kvádre aj plochy sú vo vnútri rozmeru.
      for (const [a, b, c, d] of [...(VECI[i].t ?? []), ...(VECI[i].p ?? [])]) expect(a >= 0 && b <= VECI[i].r[0] && c >= 0 && d <= VECI[i].r[1] && a < b && c < d, i).toBe(true)
    }
  })
  it('na každú plochu sa dá naozaj niečo postaviť', () => {
    for (const id of ID_VECI) {
      const i = s(P, { id, a: 100, b: 100, ...(VECI[id].kde === 'stena' && { b: 0 }) })
      if (VECI[id].kde === 'stena') continue
      for (const p of plochy(i.kusy[0]!)) {
        const k = { ...novyKus('sukulent'), a: Math.round((p[0] + p[1]) / 10) * 5 - 10, b: Math.round((p[2] + p[3]) / 10) * 5 - 10, z: p[4] }
        expect(zmesti(i, k), id).toBe(true)
      }
    }
  })
  it('ukážky sú platné a prežijú zápis', () => {
    for (const i of IZBY) {
      const u = UKAZKY[i]
      u.kusy.forEach((k, j) => {
        const meno = `${i}: ${k.id} ${k.a},${k.b},${k.z}`
        expect(vIzbe(u.velkost, k), meno).toBe(true)
        u.kusy.forEach((q, l) => l < j && expect(prekaza(k, q), `${meno} × ${q.id}`).toBe(false))
        if (VECI[k.id].kde === 'male') expect(opora(u.kusy, k), meno).toBeDefined()
      })
      expect(precitaj(zapis(u)), i).toEqual(u)
    }
  })
  it('nič sa neprekrýva, stolička sa pod stôl zmestí len sedadlom', () => {
    const i = s(P, { id: 'stol', a: 100, b: 100 })
    expect(zmesti(i, { ...novyKus('kreslo'), a: 200, b: 150 })).toBe(false)
    expect(zmesti(i, { ...novyKus('kreslo'), a: 220, b: 100 })).toBe(true)
    // Operadlo je vzadu, stolička stojí pred stolom otočená k nemu.
    expect(zmesti(i, { ...novyKus('stolicka'), r: 2, a: 140, b: 150 })).toBe(true)
    expect(zmesti(i, { ...novyKus('stolicka'), r: 0, a: 140, b: 150 })).toBe(false)
    // Koberec ide pod všetko, ale nie na iný koberec.
    const k = s(i, { id: 'velky', a: 80, b: 80 })
    expect(zmesti(i, k.kusy[1]!)).toBe(true)
    expect(zmesti(k, { ...novyKus('kruhovy'), a: 100, b: 100 })).toBe(false)
  })
  it('vysoká skriňa nezakryje obraz a polica sa nezavesí do skrine', () => {
    const i = s(P, { id: 'obraz', a: 100, z: 140 })
    expect(zmesti(i, { ...novyKus('skrina'), a: 100 })).toBe(false)
    expect(zmesti(i, { ...novyKus('komoda'), a: 100 })).toBe(true)
  })
  it('malá vec potrebuje plochu pod sebou a ide s nábytkom', () => {
    const i = s(P, { id: 'stol', a: 100, b: 100 }, { id: 'caj', a: 140, b: 130, z: 75 })
    expect(zmesti(P, i.kusy[1]!)).toBe(false)
    expect(opora(i.kusy, i.kusy[1]!)).toBe(0)
    const n = premiestni(i, 0, { ...i.kusy[0]!, a: 200, b: 200 })!
    expect([n.kusy[1]!.a, n.kusy[1]!.b, n.kusy[1]!.z]).toEqual([240, 230, 75])
    expect(skupina(i.kusy, 0).size).toBe(2)
    expect(zmaz(i, 0).kusy).toHaveLength(0)
    expect(zmaz(i, 1).kusy).toHaveLength(1)
  })
  it('štyri otočenia vrátia kus aj veci na ňom na pôvodné miesto', () => {
    let i = s(P, { id: 'pisaci', a: 100, b: 100 }, { id: 'stolova', a: 105, b: 115, z: 75 })
    const zaciatok = i
    for (let k = 1; k < 5; k++) {
      i = otocKus(i, 0)!
      expect(i.kusy[0]!.r).toBe(k % 4)
      expect(podorys(i.kusy[0]!)).toEqual(k % 2 ? [60, 120] : [120, 60])
      expect(opora(i.kusy, i.kusy[1]!), String(k)).toBe(0)
    }
    expect(i).toEqual(zaciatok)
  })
  it('vec na stene prejde otočením na druhú stenu, šípkou aj za roh', () => {
    const i = s(P, { id: 'okno', a: 20, z: 90 })
    const o = otocKus(i, 0)!
    expect([o.kusy[0]!.r, o.kusy[0]!.a, o.kusy[0]!.z]).toEqual([1, 0, 90])
    const roh = posun(s(P, { id: 'okno', a: 0, z: 90 }), 0, -1, 0)!
    expect(roh.kusy[0]!.r).toBe(1)
    expect(posun(s(P, { id: 'dvere', a: 0 }), 0, 0, -1)).toBeUndefined()
  })
  it('každá vec sa dá pridať ťuknutím do prázdnej aj do zariadenej izby', () => {
    for (const id of ID_VECI) {
      const n = pridaj(P, id)
      expect(n, id).toBeDefined()
      expect(zmesti({ ...n!, kusy: [] }, n!.kusy[0]!), id).toBe(true)
    }
    let plna: Izba = UKAZKY.obyvacka
    for (let k = 0; k < 60; k++) plna = pridaj(plna, ID_VECI[(k * 7) % ID_VECI.length]!) ?? plna
    expect(plna.kusy.length).toBeLessThanOrEqual(NAJVIAC)
    expect(precitaj(zapis(plna))).toEqual(plna)
  })
  it('pridaná lopta nezmizne pod stolom', () => {
    const i = s(P, { id: 'stol', a: 140, b: 160 })
    const k = pridaj(i, 'lopta')!.kusy[1]!
    expect(k.a >= 260 || k.a + 30 <= 140 || k.b >= 240 || k.b + 30 <= 160).toBe(true)
  })
  it('prst nájde zem, stôl aj stenu', () => {
    const i = s(P, { id: 'stol', a: 100, b: 100 })
    for (const [a, b, z] of [[123, 77, 0], [310, 20, 75]] as const) {
      const [p, q] = zObrazu(naX(a, b), naY(a, b, z), z)
      expect([Math.round(p), Math.round(q)]).toEqual([a, b])
    }
    const caj = novyKus('caj')
    expect(podBodom(i, caj, naX(160, 140), naY(160, 140, 75), new Set()).kus.z).toBe(75)
    expect(podBodom(i, caj, naX(300, 300), naY(300, 300, 0), new Set()).kus.z).toBe(0)
    const o = podBodom(i, novyKus('obraz'), naX(0, 200), naY(0, 200, 120), new Set()).kus
    expect([o.r, o.a, o.b, o.z]).toEqual([1, 0, 160, 120])
  })
  it('obsadené miesto uhne na najbližšie voľné', () => {
    const i = s(P, { id: 'kreslo', a: 100, b: 100 }, { id: 'puf', a: 300, b: 300 })
    const n = najblizsie(i, 1, { ...i.kusy[1]!, a: 160, b: 100 })!
    expect([n.kusy[1]!.a, n.kusy[1]!.b]).toEqual([180, 100])
    expect(najblizsie(i, 1, { ...i.kusy[1]!, a: 120, b: 120 }, 10)).toBeUndefined()
  })
  it('zmena veľkosti nič nenechá trčať a čo sa zmestí, ostane', () => {
    for (const i of IZBY) for (const v of Object.keys(VELKOSTI) as (keyof typeof VELKOSTI)[]) {
      const { izba, vypadlo } = zmenVelkost(UKAZKY[i], v)
      expect(izba.kusy.length + vypadlo).toBe(UKAZKY[i].kusy.length)
      expect(precitaj(zapis(izba))!.kusy).toHaveLength(izba.kusy.length)
      if (VELKOSTI[v].a * VELKOSTI[v].b >= VELKOSTI[UKAZKY[i].velkost].a * VELKOSTI[UKAZKY[i].velkost].b) expect(vypadlo, `${i} ${v}`).toBe(0)
    }
  })
  it('poškodené uloženie sa nečíta, cudzí kus sa vynechá', () => {
    for (const x of [null, 5, '', 'abc', '1;x;hk;d;', '2;s;hk;d;', '1;s;hk;d', {}]) expect(precitaj(x)).toBeUndefined()
    expect(precitaj('1;s;hk;d;')!.kusy).toEqual([])
    expect(precitaj('1;s;hk;d;xx0d00.0.0,sc0m00.0.0,sc0m01.1.0,sa9h00.0.0,sb0h0zz.zz.0')!.kusy.map((k) => k.id)).toEqual(['pohovka'])
  })
  it('história ide späť aj dopredu', () => {
    let h = zacni(P)
    h = zapamataj(h, pridaj(P, 'kreslo')!)
    h = zapamataj(h, pridaj(h.teraz, 'puf')!)
    expect(krokSpat(krokSpat(h)).teraz).toBe(P)
    expect(krokZnova(krokSpat(h)).teraz).toBe(h.teraz)
    expect(krokSpat(zacni(P)).teraz).toBe(P)
  })
})
