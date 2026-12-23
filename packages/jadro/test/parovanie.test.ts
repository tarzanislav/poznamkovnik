// SPDX-License-Identifier: MPL-2.0
//
// Skupina P z docs/testy-jadra.md: účet, párovanie, záchranný kód, zablokovanie.

import { type Bajty, bajtyNaText, naB64, naHex, textNaBajty, zB64, type SpravaServera } from '@poznamkovnik/protokol'
import { describe, expect, test, vi } from 'vitest'
import { Chyba } from '../src/chyby'
import type { Jadro, Parovanie } from '../src/rozhranie'
import { overKartu, vyrobKartu, vyrobOsvedcenie } from '../src/sifrovanie/karta'
import { kluceUctu, noveKluceZariadenia } from '../src/sifrovanie/kluce'
import { aadUctu, aadVstupu, cerstvyPar, KanalParovania, dekodujQr, type KontrolneKody, kodujQr, kontrolneKody, novyObsahQr, odtlacokUvodu } from '../src/sifrovanie/parovanie'
import { nahodne } from '../src/sifrovanie/primitiva'
import { vyrokZablokuj, vyrokZmazPriestor } from '../src/sifrovanie/vyroky'
import { kodNaText, novyKod } from '../src/sifrovanie/zachrana'
import { zapecat } from '../src/sifrovanie/zapecat'
import { nacitajJson } from '../src/ulozisko/uschova'
import { dobehni, kym, pockaj, posun, simulovanyCas } from './pomocky/cas'
import { nazvy, polozky, rodina, rodinny, sukromny } from './pomocky/scenare'
import { type Ramec, ServerVPamati } from './pomocky/server'
import { dokonciParovanie, naKrok, sparuj, spojQr, stav, Zariadenie, zosynchronizovane } from './pomocky/zariadenie'

simulovanyCas()

async function ucet(s = new ServerVPamati(), meno = 'A'): Promise<{ s: ServerVPamati; a: Zariadenie }> {
  const a = new Zariadenie(meno, s)
  await a.novyUcet('Mama')
  await pockaj(sukromny(a).poznamky.vytvor({ nazov: 'poznámka A', text: 'obsah' }))
  await zosynchronizovane(a)
  return { s, a }
}
const mena = async (z: Zariadenie): Promise<string[]> => (await pockaj(sukromny(z).poznamky.hlavicky.pripravene())).map((x) => x.nazov).sort()

/** Žiadne z tajomstiev zariadenia nie je v zachytenej sieti ani ako hex, ani ako base64url. */
function bezTajomstiev(s: ServerVPamati, a: Zariadenie, od = 0): void {
  const { ucet: u } = a.jadro.toto
  const tajomstva = [u.koren, u.sukromny.kluc, u.sukromny.semienko]
  const rodina = a.jadro.zlozkaRodiny?.stav?.kluce.okruhy
  for (const o of [rodina?.[0], rodina?.[1]]) if (o !== undefined) tajomstva.push(o.semienko, ...o.kluce.map((k) => Uint8Array.from(k.kluc)))
  const siet = s.ramce.slice(od).map((r) => (typeof r.data === 'string' ? r.data : naHex(r.data))).join('|')
  const texty = s.ramce.slice(od).map((r) => (typeof r.data === 'string' ? r.data : new TextDecoder().decode(r.data))).join('|')
  for (const t of tajomstva) {
    expect(siet).not.toContain(naHex(t))
    expect(texty).not.toContain(naB64(t))
  }
}

/**
 * Číslice oboch strán vypočítané zo zachytenej schránky. Kto pozná `T` z QR kódu, vie to tiež; v testoch
 * ide o stranu, ktorá pravidlá obchádza a súhlas pošle skôr, než jej číslice niekto ukáže.
 */
function kodyZoSchranky(s: ServerVPamati, qr: string): KontrolneKody {
  const q = dekodujQr(qr)!
  const ramce = s.ramce.filter((r) => r.url.endsWith(q.schranka) && r.smer === 'na_server' && typeof r.data !== 'string')
  const [zavazokSnimajuceho, cisloUkazujuceho, odhalenie] = ramce.map((r) => r.data as Bajty)
  const snima = new KanalParovania(q, 'ukazuje')
  const ukazuje = new KanalParovania(q, 'snima')
  snima.otvor(zavazokSnimajuceho!)
  const ru = zB64(String(ukazuje.otvor(cisloUkazujuceho!)['cislo']), 32)
  const rs = zB64(String(snima.otvor(odhalenie!)['cislo']), 32)
  return kontrolneKody(q.t, odtlacokUvodu(zavazokSnimajuceho!, cisloUkazujuceho!, rs, ru))
}

