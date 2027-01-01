// SPDX-License-Identifier: MPL-2.0
// Zoznam hier. Nová hra = priečinok <id>/Hra.svelte, jej texty v texty/hry a záznam tu. Čo tu nie je, to sa neukáže.
// Kód každej hry je samostatný súbor a stiahne sa, až keď ju niekto otvorí (zostavenie/zasuvka.ts).

import type { Hra, KategoriaHry, KomponentHry } from './rozhranie'

const hra = (m: { default: unknown }) => m.default as KomponentHry

export const HRY: readonly Hra[] = [
  { id: 'mandala', kategoria: 'tvorive', odtien: 300, nacitaj: () => import('./mandala/Hra.svelte').then(hra), samostatna: true },
  { id: 'omalovanky', kategoria: 'tvorive', odtien: 200, nacitaj: () => import('./omalovanky/Hra.svelte').then(hra), samostatna: true },
  { id: 'had', kategoria: 'klasika', odtien: 132, nacitaj: () => import('./had/Hra.svelte').then(hra), obtaznosti: ['pokojna', 'stredna', 'rychla'], volby: [{ id: 'okraj', moznosti: ['plot', 'volny'], meniVysledok: true }], vysledok: 'body', nazivo: true },
  { id: 'mahjong', kategoria: 'logika', odtien: 205, nacitaj: () => import('./mahjong/Hra.svelte').then(hra), volby: [{ id: 'stavba', moznosti: ['kvet', 'srdce', 'hrad', 'pyramida'], obrazky: { kvet: 'pochvala-dakujem', srdce: 'pochvala-srdiecka', hrad: 'symbol-dejepis', pyramida: 'symbol-kocky' }, meniVysledok: true }], vysledok: 'cas' },
  { id: 'sudoku', kategoria: 'logika', odtien: 258, nacitaj: () => import('./sudoku/Hra.svelte').then(hra), obtaznosti: ['deti', 'lahka', 'stredna', 'tazka', 'majster'], predvolena: 'lahka', vysledok: 'cas' },
  { id: 'ovocie', kategoria: 'logika', odtien: 102, nacitaj: () => import('./ovocie/Hra.svelte').then(hra), vysledok: 'body' },
  { id: 'krtko', kategoria: 'logika', odtien: 138, nacitaj: () => import('./krtko/Hra.svelte').then(hra), obtaznosti: ['mala', 'stredna', 'velka'], vysledok: 'cas' },
  { id: 'potrubie', kategoria: 'logika', odtien: 222, nacitaj: () => import('./potrubie/Hra.svelte').then(hra), obtaznosti: ['mala', 'stredna', 'velka'], vysledok: 'cas' },
  { id: 'pexeso', kategoria: 'pamat', odtien: 292, nacitaj: () => import('./pexeso/Hra.svelte').then(hra), obtaznosti: ['k12', 'k20', 'k30'], predvolena: 'k20', volby: [{ id: 'sada', moznosti: ['zvierata', 'jedla', 'symboly', 'skola'], obrazky: { zvierata: 'clen-liska', jedla: 'kresba-cast-sladke', symboly: 'symbol-raketa', skola: 'kresba-rozpocet-skola' } }], hraci: [1, 2, 3, 4], vysledok: 'tahy' },
  { id: 'slovo', kategoria: 'pamat', odtien: 150, nacitaj: () => import('./slovo/Hra.svelte').then(hra), vysledok: 'tahy' },
  { id: 'osemsmerovka', kategoria: 'pamat', odtien: 62, nacitaj: () => import('./osemsmerovka/Hra.svelte').then(hra), obtaznosti: ['mala', 'stredna', 'velka'], volby: [{ id: 'tema', moznosti: ['zvierata', 'kuchyna', 'priroda', 'skola', 'mesto', 'domov'], obrazky: { zvierata: 'kresba-rozpocet-zvierata', kuchyna: 'symbol-kuchyna', priroda: 'kresba-pozdrav-den', skola: 'kresba-rozpocet-skola', mesto: 'symbol-autobus', domov: 'kresba-rozpocet-byvanie' } }], vysledok: 'cas' },
  { id: 'sach', kategoria: 'klasika', odtien: 75, nacitaj: () => import('./sach/Hra.svelte').then(hra), obtaznosti: ['lahka', 'stredna', 'tazka'], volby: [{ id: 'farba', moznosti: ['biela', 'cierna'] }], hraci: [1, 2], lenSam: ['obtaznost', 'farba'] },
  { id: 'dama', kategoria: 'klasika', odtien: 45, nacitaj: () => import('./dama/Hra.svelte').then(hra), obtaznosti: ['lahka', 'stredna', 'tazka'], volby: [{ id: 'farba', moznosti: ['svetla', 'tmava'] }], hraci: [1, 2], lenSam: ['obtaznost', 'farba'] },
  { id: 'mlyn', kategoria: 'klasika', odtien: 28, nacitaj: () => import('./mlyn/Hra.svelte').then(hra), obtaznosti: ['lahka', 'stredna', 'tazka'], volby: [{ id: 'farba', moznosti: ['svetla', 'tmava'] }], hraci: [1, 2], lenSam: ['obtaznost', 'farba'] },
  { id: 'kocky', kategoria: 'klasika', odtien: 8, nacitaj: () => import('./kocky/Hra.svelte').then(hra), hraci: [1, 2, 3, 4], vysledok: 'body' },
  { id: 'go', kategoria: 'klasika', odtien: 200, nacitaj: () => import('./go/Hra.svelte').then(hra), obtaznosti: ['uvod', 'lahka', 'stredna', 'tazka'], volby: [{ id: 'doska', moznosti: ['m9', 'm13'] }, { id: 'farba', moznosti: ['cierna', 'biela'] }], hraci: [1, 2], lenSam: ['obtaznost', 'farba'] },
  { id: 'reversi', kategoria: 'klasika', odtien: 345, nacitaj: () => import('./reversi/Hra.svelte').then(hra), obtaznosti: ['lahka', 'stredna', 'tazka'], volby: [{ id: 'farba', moznosti: ['cierna', 'biela'] }], hraci: [1, 2], lenSam: ['obtaznost', 'farba'] },
  { id: 'piskvorky', kategoria: 'dvaja', odtien: 250, nacitaj: () => import('./piskvorky/Hra.svelte').then(hra), obtaznosti: ['lahka', 'stredna', 'tazka'], volby: [{ id: 'zacina', moznosti: ['ja', 'pocitac'] }, { id: 'velkost', moznosti: ['velka', 'mala'] }], hraci: [1, 2], lenSam: ['obtaznost', 'zacina'] },
  { id: 'styri', kategoria: 'dvaja', odtien: 90, nacitaj: () => import('./styri/Hra.svelte').then(hra), obtaznosti: ['lahka', 'stredna', 'tazka'], volby: [{ id: 'zacina', moznosti: ['ja', 'pocitac'] }], hraci: [1, 2], lenSam: ['obtaznost', 'zacina'] },
  { id: 'pasians', kategoria: 'karty', odtien: 165, nacitaj: () => import('./pasians/Hra.svelte').then(hra), volby: [{ id: 'tahanie', moznosti: ['jedna', 'tri'], meniVysledok: true }], vysledok: 'cas' },
  { id: 'pavuk', kategoria: 'karty', odtien: 290, nacitaj: () => import('./pavuk/Hra.svelte').then(hra), volby: [{ id: 'farby', moznosti: ['jedna', 'dve', 'styri'], meniVysledok: true }], vysledok: 'cas' },
  { id: 'volne', kategoria: 'karty', odtien: 235, nacitaj: () => import('./volne/Hra.svelte').then(hra), vysledok: 'cas' },
  { id: 'pyramida', kategoria: 'karty', odtien: 72, nacitaj: () => import('./pyramida/Hra.svelte').then(hra), vysledok: 'cas' },
  { id: 'prsi', kategoria: 'karty', odtien: 25, nacitaj: () => import('./prsi/Hra.svelte').then(hra), volby: [{ id: 'superi', moznosti: ['jeden', 'dvaja', 'traja'] }], hraci: [1] },
  { id: 'sedma', kategoria: 'karty', odtien: 60, nacitaj: () => import('./sedma/Hra.svelte').then(hra), volby: [{ id: 'superi', moznosti: ['jeden', 'pary'] }], hraci: [1] },
  { id: 'mestecko', kategoria: 'tvorive', odtien: 130, nacitaj: () => import('./mestecko/Hra.svelte').then(hra), samostatna: true },
  { id: 'vysivka', kategoria: 'tvorive', odtien: 350, nacitaj: () => import('./vysivka/Hra.svelte').then(hra), samostatna: true },
  { id: 'papier', kategoria: 'tvorive', odtien: 24, nacitaj: () => import('./papier/Hra.svelte').then(hra), samostatna: true },
  { id: 'izba', kategoria: 'tvorive', odtien: 165, nacitaj: () => import('./izba/Hra.svelte').then(hra), samostatna: true },
  { id: 'pohladnice', kategoria: 'tvorive', odtien: 15, nacitaj: () => import('./pohladnice/Hra.svelte').then(hra), samostatna: true },
  { id: 'hudba', kategoria: 'tvorive', odtien: 300, nacitaj: () => import('./hudba/Hra.svelte').then(hra), vopred: ['clen-medved', 'clen-sova'], volby: [{ id: 'nalada', moznosti: ['vesela', 'snova', 'vychodna'], obrazky: { vesela: 'symbol-duha', snova: 'pochvala-hviezdy', vychodna: 'kresba-pozdrav-noc' } }] },
  { id: 'zahradka', kategoria: 'staram', odtien: 118, nacitaj: () => import('./zahradka/Hra.svelte').then(hra), samostatna: true },
  { id: 'prvapomoc', kategoria: 'akonato', odtien: 20, nacitaj: () => import('./prvapomoc/Hra.svelte').then(hra), samostatna: true },
  { id: 'akonato', kategoria: 'akonato', odtien: 250, nacitaj: () => import('./akonato/Hra.svelte').then(hra), samostatna: true },
  { id: 'remeselnik', kategoria: 'objavuj', odtien: 42, nacitaj: () => import('./remeselnik/Hra.svelte').then(hra), samostatna: true },
  { id: 'vykopavky', kategoria: 'objavuj', odtien: 52, nacitaj: () => import('./vykopavky/Hra.svelte').then(hra), samostatna: true },
  { id: 'elektrina', kategoria: 'objavuj', odtien: 232, nacitaj: () => import('./elektrina/Hra.svelte').then(hra), vopred: [] },
  { id: 'hydraulika', kategoria: 'objavuj', odtien: 215, nacitaj: () => import('./hydraulika/Hra.svelte').then(hra), vopred: [] },
  { id: 'genetik', kategoria: 'objavuj', odtien: 318, nacitaj: () => import('./genetik/Hra.svelte').then(hra), samostatna: true },
  { id: 'meteorolog', kategoria: 'objavuj', odtien: 226, nacitaj: () => import('./meteorolog/Hra.svelte').then(hra), samostatna: true },
  { id: 'ornitolog', kategoria: 'objavuj', odtien: 96, nacitaj: () => import('./ornitolog/Hra.svelte').then(hra), samostatna: true },
  { id: 'astronom', kategoria: 'objavuj', odtien: 262, nacitaj: () => import('./astronom/Hra.svelte').then(hra), samostatna: true },
  { id: 'rastliny', kategoria: 'objavuj', odtien: 128, nacitaj: () => import('./rastliny/Hra.svelte').then(hra), samostatna: true },
  { id: 'robot', kategoria: 'objavuj', odtien: 190, nacitaj: () => import('./robot/Hra.svelte').then(hra), samostatna: true },
  { id: 'historik', kategoria: 'objavuj', odtien: 52, nacitaj: () => import('./historik/Hra.svelte').then(hra), samostatna: true },
  { id: 'dielna', kategoria: 'logika', odtien: 178, nacitaj: () => import('./dielna/Hra.svelte').then(hra) },
  { id: 'stavby', kategoria: 'tvorive', odtien: 72, nacitaj: () => import('./stavby/Hra.svelte').then(hra), vopred: [] },
]

export const najdiHru = (id: string | undefined): Hra | undefined => HRY.find((h) => h.id === id)
export const hryKategorie = (k: KategoriaHry): readonly Hra[] => HRY.filter((h) => h.kategoria === k)
