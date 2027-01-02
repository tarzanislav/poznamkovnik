// SPDX-License-Identifier: MPL-2.0
// Čo zostavenie pridá k aplikácii: pomocný skript so zoznamom súborov, pravidlá bezpečnosti a licencie.

import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import type { Plugin } from 'vite'
import { poSieti, prekroceneStropy, velkosti } from './velkost.ts'

const tu = import.meta.dirname

/**
 * Jediná cudzia služba: predpoveď počasia. Ozve sa jej len zariadenie toho, kto si počasie zapol a vybral obec
 * (docs/rozhodnutia/0010-prehlad.md). Rovnaké dve adresy má aj Android v src-tauri/tauri.conf.json.
 */
export const POCASIE = 'https://api.open-meteo.com https://geocoding-api.open-meteo.com'

/** Adresa synchronizácie sa v kóde nepíše, číta sa z adresy.json (0004). `obal` je adresa, na ktorej vo Windows počúva Rust. */
export function politika(sync: string, obal = ''): string {
  const wss = sync.replace(/^http/, 'ws')
  return [
    "default-src 'none'",
    // Loro je WebAssembly; „wasm-unsafe-eval“ nepovoľuje eval bežného skriptu.
    "script-src 'self' 'wasm-unsafe-eval'",
    "style-src 'self'",
    "font-src 'self'",
    "img-src 'self' blob: data:",
    "media-src 'self' blob:",
    `connect-src 'self' ${sync} ${wss} ${POCASIE}${obal && ` ${obal}`}`,
    "manifest-src 'self'",
    "worker-src 'self'",
    "base-uri 'none'",
    "form-action 'none'",
  ].join('; ')
}

export function hlavicky(sync: string): string {
  return `/*
  Content-Security-Policy: ${politika(sync)}; frame-ancestors 'none'
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  Referrer-Policy: no-referrer
  Cross-Origin-Opener-Policy: same-origin
  Cross-Origin-Resource-Policy: same-origin
  Permissions-Policy: camera=(self), screen-wake-lock=(self), clipboard-write=(self), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()
  Strict-Transport-Security: max-age=31536000
/assets/*
  Cache-Control: public, max-age=31536000, immutable
/sw.js
  Cache-Control: no-cache
/verzia.json
  Cache-Control: no-cache
`
}

/** Balíky, ktorých kód alebo písmo je v hotovej aplikácii. */
const BALIKY = [
  '@fontsource-variable/atkinson-hyperlegible-next', '@fontsource-variable/onest', 'svelte', 'loro-crdt', 'loro-prosemirror', 'lib0',
  'prosemirror-commands', 'prosemirror-inputrules', 'prosemirror-keymap', 'prosemirror-model', 'prosemirror-state',
  'prosemirror-transform', 'prosemirror-view', 'orderedmap', 'w3c-keyname', 'qr',
  '@noble/ciphers', '@noble/curves', '@noble/hashes', '@noble/post-quantum', '@tauri-apps/api', 'esm-env', 'clsx',
]

/** Balíky pod licenciou MIT, ktoré znenie neprikladajú: ich riadok s autorom podľa zdrojového repozitára. */
const AUTORI_MIT: Readonly<Record<string, string>> = {
  '@tauri-apps/api': 'Copyright (c) 2017 - Present Tauri Apps Contributors',
}

/** Nájde priečinok balíka aj medzi nepriamymi závislosťami (pnpm ich drží vedľa toho, kto ich používa). */
function najdiBalik(meno: string): string | undefined {
  const koren = join(tu, '../node_modules')
  const mozne = [join(koren, meno), join(tu, '../../packages/jadro/node_modules', meno)]
  for (const priamy of BALIKY) {
    const cesta = join(koren, priamy)
    if (existsSync(cesta)) mozne.push(join(realpathSync(cesta).split('/node_modules/').slice(0, -1).join('/node_modules/'), 'node_modules', meno))
  }
  return mozne.find((c) => existsSync(join(c, 'package.json')))
}

/** Balíky, z ktorých je v zostave kód, písmo alebo iný súbor, a v zozname licencií chýbajú. */
export function chybajuceLicencie(moduly: Iterable<string>): string[] {
  const mena = new Set<string>()
  for (const m of moduly) {
    const meno = /.*\/node_modules\/((?:@[^/]+\/)?[^/]+)\//.exec(m.replaceAll('\\', '/'))?.[1]
    if (meno !== undefined && !meno.startsWith('.')) mena.add(meno)
  }
  return [...mena].filter((m) => !BALIKY.includes(m)).sort()
}

