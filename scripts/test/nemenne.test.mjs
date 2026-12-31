// SPDX-License-Identifier: MPL-2.0
//
// V10: hodnoty, ktorých zmena by ľuďom vymazala miestne dáta (docs/nemenne-hodnoty.md).
// Dokument aj kód sa porovnávajú s týmto zoznamom; kto mení jedno, musí vedome zmeniť všetky tri.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const koren = fileURLToPath(new URL('../..', import.meta.url))
const text = (cesta) => readFileSync(join(koren, cesta), 'utf8')
const json = (cesta) => JSON.parse(text(cesta))
const jsonc = (cesta) => JSON.parse(text(cesta).split('\n').filter((r) => !r.startsWith('//')).join('\n'))
const je = (cesta) => existsSync(join(koren, cesta))
const zdrojaky = (priecinok) =>
  readdirSync(join(koren, priecinok)).flatMap((m) => {
    const c = `${priecinok}/${m}`
    return statSync(join(koren, c)).isDirectory() ? zdrojaky(c) : /\.(ts|svelte)$/.test(c) ? [c] : []
  })

const dokument = text('docs/nemenne-hodnoty.md')
const vDokumente = (...hodnoty) => { for (const h of hodnoty) expect(dokument, h).toContain(h) }

const TAURI = 'src-tauri/tauri.conf.json'
const MANIFEST_ANDROID = 'src-tauri/gen/android/app/src/main/AndroidManifest.xml'
const jadro = zdrojaky('packages/jadro/src').map(text).join('\n')
const OBCHODY = ['dokumenty', 'snimky', 'zmeny', 'odlozene', 'priestory', 'clenstvo', 'prilohy', 'miestne', 'kluce']
const maUlozisko = /['"]poznamkovnik-jadro['"]/.test(jadro)

// Kým niektorá časť ešte nie je v kóde, test sa nesmie tváriť ako hotový.
const uplny = je(TAURI) && je(MANIFEST_ANDROID) && maUlozisko
describe(`nemenné hodnoty`, () => {
  it(`V10 ${uplny ? '' : '(server) '}adresy, Workery, web, úložisko a Android sa zhodujú s dokumentom`, () => {
    // Adresy: na jednej vlastnej doméne, každá so svojou podadresou; Worker sám žiadnu inú nemá.
    const { stranka, web, sync, syncSkuska } = json('adresy.json')
    const workery = {
      [web]: 'server/web/wrangler.jsonc', [sync]: 'server/wrangler.jsonc',
      [syncSkuska]: 'server/wrangler.skuska.jsonc', [stranka]: 'server/stranka/wrangler.jsonc',
    }
    const domena = new URL(stranka).hostname
    expect(domena).toBe('poznamkovnik.app')
    const podadresy = { [web]: 'app.', [sync]: 'sync.', [syncSkuska]: 'sync-skuska.', [stranka]: '' }
    for (const [adresa, konfiguracia] of Object.entries(workery)) {
      const u = new URL(adresa)
      expect(u.origin).toBe(adresa)
      expect(u.protocol).toBe('https:')
      expect(u.hostname).toBe(podadresy[adresa] + domena)
      expect(jsonc(konfiguracia).workers_dev).toBe(false)
      vDokumente(`https://${podadresy[adresa]}${domena}`)
    }
    vDokumente('`/s/`, `/k/`, `/p/`, `/o/`')
    expect(text('packages/protokol/src/konstanty.ts')).toContain("CESTY = { priestor: '/s/', schranka: '/k/', priloha: '/p/', odkazy: '/o/' }")

    // Server: triedy, mená objektov, žiadna väzba s menom prepínača príloh.
    for (const c of ['server/wrangler.jsonc', 'server/wrangler.skuska.jsonc']) {
      const w = jsonc(c)
      expect(w.durable_objects.bindings.map((b) => b.class_name)).toEqual(['Priestor', 'Schranka'])
      expect(w.r2_buckets?.map((b) => b.binding) ?? []).not.toContain('PRILOHY')
    }
    vDokumente('triedy Durable Objects `Priestor`, `Schranka`; objekty `brana` a `odkazy`', '`z:<id>`')
    expect(text('server/src/prostredie.ts')).toContain("objektSchranky(env, 'brana')")
    expect(text('server/src/prostredie.ts')).toContain("objektSchranky(env, 'odkazy')")
    expect(text('server/src/index.ts')).toContain("POVOD_OBALU = 'https://tauri.localhost'")
    vDokumente('`https://tauri.localhost`')

    // Webová aplikácia.
    expect(json('app/public/manifest.webmanifest')).toMatchObject({ id: '/', start_url: '/', scope: '/', share_target: { action: '/zdielat', method: 'POST', enctype: 'multipart/form-data', params: { title: 'title', text: 'text', url: 'url', files: [{ name: 'fotky', accept: ['image/*'] }] } } })
    vDokumente('`id` = `/`, `start_url` = `/`, `scope` = `/`', '`/sw.js`')
    vDokumente('`prevezmi`, `vrat`, `stav`', '`poznamkovnik-pokoj`', '`poznamkovnik-okno`', '`uloziste-citatel-min`')
    for (const s of ["'prevezmi'", "'vrat'", "'stav'", 'doplnit', "'aktivna'", "'predosla'", "'pouzi'", "'ukazane'", "'vyzva'", 'otvor:']) expect(text('app/zostavenie/sw.js'), s).toContain(s)
    expect(text('packages/jadro/src/ulozisko/databaza.ts')).toContain("CITATEL_MIN = 'uloziste-citatel-min'")
    expect(text('app/src/platforma/web-verzia.ts')).toMatch(/\.register\('\/sw\.js', \{ scope: '\/'/)

    // Upozornenia do zavretej aplikácie: zariadenia a server s rôznou verziou si ich posielajú navzájom.
    vDokumente('`ukazane`, `{ vyzva }`', '`{ otvor }`', '`dorucovanie`', '`odber` a `odozvy`', '`pn1-budik`', '`budiky` (14) a `budiky_mam` (77)', 'balík 1 126 bajtov, text doplnený na 1 024')
    expect(text('packages/protokol/src/budiky.ts')).toContain('DLZKA_TEXTU_UPOZORNENIA = 1024\nexport const DLZKA_BALIKA_UPOZORNENIA = 86 + DLZKA_TEXTU_UPOZORNENIA + 16\n')
    expect(text('packages/protokol/src/spravy.ts')).toMatch(/budiky: popis\(14, [^]*budiky_mam: popis\(77, /)
    expect(text('packages/jadro/src/jadro.ts')).toContain("'pn1-budik'")
    expect(text('packages/jadro/src/jadro.ts')).toContain("DORUCOVANIE = 'dorucovanie'")
    expect(text('server/src/priestor.ts')).toContain("BUDIKY_UCTU = 'budiky'")

    // Miestne úložisko.
    vDokumente('**`poznamkovnik`**', '`poznamkovnik-jadro`', ...OBCHODY.map((o) => `\`${o}\``))
    if (maUlozisko) {
      expect(jadro).toMatch(/['"]poznamkovnik['"]/)
      for (const o of OBCHODY) expect(jadro, o).toMatch(new RegExp(`['"\\s{,]${o}['"]?\\b`))
    }

    // Obal pre Android a Windows.
    vDokumente('**`app.poznamkovnik`**', '`allowBackup="false"`')
    if (je(TAURI)) {
      const t = json(TAURI)
      expect(t).toMatchObject({ identifier: 'app.poznamkovnik', productName: 'Poznámkovník' })
      for (const okno of t.app.windows) expect(okno.useHttpsScheme).toBe(true)
      expect(text(TAURI)).not.toContain('androidTauriProtocolHostname')

      const w = json('src-tauri/tauri.windows.conf.json')
      expect([w.identifier, w.productName, w.version]).toEqual([undefined, undefined, undefined])
      expect(w).toMatchObject({ mainBinaryName: 'poznamkovnik', bundle: { publisher: 'Poznámkovník', windows: { allowDowngrades: false, nsis: { installMode: 'currentUser' } } } })
      expect(w.app.windows.map((o) => [o.label, o.useHttpsScheme])).toEqual([['main', true]])
      // Rust si meno a Id drží sám: podľa nich hľadá kľúče, bežiacu aplikáciu, spúšťanie s Windows a posiela oznámenia.
      const rust = ['mod', 'system', 'uschova'].map((m) => text(`src-tauri/src/windows/${m}.rs`)).join('\n')
      for (const s of [`const ID: &str = "${t.identifier}"`, `const MENO: &str = "${t.productName}"`, 'const POVOD: &str = "https://tauri.localhost"', '.join("uschova")', '"poznamkovnik-uschova-1|{nazov}"', '"{nazov}.bin"', 'const NA_POZADI: &str = "--na-pozadi"', 'const UKONCI: &str = "--ukonci"', String.raw`w!("Local\\app.poznamkovnik")`]) expect(rust, s).toContain(s)
      vDokumente('`mainBinaryName`', '(`currentUser`)', String.raw`\uschova\<meno>.bin`, '`poznamkovnik-uschova-1|<meno>`', String.raw`Local\app.poznamkovnik`, '`--na-pozadi`', '`--ukonci`', '`m12.skratka`')
    }
    if (je(MANIFEST_ANDROID)) {
      expect(text(MANIFEST_ANDROID)).toContain('android:allowBackup="false"')
      expect(text(MANIFEST_ANDROID)).toContain('android:dataExtractionRules=')
    }
  })

  it('verzia je vo všetkých balíkoch rovnaká', () => {
    const verzie = ['package.json', 'app/package.json', 'server/package.json', 'packages/jadro/package.json', 'packages/protokol/package.json'].map((c) => json(c).version)
    expect(new Set(verzie).size).toBe(1)
  })
})
