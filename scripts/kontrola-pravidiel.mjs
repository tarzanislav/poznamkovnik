// SPDX-License-Identifier: MPL-2.0
//
// Kontrola pravidiel repozitára. Beží v CI ešte pred inštaláciou závislostí a bez nich, z obsahu
// základnej vetvy nad obsahom žiadosti (docs/prevadzka/kontroly.md).
//
//   node scripts/kontrola-pravidiel.mjs [priečinok repozitára]
//
// Zásada: čo nie je na bielom zozname, je chyba. Povolenie novej veci je zmena tohto súboru,
// ktorú vidno v žiadosti.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

// ───────────── Biele zoznamy ─────────────

/** Skryté súbory a súbory v skrytých priečinkoch. */
const SKRYTE = [
  '.gitattributes',
  '.gitignore',
  '.github/workflows/android-vydanie.yml',
  '.github/workflows/android.yml',
  '.github/workflows/kontroly.yml',
  '.github/workflows/nasadenie.yml',
  '.github/workflows/predajna.yml',
  '.github/workflows/skusobna.yml',
  '.github/workflows/windows.yml',
  'src-tauri/.gitignore',
  'src-tauri/gen/android/.editorconfig',
  'src-tauri/gen/android/.gitignore',
  'src-tauri/gen/android/app/.gitignore',
  'predajna-android/.gitignore',
]

/** Súbory, ktoré menia správanie nástrojov: konfigurácia sa pri spustení nástroja vykoná ako kód. */
const KONFIGURACIE = [
  'app/svelte.config.js',
  'app/vite.config.ts',
  'app/vitest.config.ts',
  'packages/jadro/vitest.config.ts',
  'packages/predajna/vitest.config.ts',
  'packages/protokol/vitest.config.ts',
  'scripts/vitest.config.ts',
  'server/vitest.config.ts',
  'vitest.config.ts',
]
const JE_KONFIGURACIA = /(^|\/)[\w-]+\.(config|setup|workspace)\.[cm]?[jt]s(on)?$/

/** Súbory, ktorými sa dá obísť zámok, spustiť cudzí kód alebo zmeniť zdroj balíkov. */
const ZAKAZANE = /(^|\/)(\.?pnpmfile\.[cm]?js|\.npmrc|\.yarnrc(\.yml)?|package-lock\.json|npm-shrinkwrap\.json|yarn\.lock|bun\.lockb?|bunfig\.toml|deno\.jsonc?|config\.gradle|init\.gradle(\.kts)?|\.gitmodules)$/i
const TAJNE_SUBORY = /\.(jks|keystore|p12|pfx|pem|key|asc|gpg|ppk|env)$/i

/** Príkazy v package.json; presne tieto a žiadne iné (teda ani preinstall, prepare…). */
const PRIKAZY = {
  'package.json': {
    dev: 'pnpm --filter @poznamkovnik/app dev',
    typy: 'pnpm -r --workspace-concurrency=1 run typy',
    test: 'vitest run',
    build: 'pnpm --filter @poznamkovnik/app build',
    kontrola: 'pnpm run typy && pnpm run test',
  },
  'app/package.json': {
    dev: 'vite',
    build: 'vite build',
    typy: 'svelte-check --tsconfig ./tsconfig.json --fail-on-warnings',
  },
  'packages/jadro/package.json': { typy: 'tsc -p tsconfig.json' },
  'packages/protokol/package.json': { typy: 'tsc -p tsconfig.json' },
  'packages/nasadenie/package.json': {},
  'packages/predajna/package.json': { typy: 'tsc -p tsconfig.json' },
  'server/package.json': { typy: 'tsc -p tsconfig.json && tsc -p test/tsconfig.json' },
}
const KLUCE_BALIKA = new Set([
  'name', 'version', 'private', 'description', 'license', 'type', 'exports', 'packageManager', 'engines', 'scripts',
  'dependencies', 'devDependencies',
])

