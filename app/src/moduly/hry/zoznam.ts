// SPDX-License-Identifier: MPL-2.0
// Zoznam hier. Nová hra = priečinok <id>/Hra.svelte, jej texty v texty/hry a záznam tu. Čo tu nie je, to sa neukáže.
// Kód každej hry je samostatný súbor a stiahne sa, až keď ju niekto otvorí (zostavenie/zasuvka.ts).

import type { Hra, KategoriaHry, KomponentHry } from './rozhranie'

const hra = (m: { default: unknown }) => m.default as KomponentHry

export const HRY: readonly Hra[] = [
  { id: 'had', kategoria: 'klasika', odtien: 132, nahrada: 'symbol-lienka', nacitaj: () => import('./had/Hra.svelte').then(hra), obtaznosti: ['pokojna', 'stredna', 'rychla'], volby: [{ id: 'okraj', moznosti: ['plot', 'volny'], meniVysledok: true }], vysledok: 'body', nazivo: true },
  { id: 'mahjong', kategoria: 'logika', odtien: 205, nahrada: 'symbol-kocky', nacitaj: () => import('./mahjong/Hra.svelte').then(hra), volby: [{ id: 'stavba', moznosti: ['kvet', 'srdce', 'hrad', 'pyramida'], obrazky: { kvet: 'pochvala-dakujem', srdce: 'pochvala-srdiecka', hrad: 'symbol-dejepis', pyramida: 'symbol-kocky' }, meniVysledok: true }], vysledok: 'cas' },
  { id: 'sudoku', kategoria: 'logika', odtien: 258, nahrada: 'symbol-matematika', nacitaj: () => import('./sudoku/Hra.svelte').then(hra), obtaznosti: ['deti', 'lahka', 'stredna', 'tazka', 'majster'], predvolena: 'lahka', vysledok: 'cas' },
  { id: 'pexeso', kategoria: 'pamat', odtien: 292, nahrada: 'symbol-mozog', nacitaj: () => import('./pexeso/Hra.svelte').then(hra), obtaznosti: ['k12', 'k20', 'k30'], predvolena: 'k20', volby: [{ id: 'sada', moznosti: ['zvierata', 'jedla', 'symboly', 'skola'], obrazky: { zvierata: 'clen-liska', jedla: 'kresba-cast-sladke', symboly: 'symbol-raketa', skola: 'kresba-rozpocet-skola' } }], hraci: [1, 2, 3, 4], vysledok: 'tahy' },
  { id: 'dielna', kategoria: 'logika', odtien: 178, nahrada: 'symbol-kocky', nacitaj: () => import('./dielna/Hra.svelte').then(hra) },
]

export const najdiHru = (id: string | undefined): Hra | undefined => HRY.find((h) => h.id === id)
export const hryKategorie = (k: KategoriaHry): readonly Hra[] => HRY.filter((h) => h.kategoria === k)
