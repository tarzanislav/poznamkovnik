// SPDX-License-Identifier: MPL-2.0
// Overenie po nasadení: server musí podávať presne to, čo si zariadenie porovná s odtlačkom (druhá spoločná kontrola, U11a).
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, expect, it } from 'vitest'
import { oznacStranku, pomocnySkript } from '../../app/zostavenie/zasuvka.ts'
import { overWeb, sledovanie } from '../nasadenie.mjs'

const upratat = []
afterEach(() => upratat.splice(0).forEach((f) => f()))
const STRANKA = '<!doctype html><html><head><meta charset="utf-8" /></head><script src="/assets/app-1.js"></script></html>'
const HLAVICKY = `/*
  Content-Security-Policy: default-src 'none'; connect-src 'self' https://s.example wss://s.example
  X-Frame-Options: DENY
/assets/*
  Cache-Control: public, max-age=31536000, immutable
`
function zostava(navyse = {}) {
  const kde = mkdtempSync(join(tmpdir(), 'web-'))
  upratat.push(() => rmSync(kde, { recursive: true }))
  const subory = { 'index.html': STRANKA, 'assets/app-1.js': 'kód', 'assets/text-cyrillic-1.woff2': 'азбука', 'zachrana.js': 'záchrana', 'verzia.json': '{"verzia":"0.2.0"}', _headers: HLAVICKY, ...navyse }
  mkdirSync(join(kde, 'assets'))
  for (const [c, t] of Object.entries(subory)) writeFileSync(join(kde, c), t)
  oznacStranku(join(kde, 'index.html'))
  writeFileSync(join(kde, 'sw.js'), pomocnySkript(kde))
  return kde
}
/** Server, ktorý podáva zostavu; `zmen` vráti iný obsah danej cesty. */
async function podaj(kde, zmen = () => undefined, hlavicky = { 'content-security-policy': "default-src 'none'; connect-src 'self' https://s.example wss://s.example", 'x-frame-options': 'DENY' }) {
  const pocty = {}
  const server = createServer((p, o) => {
    pocty[p.url] = (pocty[p.url] ?? 0) + 1
    const iny = zmen(p.url, pocty[p.url])
    for (const [k, h] of Object.entries(hlavicky)) o.setHeader(k, h)
    if (p.url.startsWith('/assets/')) o.setHeader('cache-control', 'public, max-age=31536000, immutable')
    if (iny === 404) return void o.writeHead(404).end()
    try {
      o.end(iny ?? readFileSync(join(kde, p.url === '/' ? 'index.html' : p.url)))
    } catch {
      o.writeHead(404).end()
    }
  })
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok))
  upratat.push(() => server.close())
  return { adresa: `http://127.0.0.1:${server.address().port}`, pocty }
}
const RYCHLO = { pokusov: 2, odstup: 1 }

it('prejde, keď server podáva presne zostavu, a overí každý súbor okrem hlavičiek', async () => {
  const kde = zostava()
  const { adresa, pocty } = await podaj(kde)
  expect(await overWeb(adresa, kde, RYCHLO)).toBe(6)
  expect(Object.keys(pocty).sort()).toEqual(['/', '/assets/app-1.js', '/assets/text-cyrillic-1.woff2', '/sw.js', '/verzia.json', '/zachrana.js'])
})

it.each([
  ['zmenený súbor', '/assets/app-1.js', 'iný kód'],
  ['súbor, ktorý si pýta len niekto', '/assets/text-cyrillic-1.woff2', ''],
  ['chýbajúci súbor', '/zachrana.js', 404],
  ['starý pomocný skript', '/sw.js', 'const VERZIA = 1'],
  ['stará stránka', '/', STRANKA.replace('app-1', 'app-0')],
  ['stránka, ktorá sa líši len hlavičkou', '/', STRANKA.replace('<meta charset="utf-8" />', '<meta charset="utf-8" />\n    <meta name="zostava" content="0123456789abcdef" />')],
])('zlyhá a povie kde: %s', async (_, cesta, obsah) => {
  const kde = zostava()
  const { adresa } = await podaj(kde, (c) => (c === cesta ? obsah : undefined))
  await expect(overWeb(adresa, kde, RYCHLO)).rejects.toThrow(`: ${cesta} (`)
})

