// SPDX-License-Identifier: MPL-2.0
// Pravidlá Záhradky (0030): z čoho je kvapka, že z jednej veci je len jedna a ako rastlinka rastie.
import type { Karticka, Pripomienka, StavZahrady } from '@poznamkovnik/jadro'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { album, castDna, darcek, DORASTENA, klucNakupu, kusCesty, kvapiek, mojeKvapky, odomknute, odtlacok, OZDOBY, PRAHY, RASTLINY, rozmiestni, spolocneKvapky, stadium, type Udalost, volneMiesto, zKarticiek, zNakupu, zPripomienok } from '../src/moduly/hry/zahradka/logika'

const JA = 'a'.repeat(32)
const ONA = 'b'.repeat(32)
const DNES = '2027-01-10'
const cas = (den: string, h = 12) => new Date(`${den}T${String(h).padStart(2, '0')}:00:00`).getTime()
const zahrada = (navyse: Partial<StavZahrady> = {}): StavZahrady => ({ rastliny: [{ clen: JA, cislo: 1, druh: 'ruza', zasadene: '2027-01-05' }], kvapky: [], ozdoby: {}, ...navyse })
const u = (den: string, ...co: string[]): Udalost[] => co.map((c) => ({ den, odtlacok: odtlacok(c) }))
const vyliate = (kluce: readonly string[], kto = JA, clen = JA, cislo = 1) => kluce.map((kluc) => ({ kto, kluc, clen, cislo }))

describe('rast', () => {
  it('prvá kvapka je vidieť hneď, dorastie po deviatich a ďalej už nie', () => {
    expect([0, 1, 3, 4, 8, 9, 40].map(stadium)).toEqual([1, 2, 2, 3, 3, 4, 4])
    expect(PRAHY.at(-1)).toBe(DORASTENA)
    expect([0, 1, 2, 4, 9].map((k) => Math.round(kusCesty(k) * 100))).toEqual([0, 0, 33, 0, 100])
  })
  it('každá rastlina má štyri obrázky a každá ozdoba jeden', () => {
    for (const s of [...RASTLINY.flatMap((r) => [1, 2, 3, 4].map((i) => `${r}-${i}`)), ...OZDOBY.map(([o]) => o), 'krhla']) expect(existsSync(join(import.meta.dirname, `../src/obrazky/hra-${s}.webp`)), s).toBe(true)
  })
})

describe('kvapky', () => {
  it('kto nič nezasadil, nezbiera; darček k zasadeniu je navyše k trom denne', () => {
    expect(mojeKvapky(u(DNES, 'x'), zahrada({ rastliny: [] }), JA, DNES)).toEqual([])
    const s = zahrada({ rastliny: [{ clen: JA, cislo: 1, druh: 'ruza', zasadene: DNES }] })
    expect(mojeKvapky([], s, JA, DNES)).toEqual([darcek(s.rastliny[0]!)])
    expect(mojeKvapky(u(DNES, 'a', 'b', 'c', 'd', 'e'), s, JA, DNES)).toHaveLength(4)
  })
  it('z jedného dňa najviac tri, nevyliate počkajú týždeň, spred zasadenia nie sú', () => {
    const s = zahrada({ kvapky: vyliate([darcek(zahrada().rastliny[0]!)]) })
    expect(mojeKvapky([...u('2027-01-04', 'stare'), ...u('2027-01-06', 'a', 'b', 'c', 'd'), ...u(DNES, 'e')], s, JA, DNES)).toHaveLength(4)
    expect(mojeKvapky(u('2027-01-06', 'a'), s, JA, '2027-01-13')).toEqual([])
    expect(mojeKvapky(u('2027-01-11', 'zajtra'), s, JA, DNES)).toEqual([])
  })
  it('tá istá vec nedá kvapku druhý raz, ani zrušená a znova hotová, ani v iný deň', () => {
    const s0 = zahrada()
    const [prva] = mojeKvapky(u(DNES, 'x'), { ...s0, kvapky: vyliate([darcek(s0.rastliny[0]!)]) }, JA, DNES)
    const s = zahrada({ kvapky: vyliate([darcek(s0.rastliny[0]!), prva!]) })
    expect(mojeKvapky(u(DNES, 'x'), s, JA, DNES)).toEqual([])
    expect(mojeKvapky([], s, JA, DNES)).toEqual([])
    expect(mojeKvapky(u('2027-01-11', 'x'), s, JA, '2027-01-11')).toEqual([])
    expect(mojeKvapky([...u(DNES, 'y'), ...u(DNES, 'y')], s, JA, DNES)).toHaveLength(1)
  })
  it('po vstupe do rodiny mám iné Id a vyliaty darček sa nevráti', () => {
    const r = zahrada().rastliny[0]!
    const vRodine = { ...r, clen: ONA }
    expect(mojeKvapky([], zahrada({ rastliny: [vRodine], kvapky: vyliate([darcek(r)], ONA, ONA) }), ONA, DNES)).toEqual([])
  })
  it('dve moje zariadenia bez spojenia: spojí sa všetko, čo každé vylialo, a nič nie je dvakrát', () => {
    const s0 = zahrada({ kvapky: vyliate([darcek(zahrada().rastliny[0]!)]) })
    const veci = u(DNES, 'a', 'b')
    // Obe vidia tie isté dve veci; telefón vylial prvú, počítač obe.
    const [a, b] = mojeKvapky(veci, s0, JA, DNES)
    const spolu = new Map([a!, a!, b!].map((k) => [k, k]))
    const s = zahrada({ kvapky: [...s0.kvapky, ...vyliate([...spolu.keys()])] })
    expect(kvapiek(s, s.rastliny[0]!)).toBe(3)
    expect(mojeKvapky(veci, s, JA, DNES)).toEqual([])
  })
  it('kvapka na cudziu rastlinku zaleje cudziu a moja zásoba klesne', () => {
    const jej = { clen: ONA, cislo: 4, druh: 'jahoda', zasadene: DNES }
    const s0 = zahrada({ rastliny: [...zahrada().rastliny, jej], kvapky: vyliate([darcek(zahrada().rastliny[0]!)]) })
    const [k] = mojeKvapky(u(DNES, 'x'), s0, JA, DNES)
    const s = { ...s0, kvapky: [...s0.kvapky, ...vyliate([k!], JA, ONA, 4)] }
    expect([kvapiek(s, jej), kvapiek(s, s.rastliny[0]!), mojeKvapky(u(DNES, 'x'), s, JA, DNES).length]).toEqual([1, 1, 0])
  })
})

