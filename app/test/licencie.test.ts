// SPDX-License-Identifier: MPL-2.0
import { describe, expect, it } from 'vitest'
import { chybajuceLicencie, licencie } from '../zostavenie/zasuvka'

describe('licencie použitých balíkov', () => {
  it('neuvedený balík zostavenie nájde, aj cez cestu pnpm a Windows', () => {
    expect(chybajuceLicencie(['/a/node_modules/.pnpm/svelte@5/node_modules/svelte/src/x.js', '/a/app/src/main.ts'])).toEqual([])
    expect(chybajuceLicencie(['/a/node_modules/.pnpm/cudzi@1/node_modules/@kto/cudzi/x.js', 'C:\\p\\node_modules\\iny\\y.js'])).toEqual(['@kto/cudzi', 'iny'])
  })
  it('každý balík má v zozname celé znenie', () => {
    const casti = licencie().split(/\n\n─+\n\n/)
    expect(casti.length).toBeGreaterThan(20)
    for (const c of casti.slice(1)) expect(c.length, c.split('\n')[0]).toBeGreaterThan(600)
    expect(casti.find((c) => c.startsWith('@tauri-apps/api'))).toContain('Tauri Apps Contributors')
  })
})
