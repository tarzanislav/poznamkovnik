// SPDX-License-Identifier: MPL-2.0
import { describe, expect, it } from 'vitest'
import texty from '../../../obsah/predajna/texty-sk.json'
import {
  CHYBY_CENOVKY, CHYBY_PRIJMU, CHYBY_SKLADU, CINNOSTI, citajUlohy, DOVODY, DOVODY_OBJEDNAVKY, DRUHY_POHYBU, KONTROLY, OBALY, ODDELENIA, overDodavatelov, PRICINY, pravidlo, RECI,
  ROZHODNUTIA, rozborKodu, SKLADOVANIA, SPOSOBY, STANICE, VSETKY_PORUCHY, VYSLEDKY_OBJEDNAVKY,
} from '../src/index'
import { DNESNA, mam, odmietne, PRAVIDLA, TOVAR } from './pomocky'

const kluce = (x: object): string[] => Object.keys(x).sort()

describe('obsah', () => {
  it('každý tovar má názov, platný a jedinečný kód alebo číslo na váhe', () => {
    for (const t of TOVAR) expect((texty.tovar as Record<string, string>)[t.id], t.id).toMatch(/^\S.*\S$/)
    for (const co of ['id', 'ean', 'plu'] as const) {
      const maju = TOVAR.flatMap((t) => (t[co] === undefined ? [] : [t[co]]))
      expect(new Set(maju).size, co).toBe(maju.length)
    }
    for (const t of TOVAR) if (t.ean) expect(mam(rozborKodu(t.ean))).toEqual({ druh: 'kus', ean: t.ean })
  })

  it('názov je ako na cenovke: po slovensky, krátky, bez bodky na konci a každý iný', () => {
    const nazvy = Object.entries(texty.tovar)
    // Raz sa sem dostali anglické opisy obrázkov zo zadaní pre ChatGPT.
    const anglicke = new Set('an and bag bottle box bread can carton clear cup four glass in jar large of one pack paper plastic roll rolls small the three tray two white with'.split(' '))
    for (const [id, nazov] of nazvy) {
      expect(nazov.length, id).toBeLessThanOrEqual(32)
      expect(nazov, id).not.toMatch(/[.…]$/)
      expect(nazov.toLowerCase().split(/[^\p{L}]+/u).filter((slovo) => anglicke.has(slovo)), id).toEqual([])
      expect(nazov[0], id).toBe(nazov[0]!.toLocaleUpperCase('sk'))
    }
    expect(new Set(nazvy.map(([, n]) => n)).size).toBe(nazvy.length)
    expect(kluce(texty.tovar)).toEqual(TOVAR.map((t) => t.id).sort())
  })

  it('všetko, čo logika vie povedať, má text a nič navyše tam nie je', () => {
    const { situacie, nebezpecenstva, zariadenia } = DNESNA.ulohy
    const ma: Readonly<Record<string, readonly string[]>> = {
      oddelenia: ODDELENIA, dovody: DOVODY, obaly: OBALY, sposoby: SPOSOBY, skladovanie: SKLADOVANIA, datumy: ['spotrebujte', 'trvanlivost', 'bez'], pohyby: DRUHY_POHYBU, priciny: PRICINY,
      rozhodnutia: ROZHODNUTIA, chyby_prijmu: CHYBY_PRIJMU, chyby_skladu: CHYBY_SKLADU, chyby_cenovky: CHYBY_CENOVKY, dovody_objednavky: DOVODY_OBJEDNAVKY, vysledky_objednavky: VYSLEDKY_OBJEDNAVKY,
      priklady: ['predajna_cena', 'dan', 'prirazka', 'marza', 'jednotkova', 'zlava'], stanice: STANICE, poruchy: VSETKY_PORUCHY, cinnosti: CINNOSTI, kontroly: Object.keys(KONTROLY), reci: RECI,
      situacie: situacie.map((x) => x.id), kroky: [...new Set(situacie.flatMap((x) => [...x.postup, ...x.zle]))], nebezpecenstva: [...nebezpecenstva.predajna, ...nebezpecenstva.sklad],
      zariadenia: zariadenia.map((x) => x.id),
    }
    for (const [cast, kluce_] of Object.entries(ma)) expect(kluce((texty as unknown as Record<string, object>)[cast]!), cast).toEqual([...kluce_].sort())
    expect(kluce(texty)).toEqual(['doklad', 'jazyk', 'tovar', 'tvar', ...Object.keys(ma)].sort())
    for (const k of Object.values(texty.kontroly)) expect(kluce(k)).toEqual(['dobre', 'zle'])
  })

  it('žiakovi sa tyká, pokladníkovi zákazník vyká a nikde nie je rod v zátvorke', () => {
    const pre = { ...texty.dovody, ...texty.kroky, ...Object.fromEntries(Object.entries(texty.kontroly).map(([k, v]) => [k, `${v.dobre} ${v.zle}`])), ...texty.priklady }
    const slova = (v: string): readonly string[] => v.toLowerCase().split(/[^\p{L}]+/u)
    const vykanie = /^(vy|vás|vám|váš|ste|.+(ajte|ujte|ite|jte|ňte|ďte))$/
    for (const [k, v] of Object.entries(pre)) {
      expect(slova(v).filter((x) => vykanie.test(x)), k).toEqual([])
      expect(v, k).not.toMatch(/\((a|la|á)\)/)
    }
    for (const [k, v] of Object.entries(texty.reci)) expect(slova(v).filter((x) => /^(ty|ťa|ti|tebe|tvoj|máš|môžeš)$/.test(x)), k).toEqual([])
  })

  it('dodávatelia a úlohy prejdú tým istým prísnym čítaním a tovar má od koho prísť', () => {
    mam(overDodavatelov(DNESNA.predajna, DNESNA.dodavatelia))
    odmietne(citajUlohy({ tvar: 1, zakaznici: [], situacie: [], nebezpecenstva: {}, zariadenia: [] }), 'mimo_rozsahu')
    for (const s of DNESNA.ulohy.situacie) expect(s.zle.filter((k) => s.postup.includes(k)), s.id).toEqual([])
  })

  it('sladké a slané má sadzbu sladkostí, predajná cena je nad nákupnou', () => {
    for (const t of TOVAR) {
      if (t.oddelenie === 'sladke-slane') expect(t.dph, t.id).toBe(mam(pravidlo(PRAVIDLA, 'dph_sladkosti')))
      expect(t.cena * 100, t.id).toBeGreaterThan(t.nakup * (100 + t.dph))
    }
  })
})