const WORKSPACE = {
  packages: ['app', 'packages/*', 'server'],
  minimumReleaseAge: '10080',
  trustPolicy: 'no-downgrade',
  trustPolicyExclude: ['chokidar@4.0.3'],
  ignoreScripts: 'true',
  ignorePnpmfile: 'true',
  strictDepBuilds: 'true',
  blockExoticSubdeps: 'true',
  savePrefix: "''",
  engineStrict: 'true',
  allowBuilds: ['esbuild: false', 'workerd: false', 'sharp: false'],
}

/** Akcie GitHubu, ktoré workflowy smú použiť. Verziu určuje celý odtlačok, nie značka. */
const AKCIE = new Set(['actions/checkout', 'actions/setup-node', 'actions/upload-artifact', 'actions/download-artifact'])
/**
 * Jediné dve úlohy s kľúčom. Každá má vlastné prostredie a smie čítať len svoje tajomstvá, takže schválením webu sa
 * nikto nedostane k podpisovým kľúčom. Povolený je presne ich text a hlavička workflowu: každá zmena v nich
 * musí zmeniť aj odtlačok tu, takže ju v žiadosti vidno. Nový odtlačok vypíše sama kontrola.
 */
const ULOHY_S_KLUCOM = {
  '.github/workflows/nasadenie.yml': {
    uloha: 'nasad',
    prostredie: 'release',
    tajomstva: ['CLOUDFLARE_API_TOKEN', 'CLOUDFLARE_ACCOUNT_ID'],
    odtlacok: '2f44490a6dd8a5523005ad4dd5ad40fab33a5f6479543710d7fe55f98bc5722e',
  },
  '.github/workflows/android-vydanie.yml': {
    uloha: 'vydaj',
    prostredie: 'release-android',
    tajomstva: ['ANDROID_KLUC_BASE64', 'WINDOWS_KLUC_BASE64', 'ANDROID_KLUC_HESLO'],
    // Jediné právo na zápis v repozitári: vydanie na GitHube.
    zapis: 'contents: write',
    odtlacok: '39f544029743b5d503888b20bbe8bf1fe0bb1345d7a442e2f6aa36b4a739bd8e',
  },
}

/** Adresu na workers.dev nemajú: na vlastnú doménu ich pripojí nasadenie podľa adresy.json (0004). */
const ZAKLAD_WORKERA = {
  compatibility_date: /^20\d\d-\d\d-\d\d$/,
  workers_dev: false,
  preview_urls: false,
  send_metrics: false,
  observability: { enabled: false },
}
const SYNC = {
  ...ZAKLAD_WORKERA,
  main: 'src/index.ts',
  durable_objects: {
    bindings: [{ name: 'PRIESTOR', class_name: 'Priestor' }, { name: 'SCHRANKA', class_name: 'Schranka' }],
  },
  migrations: [{ tag: 'v1', new_sqlite_classes: ['Priestor', 'Schranka'] }],
}
const NASTAVENIA = {
  PRILOHY: 'vypnute', UPOZORNENIA: /^(vy|za)pnute$/, APLIKACIA_MIN: /^\d+\.\d+\.\d+$/, UCTY_MAX: /^\d{1,4}$/, VELKOST_MAX_MB: /^\d{1,6}$/, RIADKY_MAX: /^\d{1,6}$/, CITANIE_MAX: /^\d{1,9}$/,
  PRIESTORY_ADRESA_MAX: /^\d{1,3}$/, CERSTVE_DNI: /^\d{1,2}$/,
}
/** Meno Workera, väzby, triedy a nastavenia (0004, Pravidlá konfigurácie). */
export const WORKERY = {
  'server/wrangler.jsonc': { ...SYNC, name: 'poznamkovnik-sync', vars: { ...NASTAVENIA, POVODY_NAVYSE: '' } },
  'server/wrangler.skuska.jsonc': { ...SYNC, name: 'poznamkovnik-sync-skuska', vars: { ...NASTAVENIA, POVODY_NAVYSE: 'http://localhost:5173' } },
  'server/web/wrangler.jsonc': { ...ZAKLAD_WORKERA, name: 'poznamkovnik-app', assets: { directory: '../../app/dist' } },
  'server/stranka/wrangler.jsonc': { ...ZAKLAD_WORKERA, name: 'poznamkovnik', assets: { directory: '../../obsah/stranka' } },
  'server/skuska/wrangler.jsonc': {
    // Skúša sa skôr, než je doména, a potom sa zmaže.
    ...ZAKLAD_WORKERA, workers_dev: true, name: 'poznamkovnik-skuska', main: 'index.ts',
    durable_objects: { bindings: [{ name: 'SKUSKA', class_name: 'Skuska' }] },
    migrations: [{ tag: 'v1', new_sqlite_classes: ['Skuska'] }],
  },
}

