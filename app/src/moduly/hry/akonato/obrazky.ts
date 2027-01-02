// SPDX-License-Identifier: MPL-2.0
// Maľované obrázky krokov (hárky 121 až 129) a značky, ktoré na ne kreslí aplikácia. Kľúč je `<rada>-<poradie kroku>` od nuly;
// krok, ktorý tu nie je, má presnú kresbu z kódu (uzly, skladanie, značky na visačkách, adresa). Plocha je 300 × 200.

import type { Diel, ObsahMalby } from '../kroky/malba'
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
  { o: 'stol-tanier', x: 150, y: 108, w: 165 },
  { o: 'stol-vidlicka', x: 74, y: 108, w: 165 },
  { o: 'stol-noz', x: 222, y: 108, w: 165 },
  { o: 'stol-lyzica', x: 246, y: 108, w: 165 },
  { o: 'stol-pohar', x: 222, y: 28, w: 66 },
  { o: 'stol-obrusok', x: 42, y: 108, w: 165 },
]

export const MALBY: Readonly<Record<string, Maluj>> = {
  ...Object.fromEntries(STOL.map((_, i) => [`stol-${i}`, { d: STOL.slice(0, i + 1) }])),
  'kosela-6': { o: ['kosela-vesiak'], z: hotovo },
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
  'darcek-3': { o: ['darcek-konce'] },
  'darcek-4': { o: ['darcek-hotovy'], z: hotovo },
  'kanvica-0': { o: ['kanvica-kamen'] },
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
/** Obrázky jednej rady, aby sa pri kroku nečakalo. */
export const malbyRady = (rada: string): readonly string[] => [...new Set(Object.keys(MALBY).filter((x) => x.startsWith(`${rada}-`)).flatMap((x) => { const m = malba(rada, Number(x.slice(rada.length + 1))); return m ? [...m.obrazky, ...(m.diely ?? []).map((d) => d.src)] : [] }))]
