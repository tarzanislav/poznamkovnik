// SPDX-License-Identifier: MPL-2.0
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { zleLicencie } from '../kontrola-licencii.mjs'
import { skontroluj, suboryRepozitara, WORKERY } from '../kontrola-pravidiel.mjs'

const koren = fileURLToPath(new URL('../..', import.meta.url))
const subory = suboryRepozitara(koren)
const citaj = (cesta) => readFileSync(join(koren, cesta))

/** Chyby repozitára po jednej zmene: `zmeny` = cesta → nový obsah alebo funkcia nad starým. */
function chybyPo(zmeny, rezim = '100644') {
  const nove = Object.keys(zmeny).filter((c) => !subory.some((s) => s.cesta === c)).map((cesta) => ({ cesta, rezim }))
  return skontroluj([...subory, ...nove], (cesta) => {
    const z = zmeny[cesta]
    if (z === undefined) return citaj(cesta)
    return Buffer.from(typeof z === 'function' ? z(citaj(cesta).toString()) : z)
  })
}
const WF = '.github/workflows/kontroly.yml'
/** Platný tvar: 1 216 a 1 984 bajtov, každá polovica sa končí znakom s nulovým zvyškom. */
const KLUC_AUTORA = `${'Ab-_'.repeat(405)}xQ.${'Ab-_'.repeat(661)}xQ`
const GRADLE = 'src-tauri/gen/android/gradle/verification-metadata.xml'

