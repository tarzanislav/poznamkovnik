// SPDX-License-Identifier: MPL-2.0
//
// Zostava aplikácie pre miestne skúšky: rovnaký popis ako ostrá (app/vite.config.ts), iná je len
// adresa synchronizácie, kľúč autora odkazov (bez neho prázdny) a na požiadanie číslo verzie. Výstup ide mimo app/dist, aby sa nedal nasadiť.
//
//   node skusky/zostav.mjs <priečinok výstupu> <adresa synchronizácie> [verzia] [kľúč autora]
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const app = join(dirname(dirname(fileURLToPath(import.meta.url))), 'app')
const [von, sync, verzia = '0.1.0', autor = ''] = process.argv.slice(2)
if (!von || !/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(sync ?? '')) {
  console.error('Použitie: node skusky/zostav.mjs <výstup> http://localhost:<port> [verzia] [kľúč autora]')
  process.exit(2)
}
if (resolve(von).startsWith(app)) throw new Error('Výstup skúšky nesmie byť v priečinku app')

const { build } = await import(pathToFileURL(createRequire(join(app, 'package.json')).resolve('vite')).href)
const { zostava } = await import(pathToFileURL(join(app, 'vite.config.ts')).href)
const nastavenie = zostava({ stranka: 'http://localhost:1', sync, autor }, verzia)
await build({ ...nastavenie, configFile: false, root: app, logLevel: 'warn', build: { ...nastavenie.build, outDir: resolve(von), emptyOutDir: true } })
