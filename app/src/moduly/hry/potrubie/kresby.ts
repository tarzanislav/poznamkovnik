// SPDX-License-Identifier: MPL-2.0
// Kvety v črepníkoch a studňa maľované vo vektoroch. Studňu nahradí `hra-studna.webp`, keď medzi obrázkami bude.

import { obrazokHry } from '../obrazky'

const svg = (defs: string, telo: string) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 100 100"><defs>${defs}</defs>${telo}</svg>`)}`
const obly = (id: string, a: string, b: string, c: string) => `<radialGradient id="${id}" cx=".38" cy=".26" r=".85"><stop stop-color="${a}"/><stop offset=".5" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></radialGradient>`
const ZAKLAD = `${obly('c', '#f3ab7c', '#cf6a3c', '#8e3a1d')}<linearGradient id="l" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#b4e86e"/><stop offset="1" stop-color="#2f8238"/></linearGradient>`
const CREPNIK = '<ellipse cx="50" cy="93" rx="22" ry="4.5" fill="#1b2a14" opacity=".35"/><path d="M31 70h38l-5 22c-1 3-3 4-5 4H41c-2 0-4-1-5-4z" fill="url(#c)"/><rect x="27" y="63" width="46" height="11" rx="4" fill="url(#c)"/><path d="M31 66h30" stroke="#fff" stroke-width="2.6" stroke-linecap="round" opacity=".45"/>'
const STONKA = '<path d="M50 65V40" stroke="#3a9140" stroke-width="5" stroke-linecap="round" fill="none"/><path d="M50 60c-3-11-12-14-22-11 2 10 11 15 22 11zM50 58c3-11 12-14 22-11-2 10-11 15-22 11z" fill="url(#l)"/>'

/** Smädná rastlinka: ovisnutý zavretý púčik. */
export const PUK = svg(
  `${ZAKLAD}${obly('p', '#dfe8a8', '#a4b765', '#6c7f3a')}`,
  `<path d="M50 65c0-14 1-20 9-24" stroke="#7d9148" stroke-width="4.5" stroke-linecap="round" fill="none"/><path d="M50 62c-6-7-13-7-20-1 7 5 14 6 20 1z" fill="#8ba04f"/><path d="M58 42c-3 6 1 14 8 15 6-4 7-12 2-17-3-2-8-1-10 2z" fill="url(#p)"/>${CREPNIK}`,
)
const lupene = (n: number, telo: string) => Array.from({ length: n }, (_, i) => `<g transform="rotate(${(360 / n) * i})">${telo}</g>`).join('')
const kvet = (f: readonly [string, string, string], s: readonly [string, string, string], telo: string) => svg(`${ZAKLAD}${obly('k', ...f)}${obly('s', ...s)}`, `${STONKA}<g transform="translate(50 32)">${telo}</g>${CREPNIK}`)
const ZLTY = ['#fff0a0', '#ffc93a', '#d98a10'] as const
export const KVETY: readonly string[] = [
  // margaréta
  kvet(['#ffffff', '#f6f3ff', '#c9c2e6'], ZLTY, `${lupene(10, '<ellipse cy="-17" rx="6" ry="12" fill="url(#k)"/>')}<circle r="9.5" fill="url(#s)"/>`),
  // slnečnica
  kvet(['#fff2a0', '#ffc62e', '#e08a0c'], ['#a8703c', '#6b3d1b', '#3b1f0c'], `${lupene(12, '<path d="M-5-10C-7-20-3-27 0-30c3 3 7 10 5 20z" fill="url(#k)"/>')}<circle r="12" fill="url(#s)"/><g fill="#c98d4e" opacity=".7"><circle cx="-4" cy="-3" r="1.6"/><circle cx="4" cy="-4" r="1.6"/><circle cy="3" r="1.6"/><circle cx="6" cy="3" r="1.4"/><circle cx="-6" cy="4" r="1.4"/></g>`),
  // ružový kvet
  kvet(['#ffd6e6', '#ff85b0', '#cf3f78'], ZLTY, `${lupene(6, '<path d="M0-4c-13-6-12-23-4-25 2 0 3 2 4 4 1-2 2-4 4-4 8 2 9 19-4 25z" fill="url(#k)"/>')}<circle r="8" fill="url(#s)"/>`),
  // modrý zvonček
  kvet(['#cfe0ff', '#6f9bf2', '#3457b8'], ['#ffffff', '#fff2b0', '#e8c04a'], `${lupene(5, '<path d="M0-3C-14-7-14-22-7-27c4-2 6 1 7 3 1-2 3-5 7-3 7 5 7 20-7 24z" fill="url(#k)"/>')}<circle r="7" fill="url(#s)"/>`),
  // červený tulipán
  kvet(['#ffb0a0', '#ec3f49', '#a4163a'], ZLTY, '<path d="M0 18C-22 16-24-8-19-22c6 2 9 6 11 10 1-7 4-12 8-15 4 3 7 8 8 15 2-4 5-8 11-10C24-8 22 16 0 18z" fill="url(#k)"/><path d="M-8-12C-9 0-6 10 0 17M8-12C9 0 6 10 0 17" stroke="#8c1030" stroke-width="2" fill="none" opacity=".4"/><path d="M-15-12c-1 10 1 17 5 21" stroke="#fff" stroke-width="3" stroke-linecap="round" fill="none" opacity=".45"/>'),
]
const KAMENE = Array.from({ length: 12 }, (_, i) => `<rect x="-9" y="-44" width="18" height="15" rx="5" fill="${['#d9dbe2', '#c3c7d1', '#b0b5c2'][i % 3]}" stroke="#6f7686" stroke-width="1.6" transform="rotate(${i * 30})"/>`).join('')
export const STUDNA = obrazokHry('studna') ?? svg(
  obly('v', '#c6f1ff', '#4db6ef', '#1b6fb8'),
  `<circle cx="50" cy="54" r="44" fill="#16321c" opacity=".3"/><circle cx="50" cy="50" r="43" fill="#8b92a2"/><g transform="translate(50 50)">${KAMENE}</g><circle cx="50" cy="50" r="29" fill="#3b4760"/><circle cx="50" cy="51.5" r="26.5" fill="url(#v)"/><g stroke="#fff" fill="none" stroke-linecap="round" opacity=".75"><path d="M34 44c4-7 11-10 18-9" stroke-width="3.6"/><path d="M58 64c5-1 9-4 11-9" stroke-width="2.6"/><path d="M42 56c5 3 11 3 16 0" stroke-width="2"/></g>`,
)
