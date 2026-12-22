// SPDX-License-Identifier: MPL-2.0
// Stránka s návodmi (obsah/stranka) je čisté HTML bez zostavovania. Test stráži adresy, odkazy a zákaz skriptov.
import { describe, expect, it } from 'vitest'
import adresy from '../../adresy.json'
import hlavicky from '../../obsah/stranka/_headers?raw'

const subory = import.meta.glob<string>('../../obsah/stranka/**/*.html', { query: '?raw', import: 'default', eager: true })
const stranky = new Map(Object.entries(subory).map(([k, v]) => [k.replace('../../obsah/stranka', ''), v]))
const POVOLENE = [`${adresy.web}/`, 'https://github.com/tarzanislav/poznamkovnik']

describe('stránka s návodmi', () => {
  it('má všetky strany v oboch jazykoch', () => {
    expect([...stranky.keys()].sort()).toEqual(['/cs/index.html', '/cs/navody.html', '/cs/soukromi.html', '/index.html', '/navody.html', '/sukromie.html'])
  })
  it.each([...stranky])('%s: bez skriptov, štýlov v kóde a cudzích zdrojov', (_cesta, html) => {
    expect(html).not.toMatch(/<script|<style|\sstyle=|\son\w+=|<iframe|<form/i)
    for (const [, zdroj] of html.matchAll(/(?:src|href)="(https?:[^"]*)"/g)) {
      // Adresa aplikácie sa mení len v adresy.json; keď sa zmení, tento test povie, kde ju upraviť.
      expect(POVOLENE.some((p) => zdroj!.startsWith(p)), zdroj).toBe(true)
    }
  })
  it('odkazy medzi stranami a kotvy existujú', () => {
    for (const [cesta, html] of stranky) {
      for (const [, odkaz = ''] of html.matchAll(/<a [^>]*href="(\/[^"]*)"/g)) {
        const [strana = '', kotva] = odkaz.split('#')
        const ciel = stranky.get(strana.endsWith('/') ? `${strana}index.html` : strana)
        expect(ciel, `${cesta} → ${odkaz}`).toBeDefined()
        if (kotva) expect(ciel, `${cesta} → ${odkaz}`).toContain(`id="${kotva}"`)
      }
    }
  })
  it('zákaz skriptov platí aj v hlavičkách', () => {
    expect(hlavicky).toContain("default-src 'none'")
    expect(hlavicky).not.toContain('script-src')
  })
  it('zásady súkromia povedia aj to nepríjemné', () => {
    for (const cesta of ['/sukromie.html', '/cs/soukromi.html']) {
      const text = stranky.get(cesta)!
      for (const slovo of ['Cloudflare', '(IP)', '30 dn']) expect(text).toContain(slovo)
    }
  })
})
