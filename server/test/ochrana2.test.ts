// SPDX-License-Identifier: AGPL-3.0-only
//
// Ochrana 2 na serveri (0026 §4): prechod účtu a rodiny, prihlásenie protokolom 2 a to, že po prechode už nič
// podpísané po starom neplatí. Kto pozná len krivku (`zlodej`), sa nesmie dostať nikam.
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { dekodujZaznam, LIMITY, textAhoj, ZATVORENIE } from '@poznamkovnik/protokol'
import { ahoj, prihlas, Rodina, Spojenie, spravaZaloz, Ucet, zaloz } from './klient'
import { ahoj2, prihlas2, Ucet2, zaloz2 } from './klient2'
import { spustiSkusobnyServer } from './skusobny'
import type { SkusobnyServer } from './skusobny-typy'

let server: SkusobnyServer
let url: string
beforeAll(async () => {
  server = await spustiSkusobnyServer()
  url = server.url
}, 30_000)
afterAll(() => server?.zastav())

const chyba = (kod: string) => ({ typ: 'chyba', kod })
async function ucetSPoznamkou() {
  const ucet = new Ucet()
  const z = ucet.zariadenie()
  const { s } = await zaloz(url, z, ucet.sukromny)
  const obalka = z.obalka(ucet.sukromny)
  await s.posliObalky(0, obalka)
  const u2 = new Ucet2(ucet)
  return { ucet, z, s, p: ucet.sukromny, obalka, u2, z2: u2.zariadenie(z) }
}

