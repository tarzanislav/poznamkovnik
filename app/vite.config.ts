import { svelte } from '@sveltejs/vite-plugin-svelte'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { defineConfig } from 'vite'
import { korenRepozitara, poznamkovnik } from './zostavenie/zasuvka.ts'

const adresy = JSON.parse(readFileSync(join(korenRepozitara, 'adresy.json'), 'utf8')) as { stranka: string; sync: string }
const { version } = JSON.parse(readFileSync(join(import.meta.dirname, 'package.json'), 'utf8')) as { version: string }

export default defineConfig({
  plugins: [svelte(), poznamkovnik(adresy.sync)],
  define: {
    __VERZIA__: JSON.stringify(version),
    __SYNC__: JSON.stringify(adresy.sync),
    __STRANKA__: JSON.stringify(adresy.stranka),
  },
  resolve: {
    // Vo vývoji aj v zostave tá istá podoba Loro; dve kópie by editor nespoznal ako tie isté objekty.
    // Podoba „web“ sa načíta cez fetch (lib/loro.ts). Predvolená „browser“ používa synchrónny XMLHttpRequest,
    // ktorý neprejde pomocným skriptom, takže by sa aplikácia bez internetu neotvorila.
    alias: [{ find: /^loro-crdt$/, replacement: 'loro-crdt/web' }],
    dedupe: ['loro-crdt'],
  },
  optimizeDeps: { exclude: ['loro-crdt', 'loro-prosemirror'] },
  server: { fs: { allow: [korenRepozitara] } },
  build: {
    target: ['es2022', 'safari16.4', 'chrome111'],
    // Bez vkladania malých súborov do kódu, aby stačili prísne pravidlá pre obrázky a písmo.
    assetsInlineLimit: 0,
    modulePreload: { polyfill: false },
  },
})
