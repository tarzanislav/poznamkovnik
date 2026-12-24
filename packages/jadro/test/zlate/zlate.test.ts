// SPDX-License-Identifier: MPL-2.0
//
// Test S7 (docs/testy-jadra.md): dáta každej vydanej verzie musí dnešná verzia otvoriť, zmeniť a zosynchronizovať.
// Vzorky sú v priečinku vzorky/<verzia> a po vydaní sa už nikdy nemenia. Ďalšiu pridá scripts/nova-vzorka.mjs.

import { type SkusobnyServer, spustiSkusobnyServer } from '@poznamkovnik/server/skusobny'
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { afterEach, beforeAll, describe, expect, test } from 'vitest'
import { skutocnyCas } from '../pomocky/cas'
import { tvar } from './tvar'
import { doSuborov, type NovyServer, overVzorku, type Vzorka, vyrobVzorku, zoSuborov } from './vzorka'

skutocnyCas()
const PRIECINOK = new URL('./vzorky/', import.meta.url)
const VERZIA = (JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8')) as { version: string }).version
const verzie = existsSync(PRIECINOK) ? readdirSync(PRIECINOK).filter((x) => /^\d+\.\d+\.\d+$/.test(x)) : []
const nacitaj = (verzia: string): Vzorka => {
  const kde = new URL(`${verzia}/`, PRIECINOK)
  return zoSuborov(Object.fromEntries(readdirSync(kde).filter((x) => x.endsWith('.json')).map((x) => [x, readFileSync(new URL(x, kde), 'utf8')])))
}

let servery: SkusobnyServer[] = []
const novyServer: NovyServer = async (nastavenia) => {
  const s = await spustiSkusobnyServer({ nastavenia: { UCTY_MAX: '1000', ...nastavenia } })
  servery.push(s)
  return s
}
const zastavServery = async (): Promise<void> => {
  for (const s of servery.splice(0)) await s.zastav()
}
afterEach(zastavServery)

describe('S7 dáta starších verzií', () => {
  let dnesna: Vzorka
  beforeAll(async () => {
    dnesna = await vyrobVzorku(novyServer, VERZIA)
    await zastavServery()
    if (process.env['NOVA_VZORKA'] !== VERZIA) return
    const kde = new URL(`${VERZIA}/`, PRIECINOK)
    // Uložená vzorka je dôkaz, čo ľudia naozaj majú; nová sa smie len pridať.
    if (existsSync(kde)) throw new Error(`Vzorka ${VERZIA} už existuje. Vydané vzorky sa nemenia.`)
    mkdirSync(kde, { recursive: true })
    for (const [meno, obsah] of Object.entries(doSuborov(dnesna))) writeFileSync(new URL(meno, kde), obsah)
  }, 180_000)

  test('S7 dáta každej vydanej verzie sa otvoria, zmenia a zosynchronizujú bez straty', async () => {
    // Pri výrobe prvej vzorky ešte žiadna nie je; inak musí byť aspoň jedna, inak by test nič neskúšal.
    expect(verzie.length > 0 || process.env['NOVA_VZORKA'] !== undefined, 'uložené vzorky').toBe(true)
    for (const verzia of verzie) await overVzorku(nacitaj(verzia), novyServer)
  }, 600_000)

  test('vzorka dnešnej verzie prejde tou istou skúškou, takže nástroj pri vydaní nesklame', async () => {
    await overVzorku(zoSuborov(doSuborov(dnesna)), novyServer)
    for (const [meno, obsah] of Object.entries(doSuborov(dnesna))) expect(obsah.length, meno).toBeLessThan(400_000)
  }, 180_000)

  // Zo starej vzorky by ďalšie verzie skúšali prechod z dát, aké ľudia v zariadeniach nemajú. V žiadosti o vydanie a pri
  // zostavovaní vydania je to chyba (VZORKA_PRESNE), na pracovných vetvách len pripomienka.
  test('uložená vzorka tejto verzie je z dnešného kódu: rovnaké obchody, tabuľky aj polia', () => {
    if (!verzie.includes(VERZIA)) return
    const [ulozena, dnes] = [tvar(nacitaj(VERZIA)), tvar(dnesna)]
    expect(dnes.length).toBeGreaterThan(100)
    const rozdiel = [...ulozena.filter((x) => !dnes.includes(x)).map((x) => `len vo vzorke: ${x}`), ...dnes.filter((x) => !ulozena.includes(x)).map((x) => `vo vzorke chýba: ${x}`)]
    if (process.env['VZORKA_PRESNE'] === 'ano') expect(rozdiel, 'Vzorku vyrobte znova: node scripts/nova-vzorka.mjs. Keď je táto verzia už vydaná, zvýšte číslo verzie.').toEqual([])
    else if (rozdiel.length > 0) console.warn(`Vzorka ${VERZIA} už nie je z dnešného kódu. Pred vydaním: node scripts/nova-vzorka.mjs\n${rozdiel.join('\n')}`)
  })

  test.each<[string, (v: Vzorka) => Vzorka, string]>([
    ['nové pole v riadku', (v) => premenuj(v, 'telefon', (t) => t.replaceAll('"spinavy":true', '"spinavy":true,"pribudlo":1')), 'zariadenie dokumenty.pribudlo'],
    ['nový obchod', (v) => premenuj(v, 'telefon', (t) => t.replace('"snimky":{', '"novinka":{"keyPath":null,"autoIncrement":false,"indexy":{},"riadky":[]},"snimky":{')), 'zariadenie novinka (null, false, {})'],
    ['nové nastavenie servera', (v) => naServeri(v, (t) => t.replace('{"k":"zalozeny"', '{"k":"pribudlo","v":1},{"k":"zalozeny"')), 'server priestor meta[pribudlo]'],
    ['nový stĺpec servera', (v) => naServeri(v, (t) => t.replaceAll('naposledy INTEGER NOT NULL', 'naposledy INTEGER NOT NULL, pribudlo TEXT')), 'pribudlo TEXT'],
  ])('tvar vzorky sa líši, keď pribudne: %s', (_, zmena, riadok) => {
    const nove = tvar(zmena(dnesna)).filter((x) => !tvar(dnesna).includes(x))
    expect(nove).toHaveLength(1)
    expect(nove[0]).toContain(riadok)
  })

  // Skúška, ktorá prejde vždy, nestojí za nič. Premenované meno vo vzorke je to isté ako premenované meno v kóde.
  /** Premenuje niečo v uložených dátach; očakávaný pohľad ostane. */
  const premenuj = (v: Vzorka, meno: string, f: (text: string) => string): Vzorka => {
    const { vidno, ...ulozene } = v.zariadenia[meno]!
    const pred = JSON.stringify(ulozene)
    const po = f(pred)
    if (po === pred) throw new Error('zmena vzorky nič nezmenila')
    return { ...v, zariadenia: { ...v.zariadenia, [meno]: { ...(JSON.parse(po) as typeof ulozene), vidno } } }
  }
  const naServeri = (v: Vzorka, f: (text: string) => string): Vzorka => ({ ...v, server: JSON.parse(f(JSON.stringify(v.server))) as Vzorka['server'] })
  test.each<[string, (v: Vzorka) => Vzorka]>([
    ['obchod „snimky“', (v) => premenuj(v, 'telefon', (t) => t.replace('"snimky":{', '"snimkyX":{'))],
    ['obchod „priestory“', (v) => premenuj(v, 'telefon', (t) => t.replace('"priestory":{', '"priestoryX":{'))],
    ['pole „druh“ v riadku dokumentu', (v) => premenuj(v, 'telefon', (t) => t.replaceAll('"druh":"poznamka"', '"druhX":"poznamka"'))],
    ['pole „spinavy“ (čo ešte neodišlo)', (v) => premenuj(v, 'telefon', (t) => t.replaceAll('"spinavy":true', '"spinavyX":true'))],
    ['pole „obsah“ fotky', (v) => premenuj(v, 'telefon', (t) => t.replaceAll('"obsah":{"$b"', '"obsahX":{"$b"'))],
    ['záznam zariadenia v úschove', (v) => premenuj(v, 'telefon', (t) => t.replace('"zariadenie":"eyJ', '"zariadenieX":"eyJ'))],
    ['kľúčenka spoločného zariadenia v úschove', (v) => premenuj(v, 'kuchyna', (t) => t.replace('"rodina":"', '"rodinaX":"'))],
    ['odkaz, ktorý čaká na odoslanie', (v) => premenuj(v, 'telefon', (t) => t.replaceAll('Čaká na internet.', 'Iný text.'))],
    ['stĺpec na serveri', (v) => naServeri(v, (t) => t.replaceAll('stopa', 'stopaX'))],
    ['tabuľka na serveri', (v) => naServeri(v, (t) => t.replaceAll('clenstvo', 'clenstvoX'))],
    ['meno tajomstva v úschove prehliadača', (v) => ({ ...v, uschovaWeb: JSON.parse(JSON.stringify(v.uschovaWeb).replaceAll('t:zariadenie', 't:zariadenieX')) as Vzorka['uschovaWeb'] })],
    ['súbor exportu', (v) => ({ ...v, export: v.export.slice(0, 200) })],
  ])('skúška padne, keď sa zmení: %s', async (_, zmena) => {
    const zla = zmena(dnesna)
    // Premenovaný stĺpec sa prejaví až čakaním; na rozhodnutie stačí menej než plný čas.
    await expect(Promise.race([overVzorku(zla, novyServer), new Promise((_ok, zle) => setTimeout(() => zle(new Error('nedokončilo sa')), 25_000))])).rejects.toThrow()
  }, 90_000)
})
