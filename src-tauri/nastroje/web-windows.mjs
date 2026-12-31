// SPDX-License-Identifier: MPL-2.0
// Webová časť pre Windows do src-tauri/dist (0015). Od bežnej zostavy (app/dist, web a Android) sa líši len tým, že je v nej
// kód pre Windows; preto má vlastný priečinok a do APK sa dostať nemôže.
//   node src-tauri/nastroje/web-windows.mjs                                     ostrá: adresy z adresy.json
//   node src-tauri/nastroje/web-windows.mjs <výstup> http://localhost:<port>    miestna skúška obrazoviek, inam než do src-tauri/dist
import { copyFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const tauri = dirname(dirname(fileURLToPath(import.meta.url)))
const app = join(dirname(tauri), 'app')
const OSTRY = join(tauri, 'dist')
const [von = OSTRY, sync] = process.argv.slice(2)
if ((sync !== undefined) !== (resolve(von) !== OSTRY) || (sync !== undefined && !/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(sync))) {
  console.error('Použitie: node src-tauri/nastroje/web-windows.mjs [<výstup skúšky> http://localhost:<port>]')
  process.exit(2)
}

const { build } = await import(pathToFileURL(createRequire(join(app, 'package.json')).resolve('vite')).href)
const { adresy, version, zostava } = await import(pathToFileURL(join(app, 'vite.config.ts')).href)
const nastavenie = zostava(sync ? { ...adresy, sync } : adresy, version, true)
await build({ ...nastavenie, configFile: false, root: app, build: { ...nastavenie.build, outDir: resolve(von), emptyOutDir: true } })
// Lístok na ploche je samostatná stránka s vlastným, oveľa menším kódom (0023). Spoločné súbory (písmo, knižnica dokumentov)
// majú rovnaký obsah aj meno, preto sú v aplikácii raz.
await build({
  configFile: false,
  root: app,
  publicDir: false,
  plugins: [nastavenie.plugins[0]],
  define: nastavenie.define,
  resolve: nastavenie.resolve,
  build: {
    target: nastavenie.build.target,
    assetsInlineLimit: 0,
    modulePreload: { polyfill: false },
    rolldownOptions: { input: join(app, 'listok.html'), treeshake: nastavenie.build.rolldownOptions.treeshake },
    outDir: resolve(von),
    emptyOutDir: false,
  },
})
// Licencie súčastí, ktoré sú len v aplikácii pre Windows.
copyFileSync(join(tauri, 'licencie-windows.txt'), join(resolve(von), 'licencie-windows.txt'))
