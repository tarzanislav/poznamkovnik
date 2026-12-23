// SPDX-License-Identifier: MPL-2.0
//
// Cesta od prázdneho repozitára po druhé vydanie: skutočný skript `rozhodni` proti náhrade API GitHubu, krok za krokom ako
// v návode pre vlastníka (časti F až H). Podľa skúšky z poslednej kontroly (V1). Nič nenasadzuje a na GitHub nesiaha.
import { execFileSync, spawn } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, expect, it } from 'vitest'
import { VZORKY } from '../kontrola-vzoriek.mjs'
import { NASADENIE_WEBU } from '../nasadenie.mjs'

const SKRIPT = fileURLToPath(new URL('../nasadenie.mjs', import.meta.url))
const upratat = []
afterEach(() => upratat.splice(0).forEach((f) => f()))

const CHRANENE = { protection_rules: [{ type: 'required_reviewers', reviewers: [{}] }], deployment_branch_policy: { custom_branch_policies: true }, can_admins_bypass: false }

it('prvé nasadenie podľa návodu: najprv skúška, ostré len ručne, druhé už samo', async () => {
  const koren = mkdtempSync(join(tmpdir(), 'prve-'))
  upratat.push(() => rmSync(koren, { recursive: true, force: true }))
  const git = (...a) => execFileSync('git', ['-c', 'user.name=k', '-c', 'user.email=k@example.invalid', ...a], { cwd: koren, encoding: 'utf8' }).trim()
  const zapis = (cesta, text) => { mkdirSync(dirname(join(koren, cesta)), { recursive: true }); writeFileSync(join(koren, cesta), text) }
  const adresy = (podadresa) => zapis('adresy.json', JSON.stringify({ web: `https://poznamkovnik-app.${podadresa}`, sync: `https://poznamkovnik-sync.${podadresa}` }))
  const verzia = (v) => { zapis('package.json', JSON.stringify({ version: v })); zapis(`${VZORKY}${v}/zaklad.json`, '{}') }
  /** Žiadosť zlúčená do main. */
  const zluc = (meno, praca) => { git('checkout', '-q', '-b', meno); praca(); git('add', '-A'); git('commit', '-q', '-m', meno); git('checkout', '-q', 'main'); git('merge', '-q', '--no-ff', meno, '-m', `Zlúčenie ${meno}`) }

  let prostredie
  let behy = []
  const api = createServer((p, o) => {
    const u = new URL(p.url, 'http://x')
    const von = (telo, stav = 200) => o.writeHead(stav, { 'content-type': 'application/json' }).end(JSON.stringify(telo))
    if (u.pathname.endsWith('/environments/release')) return prostredie ? von(prostredie) : von({}, 404)
    if (u.pathname.endsWith('/deployment-branch-policies')) return von({ branch_policies: [{ name: 'main', type: 'branch' }] })
    if (u.pathname.endsWith('/runs')) return von({ workflow_runs: u.searchParams.get('page') === '1' ? behy : [] })
    if (u.pathname.endsWith('/jobs')) return von({ jobs: [{ conclusion: 'success', steps: [{ name: NASADENIE_WEBU.krok, conclusion: 'success' }] }] })
    if (u.pathname.endsWith('/approvals')) return von([{ state: 'approved', environments: [{ name: 'release' }] }])
    von({}, 404)
  })
  await new Promise((ok) => api.listen(0, '127.0.0.1', ok))
  upratat.push(() => (api.closeAllConnections(), api.close()))
  /** Beh workflowu Nasadenie: `ziadane` = voľba pri Run workflow, bez nej je to zlúčenie do main. */
  const beh = async (ziadane) => {
    const [vystup, suhrn] = ['vystup', 'suhrn'].map((m) => join(koren, '.git', m))
    writeFileSync(vystup, '')
    writeFileSync(suhrn, '')
    const kod = await new Promise((ok) => spawn(process.execPath, [SKRIPT, 'rozhodni'], {
      cwd: koren, stdio: 'ignore',
      env: {
        PATH: process.env.PATH, GITHUB_API_URL: `http://127.0.0.1:${api.address().port}`, GITHUB_SERVER_URL: 'https://github.example', GITHUB_REPOSITORY: 'niekto/x', GITHUB_TOKEN: 't', GITHUB_RUN_ID: '999',
        GITHUB_EVENT_NAME: ziadane ? 'workflow_dispatch' : 'push', GITHUB_REF: 'refs/heads/main', ZIADANE: ziadane ?? '', GITHUB_OUTPUT: vystup, GITHUB_STEP_SUMMARY: suhrn,
      },
    }).on('close', ok))
    expect(kod).toBe(0)
    return { co: /co=(\w+)/.exec(readFileSync(vystup, 'utf8'))[1], suhrn: readFileSync(suhrn, 'utf8') }
  }

  git('init', '-q', '-b', 'main')
  zapis('README.md', 'x')
  git('add', '-A')
  git('commit', '-q', '-m', 'Základ')
  zluc('prva', () => { verzia('0.1.0'); adresy('podadresa.invalid') })
  expect(await beh()).toMatchObject({ co: 'nic', suhrn: expect.stringContaining('prostredie release ešte neexistuje') })
  prostredie = CHRANENE
  expect(await beh()).toMatchObject({ co: 'nic', suhrn: expect.stringContaining('Adresy služby ešte nie sú určené') })

  // F: skúšobný program, na ňom skúška zámku.
  expect(await beh('skuska')).toMatchObject({ co: 'skuska', suhrn: expect.stringContaining('neviem povedať') })

  // G: skutočné adresy. Zlúčenie samo nič nepripraví a povie, čo ďalej.
  zluc('adresy', () => adresy('slovo.workers.dev'))
  expect(await beh()).toMatchObject({ co: 'nic', suhrn: expect.stringContaining('Run workflow → vydanie') })
  expect(await beh('vydanie')).toMatchObject({ co: 'vydanie', suhrn: expect.stringContaining('neviem povedať') })

  // H: ďalšie vydanie sa po zlúčení pripraví samo a porovná sa s prvým.
  behy = [{ id: 5, head_sha: git('rev-parse', 'HEAD'), head_branch: 'main', event: 'workflow_dispatch', head_repository: { full_name: 'niekto/x' }, created_at: '2026-12-24T10:00:00Z' }]
  zluc('druha', () => { verzia('0.1.1'); zapis('app/src/main.ts', '// b') })
  const druhe = await beh()
  expect(druhe.co).toBe('vydanie')
  expect(druhe.suhrn).toContain('od poslednej schválenej verzie 0.1.0')
  expect(druhe.suhrn).toContain('[Porovnanie na GitHube](https://github.example/niekto/x/compare/')
}, 60_000)

it('časti, na ktoré ukazujú hlásenia skriptu a tento test, v návode naozaj sú', () => {
  const navod = readFileSync(new URL('../../docs/prevadzka/navod-vlastnik.md', import.meta.url), 'utf8')
  expect(navod).toMatch(/^## F\. Prvá skúška servera/m)
  expect(navod).toMatch(/^## G\. Prvé ostré vydanie/m)
  expect(navod).toMatch(/^## H\. Ako bude vyzerať bežné vydanie/m)
})