describe('ochrana 2: súkromný priestor', () => {
  it('prechod zavrie všetky spojenia, nič nezmaže a ďalej pustí len protokol 2', async () => {
    const { ucet, z, s, p, obalka, z2, u2 } = await ucetSPoznamkou()
    const stare = ucet.zariadenie()
    const { s: druhe } = await prihlas(url, stare, p)
    s.posli({ typ: 'povys', zaznam: u2.karta })
    expect((await s.cakaj('hotovo')).na).toBe('povys')
    expect(await Promise.all([s.zatvorene, druhe.zatvorene])).toEqual([ZATVORENIE.zmenaClenstva, ZATVORENIE.zmenaClenstva])

    // Stará aplikácia sa o tom dozvie už z výzvy a server ju nepustí, ani keby to skúsila.
    const x = await Spojenie.otvor(url, p)
    const vyzva = await x.cakaj('vyzva')
    expect([vyzva.protokol_min, vyzva.protokol_max]).toEqual([1, 2])
    x.posli(ahoj(stare, p, vyzva.nonce))
    expect(await x.chyba()).toMatchObject(chyba('stary_protokol'))

    const { s: nove, odpoved } = await prihlas2(url, z2, p)
    expect(odpoved).toMatchObject({ typ: 'vitaj', rola: 'hlavny', okruhy: [{ okruh: 0, por_max: 1, epocha: 0 }] })
    expect((await nove.daj(0)).obalky.map((o) => Buffer.from(o).toString('hex'))).toEqual([Buffer.from(obalka).toString('hex')])
    // Obálky ostávajú vo formáte 1.
    expect((await nove.posliObalky(0, z.obalka(p))).vysledky).toMatchObject([{ por: 2 }])
    // Zopakovaný prechod je v poriadku, iný druhý kľúč nie.
    nove.posli({ typ: 'povys', zaznam: u2.karta })
    expect((await nove.cakaj('hotovo')).na).toBe('povys')
    nove.posli({ typ: 'povys', zaznam: new Ucet2(ucet).karta })
    expect(await nove.chyba()).toMatchObject(chyba('bez_prava'))
  })

  it('prechod prežije uspanie servera', async () => {
    const { s, p, z2, u2 } = await ucetSPoznamkou()
    s.posli({ typ: 'povys', zaznam: u2.karta })
    await s.zatvorene
    await server.uspi(p)
    expect((await prihlas2(url, z2, p)).odpoved).toMatchObject({ typ: 'vitaj' })
  })

  it('kto má len jeden z dvoch kľúčov, sa neprihlási, nepovýši, nezablokuje ani nezmaže', async () => {
    const { ucet, s, p, z2, u2, z } = await ucetSPoznamkou()
    // Cudzia karta ani karta s podpisom iba krivkou prechod nespustí.
    for (const karta of [new Ucet2(new Ucet()).karta, u2.karta.map((x, i) => (i > 4_000 && i < 4_010 ? x ^ 1 : x))]) {
      s.posli({ typ: 'povys', zaznam: karta })
      expect(await s.chyba()).toMatchObject(chyba('bez_prava'))
    }
    s.posli({ typ: 'povys', zaznam: ucet.karta })
    expect(await s.chyba()).toMatchObject(chyba('nespravne'))
    s.posli({ typ: 'povys', zaznam: u2.karta })
    await s.zatvorene

    const zlodej = new Ucet2(ucet)
    const zz = zlodej.zariadenie()
    expect((await prihlas2(url, zz, p)).odpoved).toMatchObject(chyba('neznamy_clen'))
    // Pravé osvedčenie, ale podpis výzvy bez druhého kľúča, starým účelom alebo pre inú výzvu.
    for (const podpis of [
      (n: Uint8Array) => zz.kluc.podpis(textAhoj(p, n, 2)), (n: Uint8Array) => z2.kluc.podpis(textAhoj(p, n)), () => z2.kluc.podpis(textAhoj(p, new Uint8Array(32), 2)),
    ]) expect((await prihlas2(url, z2, p, (n) => ({ podpis: podpis(n) }))).odpoved).toMatchObject(chyba('neznamy_clen'))
    for (const zmena of [{ osvedcenie: z.osvedcenie }, { protokol: 3 }, { protokol: 1 }]) {
      expect((await prihlas2(url, z2, p, () => zmena)).odpoved.typ).toBe('chyba')
    }
    const { s: moje } = await prihlas2(url, z2, p)
    const obet = u2.zariadenie()
    for (const vyrok of [ucet.vyrokZablokuj(obet.z.id), zlodej.vyrokZablokuj(obet.z.id)]) {
      moje.posli({ typ: 'zablokuj', vyrok })
      expect(await moje.chyba()).toMatchObject(chyba('bez_prava'))
    }
    for (const vyrok of [ucet.vyrokZmaz(p), zlodej.vyrokZmaz(p)]) {
      moje.posli({ typ: 'zmaz_priestor', vyrok })
      expect(await moje.chyba()).toMatchObject(chyba('bez_prava'))
    }
    moje.posli({ typ: 'zablokuj', vyrok: u2.vyrokZablokuj(obet.z.id) })
    expect((await moje.cakaj('hotovo')).na).toBe('zablokuj')
    expect((await prihlas2(url, obet, p)).odpoved).toMatchObject(chyba('zablokovane'))
    moje.posli({ typ: 'zmaz_priestor', vyrok: u2.vyrokZmaz(p) })
    expect(await moje.chyba()).toMatchObject(chyba('zmazany_priestor'))
  })

  it('zariadenie odpojené pred prechodom dostane svoj výrok aj po ňom; kto nemá platný podpis, nedozvie sa nič', async () => {
    const { ucet, s, p, u2 } = await ucetSPoznamkou()
    const odpojene = ucet.zariadenie()
    const vyrok = ucet.vyrokZablokuj(odpojene.id)
    s.posli({ typ: 'zablokuj', vyrok })
    await s.cakaj('hotovo')
    s.posli({ typ: 'povys', zaznam: u2.karta })
    await s.zatvorene
    for (const [zmena, cakam] of [[{}, { kod: 'zablokovane', vyrok: new Uint8Array(vyrok) }], [{ podpis: new Uint8Array(64) }, { kod: 'stary_protokol' }]] as const) {
      const x = await Spojenie.otvor(url, p)
      x.posli(ahoj(odpojene, p, (await x.cakaj('vyzva')).nonce, zmena))
      expect(await x.chyba()).toMatchObject(cakam)
    }
  })

  it('priestor sa dá založiť rovno s ochranou 2 a obnoviť tak po strate servera', async () => {
    const ucet = new Ucet()
    const z2 = new Ucet2(ucet).zariadenie()
    const { s, vyzva, odpoved } = await zaloz2(url, z2, ucet.sukromny)
    expect([vyzva.protokol_min, vyzva.protokol_max, odpoved.typ]).toEqual([1, 2, 'vitaj'])
    await s.zavri()
    expect((await prihlas2(url, z2, ucet.sukromny)).vyzva).toMatchObject({ protokol_min: 1, protokol_max: 2 })
    // Cudzí priestor sa takto obsadiť nedá.
    const obet = new Ucet()
    expect((await zaloz2(url, z2, obet.sukromny)).odpoved).toMatchObject(chyba('bez_prava'))
    expect((await zaloz2(url, z2, obet.sukromny, [], new Ucet2(obet).karta)).odpoved).toMatchObject(chyba('bez_prava'))
  })
})

