// SPDX-License-Identifier: MPL-2.0
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { nahodaZo } from '../src/moduly/hry/nahoda'
import { DRUHY } from '../src/moduly/hry/ornitolog/druhy'
import { dlzkaHlasu, HLASY, ID_HLASOV, vyska } from '../src/moduly/hry/ornitolog/hlasy'
import { bidla } from '../src/moduly/hry/ornitolog/krajina'
import { jeOstre, krok, moznosti, pasuje, rozostrenie, rozsad, velkostVKrajine, vyhlad } from '../src/moduly/hry/ornitolog/scena'
import { zahusti } from '../src/moduly/hry/ornitolog/stetec'
import { domov, ktoJeTu, NOHY_ULOHY, OBDOBIA, obdobieDna, type ObsahOrnitologa, PROSTREDIA, ULOHY, VTAKY, vtakId, ZOBAKY_ULOHY } from '../src/moduly/hry/ornitolog/vtaky'
import { JAZYKY } from '../src/texty/jazyky'

const obsah = (j: string): ObsahOrnitologa => JSON.parse(readFileSync(join(import.meta.dirname, `../../obsah/objavy/obj-ornitolog-${j}.json`), 'utf8')) as ObsahOrnitologa
/** Telefón nastojato, naležato a počítač v jednotkách krajiny (plocha 360 000). */
const ROZMERY = [[344, 440], [304, 360], [470, 240], [1000, 560]].map(([w, h]) => { const u = Math.sqrt(w! * h!) / 600; return [w! / u, h! / u] as const })

describe('druhy', () => {
  it('dvadsaťštyri druhov, každý má kresbu, text v piatich jazykoch a latinské meno', () => {
    expect(VTAKY).toHaveLength(24)
    expect(Object.keys(DRUHY).sort()).toEqual(VTAKY.map((v) => v.id).sort())
    expect(new Set(VTAKY.map((v) => v.latin)).size).toBe(24)
    for (const v of VTAKY) expect(v.latin).toMatch(/^[A-Z][a-z]+ [a-z]+$/)
    for (const j of JAZYKY) {
      const o = obsah(j)
      expect(Object.keys(o.vtaky).sort(), j).toEqual(VTAKY.map((v) => v.id).sort())
      expect(new Set(Object.values(o.vtaky).map((v) => v.nazov)).size, j).toBe(24)
      expect(Object.keys(o.hlasy).sort(), j).toEqual([...ID_HLASOV].sort())
      expect(o.kviz, j).toHaveLength(12)
      // Najviac dve krátke vety naraz (0031).
      for (const v of Object.values(o.vtaky)) expect(v.pravda.length, `${j} ${v.nazov}`).toBeLessThan(130)
    }
  })
  it('sťahovaví vtáci v zime nie sú a v každom prostredí je v každom období koho hľadať', () => {
    for (const id of ['bocian', 'lastovicka', 'kukucka'] as const) expect(vtakId(id)!.kedy).toEqual(['jar', 'leto'])
    expect(ktoJeTu('pole', 'zima').map((v) => v.id)).not.toContain('skovranok')
    for (const p of PROSTREDIA) for (const o of OBDOBIA) expect(ktoJeTu(p, o).length, `${p} ${o}`).toBeGreaterThanOrEqual(4)
    for (const p of PROSTREDIA) expect(VTAKY.some((v) => domov(v) === p), p).toBe(true)
  })
  it('obdobie podľa dátumu', () => {
    expect([0, 1, 2, 4, 5, 7, 8, 10, 11].map((m) => obdobieDna(new Date(2027, m, 15)))).toEqual(['zima', 'zima', 'jar', 'jar', 'leto', 'leto', 'jesen', 'jesen', 'zima'])
  })
})