export function licencie(): string {
  const casti = [
    'Poznámkovník\nMozilla Public License 2.0, https://mozilla.org/MPL/2.0/\nObsah (slovník nákupu, zbierka receptov, úlohy výziev, texty stránky): CC BY-SA 4.0, https://creativecommons.org/licenses/by-sa/4.0/\nObrázky jedál vytvorila umelá inteligencia (ChatGPT) podľa zadania autora aplikácie.',
    readFileSync(join(korenRepozitara, 'obsah/meniny/LICENSE'), 'utf8').trim(),
    `Kometa (niektoré ovládacie prvky a spôsob skladania farieb)\n\n${LICENCIA_KOMETA}`,
  ]
  for (const meno of BALIKY) {
    const kde = najdiBalik(meno)
    if (!kde) throw new Error(`Balík ${meno} zo zoznamu licencií sa nenašiel.`)
    const { version, license } = JSON.parse(readFileSync(join(kde, 'package.json'), 'utf8')) as { version: string; license?: string }
    const subor = readdirSync(kde).find((s) => /^licen[cs]e(\.(md|txt))?$/i.test(s))
    const autor = AUTORI_MIT[meno]
    if (!subor && !autor) throw new Error(`Balík ${meno} nemá priložené znenie licencie.`)
    const znenie = subor ? readFileSync(join(kde, subor), 'utf8').trim() : LICENCIA_KOMETA.replace(/^Copyright.*$/m, autor!)
    casti.push(`${meno} ${version} (${license ?? 'pozri text'})\n\n${znenie}`)
  }
  return casti.join(`\n\n${'─'.repeat(40)}\n\n`) + '\n'
}

const LICENCIA_KOMETA = `MIT License

Copyright (c) 2026 tarzanislav

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.`

/**
 * Kód a štýly aplikácie sa pýtajú hneď na začiatku stránky. Inak ich prehliadač objaví až za oboma malými skriptmi v nej a
 * na pomalej sieti sa takmer sekundu nesťahuje nič podstatné. Poradie, v akom sa vykonajú, sa tým nemení.
 */
export function pytajHned(html: string): string {
  const subory = [...html.matchAll(/<(?:script type="module" crossorigin src|link rel="(stylesheet|modulepreload)" crossorigin href)="(\/assets\/[^"]+)"/g)]
  return subory.map(([, druh, adresa]) => `\n    <link rel="${druh === 'stylesheet' ? 'preload" as="style' : 'modulepreload'}" crossorigin href="${adresa}" />`).join('')
}

/** Priečinok hry → `hry-<id>`, adresy obsahu náučných aktivít k ich rámu, texty → `hry-text-<jazyk>`, ostatné (úvod, obal, zvuky) → `hry`. */
export function menoSuboruHry(modul: string): string {
  const [, text] = /\/texty\/hry\/([a-z]+)\.ts/.exec(modul) ?? []
  const [, hra] = /\/moduly\/hry\/([\w-]+)\//.exec(modul) ?? []
  if (modul.includes('/obsah/objavy/')) return 'hry-objavy'
  return text ? `hry-text-${text}` : hra ? `hry-${hra}` : 'hry'
}

/**
 * Čo spolu patrí do jedného súboru: založenie účtu (čaká sa naň po prvom ťuknutí), zvyšok jadra s kódom Loro, obrazovka
 * poznámok, Prehľad a všetko ostatné, čo treba na prvú obrazovku. Bez zoskupenia sa pri každom otvorení číta trinásť súborov a na
 * slabom telefóne každý stojí čas. Že sa do prvej obrazovky nedostalo jadro, stráži strop veľkosti; že na seba súbory nečakajú
 * dokola, stráži `vKruhu`.
 */
