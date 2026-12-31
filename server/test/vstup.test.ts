// SPDX-License-Identifier: AGPL-3.0-only
import { randomBytes } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import {
  cestaPriestoru, cestaSchranky, cestaZachrany, kodujPrepisZachrany, NAJDLHSI_PREPIS, SCHRANKA_RAMEC, SCHRANKA_ZATVORENIE, textZachranaPrepis,
} from '@poznamkovnik/protokol'
import { predponaAdresy, Tempo } from '../src/adresa'
import { b, nahodneId, prihlas, sha, Spojenie, spravaZaloz, Ucet, zaloz } from './klient'
import { Ucet2 } from './klient2'
import { spustiSkusobnyServer } from './skusobny'
import type { SkusobnyServer } from './skusobny-typy'

let server: SkusobnyServer
let url: string
beforeAll(async () => {
  server = await spustiSkusobnyServer()
  url = server.url
}, 30_000)
afterAll(() => server?.zastav())

const MINUTA = 60_000

/** Spojenie so schránkou: všetky prijaté rámce v poradí a kód zatvorenia. */
async function schranka(id: string) {
  const ws = new WebSocket(url.replace('http', 'ws') + cestaSchranky(id))
  ws.binaryType = 'arraybuffer'
  const ramce: (string | Uint8Array)[] = []
  const cakaju: (() => void)[] = []
  ws.addEventListener('message', (e: MessageEvent) => {
    ramce.push(typeof e.data === 'string' ? e.data : new Uint8Array(e.data as ArrayBuffer))
    cakaju.shift()?.()
  })
  const zatvorene = new Promise<number>((ok) => ws.addEventListener('close', (e) => ok(e.code)))
  await new Promise((ok) => ws.addEventListener('open', ok))
  const dalsi = async () => {
    if (ramce.length === 0) await new Promise<void>((ok) => cakaju.push(ok))
    return ramce.shift()
  }
  return { ws, zatvorene, dalsi, ramce }
}

describe('párovacia schránka', () => {
  it('prepošle správy medzi dvoma stranami tak, ako prišli, a tretiu odmietne', async () => {
    const id = nahodneId()
    const a = await schranka(id)
    const c = await schranka(id)
    expect(await a.dalsi()).toBe(SCHRANKA_RAMEC.pripojena)
    expect(await c.dalsi()).toBe(SCHRANKA_RAMEC.pripojena)
    const [x, y] = [b(randomBytes(300)), b(randomBytes(1))]
    c.ws.send(x)
    a.ws.send(y)
    expect(await a.dalsi()).toEqual(x)
    expect(await c.dalsi()).toEqual(y)
    expect(await (await schranka(id)).zatvorene).toBe(SCHRANKA_ZATVORENIE.obsadena)
    expect(a.ramce).toEqual([])
    a.ws.close()
    expect(await c.dalsi()).toBe(SCHRANKA_RAMEC.odisla)
    // Kým je jedna strana pripojená, uvoľnené miesto už nikto nezaujme.
    expect(await (await schranka(id)).zatvorene).toBe(SCHRANKA_ZATVORENIE.obsadena)
    // Do úložiska sa nezapísalo nič.
    expect(await server.sqlSchranky(id, "SELECT name FROM sqlite_master WHERE name NOT LIKE '\\_%' ESCAPE '\\'")).toEqual([])
  })

  it('správa bez druhej strany, textová a priveľká správa spojenie ukončia', async () => {
    const sam = await schranka(nahodneId())
    sam.ws.send(b(randomBytes(3)))
    expect(await sam.zatvorene).toBe(SCHRANKA_ZATVORENIE.nespravne)
    for (const zla of ['text', new Uint8Array(70_000)]) {
      const id = nahodneId()
      const a = await schranka(id)
      const c = await schranka(id)
      await c.dalsi()
      a.ws.send(zla)
      expect(await a.zatvorene).toBe(SCHRANKA_ZATVORENIE.nespravne)
      expect(await c.dalsi()).toBe(SCHRANKA_RAMEC.odisla)
    }
  })

  it('P3 (server) po piatich minútach schránka nič neprepošle ani neprijme', async () => {
    const id = nahodneId()
    const a = await schranka(id)
    try {
      await server.posunHodiny(5 * MINUTA + 1_000)
      expect(await (await schranka(id)).zatvorene).toBe(SCHRANKA_ZATVORENIE.vyprsala)
      a.ws.send(b(randomBytes(3)))
      expect(await a.zatvorene).toBe(SCHRANKA_ZATVORENIE.vyprsala)
      await server.posunHodiny(0)
      const id2 = nahodneId()
      const [c, d] = [await schranka(id2), await schranka(id2)]
      d.ws.send(b(randomBytes(2)))
      await c.dalsi()
      await c.dalsi()
      await server.posunHodiny(5 * MINUTA + 1_000)
      c.ws.send(b(randomBytes(3)))
      expect(await d.zatvorene).toBe(SCHRANKA_ZATVORENIE.vyprsala)
      expect(d.ramce).toEqual([SCHRANKA_RAMEC.pripojena])
    } finally {
      await server.posunHodiny(0)
    }
  })
})

