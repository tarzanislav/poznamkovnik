// SPDX-License-Identifier: MPL-2.0
//
// Stavy povinných testov (docs/testy-jadra.md): `hotovy` musí mať prechádzajúci test s číslom v názve
// a nesmie sa oproti základnej vetve vrátiť na `caka` ani zmiznúť.
//
//   node scripts/kontrola-testov.mjs <výsledky vitest JSON> <testy-jadra.md> [testy-jadra.md základnej vetvy]
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

/** @returns {Map<string, 'caka' | 'hotovy'>} */
export function stavyTestov(dokument) {
  const von = new Map()
  for (const r of dokument.split('\n')) {
    const cislo = /^\| ([AEKSUPRVO]\d+) \|/.exec(r)?.[1]
    if (!cislo) continue
    const stav = /\| (\S*) \|\s*$/.exec(r)?.[1]
    if (stav !== 'caka' && stav !== 'hotovy') throw new Error(`${cislo}: neznámy stav „${stav}“`)
    if (von.has(cislo)) throw new Error(`${cislo}: v zozname je dvakrát`)
    von.set(cislo, stav)
  }
  if (von.size < 100) throw new Error('v zozname je podozrivo málo testov')
  return von
}

/** @returns {{ chyby: string[], sprava: string }} */
export function porovnajStavy(vysledky, teraz, zaklad) {
  const chyby = []
  const testy = vysledky.testResults.flatMap((s) => s.assertionResults.map((t) => ({ nazov: t.title, stav: t.status })))
  for (const t of testy) if (t.stav !== 'passed') chyby.push(`test „${t.nazov}“ neprešiel alebo je preskočený (${t.stav})`)

  const presli = new Set()
  for (const t of testy) {
    const m = /^([AEKSUPRVO]\d+)(?=\s)( \(server\))?/.exec(t.nazov)
    // Test len serverovej časti na stav `hotovy` nestačí.
    if (m && !m[2] && t.stav === 'passed') presli.add(m[1])
  }
  for (const [cislo, stav] of teraz) {
    if (stav === 'hotovy' && !presli.has(cislo)) chyby.push(`${cislo} má stav hotovy, ale prechádzajúci test s týmto číslom chýba`)
  }
  for (const [cislo, stav] of zaklad ?? []) {
    if (!teraz.has(cislo)) chyby.push(`${cislo} zmizol zo zoznamu povinných testov`)
    else if (stav === 'hotovy' && teraz.get(cislo) !== 'hotovy') chyby.push(`${cislo} sa vrátil zo stavu hotovy na caka`)
  }
  const hotove = [...teraz.values()].filter((s) => s === 'hotovy').length
  return { chyby, sprava: `Povinné testy: ${hotove} z ${teraz.size} hotových; spustených testov spolu ${testy.length}` }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [vysledky, dokument, zaklad] = process.argv.slice(2)
  const { chyby, sprava } = porovnajStavy(
    JSON.parse(readFileSync(vysledky, 'utf8')),
    stavyTestov(readFileSync(dokument, 'utf8')),
    zaklad && existsSync(zaklad) ? stavyTestov(readFileSync(zaklad, 'utf8')) : undefined,
  )
  for (const ch of chyby) console.error(`✗ ${ch}`)
  console.log(sprava)
  if (!zaklad || !existsSync(zaklad)) console.log('Základná vetva zoznam testov ešte nemá, porovnanie stavov sa preskočilo.')
  process.exit(chyby.length > 0 ? 1 : 0)
}
