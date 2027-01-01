// SPDX-License-Identifier: MPL-2.0
// Zoznam praktických rád: skupina, farba scény, maľovaný obrázok kartičky a kresba ku každému kroku. Texty sú v obsahu
// obj-akonato-<jazyk>.json v tom istom poradí. Id rady sa po vydaní nemení, je v zbierke „viem to“.

import { F, sipka } from '../kroky/tvary'
import { KRESBY_DOM } from './dom'
import { KRESBY_VIAZANIA } from './kravata'
import { AMBULANCNY_TUHY, ambulancny, draciaSlucka, lana, lodny, OSMICKA, OSMICKA_TUHA, POLOVICA } from './lano'
import { KRESBY_LISTY } from './listy'
import { type Kroky, KRESBY_VECI } from './veci'

const s = sipka
const C = F.cervena

const UZLY: Readonly<Record<string, Kroky>> = {
  osmicka: [
    () => [...lana([{ ...OSMICKA, po: 9 }]), ...s([[232, 168], [176, 196], [128, 192]], C, 5.5)],
    () => [...lana([{ ...OSMICKA, po: 12 }]), ...s([[130, 200], [70, 206], [34, 166], [40, 92]], C, 5.5)],
    () => [...lana([OSMICKA]), ...s([[108, 46], [160, 34], [196, 62], [206, 84]], C, 5.5)],
    () => [...lana([OSMICKA_TUHA], 17), ...s([[84, 190], [32, 190]], C, 6), ...s([[226, 190], [278, 190]], C, 6)],
  ],
  lodny: [
    () => [...lodny(1), ...s([[160, 196], [150, 120], [168, 46], [226, 44]], C, 5.5)],
    () => [...lodny(2), ...s([[262, 176], [206, 168], [96, 120]].map((x): [number, number] => [x[0]! - 4, x[1]! + 12]), C, 5.5)],
    () => [...lodny(3), ...s([[72, 64], [76, 164], [118, 180]], C, 5.5), ...s([[104, 176], [104, 60], [110, 26]], C, 5.5).slice(0, 0)],
    () => [...lodny(4), ...s([[82, 180], [122, 168]], C, 6), ...s([[250, 180], [210, 168]], C, 6)],
  ],
  dracia: [
    () => [...lana([draciaSlucka(13)], 13), ...s([[226, 150], [252, 92], [212, 46]], C, 5.5)],
    () => [...lana([draciaSlucka(20.7)], 13), ...s([[256, 196], [246, 140], [214, 92]].map((x): [number, number] => [x[0]! + 10, x[1]! - 6]), C, 5.5)],
    () => [...lana([draciaSlucka()], 13), ...s([[214, 74], [206, 12], [160, -4], [112, 14], [106, 60]], C, 5.5)],
  ],
  ambulancny: [
    () => [...lana(POLOVICA), ...s([[92, 176], [124, 118], [176, 116], [206, 84]], C, 5.5)],
    () => [...lana(ambulancny()), ...s([[282, 106], [272, 44], [212, 24], [166, 24]], C, 5.5)],
    () => [...lana(AMBULANCNY_TUHY, 20), ...s([[84, 200], [30, 200]], C, 6), ...s([[236, 200], [290, 200]], C, 6)],
  ],
}

export const KRESBY: Readonly<Record<string, Kroky>> = { ...KRESBY_VIAZANIA, ...KRESBY_VECI, ...KRESBY_DOM, ...KRESBY_LISTY, ...UZLY }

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