describe('záchranná záloha', () => {
  const prepis = (u: Ucet, id: string, zaloha: Uint8Array, cas = Date.now(), podpisal = u) =>
    kodujPrepisZachrany({
      identitaPk: u.identita.pk, cas, zaloha: b(zaloha), podpis: podpisal.identita.podpis(textZachranaPrepis(id, sha(zaloha), cas)),
    })
  const put = async (id: string, telo: Uint8Array | string, hlavicky: Record<string, string> = {}) =>
    (await fetch(url + cestaZachrany(id), { method: 'PUT', body: telo as BodyInit, headers: hlavicky })).status
  const get = async (id: string) => {
    const o = await fetch(url + cestaZachrany(id))
    return o.status === 200 ? new Uint8Array(await o.arrayBuffer()) : o.status
  }

  it('P9 (server) prepísať a zmazať ju smie len identita, ktorá ju založila, a len novším zápisom', async () => {
    const u = new Ucet()
    const iny = new Ucet()
    const id = nahodneId()
    const [z1, z2] = [b(randomBytes(72)), b(randomBytes(72))]
    expect(await get(id)).toBe(404)
    expect(await put(id, prepis(u, id, z1, 1_000, iny))).toBe(403)
    expect(await put(id, prepis(u, nahodneId(), z1))).toBe(403)
    expect(await get(id)).toBe(404)
    expect(await put(id, prepis(u, id, z1, 1_000))).toBe(204)
    expect(await get(id)).toEqual(z1)
    expect(await put(id, prepis(iny, id, z2, 2_000))).toBe(403)
    expect(await put(id, prepis(u, id, z2, 1_000))).toBe(409)
    expect(await put(id, prepis(u, id, z2, 2_000))).toBe(204)
    // Zopakovanie zachyteného starého zápisu.
    expect(await put(id, prepis(u, id, z1, 1_000))).toBe(409)
    expect(await get(id)).toEqual(z2)
    expect(await put(id, prepis(u, id, new Uint8Array(), 3_000))).toBe(204)
    // Zrušená záloha sa dá odlíšiť od takej, ktorá nikdy nebola, a starý zápis ju nevráti.
    expect(await get(id)).toBe(410)
    expect(await put(id, prepis(u, id, z2, 2_000))).toBe(409)
    expect(await get(id)).toBe(410)
    // Zrušenie zálohy, ktorá nie je, nič nezapíše.
    const ina = nahodneId()
    expect(await put(ina, prepis(u, ina, new Uint8Array(), 1_000))).toBe(204)
    expect(await get(ina)).toBe(404)
  })

  it('poškodené a priveľké telo a čas z budúcnosti odmietne', async () => {
    const u = new Ucet()
    const id = nahodneId()
    expect(await put(id, new Uint8Array(30))).toBe(400)
    // Zo siete sa číta najviac toľko, koľko má najdlhší platný zápis (formát 2, 0026).
    expect(await put(id, new Uint8Array(NAJDLHSI_PREPIS))).toBe(400)
    expect(await put(id, new Uint8Array(NAJDLHSI_PREPIS + 1))).toBe(413)
    expect(await put(id, prepis(u, id, b(randomBytes(72)), Date.now() + 3 * 24 * 3_600_000))).toBe(400)
    expect((await fetch(url + cestaZachrany(id), { method: 'DELETE' })).status).toBe(405)
    expect(await get(id)).toBe(404)
  })

  it('ochrana 2: tá istá identita zálohu raz prevedie, potom ju starým podpisom ani s iným druhým kľúčom nezmení nikto', async () => {
    const u = new Ucet()
    const [u2, zlodej] = [new Ucet2(u), new Ucet2(u)]
    const id = nahodneId()
    const [z1, z2] = [b(randomBytes(72)), b(randomBytes(72))]
    const prepis2 = (kto: Ucet2, zaloha: Uint8Array, cas: number, podpisal = kto) => kodujPrepisZachrany({
      identitaPk: kto.ucet.identita.pk, identitaPq: kto.kluc.pqPk, cas, zaloha: b(zaloha), podpis: podpisal.kluc.podpis(textZachranaPrepis(id, sha(zaloha), cas, 2)),
    })
    expect(await put(id, prepis(u, id, z1, 10))).toBe(200)
    expect(await put(id, prepis2(new Ucet2(new Ucet()), z2, 20))).toBe(403)
    expect(await put(id, prepis2(u2, z2, 20, zlodej))).toBe(403)
    expect(await put(id, prepis2(u2, z2, 20))).toBe(200)
    expect(await get(id)).toEqual(new Uint8Array(z2))
    expect(await put(id, prepis(u, id, z1, 30))).toBe(403)
    expect(await put(id, prepis2(zlodej, new Uint8Array(), 30))).toBe(403)
    expect(await put(id, prepis2(u2, z1, 20))).toBe(409)
    expect(await put(id, prepis2(u2, new Uint8Array(), 30))).toBe(200)
  })

  it('V8 záchranná záloha sa dá zmazať spolu s účtom', async () => {
    const u = new Ucet()
    const id = nahodneId()
    await put(id, prepis(u, id, b(randomBytes(72)), 1))
    const { s } = await zaloz(url, u.zariadenie(), u.sukromny)
    s.posli({ typ: 'zmaz_priestor', vyrok: u.vyrokZmaz(u.sukromny) })
    expect((await s.chyba()).kod).toBe('zmazany_priestor')
    expect(await put(id, prepis(u, id, new Uint8Array(), 2))).toBe(204)
    expect(await get(id)).toBe(410)
  })
})