// Posledná kontrola, V3: bez ochranných hlavičiek ostal beh zelený.
it.each([
  ['nie sú žiadne', {}, 'hlavička content-security-policy chýba'],
  ['pravidlá sú voľnejšie', { 'content-security-policy': "default-src *", 'x-frame-options': 'DENY' }, 'hlavička content-security-policy je iná'],
  ['jedna chýba', { 'content-security-policy': "default-src 'none'; connect-src 'self' https://s.example wss://s.example" }, 'hlavička x-frame-options chýba'],
])('zlyhá, keď ochranné hlavičky nesedia: %s', async (_, hlavicky, preco) => {
  const kde = zostava()
  const { adresa } = await podaj(kde, undefined, hlavicky)
  await expect(overWeb(adresa, kde, RYCHLO)).rejects.toThrow(preco)
})

// Ľuďom sľubujeme, že nič nemeriame; Cloudflare by to vedel pridať sám.
it.each([
  ['cookie', { 'set-cookie': '__cf_bm=1' }, 'hlavička set-cookie (/'],
  ['hlásenie chýb siete', { nel: '{"report_to":"cf-nel"}' }, 'hlavička nel (/'],
  ['adresu na hlásenia', { 'report-to': '{"group":"cf-nel"}' }, 'hlavička report-to (/'],
])('povie, keď odpoveď má navyše %s', async (_, navyse, preco) => {
  const kde = zostava()
  const { adresa } = await podaj(kde, undefined, { 'content-security-policy': "default-src 'none'; connect-src 'self' https://s.example wss://s.example", 'x-frame-options': 'DENY', ...navyse })
  await expect(overWeb(adresa, kde, RYCHLO)).rejects.toThrow(preco)
})
it('nájde aj meranie vložené do stránky; vlastný súbor s tým istým textom nevadí', () => {
  const html = new Headers({ 'content-type': 'text/html; charset=utf-8' })
  expect(sledovanie(html, Buffer.from('<script src="https://static.cloudflareinsights.com/beacon.min.js">'))).toContain('cloudflareinsights.com')
  expect(sledovanie(html, Buffer.from(STRANKA))).toBeUndefined()
  expect(sledovanie(new Headers({ 'content-type': 'text/javascript' }), Buffer.from('/cdn-cgi/'))).toBeUndefined()
})

it('zostavu bez ochranných hlavičiek odmietne', async () => {
  const kde = zostava({ _headers: '/*\n  X-Frame-Options: DENY\n' })
  const { adresa } = await podaj(kde)
  await expect(overWeb(adresa, kde, RYCHLO)).rejects.toThrow('V zostave chýba ochranná hlavička')
})

it('počká, kým sa nová zostava rozíde po serveroch, a znova pýta len to, čo nesedelo', async () => {
  const kde = zostava()
  const { adresa, pocty } = await podaj(kde, (c, kolky) => (c === '/zachrana.js' && kolky < 3 ? 'stará' : undefined))
  await overWeb(adresa, kde, { pokusov: 5, odstup: 1 })
  expect(pocty['/zachrana.js']).toBe(3)
  expect(pocty['/sw.js']).toBe(1)
})

it('odhalí aj zostavu, v ktorej skript čaká iné odtlačky než jej súbory', async () => {
  const kde = zostava()
  writeFileSync(join(kde, 'zachrana.js'), 'zmenené po zostavení')
  const { adresa } = await podaj(kde)
  await expect(overWeb(adresa, kde, RYCHLO)).rejects.toThrow('Pomocný skript čaká pri /zachrana.js iný obsah')
})

it('stránka s odkazmi nemá pomocný skript, porovná sa celá', async () => {
  const kde = zostava()
  rmSync(join(kde, 'sw.js'))
  const { adresa } = await podaj(kde, (c) => (c === '/' ? `${STRANKA} ` : undefined))
  await expect(overWeb(adresa, kde, RYCHLO)).rejects.toThrow(': / (iný obsah)')
})
