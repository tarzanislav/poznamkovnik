// SPDX-License-Identifier: MPL-2.0
//
// Vzorky dát vydaných verzií (test S7) sa nikdy nemenia ani nemažú: sú dôkazom, čo ľudia majú v zariadeniach.
//   node scripts/kontrola-vzoriek.mjs <repozitár> [základná vetva]
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

export const VZORKY = 'packages/jadro/test/zlate/vzorky/'
export const ODTLACKY = `${VZORKY}odtlacky.json`

/** Skutočné súbory vzoriek a ich odtlačky: `<verzia>/<súbor>` → SHA-256. */
export function odtlackyVzoriek(koren) {
  const kde = join(koren, VZORKY)
  if (!existsSync(kde)) return {}
  const subory = readdirSync(kde, { recursive: true, withFileTypes: true }).filter((s) => s.isFile()).map((s) => join(s.parentPath, s.name))
  return Object.fromEntries(
    subory.filter((s) => s !== join(koren, ODTLACKY)).map((s) => [s.slice(kde.length).replaceAll('\\', '/'), createHash('sha256').update(readFileSync(s)).digest('hex')]).sort(([a], [b]) => (a < b ? -1 : 1)),
  )
}

/** @returns {string[]} chyby */
export function skontrolujVzorky(koren, zaklad) {
  const chyby = []
  const su = odtlackyVzoriek(koren)
  const zapisane = existsSync(join(koren, ODTLACKY)) ? JSON.parse(readFileSync(join(koren, ODTLACKY), 'utf8')) : {}
  for (const s of new Set([...Object.keys(su), ...Object.keys(zapisane)])) {
    if (!/^\d+\.\d+\.\d+\/[\w-]+\.json$/.test(s)) chyby.push(`${s}: do priečinka vzoriek nepatrí`)
    if (su[s] !== zapisane[s]) chyby.push(`${s}: ${su[s] === undefined ? 'vzorka chýba' : 'obsah nesedí s odtlacky.json'}`)
  }
  // Odtlačky by sa dali zmeniť spolu so vzorkou, preto rozhoduje to, čo je už v základnej vetve.
  for (const [s, odtlacok] of Object.entries(zaklad ? odtlackyVzoriek(zaklad) : {})) {
    if (su[s] !== odtlacok) chyby.push(`${s}: vzorka vydanej verzie sa ${su[s] === undefined ? 'nesmie zmazať' : 'nesmie zmeniť'}`)
  }
  return chyby
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [koren = '.', zaklad] = process.argv.slice(2)
  const chyby = skontrolujVzorky(koren, zaklad)
  for (const ch of chyby) console.error(`✗ ${ch}`)
  if (chyby.length > 0) process.exit(1)
  console.log(`✓ Vzorky vydaných verzií: ${Object.keys(odtlackyVzoriek(koren)).length} súborov nezmenených`)
}