describe('párovanie a záchrana', () => {
  test('P1 párovanie v oboch smeroch', async () => {
    for (const snima of ['nove', 'stare'] as const) {
      const { s, a } = await ucet()
      const b = new Zariadenie('B', s)
      await sparuj(a, b, snima)
      await zosynchronizovane(a, b)
      expect(await stav(b)).toEqual(await stav(a))
      expect(await mena(b)).toEqual(['poznámka A'])
      await posun(12_000)
      expect(a.udalost('nove_zariadenie').map((u) => u.zariadenie.nazov)).toEqual(['B'])
      expect(b.udalost('nove_zariadenie')).toEqual([])
      expect(b.jadro.ucet.zariadenia.hodnota().map((z) => [z.nazov, z.totoZariadenie]).sort()).toEqual([['A', false], ['B', true]])
      // Záchranný kód poznajú obe zariadenia.
      expect(await pockaj(b.jadro.ucet.zachrannyKod())).toBe(await pockaj(a.jadro.ucet.zachrannyKod()))
      bezTajomstiev(s, a)
    }
  })

  test('P2 útočník na serveri: zmena, zahodenie, zdvojenie, cudzia správa', async () => {
    const { s, a } = await ucet()
    const pokus = async (uprav: (r: Ramec, poradie: number) => Ramec['data'][] | undefined, smieVzniknut = false): Promise<string> => {
      const n = new Zariadenie(`N${Math.floor(performance.now() * 1000)}`, s)
      const z = await n.zaciatok()
      let poradie = 0
      s.filter = (r) => {
        if (!r.url.includes('/k/') || r.smer !== 'na_server' || typeof r.data === 'string') return undefined
        const data = uprav(r, poradie++)
        return data === undefined ? undefined : { data }
      }
      const { odovzdava, prijima, dokoncene } = await spojQr(a, z, 'zariadenie', { kto: 'moje' })
      const priebeh = (async () => {
        await dokonciParovanie(odovzdava, prijima)
        n.prevezmi(await dokoncene)
      })()
      let vysledok = 'dobre'
      await pockaj(priebeh, 400_000).catch(() => (vysledok = 'zlyhalo'))
      s.filter = undefined
      await Promise.all([odovzdava.zrus(), prijima.zrus()])
      if (vysledok === 'dobre') {
        await zosynchronizovane(a, n)
        expect(await stav(n)).toEqual(await stav(a))
        await pockaj(n.jadro.zatvor())
      } else if (!smieVzniknut) {
        expect(n.uschova.obsah.has('zariadenie')).toBe(false)
      }
      return vysledok
    }
    expect(await pokus(() => undefined)).toBe('dobre')
    // Päť správ párovania: záväzok, číslo, odhalenie, súhlas, tajomstvá (a potvrdenie).
    for (let k = 0; k < 5; k++) {
      const zmen = (r: Ramec, i: number): Ramec['data'][] | undefined => {
        if (i !== k) return undefined
        const b = Uint8Array.from(r.data as Uint8Array)
        b[30]! ^= 1
        return [b]
      }
      expect(await pokus(zmen), `zmenený bajt v správe ${k}`).toBe('zlyhalo')
      expect(await pokus((_, i) => (i === k ? [] : undefined)), `zahodená správa ${k}`).toBe('zlyhalo')
      const zdvojena = await pokus((r, i) => (i === k ? [r.data, r.data] : undefined), true)
      // Zdvojená správa prerušenie len oneskorí: tajomstvá dostalo pravé zariadenie po opísaní kódu.
      expect(['dobre', 'zlyhalo']).toContain(zdvojena)
    }
    // Správa z iného párovania.
    const cudzia = new KanalParovania(novyObsahQr('zariadenie'), 'snima').zasifruj({ typ: 'suhlas' })
    expect(await pokus((r, i) => (i === 3 ? [cudzia] : undefined))).toBe('zlyhalo')
    bezTajomstiev(s, a)
  }, 120_000)

  test('P2 kto pozná T aj celý záznam, tajomstvá neotvorí; vymenená prvá správa nesedí so záväzkom', async () => {
    const { s, a } = await ucet()
    const b = new Zariadenie('B', s)
    const od = s.ramce.length
    const z = await b.zaciatok()
    const { odovzdava, prijima, dokoncene } = await spojQr(a, z, 'zariadenie', { kto: 'moje' })
    const q = dekodujQr(odovzdava.qr!)!
    // Čo zariadenia do kanála naozaj vložili.
    const spravy: Record<string, unknown>[] = []
    const { zasifruj } = KanalParovania.prototype
    const spion = vi.spyOn(KanalParovania.prototype, 'zasifruj').mockImplementation(function (this: KanalParovania, m: object) {
      spravy.push(m as Record<string, unknown>)
      return zasifruj.call(this, m)
    })
    await dokonciParovanie(odovzdava, prijima)
    b.prevezmi(await pockaj(dokoncene))
    spion.mockRestore()
    expect(spravy.map((m) => m['typ'])).toEqual(['zavazok', 'cislo', 'odhalenie', 'suhlas', 'tajomstva', 'hotovo'])
    // Útočník s T si prečíta úvod, správy po číslicach už nie…
    const kanaly = { A: new KanalParovania(q, 'snima'), B: new KanalParovania(q, 'ukazuje') }
    const precitane = s.ramce.slice(od).flatMap((r) => {
      if (!r.url.includes('/k/') || r.smer !== 'na_server' || typeof r.data === 'string') return []
      try {
        return [kanaly[r.kto as 'A' | 'B'].otvor(r.data)['typ']]
      } catch {
        return ['?']
      }
    })
    expect(precitane).toEqual(['zavazok', 'cislo', 'odhalenie', '?', '?', '?'])
    // …a ani keby celý kanál prečítal, tajomstvá sú zapečatené pre nové zariadenie.
    const cely = JSON.stringify(spravy)
    const { koren } = a.jadro.toto.ucet
    expect(cely).not.toContain(naB64(koren))
    expect(cely).not.toContain(naHex(koren))
    const pecat = zB64(String(spravy[4]!['zapecatene']))
    expect(naHex(pecat)).not.toContain(naHex(koren))
    expect(() => bajtyNaText(pecat)).toThrow()

    // Útočník s T a serverom: zahodí pravé odhalenie a pošle číslo, ktoré si vybral až po r_u.
    const c = new Zariadenie('C', s)
    const zc = await c.zaciatok()
    const ukazuje = await pockaj(a.jadro.ucet.ukazQr('zariadenie'))
    const qc = dekodujQr(ukazuje.qr!)!
    s.filter = (r) => {
      if (!r.url.includes('/k/') || r.kto !== 'C' || r.smer !== 'na_server' || typeof r.data === 'string') return undefined
      const k = new KanalParovania(qc, 'snima')
      k.zasifruj({})
      return poradie++ === 1 ? { data: [k.zasifruj({ typ: 'odhalenie', cislo: naB64(nahodne(32)) })] } : undefined
    }
    let poradie = 0
    await pockaj(zc.prijmiQr(ukazuje.qr!, 'zariadenie', { kto: 'moje' }))
    await kym(() => ukazuje.stav.hodnota().krok === 'zlyhalo', 'odmietnutie záväzku')
    expect(ukazuje.stav.hodnota()).toEqual({ krok: 'zlyhalo', kod: 'neplatne' })
  })

  test('P3 QR kód platí 5 minút a na jedno použitie, aj keď server platnosť nestráži', async () => {
    const { s, a } = await ucet()
    s.ignorujPlatnostSchranky = true
    const p = await pockaj(a.jadro.ucet.ukazQr('zariadenie'))
    await posun(5 * 60_000 + 100, 5000)
    expect(p.stav.hodnota()).toEqual({ krok: 'zlyhalo', kod: 'vyprsane' })
    const b = new Zariadenie('B', s)
    const z = await b.zaciatok()
    const neskoro = await pockaj(z.prijmiQr(p.qr!, 'zariadenie', { kto: 'moje' }))
    await posun(6 * 60_000, 5000)
    expect(neskoro.parovanie.stav.hodnota().krok).toBe('zlyhalo')
    await expect(pockaj(neskoro.dokoncene)).rejects.toBeInstanceOf(Chyba)
    // Použitý kód.
    await pockaj(b.druheOkno()).catch(() => {})
    const p2 = await pockaj(a.jadro.ucet.ukazQr('zariadenie'))
    const prve = await pockaj(z.prijmiQr(p2.qr!, 'zariadenie', { kto: 'moje' }))
    await dokonciParovanie(p2, prve.parovanie)
    b.prevezmi(await pockaj(prve.dokoncene))
    const c = new Zariadenie('C', s)
    const druhe = await pockaj((await c.zaciatok()).prijmiQr(p2.qr!, 'zariadenie', { kto: 'moje' }))
    await kym(() => druhe.parovanie.stav.hodnota().krok === 'zlyhalo', 'odmietnutie druhého použitia', 400_000)
    expect(c.uschova.obsah.size).toBe(0)
  })

  test('P4 bez potvrdenia a správneho kódu sa nič neodovzdá, v oboch smeroch', async () => {
    for (const snima of ['nove', 'stare'] as const) {
      const { s, a } = await ucet()
      const od = s.ramce.length
      const spravParovania = (): number => s.ramce.slice(od).filter((r) => r.kto === 'A' && r.url.includes('/k/') && r.smer === 'na_server' && typeof r.data !== 'string').length
      const zacni = async (meno: string): Promise<{ odovzdava: Parovanie; prijima: Parovanie; dokoncene: Promise<Jadro>; n: Zariadenie }> => {
        const n = new Zariadenie(meno, s)
        const x = await spojQr(a, await n.zaciatok(), 'zariadenie', { kto: 'moje' }, snima)
        await naKrok(x.odovzdava, 'caka_na_potvrdenie')
        await naKrok(x.prijima, 'caka_na_potvrdenie')
        // Druhá strana súhlasí hneď, hoci jej číslice ešte nikto neukázal; odovzdávajúcu to nesmie ovplyvniť.
        await pockaj(x.prijima.potvrd({ kod: kodyZoSchranky(s, (x.odovzdava.qr ?? x.prijima.qr)!).odovzdavajuca }))
        return { ...x, n }
      }
      const uvod = snima === 'nove' ? 1 : 2
      // (a) nepotvrdí
      const x = await zacni('B')
      expect(x.odovzdava.stav.hodnota()).toMatchObject({ odovzdava: 'cely_ucet', popis: 'B' })
      expect((x.odovzdava.stav.hodnota() as { kontrolnyKod?: string }).kontrolnyKod).toBeUndefined()
      await posun(6 * 60_000, 5000)
      expect(x.odovzdava.stav.hodnota().krok).toBe('zlyhalo')
      expect(spravParovania()).toBe(uvod)
      expect(x.n.uschova.obsah.size).toBe(0)
      // (b) potvrdí bez kódu, (c) trikrát zlý kód
      const y = await zacni('C')
      await expect(pockaj(y.odovzdava.potvrd())).rejects.toMatchObject({ kod: 'neplatne' })
      await expect(pockaj(y.odovzdava.potvrd({ bezZlucenia: true }))).rejects.toMatchObject({ kod: 'neplatne' })
      const spravny = (y.prijima.stav.hodnota() as { krok: string }).krok
      expect(spravny).toBe('prenasa_sa')
      for (let i = 0; i < 3; i++) {
        expect(y.odovzdava.stav.hodnota().krok).toBe('caka_na_potvrdenie')
        await expect(pockaj(y.odovzdava.potvrd({ kod: '12345' }))).rejects.toMatchObject({ kod: 'neplatne' })
      }
      expect(y.odovzdava.stav.hodnota()).toEqual({ krok: 'zlyhalo', kod: 'neplatne' })
      await posun(2000)
      expect(spravParovania()).toBe(2 * uvod)
      expect(y.n.uschova.obsah.size).toBe(0)
      bezTajomstiev(s, a)
    }
  })

  test('P5 kód na iný účel a cudzí text sa odmietnu skôr, než sa čokoľvek pošle', async () => {
    const { s, a } = await ucet()
    await pockaj(a.jadro.rodina.zaloz('R'))
    await zosynchronizovane(a)
    const b = new Zariadenie('B', s)
    const z = await b.zaciatok()
    const od = s.ramce.length
    const zar = kodujQr(novyObsahQr('zariadenie'))
    const clen = kodujQr(novyObsahQr('clen'))
    const zle: (() => Promise<unknown>)[] = [
      () => a.jadro.ucet.prijmiQr(zar, 'clen'),
      () => a.jadro.ucet.prijmiQr(clen, 'zariadenie'),
      () => z.prijmiQr(zar, 'clen', { kto: 'clen', meno: 'x', rola: 'dieta' }),
      () => z.prijmiQr(clen, 'zariadenie', { kto: 'moje' }),
      () => z.prijmiQr(clen, 'clen', { kto: 'moje' }),
      () => a.jadro.ucet.prijmiQr('https://priklad.invalid/PN1:abc', 'zariadenie'),
      () => a.jadro.ucet.prijmiQr(`${zar}A`, 'zariadenie'),
      () => a.jadro.ucet.prijmiQr('PN1:', 'zariadenie'),
    ]
    for (const f of zle) await expect(pockaj(f())).rejects.toMatchObject({ kod: 'neplatne' })
    await posun(1000)
    expect(s.ramce.slice(od).filter((r) => r.url.includes('/k/'))).toEqual([])
  })

  test('P6 odfotený QR „Pridať člena“: útočník sa pripojí prvý, kód z pravého telefónu nesedí', async () => {
    const { s, a } = await ucet()
    await pockaj(a.jadro.rodina.zaloz('R'))
    await zosynchronizovane(a)
    const p = await pockaj(a.jadro.ucet.ukazQr('clen'))
    const utocnik = new Zariadenie('U', s)
    const u = await pockaj((await utocnik.zaciatok()).prijmiQr(p.qr!, 'clen', { kto: 'clen', meno: 'Peter', rola: 'dospely' }))
    await naKrok(p, 'caka_na_potvrdenie')
    expect(p.stav.hodnota()).toMatchObject({ popis: 'Peter', odovzdava: 'rodinu_aj_dospelych' })
    // Pravý Petrov telefón sa k použitému kódu už nepripojí; jeho kód by bol iný.
    const pravy = new Zariadenie('P', s)
    const q = await pockaj((await pravy.zaciatok()).prijmiQr(p.qr!, 'clen', { kto: 'clen', meno: 'Peter', rola: 'dospely' }))
    await kym(() => q.parovanie.stav.hodnota().krok === 'zlyhalo', 'obsadená schránka')
    const utocnikov = (u.parovanie.stav.hodnota() as { kontrolnyKod: string }).kontrolnyKod
    const iny = utocnikov === '111111' ? '222222' : '111111'
    for (let i = 0; i < 3; i++) await expect(pockaj(p.potvrd({ kod: iny }))).rejects.toMatchObject({ kod: 'neplatne' })
    expect(p.stav.hodnota().krok).toBe('zlyhalo')
    expect(utocnik.uschova.obsah.size).toBe(0)
    expect(a.jadro.zlozkaRodiny!.stav!.retaz.n).toBe(0)
    bezTajomstiev(s, a)
  })

  test('P7 obnova záchranným kódom na čistom zariadení', async () => {
    const { s, a, b } = await rodina({ b: 'dospely' })
    const a2 = new Zariadenie('A2', s)
    await sparuj(a, a2)
    await pockaj(sukromny(a).poznamky.vytvor({ nazov: 'súkromná' }))
    await pockaj(rodinny(b).poznamky.vytvor({ nazov: 'rodinná' }, { okruh: 'dospeli' }))
    await zosynchronizovane(a, a2, b)
    await posun(15_000)
    a.udalosti.length = a2.udalosti.length = 0
    const kod = await pockaj(a.jadro.ucet.zachrannyKod())
    const n = new Zariadenie('Nový telefón', s)
    n.prevezmi(await pockaj((await n.zaciatok()).obnovZKodu(kod.toLowerCase().replaceAll('-', ' '))))
    await kym(() => n.jadro.rodina.priestor.hodnota() !== undefined, 'rodina z kľúčenky')
    await zosynchronizovane(a, a2, b, n)
    expect(await stav(n)).toEqual(await stav(a))
    expect((await pockaj(rodinny(n).poznamky.hlavicky.pripravene())).map((x) => x.nazov)).toEqual(['rodinná'])
    await posun(12_000)
    for (const z of [a, a2]) expect(z.udalost('nove_zariadenie').map((u) => u.zariadenie.nazov)).toEqual(['Nový telefón'])
    expect(await pockaj(n.jadro.ucet.zachrannyKod())).toBe(kod)
    expect(n.jadro.ucet.kodJeOdlozeny.hodnota()).toBe(false)
  })

  test('P8 nesprávny kód alebo zlá záloha: žiadny účet nevznikne', async () => {
    const { s, a } = await ucet()
    const { a: iny } = await ucet(s, 'I')
    const kod = await pockaj(a.jadro.ucet.zachrannyKod())
    const n = new Zariadenie('N', s)
    const z = await n.zaciatok()
    const preklep = kod.slice(0, -1) + (kod.endsWith('0') ? '1' : '0')
    await expect(pockaj(z.obnovZKodu(preklep))).rejects.toMatchObject({ kod: 'neplatne' })
    await expect(pockaj(z.obnovZKodu(kodNaText(novyKod())))).rejects.toMatchObject({ kod: 'neplatne' })
    const mojaZ = a.jadro.udaje.zachrana().id!
    const cudziaZ = iny.jadro.udaje.zachrana().id!
    const dobra = s.zalohy.get(mojaZ)!
    // Server vráti cudziu, zmenenú, skrátenú a žiadnu zálohu.
    const zmenena = Uint8Array.from(dobra.data)
    zmenena[40]! ^= 1
    for (const data of [s.zalohy.get(cudziaZ)!.data, zmenena, dobra.data.slice(0, 20), new Uint8Array()]) {
      s.zalohy.set(mojaZ, { ...dobra, data })
      await expect(pockaj(z.obnovZKodu(kod))).rejects.toMatchObject({ kod: 'neplatne' })
    }
    s.offline.add('N')
    await expect(pockaj(z.obnovZKodu(kod))).rejects.toMatchObject({ kod: 'offline' })
    expect(n.uschova.obsah.size).toBe(0)
    // So správnou zálohou to na tom istom zariadení prejde.
    s.offline.delete('N')
    s.zalohy.set(mojaZ, dobra)
    n.prevezmi(await pockaj(z.obnovZKodu(kod)))
    expect(n.jadro.toto.ucet.idClena).toBe(a.jadro.toto.ucet.idClena)
  })

  test('P9 nový záchranný kód zneplatní starý; prepis bez podpisu neprejde', async () => {
    const { s, a } = await ucet()
    const b = new Zariadenie('B', s)
    await sparuj(a, b)
    const stary = await pockaj(a.jadro.ucet.zachrannyKod())
    await pockaj(a.jadro.ucet.potvrdOdlozenieKodu())
    expect(a.jadro.ucet.kodJeOdlozeny.hodnota()).toBe(true)
    const novy = await pockaj(a.jadro.ucet.novyZachrannyKod())
    expect(novy).not.toBe(stary)
    await dobehni()
    expect(a.jadro.ucet.kodJeOdlozeny.hodnota()).toBe(false)
    await zosynchronizovane(a, b)
    // Druhé zariadenie ukazuje nový kód, hoci v úschove má starý.
    expect(await pockaj(b.jadro.ucet.zachrannyKod())).toBe(novy)
    const n = new Zariadenie('N', s)
    const z = await n.zaciatok()
    await expect(pockaj(z.obnovZKodu(stary))).rejects.toMatchObject({ kod: 'neplatne' })
    // Nepodpísaný a cudzo podpísaný prepis server odmietne.
    const { podpisanyPrepis } = await import('../src/sifrovanie/zachrana')
    const id = a.jadro.udaje.zachrana().id!
    const url = `https://sync.test.invalid/k/z:${id}`
    const cudzia = kluceUctu(nahodne(32)).identita
    expect((await s.fetch('U', url, { method: 'PUT', body: podpisanyPrepis(id, cudzia, new Uint8Array(3), Date.now() + 1000) })).status).toBe(403)
    const prepis = podpisanyPrepis(id, a.jadro.toto.ucet.identita, new Uint8Array(3), Date.now() + 1000)
    prepis[60]! ^= 1
    expect((await s.fetch('U', url, { method: 'PUT', body: prepis })).status).toBe(403)
    n.prevezmi(await pockaj(z.obnovZKodu(novy)))
    expect(n.jadro.toto.ucet.idClena).toBe(a.jadro.toto.ucet.idClena)
  })

  test('záloha, ktorú server stratil, sa do týždňa nahrá znova', async () => {
    const { s, a } = await ucet()
    expect(s.zalohy.size).toBe(1)
    s.zalohy.clear()
    await posun(3 * 86_400_000, 600_000)
    s.pretrhni('A')
    await zosynchronizovane(a)
    expect(s.zalohy.size).toBe(0)
    await posun(5 * 86_400_000, 600_000)
    s.pretrhni('A')
    await zosynchronizovane(a)
    await kym(() => s.zalohy.size === 1, 'nová záloha')
  })

  test('zrušený záchranný kód sa nikdy neoživí; nedokončená výmena dá účtu nový', async () => {
    const { s, a } = await ucet()
    const b = new Zariadenie('B', s)
    await sparuj(a, b)
    await zosynchronizovane(a, b)
    await kym(() => s.zalohy.size === 1, 'záloha')
    const stary = await pockaj(a.jadro.ucet.zachrannyKod())
    await pockaj(a.jadro.ucet.potvrdOdlozenieKodu())
    await zosynchronizovane(a, b)
    // A kód vymení, ale zariadenie skončí skôr, než sa o tom B dozvie.
    s.filter = (x) => (x.kto === 'A' && x.smer === 'na_server' && x.url.includes('/s/') ? { data: [] } : undefined)
    const stratil = await pockaj(a.jadro.ucet.novyZachrannyKod())
    a.zabi()
    s.filter = undefined
    await posun(8 * 86_400_000, 600_000)
    s.pretrhni('B')
    await zosynchronizovane(b)
    await kym(() => b.jadro.udaje.zachrana().id !== undefined && [...s.zalohy.values()].filter((z) => z.data.length > 0).length === 2, 'nový kód', 200_000)
    await zosynchronizovane(b)
    const novy = await pockaj(b.jadro.ucet.zachrannyKod())
    expect([stary, stratil]).not.toContain(novy)
    expect(b.jadro.ucet.kodJeOdlozeny.hodnota()).toBe(false)
    const n = new Zariadenie('N', s)
    const z = await n.zaciatok()
    await expect(pockaj(z.obnovZKodu(stary))).rejects.toMatchObject({ kod: 'neplatne' })
    n.prevezmi(await pockaj(z.obnovZKodu(novy)))
    expect(n.jadro.toto.ucet.idClena).toBe(b.jadro.toto.ucet.idClena)
    // Keď sa A vráti, zariadenia sa zhodnú na jednom kóde a ten funguje.
    await a.znova()
    await zosynchronizovane(a, b, n)
    const zhodny = await pockaj(a.jadro.ucet.zachrannyKod())
    for (const x of [b, n]) expect(await pockaj(x.jadro.ucet.zachrannyKod())).toBe(zhodny)
    const m = new Zariadenie('M', s)
    m.prevezmi(await pockaj((await m.zaciatok()).obnovZKodu(zhodny)))
  })

  test('starý záchranný kód sa zruší, aj keď sieť vypadla hneď po vydaní nového', async () => {
    const { s, a } = await ucet()
    await kym(() => s.zalohy.size === 1, 'záloha')
    const stary = await pockaj(a.jadro.ucet.zachrannyKod())
    const povodny = s.fetch
    let zapisov = 0
    s.fetch = (kto, url, m) => (m?.method === 'PUT' && ++zapisov > 1 ? Promise.reject(new TypeError('sieť')) : povodny(kto, url, m))
    const novy = await pockaj(a.jadro.ucet.novyZachrannyKod())
    expect([...s.zalohy.values()].filter((z) => z.data.length > 0)).toHaveLength(2)
    // Aplikácia sa medzitým vypne; dokončí to po ďalšom spojení.
    await a.restart()
    s.fetch = povodny
    s.pretrhni('A')
    await zosynchronizovane(a)
    await kym(() => [...s.zalohy.values()].filter((z) => z.data.length > 0).length === 1, 'zrušenie starej zálohy')
    const n = new Zariadenie('N', s)
    const z = await n.zaciatok()
    await expect(pockaj(z.obnovZKodu(stary))).rejects.toMatchObject({ kod: 'neplatne' })
    n.prevezmi(await pockaj(z.obnovZKodu(novy)))
  })

  test('nepodarené zmazanie účtu nechá záchranný kód platný', async () => {
    const { s, a } = await ucet()
    await kym(() => s.zalohy.size === 1, 'záloha')
    const kod = await pockaj(a.jadro.ucet.zachrannyKod())
    // Server správu nedostane, spojenie vyprší.
    s.filter = (x) => (x.kto === 'A' && x.smer === 'na_server' && typeof x.data !== 'string' && x.url.includes('/s/') ? { data: [] } : undefined)
    await expect(pockaj(a.jadro.ucet.zmazUcet())).rejects.toMatchObject({ kod: 'offline' })
    s.filter = undefined
    const n = new Zariadenie('N', s)
    n.prevezmi(await pockaj((await n.zaciatok()).obnovZKodu(kod)))
    expect(n.jadro.toto.ucet.idClena).toBe(a.jadro.toto.ucet.idClena)
  })

  test('P10 prvé spustenie offline', async () => {
    const s = new ServerVPamati()
    s.offline.add('A')
    const a = new Zariadenie('A', s)
    await a.novyUcet('Mama')
    for (let i = 0; i < 10; i++) await pockaj(sukromny(a).poznamky.vytvor({ nazov: `p${i}` }))
    expect(s.priestory.size).toBe(0)
    await a.restart()
    a.zapniSiet()
    await zosynchronizovane(a)
    await kym(() => s.zalohy.size === 1, 'záchranná záloha')
    const b = new Zariadenie('B', s)
    await sparuj(a, b)
    await zosynchronizovane(a, b)
    expect(await mena(b)).toHaveLength(10)
  })

  test('P11 zablokovanie s dôkazom zmaže zariadenie', async () => {
    const { s, a } = await ucet()
    const b = new Zariadenie('B', s)
    const c = new Zariadenie('C', s)
    await sparuj(a, b)
    await sparuj(a, c)
    await zosynchronizovane(a, b, c)
    const idB = b.jadro.toto.kluce.id
    const idC = c.jadro.toto.kluce.id
    // B je práve pripojené, C sa pripojí neskôr.
    c.vypniSiet()
    await pockaj(a.jadro.ucet.zablokujZariadenie(idB))
    await pockaj(a.jadro.ucet.zablokujZariadenie(idC))
    for (const z of [b, c]) {
      if (z === c) c.zapniSiet()
      await kym(() => z.udalost('zablokovane').length === 1, 'zablokovanie')
      await dobehni(40)
      expect(z.uschova.obsah.size).toBe(0)
      const s2 = await pockaj(z.otvor())
      expect(s2.stav).toBe('prazdne')
    }
    expect(a.jadro.ucet.zariadenia.hodnota().filter((z) => z.zablokovane !== undefined).map((z) => z.nazov).sort()).toEqual(['B', 'C'])
    expect(await mena(a)).toEqual(['poznámka A'])
    await expect(pockaj(a.jadro.ucet.zablokujZariadenie(a.jadro.toto.kluce.id))).rejects.toMatchObject({ kod: 'neplatne' })
  })

  test('P11 výrok príde z vlastného priestoru aj z rodiny naraz: zariadenie sa zmaže raz a bez chyby', async () => {
    const { s, a } = await ucet()
    const c = new Zariadenie('C', s)
    await sparuj(a, c)
    await pockaj(a.jadro.rodina.zaloz('Doma'))
    await zosynchronizovane(a, c)
    await kym(() => c.jadro.rodina.priestor.hodnota() !== undefined, 'rodina na druhom zariadení')
    const { db } = c.jadro.spravca
    const zmaz = vi.spyOn(db, 'zmazVsetko')
    // Oba priestory dostali overený výrok v tej istej chvíli, skôr než mazanie zastavilo synchronizáciu.
    const { zablokovane } = (c.jadro.zlozkaRodiny!.sync as unknown as { o: { zablokovane(): Promise<void> } }).o
    await pockaj(Promise.all([zablokovane(), zablokovane()]))
    expect(zmaz).toHaveBeenCalledTimes(1)
    expect(c.udalost('zablokovane')).toHaveLength(1)
    expect((await pockaj(c.otvor())).stav).toBe('prazdne')
  })

  test('P12 bez platného dôkazu sa nič nezmaže', async () => {
    const { s, a, b, r } = await rodina({ b: 'dospely' })
    await pockaj(sukromny(b).poznamky.vytvor({ nazov: 'b1' }))
    await pockaj(rodinny(b).poznamky.vytvor({ nazov: 'b2' }))
    await zosynchronizovane(a, b)
    const mojId = b.jadro.toto.kluce.id
    const { identita } = b.jadro.toto.ucet
    const cudzia = kluceUctu(nahodne(32)).identita
    const sukr = sukromny(b).kontext.id
    const klamstva: { m: (p: string) => SpravaServera }[] = [
      { m: () => ({ typ: 'chyba', kod: 'zablokovane' }) },
      { m: () => ({ typ: 'chyba', kod: 'zablokovane', vyrok: vyrokZablokuj(cudzia, mojId, 5) }) },
      { m: () => ({ typ: 'chyba', kod: 'zablokovane', vyrok: vyrokZablokuj(identita, noveKluceZariadenia().id, 5) }) },
      { m: () => ({ typ: 'chyba', kod: 'zablokovane', vyrok: vyrokZablokuj(a.jadro.toto.ucet.identita, mojId, 5) }) },
      { m: () => ({ typ: 'chyba', kod: 'zmazany_priestor' }) },
      { m: (p) => ({ typ: 'chyba', kod: 'zmazany_priestor', vyrok: vyrokZmazPriestor(cudzia, p, 5) }) },
      { m: (p) => ({ typ: 'chyba', kod: 'zmazany_priestor', vyrok: vyrokZmazPriestor(identita, p === sukr ? r : sukr, 5) }) },
      // Hlavný účet, ale rodina má aj iných členov.
      { m: (p) => ({ typ: 'chyba', kod: 'zmazany_priestor', vyrok: vyrokZmazPriestor(p === r ? a.jadro.toto.ucet.identita : cudzia, p, 5) }) },
      { m: () => ({ typ: 'chyba', kod: 'neznamy_clen', na: 'ahoj' }) },
    ]
    const pred = await stav(b)
    const uschova = JSON.stringify([...b.uschova.obsah].map(([k, h]) => [k, naHex(h)]))
    for (const [i, k] of klamstva.entries()) {
      b.udalosti.length = 0
      s.upravSpravu = (m, p, komu) => (komu.kto === 'b' && (m.typ === 'vyzva' || m.typ === 'vitaj') ? k.m(p.id) : m)
      s.pretrhni('b')
      await posun(20_000, 200)
      expect(b.stavSync.stav, `klamstvo ${i}`).toBe('chyba')
      expect(b.udalost('podozrivy_server').length, `klamstvo ${i}`).toBeGreaterThan(0)
      for (const d of ['zablokovane', 'priestor_zmazany', 'odobrali_ma'] as const) expect(b.udalost(d)).toEqual([])
      expect(await stav(b)).toEqual(pred)
      expect(JSON.stringify([...b.uschova.obsah].map(([x, h]) => [x, naHex(h)]))).toBe(uschova)
      s.upravSpravu = undefined
      s.pretrhni('b')
      await posun(3_600_000, 60_000)
      await zosynchronizovane(b)
    }
    // „zmazany“ pri každom dokumente.
    b.udalosti.length = 0
    s.upravSpravu = (m, _p, komu) => (komu.kto === 'b' && m.typ === 'prijate' ? { ...m, stopa: null, vysledky: m.vysledky.map((v) => ({ dok: v.dok, kod: 'zmazany' as const })) } : m)
    for (const x of await pockaj(sukromny(b).poznamky.hlavicky.pripravene())) await pockaj(sukromny(b).poznamky.uprav(x.id, { farba: 2 }))
    const pred2 = await stav(b)
    b.jadro.synchronizacia.odosli()
    await posun(30_000)
    expect(b.stavSync.stav).toBe('chyba')
    expect(b.udalost('podozrivy_server').length).toBeGreaterThan(0)
    expect(await stav(b)).toEqual(pred2)
    s.upravSpravu = undefined
    s.pretrhni('b')
    await zosynchronizovane(b)
  }, 60_000)

  test('P17 kto odfotil QR kód a ovláda server, nové zariadenie k vlastnému účtu ani rodine nepripojí', async () => {
    for (const ucel of ['zariadenie', 'clen'] as const) {
      const { s, a } = await ucet()
      await pockaj(a.jadro.rodina.zaloz('Naši'))
      await zosynchronizovane(a)
      const c = new Zariadenie('C', s)
      const zc = await c.zaciatok()
      const ukazuje = await pockaj(a.jadro.ucet.ukazQr(ucel))
      const q = dekodujQr(ukazuje.qr!)!
      const utocnik = kluceUctu(nahodne(32))
      const jehoKarta = vyrobKartu(utocnik, 1)
      const kanal = new KanalParovania(q, 'ukazuje')
      const jehoKx = cerstvyPar()
      const jehoCislo = nahodne(32)
      let prvaC: Bajty | undefined
      let prvaJeho: Bajty | undefined
      let jehoKody: KontrolneKody | undefined
      const moje = new Set<Bajty>()
      const posliC = (m: object): Bajty => {
        const ramec = kanal.zasifruj(m)
        moje.add(ramec)
        s.schranky.get(q.schranka)!.strany[1]!.posli(ramec)
        return ramec
      }
      const rodina = {
        priestor: 'ab'.repeat(16), karta: naB64(jehoKarta), hlava: { n: 0, odtlacok: naB64(nahodne(32)) },
        okruhy: [{ okruh: 0, semienko: naB64(nahodne(32)), kluce: [{ e: 0, k: naB64(nahodne(32)), n: 0 }] }],
      }
      let predstavenie: Record<string, unknown> | undefined
      let tajomstva: (() => void) | undefined
      const poslaneZC: string[] = []
      s.filter = (r) => {
        if (!r.url.includes('/k/') || typeof r.data === 'string') return undefined
        // Čo ide k C od pravého zariadenia, server zahodí; prejde len to, čo vyrobil útočník.
        if (r.smer === 'od_servera' && r.kto === 'C') return moje.has(r.data) ? undefined : { data: [] }
        if (r.smer === 'na_server' && r.kto === 'C') {
          const m = kanal.otvor(r.data)
          if (m['typ'] === 'zavazok') {
            predstavenie = m
            prvaC = r.data
            prvaJeho = posliC({ typ: 'cislo', cislo: naB64(jehoCislo), kx: naB64(jehoKx.verejny), rola: 'odovzdava', ...(ucel === 'zariadenie' ? { som: 'stare', meno: 'Mama' } : { som: 'hlavny', nazov: 'Naši', karta_zakladatela: naB64(jehoKarta) }) })
          } else if (m['typ'] === 'odhalenie') {
            const pre = (pole: string): Bajty => zB64(String(predstavenie![pole]))
            // Pravidlá kanála dodrží: má vlastný čerstvý kľúč, takže správy po úvode vie šifrovať.
            const uvod = odtlacokUvodu(prvaC!, prvaJeho!, zB64(String(m['cislo']), 32), jehoCislo)
            kanal.poUvode(jehoKx, pre('kx'), uvod)
            jehoKody = kontrolneKody(q.t, uvod)
            let zapecatene: Bajty
            if (ucel === 'zariadenie') {
              const nove = { podpisPk: pre('zar_podpis_pk'), kxPk: pre('zar_kx_pk') }
              const obsah = { koren: naB64(utocnik.koren), osvedcenie: naB64(vyrobOsvedcenie(utocnik, nove, 'web', 1)) }
              zapecatene = zapecat(nove.kxPk, textNaBajty(JSON.stringify(obsah)), aadUctu(q.schranka, nove.podpisPk))
            } else {
              const karta = overKartu(pre('karta'))
              zapecatene = zapecat(karta.ucetKxPk, textNaBajty(JSON.stringify(rodina)), aadVstupu(q.schranka, karta.identitaPk))
            }
            tajomstva = () => posliC({ typ: 'tajomstva', zapecatene: naB64(zapecatene) })
          } else poslaneZC.push(String(m['typ']))
          return { data: [] }
        }
        return undefined
      }
      const { parovanie, dokoncene } = await pockaj(zc.prijmiQr(ukazuje.qr!, ucel, ucel === 'zariadenie' ? { kto: 'moje' } : { kto: 'clen', meno: 'Peter', rola: 'dospely' }))
      dokoncene.catch(() => {})
      const p = await naKrok(parovanie, 'caka_na_potvrdenie')
      // Obrazovka vyzerá ako pravá: ukazuje meno, ktoré človek čaká.
      expect(p.popis).toBe(ucel === 'zariadenie' ? 'Mama' : 'Naši')
      expect(p.kontrolnyKod).toBe(jehoKody!.prijimajuca)
      // Pravé zariadenie však žiadne číslice neukáže, takže človek nemá čo opísať.
      expect(ukazuje.stav.hodnota()).toEqual({ krok: 'caka_na_druhu_stranu' })
      await expect(pockaj(parovanie.potvrd())).rejects.toMatchObject({ kod: 'neplatne' })
      expect(parovanie.stav.hodnota().krok).toBe('caka_na_potvrdenie')
      // Tajomstvá, o ktoré nikto nepožiadal, párovanie ukončia.
      tajomstva!()
      await kym(() => parovanie.stav.hodnota().krok === 'zlyhalo', 'koniec párovania')
      await posun(2000)
      expect(poslaneZC).not.toContain('suhlas')
      expect(c.uschova.obsah.size).toBe(0)
      s.filter = undefined
      await pockaj(ukazuje.zrus())
    }
  })

  test('P17 útočník uprostred s dvoma samostatnými párovaniami: čísla z jedného v druhom nesedia', async () => {
    const { s, a } = await ucet()
    const c = new Zariadenie('C', s)
    // Pravé staré zariadenie páruje s útočníkovým novým a útočníkovo staré s pravým novým.
    const u = await ucet(s, 'U')
    const un = new Zariadenie('UN', s)
    const x1 = await spojQr(a, await un.zaciatok(), 'zariadenie', { kto: 'moje' })
    const x2 = await spojQr(u.a, await c.zaciatok(), 'zariadenie', { kto: 'moje' })
    x1.dokoncene.catch(() => {})
    x2.dokoncene.catch(() => {})
    const naC = await naKrok(x2.prijima, 'caka_na_potvrdenie')
    await naKrok(x1.odovzdava, 'caka_na_potvrdenie')
    // Človek opíše číslice z C na A.
    for (let i = 0; i < 3; i++) await expect(pockaj(x1.odovzdava.potvrd({ kod: naC.kontrolnyKod! }))).rejects.toMatchObject({ kod: 'neplatne' })
    expect(x1.odovzdava.stav.hodnota().krok).toBe('zlyhalo')
    // Aj keby na A číslice videl, na C nesedia.
    const druhe = kodyZoSchranky(s, x1.odovzdava.qr!).odovzdavajuca
    for (let i = 0; i < 3; i++) await expect(pockaj(x2.prijima.potvrd({ kod: druhe }))).rejects.toMatchObject({ kod: 'neplatne' })
    expect(x2.prijima.stav.hodnota()).toEqual({ krok: 'zlyhalo', kod: 'neplatne' })
    expect(c.uschova.obsah.size + un.uschova.obsah.size).toBe(0)
  })

  /** Server, ktorý z odfoteného QR kódu pozná `T`: číta úvod oboch strán a vie šifrovať ako ktorákoľvek z nich. */
  const sQrKodom = (s: ServerVPamati, qr: string) => {
    const q = dekodujQr(qr)!
    const schranka = `/k/${q.schranka}`
    return {
      q,
      /** Správa od danej strany s poradovým číslom `cislo`, zašifrovaná len kľúčom z `T`. */
      sprava: (ako: 'ukazuje' | 'snima', cislo: number, m: object): Bajty => {
        const k = new KanalParovania(q, ako)
        for (let i = 0; i < cislo; i++) k.zasifruj({})
        return k.zasifruj(m)
      },
      /** Rámce, ktoré do schránky poslalo dané zariadenie. */
      ramceOd: (kto: string): Bajty[] => s.ramce.flatMap((r) => (r.url.endsWith(schranka) && r.kto === kto && r.smer === 'na_server' && typeof r.data !== 'string' ? [r.data] : [])),
      /** Doručí rámec strane, ktorá QR kód ukazuje (0) alebo sníma (1). */
      doruc: (strana: 0 | 1, ramec: Bajty): void => s.schranky.get(q.schranka)!.strany[strana]!.posli(ramec),
    }
  }

  for (const snima of ['nove', 'stare'] as const) {
    test(`P18 správa vymenená po čísliciach sa neprijme (sníma ${snima === 'nove' ? 'nové' : 'staré'})`, async () => {
      for (const kto of ['zariadenie', 'clen', 'spolocne'] as const) {
        const { s, a } = await ucet()
        await pockaj(a.jadro.rodina.zaloz('Naši'))
        await zosynchronizovane(a)
        const stavA = a.jadro.zlozkaRodiny!.stav!
        const c = new Zariadenie('C', s)
        const ja = kto === 'zariadenie' ? ({ kto: 'moje' } as const) : kto === 'clen' ? ({ kto: 'clen', meno: 'Peter', rola: 'dieta' } as const) : ({ kto: 'spolocne', nazov: 'Tablet' } as const)
        const ucel = kto === 'zariadenie' ? 'zariadenie' : 'clen'
        const zc = await c.zaciatok()
        const x = await spojQr(a, zc, ucel, ja, snima)
        x.dokoncene.catch(() => {})
        const u = sQrKodom(s, (x.odovzdava.qr ?? x.prijima.qr)!)
        const stranaA = snima === 'nove' ? 'ukazuje' : 'snima'
        const utocnik = kluceUctu(nahodne(32))
        const jehoTajomstva = (): Bajty => {
          const p = new KanalParovania(u.q, stranaA).otvor(u.ramceOd('C')[0]!)
          const pre = (pole: string): Bajty => zB64(String(p[pole]))
          if (kto === 'zariadenie') {
            const nove = { podpisPk: pre('zar_podpis_pk'), kxPk: pre('zar_kx_pk') }
            return zapecat(nove.kxPk, textNaBajty(JSON.stringify({ koren: naB64(utocnik.koren), osvedcenie: naB64(vyrobOsvedcenie(utocnik, nove, 'web', 1)) })), aadUctu(u.q.schranka, nove.podpisPk))
          }
          // Reťaz členstva aj kartu zakladateľa server pozná, takže sedí všetko okrem kľúča.
          const retaz = s.priestor(stavA.priestor).retaz!
          const karta = overKartu(pre('karta'))
          const rodina = {
            priestor: stavA.priestor, karta: naB64(stavA.kluce.kartaZakladatela), hlava: { n: retaz.n, odtlacok: naB64(retaz.hlava) },
            okruhy: [{ okruh: 0, semienko: naB64(nahodne(32)), kluce: [{ e: 0, k: naB64(nahodne(32)), n: retaz.n }] }],
          }
          return zapecat(karta.ucetKxPk, textNaBajty(JSON.stringify(rodina)), aadVstupu(u.q.schranka, karta.identitaPk))
        }
        // Úvod prejde bez zásahu, preto číslice sedia a človek ich poctivo opíše oboma smermi.
        const p = await naKrok(x.prijima, 'caka_na_potvrdenie')
        await naKrok(x.odovzdava, 'caka_na_potvrdenie')
        const uvodnych = u.ramceOd('A').length
        let vymenene = 0
        s.filter = (r) => {
          if (r.kto !== 'A' || r.smer !== 'na_server' || !r.url.includes('/k/') || typeof r.data === 'string') return undefined
          vymenene++
          return { data: [u.sprava(stranaA, uvodnych, { typ: 'tajomstva', zapecatene: naB64(jehoTajomstva()) })] }
        }
        await pockaj(x.odovzdava.potvrd({ kod: p.kontrolnyKod! }))
        await pockaj(x.prijima.potvrd({ kod: (await naKrok(x.odovzdava, 'caka_na_opisanie')).kontrolnyKod }))
        await kym(() => ['zlyhalo', 'hotovo'].includes(x.prijima.stav.hodnota().krok) && ['zlyhalo', 'hotovo'].includes(x.odovzdava.stav.hodnota().krok), 'koniec párovania')
        s.filter = undefined
        expect(vymenene, kto).toBe(1)
        expect(x.prijima.stav.hodnota(), kto).toEqual({ krok: 'zlyhalo', kod: 'neplatne' })
        expect(x.odovzdava.stav.hodnota(), kto).toMatchObject({ krok: 'zlyhalo' })
        expect(c.uschova.obsah.size, kto).toBe(0)
        // Ďalší pokus bez útočníka prejde na tom istom zariadení.
        const y = await spojQr(a, zc, ucel, ja, snima)
        await dokonciParovanie(y.odovzdava, y.prijima)
        c.prevezmi(await pockaj(y.dokoncene))
        await zosynchronizovane(a, c)
        if (kto === 'zariadenie') expect(c.jadro.toto.ucet.idClena).toBe(a.jadro.toto.ucet.idClena)
        else expect(naHex(c.jadro.zlozkaRodiny!.stav!.kluc(0, 0)!)).toBe(naHex(stavA.kluc(0, 0)!))
        bezTajomstiev(s, a)
      }
    }, 120_000)
  }

  test('P18 súhlas ani potvrdenie po čísliciach nevyrobí ten, kto pozná len QR kód', async () => {
    const { s, a } = await ucet()
    const c = new Zariadenie('C', s)
    const zc = await c.zaciatok()
    // Súhlas: človek opísal číslice len na odovzdávajúcej strane.
    const x = await spojQr(a, zc, 'zariadenie', { kto: 'moje' })
    x.dokoncene.catch(() => {})
    const u = sQrKodom(s, x.odovzdava.qr!)
    const p = await naKrok(x.prijima, 'caka_na_potvrdenie')
    await naKrok(x.odovzdava, 'caka_na_potvrdenie')
    await pockaj(x.odovzdava.potvrd({ kod: p.kontrolnyKod! }))
    u.doruc(0, u.sprava('snima', 2, { typ: 'suhlas' }))
    await kym(() => x.odovzdava.stav.hodnota().krok === 'zlyhalo', 'odmietnutie súhlasu')
    expect(u.ramceOd('A')).toHaveLength(1)
    // Potvrdenie: tajomstvá server zadrží a tvrdí, že prišli.
    const y = await spojQr(a, zc, 'zariadenie', { kto: 'moje' })
    y.dokoncene.catch(() => {})
    const v = sQrKodom(s, y.odovzdava.qr!)
    const py = await naKrok(y.prijima, 'caka_na_potvrdenie')
    await naKrok(y.odovzdava, 'caka_na_potvrdenie')
    await pockaj(y.odovzdava.potvrd({ kod: py.kontrolnyKod! }))
    s.filter = (r) => (r.kto === 'A' && r.smer === 'na_server' && r.url.includes('/k/') ? { data: [] } : undefined)
    await pockaj(y.prijima.potvrd({ kod: (await naKrok(y.odovzdava, 'caka_na_opisanie')).kontrolnyKod }))
    await kym(() => v.ramceOd('A').length === 2, 'tajomstvá')
    v.doruc(0, v.sprava('snima', 3, { typ: 'hotovo' }))
    await kym(() => y.odovzdava.stav.hodnota().krok !== 'prenasa_sa', 'koniec párovania')
    s.filter = undefined
    expect(y.odovzdava.stav.hodnota()).toEqual({ krok: 'zlyhalo', kod: 'neplatne' })
    expect(c.uschova.obsah.size).toBe(0)
  })

  test('P18 čerstvý kľúč vymenený v úvode: číslice nesedia ani na jednej strane', async () => {
    const { s, a } = await ucet()
    const c = new Zariadenie('C', s)
    const ukazuje = await pockaj(a.jadro.ucet.ukazQr('zariadenie'))
    const u = sQrKodom(s, ukazuje.qr!)
    // Útočník uprostred drží s každou stranou vlastný kanál; mení len čerstvé kľúče, všetko ostatné nechá.
    const pre = { A: new KanalParovania(u.q, 'snima'), C: new KanalParovania(u.q, 'ukazuje') }
    const jehoKx = cerstvyPar()
    const podvrhnute: Bajty[] = []
    s.filter = (r) => {
      if (!r.url.includes('/k/') || r.smer !== 'na_server' || typeof r.data === 'string') return undefined
      const [od, komu] = r.kto === 'C' ? [pre.C, pre.A] : [pre.A, pre.C]
      const m = od.otvor(r.data)
      const data = komu.zasifruj(m['kx'] === undefined ? m : { ...m, kx: naB64(jehoKx.verejny) })
      podvrhnute.push(data)
      return { data: [data] }
    }
    const { parovanie, dokoncene } = await pockaj((await c.zaciatok()).prijmiQr(ukazuje.qr!, 'zariadenie', { kto: 'moje' }))
    dokoncene.catch(() => {})
    const p = await naKrok(parovanie, 'caka_na_potvrdenie')
    await naKrok(ukazuje, 'caka_na_potvrdenie')
    // Človek opíše, čo vidí na C; na A to nesedí, takže A svoje číslice ani neukáže.
    await expect(pockaj(ukazuje.potvrd({ kod: p.kontrolnyKod! }))).rejects.toMatchObject({ kod: 'neplatne' })
    expect(ukazuje.stav.hodnota()).toMatchObject({ krok: 'caka_na_potvrdenie' })
    // Aj keby ich ukázalo, na C by nesedeli.
    const cislo = (ako: 'ukazuje' | 'snima', ramce: readonly Bajty[]): Bajty => {
      const k = new KanalParovania(u.q, ako)
      return zB64(String(ramce.map((x) => k.otvor(x)).at(-1)!['cislo']), 32)
    }
    const [zC, zA] = [u.ramceOd('C'), u.ramceOd('A')]
    const kodyA = kontrolneKody(u.q.t, odtlacokUvodu(podvrhnute[0]!, zA[0]!, cislo('ukazuje', zC), cislo('snima', zA)))
    expect(kodyA.prijimajuca).not.toBe(p.kontrolnyKod)
    await expect(pockaj(parovanie.potvrd({ kod: kodyA.odovzdavajuca }))).rejects.toMatchObject({ kod: 'neplatne' })
    // Skúška skúšky: na A by prešli práve tieto číslice.
    await pockaj(ukazuje.potvrd({ kod: kodyA.prijimajuca }))
    expect(ukazuje.stav.hodnota()).toMatchObject({ krok: 'caka_na_opisanie', kontrolnyKod: kodyA.odovzdavajuca })
    s.filter = undefined
    await Promise.all([pockaj(ukazuje.zrus()), pockaj(parovanie.zrus())])
    expect(c.uschova.obsah.size).toBe(0)
  })

  test('P18 chýbajúci, krátky alebo nulový čerstvý kľúč párovanie ukončí skôr, než sa ukážu číslice', async () => {
    const { s, a } = await ucet()
    for (const [i, kx] of [undefined, naB64(new Uint8Array(31).fill(9)), naB64(new Uint8Array(32)), 5].entries()) {
      const c = new Zariadenie(`C${i}`, s)
      const ukazuje = await pockaj(a.jadro.ucet.ukazQr('zariadenie'))
      const u = sQrKodom(s, ukazuje.qr!)
      const citac = new KanalParovania(u.q, 'ukazuje')
      let prva = true
      s.filter = (r) => {
        if (!prva || r.kto === 'A' || !r.url.includes('/k/') || r.smer !== 'na_server' || typeof r.data === 'string') return undefined
        prva = false
        const { kx: _, ...m } = citac.otvor(r.data)
        return { data: [u.sprava('snima', 0, { ...m, ...(kx === undefined ? {} : { kx }) })] }
      }
      const { dokoncene } = await pockaj((await c.zaciatok()).prijmiQr(ukazuje.qr!, 'zariadenie', { kto: 'moje' }))
      dokoncene.catch(() => {})
      const kroky: string[] = []
      ukazuje.stav.subscribe((x) => kroky.push(x.krok))
      await kym(() => ukazuje.stav.hodnota().krok === 'zlyhalo', 'odmietnutie kľúča')
      s.filter = undefined
      expect(ukazuje.stav.hodnota()).toEqual({ krok: 'zlyhalo', kod: 'neplatne' })
      expect(kroky).not.toContain('caka_na_potvrdenie')
    }
  })

  test('zrušenie v ktoromkoľvek okamihu povie druhej strane, že párovanie zrušil človek', async () => {
    const { s, a } = await ucet()
    let poradie = 0
    for (const kto of ['odovzdava', 'prijima'] as const) {
      for (const snima of ['nove', 'stare'] as const) {
        // Po záväzku, po čísle, po odhalení a po súhlase.
        for (let k = 0; k < 4; k++) {
          const c = new Zariadenie(`C${poradie++}`, s)
          const zc = await c.zaciatok()
          let ramcov = 0
          let zrus: (() => void) | undefined
          s.filter = (r) => {
            if (r.url.includes('/k/') && r.smer === 'na_server' && typeof r.data !== 'string' && ramcov++ === k) setTimeout(() => zrus!(), 0)
            return undefined
          }
          const x = await spojQr(a, zc, 'zariadenie', { kto: 'moje' }, snima)
          zrus = () => void x[kto].zrus()
          x.dokoncene.catch(() => {})
          await dokonciParovanie(x.odovzdava, x.prijima).catch(() => {})
          s.filter = undefined
          const druha = kto === 'odovzdava' ? x.prijima : x.odovzdava
          await kym(() => druha.stav.hodnota().krok === 'zlyhalo', 'koniec druhej strany')
          expect(druha.stav.hodnota(), `ruší ${kto}, sníma ${snima}, po správe ${k}`).toEqual({ krok: 'zlyhalo', kod: 'zrusene' })
          expect(c.uschova.obsah.size).toBe(0)
        }
      }
    }
  })

  test('P14 zariadenie s účtom sa pripojí k inému účtu a prinesie poznámky', async () => {
    const { s, a } = await ucet()
    const pc = new Zariadenie('PC', s)
    await pc.novyUcet()
    for (let i = 0; i < 5; i++) await pockaj(sukromny(pc).poznamky.vytvor({ nazov: `pc ${i}`, text: `text ${i}` }))
    await zosynchronizovane(a, pc)
    const staryKoren = naB64(pc.jadro.toto.ucet.koren)
    const { odovzdava, prijima, dokoncene } = await spojQr(a, pc.jadro.ucet.pripojInam(), 'zariadenie', { kto: 'moje' })
    const p = await naKrok(prijima, 'caka_na_potvrdenie')
    await naKrok(odovzdava, 'caka_na_potvrdenie')
    expect(p).toMatchObject({ popis: 'Mama', zluciDoterajsiUcet: true })
    await pockaj(odovzdava.potvrd({ kod: p.kontrolnyKod! }))
    const o = await naKrok(odovzdava, 'caka_na_opisanie')
    expect(o.popis).toBe('PC')
    expect(p.kontrolnyKod).not.toBe(o.kontrolnyKod)
    await pockaj(prijima.potvrd({ kod: o.kontrolnyKod }))
    await naKrok(prijima, 'hotovo')
    await pockaj(dokoncene)
    await kym(() => pc.udalost('ucet_zmeneny').length === 1, 'udalosť')
    await pc.znova()
    await zosynchronizovane(a, pc)
    const vsetky = ['pc 0', 'pc 1', 'pc 2', 'pc 3', 'pc 4', 'poznámka A']
    expect(await mena(a)).toEqual(vsetky)
    expect(await mena(pc)).toEqual(vsetky)
    expect(await stav(pc, { priestor: sukromny(a).kontext.id })).toEqual(await stav(a))
    expect((await nacitajJson<{ koren: string }>(pc.uschova, 'stary_ucet'))!.koren).toBe(staryKoren)
    for (const x of await pockaj(sukromny(a).poznamky.hlavicky.pripravene())) expect(x.vytvoril).toBe(a.jadro.toto.ucet.idClena)
    // Druhý prípad: účet v rodine sa inam nepripojí, kým z nej neodíde.
    const r = new Zariadenie('R', s)
    await r.novyUcet()
    await pockaj(r.jadro.rodina.zaloz('iná'))
    expect(() => r.jadro.ucet.pripojInam()).toThrowError(expect.objectContaining({ kod: 'bez_prava' }))
  })

  test('pád v ľubovoľnom okamihu prechodu na iný účet: nič sa nestratí ani nezdvojí', async () => {
    const { s, a } = await ucet()
    const vysledky = { stary: 0, novy: 0 }
    const vsetky = ['poznámka A']
    for (let bod = 0; bod < 60; bod += 1) {
      const pc = new Zariadenie(`PC${bod}`, s)
      await pc.novyUcet()
      const moje = [0, 1, 2].map((i) => `pc${bod} ${i}`)
      for (const nazov of moje) await pockaj(sukromny(pc).poznamky.vytvor({ nazov, text: 'x' }))
      const prejdi = async (padPo?: number): Promise<void> => {
        const x = await spojQr(a, pc.jadro.ucet.pripojInam(), 'zariadenie', { kto: 'moje' })
        x.dokoncene.catch(() => {})
        const p = await naKrok(x.prijima, 'caka_na_potvrdenie')
        await naKrok(x.odovzdava, 'caka_na_potvrdenie')
        await pockaj(x.prijima.potvrd({ kod: kodyZoSchranky(s, x.odovzdava.qr!).odovzdavajuca }))
        let prisli = false
        s.filter = (r) => {
          if (r.kto === pc.meno && r.smer === 'od_servera' && r.url.includes('/k/')) prisli = true
          return undefined
        }
        const potvrdene = pockaj(x.odovzdava.potvrd({ kod: p.kontrolnyKod! }))
        if (padPo !== undefined) {
          await potvrdene
          await kym(() => prisli, 'tajomstvá')
          for (let i = 0; i < padPo; i++) await new Promise<void>((v) => setImmediate(v))
          pc.zabi()
          s.filter = undefined
          await posun(2000)
          await pockaj(x.odovzdava.zrus())
          return
        }
        await potvrdene
        s.filter = undefined
        await pockaj(x.dokoncene)
      }
      await prejdi(bod)
      await pc.znova()
      if (pc.jadro.toto.ucet.idClena !== a.jadro.toto.ucet.idClena) {
        vysledky.stary++
        expect(await mena(pc), `pád ${bod}: doterajší účet`).toEqual(moje)
        await prejdi()
        await pc.znova()
      } else vysledky.novy++
      vsetky.push(...moje)
      await zosynchronizovane(a, pc)
      expect(await mena(pc), `pád ${bod}`).toEqual([...vsetky].sort())
      expect(await mena(a), `pád ${bod}`).toEqual([...vsetky].sort())
      await pockaj(pc.jadro.zatvor())
    }
    // Skúška skúšky: pády padli pred zmenou účtu aj po nej.
    expect(vysledky.stary).toBeGreaterThan(5)
    expect(vysledky.novy).toBeGreaterThan(5)
  })

  for (const druh of ['účtu s poznámkami', 'čistého zariadenia'] as const) {
    test(`pád v ľubovoľnom okamihu vstupu ${druh} do rodiny: opakovanie ho dokončí`, async () => {
      const cisty = druh === 'čistého zariadenia'
      let bezRodiny = 0
      let vRodine = 0
      for (let bod = 0; bod < 40; bod += 2) {
        const { s, a } = await ucet()
        await pockaj(a.jadro.rodina.zaloz('Naši'))
        await pockaj(rodinny(a).poznamky.vytvor({ nazov: 'spoločná' }))
        await zosynchronizovane(a)
        const d = new Zariadenie('D', s)
        if (!cisty) {
          await d.novyUcet('Dedko')
          await pockaj(sukromny(d).poznamky.vytvor({ nazov: 'moja' }))
          await zosynchronizovane(d)
        }
        const vstup = async (padPo?: number): Promise<void> => {
          const zaciatok = d.uschova.obsah.size === 0 ? await d.zaciatok() : d.jadro.ucet.pripojInam()
          const x = await spojQr(a, zaciatok, 'clen', { kto: 'clen', meno: 'Dedko', rola: 'dospely' })
          x.dokoncene.catch(() => {})
          if (padPo === undefined) {
            await dokonciParovanie(x.odovzdava, x.prijima)
            d.prevezmi(await pockaj(x.dokoncene))
            return
          }
          const p = await naKrok(x.prijima, 'caka_na_potvrdenie')
          await naKrok(x.odovzdava, 'caka_na_potvrdenie')
          await pockaj(x.prijima.potvrd({ kod: kodyZoSchranky(s, x.odovzdava.qr!).odovzdavajuca }))
          // Pád `padPo` krokov úložiska po tom, čo tajomstvá prišli do zariadenia.
          let zabite = false
          let caka = false
          s.filter = (r) => {
            if (r.kto === 'D' && r.smer === 'od_servera' && r.url.includes('/k/') && !caka) {
              caka = true
              setTimeout(() => {
                void (async () => {
                  for (let i = 0; i < padPo; i++) await new Promise<void>((v) => setImmediate(v))
                  d.zabi()
                  zabite = true
                })()
              }, 5)
            }
            return undefined
          }
          x.odovzdava.potvrd({ kod: p.kontrolnyKod! }).catch(() => {})
          await kym(() => zabite, 'pád')
          s.filter = undefined
          await posun(2000)
          await pockaj(x.odovzdava.zrus())
        }
        await vstup(bod)
        const po = await pockaj(d.otvor())
        if (po.stav === 'pripravene') d.prevezmi(po.jadro)
        else {
          expect(cisty).toBe(true)
          d.zabi()
        }
        if (po.stav !== 'pripravene' || d.jadro.rodina.priestor.hodnota() === undefined) {
          bezRodiny++
          await vstup()
        } else vRodine++
        await zosynchronizovane(a, d)
        expect(await pockaj(rodinny(d).poznamky.hlavicky.pripravene()), `pád ${bod}`).toHaveLength(1)
        if (!cisty) expect(await mena(d)).toEqual(['moja'])
        await pockaj(rodinny(d).poznamky.vytvor({ nazov: 'od dedka' }, { okruh: 'dospeli' }))
        await zosynchronizovane(a, d)
        expect(await pockaj(rodinny(a).poznamky.hlavicky.pripravene())).toHaveLength(2)
        const clenov = a.jadro.zlozkaRodiny!.stav!.retaz.stav.clenovia.size
        // Čisté zariadenie po páde stratilo aj svoju novú identitu; v rodine po nej ostane člen, ktorého treba odobrať.
        if (cisty) expect(clenov).toBeLessThanOrEqual(3)
        else expect(clenov).toBe(2)
        for (const z of [a, d]) await pockaj(z.jadro.zatvor())
      }
      expect(bezRodiny).toBeGreaterThan(0)
      expect(vRodine).toBeGreaterThan(0)
    })
  }

  test('odložený účet: poznámky v zariadení ostanú 30 dní, potom zmiznú aj s kľúčom', async () => {
    const { s, a } = await ucet()
    const pc = new Zariadenie('PC', s)
    await pc.novyUcet()
    await pockaj(sukromny(pc).poznamky.vytvor({ nazov: 'stará' }))
    await zosynchronizovane(a, pc)
    const stary = sukromny(pc).kontext.id
    const prejdi = async (kam: Zariadenie): Promise<void> => {
      const x = await spojQr(kam, pc.jadro.ucet.pripojInam(), 'zariadenie', { kto: 'moje' })
      const p = await naKrok(x.prijima, 'caka_na_potvrdenie')
      await naKrok(x.odovzdava, 'caka_na_potvrdenie')
      await pockaj(x.odovzdava.potvrd({ kod: p.kontrolnyKod! }))
      await pockaj(x.prijima.potvrd({ kod: (await naKrok(x.odovzdava, 'caka_na_opisanie')).kontrolnyKod, bezZlucenia: true }))
      await naKrok(x.prijima, 'hotovo')
      await pockaj(x.dokoncene)
      await pc.znova()
      await zosynchronizovane(kam, pc)
    }
    await prejdi(a)
    expect(await mena(pc)).toEqual(['poznámka A'])
    const riadky = (id: string): number => pc.jadro.spravca.riadky.get(id)?.size ?? 0
    expect(riadky(stary)).toBeGreaterThan(0)
    vi.setSystemTime(Date.now() + 29 * 86_400_000)
    await pc.restart()
    await posun(1000)
    expect(riadky(stary)).toBeGreaterThan(0)
    // Ďalší prechod skorší odložený účet nahradí.
    const e = new Zariadenie('E', s)
    await e.novyUcet('Oco')
    await zosynchronizovane(e)
    await prejdi(e)
    expect(riadky(stary)).toBe(0)
    const druhy = sukromny(a).kontext.id
    expect(riadky(druhy)).toBeGreaterThan(0)
    vi.setSystemTime(Date.now() + 31 * 86_400_000)
    await pc.restart()
    await posun(1000)
    expect(riadky(druhy)).toBe(0)
    expect(pc.uschova.obsah.has('stary_ucet')).toBe(false)
    expect(riadky(sukromny(pc).kontext.id)).toBeGreaterThan(0)
    const db = await pc.jadro.spravca.db.citaj(['dokumenty', 'zmeny', 'snimky', 'priestory'], async (t) => JSON.stringify([await t.vsetky('dokumenty'), await t.vsetky('zmeny'), await t.vsetky('snimky'), await t.vsetky('priestory')]))
    for (const id of [stary, druhy]) expect(db).not.toContain(id)
  })

  test('P15 prijímajúca strana s účtom: bez opísania kódu nič neopustí zariadenie', async () => {
    const { s, a } = await ucet()
    const pc = new Zariadenie('PC', s)
    await pc.novyUcet()
    for (let i = 0; i < 5; i++) await pockaj(sukromny(pc).poznamky.vytvor({ nazov: `KANARIK ${i}` }))
    await zosynchronizovane(a, pc)
    const stary = pc.jadro.toto.ucet.idClena
    const zacni = async () => {
      const x = await spojQr(a, pc.jadro.ucet.pripojInam(), 'zariadenie', { kto: 'moje' })
      const p = await naKrok(x.prijima, 'caka_na_potvrdenie')
      await naKrok(x.odovzdava, 'caka_na_potvrdenie')
      await pockaj(x.odovzdava.potvrd({ kod: p.kontrolnyKod! }))
      return { ...x, o: await naKrok(x.odovzdava, 'caka_na_opisanie') }
    }
    // (a) potvrdí bez kódu (aj s voľbou začať odznova), (b) opíše zle
    for (const volby of [undefined, { bezZlucenia: true }, { kod: '000000' }]) {
      const x = await zacni()
      await expect(pockaj(x.prijima.potvrd(volby))).rejects.toMatchObject({ kod: 'neplatne' })
      await posun(3000)
      await pockaj(x.prijima.zrus())
      await posun(3000)
      expect(pc.jadro.toto.ucet.idClena).toBe(stary)
      expect(pc.udalost('ucet_zmeneny')).toEqual([])
      expect(await mena(a)).toEqual(['poznámka A'])
    }
    // (c) začne odznova: pripojí sa bez kopírovania
    const c = await zacni()
    await pockaj(c.prijima.potvrd({ kod: c.o.kontrolnyKod, bezZlucenia: true }))
    await pockaj(c.dokoncene)
    await pc.znova()
    await zosynchronizovane(a, pc)
    expect(await mena(a)).toEqual(['poznámka A'])
    expect(await mena(pc)).toEqual(['poznámka A'])
    expect((await nacitajJson<{ koren: string }>(pc.uschova, 'stary_ucet'))!.koren).toBeTypeOf('string')
    expect(pc.jadro.toto.ucet.idClena).toBe(a.jadro.toto.ucet.idClena)
    // Rovnaké roly: obe odovzdávajú, obe prijímajú.
    const b = await ucet(s, 'B')
    const qr = await pockaj(a.jadro.ucet.ukazQr('zariadenie'))
    const druha = await pockaj(b.a.jadro.ucet.prijmiQr(qr.qr!, 'zariadenie'))
    await kym(() => qr.stav.hodnota().krok === 'zlyhalo' && druha.stav.hodnota().krok === 'zlyhalo', 'rovnaké roly')
    expect(qr.stav.hodnota()).toEqual({ krok: 'zlyhalo', kod: 'neplatne' })
    const [n1, n2] = [new Zariadenie('N1', s), new Zariadenie('N2', s)]
    const x1 = await pockaj((await n1.zaciatok()).ukazQr({ kto: 'moje' }))
    const x2 = await pockaj((await n2.zaciatok()).prijmiQr(x1.parovanie.qr!, 'zariadenie', { kto: 'moje' }))
    await kym(() => x1.parovanie.stav.hodnota().krok === 'zlyhalo' && x2.parovanie.stav.hodnota().krok === 'zlyhalo', 'rovnaké roly')
    expect(x1.parovanie.stav.hodnota()).toEqual({ krok: 'zlyhalo', kod: 'neplatne' })
  })

  test('P16 zlúčenie účtov: predvolené veci sú raz, vlastné od oboch', async () => {
    const { s, a } = await ucet()
    const pc = new Zariadenie('PC', s)
    await pc.novyUcet('PC')
    for (const [z, m] of [[a, 'a'], [pc, 'pc']] as const) {
      const j = z.jadro
      await pockaj(sukromny(z).poznamky.zosity.pridaj({ nazov: `zošit ${m}`, poradie: 'z' }))
      const stitok = await pockaj(sukromny(z).poznamky.stitky.pridaj({ nazov: `štítok ${m}` }))
      await pockaj(sukromny(z).poznamky.vytvor({ nazov: `v zošite ${m}`, zosit: 'zosit-domov', stitky: [stitok.id] }))
      await pockaj(sukromny(z).zoznamy.pridajPolozky(sukromny(z).zoznamy.predvoleny.hodnota(), [{ nazov: `vec ${m}` }]))
      await pockaj(sukromny(z).zoznamy.zapamataj(`vec ${m}`, { kategoria: m }))
      await pockaj(j.nastavenia.upravUcet({ mena: m === 'a' ? 'EUR' : 'CZK' }))
    }
    // Slovenské a české rozhranie: preložený názov predvolených vecí sa nikam neukladá.
    await pockaj(sukromny(a).poznamky.zosity.uprav('zosit-domov', { nazov: 'Dom' }))
    await zosynchronizovane(a, pc)
    const { odovzdava, prijima, dokoncene } = await spojQr(a, pc.jadro.ucet.pripojInam(), 'zariadenie', { kto: 'moje' })
    await dokonciParovanie(odovzdava, prijima)
    await pockaj(dokoncene)
    await pc.znova()
    await zosynchronizovane(a, pc)
    for (const z of [a, pc]) {
      const zosity = await pockaj(sukromny(z).poznamky.zosity.vsetky.pripravene())
      expect(zosity.map((x) => x.nazov).sort()).toEqual(['Dom', 'zošit a', 'zošit pc'])
      const zoznamy = await pockaj(sukromny(z).zoznamy.hlavicky.vsetky.pripravene())
      expect(zoznamy).toHaveLength(1)
      expect((await nazvy(sukromny(z))).sort()).toEqual(['vec a', 'vec pc'])
      expect([...(await pockaj(sukromny(z).zoznamy.pamat.pripravene())).keys()].sort()).toEqual(['vec a', 'vec pc'])
      expect(z.jadro.nastavenia.ucet.hodnota().mena).toBe('EUR')
      expect(z.jadro.ucet.profil.hodnota().meno).toBe('Mama')
      const zaznam = (await pockaj(sukromny(z).poznamky.hlavicky.pripravene())).find((x) => x.nazov === 'v zošite pc')!
      const stitky = await pockaj(sukromny(z).poznamky.stitky.vsetky.pripravene())
      expect(zaznam.zosit).toBe('zosit-domov')
      expect(stitky.find((x) => x.id === zaznam.stitky[0])!.nazov).toBe('štítok pc')
      const druhy = [...z.jadro.spravca.riadky.get(sukromny(a).kontext.id)!.values()].map((r) => r.druh)
      for (const d of ['ucet', 'zosity', 'nakup', 'zoznam']) expect(druhy.filter((x) => x === d)).toHaveLength(1)
    }
    expect(await stav(pc, { priestor: sukromny(a).kontext.id })).toEqual(await stav(a))
    expect(polozky).toBeDefined()
  })
})
