// SPDX-License-Identifier: MPL-2.0
import { describe, expect, it } from 'vitest'
import { KVETY, MENA_KVETOV, MENA_VETVICIEK, VETVICKY } from '../src/moduly/hry/pohladnice/kvety'
import {
  ATRAMENTY, doKruhu, farbaPisma, FARBY_PAPIERA, type Karta, MENA_ATRAMENTOV, NAJVIAC_BODOV, NAJVIAC_KARIET, NAJVIAC_ZNAKOV, naMedze, otocPapier, PAPIER, PAPIERE, PISMO, PRILEZITOSTI, rozbalKarty,
  rozbalNalepky, rozloz, sirka, STITKY, umiestni, upracNalepky, type Vec, vrstva, volneMiesto, vyrez, vyska, zarad, zbalKarty, zmaz,
} from '../src/moduly/hry/pohladnice/logika'
import { MENA_NALEPIEK, NALEPKY, SKUPINY, vSkupine } from '../src/moduly/hry/pohladnice/nalepky'
import { poradiePrilezitosti, PREDLOHY, zPredlohy } from '../src/moduly/hry/pohladnice/predlohy'
import { farbaKusa, HUSTOTY, kytica, LADENIA, odStredu, type Rastlina, STRED, veniec } from '../src/moduly/hry/pohladnice/skladba'
import { jas, kontrast, obal, SRDCE, ton } from '../src/moduly/hry/pohladnice/stetec'
import { cs } from '../src/texty/hry/cs'
import { de } from '../src/texty/hry/de'
import { en } from '../src/texty/hry/en'
import { ru } from '../src/texty/hry/ru'
import { sk } from '../src/texty/hry/sk'

const JAZYKY = { sk, cs, en, de, ru }
/** Písmeno má v priemere niečo nad polovicu výšky; na pravidlá zalomenia to stačí. */
const meraj = (t: string, v: number) => t.length * v * 0.56
const vsetky = (j: keyof typeof JAZYKY): readonly Karta[] => PRILEZITOSTI.flatMap((p) => PREDLOHY[p].map((_, i) => zPredlohy(p, i, JAZYKY[j].pohladnice.priania[p], `${p}${i}`, 1)))
const text = (z: Partial<Vec> = {}): Vec => ({ ...PISMO, d: 't', x: 500, y: 500, v: 80, u: 0, zr: false, t: 'Ahoj', p: 'listok', pf: 'biela', ...z }) as Vec
const karta = (veci: readonly Vec[]): Karta => ({ id: 'a', cas: 5, pre: 'jar', naSirku: false, p: PAPIER, veci })

describe('Pohľadnice: uloženie', () => {
  it('každá predloha sa uloží a prečíta rovnaká', () => {
    for (const k of vsetky('sk')) expect(rozbalKarty(JSON.parse(JSON.stringify(zbalKarty([k]))))).toEqual([k])
  })
  it('poškodené uloženie nezhodí aktivitu a dobré veci zachráni', () => {
    for (const x of [null, 5, 'abc', [], {}, { karty: 3 }, { karty: [null, 4, { id: 7 }, { id: 'a' }, { id: 'b', veci: 'x' }] }]) expect(rozbalKarty(x)).toEqual([])
    const [k] = rozbalKarty({ karty: [{ id: 'a', p: { f: 'neviem', v: 4 }, pre: 'x', veci: [null, { d: 'n', i: 'neznama' }, { d: 'x' }, { d: 't', t: '   ' }, { d: 'n', i: 'macka', x: NaN, y: 99999, v: -4, u: 'x', f: 300 }, { d: 'e', druhy: ['ruza', 'nic'], zarodok: 1e99, t: 'x'.repeat(999) }, { d: 'k', druhy: [] }] }] })
    expect(k).toMatchObject({ pre: 'prazdna', naSirku: false, p: PAPIER })
    expect(k!.veci.map((v) => v.d)).toEqual(['n', 'e', 'k'])
    for (const v of k!.veci) {
      expect(v.x >= 0 && v.x <= sirka(k!) && v.y >= 0 && v.y <= vyska(k!)).toBe(true)
      expect(naMedze(v.d, v.v)).toBe(v.v)
    }
    expect(k!.veci[1]).toMatchObject({ druhy: ['ruza'] })
    expect((k!.veci[1] as { t: string }).t).toHaveLength(NAJVIAC_ZNAKOV)
    expect((k!.veci[2] as { druhy: readonly string[] }).druhy.length).toBeGreaterThan(0)
  })
  it('zmenená pohľadnica ide navrch a viac ako dvanásť ich nie je', () => {
    let v: readonly Karta[] = []
    for (let i = 0; i < 20; i++) v = zarad(v, { ...karta([]), id: String(i) })
    expect(v).toHaveLength(NAJVIAC_KARIET)
    expect(v[0]!.id).toBe('19')
    expect(zarad(v, { ...v[5]!, cas: 9 }).map((k) => k.id)).toEqual(['14', '19', '18', '17', '16', '15', '13', '12', '11', '10', '9', '8'])
    expect(rozbalKarty({ karty: [v[0], v[0]] })).toHaveLength(1)
  })
})

