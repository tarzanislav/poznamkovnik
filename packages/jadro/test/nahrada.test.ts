// SPDX-License-Identifier: MPL-2.0
import { LoroDoc, LoroMap } from 'loro-crdt'
import { describe, expect, test } from 'vitest'
import { KOD_NAHRADY, otvorNahradu, ovladanieNahrady, ZACHRANNY_KOD_NAHRADY } from '../src/nahrada'
import { normalizujNazov, noveId, poradieMedzi } from '../src/pomocky'
import type { Jadro } from '../src/rozhranie'

async function ukazka(): Promise<Jadro> {
  const s = await otvorNahradu({ oneskorenie: 0 })
  if (s.stav !== 'pripravene') throw new Error(s.stav)
  return s.jadro
}

describe('náhrada jadra', () => {
  test('ukážka má súkromný priestor, rodinu s tromi členmi a predvolené zošity', async () => {
    const j = await ukazka()
    expect(j.rodina.clenovia.hodnota()).toHaveLength(3)
    expect((await j.sukromny!.poznamky.zosity.vsetky.pripravene()).map((z) => z.id)).toEqual([
      'zosit-domov',
      'zosit-rodina',
      'zosit-skola',
      'zosit-ja',
    ])
    const rodina = j.rodina.priestor.hodnota()!
    const nakup = rodina.zoznamy.predvoleny.hodnota()
    expect(rodina.zoznamy.polozky(nakup).hodnota().length).toBeGreaterThan(3)
  })

  test('sledovanie: najprv predbežná hodnota, potom načítaná', async () => {
    const j = await ukazka()
    const videne: [number, boolean][] = []
    const h = j.sukromny!.poznamky.hlavicky
    h.subscribe((x) => videne.push([x.length, h.nacitane()]))
    await h.pripravene()
    expect(videne).toEqual([[0, false], [4, true]])
  })

  test('poznámka: vytvor, uprav, píš, zmaž, vráť, presuň', async () => {
    const j = await ukazka()
    const p = j.sukromny!.poznamky
    const z = await p.vytvor({ nazov: 'A', text: 'jeden' })
    await p.uprav(z.id, { farba: 3, zosit: 'zosit-ja' })
    await p.uprav(z.id, { farba: null })
    expect((await p.jedna(z.id).pripravene())!.farba).toBeUndefined()
    const o = await p.otvor(z.id)
    expect(o.dokument).toBeInstanceOf(LoroDoc)
    expect((o.kontajner as LoroMap).get('nodeName')).toBe('telo')
    o.oznamPisanie()
    ovladanieNahrady(j).zmenaPoznamkyZInehoZariadenia(z.id, 'dva')
    expect(o.cakajuceZmeny.hodnota()).toBe(1)
    await o.pouziCakajuce()
    expect(o.cakajuceZmeny.hodnota()).toBe(0)
    expect(p.jedna(z.id).hodnota()!.uryvok).toBe('jeden\ndva')
    await o.zatvor()
    const v = await p.zmaz(z.id)
    expect(p.hlavicky.hodnota().some((x) => x.id === z.id)).toBe(false)
    await v.vrat()
    expect(p.hlavicky.hodnota().some((x) => x.id === z.id)).toBe(true)
    const rodina = j.rodina.priestor.hodnota()!
    const nova = await p.presun(z.id, { priestor: rodina.info.hodnota().id, okruh: 'dospeli' })
    expect(await rodina.poznamky.text(nova)).toBe('jeden\ndva')
    expect(p.kos.hodnota().some((x) => x.id === z.id)).toBe(true)
  })

  test('zoznam: položky, odškrtnutie, presun, zmazanie odškrtnutých a vrátenie', async () => {
    const j = await ukazka()
    const z = j.sukromny!.zoznamy
    const h = await z.hlavicky.pridaj({ nazov: 'X', triedenie: 'rucne' })
    await z.pridajPolozky(h.id, [{ nazov: 'a' }, { nazov: 'b' }, { nazov: 'c' }])
    const nazvy = (): string => z.polozky(h.id).hodnota().map((x) => x.nazov).join('')
    const [a, , c] = z.polozky(h.id).hodnota()
    await z.presunPolozku(h.id, c!.id, a!.id)
    expect(nazvy()).toBe('cab')
    await z.odskrtni(h.id, a!.id, true)
    await z.hlavicky.vsetky.pripravene()
    expect(z.hlavicky.jeden(h.id).hodnota()).toMatchObject({ pocetPoloziek: 3, pocetOdskrtnutych: 1 })
    const v = await z.zmazOdskrtnute(h.id)
    expect(nazvy()).toBe('cb')
    await v.vrat()
    expect(nazvy()).toBe('cab')
  })

  test('modul, ktorý ešte nie je, vyhodí jasnú chybu', async () => {
    const j = await ukazka()
    expect(() => j.sukromny!.recepty).toThrowError(expect.objectContaining({ kod: 'este_nie_je' }))
    expect(() => j.sukromny!.zdravie).toThrowError(expect.objectContaining({ kod: 'este_nie_je' }))
  })

  test('párovanie: tri nesprávne kódy ho zrušia, správny pridá člena', async () => {
    const j = await ukazka()
    const pokaz = await j.ucet.ukazQr('clen')
    await new Promise((s) => setTimeout(s, 5))
    for (let i = 0; i < 3; i++) await expect(pokaz.potvrd({ kod: '000000' })).rejects.toMatchObject({ kod: 'neplatne' })
    expect(pokaz.stav.hodnota().krok).toBe('zlyhalo')
    const dobre = await j.ucet.ukazQr('clen')
    await new Promise((s) => setTimeout(s, 5))
    await dobre.potvrd({ kod: KOD_NAHRADY, rola: 'dieta' })
    expect(j.rodina.clenovia.hodnota()).toHaveLength(4)
    await expect(j.ucet.prijmiQr(dobre.qr!, 'zariadenie')).rejects.toMatchObject({ kod: 'neplatne' })
  })

  test('čisté zariadenie: nový účet, záchranný kód, QR', async () => {
    const s = await otvorNahradu({ oneskorenie: 0, zaciatok: 'prazdne' })
    if (s.stav !== 'prazdne') throw new Error(s.stav)
    const j = await s.zaciatok.novyUcet()
    expect(j.rodina.priestor.hodnota()).toBeUndefined()
    await expect(s.zaciatok.obnovZKodu('zle')).rejects.toMatchObject({ kod: 'neplatne' })
    await s.zaciatok.obnovZKodu(ZACHRANNY_KOD_NAHRADY.toLowerCase())
    const { parovanie, dokoncene } = await s.zaciatok.ukazQr({ kto: 'moje' })
    await new Promise((x) => setTimeout(x, 5))
    expect(parovanie.stav.hodnota()).toMatchObject({ krok: 'caka_na_potvrdenie', kontrolnyKod: KOD_NAHRADY })
    await expect(parovanie.potvrd()).rejects.toMatchObject({ kod: 'neplatne' })
    await parovanie.potvrd({ kod: KOD_NAHRADY })
    expect((await dokoncene).rodina.priestor.hodnota()).toBeDefined()
  })

  test('hľadanie bez diakritiky vráti zhody v úryvku', async () => {
    const j = await ukazka()
    const [v] = await j.hladanie.hladaj('ziarovk')
    expect(v).toMatchObject({ druh: 'polozka', nazov: 'Žiarovky' })
    const [od, dlzka] = v!.zhody[0]!
    expect(v!.uryvok.slice(od, od + dlzka)).toBe('Žiarovk')
  })
})

describe('pomôcky', () => {
  test('poradieMedzi vždy vloží medzi', () => {
    const k = [poradieMedzi()]
    for (let i = 0; i < 300; i++) {
      const kde = (i * 7919) % (k.length + 1)
      const nove = poradieMedzi(k[kde - 1], k[kde])
      k.splice(kde, 0, nove)
    }
    expect([...k].sort((a, b) => (a < b ? -1 : 1))).toEqual(k)
    expect(new Set(k).size).toBe(k.length)
    expect(poradieMedzi('V', 'V') > 'V').toBe(true)
  })

  test('ostatné', () => {
    expect(normalizujNazov('  Žiarovky   E27 ')).toBe('ziarovky e27')
    expect(noveId(0)).toMatch(/^00000000-0000-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
  })
})
