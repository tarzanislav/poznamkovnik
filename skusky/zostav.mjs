// SPDX-License-Identifier: MPL-2.0
//
// Zostava aplikácie pre miestne skúšky: rovnaký popis ako ostrá (app/vite.config.ts), iná je len
// adresa synchronizácie, kľúč autora odkazov (bez neho prázdny) a na požiadanie číslo verzie. Výstup ide mimo app/dist, aby sa nedal nasadiť.
//
//   node skusky/zostav.mjs <priečinok výstupu> <adresa synchronizácie> [verzia] [kľúč autora] [druh]
// Druhy zastupujú budúcu verziu so zmeneným zdrojom:
//   pokazena  pri štarte spadne; skúša sa na nej záchrana
//   schema    má o krok novšie úložisko (nový obchod, pole navyše v riadkoch, iný výťah na zoznamy)
//   citatel   to isté, a navyše úložisko, ktoré staršia verzia nevie čítať
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const app = join(dirname(dirname(fileURLToPath(import.meta.url))), 'app')
const [von, sync, verzia = '0.1.0', autor = '', druh] = process.argv.slice(2)
if (!von || !/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(sync ?? '')) {
  console.error('Použitie: node skusky/zostav.mjs <výstup> http://localhost:<port> [verzia] [kľúč autora] [druh]')
  process.exit(2)
}
if (resolve(von).startsWith(app)) throw new Error('Výstup skúšky nesmie byť v priečinku app')

const { build } = await import(pathToFileURL(createRequire(join(app, 'package.json')).resolve('vite')).href)
const { zostava } = await import(pathToFileURL(join(app, 'vite.config.ts')).href)
const nastavenie = zostava({ stranka: 'https://poznamkovnik.app', sync, autor }, verzia)
const nahrad = (kod, ...dvojice) => dvojice.reduce((t, [co, cim]) => {
  if (!t.includes(co)) throw new Error(`v zdroji chýba: ${co}`)
  return t.replace(co, cim)
}, kod)
const krok = `(db, t) => {
  db.createObjectStore('novinka', { keyPath: 'id' }).put({ id: 1, text: 'údaj novej verzie' })
  ${druh === 'citatel' ? "t.objectStore('miestne').put(2, 'uloziste-citatel-min')" : ''}
}`
const ZMENY = {
  pokazena: [['/src/main.ts', () => `throw new Error('pokazená verzia')`]],
  schema: [
    ['/ulozisko/databaza.ts', (k) => nahrad(k, ['[vytvorObchody]', `[vytvorObchody, ${krok}]`], ['this.#o(o).put(hodnota, kluc)', "this.#o(o).put(o === 'dokumenty' ? { ...hodnota, z_novsej: 1 } : hodnota, kluc)"])],
    ['/dokumenty/projekcie.ts', (k) => nahrad(k, ['VERZIA_PROJEKCIE = 1', 'VERZIA_PROJEKCIE = 2'])],
  ],
}
ZMENY.citatel = ZMENY.schema
if (druh !== undefined) {
  if (!ZMENY[druh]) throw new Error(`neznámy druh ${druh}`)
  const pouzite = new Set()
  nastavenie.plugins.unshift({
    name: 'buduca-verzia', enforce: 'pre',
    transform(kod, id) {
      const z = ZMENY[druh].find(([cesta]) => id.endsWith(cesta))
      if (!z) return
      pouzite.add(z[0])
      return z[1](kod)
    },
    buildEnd() { if (pouzite.size !== ZMENY[druh].length) this.error('zmena zdroja sa nepoužila') },
  })
}
await build({ ...nastavenie, configFile: false, root: app, logLevel: 'warn', build: { ...nastavenie.build, outDir: resolve(von), emptyOutDir: true } })
