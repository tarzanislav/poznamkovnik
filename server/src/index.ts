// SPDX-License-Identifier: AGPL-3.0-only
//
// Vstup servera (0002 §8.1). Chybnú požiadavku odmietne skôr, než sa dotkne objektu, aby nestála
// zapísané riadky. Nič nezaznamenáva.
import { CESTY, ChybaProtokolu, kodujSpravuServera, LIMITY, NAJDLHSI_PREPIS, PREDPONA_ZACHRANY, STAV_ZALOHY, type UkonOdkazov, UKONY_ODKAZOV, ZATVORENIE } from '@poznamkovnik/protokol'
import adresy from '../../adresy.json'
import { predponaAdresy, Tempo } from './adresa'
import { najblizsiaPolnoc, teraz } from './hodiny'
import { NAJVIAC_BAJTOV, vybavOdkazy } from './odkazy'
import { jeVycerpanyLimit, Priestor } from './priestor'
import { objektPriestoru, objektSchranky, type Prostredie } from './prostredie'
import { type OdpovedZalohy, Schranka } from './schranka'

export { Priestor, Schranka }

/** Aplikácia vo Windows a Androide (docs/nemenne-hodnoty.md). */
const POVOD_OBALU = 'https://tauri.localhost'
const ID = /^[0-9a-f]{32}$/
/**
 * Commit, z ktorého sa server zostavil; dopĺňa ho workflow Nasadenie cez `--define`. Podľa neho sa po nasadení overí, že
 * odpovedá naozaj nová verzia. V miestnej zostave chýba.
 */
declare const __ZOSTAVA__: string | undefined
const ZOSTAVA = typeof __ZOSTAVA__ === 'string' ? __ZOSTAVA__ : 'miestna'
const tempo = new Tempo(300)

const HTTP_ZALOHY: Readonly<Record<OdpovedZalohy, number>> = {
  hotovo: 204, nespravne: 400, bez_prava: 403, stare: 409, plny: 507, pomalsie: 429,
}

export default {
  async fetch(request, env): Promise<Response> {
    const url = new URL(request.url)
    const povod = request.headers.get('origin') ?? ''
    if (!povolenyPovod(povod, env)) return new Response(null, { status: 403 })
    const spojenie = request.headers.get('upgrade')?.toLowerCase() === 'websocket'
    const [, , id = '', ...zvysok] = url.pathname.split('/')
    const cesta = `/${url.pathname.split('/')[1] ?? ''}/`
    if (zvysok.length > 0 && cesta !== CESTY.priloha) return odpoved(povod, 404)

    const adresa = predponaAdresy(request.headers.get('cf-connecting-ip') ?? '')
    const cas = teraz()
    if (!tempo.smie(adresa, cas)) {
      if (cesta === CESTY.priestor && spojenie) return odmietnuteSpojenie('pomalsie', cas + 60_000)
      return odpoved(povod, 429, { 'retry-after': '60' })
    }
    // Bez dotyku objektu, bez zápisu a bez údajov o ľuďoch.
    if (url.pathname === '/verzia') {
      if (request.method !== 'GET') return odpoved(povod, 405)
      return odpoved(povod, 200, { 'content-type': 'application/json' }, JSON.stringify({ zostava: ZOSTAVA }))
    }
    try {
      if (cesta === CESTY.priestor && ID.test(id)) {
        if (!spojenie) return odpoved(povod, 426)
        return await objektPriestoru(env, id).fetch(preposli(request, adresa))
      }
      if (cesta === CESTY.schranka && ID.test(id)) {
        if (!spojenie) return odpoved(povod, 426)
        return await objektSchranky(env, id).fetch(preposli(request, ''))
      }
      if (cesta === CESTY.schranka && id.startsWith(PREDPONA_ZACHRANY) && ID.test(id.slice(PREDPONA_ZACHRANY.length))) {
        return await zaloha(request, env, id, adresa, povod)
      }
      if (cesta === CESTY.odkazy && Object.hasOwn(UKONY_ODKAZOV, id)) return await odkazy(request, env, id as UkonOdkazov, adresa, povod)
      // Prílohy server zatiaľ neprijíma (0002 §8.4).
      if (cesta === CESTY.priloha) return odpoved(povod, 403)
      return odpoved(povod, 404)
    } catch (e) {
      const skusPo = jeVycerpanyLimit(e) ? najblizsiaPolnoc(cas) : cas + 60_000
      // Prehliadač stav HTTP pri spojení nevidí, dôvod preto dostane ako správu.
      if (cesta === CESTY.priestor && spojenie) return odmietnuteSpojenie('preplnene', skusPo)
      return odpoved(povod, 503, { 'retry-after': String(Math.ceil((skusPo - cas) / 1000)) })
    }
  },
} satisfies ExportedHandler<Prostredie>

