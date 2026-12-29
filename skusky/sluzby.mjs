// SPDX-License-Identifier: MPL-2.0
//
// Miestne služby pre skúšky celku. Spúšťa ich skusky/skusky.py, dajú sa spustiť aj samostatne:
//   node skusky/sluzby.mjs <priečinok zostavy>
//
//  - http://localhost:4873  webová aplikácia s hlavičkami zo súboru _headers ako v prevádzke
//  - http://localhost:4874  skutočný Worker (Miniflare) za prostredníkom, ktorý vie spojenie zariadenia prerušiť
//  - http://localhost:4875  ovládanie skúšky (len 127.0.0.1)
//
// Zariadenie sa rozozná podľa prípony „zariadenie/<meno>“ v hlavičke User-Agent.
import { existsSync, readFileSync, statSync } from 'node:fs'
import { createServer as httpServer } from 'node:http'
import { registerHooks } from 'node:module'
import { connect, createServer as tcpServer } from 'node:net'
import { extname, join, normalize } from 'node:path'
import { gzipSync } from 'node:zlib'

// Skúšobný server je v TypeScripte s cestami bez prípony; Node ju potrebuje doplniť.
registerHooks({
  resolve(kam, okolie, dalej) {
    try {
      return dalej(kam, okolie)
    } catch (e) {
      if (kam.startsWith('.') && !/\.[cm]?[jt]s$/.test(kam)) return dalej(`${kam}.ts`, okolie)
      throw e
    }
  },
})
const { spustiSkusobnyServer, spustiSkusobnuSluzbu } = await import('../server/test/skusobny.ts')
const { novyOdber } = await import('../packages/jadro/test/pomocky/prehliadac.ts')

// Iný prvý port dovolí skúšať vedľa bežiacej skúšobne (skusky/webkit.py).
const WEB = Number(process.env.SKUSKY_PORT ?? 4873)
const [SYNC, OVLADANIE] = [WEB + 1, WEB + 2]
let priecinok = process.argv[2]
if (!priecinok) throw new Error('Chýba priečinok zostavy')

// ───────────── Webová aplikácia ─────────────

const DRUHY = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.wasm': 'application/wasm',
  '.json': 'application/json', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8', '.webmanifest': 'application/manifest+json',
}

/** Súbor `_headers` Cloudflare: cesta (s `*` na konci) a pod ňou odsadené hlavičky; platia všetky zhody. */
function hlavicky(cesta) {
  const von = { 'cache-control': 'public, max-age=0, must-revalidate' }
  let plati = false
  for (const r of readFileSync(join(priecinok, '_headers'), 'utf8').split('\n')) {
    if (/^\S/.test(r)) plati = r.endsWith('*') ? cesta.startsWith(r.slice(0, -1)) : cesta === r
    else if (plati && r.trim()) von[r.slice(0, r.indexOf(':')).trim().toLowerCase()] = r.slice(r.indexOf(':') + 1).trim()
  }
  return von
}

/** Súbory s touto príponou web nepodá: `caka` ich drží, kým sa neuvoľnia, `zlyha` spojenie pretrhne. */
let podrzane
const cakajuce = []

const web = httpServer((poziadavka, odpoved) => {
  // Priečinok, ktorý nie je, znamená výpadok webu s aplikáciou.
  if (!existsSync(priecinok)) return poziadavka.socket.destroy()
  const cesta = decodeURIComponent(new URL(poziadavka.url, 'http://x').pathname)
  const subor = join(priecinok, normalize(cesta === '/' ? '/index.html' : cesta))
  const h = hlavicky(cesta)
  if (cesta === '/_headers' || !subor.startsWith(priecinok) || !statSync(subor, { throwIfNoEntry: false })?.isFile()) return odpoved.writeHead(404, h).end()
  if (podrzane && cesta.endsWith(podrzane.pripona)) {
    if (podrzane.ako === 'zlyha') return poziadavka.socket.destroy()
    return void cakajuce.push(() => podaj(poziadavka, odpoved, subor, h))
  }
  podaj(poziadavka, odpoved, subor, h)
}).listen(WEB, '127.0.0.1')

function podaj(poziadavka, odpoved, subor, h) {
  // Cloudflare text a WebAssembly posiela stlačené; bez toho by meranie na pomalej sieti klamalo.
  const stlac = !/\.(png|woff2)$/.test(subor) && /\bgzip\b/.test(poziadavka.headers['accept-encoding'] ?? '')
  odpoved
    .writeHead(200, { ...h, 'content-type': DRUHY[extname(subor)] ?? 'application/octet-stream', ...(stlac ? { 'content-encoding': 'gzip', vary: 'accept-encoding' } : {}) })
    .end(stlac ? gzipSync(readFileSync(subor)) : readFileSync(subor))
}

// ───────────── Server a sieť medzi ním a zariadeniami ─────────────

