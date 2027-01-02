// SPDX-License-Identifier: MPL-2.0
import { describe, expect, it } from 'vitest'
import csZnenie from '../../obsah/recepty/cs.json'
import skZnenie from '../../obsah/recepty/sk.json'
import surove from '../../obsah/recepty/zbierka.json'
import { CASTI, castVlastneho, odhadniCast, rozdelNaCasti, sCastou, zvolenaCast } from '../src/moduly/recepty/kategorie'
import { rozoberSuroviny } from '../src/moduly/recepty/suroviny'
import { castZbierky, novyZoZbierky, type UdajeReceptu, type ZnenieReceptu, zlozZbierku } from '../src/moduly/recepty/zbierka'

const udaje = surove as Record<string, UdajeReceptu>
const zbierka = [skZnenie, csZnenie].map((z) => zlozZbierku(udaje, z as Record<string, ZnenieReceptu>, 'zdroj'))
const recept = (nazov: string, suroviny = '') => ({ nazov, suroviny: rozoberSuroviny(suroviny.replaceAll(';', '\n')).map((s, i) => ({ ...s, id: `s${i}` })) })

describe('časti zoznamu receptov', () => {
  it('každý recept zbierky je práve v jednej časti a žiadna nie je prázdna', () => {
    const casti = rozdelNaCasti(zbierka[0]!, (r) => castZbierky(r.udaje))
    expect(casti.map((c) => c.cast)).toEqual(CASTI.filter((c) => c !== 'ine'))
    const vsetky = casti.flatMap((c) => c.recepty.map((r) => r.id))
    expect(vsetky).toHaveLength(zbierka[0]!.length)
    expect(new Set(vsetky)).toEqual(new Set(zbierka[0]!.map((r) => r.id)))
    // Časť s jedným či dvoma receptami by zoznam len drobila.
    for (const c of casti) expect(c.recepty.length, c.cast).toBeGreaterThanOrEqual(5)
    expect(Object.fromEntries(casti.map((c) => [c.cast, c.recepty.length]))).toEqual({ polievky: 16, s_masom: 39, bez_masa: 23, prilohy: 14, ranajky: 22, pecivo: 8, sladke: 30 })
  })
  it('časť „bez mäsa“ je naozaj bez neho a v časti s mäsom nie je nič označené „bez mäsa“', () => {
    for (const r of zbierka[0]!) {
      const cast = castZbierky(r.udaje)
      if (cast === 'bez_masa') expect(r.udaje.bez_masa, r.nazov).toBe(true)
      if (cast === 's_masom') expect(r.udaje.bez_masa, r.nazov).toBeUndefined()
    }
  })
  it('kópia zo zbierky je v tej istej časti ako predloha, aj tá, ktorú pridala staršia verzia bez štítka', () => {
    for (const r of zbierka.flat()) {
      expect(castVlastneho({ ...recept('Premenovaný'), stitky: novyZoZbierky(r).stitky }), r.nazov).toBe(castZbierky(r.udaje))
      expect(odhadniCast(r), r.nazov).toBe(castZbierky(r.udaje))
    }
  })
  it('voľba človeka má prednosť pred odhadom, cudzie štítky ostanú a z dvoch naraz platí všade tá istá', () => {
    const gulas = recept('Guláš', '1 kg hovädzieho mäsa')
    expect(castVlastneho({ ...gulas, stitky: [] })).toBe('s_masom')
    expect(castVlastneho({ ...gulas, stitky: sCastou(['iny'], 'polievky') })).toBe('polievky')
    expect(sCastou(['iny', 'cast:sladke', 'cast:nieco-novsie'], 'ine')).toEqual(['iny', 'cast:ine'])
    expect(zvolenaCast(['cast:sladke', 'cast:polievky'])).toBe(zvolenaCast(['cast:polievky', 'cast:sladke']))
    expect(zvolenaCast(['cast:nieco-novsie'])).toBeUndefined()
  })
  it.each([
    ['Babkin guláš', '', 's_masom'],
    ['Fazuľový guláš', 'fazuľa;údená paprika', 'bez_masa'],
    ['Karfiolové rezne', '1 karfiol;2 vajcia', 'bez_masa'],
    ['Rezne', '4 rezne', 's_masom'],
    ['Nedeľný obed', '', 'ine'],
    ['Slepačí vývar', '', 'polievky'],
    ['Koláč s čokoládovou polevou', 'múka;prášok do pečiva', 'sladke'],
    ['Zemiakový šalát', 'zemiaky', 'prilohy'],
    ['Šalát s tuniakom', 'tuniak;šalát', 's_masom'],
    ['Ryžový nákyp', 'ryža;mlieko', 'sladke'],
    ['Avokádový toast', 'avokádo', 'ranajky'],
    ['Cícer po indicky', 'cícer;garam masala;mletá paprika', 'bez_masa'],
    ['Vegetariánska lazaňa', 'cuketa;údené tofu', 'bez_masa'],
    ['Domáci chlieb', 'múka;droždie', 'pecivo'],
    ['Těstoviny se smetanou', 'těstoviny;prášek do pečení', 'bez_masa'],
    ['Bramborák', 'brambory', 'bez_masa'],
    ['Tomato soup', 'tomatoes', 'polievky'],
    ['Chicken curry', 'chicken breast', 's_masom'],
    ['Pasta', 'pasta;minced garlic', 'bez_masa'],
    ['Mashed potatoes', 'potatoes', 'prilohy'],
    ['Kürbissuppe', 'Kürbis', 'polievky'],
    ['Schweinebraten', 'Schweineschulter', 's_masom'],
    ['Nudelauflauf', 'Nudeln;Öl zum Braten;gehackte Petersilie', 'bez_masa'],
    ['Kartoffelsalat', 'Kartoffeln', 'prilohy'],
    ['Rührei', 'Eier', 'ranajky'],
    ['Борщ', 'свёкла;говядина', 'polievky'],
    ['Котлеты', 'фарш', 's_masom'],
    ['Вареники с картошкой', 'картофель;мука;куриное яйцо', 'bez_masa'],
    ['Шарлотка', 'яблоки', 'sladke'],
  ])('odhad: „%s“ (%s) → %s', (nazov, suroviny, cast) => {
    expect(odhadniCast(recept(nazov, suroviny))).toBe(cast)
  })
})
