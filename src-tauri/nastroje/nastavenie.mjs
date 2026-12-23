// SPDX-License-Identifier: MPL-2.0
// Vypíše doplnok nastavenia pre `tauri android build --config`: do CSP pridá adresu
// synchronizácie z adresy.json (0004: adresy sa v kóde nepíšu napevno).
//   node src-tauri/nastroje/nastavenie.mjs           ostrá zostava
//   node src-tauri/nastroje/nastavenie.mjs --skuska  skúšobná zostava, navyše skúšobný server

import { readFileSync } from 'node:fs'

const koren = new URL('../../', import.meta.url)
const citaj = (cesta) => JSON.parse(readFileSync(new URL(cesta, koren), 'utf8'))

const adresy = citaj('adresy.json')
const zaklad = citaj('src-tauri/tauri.conf.json').app.security.csp['connect-src']
const servery = process.argv.includes('--skuska') ? [adresy.sync, adresy.syncSkuska] : [adresy.sync]

const povolene = servery.flatMap((adresa) => {
  const { protocol, host, pathname } = new URL(adresa)
  if (protocol !== 'https:' || pathname !== '/') throw new Error(`Neplatná adresa v adresy.json: ${adresa}`)
  return [`https://${host}`, `wss://${host}`]
})

console.log(JSON.stringify({ app: { security: { csp: { 'connect-src': [zaklad, ...povolene].join(' ') } } } }))
