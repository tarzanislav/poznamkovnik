import { svelte } from '@sveltejs/vite-plugin-svelte'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { defineConfig, type UserConfig } from 'vite'
import { korenRepozitara, poznamkovnik, SKUPINY } from './zostavenie/zasuvka.ts'

interface Adresy {
  readonly stranka: string
  readonly sync: string
  /** Verejný kľúč autora z odkazy.json (0005). */
  readonly autor: string
}
const citaj = (subor: string) => JSON.parse(readFileSync(join(korenRepozitara, subor), 'utf8')) as Record<string, string>
export const adresy = { ...citaj('adresy.json'), autor: citaj('odkazy.json')['kluc'] } as unknown as Adresy
export const { version } = JSON.parse(readFileSync(join(import.meta.dirname, 'package.json'), 'utf8')) as { version: string }

/**
 * Jediný popis zostavy. Miestne skúšky celku (skusky/) si ho zavolajú s adresou skúšobného servera;
 * bežná zostava nižšie číta len adresy.json a odkazy.json a žiadna voľba ani premenná prostredia ju nezmení.
 * `windows` zapína len src-tauri/nastroje/web-windows.mjs; na webe a v Androide z toho kódu nie je nič.
 */
export const zostava = ({ stranka, sync, autor }: Adresy, verzia: string, windows = false): UserConfig => ({
  plugins: [svelte(), poznamkovnik(sync, verzia, windows)],
  define: {
    __VERZIA__: JSON.stringify(verzia),
    __SYNC__: JSON.stringify(sync),
    // Aplikácii stačí prvá polovica zápisu: komu sa odkazy pečatia. Druhou sa autor preukazuje serveru.
    __AUTOR__: JSON.stringify(autor.split('.')[0]),
    __ODKAZY__: JSON.stringify(autor !== ''),
    __STRANKA__: JSON.stringify(stranka),
    __WINDOWS__: JSON.stringify(windows),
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
    rolldownOptions: {
      // Naše balíky pri načítaní nič nerobia, len niečo vyvážajú. Bez tejto vety by stačilo použiť z jadra jednu funkciu a
      // prvá obrazovka by so sebou ťahala celé jadro aj Loro.
      treeshake: { moduleSideEffects: [{ test: /\/packages\/(jadro|protokol)\/src\//, sideEffects: false }] },
      output: { codeSplitting: { groups: SKUPINY } },
    },
  },
})

export default defineConfig(zostava(adresy, version))