async function zaloha(request: Request, env: Prostredie, meno: string, adresa: string, povod: string): Promise<Response> {
  if (request.method === 'OPTIONS') {
    return odpoved(povod, 204, { 'access-control-allow-methods': 'GET, PUT', 'access-control-max-age': '86400' })
  }
  if (request.method === 'GET') {
    const data = await objektSchranky(env, meno).citajZalohu()
    if (typeof data === 'string') return odpoved(povod, STAV_ZALOHY[data])
    return odpoved(povod, 200, { 'content-type': 'application/octet-stream' }, data)
  }
  if (request.method !== 'PUT') return odpoved(povod, 405)
  // Limit platí aj bez hlavičky s dĺžkou.
  const telo = await citajNajviac(request, NAJDLHSI_PREPIS)
  if (!telo) return odpoved(povod, 413)
  try {
    return odpoved(povod, HTTP_ZALOHY[await objektSchranky(env, meno).zapisZalohu(telo, adresa)])
  } catch (e) {
    // Chyba z objektu príde bez pôvodnej triedy, len s menom.
    if (e instanceof ChybaProtokolu || (e instanceof Error && (e.name === 'ChybaProtokolu' || e.message.startsWith('ChybaProtokolu')))) {
      return odpoved(povod, 400)
    }
    throw e
  }
}

/** Odkazy autorovi (0005). */
async function odkazy(request: Request, env: Prostredie, ukon: UkonOdkazov, adresa: string, povod: string): Promise<Response> {
  if (request.method === 'OPTIONS') {
    return odpoved(povod, 204, { 'access-control-allow-methods': 'POST', 'access-control-max-age': '86400' })
  }
  if (request.method !== 'POST') return odpoved(povod, 405)
  const telo = await citajNajviac(request, NAJVIAC_BAJTOV[ukon])
  if (!telo) return odpoved(povod, 413)
  const v = await vybavOdkazy(env, ukon, telo, adresa)
  return odpoved(povod, v.stav, {
    ...(v.telo ? { 'content-type': 'application/octet-stream' } : {}),
    ...(v.skusPo ? { 'retry-after': String(Math.max(1, Math.ceil((v.skusPo - teraz()) / 1000))) } : {}),
  }, v.telo ?? null)
}

async function citajNajviac(request: Request, najviac: number): Promise<Uint8Array<ArrayBuffer> | undefined> {
  const telo = new Uint8Array(najviac)
  let i = 0
  if (!request.body) return telo.slice(0, 0)
  for await (const cast of request.body as ReadableStream<Uint8Array>) {
    if (i + cast.length > najviac) return undefined
    telo.set(cast, i)
    i += cast.length
  }
  return telo.slice(0, i)
}

function povolenyPovod(povod: string, env: Prostredie): boolean {
  return povod !== '' && [adresy.web, POVOD_OBALU, ...env.POVODY_NAVYSE.split(',').filter(Boolean)].includes(povod)
}

/** Objekt dostane len to, čo potrebuje: ani adresu, ani hlavičky klienta. */
function preposli(request: Request, adresa: string): Request {
  return new Request('https://objekt/', { headers: { upgrade: request.headers.get('upgrade') ?? '', 'x-adresa': adresa } })
}

function odpoved(povod: string, status: number, hlavicky: Record<string, string> = {}, telo: BodyInit | null = null): Response {
  return new Response(telo, {
    status,
    headers: { 'access-control-allow-origin': povod, vary: 'origin', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...hlavicky },
  })
}

function odmietnuteSpojenie(kod: 'preplnene' | 'pomalsie', skusPo: number): Response {
  const [klient, server] = Object.values(new WebSocketPair()) as [WebSocket, WebSocket]
  server.accept()
  server.send(kodujSpravuServera({ typ: 'chyba', kod, skus_po: skusPo }))
  server.close(ZATVORENIE.chyba)
  return new Response(null, { status: 101, webSocket: klient })
}
