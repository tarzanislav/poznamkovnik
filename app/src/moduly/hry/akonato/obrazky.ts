// SPDX-License-Identifier: MPL-2.0
// Maľované obrázky krokov (hárky 121 až 129) a značky, ktoré na ne kreslí aplikácia. Kľúč je `<rada>-<poradie kroku>` od nuly;
// krok, ktorý tu nie je, má presnú kresbu z kódu (uzly, skladanie, značky na visačkách, adresa). Plocha je 300 × 200.

import type { Diel, ObsahMalby, Podklad } from '../kroky/malba'
import { F, fajka, kruh, pocet, sipka, type Tvar, zakaz } from '../kroky/tvary'
import { obrazokHry } from '../obrazky'

interface Maluj {
  /** Mená obrázkov `hra-krok-<meno>.webp`. */
  readonly o?: readonly string[]
  readonly d?: readonly (Omit<Diel, 'src'> & { readonly o: string })[]
  readonly z?: readonly Tvar[]
}
const hodiny = (x: number, y: number, t: string, r = 29): Tvar[] => [{ d: kruh(x + 1, y + 3, r + 1), f: '#2a2145', o: 0.2 }, { d: kruh(x, y, r), f: F.biela, s: F.tmava, w: 3.5 }, { t, x, y: y + 5, v: 15, f: F.tmava }]
const hotovo = fajka(262, 36, 19)
/** Prestieranie pribúda po jednej veci; všetko je kreslené presne zhora. */
const STOL: NonNullable<Maluj['d']> = [
  { o: 'stol-tanier', x: 150, y: 122, w: 204 },
  { o: 'stol-vidlicka', x: 73, y: 122, w: 200 },
  { o: 'stol-noz', x: 228, y: 122, w: 200 },
  { o: 'stol-lyzica', x: 254, y: 122, w: 200 },
  { o: 'stol-pohar', x: 230, y: 30, w: 82 },
  { o: 'stol-obrusok', x: 32, y: 122, w: 190 },
]

/** Časti košele na obrázku, ktoré sa práve žehlia; pravá strana je zrkadlo ľavej. */
const obe = (d: string): string => `${d}${d.replace(/(-?[\d.]+)[ ]?(-?[\d.]+)/g, (_, x: string, y: string) => `${299 - Number(x)} ${y}`)}`
const ZEHLI: readonly (readonly [string, 'kosela-predok' | 'kosela-chrbat', number, number])[] = [
  ['M130 8C142 6 158 6 170 8L178 22 169 46 157 34 151 37 145 34 132 46 122 22Z', 'kosela-predok', 196, 40],
  ['M123 20L174 20 201 33 196 54C170 48 125 48 101 54L97 33Z', 'kosela-chrbat', 206, 44],
  [obe('M31 159L39 141 65 154 54 171Z'), 'kosela-predok', 226, 160],
  [obe('M97 34C90 38 86 46 82 54L52 108 40 141 65 153 93 113 100 88C103 72 102 50 97 34Z'), 'kosela-predok', 236, 104],
  [obe('M122 24L97 34C103 52 103 72 99 92L87 171C105 184 125 190 144 191L144 37 132 46Z'), 'kosela-predok', 128, 128],
  ['M101 54C125 48 170 48 196 54L200 92 210 171C185 186 170 191 149 191 125 191 105 184 87 171L98 92Z', 'kosela-chrbat', 152, 120],
]

