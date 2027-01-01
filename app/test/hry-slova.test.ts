// SPDX-License-Identifier: MPL-2.0
import { describe, expect, it } from 'vitest'
import { nahodaZo } from '../src/moduly/hry/nahoda'
import { ciara, najdi, platny as platnaOsem, prichyt, VELKOSTI, type Velkost, vyrob, vyskyty } from '../src/moduly/hry/osemsmerovka/logika'
import { NEVHODNE, SADY, TEMY } from '../src/moduly/hry/osemsmerovka/slova'
import { DLZKA, klavesnica, noveSlovo, pismena, platny, pomocnePismeno, slova, zafarbi, zaklad } from '../src/moduly/hry/slovo/logika'
import type { Jazyk } from '../src/texty/jazyky'

const JAZYKY: readonly Jazyk[] = ['sk', 'cs', 'en', 'ru', 'de']

describe('Uhádni slovo', () => {
  it('v každom jazyku je aspoň 250 rôznych päťpísmenových slov, ktoré sa dajú napísať na klávesnici', () => {
    for (const j of JAZYKY) {
      const s = slova(j)
      expect(s.length, j).toBeGreaterThanOrEqual(250)
      expect(new Set(s.map(zaklad)).size, j).toBe(s.length)
      const klavesy = klavesnica(j).join('')
      for (const x of s) {
        expect([...zaklad(x)].length, x).toBe(DLZKA)
        for (const z of zaklad(x)) expect(klavesy, `${j} ${x}`).toContain(z)
        for (const zle of NEVHODNE[j === 'ru' ? 'azbuka' : 'latinka']) expect(zaklad(x).startsWith(zle), `${x} ${zle}`).toBe(false)
      }
    }
  })
  it('znamienka nerozhodujú, й a ё majú svoje pravidlá', () => {
    expect(zaklad('mäčík')).toBe('MACIK')
    expect(zaklad('йёлка')).toBe('ЙЕЛКА')
  })
  it('zafarbenie: písmeno, ktoré je v slove raz, sa zafarbí raz', () => {
    expect(zafarbi('MASKA', 'mačka')).toEqual(['sedi', 'sedi', 'mimo', 'sedi', 'sedi'])
    expect(zafarbi('KABAT', 'mačka')).toEqual(['inde', 'sedi', 'mimo', 'inde', 'mimo'])
    expect(zafarbi('OOOOO', 'slovo')).toEqual(['mimo', 'mimo', 'sedi', 'mimo', 'sedi'])
    expect(pismena(['KABAT', 'MASKA'], 'mačka')).toEqual({ K: 'sedi', A: 'sedi', B: 'mimo', T: 'mimo', M: 'sedi', S: 'mimo' })
  })
  it('pomoc a uložený stav', () => {
    const u = { ...noveSlovo('sk', nahodaZo(1)), slovo: 'mačka', pokusy: ['MOTOR'] }
    expect(pomocnePismeno(u)).toBe(1)
    expect(platny(JSON.parse(JSON.stringify(u)))).toBe(true)
    for (const x of [null, {}, { ...u, slovo: 'dom' }, { ...u, pokusy: ['MACKA'] }, { ...u, jazyk: 'xx' }]) expect(platny(x)).toBe(false)
  })
})

describe('Osemsmerovka', () => {
  it('každé slovo je v mriežke práve raz a výplň neobsahuje nevhodné slová', () => {
    const r = nahodaZo(8)
    for (const j of JAZYKY)
      for (const tema of TEMY)
        for (const v of Object.keys(VELKOSTI) as Velkost[]) {
          const u = vyrob(j, tema, v, r)
          const znaky = [...u.pismena]
          const mena = `${j} ${tema} ${v}`
          expect(znaky.length, mena).toBe(u.n * u.n)
          expect(u.slova.length, mena).toBe(VELKOSTI[v].slov)
          expect(platnaOsem(JSON.parse(JSON.stringify(u))), mena).toBe(true)
          const obsadene = new Set(u.slova.flatMap((s) => ciara(u.n, s.od, s.do)!))
          for (const s of u.slova) expect(vyskyty(znaky, u.n, s.slovo).length, `${mena} ${s.slovo}`).toBe(1)
          for (const zle of NEVHODNE[j === 'ru' ? 'azbuka' : 'latinka'])
            for (const kde of vyskyty(znaky.map(zaklad), u.n, zle)) expect(kde.every((q) => obsadene.has(q)), `${mena} ${zle}`).toBe(true)
        }
  })
  it('sady majú dosť slov aj pre najmenšiu mriežku a nič sa neopakuje', () => {
    for (const j of JAZYKY)
      for (const tema of TEMY) {
        const s = SADY[j][tema].split(' ')
        expect(new Set(s).size, `${j} ${tema}`).toBe(s.length)
        expect(s.filter((x) => x.length <= 6).length, `${j} ${tema}`).toBeGreaterThanOrEqual(9)
        expect(s.every((x) => x.length >= 3 && !x.includes('ß')), `${j} ${tema}`).toBe(true)
      }
  })
  it('prst sa prichytí k najbližšiemu smeru a slovo platí aj odzadu', () => {
    expect(prichyt(9, 0, 4.2, 0.4)).toBe(4)
    expect(prichyt(9, 0, 3.1, 2.8)).toBe(30)
    expect(prichyt(9, 8, 12, 0)).toBe(8)
    expect(ciara(9, 0, 30)).toEqual([0, 10, 20, 30])
    expect(ciara(9, 0, 11)).toBeUndefined()
    const u = vyrob('sk', 'zvierata', 'velka', nahodaZo(2))
    expect(najdi(u, u.slova[3]!.do, u.slova[3]!.od)).toBe(3)
    expect(najdi(u, u.slova[3]!.od, u.slova[3]!.od)).toBe(-1)
  })
})