describe('krajina a pohyb', () => {
  it('v každej veľkosti obrazovky sa nájde miesto pre každého vtáka a bidlá sú v obraze', () => {
    for (const [w, h] of ROZMERY) for (const p of PROSTREDIA) {
      const b = bidla(p, w, h)
      for (const q of b) {
        expect(q.x, p).toBeGreaterThan(0)
        expect(q.x, p).toBeLessThan(w)
        expect(q.y, p).toBeGreaterThan(0)
        expect(q.y, p).toBeLessThan(h)
      }
      for (const v of VTAKY) if (v.kde.some(([x]) => x === p)) expect(b.some((q) => pasuje(v, p, q)), `${v.id} ${p}`).toBe(true)
    }
  })
  it('každý druh je tu raz, na vlastnom mieste, a neznámi prídu prví', () => {
    const [w, h] = ROZMERY[0]!
    const b = bidla('zahrada', w, h)
    for (let i = 0; i < 20; i++) {
      const z = rozsad('zahrada', 'jar', b, 6, (id) => id !== 'straka', nahodaZo(i))
      expect(z[0]!.v.id).toBe('straka')
      expect(new Set(z.map((x) => x.v.id)).size).toBe(z.length)
      expect(new Set(z.map((x) => x.miesto)).size).toBe(z.length)
    }
  })
  it('minútu sa hýbu a nikto nezmizne z obrazu; pozorovaný neodletí', () => {
    for (const [w, h] of ROZMERY) for (const p of PROSTREDIA) {
      const n = nahodaZo(w | 0)
      const b = bidla(p, w, h)
      const z = rozsad(p, 'leto', b, 6, () => false, n)
      let letelo = false
      for (let t = 0; t < 1200; t++) for (const x of z) {
        krok(x, z, b, p, 0.05, x === z[0], n)
        if (x === z[0]) expect(x.cinnost).not.toBe('let')
        letelo ||= x.cinnost === 'let'
        expect(Number.isFinite(x.x + x.y + x.hlava)).toBe(true)
        expect(x.x, `${p} ${x.v.id}`).toBeGreaterThan(-10)
        expect(x.x, `${p} ${x.v.id}`).toBeLessThan(w + 10)
        expect(x.y, `${p} ${x.v.id}`).toBeGreaterThan(-50)
        expect(x.y, `${p} ${x.v.id}`).toBeLessThan(h)
      }
      if (p === 'zahrada') expect(letelo).toBe(true)
    }
  })
  it('zaostrenie: ostro je len v správnej vzdialenosti a každý vták sa dá zaostriť', () => {
    expect(rozostrenie(0.5, 0.5)).toBe(0)
    expect(jeOstre(0.5, 0.56)).toBe(true)
    expect(jeOstre(0.5, 0.7)).toBe(false)
    for (const p of PROSTREDIA) for (const b of bidla(p, 500, 720)) expect(b.dialka > 0.05 && b.dialka < 1, p).toBe(true)
  })
  it('výhľad nájde najbližšieho vtáka a ponúkne tri rôzne mená aj so správnym', () => {
    const n = nahodaZo(3)
    const z = rozsad('hory', 'zima', bidla('hory', 500, 720), 4, () => false, n)
    expect(vyhlad(z, z[1]!.x, z[1]!.y - 20, 60)).toBe(z[1])
    expect(vyhlad(z, -500, -500, 60)).toBeUndefined()
    for (const p of PROSTREDIA) for (const o of OBDOBIA) for (const v of ktoJeTu(p, o)) {
      const m = moznosti(v.id, p, o, n)
      expect(new Set(m).size).toBe(3)
      expect(m).toContain(v.id)
    }
  })
  it('väčší vták je v krajine väčší, ale vrabec nezmizne', () => {
    const [vrabec, labut] = [velkostVKrajine(vtakId('vrabec')!), velkostVKrajine(vtakId('labut')!)]
    expect(labut).toBeGreaterThan(vrabec * 2)
    expect(labut).toBeLessThan(vrabec * 3)
  })
  it('hladká krivka tela prejde všetkými gulami', () => {
    const g = zahusti([[0, 0, 5], [10, 0, 7], [20, 5, 3]], 4)
    expect(g).toHaveLength(9)
    expect(g[4]).toEqual([10, 0, 7])
  })
})

describe('hlasy', () => {
  it('majú rozumnú dĺžku a výšku, ktorú človek počuje aj vidí', () => {
    expect(ID_HLASOV).toHaveLength(12)
    for (const id of ID_HLASOV) {
      expect(dlzkaHlasu(id), id).toBeGreaterThan(1.4)
      expect(dlzkaHlasu(id), id).toBeLessThan(4.6)
      for (const t of HLASY[id]) for (const f of t.f) expect(f >= 200 && f <= 7000, `${id} ${f}`).toBe(true)
    }
    expect(vyska(200)).toBe(0)
    expect(vyska(7000)).toBe(1)
  })
  it('kukučka má druhý tón nižší, sýkorka ide z vysokého na nižší, výr je najhlbší', () => {
    const k = HLASY.kukucka
    expect(k[1]!.f[0]!).toBeLessThan(k[0]!.f[0]!)
    expect(HLASY.sykorka[2]!.f[0]!).toBeLessThan(HLASY.sykorka[0]!.f[0]!)
    const najnizsi = (id: (typeof ID_HLASOV)[number]) => Math.min(...HLASY[id].flatMap((t) => t.f))
    for (const id of ID_HLASOV) if (id !== 'vyr' && id !== 'kacica') expect(najnizsi('vyr'), id).toBeLessThan(najnizsi(id))
  })
})

describe('vták na mieru', () => {
  it('každá úloha má svoj zobák, nohy a texty; žiadna časť nesedí na dve úlohy', () => {
    expect(ULOHY.map((u) => u.zobak).sort()).toEqual([...ZOBAKY_ULOHY].sort())
    expect(ULOHY.map((u) => u.nohy).sort()).toEqual([...NOHY_ULOHY].sort())
    for (const j of JAZYKY) for (const u of ULOHY) expect(obsah(j).ulohy[u.id]?.zadanie, `${j} ${u.id}`).toBeTruthy()
  })
  it('skutočný vták má naozaj také nohy, aké úloha chce', () => {
    for (const u of ULOHY) expect(DRUHY[u.id].nohy.at(-1)!.t, u.id).toBe(u.nohy)
  })
})