export const MALBY: Readonly<Record<string, Maluj>> = {
  ...Object.fromEntries(STOL.map((_, i) => [`stol-${i}`, { d: STOL.slice(0, i + 1) }])),
  ...Object.fromEntries(ZEHLI.map(([d, o, x, y], i) => [`kosela-${i}`, { o: [o], z: [{ d, f: '#ffbe0b', o: 0.5 }], d: [{ o: 'zehlicka', x, y, w: 84 }] } satisfies Maluj])),
  'kosela-6': { o: ['kosela-vesiak'], z: hotovo },
  'flaky-0': { o: ['skvrna-trava'], z: [...sipka([[72, 12], [134, 26]], F.cervena, 5.5), ...fajka(56, 14, 13)] },
  'flaky-1': { o: ['skvrna-krv'] },
  'flaky-2': { o: ['skvrna-mastnota'] },
  'flaky-3': { o: ['skvrna-kava'] },
  'flaky-4': { o: ['skvrna-vino'] },
  'flaky-5': { o: ['skvrna-trava'] },
  'flaky-6': { o: ['skvrna-zuvacka'] },
  'flaky-7': { o: ['ciste-zakaz'], z: zakaz(150, 100, 74) },
  'topanky-0': { o: ['topanky-snurky'] },
  'topanky-1': { o: ['topanky-kefa'] },
  'topanky-2': { o: ['topanky-handra'] },
  'topanky-3': { o: ['topanky-krem'] },
  'topanky-4': { o: ['topanky-krem'], z: hodiny(262, 38, '10 min') },
  'topanky-5': { o: ['topanky-lesk'] },
  'topanky-6': { o: ['topanky-hotove'], z: hotovo },
  'darcek-0': { o: ['darcek-stred'] },
  'darcek-1': { o: ['darcek-prelep'] },
  'darcek-2': { o: ['darcek-prelep'], z: [...sipka([[2, 132], [38, 126]], F.cervena, 6), ...sipka([[160, 184], [118, 160]], F.cervena, 6)] },
  'darcek-3': { o: ['darcek-konce'] },
  'darcek-4': { o: ['darcek-hotovy'], z: hotovo },
  'kanvica-0': { o: ['kanvica-kamen'] },
  'kanvica-1': { o: ['kanvica-kamen'], z: [{ d: 'M78 96H185L187 138C160 149 104 149 77 138Z', f: '#4aa3e0', o: 0.4 }, { d: kruh(131.5, 96, 53.5, 6), f: '#a9dcf8', s: '#eefaff', w: 1.4, o: 0.75 }, ...sipka([[50, 140], [50, 94]], F.modra, 6)] },
  'kanvica-2': { o: ['kanvica-kyselina'] },
  'kanvica-3': { o: ['kanvica-vrie'], z: hodiny(262, 38, '20 min') },
  'kanvica-4': { o: ['kanvica-vylej'] },
  'kanvica-5': { o: ['kanvica-vrie'], z: pocet(262, 36, '1×', F.modra, 21) },
  'odpad-0': { o: ['odpad-modry'] },
  'odpad-1': { o: ['odpad-zlty'] },
  'odpad-2': { o: ['odpad-zeleny'] },
  'odpad-3': { o: ['odpad-cerveny'] },
  'odpad-4': { o: ['odpad-oranzovy'] },
  'odpad-5': { o: ['odpad-hnedy'] },
  'odpad-6': { o: ['odpad-stlac'], z: hotovo },
  'okna-0': { o: ['okno-ram'] },
  'okna-1': { o: ['okno-vedro'] },
  'okna-2': { o: ['okno-spongia'] },
  'okna-3': { o: ['okno-stierka'], z: sipka([[40, 50], [40, 130]], F.cervena, 6) },
  'okna-4': { o: ['okno-stierka'], z: sipka([[110, 190], [190, 190]], F.cervena, 6) },
  'okna-5': { o: ['okno-ciste'], z: hotovo },
  'kufor-0': { o: ['kufor-topanky'] },
  'kufor-1': { o: ['kufor-zvitky'] },
  'kufor-2': { o: ['kufor-zvitky'] },
  'kufor-3': { o: ['kufor-kosela'] },
  'kufor-4': { o: ['kufor-kozmetika'] },
  'kufor-5': { o: ['kufor-poruke'] },
  'pohovor-0': { o: ['pohovor-termin'] },
  'pohovor-1': { o: ['pohovor-firma'] },
  'pohovor-2': { o: ['pohovor-priklady'] },
  'pohovor-3': { o: ['pohovor-otazky'] },
  'pohovor-4': { o: ['pohovor-priprava'] },
  'pohovor-6': { o: ['pohovor-ruka'] },
}

/** Adresy obrázkov kroku; `undefined`, keď má krok kresbu z kódu alebo nejaký obrázok chýba. */
export function malba(rada: string, krok: number): ObsahMalby | undefined {
  const m = MALBY[`${rada}-${krok}`]
  if (!m) return undefined
  const obrazky = (m.o ?? []).map((x) => obrazokHry(`krok-${x}`))
  const diely = (m.d ?? []).map(({ o, ...kde }) => ({ ...kde, src: obrazokHry(`krok-${o}`) }))
  if (!obrazky.every((a): a is string => !!a) || !diely.every((d): d is Diel => !!d.src)) return undefined
  return { obrazky, diely, znacky: m.z ?? [] }
}

// Postava pod kravatou a šatkou: miesto obrázka v kresbe 320 × 220 (kravata.ts). Krk aj výstrih sedia na tom, čo sa kreslí naň.
const MIERKA = 1.109
const postava = (meno: string, x: number, y: number, w: number, h: number): Podklad | undefined => {
  const src = obrazokHry(`krok-${meno}`)
  return src ? { src, x, y, w: w * MIERKA, h: h * MIERKA } : undefined
}
/** Čo je pod viazaním a čo nad ním; golier sa na konci sklopí cez kravatu. */
export function podViazanim(rada: string, krok: number, krokov: number): { readonly pod?: Podklad | undefined; readonly nad?: Podklad | undefined } {
  if (rada === 'satka-pariz' && krok === 0) return {}
  if (rada.startsWith('satka')) return { pod: postava('osoba-kabat', -28.5, -122.5, 340, 446) }
  if (krok < krokov - 1) return { pod: postava('osoba-golier-hore', -19.7, -122.5, 321, 446) }
  const dole = postava('osoba-golier', -19.7, -122.5, 322, 446)
  // Motýlik sedí pred golierom, kravata pod ním.
  return { pod: dole, nad: rada === 'motylik' ? undefined : dole && { ...dole, vyrez: GOLIER } }
}
const GOLIER = 'M116.5 34.6L106.0 47.7L96.8 76.5L109.9 109.3L149.2 85.7L159.2 94.9L134.8 63.4L123.0 37.3ZM202.9 34.6L213.4 47.7L222.6 76.5L209.5 109.3L170.2 85.7L160.2 94.9L184.6 63.4L196.4 37.3Z'
/** Obrázky jednej rady, aby sa pri kroku nečakalo. */
export const malbyRady = (rada: string): readonly string[] => [...new Set(Object.keys(MALBY).filter((x) => x.startsWith(`${rada}-`)).flatMap((x) => { const m = malba(rada, Number(x.slice(rada.length + 1))); return m ? [...m.obrazky, ...(m.diely ?? []).map((d) => d.src)] : [] }))]