/**
 * Verejný kľúč autora odkazov (0005): prázdny, alebo dve polovice v base64url, 1 216 a 1 984 bajtov. Kto ho vymení, číta
 * odkazy od ľudí, preto tu nesmie byť nič navyše, v čom by sa zmena stratila.
 */
const ODKAZY = 'odkazy.json'
const ODKAZY_KLUC = /^([A-Za-z0-9_-]{1621}[AQgw]\.[A-Za-z0-9_-]{2645}[AQgw])?$/

/** Binárne súbory: prípona a najväčšia veľkosť; spustiteľný kód len s presným odtlačkom. */
const BINARNE = { png: 300_000, ico: 300_000, webp: 300_000, woff2: 300_000 }
const BINARNE_PRESNE = {
  'src-tauri/gen/android/gradle/wrapper/gradle-wrapper.jar': '497c8c2a7e5031f6aa847f88104aa80a93532ec32ee17bdb8d1d2f67a194a9c7',
}
/** Odtlačky knižníc Androidu. Kým súbor existuje, Gradle odmietne každú knižnicu, ktorá v ňom nie je alebo nesedí. */
const ODTLACKY_GRADLE = 'src-tauri/gen/android/gradle/verification-metadata.xml'
const SPUSTITELNE = new Set(['src-tauri/gen/android/gradlew'])
const TEXT_NAJVIAC = 500_000

