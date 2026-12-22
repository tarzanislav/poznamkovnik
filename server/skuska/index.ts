// SPDX-License-Identifier: AGPL-3.0-only
//
// Skúšobný program (0004, „Overiť skúšobným serverom“, body 1 až 3). Ukáže jednoduchú stránku
// s výsledkom. Ukladá len počítadlo a skúšobné bajty, žiadne údaje ľudí. Po overení sa v paneli
// Cloudflare zmaže; so serverom synchronizácie nemá nič spoločné.
import { DurableObject } from 'cloudflare:workers'

interface Prostredie {
  readonly SKUSKA: DurableObjectNamespace<Skuska>
}

interface Vysledok {
  readonly nazov: string
  readonly ok: boolean
  readonly podrobnosti: string
}

/** Každé vytvorenie objektu v pamäti dostane iné číslo; podľa neho sa pozná uspanie. */
export class Skuska extends DurableObject<Prostredie> {
  private readonly vznik = Date.now()

  constructor(ctx: DurableObjectState, env: Prostredie) {
    super(ctx, env)
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'))
  }

  private posledne: { cas: number; vysledky: Vysledok[] } | undefined

  over(): Vysledok[] {
    // Stránka je verejná; opakované otváranie nesmie míňať denné zapísané riadky účtu.
    if (!this.posledne || this.posledne.cas + 10_000 < Date.now()) this.posledne = { cas: Date.now(), vysledky: this.skusaj() }
    return this.posledne.vysledky
  }

  private skusaj(): Vysledok[] {
    const sql = this.ctx.storage.sql
    const von: Vysledok[] = []
    const skus = (nazov: string, f: () => string): void => {
      try {
        von.push({ nazov, ok: true, podrobnosti: f() })
      } catch (e) {
        von.push({ nazov, ok: false, podrobnosti: e instanceof Error ? e.message : 'neznáma chyba' })
      }
    }
    skus('Úložisko SQLite zapíše a prečíta', () => {
      sql.exec('CREATE TABLE IF NOT EXISTS skuska(id INTEGER PRIMARY KEY, pocet INTEGER NOT NULL, prvy INTEGER NOT NULL)')
      sql.exec('INSERT INTO skuska VALUES(1, 1, ?) ON CONFLICT(id) DO UPDATE SET pocet = pocet + 1', Date.now())
      const r = sql.exec<{ pocet: number; prvy: number }>('SELECT pocet, prvy FROM skuska').one()
      return `${r.pocet}. otvorenie stránky, prvé ${new Date(r.prvy).toISOString()}`
    })
    skus('Jeden vložený riadok sa počíta raz', () => {
      sql.exec('CREATE TABLE IF NOT EXISTS obalky(por INTEGER PRIMARY KEY, data BLOB NOT NULL)')
      sql.exec('DELETE FROM obalky')
      const { rowsWritten } = sql.exec('INSERT INTO obalky VALUES(1, ?)', new Uint8Array(300))
      if (rowsWritten !== 1) throw new Error(`zapísaných ${rowsWritten}`)
      return 'zapísaný 1 riadok'
    })
    skus('Najväčšia obálka (4 MB) sa zmestí do riadku', () => {
      this.ctx.storage.transactionSync(() => sql.exec('INSERT INTO obalky VALUES(2, ?)', new Uint8Array(4_000_000)))
      sql.exec('DELETE FROM obalky')
      return 'áno'
    })
    skus('Objekt pozná svoje meno', () => {
      if (this.ctx.id.name !== 'skuska') throw new Error('meno chýba')
      return 'áno'
    })
    const j = (this.ctx.id as { jurisdiction?: string }).jurisdiction
    von.push({ nazov: 'Objekt je v jurisdikcii EÚ', ok: j === 'eu', podrobnosti: j ?? 'jurisdikcia chýba' })
    return von
  }

