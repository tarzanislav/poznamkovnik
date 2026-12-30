// SPDX-License-Identifier: MPL-2.0
// Stránka pre prácu na pozadí v Androide (0020) do súborov APK. Od aplikácie je oddelená: má v sebe len jadro, žiadnu obrazovku.
//   node src-tauri/nastroje/web-pozadie.mjs                              adresa z adresy.json
//   node src-tauri/nastroje/web-pozadie.mjs http://localhost:<port>      ladiaca zostava s miestnym serverom
//   node src-tauri/nastroje/web-pozadie.mjs http://localhost:<port> <kam>  skúška v prehliadači (skusky/skusky.py, časť y4)
import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const tauri = dirname(dirname(fileURLToPath(import.meta.url)))
const app = join(dirname(tauri), 'app')
const [miestny, kam] = process.argv.slice(2)
const von = kam ?? join(tauri, 'gen/android/app/src/main/assets/pozadie')
if (miestny !== undefined && !/^http:\/\/localhost:\d+$/.test(miestny)) {
  console.error('Použitie: node src-tauri/nastroje/web-pozadie.mjs [http://localhost:<port> [<kam>]]')
  process.exit(2)
}
const { build } = await import(pathToFileURL(createRequire(join(app, 'package.json')).resolve('vite')).href)
const { adresy, version, zostava } = await import(pathToFileURL(join(app, 'vite.config.ts')).href)
const sync = miestny ?? adresy.sync
// Prvý doplnok prekladá stav v .svelte.ts; druhý chystá pomocný skript a pravidlá webu, tie tu nemajú čo robiť.
const { define, resolve, optimizeDeps, build: ciel, plugins: [svelte] } = zostava({ ...adresy, sync }, version)
await build({
  configFile: false, root: app, base: '/pozadie/', publicDir: false, logLevel: 'warn', plugins: [svelte], define, resolve, optimizeDeps,
  build: { target: ciel.target, assetsInlineLimit: 0, modulePreload: { polyfill: false }, outDir: von, emptyOutDir: true, rolldownOptions: { input: join(app, 'pozadie.html'), treeshake: ciel.rolldownOptions.treeshake } },
})
// Prísnejšie než v aplikácii: len vlastný kód a jediný server.
const subor = join(von, 'pozadie.html')
const html = readFileSync(subor, 'utf8')
const politika = `default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'self' ${sync} ${sync.replace(/^http/, 'ws')}; base-uri 'none'; form-action 'none'`
if (!html.includes('<meta charset="utf-8" />')) throw new Error('stránka má iný tvar')
writeFileSync(subor, html.replace('<meta charset="utf-8" />', `<meta charset="utf-8" />\n    <meta http-equiv="Content-Security-Policy" content="${politika}" />`))
