// SPDX-License-Identifier: MPL-2.0
import { describe, expect, it } from 'vitest'
import { citajDoplnok, type Dovod, eanKusu, nahodaZo, odoberDoplnok, ohodnot, pripojDoplnok, PREDPONA, STROPY, volnePlu, volnyEan, vzorovaOdpoved, zadanie } from '../src/index'
import { mam, OBCHOD, odmietne } from './pomocky'

const ean = (n: number): string => eanKusu(n, PREDPONA.doplnok)
const med = {
  id: 'kvetovy-med', nazov: 'Kvetový med od školy', oddelenie: 'trvanlive', predaj: 'kusy', ean: ean(1), cena: 650, dph: 19, obsah: { mnozstvo: 500, jednotka: 'g' },
  skladovanie: 'suche', datum: 'trvanlivost', trvanlivost: 720, balenie: 6, nakup: 410, dodavatel: 'velkosklad',
}
const syr = { ...med, id: 'skolsky-syr', nazov: 'Školský syr', predaj: 'vaha', plu: 1000, ean: undefined, obsah: undefined, skladovanie: 'chladene', teplota: { od: 2, do: 8 } }
const cisty = (x: object): object => JSON.parse(JSON.stringify(x)) as object
const doplnok = (zmena: object = {}): object => cisty({
  tvar: 1, id: 'nasa-trieda', nazov: 'Naša trieda', tovar: [med, syr],
  ulohy: [{ id: 'prva', nazov: 'Nákup s medom', cislo: 12, stanica: 'pokladna', zakaznikov: 3, poruchy: ['rozmyslel_si'], tovar: ['kvetovy-med', 'skolsky-syr', 'mlieko', 'chlieb', 'maslo', 'syr'] }],
  obrazky: [{ tovar: 'kvetovy-med', subor: 'kvetovy-med.webp', bajtov: 90_000 }], ...zmena,
})
const zle = (x: unknown, dovod: Dovod, kde?: string): void => {
  const v = citajDoplnok(x)
  odmietne(v, dovod)
  if (kde !== undefined) expect(v.ok ? '' : v.kde).toBe(kde)
}
const sTovarom = (zmena: object): object => doplnok({ tovar: [{ ...med, ...zmena }], ulohy: [], obrazky: [] })

