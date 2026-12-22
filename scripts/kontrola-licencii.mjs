// SPDX-License-Identifier: MPL-2.0
//
// Licencie nainštalovaných balíkov: `pnpm licenses list --json | node scripts/kontrola-licencii.mjs`
import { fileURLToPath } from 'node:url'

const POVOLENE = new Set(['MIT', 'Apache-2.0', 'BSD-2-Clause', 'BSD-3-Clause', 'ISC', 'OFL-1.1', 'MPL-2.0', '0BSD'])
/** Len nástroje na vývoj, do vydania nejdú (súčasti miestneho simulátora Cloudflare). */
const VYNIMKY = { 'LGPL-3.0-or-later': /^@img\/sharp-libvips-/, 'CC0-1.0': /^@speed-highlight\/core$/ }

/** @param {Record<string, { name: string }[]>} zoznam */
export function zleLicencie(zoznam) {
  const zle = []
  for (const [licencia, baliky] of Object.entries(zoznam)) {
    // Pri voľbe „A OR B“ stačí jedna povolená; „A AND B“ musí mať povolené obe.
    const dobra = licencia.replace(/[()]/g, '').split(' OR ').some((c) => c.split(' AND ').every((l) => POVOLENE.has(l.trim())))
    for (const b of baliky) if (!dobra && !VYNIMKY[licencia]?.test(b.name)) zle.push(`${b.name}: ${licencia}`)
  }
  return zle
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  let vstup = ''
  for await (const cast of process.stdin) vstup += cast
  const zoznam = JSON.parse(vstup)
  const zle = zleLicencie(zoznam)
  for (const z of zle) console.error(`✗ ${z}`)
  if (zle.length > 0) process.exit(1)
  console.log(`✓ Licencie: ${Object.values(zoznam).flat().length} balíkov v poriadku`)
}