  override fetch(): Response {
    const [klient, server] = Object.values(new WebSocketPair()) as [WebSocket, WebSocket]
    this.ctx.acceptWebSocket(server)
    return new Response(null, { status: 101, webSocket: klient })
  }
  override webSocketMessage(ws: WebSocket): void {
    ws.send(JSON.stringify({ vznik: this.vznik }))
  }
  override webSocketClose(ws: WebSocket): void {
    ws.close(1000)
  }
}

export default {
  async fetch(request, env): Promise<Response> {
    const cesta = new URL(request.url).pathname
    if (cesta !== '/' && cesta !== '/spojenie') return new Response(null, { status: 404 })
    let objekt: DurableObjectStub<Skuska>
    let vysledky: Vysledok[]
    try {
      const ns = env.SKUSKA.jurisdiction('eu')
      objekt = ns.get(ns.idFromName('skuska'))
      if (cesta === '/spojenie') {
        if (request.headers.get('upgrade') !== 'websocket') return new Response(null, { status: 426 })
        return await objekt.fetch(request)
      }
      vysledky = await objekt.over()
      const k = (await crypto.subtle.generateKey('Ed25519', false, ['sign', 'verify'])) as CryptoKeyPair
      const text = new Uint8Array(300)
      const ok = await crypto.subtle.verify('Ed25519', k.publicKey, await crypto.subtle.sign('Ed25519', k.privateKey, text), text)
      vysledky.push({ nazov: 'Server overí podpis Ed25519', ok, podrobnosti: ok ? 'áno' : 'nie' })
    } catch (e) {
      vysledky = [{ nazov: 'Objekt v jurisdikcii EÚ sa dá otvoriť', ok: false, podrobnosti: e instanceof Error ? e.message : 'neznáma chyba' }]
    }
    const odtlacok = btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(SKRIPT)))))
    return new Response(stranka(vysledky), {
      headers: {
        'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex',
        'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; script-src 'sha256-" + odtlacok + "'; connect-src 'self'",
      },
    })
  },
} satisfies ExportedHandler<Prostredie>

const text = (s: string): string => s.replace(/[&<>"]/g, (z) => `&#${z.charCodeAt(0)};`)

function stranka(vysledky: readonly Vysledok[]): string {
  const vsetko = vysledky.every((v) => v.ok)
  const riadky = vysledky.map((v) => `<li>${v.ok ? '✅' : '❌'} <b>${text(v.nazov)}</b><br>${text(v.podrobnosti)}</li>`).join('')
  return `<!doctype html><html lang="sk"><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>Skúška servera</title>
<style>body{font:18px/1.5 system-ui,sans-serif;max-width:40rem;margin:2rem auto;padding:0 1rem}li{margin:.7rem 0;list-style:none}ul{padding:0}</style>
<h1>${vsetko ? '✅ Základ servera funguje' : '❌ Niečo nefunguje'}</h1>
<ul>${riadky}<li id="spanok">⏳ <b>Spojenie prežije uspanie servera</b><br>skúša sa, potrvá to asi pol minúty…</li></ul>
<p>Stránku stačí odfotiť alebo jej text poslať pomocníkovi. Nie sú na nej žiadne tajné údaje.</p>
<script>${SKRIPT}</script></html>`
}

/** Po 25 sekundách ticha sa objekt uspí; ak ďalšia správa príde inej inštancii po tom istom spojení, prebudenie funguje. */
const SKRIPT = `const s=document.getElementById('spanok');const w=new WebSocket(location.origin.replace('http','ws')+'/spojenie');let a;
const u=(z,t)=>{s.innerHTML=z+' <b>Spojenie prežije uspanie servera</b><br>'+t};
w.onopen=()=>w.send('1');w.onclose=()=>u('❌','spojenie sa prerušilo');w.onerror=()=>u('❌','spojenie sa neotvorilo');
w.onmessage=e=>{const v=JSON.parse(e.data).vznik;if(a===undefined){a=v;setTimeout(()=>w.send('2'),25000);return}
w.onclose=null;w.close();u('✅',v===a?'spojenie funguje; server sa medzitým neuspal, skúste stránku obnoviť':'server sa uspal a tou istou cestou sa zobudil')};`
