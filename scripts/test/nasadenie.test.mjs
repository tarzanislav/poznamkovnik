// SPDX-License-Identifier: MPL-2.0
import { spustiSkusobnyServer } from '../../server/test/skusobny.ts'
import { describe, expect, it } from 'vitest'
import { chybaProstredia, overServer, rozhodni, zvysilaSa } from '../nasadenie.mjs'

const adresy = { _poznamka: 'x', web: 'https://poznamkovnik-app.meno.workers.dev' }
const dobre = {
  protection_rules: [{ type: 'required_reviewers', reviewers: [{}] }, { type: 'branch_policy' }],
  deployment_branch_policy: { protected_branches: false, custom_branch_policies: true }, can_admins_bypass: false,
}
const main = [{ name: 'main', type: 'branch' }]
const zaklad = { udalost: 'push', vetva: 'refs/heads/main', staraVerzia: '0.1.0', novaVerzia: '0.2.0', adresy }

describe('nasadenie', () => {
  it('zvýšenie verzie', () => {
    expect([['0.1.0', '0.1.1'], ['0.9.0', '0.10.0'], ['0.9.9', '1.0.0']].map(([a, b]) => zvysilaSa(a, b))).toEqual([true, true, true])
    expect([['0.1.0', '0.1.0'], ['0.2.0', '0.1.9'], ['0.1.0', 'x'], [undefined, '1.0.0'], ['0.1.0', '0.2.0-a']].some(([a, b]) => zvysilaSa(a, b))).toBe(false)
  })
  it('bez chráneného prostredia release sa nenasadí nič', () => {
    expect(chybaProstredia(dobre, main)).toBeUndefined()
    const zle = [
      [undefined, undefined],
      [{ ...dobre, protection_rules: [] }, main],
      [{ ...dobre, protection_rules: [{ type: 'required_reviewers', reviewers: [] }] }, main],
      [{ ...dobre, deployment_branch_policy: null }, main],
      [{ ...dobre, deployment_branch_policy: { protected_branches: true, custom_branch_policies: false } }, main],
      [dobre, []],
      [dobre, [...main, { name: '*', type: 'branch' }]],
      [dobre, [{ name: 'main', type: 'tag' }]],
      [{ ...dobre, can_admins_bypass: true }, main],
    ]
    for (const [p, v] of zle) {
      const chyba = chybaProstredia(p, v)
      expect(chyba, JSON.stringify(p)).toBeTruthy()
      expect(chybaProstredia(p, v, 'release-android')).toContain('release-android')
      expect(rozhodni({ ...zaklad, chyba }).co).toBe('nic')
      expect(rozhodni({ ...zaklad, udalost: 'workflow_dispatch', ziadane: 'skuska', chyba }).co).toBe('nic')
    }
  })
  it('nasadzuje len z main, len vyššiu verziu a len so skutočnými adresami', () => {
    expect(rozhodni(zaklad).co).toBe('vydanie')
    expect(rozhodni({ ...zaklad, vetva: 'refs/heads/vyvoj' }).co).toBe('nic')
    expect(rozhodni({ ...zaklad, novaVerzia: '0.1.0' }).co).toBe('nic')
    expect(rozhodni({ ...zaklad, udalost: 'schedule' }).co).toBe('nic')
    expect(rozhodni({ ...zaklad, maVzorku: false })).toMatchObject({ co: 'nic', dovod: expect.stringContaining('nova-vzorka') })
    expect(rozhodni({ ...zaklad, adresy: { web: 'https://x.podadresa.invalid' } }).co).toBe('nic')
    const rucne = { ...zaklad, udalost: 'workflow_dispatch', novaVerzia: '0.1.0' }
    expect(rozhodni({ ...rucne, ziadane: 'vydanie' }).co).toBe('vydanie')
    expect(rozhodni({ ...rucne, ziadane: 'skuska', adresy: { web: 'https://x.invalid' } }).co).toBe('skuska')
    expect(rozhodni({ ...rucne, ziadane: 'ine' }).co).toBe('nic')
  })
  it('overenie nasadeného servera prejde na skutočnom Workeri a zlyhá, keď odpovedá niečo iné', async () => {
    const server = await spustiSkusobnyServer()
    try {
      expect(await overServer(server.url, 'https://tauri.localhost', 1)).toMatch(/^protokol 1 až 1/)
      await expect(overServer(server.url, 'https://iny.example', 1)).rejects.toThrow('403')
    } finally {
      await server.zastav()
    }
    await expect(overServer(server.url, 'https://tauri.localhost', 1)).rejects.toThrow()
  })
})
