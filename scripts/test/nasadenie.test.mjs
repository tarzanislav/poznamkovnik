// SPDX-License-Identifier: MPL-2.0
import { spustiSkusobnyServer } from '../../server/test/skusobny.ts'
import { describe, expect, it } from 'vitest'
import { createServer } from 'node:http'
import { chybaProstredia, overServer, pockajNaAdresu, rozhodni, zvysilaSa } from '../nasadenie.mjs'

const adresy = { _poznamka: 'x', web: 'https://app.priklad.app' }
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
    // Prvé ostré vydanie sa samo nepripraví, ani keď sú adresy hotové už v prvej žiadosti (posledná kontrola, V1).
    for (const novaVerzia of ['0.1.0', '0.2.0']) expect(rozhodni({ ...zaklad, novaVerzia, prve: true })).toMatchObject({ co: 'nic', dovod: expect.stringContaining('Run workflow → vydanie') })
    expect(rozhodni({ ...zaklad, novaVerzia: '0.1.0' }).dovod).not.toContain('Run workflow')
    const rucne = { ...zaklad, udalost: 'workflow_dispatch', novaVerzia: '0.1.0' }
    expect(rozhodni({ ...rucne, ziadane: 'vydanie', prve: true }).co).toBe('vydanie')
    expect(rozhodni({ ...rucne, ziadane: 'vydanie' }).co).toBe('vydanie')
    expect(rozhodni({ ...rucne, ziadane: 'skuska', adresy: { web: 'https://x.invalid' } }).co).toBe('skuska')
    expect(rozhodni({ ...rucne, ziadane: 'ine' }).co).toBe('nic')
  })
  it('overenie nasadeného servera prejde na skutočnom Workeri a zlyhá, keď odpovedá niečo iné', async () => {
    const server = await spustiSkusobnyServer()
    try {
      expect(await overServer(server.url, 'https://tauri.localhost', 'miestna', 1)).toMatch(/^protokol 1 až 1/)
      // Predošlá verzia odpovedá rovnako, len z iného commitu (posledná kontrola, V3).
      await expect(overServer(server.url, 'https://tauri.localhost', 'c'.repeat(40), 1)).rejects.toThrow('ešte nebeží nová verzia servera')
      await expect(overServer(server.url, 'https://iny.example', 'miestna', 1)).rejects.toThrow('403')
    } finally {
      await server.zastav()
    }
    await expect(overServer(server.url, 'https://tauri.localhost', 'miestna', 1)).rejects.toThrow()
  })
  it('server, ku ktorému niekto pridal cookie alebo hlásenie návštev, neprejde a ďalej sa nenasadzuje', async () => {
    const server = createServer((_, o) => o.writeHead(426, { nel: '{}' }).end())
    await new Promise((ok) => server.listen(0, '127.0.0.1', ok))
    await expect(overServer(`http://127.0.0.1:${server.address().port}`, 'https://x.example', 'a', 1)).rejects.toThrow('hlavička nel')
    server.close()
  })
  it('na novú adresu sa čaká, kým neodpovie čokoľvek; keď neodpovie nikdy, povie, čo pozrieť', async () => {
    const server = createServer((_, o) => o.writeHead(503).end())
    await new Promise((ok) => server.listen(0, '127.0.0.1', ok))
    const { port } = server.address()
    await new Promise((ok) => server.close(ok))
    const adresa = `http://127.0.0.1:${port}`
    await expect(pockajNaAdresu(adresa, { najviac: 60, odstup: 20 })).rejects.toThrow('ECONNREFUSED')
    const caka = pockajNaAdresu(adresa, { najviac: 10_000, odstup: 20 })
    await new Promise((ok) => setTimeout(ok, 60))
    await new Promise((ok) => server.listen(port, '127.0.0.1', ok))
    await caka
    server.close()
  })
})