describe('Pohľadnice: predlohy', () => {
  it('každá príležitosť má aspoň dve a v každom jazyku má na ne prianie', () => {
    for (const p of PRILEZITOSTI) expect(PREDLOHY[p].length, p).toBeGreaterThanOrEqual(2)
    for (const j of Object.keys(JAZYKY) as (keyof typeof JAZYKY)[])
      for (const k of vsetky(j)) {
        if (k.pre !== 'prazdna') expect(k.veci.length, k.id).toBeGreaterThan(1)
        for (const v of k.veci) if (v.d === 't' || v.d === 'e') expect(v.t.trim(), `${j} ${k.id}`).not.toBe('')
      }
  })
  it('používajú aj papier na výšku, aj na šírku', () => {
    expect(new Set(vsetky('sk').map((k) => k.naSirku)).size).toBe(2)
  })
  it('text má vždy nepriehľadný podklad: štítok, alebo biely stred venca', () => {
    for (const k of vsetky('sk')) for (const v of k.veci) if ('t' in v && v.t) expect(v.d === 'e' || (v.d === 't' && STITKY.includes(v.p)), k.id).toBe(true)
    // Ani cudzí zápis bez podkladu ho nedostane holý.
    expect(rozbalKarty({ karty: [{ id: 'a', veci: [{ d: 't', t: 'x', p: 'ziadny' }] }] })[0]!.veci[0]).toMatchObject({ p: 'listok' })
    expect(rozbalKarty({ karty: [{ id: 'a', veci: [{ d: 'k', t: 'x', druhy: ['ruza'] }] }] })[0]!.veci[0]!.d).toBe('k')
  })
  it('sviatok, ktorý sa blíži, je prvý a prázdna posledná', () => {
    const prva = (m: number, d: number, r = 2027) => poradiePrilezitosti(new Date(r, m - 1, d))[0]
    expect(prva(1, 1)).toBe('novyrok')
    expect(prva(12, 10)).toBe('vianoce')
    expect(prva(12, 28)).toBe('novyrok')
    // Veľká noc 2027 je 28. marca, 2028 16. apríla.
    expect(prva(3, 20)).toBe('velkanoc')
    expect(prva(4, 10, 2028)).toBe('velkanoc')
    expect(prva(5, 9)).toBe('mama')
    expect(prva(6, 15)).toBe('otec')
    expect(prva(8, 1)).toBe('narodeniny')
    for (let m = 1; m < 13; m++) {
      const p = poradiePrilezitosti(new Date(2027, m - 1, 15))
      expect([...p].sort()).toEqual([...PRILEZITOSTI].sort())
      expect(p.at(-1)).toBe('prazdna')
    }
  })
})

