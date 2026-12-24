// SPDX-License-Identifier: MPL-2.0
// Stránka s návodmi (obsah/stranka) je čisté HTML bez zostavovania. Test stráži adresy, odkazy a zákaz skriptov.
import { describe, expect, it } from 'vitest'
import adresy from '../../adresy.json'
import { cs } from '../src/texty/cs'
import { de } from '../src/texty/de'
import { en } from '../src/texty/en'
import { JAZYKY, MENA_JAZYKOV } from '../src/texty/jazyky'
import { nezlom } from '../src/texty/medzery'
import { ru } from '../src/texty/ru'
import { sk } from '../src/texty/sk'
import hlavicky from '../../obsah/stranka/_headers?raw'

const subory = import.meta.glob<string>('../../obsah/stranka/**/*.html', { query: '?raw', import: 'default', eager: true })
/** Nezlomiteľné medzery stráži vlastný test; ostatné porovnávajú obyčajný text. */
const stranky = new Map(Object.entries(subory).map(([k, v]) => [k.replace('../../obsah/stranka', ''), v.replaceAll('&nbsp;', ' ')]))
/** Úvod, návody, súkromie; stĺpce v poradí JAZYKY. */
const STRANY: readonly (readonly string[])[] = [
  ['/index.html', '/cs/index.html', '/en/index.html', '/de/index.html', '/ru/index.html'],
  ['/navody.html', '/cs/navody.html', '/en/guides.html', '/de/anleitungen.html', '/ru/instrukcii.html'],
  ['/sukromie.html', '/cs/soukromi.html', '/en/privacy.html', '/de/datenschutz.html', '/ru/konfidencialnost.html'],
]
const POVOLENE = [`${adresy.web}/`, 'https://github.com/tarzanislav/poznamkovnik']

describe('stránka s návodmi', () => {
  it('má všetky strany v každom jazyku a každá odkazuje na všetky svoje preklady', () => {
    expect([...stranky.keys()].sort()).toEqual([...STRANY.flat()].sort())
    for (const strana of STRANY) {
      for (const [i, cesta] of strana.entries()) {
        const html = stranky.get(cesta)!
        const adresa = (c: string) => c.replace(/index\.html$/, '')
        expect(html, cesta).toContain(`<html lang="${JAZYKY[i]}">`)
        for (const [k, preklad] of strana.entries()) {
          const j = JAZYKY[k]!
          expect(html, `${cesta} → ${j}`).toContain(`<li><a href="${adresa(preklad)}" lang="${j}" hreflang="${j}"${i === k ? ' aria-current="true"' : ''}>${MENA_JAZYKOV[j]}</a></li>`)
          expect(html.includes(`<link rel="alternate" hreflang="${j}" href="${adresa(preklad)}" />`), `${cesta} → ${j}`).toBe(i !== k)
        }
      }
    }
  })
  it('preklad má rovnakú stavbu ako slovenská strana: nič nechýba a nič nepribudlo', () => {
    const stavba = (html: string) => [...html.slice(html.indexOf('<main>')).matchAll(/<(h[1-6]|p|li|ol|ul|section|a)\b(?:[^>]*\sid="([^"]+)")?/g)].map((m) => m[1] + (m[2] ?? '')).join(' ')
    for (const [sk, ...preklady] of STRANY) for (const p of preklady) expect(stavba(stranky.get(p)!), p).toBe(stavba(stranky.get(sk!)!))
  })
  it('návody menujú tlačidlá tak, ako sa volajú v aplikácii', () => {
    for (const [i, t] of [sk, cs, en, de, ru].entries()) {
      const html = stranky.get(STRANY[1]![i]!)!
      for (const m of [t.moduly.rodina, t.rodina.zalozit, t.rodina.pridatClena, t.start.uzMam, t.pripojenie.clen, t.pripojenie.moje, t.rodina.pridatZariadenie, t.nastavenia.export, t.editor.doRodiny, t.editor.doDospelych, t.pripojenie.pripojInam, t.pripojenie.nasnimat, t.pripojenie.spolocne, t.rodina.pridatSpolocne, t.rodina.kodUkazat, t.rodina.kodNovy, t.odkazy.nadpis, t.odkazy.odoslat, t.odkazy.moje, t.editor.odfotit, t.editor.fotka]) expect(html, m).toContain(m)
    }
  })
  it('riadok sa nekončí jednopísmenovou predložkou ani číslom bez jednotky', () => {
    for (const [cesta, html] of Object.entries(subory)) {
      const jazyk = JAZYKY.find((j) => html.includes(`<html lang="${j}">`))!
      for (const [, text = ''] of html.slice(html.indexOf('<main>'), html.indexOf('</main>')).matchAll(/>([^<]+)/g)) {
        const cisty = text.replace(/\s+/g, ' ').replaceAll('&nbsp;', '\u00a0')
        expect(cisty, cesta).toBe(nezlom(cisty, jazyk))
      }
    }
  })
  it.each([...stranky])('%s: bez skriptov, štýlov v kóde a cudzích zdrojov', (_cesta, html) => {
    // Prvá inštalácia má viesť na konkrétne schválené vydanie, nie na to, čo je práve posledné (android-bez-google-play.md §7).
    expect(html).not.toContain('releases/latest')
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
    const dni = ['30 dn', '30 dn', '30 days', '30 Tage', '30 дней']
    for (const [i, cesta] of STRANY[2]!.entries()) for (const slovo of ['Cloudflare', '(IP)', dni[i]!, dni[i]!.replace('30', '90'), [sk, cs, en, de, ru][i]!.odkazy.nadpis]) expect(stranky.get(cesta), cesta).toContain(slovo)
  })
})
