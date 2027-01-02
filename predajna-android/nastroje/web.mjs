// SPDX-License-Identifier: MPL-2.0
// Webová časť cvičnej predajne do predajna-android (docs/rozhodnutia/0034): jedna stránka bez účtu, jadra a servera.
//   node predajna-android/nastroje/web.mjs              do app/src/main/assets a k nej odtlačky knižníc Androidu
//   node predajna-android/nastroje/web.mjs <výstup>     len stránka inam, napríklad na skúšku v prehliadači; adresy súborov sú
//                                                     relatívne, takže funguje z ktoréhokoľvek priečinka
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const android = dirname(dirname(fileURLToPath(import.meta.url)))
const koren = dirname(android)
const app = join(koren, 'app')
const AKTIVA = join(android, 'app/src/main/assets')
const von = resolve(process.argv[2] ?? AKTIVA)

const { build } = await import(pathToFileURL(createRequire(join(app, 'package.json')).resolve('vite')).href)
const { adresy, version, zostava } = await import(pathToFileURL(join(app, 'vite.config.ts')).href)
const nastavenie = zostava(adresy, version)
await build({
  configFile: false,
  root: app,
  base: './',
  publicDir: false,
  plugins: [nastavenie.plugins[0]],
  define: nastavenie.define,
  resolve: nastavenie.resolve,
  build: {
    target: nastavenie.build.target,
    assetsInlineLimit: 0,
    modulePreload: { polyfill: false },
    rolldownOptions: { input: join(app, 'predajna.html'), treeshake: nastavenie.build.rolldownOptions.treeshake },
    outDir: von,
    emptyOutDir: true,
  },
})

// Pravidlá stránky: len vlastné súbory. Internet nemá ani aplikácia, toto platí aj v prehliadači.
const PRAVIDLA = "default-src 'none'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' blob: data:; media-src 'self' blob:; connect-src 'self'; base-uri 'none'; form-action 'none'"
const stranka = join(von, 'predajna.html')
const html = readFileSync(stranka, 'utf8')
if (!html.includes('<head>')) throw new Error('predajna.html nemá hlavičku')
writeFileSync(stranka, html.replace('<head>', `<head>\n    <meta http-equiv="Content-Security-Policy" content="${PRAVIDLA}" />`))

if (von === AKTIVA) {
  // Odtlačky knižníc sú spoločné s Poznámkovníkom; cudzia alebo zmenená knižnica zostavenie zastaví.
  mkdirSync(join(android, 'gradle'), { recursive: true })
  copyFileSync(join(koren, 'src-tauri/gen/android/gradle/verification-metadata.xml'), join(android, 'gradle/verification-metadata.xml'))
}