describe('doplnok', () => {
  it('dobrý sa prečíta, pripojí, dá sa z neho hrať a zasa odobrať', () => {
    const d = mam(citajDoplnok(doplnok()))
    const { obchod, ulohy } = mam(pripojDoplnok(OBCHOD, d))
    expect([obchod.predajna.tovar.size, obchod.predajna.podlaEan.get(ean(1))!.id, obchod.predajna.podlaPlu.get(1000)!.id]).toEqual([242, 'nasa-trieda/kvetovy-med', 'nasa-trieda/skolsky-syr'])
    expect(ulohy[0]).toMatchObject({ id: 'nasa-trieda/prva', tovar: ['nasa-trieda/kvetovy-med', 'nasa-trieda/skolsky-syr', 'mlieko', 'chlieb', 'maslo', 'syr'] })
    const z = zadanie(ulohy[0]!.cislo, ulohy[0]!, obchod)
    expect(ohodnot(z, vzorovaOdpoved(z, obchod.predajna), obchod.predajna).listok.every((r) => r.dobre)).toBe(true)
    expect([...mam(odoberDoplnok(obchod, 'nasa-trieda')).predajna.tovar.keys()]).toEqual([...OBCHOD.predajna.tovar.keys()])
    odmietne(pripojDoplnok(obchod, d), 'id_obsadene')
    // Iný doplnok s tým istým menom by sa s prvým zmiešal a nedal by sa odobrať.
    odmietne(pripojDoplnok(obchod, mam(citajDoplnok(sTovarom({ id: 'iny', ean: ean(9) })))), 'id_obsadene')
  })

  it('neznáme pole, zlý typ a chýbajúce pole zhodia celok a povedia kde', () => {
    zle(doplnok({ skript: 'x' }), 'nezname_pole', 'skript')
    zle(sTovarom({ onclick: 'x' }), 'nezname_pole', 'tovar[0].onclick')
    zle(JSON.parse(JSON.stringify(doplnok()).replace('"cena"', '"__proto__":{},"cena"')), 'nezname_pole', 'tovar[0].__proto__')
    zle(sTovarom({ cena: '650' }), 'zly_typ', 'tovar[0].cena')
    zle(sTovarom({ cena: 6.5 }), 'zly_typ', 'tovar[0].cena')
    zle(cisty(sTovarom({ cena: undefined })), 'chyba_pole', 'tovar[0].cena')
    for (const x of [null, 1, 'text', [], [doplnok()]]) zle(x, 'zly_typ')
    zle(doplnok({ tovar: {} }), 'zly_typ', 'tovar')
  })

  it('kód, značka ani adresa sa do textu nedostanú', () => {
    for (const nazov of ['<b>Med</b>', 'Med javascript:alert(1)', 'http://med.sk', 'www.med.sk', 'med.sk', 'data:text/html,x', 'Med\u202Edem', 'Med\u0000', 'Med\nMed', ' ', 'x'.repeat(61)]) zle(sTovarom({ nazov }), 'zly_text', 'tovar[0].nazov')
    for (const nazov of ['Med 0,5 kg č. 2 (lipový)', 'Dr. Múčka & spol. 1.5 l', 'Šťava „Leto“ 100 %']) mam(citajDoplnok(sTovarom({ nazov })))
    for (const subor of ['../med.webp', 'med.svg', 'med.html', 'a/b.webp', 'https://x/med.webp']) zle(doplnok({ obrazky: [{ tovar: 'kvetovy-med', subor, bajtov: 1 }] }), 'zly_text')
  })

  it('novší tvar sa pozná skôr než jeho neznáme polia', () => {
    zle({ tvar: 2, nieco: 'nové' }, 'novsi_tvar', 'tvar')
    for (const t of [0, '1', null, 1.5]) zle(doplnok({ tvar: t }), 'zly_tvar', 'tvar')
    zle(cisty({ ...doplnok(), tvar: undefined }), 'chyba_pole', 'tvar')
  })

  it('stropy', () => {
    const vela = (n: number) => Array.from({ length: n }, (_, i) => ({ ...med, id: `med-${i}`, ean: ean(i) }))
    expect(mam(citajDoplnok(doplnok({ tovar: vela(STROPY.tovaru), ulohy: [], obrazky: [] }))).tovar.length).toBe(300)
    zle(doplnok({ tovar: vela(STROPY.tovaru + 1), ulohy: [], obrazky: [] }), 'privela', 'tovar')
    zle(doplnok({ ulohy: Array.from({ length: 101 }, (_, i) => ({ id: `u-${i}`, nazov: 'U', cislo: 1, stanica: 'ceny' })) }), 'privela', 'ulohy')
    zle(doplnok({ obrazky: [{ tovar: 'kvetovy-med', subor: 'a.webp', bajtov: STROPY.obrazok + 1 }] }), 'mimo_rozsahu')
    zle(doplnok({ tovar: vela(30), ulohy: [], obrazky: vela(30).map((t) => ({ tovar: t.id, subor: `${t.id}.jpg`, bajtov: 200_000 })) }), 'privela', 'obrazky')
  })

  it('tovar musí sám o sebe dávať zmysel', () => {
    zle(cisty(sTovarom({ nazov: undefined })), 'neuplny_tovar', 'tovar[0].nazov')
    zle(cisty(sTovarom({ ean: undefined })), 'neuplny_tovar')
    zle(sTovarom({ ean: eanKusu(1) }), 'kod_kontrola')
    zle(sTovarom({ ean: `${ean(1).slice(0, 12)}${(Number(ean(1)[12]) + 1) % 10}` }), 'kod_kontrola')
    zle(sTovarom({ plu: 120 }), 'mimo_rozsahu')
    zle(sTovarom({ skladovanie: 'chladene' }), 'neuplny_tovar')
    zle(cisty(sTovarom({ trvanlivost: undefined })), 'neuplny_tovar')
    zle(sTovarom({ id: 'Med' }), 'zly_text')
    zle(doplnok({ tovar: [med, { ...med, ean: ean(2) }], ulohy: [], obrazky: [] }), 'id_obsadene', 'tovar[1]')
    zle(doplnok({ obrazky: [{ tovar: 'iny', subor: 'a.webp', bajtov: 1 }] }), 'neznamy_tovar', 'obrazky[0].tovar')
    zle(doplnok({ ulohy: [{ id: 'u', nazov: 'U', cislo: 1, stanica: 'ceny', poruchy: ['mladistvy'] }] }), 'mimo_rozsahu', 'ulohy[0].poruchy')
  })

  it('pri pripojení sa odmietne obsadený kód, sadzba mimo pravidiel, teplé mrazené, neznámy dodávateľ a tovar', () => {
    const skus = (x: object, dovod: Dovod): void => odmietne(pripojDoplnok(OBCHOD, mam(citajDoplnok(x))), dovod)
    skus(doplnok({ tovar: [med, { ...med, id: 'druhy' }], ulohy: [], obrazky: [] }), 'kod_obsadeny')
    skus(sTovarom({ dph: 17 }), 'zla_sadzba')
    skus(sTovarom({ skladovanie: 'mrazene', teplota: { od: -20, do: -10 } }), 'mimo_rozsahu')
    skus(sTovarom({ dodavatel: 'nikto' }), 'neznamy_dodavatel')
    skus(doplnok({ ulohy: [{ id: 'u', nazov: 'U', cislo: 1, stanica: 'pokladna', tovar: ['nic-take'] }] }), 'neznamy_tovar')
  })

  it('Dielňa dostane voľné číslo aj kód', () => {
    expect(volnePlu(OBCHOD.predajna)).toBe(1000)
    const { obchod } = mam(pripojDoplnok(OBCHOD, mam(citajDoplnok(doplnok()))))
    expect(volnePlu(obchod.predajna)).toBe(1001)
    mam(citajDoplnok(sTovarom({ ean: volnyEan(OBCHOD.predajna, nahodaZo(1)) })))
  })
})
