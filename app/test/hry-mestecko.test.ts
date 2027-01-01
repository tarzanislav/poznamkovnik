// SPDX-License-Identifier: MPL-2.0
import { describe, expect, it } from 'vitest'
import { N, novaKrajina, okolie, pocet, STRED } from '../src/moduly/hry/mestecko/krajina'
import { chybaDomu, dalsiMesiac, type Druh, hotovo, kolko, mozeStat, novy, obdobie, odomknuta, postav, prehlad, prinos, rozbal, staciNa, type Stav, ULOHY, vynos, zbal, zburaj } from '../src/moduly/hry/mestecko/logika'

/** Dom, ktorý ešte rastie a má okolo seba kam stavať. */
const rastuci = (s: Stav, u: number): number => s.budovy.findIndex((b, i) => b?.druh === 'dom' && b.uroven === u && okolie(i, 2).filter((j) => s.zem[j] === 'l' && !s.budovy[j]).length >= chybaDomu(s, i).length)
/** Jednoduchý starosta: stavia, čo úloha žiada, na najlepšie miesto, a drží jedlo a prácu v rovnováhe. */
function starosta(s: Stav): readonly Druh[] {
  const p = prehlad(s)
  const volni = s.ludia - p.prace
  const chce: Druh[] = []
  if (p.zmena.jedlo < 2 && volni > 0 && kolko(s, 'pole') < 16) chce.push(kolko(s, 'rybar') < 3 ? 'rybar' : 'pole', 'pole')
  if (p.prijem.drevo < 5 + s.uloha && volni > 0 && kolko(s, 'drevorubac') < 4) chce.push('drevorubac')
  if (volni < 2 && p.miest - s.ludia < 3 && kolko(s, 'dom') < 12) chce.push('dom')
  const u = ULOHY[s.uloha]?.id
  const podla: Record<string, Druh[]> = { domy: ['dom'], les: ['drevorubac'], jedlo: ['pole'], kamen: ['lom'], studna: ['studna', 'dom'], trh: ['trh', 'dom'], rast: ['studna', 'trh', 'dom'], zima: ['pole', 'mlyn'], ludia: ['dom'], velky: ['park', 'skola'], radnica: ['radnica'], hrad: ['hrad'] }
  for (const d of podla[u ?? ''] ?? []) {
    if (d === 'studna' || d === 'trh' || d === 'park' || d === 'skola') {
      // Obe služby patria k tomu istému domu.
      const dom = rastuci(s, u === 'velky' ? 1 : 0)
      if (kolko(s, d) < 1 || ((u === 'velky' || u === 'rast') && chybaDomu(s, dom).includes(d))) chce.push(d)
    } else if (kolko(s, d) < 12) chce.push(d)
  }
  return chce.filter((d) => odomknuta(s, d))
}
const miesto = (s: Stav, d: Druh): number => {
  let [naj, kde] = [-Infinity, -1]
  for (let i = 0; i < N * N; i++) {
    if (!mozeStat(s, i, d) || s.zem[i] === 's') continue
    // Domy k námestiu, aby mali služby blízko; les sa nerúbe.
    const dalko = Math.max(Math.abs((i % N) - 4), Math.abs(Math.floor(i / N) - 4))
    const dom = d === 'park' || d === 'skola' ? rastuci(s, 1) : -1
    const cena = (dom >= 0 && okolie(dom, 2).includes(i) ? 99 : 0) + prinos(s, i, d) * 3 + (d === 'dom' ? -dalko : d === 'studna' || d === 'trh' || d === 'park' || d === 'skola' ? 0 : dalko * 0.1)
    if (cena > naj) ((naj = cena), (kde = i))
  }
  return kde
}

