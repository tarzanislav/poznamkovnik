// SPDX-License-Identifier: MPL-2.0
//
// Pri každom vydaní uloží vzorku dát tejto verzie (test S7). Každá ďalšia verzia ju potom musí vedieť otvoriť.
//   node scripts/nova-vzorka.mjs      verziu berie z package.json; trvá asi pol minúty
//
// Vzorku verzie, ktorá už je vo vetve main, nikdy neprepíše. Pred vydaním ju smie vyrobiť znova.
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ODTLACKY, odtlackyVzoriek, VZORKY } from './kontrola-vzoriek.mjs'

const koren = fileURLToPath(new URL('..', import.meta.url))
const { version } = JSON.parse(readFileSync(join(koren, 'package.json'), 'utf8'))
const kde = join(koren, VZORKY, version)

if (existsSync(kde)) {
  let vydana = true
  try {
    vydana = execFileSync('git', ['-C', koren, 'ls-tree', '--name-only', 'origin/main', `${VZORKY}${version}/`], { encoding: 'utf8' }).trim() !== ''
  } catch {
    // Bez vetvy main sa nedá vedieť, či je verzia vydaná; vtedy sa neprepisuje.
  }
  if (vydana) {
    console.error(`Vzorka ${version} už je vo vetve main a nemení sa. Pri novom vydaní najprv zvýšte číslo verzie.`)
    process.exit(1)
  }
  rmSync(kde, { recursive: true })
}
const { status } = spawnSync('pnpm', ['exec', 'vitest', 'run', '--project', 'jadro', 'packages/jadro/test/zlate/zlate.test.ts', '-t', 'S7'], {
  cwd: koren, stdio: 'inherit', env: { ...process.env, NOVA_VZORKA: version },
})
if (status !== 0 || !existsSync(kde)) {
  rmSync(kde, { recursive: true, force: true })
  console.error('Vzorka sa nevyrobila.')
  process.exit(1)
}
writeFileSync(join(koren, ODTLACKY), `${JSON.stringify(odtlackyVzoriek(koren), null, 2)}\n`)
console.log(`✓ ${VZORKY}${version}/ je pripravená, pridajte ju do žiadosti o vydanie.`)
