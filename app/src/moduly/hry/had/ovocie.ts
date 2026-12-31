// SPDX-License-Identifier: MPL-2.0
// Ovocie a hviezda nakreslené vo vektoroch, kým neprídu maľované hra-<meno>.webp.

import { nacitajObrazok, obrazokHry } from '../obrazky'
import { OVOCIE, type Ovocie } from './logika'

const list = '<path d="M50 26c4-12 17-17 30-14-3 13-16 20-30 14z" fill="url(#l)"/><path d="M52 25c8-3 15-6 24-11" stroke="#3b7d2c" stroke-width="1.6" fill="none" opacity=".6"/>'
const stopka = (d: string) => `<path d="${d}" stroke="#6f4520" stroke-width="5" stroke-linecap="round" fill="none"/><path d="${d}" stroke="#a87542" stroke-width="1.8" stroke-linecap="round" fill="none"/>`
const svetlo = (d: string, o = 0.6) => `<path d="${d}" stroke="#fff" stroke-width="6" stroke-linecap="round" fill="none" opacity="${o}"/>`
const gula = (x: number, y: number, r: number, f = 'a') => `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#${f})"/><ellipse cx="${x - r * 0.34}" cy="${y - r * 0.4}" rx="${r * 0.26}" ry="${r * 0.17}" fill="#fff" opacity=".62" transform="rotate(-32 ${x - r * 0.34} ${y - r * 0.4})"/>`

/** Farby: svetlá, hlavná, tieň. */
const KRESBY: Readonly<Record<Ovocie | 'hviezda', readonly [string, string, string, string]>> = {
  jablko: ['#ff9f86', '#e53a3c', '#9d1530', `<path d="M50 34C40 22 14 26 14 54c0 22 17 38 27 38 5 0 5-2 9-2s4 2 9 2c10 0 27-16 27-38 0-28-26-32-36-20z" fill="url(#a)"/>${stopka('M50 36c0-9 2-15 8-21')}${list}${svetlo('M24 52c0-9 4-14 11-16')}`],
  ceresne: ['#ff8a8f', '#d21f3c', '#7d0c2c', `${stopka('M31 62C36 38 46 22 60 13')}${stopka('M69 66C70 46 68 28 60 13')}<path d="M60 14c10-9 23-8 31 0-9 9-23 9-31 0z" fill="url(#l)"/>${gula(30, 72, 20)}${gula(70, 75, 20)}`],
  hruska: ['#f6f29a', '#cbd64a', '#7c9a28', `<path d="M50 24c-11 0-15 10-17 21-3 13-17 16-17 31 0 13 14 18 34 18s34-5 34-18c0-15-14-18-17-31-2-11-6-21-17-21z" fill="url(#a)"/><ellipse cx="66" cy="72" rx="15" ry="16" fill="#f3a052" opacity=".28"/>${stopka('M50 26c0-8 1-12 5-17')}<g transform="translate(2 -3)">${list}</g>${svetlo('M29 72c1-7 5-11 9-15')}`],
  hrozno: ['#c7a3f5', '#7e4bc4', '#432079', `${stopka('M50 30c0-9 1-14 4-20')}<g transform="translate(-1 -1)">${list}</g>${[[28, 40], [50, 38], [72, 40], [39, 56], [61, 56], [28, 58], [72, 58], [50, 72], [37, 74], [63, 74], [50, 88]].map(([x, y]) => gula(x!, y!, 13.5)).join('')}`],
  jahoda: ['#ff9b8d', '#e8344a', '#9c1236', `<path d="M50 30c17-8 36 0 34 19-2 20-22 44-34 45-12-1-32-25-34-45-2-19 17-27 34-19z" fill="url(#a)"/>${[[34, 46], [50, 44], [66, 46], [42, 58], [58, 58], [34, 62], [66, 62], [50, 71], [43, 79], [58, 79]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="2.1" ry="3.3" fill="#ffe08a"/>`).join('')}<path d="M50 34C42 38 32 38 24 32c8-4 14-6 20-5-4-5-5-9-4-14 6 2 9 5 11 9 3-4 7-7 12-8 0 5-2 9-5 13 6-1 13 1 19 6-9 5-19 5-27 1z" fill="url(#l)"/>${svetlo('M23 50c1-6 4-9 8-11', 0.5)}`],
  pomaranc: ['#ffd98a', '#f9942b', '#c4580f', `${gula(50, 56, 37)}${[[36, 66], [52, 76], [66, 62], [60, 44], [44, 50], [70, 74], [30, 52]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.7" fill="#b85a10" opacity=".45"/>`).join('')}<circle cx="50" cy="23" r="3.6" fill="#6f8f2c"/>${list}`],
  hviezda: ['#fff6bd', '#ffcb3d', '#e08a12', '<path d="M50 6c3 0 5 2 6 5l9 20 22 3c7 1 9 8 4 13L75 62l4 22c1 7-5 11-11 8L50 81 32 92c-6 3-12-1-11-8l4-22L9 47c-5-5-3-12 4-13l22-3 9-20c1-3 3-5 6-5z" fill="url(#a)" stroke="#d98613" stroke-width="2"/><path d="M50 16l9 21 22 3-16 15" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" fill="none" opacity=".45"/><ellipse cx="33" cy="42" rx="8" ry="5" fill="#fff" opacity=".7" transform="rotate(-28 33 42)"/>'],
}
const adresa = (d: keyof typeof KRESBY): string => {
  const [a, b, c, telo] = KRESBY[d]
  return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 100 100"><defs><radialGradient id="a" cx=".36" cy=".3" r=".8"><stop stop-color="${a}"/><stop offset=".45" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></radialGradient><linearGradient id="l" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#9fdc62"/><stop offset="1" stop-color="#3f9440"/></linearGradient></defs>${telo}</svg>`)}`
}

export const nacitajOvocie = async (): Promise<ReadonlyMap<string, HTMLImageElement>> => {
  const v = await Promise.all([...OVOCIE, 'hviezda' as const].map(async (d) => [d, (await nacitajObrazok(obrazokHry(d))) ?? (await nacitajObrazok(adresa(d)))] as const))
  return new Map(v.filter((x): x is readonly [Ovocie | 'hviezda', HTMLImageElement] => x[1] !== undefined))
}
/** Farby iskier pri zjedení. */
export const farbyOvocia = (d: Ovocie | 'hviezda'): readonly string[] => [KRESBY[d][0], KRESBY[d][1], '#ffffff']
