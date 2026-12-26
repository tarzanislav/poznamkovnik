// SPDX-License-Identifier: MPL-2.0
// Zoznamy licencií súčastí APK a aplikácie pre Windows musia patriť k terajším závislostiam (src-tauri/nastroje/licencie.py).
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const citaj = (c) => readFileSync(new URL(`../../src-tauri/${c}`, import.meta.url), 'utf8').replaceAll('\r\n', '\n')

describe.each([
  ['android', ['Cargo.lock', 'gen/android/app/build.gradle.kts'], [/AndroidX/]],
  ['windows', ['Cargo.lock'], [/^NSIS /m, /^webview2-com \d/m, /^tray-icon \d/m]],
])('licencie súčastí: %s', (system, zdroje, svoje) => {
  const text = citaj(`licencie-${system}.txt`)
  it('zoznam je z terajších závislostí', () => {
    const h = createHash('sha256')
    for (const c of zdroje) h.update(citaj(c))
    expect(text.split('\n')[0], 'spustite python3 src-tauri/nastroje/licencie.py').toBe(`Odtlačok závislostí: ${h.digest('hex')}`)
  })
  it('sú v ňom Tauri aj súčasti systému a znenie Apache-2.0', () => {
    for (const t of [/^tauri \d/m, /^wry \d/m, ...svoje, /TERMS AND CONDITIONS FOR USE, REPRODUCTION, AND DISTRIBUTION/]) expect(text).toMatch(t)
  })
  it('pri každej súčasti s MPL-2.0 je, kde je jej zdrojový kód', () => {
    const mpl = text.split('\n').filter((r) => /^\S+ \d\S* \([^)]*MPL/.test(r))
    expect(mpl.length).toBeGreaterThan(0)
    for (const r of mpl) expect(r).toContain('zdrojový kód: https://')
  })
})
