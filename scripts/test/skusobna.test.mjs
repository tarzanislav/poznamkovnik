// SPDX-License-Identifier: MPL-2.0
// Workflow Skúšobňa musí púšťať každú časť skúšok v prehliadači práve raz; nová časť sa inak ticho nikdy nespustí.
import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'

const citaj = (cesta) => readFileSync(new URL(`../../${cesta}`, import.meta.url), 'utf8')

test('Skúšobňa na GitHube púšťa každú časť práve raz', () => {
  const napisane = ['skusky/skusky.py', 'skusky/aktualizacia.py'].flatMap((s) => [...citaj(s).matchAll(/^def skuska_(\w+)\(/gm)].map((m) => m[1]))
  const skupiny = /^ +casti: \[(.+)\]$/m.exec(citaj('.github/workflows/skusobna.yml'))?.[1] ?? ''
  const pustane = [...skupiny.matchAll(/'([^']+)'/g)].flatMap((m) => m[1].split(' '))
  expect(napisane.length).toBeGreaterThan(20)
  expect(pustane.toSorted()).toEqual(napisane.toSorted())
})