export const SKUPINY = [
  { name: 'ucet', test: /\/node_modules\/@noble\/|\/jadro\/src\/(sifrovanie\/(primitiva|kluce|karta|zachrana)|ucet\/(zariadenie|klucenka)|dokumenty\/hodnoty)\.ts$|\/protokol\/src\/(podpisy|typy|konstanty)\.ts$/ },
  { name: 'jadro', test: /\/node_modules\/loro-crdt\/web\/.*\.js$|\/jadro\/src\/(cele|jadro|telo|hladany-text|zip|zamok|dokumenty\/(?!hodnoty)[\w-]+|sifrovanie\/(?!primitiva|kluce|karta|zachrana)[\w-]+|ucet\/(?!zariadenie|klucenka)[\w-]+|moduly\/(?!nastavenia-zariadenia)[\w-]+|odkazy\/[\w-]+|siet\/(?!soket)[\w-]+|(dni|rozpocet|zahrada)\/zaznamy|napady\/(napady|zaznamy)|pripomienky\/(balik|obsah|vyber|dorucovanie|telefon|upozornenia|zvoncek[\w-]*))\.ts$|\/protokol\/src\/(obalka|retaz|schranka|odkazy|spravy|polia|budiky|zvoncek)\.ts$/ },
  { name: 'poznamky', test: /\/app\/src\/(moduly\/poznamky\/(?!logika)[\w-]+|kostra\/NovyPrehlad|prvky\/VyberFarby|lib\/postupne\.svelte)\.(svelte|ts)(\?|$)/ },
  // Prehľad je u nových ľudí prvá obrazovka; riadky pripomienok potrebuje o chvíľu aj pruh s upozornením.
  { name: 'ulohy', test: /\/app\/src\/moduly\/pripomienky\/(logika|ukony|dni|zdroje\.svelte|texty\.svelte|Riadok|StavPridelenia|OknoOdlozenia)\.(svelte|ts)(\?|$)|\/jadro\/src\/(pripomienky\/(cas|ics|opakovanie|plan|ticho|zaznamy)|dni\/dni|rozpocet\/platby)\.ts$/ },
  { name: 'prehlad', test: /\/app\/src\/moduly\/(prehlad\/(?!OknoPanelov|OknoObce)|ucitel\/(skola|slovom|zdroje\.svelte)\.)|\/obsah\/meniny\/(sk|cz)\.json|\/jadro\/src\/sviatky\.ts$/ },
  // Rám hier v jednom súbore, každá hra vo vlastnom (moduly/hry/<id>) a texty po jazykoch; meno `hry-…` spozná `NA_VYZIADANIE` aj strop.
  { name: menoSuboruHry, test: /\/app\/src\/(moduly|texty)\/hry\/|\/obsah\/objavy\// },
].map((s) => ({ ...s, priority: 1, includeDependenciesRecursively: false })).concat({ name: 'prva', tags: ['$initial'] } as never)

/**
 * Súbory zostavy, ktoré sa načítavajú navzájom dokola. O tom, ktorý z nich sa vykoná prvý, by rozhodlo len to, čo sa
 * stiahne skôr, a pri nesprávnom poradí sa aplikácia neotvorí.
 */
export function vKruhu(importy: ReadonlyMap<string, readonly string[]>): readonly string[] {
  let ostali = [...importy.keys()]
  for (let pred = -1; pred !== ostali.length; ) {
    pred = ostali.length
    const je = new Set(ostali)
    // Kto už na nikoho nečaká alebo na koho nikto nečaká, v kruhu nie je.
    const caka = new Set(ostali.flatMap((s) => importy.get(s)!))
    ostali = ostali.filter((s) => caka.has(s) && importy.get(s)!.some((i) => je.has(i)))
  }
  return ostali
}

/** Súbory, ktoré pomocný skript nesťahuje každému dopredu, len tomu, kto ich používa (lib/pismo.ts). Úlohy výziev si uloží, kto nejakú výzvu má, obsah náučných aktivít (obj-) ten, kto ich otvoril. */
const NA_VYZIADANIE = /-cyrillic-.*\.woff2$|(vychod|abstrakcia|obdobie|pocasie|jedlo|kresba|symbol|clen|pochvala|vyzva|hra|karta|predajna)-.*\.webp$|(vyzvy|obj)-.*\.json$|\/hry-(?!text-)[a-z][a-z-]*-[\w-]{8}\.(js|css)$/

function suboryPriecinka(kde: string, pred = ''): string[] {
  return readdirSync(kde, { withFileTypes: true }).flatMap((s) => (s.isDirectory() ? suboryPriecinka(join(kde, s.name), `${pred}/${s.name}`) : [`${pred}/${s.name}`]))
}

export function poznamkovnik(sync: string, verzia: string, windows = false): Plugin {
  return {
    name: 'poznamkovnik',
    transformIndexHtml: {
      order: 'post',
      handler: (html, { bundle }) =>
        // Vo vývoji Vite vkladá štýly priamo do stránky, preto prísne pravidlá platia len v zostave.
        bundle ? html.replace('<meta charset="utf-8" />', `<meta charset="utf-8" />\n    <meta http-equiv="Content-Security-Policy" content="${politika(sync, windows ? 'https://ipc.localhost' : '')}" />${pytajHned(html)}`) : html,
    },
    configureServer(server) {
      server.middlewares.use('/licencie.txt', (_p, odpoved) => {
        odpoved.setHeader('Content-Type', 'text/plain; charset=utf-8')
        odpoved.end(licencie())
      })
    },
    generateBundle: {
      order: 'post',
      handler(_volby, zostava) {
        const nepriznane = chybajuceLicencie([
          ...Object.values(zostava).flatMap((s) => (s.type === 'chunk' ? s.moduleIds : [])),
          ...[...this.getModuleIds()].filter((m) => /\.(css|woff2|wasm)(\?|$)/.test(m)),
        ])
        if (nepriznane.length > 0) this.error(`V zozname licencií (BALIKY) chýba: ${nepriznane.join(', ')}`)
        const kruh = vKruhu(new Map(Object.values(zostava).flatMap((s) => (s.type === 'chunk' ? [[s.fileName, s.imports] as const] : []))))
        if (kruh.length > 0) this.error(`Súbory zostavy čakajú na seba dokola (SKUPINY v app/zostavenie/zasuvka.ts): ${kruh.join(', ')}`)
        const vstupne = new Set(Object.values(zostava).flatMap((s) => (s.type === 'chunk' && s.isEntry ? [s.fileName, ...s.imports, ...(s.viteMetadata?.importedCss ?? [])] : [])))
        const v = velkosti(new Map(Object.values(zostava).map((s) => [s.fileName, poSieti(s.fileName, Buffer.from(s.type === 'chunk' ? s.code : s.source))])), vstupne)
        // Strop chráni pomalý internet; vo Windows sú súbory v inštalátore a aplikácia ich číta z disku.
        const prerastla = windows ? undefined : prekroceneStropy(v)
        if (prerastla) this.error(prerastla)
        this.info(`Po sieti: ${v.map((c) => `${c.nazov} ${c.kB}/${c.strop} kB`).join(', ')}`)
        const text = licencie()
        this.emitFile({ type: 'asset', fileName: 'licencie.txt', source: text })
        this.emitFile({ type: 'asset', fileName: '_headers', source: hlavicky(sync) })
        // Podľa nej vydanie pre Android vie, že web a server už bežia v tej istej verzii (scripts/vydanie-android.mjs).
        this.emitFile({ type: 'asset', fileName: 'verzia.json', source: `${JSON.stringify({ verzia })}\n` })
      },
    },
    // Až z hotových súborov na disku: odtlačok musí sedieť s tým, čo server naozaj pošle.
    writeBundle: {
      order: 'post',
      handler({ dir }) {
        oznacStranku(join(dir!, 'index.html'))
        writeFileSync(join(dir!, 'sw.js'), pomocnySkript(dir!))
      },
    },
  }
}

/** Súbory, ktoré pomocný skript neukladá: riadia server alebo sa vždy čítajú zo siete. */
const MIMO = /^\/(_headers|verzia\.json|sw\.js|.*\.map)$/

const sucet = (...co: (string | Buffer)[]) => co.reduce((h, x) => h.update(x), createHash('sha256')).digest('hex')
const ZNACKA = /<meta name="zostava" content="[0-9a-f]{16}" \/>/

/**
 * Do stránky vloží krátky odtlačok jej samej. Pomocný skript podľa neho spozná starú stránku aj vtedy, keď sa zmenila
 * len jej hlavička (napríklad pravidlá bezpečnosti) a mená súborov ostali.
 */
export function oznacStranku(subor: string): void {
  const html = readFileSync(subor, 'utf8')
  const oznacena = html.replace('<meta charset="utf-8" />', `$&\n    <meta name="zostava" content="${sucet(html).slice(0, 16)}" />`)
  if (!ZNACKA.test(oznacena)) throw new Error('Do stránky sa nedá vložiť značka zostavy.')
  writeFileSync(subor, oznacena)
}

/** Doplní do pomocného skriptu zoznam súborov hotovej zostavy, ich odtlačky a verziu. */
export function pomocnySkript(dist: string): string {
  const subory: Record<string, string | string[]> = {}
  const naVyziadanie: Record<string, string> = {}
  for (const cesta of suboryPriecinka(dist).sort()) {
    if (MIMO.test(cesta)) continue
    const obsah = readFileSync(join(dist, cesta))
    if (cesta === '/index.html') subory['/'] = [ZNACKA.exec(obsah.toString())![0], ...[...obsah.toString().matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map((m) => m[1]!), '</html>']
    else if (NA_VYZIADANIE.test(cesta)) naVyziadanie[cesta] = sucet(obsah)
    else subory[cesta] = sucet(obsah)
  }
  const sw = readFileSync(join(tu, 'sw.js'), 'utf8')
  // Verzia je odtlačok obsahu všetkých súborov: zmení sa vtedy a len vtedy, keď sa zmení aplikácia.
  const verzia = sucet(sw, readFileSync(join(dist, 'index.html')), JSON.stringify([subory, naVyziadanie])).slice(0, 16)
  return sw
    .replace('__VERZIA_SW__', verzia)
    .replace('__SUBORY_SW__', JSON.stringify(subory))
    .replace('__NA_VYZIADANIE_SW__', JSON.stringify(naVyziadanie))
}

export const korenRepozitara = dirname(dirname(tu))
