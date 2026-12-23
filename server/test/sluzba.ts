// SPDX-License-Identifier: AGPL-3.0-only
//
// Miestna náhrada služby prehliadača (Google, Mozilla, Apple, Microsoft). Skúšobný server posiela všetky upozornenia sem;
// skutočnej službe žiadny test nič neposiela.
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import type { SkusobnaSluzba } from './skusobny-typy'

export async function spustiSkusobnuSluzbu(): Promise<SkusobnaSluzba> {
  const prijate: SkusobnaSluzba['prijate'][number][] = []
  let odpoved: (adresa: string) => number | 'mlci' = () => 201
  const server = createServer((poziadavka, o) => {
    const casti: Uint8Array[] = []
    poziadavka.on('data', (c: Uint8Array) => casti.push(c))
    poziadavka.on('end', () => {
      const { 'x-adresa': adresa = '', host: _, connection: __, ...hlavicky } = poziadavka.headers as Record<string, string>
      prijate.push({ adresa, metoda: poziadavka.method ?? '', hlavicky, balik: new Uint8Array(Buffer.concat(casti)) })
      const stav = odpoved(adresa)
      if (stav === 'mlci') return
      o.writeHead(stav, stav >= 300 && stav < 400 ? { location: `http://127.0.0.1:${(server.address() as AddressInfo).port}/inam` } : {})
      o.end('odpoveď služby')
    })
  })
  await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok))
  return {
    url: `http://127.0.0.1:${(server.address() as AddressInfo).port}/`,
    prijate,
    odpovedaj: (f) => void (odpoved = f),
    zavri: () => new Promise((ok) => (server.closeAllConnections(), server.close(() => ok()))),
  }
}
