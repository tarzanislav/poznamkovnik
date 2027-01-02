// SPDX-License-Identifier: MPL-2.0
// Zoznam praktických rád: skupina, farba scény a maľovaný obrázok kartičky. Texty sú v obsahu obj-akonato-<jazyk>.json v tom istom
// poradí. Id rady sa po vydaní nemení: je v zbierke „viem to“ a v adrese, na ktorú ukazuje kartička na nástenke.

export type Skupina = 'obliekanie' | 'oblecenie' | 'domacnost' | 'cesty' | 'praca'
export interface Rada {
  readonly id: string
  readonly skupina: Skupina
  readonly odtien: number
  /** `hra-rada-<obrazok>.webp` na kartičke. Keď čo i len jedna rada obrázok nemá, kartičky ukážu kresbu kroku `titul`. */
  readonly obrazok: string
  /** O koľko stupňov sa otočí farba obrázka, aby sa rady o tej istej veci nelíšili len názvom. */
  readonly farba?: number
  /** Krok, ktorý je na kartičke; bez neho posledný. */
  readonly titul?: number
  /** Viaže sa to na sebe: kresba je ako v zrkadle a dá sa otočiť. */
  readonly naSebe?: true
  /** Krok, pri ktorom sa čaká, a koľko minút. */
  readonly caka?: readonly [number, number]
}
export const RADY: readonly Rada[] = [
  { id: 'kravata', skupina: 'obliekanie', odtien: 250, obrazok: 'kravata', naSebe: true },
  { id: 'windsor', skupina: 'obliekanie', odtien: 15, obrazok: 'kravata', farba: 140, titul: 4, naSebe: true },
  { id: 'motylik', skupina: 'obliekanie', odtien: 15, obrazok: 'motylik', naSebe: true },
  { id: 'satka-pariz', skupina: 'obliekanie', odtien: 195, obrazok: 'satka', naSebe: true },
  { id: 'satka-dookola', skupina: 'obliekanie', odtien: 300, obrazok: 'satka', farba: 110, naSebe: true },
  { id: 'satka-uzol', skupina: 'obliekanie', odtien: 350, obrazok: 'satka', farba: 165, naSebe: true },
  { id: 'vreckovka', skupina: 'obliekanie', odtien: 230, obrazok: 'vreckovka' },
  { id: 'gombik', skupina: 'oblecenie', odtien: 262, obrazok: 'gombik', titul: 3 },
  { id: 'tricko', skupina: 'oblecenie', odtien: 185, obrazok: 'skladanie' },
  { id: 'kosela', skupina: 'oblecenie', odtien: 255, obrazok: 'zehlenie', titul: 4 },
  { id: 'znacky', skupina: 'oblecenie', odtien: 275, obrazok: 'pranie', titul: 0 },
  { id: 'flaky', skupina: 'oblecenie', odtien: 320, obrazok: 'flaky', titul: 2 },
  { id: 'dierka', skupina: 'oblecenie', odtien: 140, obrazok: 'dierka' },
  { id: 'topanky', skupina: 'oblecenie', odtien: 65, obrazok: 'topanky', caka: [4, 10] },
  { id: 'stol', skupina: 'domacnost', odtien: 80, obrazok: 'stol' },
  { id: 'obrusok', skupina: 'domacnost', odtien: 45, obrazok: 'obrusok' },
  { id: 'darcek', skupina: 'domacnost', odtien: 25, obrazok: 'darcek' },
  { id: 'kanvica', skupina: 'domacnost', odtien: 220, obrazok: 'kanvica', titul: 2, caka: [3, 20] },
  { id: 'odpad', skupina: 'domacnost', odtien: 145, obrazok: 'triedenie', titul: 1 },
  { id: 'okna', skupina: 'domacnost', odtien: 215, obrazok: 'okna', titul: 3 },
  { id: 'kufor', skupina: 'cesty', odtien: 60, obrazok: 'kufor', titul: 2 },
  { id: 'osmicka', skupina: 'cesty', odtien: 95, obrazok: 'uzly' },
  { id: 'lodny', skupina: 'cesty', odtien: 235, obrazok: 'uzly', farba: 180 },
  { id: 'dracia', skupina: 'cesty', odtien: 130, obrazok: 'uzly', farba: 80 },
  { id: 'ambulancny', skupina: 'cesty', odtien: 20, obrazok: 'uzly', farba: -35 },
  { id: 'balik', skupina: 'cesty', odtien: 75, obrazok: 'balik' },
  { id: 'adresa', skupina: 'cesty', odtien: 250, obrazok: 'adresa', titul: 4 },
  { id: 'pohovor', skupina: 'praca', odtien: 265, obrazok: 'pohovor', titul: 0 },
  { id: 'ziadost', skupina: 'praca', odtien: 175, obrazok: 'ziadost', titul: 5 },
]
/** Bez dĺžňov a bez skrytých rozdeľovníkov, ktoré majú dlhé slová v názvoch. */
const bezZnamienok = (x: string): string => x.normalize('NFD').replace(/[\p{M}\u00AD]/gu, '').toLowerCase()
/** Hľadá vo všetkých zadaných textoch bez ohľadu na dĺžne a veľkosť písmen; musí sedieť každé slovo. */
export function najde(hladane: string, ...texty: readonly string[]): boolean {
  const kde = bezZnamienok(texty.join(' '))
  return bezZnamienok(hladane).split(/\s+/).every((x) => kde.includes(x))
}