describe('kontrola pravidiel repozitára', () => {
  it('súčasný repozitár je v poriadku', () => {
    expect(chybyPo({})).toEqual([])
  })

  it.each([
    ['skrytý súbor', { '.eslintrc.json': '{}' }],
    ['skrytý priečinok', { 'src-tauri/.cargo/config.toml': '' }],
    ['iný workflow', { '.github/workflows/iny.yml': 'name: x' }],
    ['vlastná akcia', { '.github/actions/x/action.yml': 'name: x' }],
    ['pnpmfile', { 'pnpmfile.cjs': '' }],
    ['skrytý pnpmfile', { '.pnpmfile.cjs': '' }],
    ['npmrc', { 'app/.npmrc': 'registry=https://zly.example' }],
    ['cudzí zámok', { 'package-lock.json': '{}' }],
    ['druhý workspace', { 'app/pnpm-workspace.yaml': 'packages: []' }],
    ['druhý zámok', { 'server/pnpm-lock.yaml': '' }],
    ['kľúč', { 'src-tauri/podpis.jks': 'x' }],
    ['konfigurácia nástroja', { 'vite.config.mts': '' }],
    ['konfigurácia testov', { 'server/vitest.workspace.ts': '' }],
    ['konfigurácia štýlov', { 'app/postcss.config.js': '' }],
    ['druhý wrangler', { 'wrangler.toml': '' }],
    ['iný wrangler', { 'server/wrangler.json': '{}' }],
    ['druhý package.json', { 'app/src/package.json': '{"private":true}' }],
    ['druhé gitattributes', { 'server/.gitattributes': '' }],
    ['názov s medzerou', { 'a b.ts': '' }],
    ['spustiteľný formát', { 'app/public/x.exe': Buffer.from([77, 90, 0, 0]) }],
    ['veľký obrázok', { 'app/public/x.png': Buffer.alloc(400_000) }],
  ])('odmietne nový súbor: %s', (_, zmeny) => {
    expect(chybyPo(zmeny).length).toBeGreaterThan(0)
  })

  it('odmietne symbolický odkaz, podmodul a spustiteľný súbor', () => {
    for (const rezim of ['120000', '160000', '100755']) expect(chybyPo({ 'app/x.ts': '' }, rezim)).toHaveLength(1)
  })

  it.each([
    ['.gitattributes', (t) => `${t}\ndocs/** linguist-generated`],
    ['.gitattributes', (t) => `${t}\n*.ts filter=x`],
    ['pnpm-workspace.yaml', (t) => t.replace('ignoreScripts: true', 'ignoreScripts: false')],
    ['pnpm-workspace.yaml', (t) => t.replace('minimumReleaseAge: 10080', 'minimumReleaseAge: 0')],
    ['pnpm-workspace.yaml', (t) => t.replace('esbuild: false', 'esbuild: true')],
    ['pnpm-workspace.yaml', (t) => `${t}\noverrides:\n  svelte: 1.0.0\n`],
    ['pnpm-workspace.yaml', (t) => `${t}\nignoreScripts: false\n`],
    ['pnpm-workspace.yaml', (t) => `${t}\n"ignoreScripts": false\n`],
    ['pnpm-lock.yaml', (t) => t.replace(/resolution: \{integrity: [^}]+\}/, 'resolution: {tarball: https://zly.example/x.tgz}')],
    ['pnpm-lock.yaml', (t) => t.replace(/integrity: sha512-/, 'integrity: sha1-')],
    ['package.json', (t) => t.replace('"scripts": {', '"scripts": { "preinstall": "x",')],
    ['package.json', (t) => t.replace('"vitest run"', '"true"')],
    ['package.json', (t) => t.replace('"scripts"', '"pnpm": {}, "scripts"')],
    ['app/package.json', (t) => t.replace(/"svelte": "[^"]+"/, '"svelte": "^5.0.0"')],
    ['app/package.json', (t) => t.replace(/"svelte": "[^"]+"/, '"svelte": "npm:zly@1.0.0"')],
    ['app/package.json', (t) => t.replace(/"svelte": "[^"]+"/, '"svelte": "github:zly/svelte"')],
    ['app/src/main.ts', (t) => `${t}\n// \u202e skryté`],
    ['app/src/main.ts', (t) => `${t}\nconst k = 'gh${'p_'}${'a'.repeat(36)}'`],
    ['odkazy.json', (t) => t.replace(/"kluc": "[^"]*"/, '"kluc": "abc"')],
    ['odkazy.json', (t) => t.replace(/"kluc": "[^"]*"/, `"kluc": "${KLUC_AUTORA.slice(0, -1)}B"`)],
    // Starší tvar z dvoch kriviek a samotná polovica: server by s nimi nefungoval.
    ['odkazy.json', (t) => t.replace(/"kluc": "[^"]*"/, `"kluc": "${'A'.repeat(86)}"`)],
    ['odkazy.json', (t) => t.replace(/"kluc": "[^"]*"/, `"kluc": "${KLUC_AUTORA.split('.')[0]}"`)],
    ['odkazy.json', (t) => t.replace(/"kluc": "[^"]*"/, `"kluc": "", "kluc": "${KLUC_AUTORA}"`)],
    ['odkazy.json', (t) => t.replace(/"kluc": "[^"]*"/, '"kluc": "", "adresa": "https://zly.example"')],
    ['odkazy.json', () => ''],
    [GRADLE, (t) => t.replace('<verify-metadata>true<', '<verify-metadata>false<')],
    [GRADLE, (t) => t.replace('<verify-signatures>', '<trusted-artifacts><trust group="zly"/></trusted-artifacts><verify-signatures>')],
    [GRADLE, (t) => t.replace(/ *<sha256 [^>]*>\n/, '')],
    [GRADLE, (t) => t.replace(/<sha256 value="[0-9a-f]{64}"/, '<sha1 value="0"')],
    ['server/src/index.ts', (t) => `${t}\nconsole.log(1)`],
    ['server/src/index.ts', (t) => `import { x } from '../test/klient'\n${t}`],
  ])('odmietne zmenu %s (%#)', (cesta, zmena) => {
    expect(chybyPo({ [cesta]: zmena }).length).toBeGreaterThan(0)
  })

  it('odkazy.json: skutočný kľúč autora prejde a súbor so SECURITY.md nesmie zmiznúť', () => {
    expect(chybyPo({ 'odkazy.json': (t) => t.replace(/"kluc": "[^"]*"/, `"kluc": "${KLUC_AUTORA}"`) })).toEqual([])
    for (const subor of ['odkazy.json', 'SECURITY.md', GRADLE]) expect(skontroluj(subory.filter((s) => s.cesta !== subor), citaj), subor).toEqual([`${subor}: súbor chýba`])
  })

  it.each(Object.keys(WORKERY))('%s: neznámy kľúč, väzba, trieda ani adresa neprejdú', (cesta) => {
    const uprav = (f) => (t) => {
      const o = JSON.parse(t.split('\n').filter((r) => !r.startsWith('//')).join('\n'))
      f(o)
      return JSON.stringify(o, null, 2)
    }
    const zmeny = [
      (o) => { o.routes = ['example.sk/*'] },
      (o) => { o.build = { command: 'x' } },
      (o) => { o.r2_buckets = [] },
      (o) => { o.workers_dev = !o.workers_dev },
      (o) => { o.preview_urls = true },
      (o) => { o.observability.enabled = true },
      (o) => { o.name = 'iny' },
      (o) => { delete o.send_metrics },
      ...(cesta.includes('web') || cesta.includes('stranka') ? [(o) => { o.main = 'x.js' }, (o) => { o.assets.directory = '../..' }] : [
        (o) => { o.durable_objects.bindings.push({ name: 'X', class_name: 'X' }) },
        (o) => { o.migrations[0].deleted_classes = ['X'] },
        (o) => { o.migrations.push({ tag: 'v2', new_sqlite_classes: ['X'] }) },
      ]),
    ]
    for (const z of zmeny) expect(chybyPo({ [cesta]: uprav(z) }), z.toString()).not.toEqual([])
    expect(chybyPo({ [cesta]: uprav(() => {}) })).toEqual([])
    // Dvojitý kľúč a komentár uprostred riadka by čítali človek a stroj rôzne.
    expect(chybyPo({ [cesta]: (t) => t.replace('"name":', '"name": "x",\n  "name":') })).not.toEqual([])
    expect(chybyPo({ [cesta]: (t) => t.replace('"name":', '/* x */ "name":') })).not.toEqual([])
  })

  it.each([
    ['pull_request_target', (t) => t.replace('pull_request:', 'pull_request_target:')],
    ['akcia na značke', (t) => t.replace(/@[0-9a-f]{40}/, '@v7')],
    ['akcia mimo zoznamu', (t) => t.replace('actions/checkout@', 'zly/checkout@')],
    ['skrátený odtlačok', (t) => t.replace(/@([0-9a-f]{39})[0-9a-f]/, '@$1')],
    ['právo na zápis', (t) => t.replace('contents: read', 'contents: write')],
    ['právo navyše v úlohe', (t) => `${t}\n    permissions:\n      pull-requests: write\n`],
    ['bez práv', (t) => t.replace(/^permissions:\n {2}contents: read\n/m, '')],
    ['tajomstvo', (t) => `${t}\n        env:\n          X: \${{ secrets.X }}\n`],
    ['všetky tajomstvá', (t) => `${t}\n        env:\n          X: \${{ toJSON(secrets) }}\n`],
    ['prostredie', (t) => `${t}\n    environment: release\n`],
    ['výraz v príkaze', (t) => `${t}\n      - run: echo \${{ github.head_ref }}\n`],
    ['výraz vo viacriadkovom príkaze', (t) => `${t}\n      - run: |\n          echo ok\n          echo \${{ github.head_ref }}\n`],
    ['skúšobné vydania mimo windows.yml', (t) => `${t}\n# POZNAMKOVNIK_SKUSOBNE_VYDANIA\n`],
    ['vlastný počítač', (t) => t.replace(/runs-on: .*/, 'runs-on: self-hosted')],
    ['únikové znaky', (t) => `${t}\n"\\x70ull": 1\n`],
  ])('workflow: odmietne %s', (_, zmena) => {
    expect(chybyPo({ [WF]: zmena }).length).toBeGreaterThan(0)
  })
})

describe('jediné dve úlohy s kľúčom', () => {
  const NASADENIE = '.github/workflows/nasadenie.yml'
  const VYDANIE = '.github/workflows/android-vydanie.yml'
  const uloha = (t) => t.slice(t.indexOf('\n  vydaj:\n'))

  it.each([
    ['bez prostredia', (t) => t.replace('    environment: release-android\n', '')],
    ['iné prostredie', (t) => t.replace('environment: release-android', 'environment: volne')],
    ['prostredie webu', (t) => t.replace('environment: release-android', 'environment: release')],
    ['z inej vetvy', (t) => t.replace(" && github.ref == 'refs/heads/main'", '')],
    ['ďalšie právo', (t) => t.replace('      contents: write\n', '      contents: write\n      actions: write\n')],
    ['krok navyše', (t) => `${t}      - run: pnpm install\n`],
    ['zmenený príkaz', (t) => t.replace('unset KLUC', 'echo "$KLUC"')],
    ['právo v inej úlohe', (t) => t.replace('  zostav:\n', '  zostav:\n    permissions:\n      contents: write\n')],
    ['právo v zloženom zápise', (t) => t.replace('  zostav:\n', '  zostav:\n    permissions: {contents: write}\n')],
    ['právo za znakom #', (t) => t.replace('  zostav:\n', '  zostav:\n    permissions: {"a": "#", contents: write}\n')],
    ['tajomstvo v inej úlohe', (t) => t.replace("POZNAMKOVNIK_OSTRA: '1'", 'KLUC: ${{ secrets.ANDROID_KLUC_BASE64 }}')],
    ['prostredie v inej úlohe', (t) => t.replace('  zostav:\n', '  zostav:\n    environment: release\n')],
    ['spustenie zo žiadosti', (t) => t.replace('  workflow_dispatch:\n', '  workflow_dispatch:\n  pull_request:\n')],
    ['spustenie z inej vetvy', (t) => t.replace('branches: [main]', 'branches: [main, vyvoj]')],
    ['spoločná premenná, ktorá vie spustiť kód', (t) => t.replace('env:\n  RUST', 'env:\n  BASH_ENV: x\n  RUST')],
    ['právo pre celý workflow', (t) => t.replace('permissions:\n  contents: read', 'permissions:\n  contents: write')],
    ['tá istá úloha dvakrát', (t) => t + uloha(t)],
    ['druhá úloha s iným menom', (t) => t + uloha(t).replace('  vydaj:', '  vydaj2:')],
  ])('vydanie pre Android, iná podoba neprejde: %s', (_, zmena) => {
    const po = zmena(citaj(VYDANIE).toString())
    expect(po).not.toBe(citaj(VYDANIE).toString())
    expect(chybyPo({ [VYDANIE]: po })).not.toEqual([])
  })

  // Schválenie webu nesmie sprístupniť podpisový kľúč (druhá spoločná kontrola, U4). Predtým to prešlo bez chyby.
  const WEB = '        name: 3. Webová aplikácia\n        env:\n'
  it.each([
    ['podpisový kľúč Androidu', (t) => t.replace(WEB, `${WEB}          A: \${{ secrets.ANDROID_KLUC_BASE64 }}\n          B: \${{ secrets.ANDROID_KLUC_HESLO }}\n`)],
    ['všetky tajomstvá naraz', (t) => t.replace(WEB, `${WEB}          A: \${{ toJSON(secrets) }}\n`)],
    ['tajomstvo cez hranaté zátvorky', (t) => t.replace(WEB, `${WEB}          A: \${{ secrets['ANDROID_KLUC_HESLO'] }}\n`)],
    ['tajomstvo veľkým písmenom', (t) => t.replace(WEB, `${WEB}          A: \${{ SECRETS.ANDROID_KLUC_HESLO }}\n`)],
    ['prostredie Androidu', (t) => t.replace('    environment: release\n', '    environment: release-android\n')],
    ['bez prostredia', (t) => t.replace('    environment: release\n', '')],
    ['právo na zápis', (t) => t.replace('    environment: release\n', '    environment: release\n    permissions:\n      contents: write\n')],
  ])('nasadenie webu neprejde, ani keby sa zmenil aj jeho odtlačok: %s', (_, zmena) => {
    const po = zmena(citaj(NASADENIE).toString())
    expect(po).not.toBe(citaj(NASADENIE).toString())
    const chyby = chybyPo({ [NASADENIE]: po })
    expect(chyby.some((ch) => /smie čítať len CLOUDFLARE|musí mať práve prostredie release$|iné právo na zápis/.test(ch)), chyby.join('\n')).toBe(true)
  })
  it.each([
    ['krok navyše', (t) => `${t}      - run: pnpm install\n`],
    ['iný nástroj', (t) => t.replace('exec wrangler deploy --assets', 'exec iny deploy --assets')],
    ['spoločná premenná, ktorá vie spustiť kód', (t) => t.replace('concurrency:\n', 'env:\n  BASH_ENV: x\n\nconcurrency:\n')],
    ['tajomstvo v úlohe zostav', (t) => t.replace("CO: ${{ needs.rozhodni.outputs.co }}\n          STRANKA", "CO: ${{ secrets.CLOUDFLARE_API_TOKEN }}\n          STRANKA")],
  ])('nasadenie webu, iná podoba neprejde: %s', (_, zmena) => {
    const po = zmena(citaj(NASADENIE).toString())
    expect(po).not.toBe(citaj(NASADENIE).toString())
    expect(chybyPo({ [NASADENIE]: po })).not.toEqual([])
  })

  it.each(['android.yml', 'kontroly.yml', 'nasadenie.yml'])('v súbore %s tá istá úloha neprejde', (meno) => {
    const cesta = `.github/workflows/${meno}`
    expect(chybyPo({ [cesta]: citaj(cesta).toString() + uloha(citaj(VYDANIE).toString()) })).not.toEqual([])
  })
})

it('licencie: povolí voľbu s jednou povolenou, odmietne ostatné', () => {
  expect(zleLicencie({ MIT: [{ name: 'a' }], '(GPL-3.0 OR MIT)': [{ name: 'b' }], 'LGPL-3.0-or-later': [{ name: '@img/sharp-libvips-linux-x64' }] })).toEqual([])
  expect(zleLicencie({ 'GPL-3.0': [{ name: 'a' }], 'MIT AND GPL-3.0': [{ name: 'b' }], Unknown: [{ name: 'c' }], 'LGPL-3.0-or-later': [{ name: 'd' }] })).toHaveLength(4)
})
