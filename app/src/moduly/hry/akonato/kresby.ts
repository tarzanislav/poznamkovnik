// SPDX-License-Identifier: MPL-2.0
// Kresba ku každému kroku praktických rád; zoznam rád je v rady.ts.

import { F, sipka } from '../kroky/tvary'
import { KRESBY_DOM } from './dom'
import { KRESBY_VIAZANIA } from './kravata'
import { AMBULANCNY_TUHY, ambulancny, draciaSlucka, lana, lodny, OSMICKA, OSMICKA_TUHA, POLOVICA } from './lano'
import { KRESBY_LISTY } from './listy'
import { type Kroky, KRESBY_VECI } from './veci'

export * from './rady'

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