describe('Mestečko', () => {
  it('krajina má voľný stred, les, skaly aj potok a je vždy rovnaká z toho istého zárodku', () => {
    for (let z = 1; z < 60; z++) {
      const k = novaKrajina(z)
      expect(k).toHaveLength(N * N)
      expect(okolie(STRED, 1).every((i) => k[i] === 'l')).toBe(true)
      expect(k.some((q, i) => q === 'l' && pocet(k, i, 's') >= 3)).toBe(true)
    }
    expect(novaKrajina(7)).toEqual(novaKrajina(7))
    expect(novaKrajina(7)).not.toEqual(novaKrajina(8))
  })
  it('na každej krajine sa dá dostať až k hradu a mestečko neuviazne', () => {
    const mesiace: number[] = []
    for (let z = 1; z <= 40; z++) {
      let s = novy(z)
      for (let m = 0; m < 400 && !hotovo(s); m++) {
        // Keď je okolo väčších domov plno, pole ustúpi škole a parku.
        if (ULOHY[s.uloha]?.id === 'velky' && rastuci(s, 1) < 0) {
          const pole = s.budovy.flatMap((b, i) => (b?.druh === 'dom' && b.uroven === 1 ? okolie(i, 2) : [])).find((j) => s.budovy[j]?.druh === 'pole' || (s.budovy[j]?.druh === 'dom' && s.budovy[j].uroven === 0))
          if (pole !== undefined) s = zburaj(s, pole)!
        }
        const velka = (['radnica', 'hrad'] as const).find((d) => ULOHY[s.uloha]?.id === d)
        if (velka && miesto(s, velka) < 0) s = zburaj(s, s.budovy.findIndex((b) => b?.druh === 'pole'))!
        for (let k = 0; k < 6; k++) {
          const d = starosta(s).find((q) => miesto(s, q) >= 0)
          const t = d && staciNa(s, d) ? postav(s, miesto(s, d), d) : undefined
          if (!t) break
          s = t
        }
        s = dalsiMesiac(s).stav
      }
      expect(hotovo(s), `krajina ${z}, úloha ${s.uloha} ${ULOHY[s.uloha]?.id}, mesiac ${s.mesiac}, ${JSON.stringify(s.sklad)}, ľudí ${s.ludia}, ${s.budovy.map((b) => b?.druh[0] ?? '.').join('')} ${s.zem.join('')}`).toBe(true)
      mesiace.push(s.mesiac)
    }
    mesiace.sort((a, b) => a - b)
    console.log('mesiacov', mesiace[0], mesiace[20], mesiace.at(-1))
    expect(mesiace[20]).toBeGreaterThan(25)
    expect(mesiace[20]).toBeLessThan(110)
  })
  it('bez zásob nikto neodíde, len noví neprídu a domy nerastú', () => {
    let s: Stav = { ...novy(3), ludia: 20, sklad: { drevo: 0, kamen: 0, jedlo: 0, mince: 0 } }
    const { stav, udalosti } = dalsiMesiac(s)
    expect(stav.ludia).toBe(20)
    expect(udalosti.chyba).toContain('jedlo')
    expect(udalosti.prisli).toBe(0)
    for (let i = 0; i < 30; i++) s = dalsiMesiac(s).stav
    expect(Object.values(s.sklad).every((q) => q >= 0)).toBe(true)
    // Námestie dá niečo vždy, preto sa dá začať odznova aj z ničoho.
    expect(s.sklad.drevo).toBeGreaterThan(20)
  })
  it('stavba v lese ho vyrúbe, zbúranie vráti polovicu', () => {
    const s = novy(5)
    const i = s.zem.indexOf('s')
    const t = postav(s, i, 'dom')!
    expect(t.zem[i]).toBe('l')
    expect(t.sklad.drevo).toBe(24 - 6 + 3)
    expect(zburaj(t, i)!.sklad.drevo).toBe(t.sklad.drevo + 3)
    expect(zburaj(s, STRED)).toBeUndefined()
    expect(postav(s, s.zem.indexOf('v'), 'dom')).toBeUndefined()
    expect(postav(s, s.zem.indexOf('l'), 'hrad')).toBeUndefined()
  })
  it('pole dá najviac na jeseň a v zime nič, pri vode viac', () => {
    const s = novy(9)
    const suche = s.zem.findIndex((z, i) => z === 'l' && pocet(s.zem, i, 'v') === 0)
    const pri = s.zem.findIndex((z, i) => z === 'l' && pocet(s.zem, i, 'v') > 0)
    expect(['jar', 'leto', 'jesen', 'zima'].map((o) => vynos(s, suche, 'pole', o as never).jedlo)).toEqual([1, 3, 4, 0])
    expect(vynos(s, pri, 'pole', 'jesen').jedlo).toBe(5)
    expect([0, 3, 6, 9, 12].map(obdobie)).toEqual(['jar', 'leto', 'jesen', 'zima', 'jar'])
  })
  it('uloženie sa vráti rovnaké, poškodené sa odmietne', () => {
    let s = postav(novy(11), okolie(STRED, 1)[0]!, 'dom')!
    s = { ...s, budovy: s.budovy.map((b) => (b?.druh === 'dom' ? { ...b, uroven: 2 as const } : b)), mesiac: 14 }
    expect(rozbal(JSON.parse(JSON.stringify(zbal(s))))).toEqual(s)
    for (const x of [null, 4, {}, { mapa: 'lll' }, { mapa: 'x'.repeat(81) }, { ...(zbal(s) as object), mapa: 'l'.repeat(81) }]) expect(rozbal(x)).toBeUndefined()
  })
})
