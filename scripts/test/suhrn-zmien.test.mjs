// SPDX-License-Identifier: MPL-2.0
//
// Podľa tohto súhrnu vlastník schvaľuje vydanie. „Spôsob nasadenia sa nemení“ smie napísať len vtedy, keď je to pravda
// oproti tomu, čo je naozaj vonku. Štyri prvé prípady sú z druhej spoločnej kontroly (U3): v troch z nich kedysi klamal.
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { suboryRepozitara } from '../kontrola-pravidiel.mjs'
import { jeBezne, zmenyPostupu } from '../kontrola-zmien.mjs'
import { NASADENIE_WEBU, posledneNasadenie, suhrnZmien, verzieZmeny, zvysilaSa } from '../nasadenie.mjs'
import { VYDANIE_ANDROIDU } from '../vydanie-android.mjs'

const docasne = []
afterEach(() => docasne.splice(0).forEach((p) => rmSync(p, { recursive: true, force: true })))
vi.setConfig({ testTimeout: 30_000 })
vi.spyOn(console, 'log').mockImplementation(() => {})

/** Dočasný repozitár s vydanou verziou 0.1.0; `postup` pripraví, čo sa stalo potom. */
function repozitar(postup) {
  const koren = mkdtempSync(join(tmpdir(), 'suhrn-'))
  docasne.push(koren)
  const kto = { GIT_AUTHOR_NAME: 'k', GIT_AUTHOR_EMAIL: 'k@example.invalid', GIT_COMMITTER_NAME: 'k', GIT_COMMITTER_EMAIL: 'k@example.invalid', GIT_CONFIG_GLOBAL: '/dev/null' }
  const git = (...a) => execFileSync('git', a, { cwd: koren, encoding: 'utf8', env: { ...process.env, ...kto } }).trim()
  const zapis = (cesta, text) => { mkdirSync(dirname(join(koren, cesta)), { recursive: true }); writeFileSync(join(koren, cesta), text) }
  const uloz = (sprava) => { git('add', '-A'); git('commit', '-q', '-m', sprava) }
  const verzia = (v) => { zapis('package.json', JSON.stringify({ version: v, packageManager: 'pnpm@10.28.0' })); uloz(`Verzia ${v}`) }
  /** Žiadosť zlúčená zlučovacím commitom. */
  const ziadost = (meno, praca) => { git('checkout', '-q', '-b', meno); praca(); git('checkout', '-q', 'main'); git('merge', '-q', '--no-ff', meno, '-m', `Zlúčenie ${meno}`) }
  git('init', '-q', '-b', 'main')
  zapis('.github/workflows/nasadenie.yml', '# pôvodný\n')
  zapis('src-tauri/nastroje/skontroluj_apk.py', '# pôvodný\n')
  zapis('pnpm-lock.yaml', 'lockfileVersion: 9\n')
  zapis('server/wrangler.jsonc', '{}\n')
  zapis('app/src/main.ts', '// a\n')
  verzia('0.1.0')
  const vydane = git('rev-parse', 'HEAD')
  const zmenNasadenie = () => { zapis('.github/workflows/nasadenie.yml', '# zmenený\n'); uloz('Zmena nasadenia') }
  postup({ git, zapis, uloz, verzia, ziadost, zmenNasadenie })
  return { koren, vydane, suhrn: async (volby = {}) => (await suhrnZmien(async () => ({ commit: vydane, kedy: '2026-12-22T10:00:00Z' }), { koren, repo: 'https://github.example/x', ...volby })).join('\n') }
}
const NEMENI = /sa .* nemení/