describe('Pohľadnice: kytica a veniec', () => {
  const sady: readonly (readonly Rastlina[])[] = [['ruza', 'pivonka', 'margareta', 'eukalypt', 'zavoj'], ['tulipan', 'narcis', 'bahniatka', 'jarny'], ['cecina', 'cezmina'], ['slnecnica'], ['paprad'], [...MENA_KVETOV, ...MENA_VETVICIEK]]
  it('veniec nezasahuje do voľného stredu ani za okraj', () => {
    for (const druhy of sady)
      for (const h of HUSTOTY)
        for (let z = 0; z < 60; z++) {
          const v = veniec(z * 7919, druhy, h)
          expect(v.length).toBeGreaterThan(2)
          for (const k of v) {
            expect(odStredu(k), `${druhy.join()} ${h} ${z} ${k.druh}`).toBeGreaterThanOrEqual(STRED - 0.5)
            expect(Math.max(Math.abs(k.x), Math.abs(k.y)) - k.r, k.druh).toBeLessThan(100)
            if (k.druh in KVETY) expect(Math.hypot(k.x, k.y) + k.r).toBeLessThanOrEqual(101)
          }
        }
  })
  it('kytica má kvety nad uzlom a zmestí sa', () => {
    for (const druhy of sady)
      for (let z = 0; z < 60; z++) {
        const { vzadu, kvety, vpredu } = kytica(z * 104729, druhy, HUSTOTY[z % 3]!)
        expect(vzadu.length + kvety.length + vpredu.length).toBeGreaterThan(3)
        for (const k of kvety) expect(k.y + k.r * 0.7).toBeLessThan(40)
        for (const k of [...vzadu, ...kvety, ...vpredu]) expect(Math.hypot(k.x, k.y)).toBeLessThan(108)
      }
  })
  it('rovnaký zárodok dá rovnakú skladbu, iný inú', () => {
    const d = sady[0]!
    expect(veniec(5, d, 1)).toEqual(veniec(5, d, 1))
    expect(kytica(5, d, 1)).toEqual(kytica(5, d, 1))
    expect(new Set(Array.from({ length: 30 }, (_, i) => JSON.stringify(veniec(i, d, 1)))).size).toBe(30)
  })
  it('každá rastlina má v každom ladení farbu', () => {
    for (const d of [...MENA_KVETOV, ...MENA_VETVICIEK]) for (const l of LADENIA) for (let f = 0; f < 4; f++) expect(farbaKusa(d, f, l)).toMatch(/^#[0-9a-f]{6}$/)
  })
})

describe('Pohľadnice: veci a vrstvy', () => {
  it('poradie vrstiev sa mení po jednej a na kraji sa zastaví', () => {
    const k = karta(['a', 'b', 'c'].map((t) => text({ t } as Partial<Vec>)))
    const mena = (x: Karta) => x.veci.map((v) => (v as { t: string }).t).join('')
    const [k1, i1] = vrstva(k, 0, 1)
    expect([mena(k1), i1]).toEqual(['bac', 1])
    const [k2, i2] = vrstva(k1, 1, 1)
    expect([mena(k2), i2]).toEqual(['bca', 2])
    expect(vrstva(k2, 2, 1)).toEqual([k2, 2])
    expect(vrstva(k, 0, -1)).toEqual([k, 0])
    expect(mena(zmaz(k, 1))).toBe('ac')
  })
  it('vec sa nedostane za papier, otočenie je v jednom kruhu', () => {
    const k = karta([])
    expect(umiestni(text(), k, { x: -50, y: 5000, v: 1e6, u: 725 })).toMatchObject({ x: 0, y: 1400, v: 190, u: 5 })
    expect(umiestni(text(), k, { u: -190 }).u).toBe(170)
  })
  it('otočený papier nechá veci na svojich miestach', () => {
    const k = vsetky('sk')[0]!
    const o = otocPapier(k)
    expect([sirka(o), vyska(o)]).toEqual([1400, 1000])
    for (const [i, v] of o.veci.entries()) expect(v.x / 1400).toBeCloseTo(k.veci[i]!.x / 1000, 2)
  })
  it('nová vec ide na voľné miesto na papieri', () => {
    const k = karta([])
    expect(volneMiesto(k, 125, 125, [])).toEqual([500, 700])
    const [x, y] = volneMiesto(k, 125, 125, [[500, 700, 300, 100, 6]])
    expect(Math.abs(y - 700)).toBeGreaterThanOrEqual(200)
    expect(x >= 125 && x <= 875 && y >= 125 && y <= 1275).toBe(true)
    // Keď je plno, radšej zakryje nálepku ako text.
    const plno = volneMiesto(k, 200, 200, [[500, 350, 500, 350, 6], [500, 1050, 500, 350, 1]])
    expect(plno[1]).toBeGreaterThan(800)
  })
})

describe('Pohľadnice: text', () => {
  it('zalomí sa do šírky, riadky sú vyrovnané a nezlomiteľná medzera drží', () => {
    const r = rozloz('Veselú Veľkú noc', 100, 700, true, meraj)
    expect(r.riadky.map((x) => x.t)).toEqual(['Veselú', 'Veľkú noc'])
    expect(r.w).toBeLessThanOrEqual(700)
    expect(rozloz('Šťastné a\u00a0veselé', 100, 600, true, meraj).riadky.map((x) => x.t)).toEqual(['Šťastné', 'a\u00a0veselé'])
  })
  it('priveľké slovo sa zmenší celé, nerozseká sa', () => {
    const r = rozloz('najneobhospodarovateľnejšieho', 100, 500, true, meraj)
    expect(r.riadky).toHaveLength(1)
    expect(r.w).toBeLessThanOrEqual(500)
  })
  it('nadpis je väčší ako zvyšok', () => {
    const r = rozloz('Ahoj\nako sa máš', 100, 900, true, meraj)
    expect(r.riadky[0]!.v).toBeGreaterThan(r.riadky[1]!.v)
    expect(rozloz('Ahoj\nako', 100, 900, false, meraj).riadky[1]!.v).toBe(100)
  })
  it('do stredu venca sa zmestí každé prianie aj najdlhší vlastný text', () => {
    const texty = Object.values(JAZYKY).flatMap((j) => Object.values(j.pohladnice.priania).flat())
    for (const t of [...texty, 'x'.repeat(NAJVIAC_ZNAKOV), 'slovo '.repeat(40).trim(), '\n\n'])
      for (const q of doKruhu(t, 52, true, meraj).riadky) expect(Math.hypot(q.w / 2, Math.max(Math.abs(q.y - q.v * 0.78), Math.abs(q.y + q.v * 0.2))), t).toBeLessThanOrEqual(t.length > 100 ? 62 : 52.01)
  })
  it('písmo je čitateľné na každej farbe štítku aj v strede venca', () => {
    for (const a of MENA_ATRAMENTOV) for (const f of FARBY_PAPIERA) expect(kontrast(farbaPisma(a, PAPIERE[f]), PAPIERE[f]), `${a} ${f}`).toBeGreaterThanOrEqual(4.5)
    for (const a of MENA_ATRAMENTOV) expect(ATRAMENTY[a]).toHaveLength(2)
  })
})

describe('Pohľadnice: nálepky', () => {
  it('je ich aspoň päťdesiat, každá skupina má svoje a každá má meno v každom jazyku', () => {
    expect(MENA_NALEPIEK.length).toBeGreaterThanOrEqual(50)
    for (const s of SKUPINY) expect(vSkupine(s).length, s).toBeGreaterThanOrEqual(6)
    for (const j of Object.values(JAZYKY)) {
      const mena = new Set([...MENA_NALEPIEK, ...MENA_KVETOV, ...MENA_VETVICIEK].map((i) => j.pohladnice.mena[i]))
      expect(mena.has(undefined as never)).toBe(false)
      expect(mena.size).toBe(Object.keys(j.pohladnice.mena).length)
    }
    for (const k of MENA_KVETOV) expect(KVETY[k].v).toBeGreaterThan(0)
    for (const k of MENA_VETVICIEK) expect(VETVICKY[k].v).toBeGreaterThan(0)
  })
  it('prefarbiť sa dá len to, čo má vlastnú farbu', () => {
    for (const n of MENA_NALEPIEK) if ('farba' in NALEPKY[n]) expect((NALEPKY[n] as { farba: string }).farba, n).toMatch(/^#[0-9a-f]{6}$/)
  })
  it('vlastná nálepka sa uloží, vycentruje a pokazená sa vynechá', () => {
    const t = [{ f: 1, h: 1, p: false, b: [100, 100, 300, 100, 300, 400] }, { f: 0, h: 3, p: false, b: [-900, -900, 900, 900] }]
    const [n] = rozbalNalepky({ nalepky: [{ id: 'a', t }, { id: 'b', t: [{ b: [1] }] }, { id: 3 }, null, { id: 'c', t: [{ f: 1, h: 0, b: Array.from({ length: NAJVIAC_BODOV * 2 + 2 }, () => 1) }] }] })
    expect(n).toEqual({ id: 'a', t, o: vyrez(t) })
    expect(n!.o.slice(0, 2)).toEqual([200, 250])
    expect(rozbalNalepky({ nalepky: [{ id: 'b', t: [{ b: [1] }] }] })).toEqual([])
    expect(rozbalNalepky(null)).toEqual([])
    expect(vyrez([])).toEqual([0, 0, 1])
  })
  it('zmazaná vlastná nálepka ostane, kým je na niektorej pohľadnici', () => {
    const n = { id: 'a', t: [], o: [0, 0, 1], skryta: true } as const
    const k = karta([{ d: 'v', i: 'a', x: 1, y: 1, v: 100, u: 0, zr: false }])
    expect(upracNalepky([n], [k])).toHaveLength(1)
    expect(upracNalepky([n], [])).toHaveLength(0)
  })
})

describe('Pohľadnice: farby a tvary', () => {
  it('svetlejší odtieň je svetlejší a tmavší tmavší, sivá ostane sivá', () => {
    for (const f of ['#e8637c', '#f6c445', '#6f9f5b', '#4f74d9']) {
      expect(jas(ton(f, 0.1))).toBeGreaterThan(jas(f))
      expect(jas(ton(f, -0.1))).toBeLessThan(jas(f))
    }
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(ton('#808080', -0.1).slice(i, i + 2), 16)) as [number, number, number]
    expect(Math.max(r, g, b) - Math.min(r, g, b)).toBeLessThan(4)
  })
  it('obal cesty', () => expect(obal(SRDCE)).toEqual([-46, -43, 46, 42]))
})
