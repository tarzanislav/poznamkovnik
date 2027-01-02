// SPDX-License-Identifier: MPL-2.0
import { describe, expect, it } from 'vitest'
import {
  hodnotaHotovosti, medzi, nahodaZo, nahor, najlepsiVydavok, najmenejKusov, novaPokladnica, odoberHotovost, otvorSmenu, type Pokladnica, type Povel, spocitajSmenu, uzavriSmenu, zleVydane,
  zostavaHotovost,
} from '../src/index'
import { CAS, mam, nedaSa, O, odmietne, otvorena, t, TOVAR, urob, ZASUVKA } from './pomocky'

const VECER = '2027-03-08T18:00:00'
const M: Povel = { co: 'medzisucet' }
const D: Povel = { co: 'dokonci' }
/** Zaplatí, čo je nakúpené, a výdavok vydá najlepšie, ako sa dá. */
function zaplatHotovostou(p: Pokladnica): Pokladnica {
  const s = urob(p, [M])
  const q = urob(s, [{ co: 'hotovost', prijate: najmenejKusov(nahor(zostavaHotovost(s.nakup, O) + 1, 1000) * 1000) }])
  return urob(q, [{ co: 'vydavok', vydane: najlepsiVydavok(q.nakup.vydavok, q.zasuvka)! }, D])
}