describe('ochrana 2: rodina', () => {
  async function rodina() {
    const [H, D] = [new Ucet(), new Ucet()]
    const r = new Rodina(H)
    const [zh, zd] = [H.zariadenie(), D.zariadenie()]
    const { s: sh } = await zaloz(url, zh, r.id, r.retaz)
    const pridaj = r.pridaj(H, D, 'dospely')
    sh.posli({ typ: 'clenstvo', n: 1, zaznam: pridaj })
    await sh.cakaj('zaznamy')
    r.retaz.push(pridaj)
    const { s: sd } = await prihlas(url, zd, r.id)
    for (const okruh of [0, 1] as const) sh.posli({ typ: 'odovzdaj_okruh', okruh, pre: D.clen, baliky: [H.balik(r.id, okruh, 0, r.retaz, D.clen, { vznik: 0 })] })
    await sh.cakaj('hotovo')
    await sh.cakaj('hotovo')
    const [H2, D2] = [new Ucet2(H), new Ucet2(D)]
    return { H, D, H2, D2, r, zh, zd, sh, sd, zh2: H2.zariadenie(zh), zd2: D2.zariadenie(zd) }
  }

  it('prechod: všetci sa prihlásia znova, staré balíky zmiznú a prejde len správa podpísaná po novom', async () => {
    const { H, D, H2, D2, r, zd, sh, sd, zh2, zd2 } = await rodina()
    const poznamka = zd.obalka(r.id)
    await sd.posliObalky(0, poznamka)
    // Kto nie je hlavný, a kto nemá karty všetkých, rodinu neprevedie.
    sd.posli({ typ: 'clenstvo', n: 2, zaznam: D2.povys(r, [H2, D2]) })
    expect(await sd.chyba()).toMatchObject(chyba('bez_prava'))
    for (const zaznam of [H2.povys(r, [H2]), H2.povys(r, [H2, new Ucet2(new Ucet())]), new Ucet2(H).povys(r, [H2, D2])]) {
      sh.posli({ typ: 'clenstvo', n: 2, zaznam })
      expect(await sh.chyba()).toMatchObject(chyba('bez_prava'))
    }
    const povys = H2.povys(r, [H2, D2])
    sh.posli({ typ: 'clenstvo', n: 2, zaznam: povys })
    const { od, zaznamy } = await sh.cakaj('zaznamy')
    expect([od, dekodujZaznam(zaznamy[0]!).ukon]).toEqual([2, 'povys'])
    expect(await Promise.all([sh.zatvorene, sd.zatvorene])).toEqual([ZATVORENIE.zmenaClenstva, ZATVORENIE.zmenaClenstva])
    r.retaz.push(povys)

    const h = await prihlas2(url, zh2, r.id)
    expect(h.odpoved).toMatchObject({ typ: 'vitaj', rola: 'hlavny', clenstvo_n: 2 })
    expect(h.odpoved.typ === 'vitaj' && new Set(h.odpoved.chybaju_kluce?.map((x) => `${x.clen}${x.okruh}`))).toEqual(new Set([H, D].flatMap((u) => [`${u.clen}0`, `${u.clen}1`])))
    const d = await prihlas2(url, zd2, r.id)
    expect((await d.s.daj(0)).obalky).toHaveLength(1)
    d.s.posli({ typ: 'daj_kluce', okruh: 0 })
    expect((await d.s.cakaj('kluce')).baliky).toEqual([])
    d.s.posli({ typ: 'daj_clenstvo', od: 0 })
    expect((await d.s.cakaj('zaznamy')).zaznamy).toHaveLength(3)

    // Nová epocha: balík po starom ani od zlodeja neprejde.
    const n = 2
    for (const baliky of [[H.balik(r.id, 0, 1, r.retaz, D.clen)], [new Ucet2(H).balik(r, 0, 1, D2)], [D2.balik(r, 0, 1, D2)]]) {
      h.s.posli({ typ: 'epocha', okruh: 0, nova: 1, n, baliky })
      expect(await h.s.chyba()).toMatchObject(chyba('bez_prava'))
    }
    const balik = H2.balik(r, 0, 1, D2)
    h.s.posli({ typ: 'epocha', okruh: 0, nova: 1, n, baliky: [balik] })
    expect(await d.s.cakaj('nova_epocha')).toMatchObject({ okruh: 0, epocha: 1 })
    d.s.posli({ typ: 'daj_kluce', okruh: 0 })
    expect((await d.s.cakaj('kluce')).baliky).toEqual([new Uint8Array(balik)])
    // Stará epocha je po prechode zatvorená tak ako po odobratí člena.
    expect((await d.s.posliObalky(0, zd.obalka(r.id))).vysledky).toMatchObject([{ kod: 'epocha' }])
    expect((await d.s.posliObalky(0, zd.obalka(r.id, { epocha: 1 }))).vysledky).toMatchObject([{ por: 2 }])

    // Nový člen len s kartou 2.
    const N = new Ucet()
    const N2 = new Ucet2(N)
    h.s.posli({ typ: 'clenstvo', n: 3, zaznam: r.pridaj(H, N, 'dieta') })
    expect(await h.s.chyba()).toMatchObject(chyba('bez_prava'))
    h.s.posli({ typ: 'clenstvo', n: 3, zaznam: H2.zaznam(r, { ukon: 'pridaj', clen: N.clen, rola: 'dieta', karta: N2.karta }) })
    expect((await d.s.cakaj('zaznamy')).od).toBe(3)
    expect((await prihlas2(url, N2.zariadenie(), r.id)).odpoved).toMatchObject({ typ: 'vitaj', rola: 'dieta' })
  })

  it('rodina s ochranou 1 uloží výrok účtu, ktorý už ochranu 2 má', async () => {
    const { H2, D, D2, r, sd } = await rodina()
    const odpojene = D.zariadenie()
    sd.posli({ typ: 'zablokuj', vyrok: H2.vyrokZablokuj(odpojene.id) })
    expect(await sd.chyba()).toMatchObject(chyba('bez_prava'))
    const vyrok = D2.vyrokZablokuj(odpojene.id)
    sd.posli({ typ: 'zablokuj', vyrok })
    await sd.cakaj('hotovo')
    const x = await Spojenie.otvor(url, r.id)
    x.posli(ahoj(odpojene, r.id, (await x.cakaj('vyzva')).nonce))
    // Výrok 2 by aplikácia, ktorá sa hlási po starom, neprečítala; po aktualizácii ho dostane v súkromnom priestore.
    expect(await x.chyba()).toMatchObject(chyba('stary_protokol'))
    expect((await server.sql<{ n: number }>(r.id, 'SELECT count(*) n FROM zablokovane'))[0]!.n).toBe(1)
  })

  it('odobratý člen dostane dôkaz: po novom aj po starom, po prechode aj spred neho; cudzí nedostane nič', async () => {
    const { H, D, H2, D2, r, zh2, zd, sh, zd2 } = await rodina()
    const S = new Ucet()
    const zs = S.zariadenie()
    const pridaj = r.pridaj(H, S, 'dieta')
    sh.posli({ typ: 'clenstvo', n: 2, zaznam: pridaj })
    await sh.cakaj('zaznamy')
    r.retaz.push(pridaj)
    const odober = r.zaznam(H, { ukon: 'odober', clen: S.clen })
    sh.posli({ typ: 'clenstvo', n: 3, zaznam: odober })
    await sh.cakaj('zaznamy')
    r.retaz.push(odober)
    const povys = H2.povys(r, [H2, D2])
    sh.posli({ typ: 'clenstvo', n: 4, zaznam: povys })
    await sh.zatvorene
    r.retaz.push(povys)
    const { s: h } = await prihlas2(url, zh2, r.id)
    const odober2 = H2.zaznam(r, { ukon: 'odober', clen: D.clen })
    h.posli({ typ: 'clenstvo', n: 5, zaznam: odober2 })
    await h.cakaj('zaznamy')
    // Odobratý pred prechodom: stará aj nová aplikácia.
    const x = await Spojenie.otvor(url, r.id)
    x.posli(ahoj(zs, r.id, (await x.cakaj('vyzva')).nonce))
    expect((await x.cakaj('zaznamy')).zaznamy).toHaveLength(4)
    expect(await x.chyba()).toMatchObject(chyba('neznamy_clen'))
    const y = await prihlas2(url, new Ucet2(S).zariadenie(zs), r.id)
    expect(y.odpoved).toMatchObject({ typ: 'zaznamy' })
    expect(await y.s.chyba()).toMatchObject(chyba('neznamy_clen'))
    // Odobratý po prechode: nová dostane dôkaz, stará aktualizáciu.
    const z = await prihlas2(url, zd2, r.id)
    expect(z.odpoved.typ === 'zaznamy' && z.odpoved.zaznamy).toHaveLength(6)
    const v = await Spojenie.otvor(url, r.id)
    v.posli(ahoj(zd, r.id, (await v.cakaj('vyzva')).nonce))
    expect(await v.chyba()).toMatchObject(chyba('stary_protokol'))
    // Kto má len krivku odobratého, ani kto podpíše inú výzvu, sa o rodine nedozvie nič.
    expect((await prihlas2(url, new Ucet2(D).zariadenie(), r.id)).odpoved).toMatchObject(chyba('neznamy_clen'))
    expect((await prihlas2(url, zd2, r.id, () => ({ podpis: zd2.kluc.podpis(textAhoj(r.id, new Uint8Array(32), 2)) }))).odpoved).toMatchObject(chyba('neznamy_clen'))
  })

  it('po prechode sa nikto neprihlási po starom, zlodej jednej krivky ani po novom, a uspanie nič nezmení', async () => {
    const { H, H2, D2, r, zd, sh, zd2 } = await rodina()
    sh.posli({ typ: 'clenstvo', n: 2, zaznam: H2.povys(r, [H2, D2]) })
    await sh.zatvorene
    await server.uspi(r.id)
    const x = await Spojenie.otvor(url, r.id)
    const { nonce, protokol_max } = await x.cakaj('vyzva')
    expect(protokol_max).toBe(2)
    x.posli(ahoj(zd, r.id, nonce))
    expect(await x.chyba()).toMatchObject(chyba('stary_protokol'))
    expect((await prihlas2(url, new Ucet2(H).zariadenie(), r.id)).odpoved).toMatchObject(chyba('neznamy_clen'))
    expect((await prihlas2(url, new Ucet2(new Ucet()).zariadenie(), r.id)).odpoved).toMatchObject(chyba('neznamy_clen'))
    expect((await prihlas2(url, zd2, r.id)).odpoved).toMatchObject({ typ: 'vitaj', rola: 'dospely' })
  })

  it('rodina po prechode sa po strate servera obnoví aj s ním; protokolom 1 sa obnoviť nedá', async () => {
    const { H, H2, D2, r, zh, zh2, zd2 } = await rodina()
    const retaz = [...r.retaz, H2.povys(r, [H2, D2])]
    await server.zabudni(r.id)
    const x = await Spojenie.otvor(url, r.id)
    x.posli(spravaZaloz(zh, r.id, (await x.cakaj('vyzva')).nonce, retaz, H.karta))
    expect(await x.chyba()).toMatchObject(chyba('bez_prava'))
    expect((await zaloz2(url, zh2, r.id, retaz, H.karta)).odpoved).toMatchObject({ typ: 'vitaj', rola: 'hlavny', clenstvo_n: 2 })
    expect((await prihlas2(url, zd2, r.id)).odpoved).toMatchObject({ typ: 'vitaj', rola: 'dospely' })
    const y = await Spojenie.otvor(url, r.id)
    y.posli(ahoj2(new Ucet2(H).zariadenie(), r.id, (await y.cakaj('vyzva')).nonce))
    expect(await y.chyba()).toMatchObject(chyba('neznamy_clen'))
  })

  it('rodina s 12 členmi: prechod, výmena kľúčov pre všetkých aj obnova po strate servera prejdú limitmi správ', async () => {
    const ucty = Array.from({ length: LIMITY.clenovRodiny }, () => new Ucet())
    const H = ucty[0]!
    const r = new Rodina(H)
    for (const u of ucty.slice(1)) r.retaz.push(r.pridaj(H, u, 'dospely'))
    const zh = H.zariadenie()
    const { s } = await zaloz(url, zh, r.id, r.retaz)
    const u2 = ucty.map((u) => new Ucet2(u))
    const [H2, posledny] = [u2[0]!, u2.at(-1)!]
    const povys = H2.povys(r, u2)
    expect(povys.length).toBeGreaterThan(75_000)
    s.posli({ typ: 'clenstvo', n: 12, zaznam: povys })
    expect((await s.cakaj('zaznamy')).zaznamy).toEqual([new Uint8Array(povys)])
    await s.zatvorene
    r.retaz.push(povys)
    const zh2 = H2.zariadenie(zh)
    const { s: h } = await prihlas2(url, zh2, r.id)
    const baliky = u2.map((u) => H2.balik(r, 0, 1, u))
    h.posli({ typ: 'epocha', okruh: 0, nova: 1, n: 12, baliky })
    expect(await h.cakaj('nova_epocha')).toMatchObject({ okruh: 0, epocha: 1 })
    const over = async () => {
      const { s: p, odpoved } = await prihlas2(url, posledny.zariadenie(), r.id)
      expect(odpoved).toMatchObject({ typ: 'vitaj', rola: 'dospely', clenstvo_n: 12 })
      p.posli({ typ: 'daj_clenstvo', od: 0 })
      expect((await p.cakaj('zaznamy')).zaznamy).toHaveLength(13)
      return p
    }
    const p = await over()
    p.posli({ typ: 'daj_kluce', okruh: 0 })
    expect((await p.cakaj('kluce')).baliky).toEqual([new Uint8Array(baliky.at(-1)!)])
    await server.zabudni(r.id)
    expect((await zaloz2(url, zh2, r.id, r.retaz, H.karta)).odpoved).toMatchObject({ typ: 'vitaj', rola: 'hlavny', clenstvo_n: 12 })
    await over()
  })
})
