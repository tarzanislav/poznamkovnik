// SPDX-License-Identifier: MPL-2.0
// Obsah náučných aktivít a rád (docs/rozhodnutia/0031): päť jazykov rovnakého tvaru, zdroje, kvíz so správnou odpoveďou prvou.
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { pripravKviz } from '../src/moduly/hry/objavy/kviz'
import { cisteObjavy } from '../src/moduly/hry/objavy/zbierka.svelte'
import { nahodaZo } from '../src/moduly/hry/nahoda'
import { HRY } from '../src/moduly/hry/zoznam'
import { JAZYKY } from '../src/texty/jazyky'

const KDE = join(import.meta.dirname, '../../obsah/objavy')
const citaj = (meno: string): unknown => JSON.parse(readFileSync(join(KDE, meno), 'utf8'))
const aktivity = [...new Set(readdirSync(KDE).flatMap((s) => /^obj-([a-z]+)-(?:sk|cs|en|de|ru)\.json$/.exec(s)?.[1] ?? []))]

/** Cesty ku všetkým hodnotám; `id`, čísla a mená obrázkov musia byť v každom jazyku rovnaké. */
function tvar(x: unknown, cesta = ''): string[] {
  if (Array.isArray(x)) return x.flatMap((y, i) => tvar(y, `${cesta}[${i}]`))
  if (x && typeof x === 'object') return Object.entries(x).flatMap(([k, y]) => tvar(y, `${cesta}.${k}`))
  const pevne = typeof x !== 'string' || /\.(id|obrazok|druh|typ|kluc|farba)$/.test(cesta)
  return [pevne ? `${cesta}=${String(x)}` : cesta]
}
function slova(x: unknown): string[] {
  return typeof x === 'string' ? [x] : x && typeof x === 'object' ? Object.values(x).flatMap(slova) : []
}

describe('obsah náučných aktivít', () => {
  it('každá aktivita má päť jazykov rovnakého tvaru bez prázdnych textov', () => {
    for (const id of aktivity) {
      const sk = tvar(citaj(`obj-${id}-sk.json`))
      for (const j of JAZYKY) {
        const obsah = citaj(`obj-${id}-${j}.json`)
        expect(tvar(obsah), `${id} ${j}`).toEqual(sk)
        for (const s of slova(obsah)) expect(s.trim(), `${id} ${j}`).not.toBe('')
      }
    }
  })
  it('každá aktivita je v zozname a má zdroje s dňom overenia', () => {
    const zdroje = citaj('obj-zdroje.json') as Record<string, { nazov: string; kto: string; odkaz: string; overene: string }[]>
    for (const id of aktivity) {
      expect(HRY.some((h) => h.id === id), id).toBe(true)
      expect(zdroje[id]?.length ?? 0, id).toBeGreaterThan(0)
      for (const z of zdroje[id]!) {
        expect(z.odkaz, id).toMatch(/^https:\/\//)
        // „neoverene“ je len počas práce: taký zdroj aplikácia neukáže a pred vydaním musí mať deň (0031).
        expect(z.overene, id).toMatch(/^(20\d\d-\d\d-\d\d|neoverene)$/)
        expect(z.nazov && z.kto, id).toBeTruthy()
      }
    }
  })
  it('kvíz má na každú otázku aspoň tri rôzne odpovede a zamieša ich bez straty správnej', () => {
    for (const id of aktivity) {
      for (const j of JAZYKY) {
        const { kviz } = citaj(`obj-${id}-${j}.json`) as { kviz?: Parameters<typeof pripravKviz>[0] }
        if (!kviz) continue
        expect(new Set(kviz.map((o) => o.id)).size, id).toBe(kviz.length)
        for (const o of kviz) expect(new Set(o.moznosti).size, `${id} ${j} ${o.id}`).toBe(Math.max(3, o.moznosti.length))
        const p = pripravKviz(kviz, 5, nahodaZo(7))
        for (const o of p) expect(o.moznosti.filter((m) => m.spravna).map((m) => m.text)).toEqual([kviz.find((x) => x.id === o.id)!.moznosti[0]])
      }
    }
  })
  it('pokazená zbierka objavov sa vyčistí', () => {
    expect(cisteObjavy({ vtaky: ['a', 'a', 5], x: 'nie' })).toEqual({ vtaky: ['a'] })
    for (const zle of [null, [], 'x', 3]) expect(cisteObjavy(zle)).toEqual({})
  })
})