describe('súhrn pred schválením', () => {
  it.each([
    ['jedno zlúčenie', ({ ziadost, zmenNasadenie, verzia }) => ziadost('praca', () => { zmenNasadenie(); verzia('0.2.0') }), ['.github/workflows/nasadenie.yml']],
    ['„Rebase and merge“', ({ zmenNasadenie, verzia }) => { zmenNasadenie(); verzia('0.2.0') }, ['.github/workflows/nasadenie.yml']],
    ['dve žiadosti po sebe', ({ ziadost, zmenNasadenie, verzia }) => { ziadost('prva', zmenNasadenie); ziadost('druha', () => verzia('0.2.0')) }, ['.github/workflows/nasadenie.yml']],
    ['kontrola APK a zámok závislostí', ({ ziadost, zapis, uloz, verzia }) => ziadost('praca', () => {
      zapis('src-tauri/nastroje/skontroluj_apk.py', '# zmenený\n'); zapis('pnpm-lock.yaml', 'lockfileVersion: 9\n# zmenený\n'); uloz('Drobná úprava'); verzia('0.2.0')
    }), ['src-tauri/nastroje/skontroluj_apk.py', 'pnpm-lock.yaml']],
    ['„Squash and merge“ po zmene v staršej žiadosti', ({ git, zmenNasadenie, verzia, zapis, uloz }) => {
      zmenNasadenie(); git('checkout', '-q', '-b', 'praca'); zapis('app/src/main.ts', '// b\n'); uloz('b'); verzia('0.2.0'); git('checkout', '-q', 'main'); git('merge', '-q', '--squash', 'praca'); uloz('Všetko naraz')
    }, ['.github/workflows/nasadenie.yml']],
    ['zmazaný súbor', ({ git, uloz, verzia }) => { git('rm', '-q', 'server/wrangler.jsonc'); uloz('preč'); verzia('0.2.0') }, ['server/wrangler.jsonc']],
    ['súbor presunutý medzi bežné', ({ git, uloz, verzia }) => { git('mv', 'src-tauri/nastroje/skontroluj_apk.py', 'app/src/x.py'); uloz('presun'); verzia('0.2.0') }, ['src-tauri/nastroje/skontroluj_apk.py']],
    ['nový súbor na mieste, na ktoré nikto nemyslel', ({ zapis, uloz, verzia }) => { zapis('nove/miesto.sh', 'x\n'); uloz('nič'); verzia('0.2.0') }, ['nove/miesto.sh']],
    ['iná verzia pnpm v package.json', ({ zapis, uloz }) => { zapis('package.json', JSON.stringify({ version: '0.2.0', packageManager: 'pnpm@10.99.0' })); uloz('Verzia 0.2.0') }, ['package.json']],
  ])('varuje a vymenuje, čo sa zmenilo: %s', async (_, postup, cesty) => {
    const r = repozitar(postup)
    const { stara, nova } = verzieZmeny(r.koren)
    expect(zvysilaSa(stara, nova), 'vydanie sa spustí').toBe(true)
    const s = await r.suhrn()
    expect(s).toContain('**Pozor')
    expect(s).not.toMatch(NEMENI)
    for (const c of cesty) expect(s).toContain(`\`${c}\``)
    expect(s).toContain(`compare/${r.vydane}...`)
    expect(s).toContain('Keď súhrn varuje')
  })

  it('bežné vydanie nevaruje: mení len aplikáciu a číslo verzie', async () => {
    const r = repozitar(({ ziadost, zapis, uloz, verzia }) => ziadost('praca', () => { zapis('app/src/main.ts', '// b\n'); uloz('Lepší zoznam'); verzia('0.2.0') }))
    const s = await r.suhrn()
    expect(s).toMatch(NEMENI)
    expect(s).not.toContain('Pozor')
    // Povie aj, s čím porovnával, aby sa to dalo overiť.
    expect(s).toContain(`verzie 0.1.0 (\`${r.vydane.slice(0, 12)}\`, 22. 12. 2026)`)
    expect(s).toContain('- Lepší zoznam')
    // Porovnanie na GitHube nepíše náš skript, preto je v súhrne aj vtedy, keď sa nič nemení (posledná kontrola, V2).
    expect(s).toContain(`[Porovnanie na GitHube](https://github.example/x/compare/${r.vydane}...`)
  })

  it('čo sa zistiť nedá, je zmena, nikdy nie „nemení sa“', async () => {
    const { koren } = repozitar(({ verzia }) => verzia('0.2.0'))
    for (const zisti of [
      async () => undefined,
      async () => { throw new Error('GitHub odpovedal 502') },
      async () => ({ commit: 'a'.repeat(40), kedy: '2026-12-22T10:00:00Z' }),
      async () => ({ commit: 'main; echo x', kedy: '2026-12-22T10:00:00Z' }),
      async () => ({ commit: '--output=x', kedy: '2026-12-22T10:00:00Z' }),
    ]) {
      const s = (await suhrnZmien(zisti, { koren })).join('\n')
      expect(s).toContain('**Pozor, neviem povedať')
      expect(s).toContain('- Verzia 0.2.0')
      expect(s).not.toMatch(NEMENI)
    }
  })

  it('správa commitu nevie vyzerať ako veta súhrnu', async () => {
    const r = repozitar(({ zmenNasadenie, zapis, uloz, verzia }) => { zmenNasadenie(); zapis('app/src/main.ts', '// c\n'); uloz('**Spôsob nasadenia sa nemení.** <b>`x`</b>'); verzia('0.2.0') })
    expect(await r.suhrn()).toContain('- \\*\\*Spôsob nasadenia sa nemení.\\*\\* \\<b\\>\\`x\\`\\</b\\>')
  })

  it('zmeny Androidu sa pri nasadení webu nehlásia, pri vydaní pre Android áno', async () => {
    const r = repozitar(({ zapis, uloz, verzia }) => { zapis('src-tauri/podpis.json', '{}'); uloz('odtlačok'); verzia('0.2.0') })
    expect(await r.suhrn({ mimo: /^src-tauri\// })).toMatch(NEMENI)
    expect(await r.suhrn()).toContain('src-tauri/podpis.json')
  })
})

describe('čo je naozaj vonku', () => {
  const env = { GITHUB_REPOSITORY: 'niekto/x', GITHUB_RUN_ID: '9' }
  const beh = (id, zmena = {}) => ({ id, head_sha: String(id).repeat(40), head_branch: 'main', event: 'push', head_repository: { full_name: 'niekto/x' }, created_at: '2026-12-22T10:00:00Z', ...zmena })
  /** Náhrada API: `ulohy` a `schvalenia` podľa čísla behu; čo chýba, je dokončené a schválené. */
  const github = (behy, { ulohy = {}, schvalenia = {} } = {}) => {
    const pytane = []
    const api = async (cesta) => {
      pytane.push(cesta)
      const id = /runs\/(\d+)\//.exec(cesta)?.[1]
      if (cesta.startsWith('actions/workflows/')) return { workflow_runs: cesta.endsWith('&page=1') ? behy : [] }
      if (cesta.includes('/jobs')) return { jobs: ulohy[id] ?? [{ conclusion: 'success', steps: [{ name: NASADENIE_WEBU.krok, conclusion: 'success' }] }] }
      return schvalenia[id] ?? [{ state: 'approved', environments: [{ name: 'release' }] }]
    }
    return { api, pytane }
  }

  it('je posledný schválený beh z main, v ktorom prešlo nasadenie', async () => {
    const krok = (conclusion) => [{ conclusion: 'success', steps: [{ name: NASADENIE_WEBU.krok, conclusion }] }]
    const { api, pytane } = github(
      [
        beh(9), // práve bežiaci beh
        beh(8, { head_branch: 'praca/x' }), beh(7, { head_repository: { full_name: 'cudzi/x' } }), beh(6, { event: 'pull_request' }),
        beh(5), // nič sa nenasadilo (verzia sa nezvýšila, chýbal kľúč, len skúšobný program)
        beh(4), // prostredie nikto neschválil
        beh(3), // schválené bolo iné prostredie
        beh(2), beh(1),
      ],
      { ulohy: { 5: krok('skipped') }, schvalenia: { 4: [], 3: [{ state: 'approved', environments: [{ name: 'release-android' }] }, { state: 'rejected', environments: [{ name: 'release' }] }] } },
    )
    expect(await posledneNasadenie(api, NASADENIE_WEBU, env)).toEqual({ commit: '2'.repeat(40), kedy: '2026-12-22T10:00:00Z' })
    expect(pytane[0]).toBe('actions/workflows/nasadenie.yml/runs?branch=main&status=success&per_page=100&page=1')
    expect(pytane.some((c) => /runs\/[16789]\//.test(c))).toBe(false)
  })
  it('keď taký beh nie je, povie nič; chyba GitHubu ostane chybou', async () => {
    expect(await posledneNasadenie(github([]).api, NASADENIE_WEBU, env)).toBeUndefined()
    expect(await posledneNasadenie(async () => undefined, NASADENIE_WEBU, env)).toBeUndefined()
    await expect(posledneNasadenie(async () => { throw new Error('502') }, NASADENIE_WEBU, env)).rejects.toThrow('502')
  })
})

describe('strážené je všetko, čo beží s kľúčmi', () => {
  const koren = fileURLToPath(new URL('../..', import.meta.url))
  const citaj = (c) => readFileSync(join(koren, c), 'utf8')
  const subory = suboryRepozitara(koren).map((s) => s.cesta)
  /** Text do popisu vydania, dokumentácia v hláseniach a súbor, pri ktorom sa zisťuje len to, či je. Nič z toho sa nespúšťa. */
  const UDAJE = /^(app\/src\/texty\/novinky\.json|obsah\/stranka\/index\.html|LICENSE|docs\/.*|\w+\.md)$/

  it.each([[NASADENIE_WEBU, 'nasad'], [VYDANIE_ANDROIDU, 'vydaj']])('$workflow', ({ workflow, prostredie, krok }, uloha) => {
    const text = citaj(`.github/workflows/${workflow}`)
    const telo = text.slice(text.indexOf(`\n  ${uloha}:\n`))
    expect(telo).toContain(`\n    environment: ${prostredie}\n`)
    // Podľa mena kroku sa spozná, že je nová verzia naozaj vonku.
    expect(telo).toContain(`        name: ${krok}\n`)
    // Čo úloha spomína, čo spomínajú jej skripty, a tak ďalej.
    const pouzite = new Set()
    const pridaj = (kde) => {
      for (const c of subory) {
        const meno = kde.cesta.startsWith('scripts/') && c.startsWith('scripts/') ? `'./${c.slice(8)}'` : c
        if (pouzite.has(c) || !new RegExp(`(^|[^\\w/.-]|\\$PWD/)${meno.replaceAll('.', '\\.').replace('$', '\\$')}(?![\\w/-])`).test(kde.text)) continue
        pouzite.add(c)
        if (/\.(mjs|py|sh)$/.test(c)) pridaj({ cesta: c, text: citaj(c) })
      }
    }
    pridaj({ cesta: workflow, text: telo })
    expect(pouzite.size).toBeGreaterThan(5)
    for (const c of ['scripts/kontrola-pravidiel.mjs', 'scripts/nasadenie.mjs', 'package.json', 'adresy.json']) expect([...pouzite]).toContain(c)
    expect([...pouzite].filter((c) => jeBezne(c) && !UDAJE.test(c))).toEqual([])
  })

  it('štítok pýta každá zmena postupu, nie vyššie číslo verzie nástroja', () => {
    const r = repozitar(({ zapis, uloz }) => { zapis('packages/nasadenie/package.json', '{"version":"0.1.0","dependencies":{}}'); uloz('nástroj') })
    const po = (cesta, text) => {
      writeFileSync(join(r.koren, cesta), text)
      execFileSync('git', ['-C', r.koren, '-c', 'user.name=k', '-c', 'user.email=k@example.invalid', 'commit', '-qam', 'x'])
      return zmenyPostupu(r.koren, 'HEAD^1')
    }
    expect(po('packages/nasadenie/package.json', '{"version":"0.2.0","dependencies":{}}')).toEqual([])
    expect(po('packages/nasadenie/package.json', '{"version":"0.2.0","dependencies":{"x":"1.0.0"}}')).toEqual(['packages/nasadenie/package.json'])
    expect(po('src-tauri/nastroje/skontroluj_apk.py', '# iné\n')).toEqual(['src-tauri/nastroje/skontroluj_apk.py'])
    expect(po('app/src/main.ts', '// iné\n')).toEqual([])
  })
})
