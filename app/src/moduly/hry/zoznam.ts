// SPDX-License-Identifier: MPL-2.0
// Zoznam hier. Nová hra = priečinok <id>/Hra.svelte, jej texty v texty/hry a záznam tu. Čo tu nie je, to sa neukáže.
// Kód každej hry je samostatný súbor a stiahne sa, až keď ju niekto otvorí (zostavenie/zasuvka.ts).

import type { Hra, KategoriaHry, KomponentHry } from './rozhranie'

const hra = (m: { default: unknown }) => m.default as KomponentHry

export const HRY: readonly Hra[] = [
  { id: 'had', kategoria: 'klasika', odtien: 132, nahrada: 'symbol-lienka', nacitaj: () => import('./had/Hra.svelte').then(hra), obtaznosti: ['pokojna', 'stredna', 'rychla'], volby: [{ id: 'okraj', moznosti: ['plot', 'volny'], meniVysledok: true }], vysledok: 'body', nazivo: true },
  { id: 'sach', kategoria: 'klasika', odtien: 75, nahrada: 'symbol-sach', nacitaj: () => import('./sach/Hra.svelte').then(hra), obtaznosti: ['lahka', 'stredna', 'tazka'], volby: [{ id: 'farba', moznosti: ['biela', 'cierna'] }], hraci: [1, 2] },
  { id: 'pasians', kategoria: 'karty', odtien: 165, nahrada: 'symbol-srdce', nacitaj: () => import('./pasians/Hra.svelte').then(hra), volby: [{ id: 'tahanie', moznosti: ['jedna', 'tri'], meniVysledok: true }], vysledok: 'cas' },
  { id: 'pavuk', kategoria: 'karty', odtien: 290, nahrada: 'symbol-hviezda', nacitaj: () => import('./pavuk/Hra.svelte').then(hra), volby: [{ id: 'farby', moznosti: ['jedna', 'dve', 'styri'], meniVysledok: true }], vysledok: 'cas' },
  { id: 'volne', kategoria: 'karty', odtien: 235, nahrada: 'symbol-koruna', nacitaj: () => import('./volne/Hra.svelte').then(hra), vysledok: 'cas' },
]

export const najdiHru = (id: string | undefined): Hra | undefined => HRY.find((h) => h.id === id)
export const hryKategorie = (k: KategoriaHry): readonly Hra[] => HRY.filter((h) => h.kategoria === k)
