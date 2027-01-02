// SPDX-License-Identifier: MPL-2.0
// Jediné miesto, ktoré vie, ako dnes vyzerá vzhľad Krajina: ročné obdobie podľa dátumu, deň alebo noc. Obrázky sú
// obrazky/obdobie-<jar|leto|jesen|zima>-<den|noc>.webp a k nim malý -nahlad do Nastavení.

const OBRAZY = import.meta.glob<string>('../obrazky/obdobie-*.webp', { eager: true, query: '?url', import: 'default' })
const OBDOBIA = ['zima', 'jar', 'leto', 'jesen'] as const

/** Jar od 1. marca, leto od 1. júna, jeseň od 1. septembra, zima od 1. decembra. */
export const obdobie = (den: Date): (typeof OBDOBIA)[number] => OBDOBIA[Math.floor(((den.getMonth() + 1) % 12) / 3)]!

/** Hodnota pre CSS. Deň alebo noc vyberá štýl, takže sa stiahne len ten obrázok, ktorý vidno. */
export const krajina = (rezim: 'den' | 'noc', nahlad = false, den = new Date()): string => `url("${OBRAZY[`../obrazky/obdobie-${obdobie(den)}-${rezim}${nahlad ? '-nahlad' : ''}.webp`]}")`
