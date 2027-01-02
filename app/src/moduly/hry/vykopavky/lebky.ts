// SPDX-License-Identifier: MPL-2.0
// Lebky človeka a jeho príbuzných zboku, hlavou doprava, v rovnakej mierke (200 × 200): veľkosť mozgovne, nadočnicové
// oblúky, vysunutá tvár a brada sú to, čím sa naozaj líšia.

import type { IdCloveka } from './data'
import { type B, hladka, prechod } from './kresba'
import { objem } from './zvierata'

interface Lebka {
  readonly hlava: readonly B[]
  readonly sanka: readonly B[]
  readonly ocnica: readonly B[]
  readonly nos: readonly B[]
  /** Čiara horných zubov. */
  readonly zuby: readonly [B, B]
  /** Jarmový oblúk. */
  readonly oblucok: readonly B[]
}
const LEBKY: Readonly<Record<IdCloveka, Lebka>> = {
  sapiens: {
    hlava: [[152, 88], [153, 66], [140, 38], [110, 19], [72, 18], [38, 36], [22, 68], [26, 100], [46, 122], [70, 130], [86, 124], [104, 128], [118, 142], [136, 149], [155, 148], [158, 136], [153, 122], [160, 112], [157, 100]],
    sanka: [[88, 122], [98, 118], [108, 130], [118, 148], [138, 154], [156, 152], [160, 162], [165, 174], [158, 184], [138, 184], [114, 176], [98, 162], [90, 142]],
    ocnica: [[130, 82], [146, 84], [150, 96], [142, 106], [128, 102], [124, 92]],
    nos: [[151, 110], [157, 116], [154, 128], [147, 126], [146, 117]],
    zuby: [[120, 145], [155, 151]],
    oblucok: [[88, 112], [108, 110], [126, 112]],
  },
  neandertalec: {
    hlava: [[163, 88], [166, 76], [158, 66], [142, 50], [110, 36], [70, 36], [34, 52], [10, 80], [12, 102], [36, 118], [62, 130], [82, 126], [102, 130], [122, 146], [144, 153], [170, 152], [176, 140], [170, 124], [174, 110], [168, 98]],
    sanka: [[84, 124], [96, 120], [106, 132], [120, 152], [146, 158], [170, 156], [171, 166], [162, 180], [138, 185], [112, 178], [94, 162], [86, 142]],
    ocnica: [[138, 82], [156, 84], [160, 98], [150, 109], [134, 104], [130, 92]],
    nos: [[163, 108], [172, 116], [169, 131], [158, 130], [155, 117]],
    zuby: [[122, 149], [170, 155]],
    oblucok: [[84, 114], [108, 112], [132, 114]],
  },
  erectus: {
    hlava: [[166, 90], [170, 78], [160, 70], [146, 68], [124, 52], [90, 46], [54, 54], [26, 76], [16, 96], [34, 114], [60, 128], [80, 124], [100, 130], [120, 146], [146, 154], [174, 154], [180, 142], [172, 124], [170, 108]],
    sanka: [[82, 124], [94, 120], [104, 132], [120, 152], [150, 159], [174, 158], [172, 170], [158, 183], [132, 186], [108, 178], [92, 162], [84, 142]],
    ocnica: [[140, 84], [158, 86], [162, 98], [152, 108], [137, 103], [132, 93]],
    nos: [[162, 110], [170, 118], [168, 132], [158, 131], [154, 119]],
    zuby: [[120, 149], [174, 157]],
    oblucok: [[80, 114], [106, 112], [132, 114]],
  },
  habilis: {
    hlava: [[158, 92], [160, 80], [150, 72], [128, 54], [98, 48], [66, 56], [44, 78], [40, 102], [54, 120], [74, 130], [90, 126], [106, 132], [122, 148], [148, 157], [174, 156], [178, 145], [168, 126], [162, 108]],
    sanka: [[90, 126], [100, 122], [110, 134], [124, 154], [150, 161], [174, 160], [171, 172], [156, 183], [132, 186], [112, 178], [98, 164], [91, 144]],
    ocnica: [[134, 84], [150, 87], [153, 99], [144, 108], [130, 103], [127, 93]],
    nos: [[157, 112], [165, 121], [163, 134], [153, 132], [149, 120]],
    zuby: [[122, 151], [174, 159]],
    oblucok: [[88, 116], [110, 113], [130, 115]],
  },
  afarensis: {
    hlava: [[150, 92], [152, 80], [142, 72], [120, 58], [94, 54], [68, 64], [52, 84], [48, 106], [60, 122], [80, 132], [94, 128], [108, 136], [124, 152], [152, 163], [182, 161], [187, 150], [172, 128], [158, 108]],
    sanka: [[92, 126], [104, 122], [114, 136], [126, 158], [154, 167], [182, 165], [178, 178], [160, 190], [132, 191], [110, 182], [98, 166], [92, 146]],
    ocnica: [[126, 86], [142, 88], [146, 100], [137, 109], [123, 104], [119, 95]],
    nos: [[153, 116], [162, 125], [160, 137], [150, 135], [146, 123]],
    zuby: [[126, 156], [182, 164]],
    oblucok: [[88, 118], [108, 113], [126, 114]],
  },
}
export function lebka(id: IdCloveka, u: string): string {
  const l = LEBKY[id]
  const [a, b] = l.zuby
  const zub = (i: number, hore: boolean) => {
    const t = i / 8
    const [x, y] = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
    return `<rect x="${(x - 2.6).toFixed(1)}" y="${(hore ? y - 2 : y + 4.5).toFixed(1)}" width="5" height="${i > 5 ? 8 : 6.5}" rx="1.800" fill="#fffaf0" stroke="#a98a5c" stroke-width="0.700"/>`
  }
  const rada = (hore: boolean) => Array.from({ length: 9 }, (_, i) => zub(i, hore)).join('')
  return (
    prechod(`${u}-l`, [[0, '#fff6df'], [0.5, '#e6cb9c'], [1, '#a98355']]) +
    objem(hladka(l.sanka, true), `${u}-s`, `url(#${u}-l)`, '', '#2a180a', 1, 0.5) + rada(false) + rada(true) +
    objem(hladka(l.hlava, true), `${u}-h`, `url(#${u}-l)`, `<path d="${hladka([[72, 60], [96, 54], [118, 68], [120, 96]])}" fill="none" stroke="#8a6a42" stroke-width="2" opacity="0.4"/>`, '#2a180a', 1, 0.6) +
    `<path d="${hladka(l.ocnica, true)}" fill="#3c2616"/><path d="${hladka(l.nos, true)}" fill="#3c2616"/><path d="${hladka(l.oblucok)}" fill="none" stroke="#3c2616" stroke-width="9" stroke-linecap="round" opacity="0.28" transform="translate(0 5)"/><path d="${hladka(l.oblucok)}" fill="none" stroke="#dcbf8e" stroke-width="7" stroke-linecap="round"/><path d="${hladka(l.oblucok)}" fill="none" stroke="#fff3d6" stroke-width="2" stroke-linecap="round" opacity="0.7" transform="translate(-1 -2)"/>`
  )
}
/** Ohnisko: kamene dookola, drevo a plamene. */
export const ohnisko = (u: string): string =>
  `<radialGradient id="${u}-o"><stop offset="0" stop-color="#ffcf6a" stop-opacity="0.9"/><stop offset="0.5" stop-color="#ff8a34" stop-opacity="0.35"/><stop offset="1" stop-color="#ff8a34" stop-opacity="0"/></radialGradient><circle cx="100" cy="112" r="96" fill="url(#${u}-o)"/>` +
  `<path d="M52 158L142 138L146 148L58 170Z" fill="#6a4226"/><path d="M148 160L60 136L56 146L142 172Z" fill="#82532f"/>` +
  `<g class="plamen"><path d="M100 30C112 62 142 78 138 116C136 142 118 152 100 152C80 152 64 140 64 116C64 94 82 86 84 62C92 70 98 62 100 30Z" fill="#f2702a"/><path d="M102 66C110 88 126 96 124 120C122 138 112 148 100 148C86 148 76 138 77 120C78 106 90 100 92 86C98 90 102 82 102 66Z" fill="#ffae34"/><path d="M101 100C106 112 113 116 112 128C111 140 106 146 100 146C93 146 88 139 89 129C90 120 98 114 101 100Z" fill="#ffe88a"/></g>` +
  [[40, 164, 17], [66, 176, 18], [100, 180, 19], [134, 176, 18], [160, 164, 17]].map(([x, y, r]) => `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r! * 0.68}" fill="#6f665c"/><ellipse cx="${x! - 3}" cy="${y! - 3}" rx="${r! * 0.74}" ry="${r! * 0.44}" fill="#a89c8c"/>`).join('')