// Upozornenia idú miestnej náhrade služby prehliadača, nikdy skutočnej.
const sluzba = await spustiSkusobnuSluzbu()
const odbery = []
const spusti = (nastavenia = {}, moznosti = {}) => spustiSkusobnyServer({ ...moznosti, nastavenia: { POVODY_NAVYSE: `http://localhost:${WEB}`, SKUSOBNA_SLUZBA: process.env.SKUSKY_SLUZBA ?? sluzba.url, ...nastavenia } })
let server = await spusti()

/** Stav siete zariadenia: `ide`, `odpojena` (spojenie sa nenadviaže), `hlucha` (nadviaže sa, ale nič neprejde). */
const siet = new Map()
const spojenia = new Set()
const pravidlo = (z) => siet.get(z) ?? { stav: 'ide' }

const prostrednik = tcpServer((klient) => {
  let zariadenie = '?'
  let ciel
  let zaciatok = Buffer.alloc(0)
  const zavri = () => {
    klient.destroy()
    ciel?.destroy()
    spojenia.delete(spojenie)
  }
  const spojenie = { zavri, meno: () => zariadenie }
  spojenia.add(spojenie)
  klient.on('error', zavri).on('close', zavri)
  klient.on('data', (kus) => {
    if (!ciel) {
      zaciatok = Buffer.concat([zaciatok, kus])
      if (!zaciatok.includes('\r\n\r\n')) return
      zariadenie = /user-agent:.*zariadenie\/(\S+)/i.exec(zaciatok.toString('latin1'))?.[1] ?? '?'
      const p = pravidlo(zariadenie)
      if (p.stav === 'odpojena') return zavri()
      ciel = connect(Number(new URL(server.url).port), '127.0.0.1')
      ciel.on('error', zavri).on('close', zavri)
      ciel.on('data', (d) => pravidlo(zariadenie).stav === 'ide' && klient.write(d))
      kus = zaciatok
    }
    const p = pravidlo(zariadenie)
    if (p.stav === 'hlucha') return
    // Výpadok uprostred odosielania: prejde len zadaný počet bajtov a spojenie sa pretrhne.
    if (p.este !== undefined && kus.length > p.este) {
      ciel.write(kus.subarray(0, p.este), zavri)
      siet.set(zariadenie, { stav: 'odpojena' })
      return
    }
    if (p.este !== undefined) p.este -= kus.length
    ciel.write(kus)
  })
}).listen(SYNC, '127.0.0.1')

const prikazy = {
  siet: ({ zariadenie, stav, este }) => {
    siet.set(zariadenie, { stav, este })
    if (stav === 'odpojena') for (const s of [...spojenia]) if (s.meno() === zariadenie) s.zavri()
  },
  web: ({ kam }) => void (priecinok = kam),
  podrz: ({ pripona, ako }) => {
    podrzane = pripona ? { pripona, ako } : undefined
    if (!podrzane) for (const f of cakajuce.splice(0)) f()
  },
  /** `vstup` a `kam`: server z iného vydania a priečinok, v ktorom jeho údaje prežijú výmenu (server/test/skusobny-typy.d.ts). */
  novy: async ({ nastavenia, vstup, kam }) => {
    for (const s of [...spojenia]) s.zavri()
    siet.clear()
    await server.zastav()
    server = await spusti(nastavenia, { vstup, kam })
  },
  server: ({ co, udaje }) => server[co](...udaje),
  odber: async () => {
    const o = await novyOdber()
    odbery.push(o)
    return { adresa: o.adresa, p256dh: Buffer.from(o.p256dh).toString('base64'), auth: Buffer.from(o.auth).toString('base64') }
  },
  /** Čo služba dostala pre jeden odber; `text` je to, čo by prehliadač po rozšifrovaní odovzdal pomocnému skriptu. */
  prijate: ({ adresa }) =>
    Promise.all(sluzba.prijate.filter((p) => p.adresa === adresa).map(async ({ hlavicky, balik }) => ({ hlavicky, dlzka: balik.length, text: await odbery.find((o) => o.adresa === adresa).otvor(balik) }))),
}
const ovladanie = httpServer((poziadavka, odpoved) => {
  let telo = ''
  poziadavka.on('data', (d) => (telo += d)).on('end', async () => {
    try {
      const { prikaz, ...udaje } = JSON.parse(telo)
      odpoved.end(JSON.stringify((await prikazy[prikaz](udaje)) ?? null))
    } catch (e) {
      odpoved.writeHead(500).end(String(e?.stack ?? e))
    }
  })
}).listen(OVLADANIE, '127.0.0.1')

console.log('pripravené')
const koniec = async () => {
  for (const s of [web, prostrednik, ovladanie]) s.close()
  await server.zastav()
  await sluzba.zavri()
  process.exit(0)
}
process.on('SIGTERM', koniec).on('SIGINT', koniec)
// Keď skončí ten, kto služby spustil, skončia aj ony.
process.stdin.on('end', koniec).resume()