/** Tvary skutočných tajomstiev. Dopĺňa Secret scanning na GitHube, nenahrádza ho. */
const TAJOMSTVA = [
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  /\bgh[pousr]_[A-Za-z0-9]{30,}\b/,
  /\bgithub_pat_[A-Za-z0-9_]{40,}\b/,
  /\bAKIA[0-9A-Z]{16}\b/,
  /\bAIza[0-9A-Za-z_-]{35}\b/,
  /\bsk-[A-Za-z0-9_-]{32,}\b/,
  /\bcf[ua]t_[A-Za-z0-9_-]{30,}\b/,
  /(CLOUDFLARE|CF)_API_(TOKEN|KEY)\s*[:=]\s*['"]?[A-Za-z0-9_-]{30,}/,
]
/** Znaky, ktoré menia poradie textu alebo ho skrývajú, takže človek vidí iné než stroj. */
const NEVIDITELNE = /[\u202A-\u202E\u2066-\u2069\u200E\u200F\u{E0000}-\u{E007F}]/u

// ───────────── Kontrola ─────────────

/**
 * @param {{ cesta: string, rezim: string }[]} subory zoznam z gitu
 * @param {(cesta: string) => Buffer} citaj
 * @returns {string[]} chyby
 */
export function skontroluj(subory, citaj) {
  const chyby = []
  const chyba = (cesta, co) => chyby.push(`${cesta}: ${co}`)
  const cesty = new Set(subory.map((s) => s.cesta))

  for (const { cesta, rezim } of subory) {
    if (rezim === '120000') { chyba(cesta, 'symbolický odkaz nie je povolený'); continue }
    if (rezim === '160000') { chyba(cesta, 'podmodul nie je povolený'); continue }
    if (rezim === '100755' && !SPUSTITELNE.has(cesta)) chyba(cesta, 'spustiteľný súbor nie je na bielom zozname')
    if (!/^[\w@.+/-]+$/.test(cesta)) chyba(cesta, 'názov smie mať len písmená bez diakritiky, číslice a znaky @ . + _ -')
    if (cesta.split('/').some((c) => c.startsWith('.')) && !SKRYTE.includes(cesta)) chyba(cesta, 'skrytý súbor nie je na bielom zozname')
    if (ZAKAZANE.test(cesta)) chyba(cesta, 'zakázaný súbor (obchádza zámok alebo mení zdroj balíkov)')
    if (TAJNE_SUBORY.test(cesta)) chyba(cesta, 'súbor s kľúčom do repozitára nepatrí')
    if (JE_KONFIGURACIA.test(cesta) && !KONFIGURACIE.includes(cesta)) chyba(cesta, 'konfigurácia nástroja nie je na bielom zozname')
    if (/(^|\/)pnpm-workspace\.ya?ml$/.test(cesta) && cesta !== 'pnpm-workspace.yaml') chyba(cesta, 'pnpm-workspace.yaml smie byť len v koreni')
    if (/(^|\/)pnpm-lock\.ya?ml$/.test(cesta) && cesta !== 'pnpm-lock.yaml') chyba(cesta, 'zámok smie byť len v koreni')
    if (/(^|\/)wrangler[^/]*\.(jsonc?|toml)$/.test(cesta) && !Object.hasOwn(WORKERY, cesta)) chyba(cesta, 'konfigurácia Workera nie je na bielom zozname')

    const obsah = citaj(cesta)
    if (obsah.subarray(0, 8000).includes(0)) { skontrolujBinarny(cesta, obsah, chyba); continue }
    const text = obsah.toString('utf8')
    if (obsah.length > TEXT_NAJVIAC) chyba(cesta, `text je väčší než ${TEXT_NAJVIAC} bajtov`)
    if (NEVIDITELNE.test(text)) chyba(cesta, 'obsahuje neviditeľné znaky alebo znaky meniace smer textu')
    if (TAJOMSTVA.some((r) => r.test(text))) chyba(cesta, 'obsahuje niečo, čo vyzerá ako skutočný kľúč')

    const meno = cesta.split('/').at(-1)
    if (cesta === '.gitattributes') skontrolujGitattributes(cesta, text, chyba)
    if (cesta === ODKAZY) skontrolujOdkazy(cesta, text, chyba)
    if (cesta === 'pnpm-workspace.yaml') skontrolujWorkspace(cesta, text, chyba)
    if (cesta === 'pnpm-lock.yaml') skontrolujZamok(cesta, text, chyba)
    if (meno === 'package.json') skontrolujBalik(cesta, text, chyba)
    if (meno === 'Cargo.lock') skontrolujCargo(cesta, text, chyba)
    if (meno === 'gradle-wrapper.properties') skontrolujGradle(cesta, text, chyba)
    if (meno === 'verification-metadata.xml') skontrolujOdtlackyGradle(cesta, text, chyba)
    if (Object.hasOwn(WORKERY, cesta)) skontrolujWorker(cesta, text, chyba)
    if (cesta.startsWith('.github/workflows/')) skontrolujWorkflow(cesta, text, chyba)
    if (cesta.startsWith('server/src/')) {
      if (/\bconsole\s*[.[]/.test(text)) chyba(cesta, 'server nesmie nič zaznamenávať (console)')
      if (/from\s+['"][^'"]*\/test\//.test(text) || /import\s*\(\s*['"][^'"]*\/test\//.test(text)) chyba(cesta, 'server nesmie preberať kód z priečinka test')
    }
  }
  for (const povinny of [ODTLACKY_GRADLE, '.gitattributes', 'pnpm-workspace.yaml', 'pnpm-lock.yaml', 'package.json', 'docs/testy-jadra.md', ODKAZY, 'SECURITY.md']) {
    if (!cesty.has(povinny)) chyba(povinny, 'súbor chýba')
  }
  return chyby
}

function skontrolujOdkazy(cesta, text, chyba) {
  let o
  try {
    o = JSON.parse(text)
  } catch {
    return chyba(cesta, 'nie je platný JSON')
  }
  if (`${JSON.stringify(o, null, 2)}\n` !== text || Object.keys(o).join() !== '_poznamka,kluc') chyba(cesta, 'smie mať len polia _poznamka a kluc v základnom tvare')
  if (typeof o.kluc !== 'string' || !ODKAZY_KLUC.test(o.kluc)) chyba(cesta, 'kľúč má byť prázdny alebo presne to, čo ukáže „Som autor aplikácie“ (86 znakov)')
}

function skontrolujBinarny(cesta, obsah, chyba) {
  const presny = BINARNE_PRESNE[cesta]
  if (presny) {
    if (createHash('sha256').update(obsah).digest('hex') !== presny) chyba(cesta, 'odtlačok sa nezhoduje s povoleným')
    return
  }
  const najviac = BINARNE[cesta.split('.').at(-1)]
  if (!najviac) chyba(cesta, 'binárny súbor tohto druhu nie je povolený')
  else if (obsah.length > najviac) chyba(cesta, `binárny súbor je väčší než ${najviac} bajtov`)
}

const riadkyBezKomentarov = (text) => text.split('\n').filter((r) => r.trim() !== '' && !r.trimStart().startsWith('#'))

/** Iné vlastnosti (filter, diff, merge, export-subst, linguist-…) vedia zmenu skryť alebo spustiť kód. */
function skontrolujGitattributes(cesta, text, chyba) {
  for (const r of riadkyBezKomentarov(text)) {
    if (!/^(\*|\*\.\w+) (text=auto eol=lf|text eol=lf|binary)$/.test(r)) chyba(cesta, `nepovolený riadok „${r}“`)
  }
}

/** Súbor má jednoduchý tvar `kľúč: hodnota` alebo `kľúč:` a pod ním odsadené položky; nič iné sa neprijme. */
function skontrolujWorkspace(cesta, text, chyba) {
  const von = {}
  let kluc
  for (const r of riadkyBezKomentarov(text)) {
    const hlavny = /^(\w+):(?: (.+))?$/.exec(r)
    const polozka = /^ {2}(?:- )?(\S.*)$/.exec(r)
    if (hlavny) {
      kluc = hlavny[1]
      if (Object.hasOwn(von, kluc)) chyba(cesta, `kľúč ${kluc} je dvakrát`)
      von[kluc] = hlavny[2] ?? []
    } else if (polozka && Array.isArray(von[kluc])) von[kluc].push(polozka[1])
    else chyba(cesta, `neznámy tvar riadka „${r}“`)
  }
  if (JSON.stringify(zorad(von)) !== JSON.stringify(zorad(WORKSPACE))) {
    for (const k of new Set([...Object.keys(von), ...Object.keys(WORKSPACE)])) {
      if (JSON.stringify(von[k]) !== JSON.stringify(WORKSPACE[k])) chyba(cesta, `pravidlo ${k} sa líši od bieleho zoznamu`)
    }
  }
}
const zorad = (o) => Object.fromEntries(Object.entries(o).sort(([a], [b]) => (a < b ? -1 : 1)))

/** Každý balík je z registra npm a má odtlačok. */
function skontrolujZamok(cesta, text, chyba) {
  for (const [i, r] of text.split('\n').entries()) {
    if (/^\s+resolution:/.test(r) && !/^\s+resolution: \{integrity: sha512-[\w+/]+={0,2}\}$/.test(r)) chyba(cesta, `riadok ${i + 1}: balík bez odtlačku alebo mimo registra`)
    if (/\b(tarball|git\+|codeload|patchedDependencies|pnpmfileChecksum)\b/.test(r)) chyba(cesta, `riadok ${i + 1}: balík mimo registra alebo upravený balík`)
    if (/^\s+(specifier|version): (link|file|https?):/.test(r) && !/^\s+version: link:(\.\.\/)+[\w/-]+$/.test(r)) chyba(cesta, `riadok ${i + 1}: odkaz mimo repozitára`)
  }
}

function skontrolujBalik(cesta, text, chyba) {
  let p
  try {
    p = JSON.parse(text)
  } catch {
    return chyba(cesta, 'nie je platný JSON')
  }
  const povolene = PRIKAZY[cesta]
  if (!povolene) return chyba(cesta, 'package.json na tomto mieste nie je povolený')
  for (const k of Object.keys(p)) if (!KLUCE_BALIKA.has(k)) chyba(cesta, `kľúč ${k} nie je povolený`)
  if (p.private !== true) chyba(cesta, 'balík musí mať private: true')
  for (const [meno, prikaz] of Object.entries(p.scripts ?? {})) {
    if (povolene[meno] !== prikaz) chyba(cesta, `príkaz ${meno} nie je na bielom zozname`)
  }
  for (const [balik, verzia] of [...Object.entries(p.dependencies ?? {}), ...Object.entries(p.devDependencies ?? {})]) {
    const nas = balik.startsWith('@poznamkovnik/')
    if (nas ? verzia !== 'workspace:*' : !/^\d+\.\d+\.\d+(-[\w.]+)?$/.test(verzia)) chyba(cesta, `${balik}: verzia musí byť presná`)
  }
  if (cesta === 'package.json' && !/^pnpm@\d+\.\d+\.\d+$/.test(p.packageManager ?? '')) chyba(cesta, 'chýba presná verzia pnpm')
}

function skontrolujCargo(cesta, text, chyba) {
  for (const r of text.split('\n')) {
    if (r.startsWith('source = ') && r !== 'source = "registry+https://github.com/rust-lang/crates.io-index"') chyba(cesta, `balík mimo crates.io: ${r}`)
  }
}

function skontrolujGradle(cesta, text, chyba) {
  if (!/^distributionUrl=https\\:\/\/services\.gradle\.org\/distributions\/gradle-[\d.]+-(bin|all)\.zip$/m.test(text)) chyba(cesta, 'Gradle sa musí sťahovať zo services.gradle.org')
  if (!/^distributionSha256Sum=[0-9a-f]{64}$/m.test(text)) chyba(cesta, 'chýba odtlačok Gradle')
}

/** Len odtlačky SHA-256; žiadna výnimka, ktorá by overenie knižnice vypla. */
function skontrolujOdtlackyGradle(cesta, text, chyba) {
  if (cesta !== ODTLACKY_GRADLE) return chyba(cesta, 'odtlačky knižníc smú byť len na jednom mieste')
  if (!text.includes('<verify-metadata>true</verify-metadata>')) chyba(cesta, 'overovanie knižníc musí byť zapnuté')
  if (/<(trusted-artifacts|ignored-keys|trusted-keys|also-trust|md5|sha1)\b/.test(text)) chyba(cesta, 'výnimka z overovania alebo slabý odtlačok nie je povolený')
  const suborov = text.match(/<artifact /g)?.length ?? 0
  const odtlackov = text.match(/<sha256 value="[0-9a-f]{64}"/g)?.length ?? 0
  if (suborov === 0 || suborov !== odtlackov) chyba(cesta, `každý súbor musí mať práve jeden odtlačok SHA-256 (${suborov} súborov, ${odtlackov} odtlačkov)`)
}

function skontrolujWorker(cesta, text, chyba) {
  // Komentár smie byť len celý riadok; inak by človek a wrangler mohli čítať iný obsah.
  const json = text.split('\n').filter((r) => !r.startsWith('//')).join('\n')
  let hodnota
  try {
    hodnota = JSON.parse(json)
  } catch {
    return chyba(cesta, 'nie je platný JSON (komentár smie byť len celý riadok od jeho začiatku)')
  }
  if (JSON.stringify(hodnota, null, 2) !== json.trim()) chyba(cesta, 'zápis nie je v základnom tvare (odsadenie 2 medzery, žiadny kľúč dvakrát)')
  porovnaj(WORKERY[cesta], hodnota, '', (kde, co) => chyba(cesta, `${kde || 'súbor'}: ${co}`))
}

function porovnaj(vzor, hodnota, kde, chyba) {
  if (vzor instanceof RegExp) {
    if (typeof hodnota !== 'string' || !vzor.test(hodnota)) chyba(kde, 'nepovolená hodnota')
  } else if (typeof vzor !== 'object') {
    if (vzor !== hodnota) chyba(kde, `má byť ${JSON.stringify(vzor)}`)
  } else if (typeof hodnota !== 'object' || hodnota === null || Array.isArray(vzor) !== Array.isArray(hodnota)) chyba(kde, 'iný tvar')
  else {
    for (const k of new Set([...Object.keys(vzor), ...Object.keys(hodnota)])) {
      const cesta = kde ? `${kde}.${k}` : k
      if (!Object.hasOwn(vzor, k)) chyba(cesta, 'neznámy kľúč')
      else if (!Object.hasOwn(hodnota, k)) chyba(cesta, 'chýba')
      else porovnaj(vzor[k], hodnota[k], cesta, chyba)
    }
  }
}

function skontrolujWorkflow(cesta, text, chyba) {
  if (/\\[xuU]|&[A-Za-z]\w*\s*$|^\s*<<:/m.test(text)) chyba(cesta, 'zápis, ktorý sťažuje čítanie (únikové znaky, kotvy YAML), nie je povolený')
  for (const zle of ['pull_request_target', 'workflow_run', 'self-hosted', 'secrets: inherit', 'write-all', 'ACTIONS_ALLOW']) {
    if (text.includes(zle)) chyba(cesta, `${zle} nie je povolené`)
  }
  // Zostava s touto premennou berie nové verzie z iného miesta; ľudia ju dostať nesmú.
  if (cesta !== '.github/workflows/windows.yml' && text.includes('POZNAMKOVNIK_SKUSOBNE')) chyba(cesta, 'skúšobné vydania smie použiť len windows.yml')
  if (!/^permissions:\n {2}contents: read\n(?! {2}\S)/m.test(text)) chyba(cesta, 'na začiatku musí byť len „permissions: contents: read“')
  // Presne povolená úloha sa z ďalších troch zákazov vynechá; zvyšok jej workflowu platí ako pre každý iný.
  const zvysok = Object.hasOwn(ULOHY_S_KLUCOM, cesta) ? bezUlohySKlucom(cesta, text, chyba) : text
  if (/\bwrite\b/.test(zvysok)) chyba(cesta, 'právo na zápis nie je povolené')
  if (/\bsecrets\b/i.test(zvysok)) chyba(cesta, 'tajomstvá smie čítať len úloha, ktorá ich má v ULOHY_S_KLUCOM')
  if (/\benvironment\b['"]?\s*:/.test(zvysok)) chyba(cesta, 'prostredie smie použiť len úloha, ktorá ho má v ULOHY_S_KLUCOM')

  let odsadenieRun = -1
  for (const [i, r] of text.split('\n').entries()) {
    const kde = `riadok ${i + 1}`
    const odsadenie = r.length - r.trimStart().length
    if (odsadenieRun >= 0 && r.trim() !== '' && odsadenie <= odsadenieRun) odsadenieRun = -1
    const run = /^(\s*(?:- )?)run:(.*)$/.exec(r)
    // Výraz priamo v príkaze by dovolil názvu vetvy alebo žiadosti spustiť kód.
    if ((run || odsadenieRun >= 0) && r.includes('${{')) chyba(cesta, `${kde}: hodnoty do príkazu len cez env`)
    if (run) odsadenieRun = run[1].length
    const uses = /^\s*(?:- )?uses:\s*(.*)$/.exec(r)
    if (uses) {
      const m = /^([\w.-]+\/[\w.-]+)@([0-9a-f]{40})( #.*)?$/.exec(uses[1])
      if (!m) chyba(cesta, `${kde}: akcia musí byť pripnutá na celý odtlačok (40 znakov)`)
      else if (!AKCIE.has(m[1])) chyba(cesta, `${kde}: akcia ${m[1]} nie je na bielom zozname`)
    } else if (/\buses\b['"]?\s*:/.test(r)) chyba(cesta, `${kde}: neobvyklý zápis uses`)
  }
}

/** Vráti workflow bez povolenej úlohy. Keď je v nej čokoľvek inak, ohlási to a nevynechá nič. */
function bezUlohySKlucom(cesta, text, chyba) {
  const povolene = ULOHY_S_KLUCOM[cesta]
  // Hlavička (spúšťanie, práva, premenné, predvolený shell) platí aj pre túto úlohu, preto patrí do odtlačku.
  const hlavicka = text.slice(0, text.indexOf('\njobs:\n'))
  // Úloha sa začína svojím menom odsadeným o dve medzery a končí sa ďalšou úlohou alebo koncom súboru.
  const uloha = new RegExp(`^ {2}${povolene.uloha}:\\n(?:(?: {3}.*)?\\n)+`, 'm').exec(text)?.[0] ?? ''
  // Platí aj vtedy, keď niekto so zmenou úlohy zmenil aj jej odtlačok.
  for (const [cele, meno] of uloha.matchAll(/\bsecrets\b(?:\.(\w+))?/gi)) {
    if (!povolene.tajomstva.includes(meno)) chyba(cesta, `úloha ${povolene.uloha} smie čítať len ${povolene.tajomstva.join(' a ')}, nie ${cele}`)
  }
  const prostredia = [...uloha.matchAll(/\benvironment\b.*/g)].map(([r]) => r)
  if (prostredia.join() !== `environment: ${povolene.prostredie}`) chyba(cesta, `úloha ${povolene.uloha} musí mať práve prostredie ${povolene.prostredie}`)
  const zapisy = [...uloha.matchAll(/.*\bwrite\b.*/g)].map(([r]) => r.trim())
  if (zapisy.join() !== (povolene.zapis ?? '')) chyba(cesta, `úloha ${povolene.uloha} má iné právo na zápis, než je povolené`)

  const odtlacok = createHash('sha256').update(hlavicka).update(uloha).digest('hex')
  if (odtlacok === povolene.odtlacok) return text.replace(uloha, '')
  chyba(cesta, `úloha ${povolene.uloha} s kľúčom alebo hlavička workflowu nie je presne tá povolená (nový odtlačok ${odtlacok})`)
  return text
}

// ───────────── Spustenie ─────────────

export function suboryRepozitara(koren) {
  return execFileSync('git', ['-C', koren, 'ls-files', '-s', '-z'], { encoding: 'utf8', maxBuffer: 1 << 26 })
    .split('\0').filter(Boolean)
    .map((r) => ({ rezim: r.slice(0, 6), cesta: r.slice(r.indexOf('\t') + 1) }))
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const koren = process.argv[2] ?? '.'
  const subory = suboryRepozitara(koren)
  const chyby = skontroluj(subory, (cesta) => readFileSync(join(koren, cesta)))
  for (const ch of chyby) console.error(`✗ ${ch}`)
  if (chyby.length > 0) {
    console.error(`\nPravidlá repozitára: ${chyby.length} chýb. Vysvetlenie: docs/prevadzka/kontroly.md`)
    process.exit(1)
  }
  console.log(`✓ Pravidlá repozitára: ${subory.length} súborov v poriadku`)
}
