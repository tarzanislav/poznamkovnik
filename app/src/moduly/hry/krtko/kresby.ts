// SPDX-License-Identifier: MPL-2.0
// Krtko a vlajka sú maľované (hra-vec-krtko-von.webp, hra-vec-vlajka.webp) s náhradou vo vektoroch, drobnosti v hline a
// steblá na tráve sú len vektorové.

import { obrazokHry } from '../obrazky'

const svg = (defs: string, telo: string) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 100 100"><defs>${defs}</defs>${telo}</svg>`)}`
const obly = (id: string, a: string, b: string, c: string) => `<radialGradient id="${id}" cx=".38" cy=".26" r=".85"><stop stop-color="${a}"/><stop offset=".5" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></radialGradient>`

export const KRTKO = obrazokHry('vec-krtko-von') ?? svg(
  obly('t', '#8e8aa6', '#56516e', '#2c2840') + obly('n', '#ffc4c2', '#f4808a', '#c04a60') + obly('p', '#ffd9cf', '#f7a59b', '#cf6f6c') + obly('h', '#b98452', '#875430', '#54301a'),
  `<path d="M22 84C18 40 30 12 50 12s32 28 28 72z" fill="url(#t)"/><path d="M30 42c2-13 9-21 18-23" stroke="#b9b5cf" stroke-width="4" stroke-linecap="round" fill="none" opacity=".55"/>
  <ellipse cx="50" cy="57" rx="17" ry="12.5" fill="#cfc6d6" opacity=".9"/>
  <g fill="#fff"><circle cx="38" cy="38" r="7.2"/><circle cx="62" cy="38" r="7.2"/></g><g fill="#1d1a2b"><circle cx="39.4" cy="39" r="4.1"/><circle cx="60.6" cy="39" r="4.1"/></g><g fill="#fff"><circle cx="41" cy="37.3" r="1.5"/><circle cx="62.2" cy="37.3" r="1.5"/></g>
  <ellipse cx="50" cy="49" rx="8" ry="6.2" fill="url(#n)"/><ellipse cx="47.5" cy="46.8" rx="2.6" ry="1.6" fill="#fff" opacity=".8"/>
  <path d="M43 60c3 5 11 5 14 0" stroke="#4b2a3c" stroke-width="2.4" stroke-linecap="round" fill="none"/><path d="M47.4 62.6h5.2v4.6h-5.2z" fill="#fff" stroke="#c9bfd0" stroke-width=".7"/>
  <g stroke="#2c2840" stroke-width="1.3" stroke-linecap="round" opacity=".6"><path d="M33 53 20 49M33 57l-14 2M67 53l13-4M67 57l14 2"/></g>
  <path d="M4 94c2-13 14-18 24-15 7-7 35-7 43 0 11-3 23 3 25 15z" fill="url(#h)"/><g fill="#c99763" opacity=".75"><circle cx="18" cy="88" r="2.4"/><circle cx="44" cy="82" r="2"/><circle cx="62" cy="88" r="2.6"/><circle cx="84" cy="89" r="2"/><circle cx="33" cy="90" r="1.7"/></g>
  <g fill="url(#p)"><path d="M17 79c-2-8 3-13 9-13s10 5 8 13c-1 4-16 4-17 0z"/><path d="M66 79c-2-8 2-13 8-13s11 5 9 13c-1 4-16 4-17 0z"/></g><g stroke="#a94f55" stroke-width="1.5" stroke-linecap="round"><path d="M22 72v7M28 72v7M72 72v7M78 72v7"/></g>`,
)
export const VLAJKA = obrazokHry('vec-vlajka') ?? svg(
  '<linearGradient id="v" x1="0" y1="0" x2="1" y2=".5"><stop stop-color="#ff7a6b"/><stop offset=".55" stop-color="#e5383f"/><stop offset="1" stop-color="#b01a33"/></linearGradient><linearGradient id="z" x1="0" x2="1"><stop stop-color="#f3d3a0"/><stop offset="1" stop-color="#9c6a38"/></linearGradient>',
  '<ellipse cx="42" cy="88" rx="22" ry="6" fill="#17351a" opacity=".35"/><rect x="33" y="12" width="7.5" height="77" rx="3.7" fill="url(#z)"/><circle cx="36.8" cy="12" r="5.4" fill="#ffd24d"/><path d="M40 18c16-8 26 7 46 0-3 8-8 12-8 18s5 9 8 16c-20 7-30-8-46 0z" fill="url(#v)"/><path d="M42 23c13-5 22 5 36 2" stroke="#fff" stroke-width="3.4" stroke-linecap="round" fill="none" opacity=".45"/>',
)
/** Steblá a kvietky na tráve; každé políčko má iný kúsok. */
const steblo = 'stroke="#2f7a2c" stroke-width="3.4" stroke-linecap="round" fill="none"'
const kvet = (x: number, y: number, f: string, r = 1) => `<g transform="translate(${x} ${y}) scale(${r})"><g fill="${f}"><circle cy="-6" r="5"/><circle cx="5.7" cy="-1.8" r="5"/><circle cx="3.5" cy="4.9" r="5"/><circle cx="-3.5" cy="4.9" r="5"/><circle cx="-5.7" cy="-1.8" r="5"/></g><circle r="3.8" fill="#ffd24d"/></g>`
export const TRAVY: readonly string[] = [
  svg('', `<g ${steblo} opacity=".5"><path d="M26 74c0-8-2-12-5-16M31 74c1-9 4-13 8-16M68 36c0-7-2-10-4-13M73 36c0-7 3-11 6-13"/></g>`),
  svg('', `<g ${steblo} opacity=".5"><path d="M62 78c0-8-3-13-6-16M67 78c0-9 3-13 7-16M26 34c0-6-2-9-4-11M31 34c0-6 3-9 6-11"/></g>`),
  svg('', `<g ${steblo} opacity=".45"><path d="M42 56c0-8-3-12-6-15M47 56c0-10 0-14 1-19M52 56c1-8 4-11 8-14"/></g>`),
  svg('', `<g ${steblo} opacity=".45"><path d="M24 78c0-7-2-10-5-13M29 78c0-7 3-10 6-13"/></g>${kvet(66, 36, '#ffffff', 1.2)}`),
  svg('', `<g ${steblo} opacity=".45"><path d="M70 74c0-7-2-10-5-13M75 74c0-7 3-10 6-13"/></g>${kvet(34, 42, '#ffb3c7', 1.1)}`),
]
/** Čo sa občas nájde v hline: kamienky, dážďovka, klíčok. */
export const HLINY: readonly string[] = [
  svg(obly('k', '#f1ece2', '#b9b0a4', '#7d746a'), '<ellipse cx="38" cy="60" rx="13" ry="9" fill="url(#k)"/><ellipse cx="62" cy="48" rx="8" ry="6" fill="url(#k)"/>'),
  svg('', '<path d="M24 62c6-14 15-13 20-3s15 10 18-3 12-10 15-6" stroke="#8e3f46" stroke-width="10" stroke-linecap="round" fill="none"/><path d="M24 62c6-14 15-13 20-3s15 10 18-3 12-10 15-6" stroke="#ee8f8f" stroke-width="7" stroke-linecap="round" fill="none"/><path d="M26 57c5-8 10-8 14-2" stroke="#fff" stroke-width="1.8" stroke-linecap="round" fill="none" opacity=".6"/>'),
  svg('<linearGradient id="l" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#b4e86e"/><stop offset="1" stop-color="#3a9140"/></linearGradient>', '<path d="M50 72c0-12 0-18 1-26" stroke="#3a9140" stroke-width="5" stroke-linecap="round" fill="none"/><path d="M51 48c-4-13-16-17-28-14 2 13 14 19 28 14zM51 46c3-12 15-16 27-13-3 13-15 17-27 13z" fill="url(#l)"/>'),
]