describe('vstup Workera', () => {
  const stav = async (cesta: string, init: RequestInit = {}) => (await fetch(url + cesta, init)).status

  it('chybnú cestu, spôsob a cudzí pôvod odmietne skôr, než sa dotkne objektu', async () => {
    const pred = (await server.stav()).instancie
    expect(await stav('/')).toBe(404)
    expect(await stav('/s/')).toBe(404)
    expect(await stav('/s/xyz')).toBe(404)
    expect(await stav(`/s/${'A'.repeat(32)}`)).toBe(404)
    expect(await stav(`/s/${nahodneId()}/viac`)).toBe(404)
    expect(await stav(cestaPriestoru(nahodneId()))).toBe(426)
    expect(await stav(cestaSchranky(nahodneId()))).toBe(426)
    expect(await stav('/k/brana')).toBe(404)
    expect(await stav('/k/z:brana')).toBe(404)
    for (const origin of ['https://zly.example', 'ziadny', 'null', 'https://tauri.localhost.zly.example']) {
      expect(await stav(cestaPriestoru(nahodneId()), { headers: { origin } }), origin).toBe(403)
    }
    expect((await server.stav()).instancie).toBe(pred)
  })

  it('/verzia povie len commit zostavy, len povolenému pôvodu a bez dotyku objektu', async () => {
    const pred = (await server.stav()).instancie
    const o = await fetch(`${url}/verzia`, { headers: { origin: 'https://tauri.localhost' } })
    expect(o.status).toBe(200)
    // Skutočný commit dopĺňa workflow Nasadenie, ktorý ho potom aj porovná.
    expect(await o.json()).toEqual({ zostava: 'miestna' })
    expect(await stav('/verzia', { headers: { origin: 'https://zly.example' } })).toBe(403)
    expect(await stav('/verzia', { method: 'POST' })).toBe(405)
    expect(await stav('/verzia/viac')).toBe(404)
    expect((await server.stav()).instancie).toBe(pred)
  })

  it('V3 prílohy server neprijíma, ani malú', async () => {
    const posli = (velkost: number) => stav(`/p/${nahodneId()}/${nahodneId()}`, { method: 'PUT', body: new Uint8Array(velkost) })
    expect(await posli(10)).toBe(403)
    // Veľké telo server ani nečíta. Klient, ktorý ho ešte posiela, vtedy môže namiesto 403 dostať zatvorené spojenie.
    const velke = await posli(1_100_000).catch((chyba: { cause?: { code?: string } }) => chyba.cause?.code)
    expect([403, 'EPIPE', 'ECONNRESET', 'UND_ERR_SOCKET']).toContain(velke)
  })

  it('prehliadač z povolenej adresy dostane hlavičky CORS', async () => {
    const o = await fetch(url + cestaZachrany(nahodneId()), { method: 'OPTIONS', headers: { origin: 'https://tauri.localhost' } })
    expect(o.status).toBe(204)
    expect(o.headers.get('access-control-allow-origin')).toBe('https://tauri.localhost')
    expect(o.headers.get('access-control-allow-methods')).toBe('GET, PUT')
  })

  it('jedna adresa smie asi 300 požiadaviek za minútu', async () => {
    const hlavicky = { 'x-skusobna-adresa': '192.0.2.7' }
    const stavy: number[] = []
    for (let i = 0; i < 310; i++) stavy.push(await stav('/s/zle', { headers: hlavicky }))
    expect(stavy.slice(0, 100).every((x) => x === 404)).toBe(true)
    // Na prelome minúty by sa okno vynulovalo, preto stačí, že limit zasiahol alebo sa okno zmenilo.
    if (Math.floor(Date.now() / MINUTA) === Math.floor((Date.now() - 5_000) / MINUTA)) expect(stavy.at(-1)).toBe(429)
    expect(await stav('/s/zle', { headers: { 'x-skusobna-adresa': '192.0.2.8' } })).toBe(404)
  })

  it('z jednej adresy sa dá založiť len obmedzený počet priestorov za deň; adresa sa neukladá', async () => {
    const maly = await spustiSkusobnyServer({ nastavenia: { PRIESTORY_ADRESA_MAX: '3' } })
    try {
      const skus = async (adresa: string) => {
        const u = new Ucet()
        const s = await Spojenie.otvor(maly.url, u.sukromny, adresa)
        s.posli(spravaZaloz(u.zariadenie(), u.sukromny, (await s.cakaj('vyzva')).nonce))
        return Promise.race([s.cakaj('vitaj').then(() => 'vitaj', () => ''), s.chyba().then((c) => c.kod)])
      }
      // Jedna domácnosť má celú predponu IPv6.
      expect([await skus('2001:db8::1'), await skus('2001:db8::2'), await skus('2001:db8::3')]).toEqual(['vitaj', 'vitaj', 'vitaj'])
      expect(await skus('2001:db8::4')).toBe('pomalsie')
      expect(await skus('2001:db8:0:1::4')).toBe('vitaj')
      const tabulky = JSON.stringify([
        await maly.sqlSchranky('brana', 'SELECT * FROM adresy'), await maly.sqlSchranky('brana', 'SELECT * FROM pocitadla'),
      ])
      expect(tabulky).not.toContain('2001')
      expect((await maly.sqlSchranky('brana', 'SELECT * FROM adresy')).length).toBeGreaterThan(0)
    } finally {
      await maly.zastav()
    }
  }, 30_000)

  it('predpona adresy: IPv4 celá, IPv6 /64', () => {
    expect(predponaAdresy('192.0.2.1')).toBe('192.0.2.1')
    expect(predponaAdresy('::ffff:192.0.2.1')).toBe('192.0.2.1')
    expect(predponaAdresy('2001:db8:1:2:3:4:5:6')).toBe('2001:db8:1:2')
    expect(predponaAdresy('2001:0DB8:0001:0002::1')).toBe('2001:db8:1:2')
    expect(predponaAdresy('2001:db8::1')).toBe('2001:db8:0:0')
    expect(predponaAdresy('')).toBe('')
  })

  it('počítadlo tempa sa po minúte vynuluje', () => {
    const t = new Tempo(2)
    expect([t.smie('a', 0), t.smie('a', 1), t.smie('a', 2), t.smie('b', 3), t.smie('a', MINUTA)]).toEqual([true, true, false, true, true])
  })
})

it('uspanie po skutočnej nečinnosti: spojenie po 12 sekundách ticha funguje ďalej', async () => {
  const u = new Ucet()
  const z = u.zariadenie()
  const { s } = await zaloz(url, z, u.sukromny)
  const { s: t } = await prihlas(url, u.zariadenie(), u.sukromny)
  const pred = (await server.stav()).instancie
  await new Promise((ok) => setTimeout(ok, 12_000))
  const o = z.obalka(u.sukromny)
  await s.posliObalky(0, o)
  expect((await t.cakaj('nove')).obalky).toEqual([o])
  expect((await server.stav()).instancie).toBeGreaterThan(pred)
}, 30_000)

