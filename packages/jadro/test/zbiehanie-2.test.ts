// SPDX-License-Identifier: MPL-2.0
//
// Náhodné zbiehanie s druhým semienkom, popri prvom zo `zbiehanie.test.ts`. Kto si semienka vyberie sám, má ich všetky tam.

import { test } from 'vitest'

const { env } = (globalThis as unknown as { process: { env: Record<string, string | undefined> } }).process
if (env['SEMIENKO'] === undefined && env['SEMIENOK'] === undefined) {
  env['SEMIENKO'] = '2'
  await import('./zbiehanie.test')
} else test.skip('semienka sú v zbiehanie.test.ts')