describe('z čoho je kvapka', () => {
  it('pripomienka toho, kto ju vybavil; opakovaná toho, komu je', () => {
    const p = (navyse: object) => ({ id: 'p', vytvoril: ONA, predstihy: [], ...navyse }) as unknown as Pripomienka
    expect(zPripomienok([p({ hotovo_kto: JA, hotovo_kedy: cas(DNES) })], JA)).toEqual(u(DNES, 'p'))
    expect(zPripomienok([p({ hotovo_kto: ONA, hotovo_kedy: cas(DNES) }), p({}), p({ opakovanie: 'x', zmena_datumu: { kedy: cas(DNES), kto: JA } })], JA)).toEqual([])
    expect(zPripomienok([p({ opakovanie: 'x', komu: JA, zmena_datumu: { kedy: cas(DNES) } })], JA)).toEqual(u(DNES, `p|${DNES}`))
    expect(zPripomienok([p({ opakovanie: 'x', zmena_datumu: { kedy: cas(DNES) } })], JA)).toEqual([])
  })
  it('celý nákup je jedna vec, pochvala patrí obom a výzva najviac trom krokom', () => {
    const vec = (kto: string, den: string) => ({ odskrtnute: true, odskrtol: kto, odskrtnute_kedy: cas(den) }) as never
    expect(zNakupu('z', [vec(JA, DNES), vec(JA, DNES), vec(ONA, DNES), vec(JA, '2027-01-09')], JA)).toEqual([...u(DNES, klucNakupu('z', DNES)), ...u('2027-01-09', klucNakupu('z', '2027-01-09'))])
    const k = (navyse: object) => ({ id: 'k', vytvoril: ONA, vytvorene: cas(DNES), upravene: cas(DNES), ...navyse }) as unknown as Karticka
    expect(zKarticiek([k({ druh: 'pochvala', komu: JA }), k({ druh: 'oznam' })], JA)).toEqual(u(DNES, 'k'))
    expect(zKarticiek([k({ druh: 'pochvala', komu: 'c'.repeat(32) })], ONA)).toHaveLength(1)
    const kroky = (n: number) => zKarticiek([k({ druh: 'vyzva', nalepky: { [JA]: Object.fromEntries(Array.from({ length: n }, (_, i) => [i, 'x'])) } })], JA)
    expect(kroky(2)).toEqual(u(DNES, 'k|2', 'k|1'))
    expect(kroky(9)).toEqual(u(DNES, 'k|9', 'k|8', 'k|7'))
  })
})

describe('spoločné', () => {
  it('obratá rastlinka stojí vždy rovnako, takže súčet nepotrebuje staré kvapky', () => {
    const s = zahrada({ rastliny: [{ clen: JA, cislo: 1, druh: 'ruza', zasadene: '2026-01-01', obrate: '2026-01-09' }, { clen: JA, cislo: 2, druh: 'ruza', zasadene: '2026-02-01', obrate: '2026-02-09' }, { clen: ONA, cislo: 1, druh: 'mrkva', zasadene: DNES }], kvapky: vyliate(['2027-01-10|aaaaaa', '2027-01-10|bbbbbb'], JA, ONA, 1) })
    expect(spolocneKvapky(s)).toBe(2 * DORASTENA + 2)
    expect(album(s).map((r) => r.cislo)).toEqual([2, 1])
    expect(odomknute(3)).toEqual([])
    expect(odomknute(20)).toEqual(['motyle', 'lampas', 'budka'])
    expect(OZDOBY.every(([, od], i) => i === 0 || od > OZDOBY[i - 1]![1])).toBe(true)
  })
  it('záhony sa zmestia, vzadu sú menšie a môj je posledný vpredu', () => {
    for (const siroko of [true, false])
      for (let n = 1; n <= 12; n++) {
        const m = rozmiestni(n, siroko)
        expect(m, `${n}`).toHaveLength(n)
        for (const { x, y } of m) expect(x > 0.05 && x < 0.95 && y > 0.1 && y < 0.95, `${n} ${x} ${y}`).toBe(true)
        expect(new Set(m.map(({ x, y }) => `${x.toFixed(2)} ${y.toFixed(2)}`)).size).toBe(n)
        expect(Math.max(...m.map((x) => x.y))).toBe(m.at(-1)!.y)
      }
    const a = volneMiesto(rozmiestni(5, false))
    expect(volneMiesto([...rozmiestni(5, false), a])).not.toEqual(a)
  })
  it('v zime sa stmieva skôr než v lete', () => {
    const o = (h: number) => new Date(2027, 0, 1, h)
    expect([8, 16, 17, 19, 3].map((h) => castDna(o(h), 'zima'))).toEqual(['den', 'vecer', 'vecer', 'noc', 'noc'])
    expect([17, 20, 22, 5].map((h) => castDna(o(h), 'leto'))).toEqual(['den', 'vecer', 'noc', 'den'])
  })
})
