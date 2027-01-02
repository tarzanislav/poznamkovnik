// SPDX-License-Identifier: MPL-2.0
import { describe, expect, it } from 'vitest'
import {
  bezchybnaDodavka, denZ, hodnotaHotovosti, obvyklyDatum, obsluz, opravInventurou, otvorSmenu, novaPokladnica, pocetVeci, porovnaj, posudDodavku, PRAZDNE, prijmiSarzu, skutocnyStav, stav, stavSarzi,
  sucetInventury, sumaZa, type Tovar, uzavriSmenu, vPredaji, type Zasoby, zadanie, type ZadaniePokladne, zapisDoklad, zapisPrijem,
} from '../src/index'
import { DNESNA, mam } from './pomocky'

const o = DNESNA.predajna

/** Ráno príde tovar, cez deň 30 zákazníkov, večer uzávierka a inventúra. */
function den(cislo: number) {
  // Dve úlohy po 15 zákazníkov za sebou, všetko na jednom účte peňazí a zásob.
  const casti = [cislo, cislo + 1000].map((c) => zadanie(c, { stanica: 'pokladna', zakaznikov: 15 }, DNESNA) as ZadaniePokladne)
  const cas = casti[0]!.cas
  const rano = `${denZ(cas)}T05:30:00`
  const tovar: Tovar[] = [...new Set(casti.flatMap((z) => z.zakaznici.flatMap((k) => k.pas.map((v) => v.tovar))))].map((id) => o.tovar.get(id)!)
  let z: Zasoby = PRAZDNE
  for (const t of tovar) z = prijmiSarzu(z, { tovar: t.id, datum: obvyklyDatum(t, rano.slice(0, 10)), skutocne: t.balenie, zapisane: t.balenie, cas: rano, doklad: null, druh: 'pociatok' })
  for (const [i, dod] of DNESNA.dodavatelia.entries()) {
    const jeho = tovar.filter((t) => t.dodavatel === dod.id)
    const d = bezchybnaDodavka(o, jeho.map((t) => ({ tovar: t.id, mnozstvo: 30 * t.balenie })), dod.id, rano, i)
    const rozhodnutia = Object.fromEntries(posudDodavku(d, o).map((p) => [p.tovar, { rozhodnutie: p.spravne[0], mnozstvo: p.prijat }]))
    z = mam(zapisPrijem(z, d, rozhodnutia, o, rano)).zasoby
  }
  let p = mam(otvorSmenu(novaPokladnica(casti[0]!.papier), { pokladnik: '1', kod: '1111', pociatok: { 1000: 10, 500: 20, 200: 50, 100: 50, 50: 50, 20: 50, 10: 50, 5: 50, 2: 10, 1: 10 } }, o, cas))
  for (const k of casti.flatMap((c) => c.zakaznici)) {
    const v = obsluz(p, k, o, null, cas)
    expect(v.pokladnica.doklady.length, JSON.stringify(k.poruchy)).toBe(p.doklady.length + 1)
    expect(v.povely.length).toBeGreaterThan(pocetVeci(k))
    p = v.pokladnica
    z = mam(zapisDoklad(z, p.doklady.at(-1)!))
  }
  return { z, p, tovar, rano, vecer: `${denZ(cas)}T20:00:00` }
}

describe('celý deň', () => {
  it.each([1, 2, 3, 4, 5, 6, 7, 8])('deň %i: príjem, 30 nákupov, uzávierka a inventúra sedia do posledného centu a kusa', (cislo) => {
    const { z, p, tovar, vecer } = den(cislo)
    expect(p.doklady.length).toBe(30)

    const { uzavierka: u, pokladnica } = mam(uzavriSmenu(p, p.zasuvka, vecer))
    expect([u.rozdiel, pokladnica.stav]).toEqual([0, 'zatvorena'])
    expect(u.trzba.hotovost + u.trzba.karta + u.trzba.qr + u.trzba.poukaz).toBe(u.spolu + u.zaokruhlenie)
    expect(u.dph.reduce((n, r) => n + r.zaklad + r.dan, 0)).toBe(u.spolu)
    expect(hodnotaHotovosti(p.zasuvka)).toBe(u.pociatok + u.trzba.hotovost)

    // Čo ubudlo zo zásob, je presne to, čo je na dokladoch, v kusoch aj v peniazoch.
    const inventura = porovnaj(z, skutocnyStav(z), o)
    expect(inventura.filter((r) => r.rozdiel !== 0)).toEqual([])
    expect(sucetInventury(inventura)).toEqual({ nakup: 0, predaj: 0 })
    let predane = 0
    for (const t of tovar) {
      const naDokladoch = p.doklady.flatMap((d) => d.riadky.filter((r) => r.druh === 'tovar' && r.tovar === t.id))
      const mnozstvo = naDokladoch.reduce((n, r) => n + r.mnozstvo, 0)
      expect(stav(z, t.id, 'skutocnost'), t.id).toBe(31 * t.balenie - mnozstvo)
      for (const r of naDokladoch) predane += sumaZa(t, r.mnozstvo)
      expect(stavSarzi(z, t.id, 'skutocnost').every((s) => s.mnozstvo > 0)).toBe(true)
    }
    expect(u.spolu).toBe(predane + u.zalohy - u.vrateneObaly)
  })

  it('jeden kus stratený bez dokladu inventúra nájde, ocení a po oprave evidencia zasa sedí', () => {
    const { z, tovar, vecer } = den(9)
    const t = tovar.find((x) => x.predaj === 'kusy')!
    const napocitane = { ...skutocnyStav(z), [t.id]: stav(z, t.id, 'skutocnost') - 1 }
    const r = porovnaj(z, napocitane, o)
    expect(r.filter((x) => x.rozdiel !== 0)).toEqual([expect.objectContaining({ tovar: t.id, rozdiel: -1, nakup: -t.nakup, predaj: -t.cena })])
    const po = opravInventurou(z, r, vecer)
    expect(porovnaj(po, napocitane, o).every((x) => x.rozdiel === 0)).toBe(true)
    expect(po.dennik.at(-1)).toMatchObject({ druh: 'oprava', mnozstvo: -1, doklad: `INV-${denZ(vecer).replaceAll('-', '')}` })
  })

  it('v každom mesiaci je čo predávať', () => {
    for (let m = 1; m <= 12; m++) expect(vPredaji(o, m).length).toBeGreaterThan(200)
  })
})