describe('smena', () => {
  it('otvorí sa len so správnym kódom a len raz', () => {
    const v = { pokladnik: '1', kod: '1111', pociatok: ZASUVKA }
    odmietne(otvorSmenu(novaPokladnica(), { ...v, kod: '0000' }, O, CAS), 'zly_kod')
    odmietne(otvorSmenu(novaPokladnica(), { ...v, pokladnik: 'constructor' }, O, CAS), 'zly_kod')
    odmietne(otvorSmenu(novaPokladnica(), { ...v, pociatok: { 100: -1 } }, O, CAS), 'zla_suma')
    odmietne(otvorSmenu(otvorena(), v, O, CAS), 'smena_bezi')
    expect(mam(otvorSmenu(novaPokladnica(), v, O, CAS))).toMatchObject({ stav: 'nakup', zasuvka: ZASUVKA, smena: { pokladnik: '1', od: CAS } })
  })

  it('odvod a vklad menia zásuvku aj to, čo v nej má byť', () => {
    const p = urob(otvorena(), [{ co: 'vklad', hotovost: { 50: 40 } }, { co: 'odvod', hotovost: { 2000: 2 } }])
    expect(mam(spocitajSmenu(p, p.zasuvka, VECER))).toMatchObject({ vklady: 2000, odvody: 4000, rozdiel: 0 })
    nedaSa(p, { co: 'odvod', hotovost: { 2000: 1 } }, 'nie_je_v_zasuvke')
    nedaSa(p, { co: 'odvod', hotovost: {} }, 'zla_suma')
    nedaSa(urob(p, [t('mlieko')]), { co: 'odvod', hotovost: { 100: 1 } }, 'rozrobeny_nakup')
    // Keď chýbajú drobné, vedúci ich prinesie aj uprostred výdavku.
    const q = urob(otvorena({ 2000: 1 }), [t('kava'), M, { co: 'hotovost', prijate: { 1000: 1 } }])
    expect(najlepsiVydavok(450, q.zasuvka)).toBeUndefined()
    urob(q, [{ co: 'vklad', hotovost: { 200: 5, 50: 5 } }, { co: 'vydavok', vydane: { 200: 2, 50: 1 } }, D])
  })

  it('uzávierka: súčet platieb je tržba, DPH sedí a zásuvka tiež', () => {
    const r = nahodaZo(11)
    let p = otvorena()
    for (let i = 0; i < 40; i++) {
      const veci = Array.from({ length: medzi(r, 1, 6) }, (): Povel => {
        const x = TOVAR[medzi(r, 0, TOVAR.length - 1)]!
        return t(x.id, x.predaj === 'vaha' ? medzi(r, 100, 2000) : medzi(r, 1, 3))
      })
      for (const v of veci) {
        p = urob(p, [v])
        if (p.stav === 'vek') p = urob(p, [{ co: 'vek', ano: true }])
      }
      p = [() => zaplatHotovostou(p), () => urob(p, [M, { co: 'karta', schvalena: true }, D]), () => urob(p, [M, { co: 'qr', schvalena: true }, D])][medzi(r, 0, 2)]!()
    }
    const { uzavierka: u, pokladnica } = mam(uzavriSmenu(p, p.zasuvka, VECER))
    expect(u.trzba.hotovost + u.trzba.karta + u.trzba.qr + u.trzba.poukaz).toBe(u.spolu + u.zaokruhlenie)
    expect(u.dph.reduce((n, x) => n + x.zaklad + x.dan, 0)).toBe(u.spolu)
    expect([u.rozdiel, u.dokladov, u.ocakavane]).toEqual([0, 40, hodnotaHotovosti(p.zasuvka)])
    expect([pokladnica.stav, pokladnica.smena, pokladnica.doklady.length, pokladnica.predosle.length]).toEqual(['zatvorena', null, 0, 40])
  })

  it('zle vydané peniaze sú manko alebo prebytok a dá sa nájsť doklad, kde vznikli', () => {
    const vydaj = (p: Pokladnica, viac: number): Pokladnica => {
      const q = urob(p, [t('kava'), M, { co: 'hotovost', prijate: { 1000: 1 } }])
      return urob(q, [{ co: 'vydavok', vydane: najlepsiVydavok(q.nakup.vydavok + viac, q.zasuvka)! }, D])
    }
    const p = vydaj(vydaj(vydaj(otvorena(), 0), 100), -20)
    expect(zleVydane(p.doklady)).toEqual([{ cislo: '20270308-0002', rozdiel: -100 }, { cislo: '20270308-0003', rozdiel: 20 }])
    expect(mam(spocitajSmenu(p, p.zasuvka, VECER)).rozdiel).toBe(-80)
    // Žiak sa pri počítaní pomýli o dve eurá: to na dokladoch nenájde.
    expect(mam(spocitajSmenu(p, mam(odoberHotovost(p.zasuvka, { 200: 1 })), VECER)).rozdiel).toBe(-280)
  })

  it('s rozrobeným alebo odloženým nákupom sa neuzavrie', () => {
    const p = urob(otvorena(), [t('mlieko')])
    odmietne(uzavriSmenu(novaPokladnica(), {}, VECER), 'nie_je_smena')
    odmietne(uzavriSmenu(p, p.zasuvka, VECER), 'rozrobeny_nakup')
    odmietne(uzavriSmenu(urob(p, [M]), p.zasuvka, VECER), 'rozrobeny_nakup')
    odmietne(uzavriSmenu(urob(p, [{ co: 'odloz' }]), p.zasuvka, VECER), 'odlozeny_nakup')
    odmietne(uzavriSmenu(urob(p, [{ co: 'zamkni' }]), p.zasuvka, VECER), 'zamknuta')
    odmietne(uzavriSmenu(otvorena(), { 100: -1 }, VECER), 'zla_suma')
  })

  it('tovar z predošlej smeny sa dá vrátiť aj na druhý deň', () => {
    const p = urob(otvorena(), [t('kava', 2), M, { co: 'karta', schvalena: true }, D])
    const z = mam(uzavriSmenu(p, p.zasuvka, VECER)).pokladnica
    const zajtra = mam(otvorSmenu(z, { pokladnik: '2', kod: '2222', pociatok: z.zasuvka }, O, '2027-03-09T07:00:00'))
    const q = urob(zajtra, [{ co: 'vratenie', doklad: p.doklady[0]!.cislo, polozky: [{ riadok: 1, mnozstvo: 2 }], sposob: 'karta', veduci: true }, D])
    expect(q.doklady[0]).toMatchObject({ druh: 'vratenie', spolu: -1098, pokladnik: '2' })
  })
})
