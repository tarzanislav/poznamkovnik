// SPDX-License-Identifier: MPL-2.0
import { expect, it } from 'vitest'
import { pytajHned, vKruhu } from '../zostavenie/zasuvka'

it('kód a štýly sa pýtajú skôr než malé skripty na začiatku stránky, každý raz a s rovnakým crossorigin', () => {
  const html = `<head><script src="/vzhlad.js"></script>
    <script type="module" crossorigin src="/assets/index-a.js"></script>
    <link rel="modulepreload" crossorigin href="/assets/spolocne-b.js">
    <link rel="stylesheet" crossorigin href="/assets/index-c.css"></head>`
  expect(pytajHned(html).trim().split(/\s*\n\s*/)).toEqual([
    '<link rel="modulepreload" crossorigin href="/assets/index-a.js" />',
    '<link rel="modulepreload" crossorigin href="/assets/spolocne-b.js" />',
    '<link rel="preload" as="style" crossorigin href="/assets/index-c.css" />',
  ])
  // Keby Vite zmenil tvar stránky, zoznam by ostal prázdny a nikto by si to nevšimol; stráži to aj zostavenie.
  expect(pytajHned('<head></head>')).toBe('')
})

it('súbory, ktoré na seba čakajú dokola, zostavenie nepustí: aplikácia by sa otvorila len pri šťastnom poradí', () => {
  const importy = (v: Record<string, readonly string[]>) => new Map(Object.entries(v))
  expect(vKruhu(importy({ vstup: [], ucet: ['vstup'], jadro: ['ucet', 'vstup'], obrazovka: ['jadro', 'vstup'] }))).toEqual([])
  expect(vKruhu(importy({ vstup: [], jadro: ['cele', 'vstup'], napady: ['jadro'], cele: ['napady', 'vstup'], obrazovka: ['jadro'] }))).toEqual(['jadro', 'napady', 'cele'])
})
