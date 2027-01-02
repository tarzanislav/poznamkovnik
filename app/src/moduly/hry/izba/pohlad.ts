// SPDX-License-Identifier: MPL-2.0
// Pohľad do izby: odkiaľ sa človek pozerá, odkiaľ ide svetlo a ako sa bod izby premietne na obrazovku a späť. Os a ide od
// zadného rohu doprava, os b doľava, z je výška; všetko v centimetroch.

const SKLON = (36 * Math.PI) / 180
export const SI = Math.sin(SKLON)
export const CO = Math.cos(SKLON)
export const R2 = Math.SQRT1_2

type V3 = readonly [number, number, number]
export const jednotkovy = (x: number, y: number, z: number): V3 => {
  const h = Math.hypot(x, y, z)
  return [x / h, y / h, z / h]
}
/** Smer k človeku. */
export const OKO: V3 = [R2 * CO, R2 * CO, SI]
/** Smer k svetlu miestnosti: zľava zhora spredu. */
export const SVETLO = jednotkovy(0.28, 0.6, 0.98)
/** Smer k slnku za oknom: svieti dnu cez obe zadné steny. */
export const SLNKO = jednotkovy(-0.42, -0.78, 0.92)

/** Bod izby na obrazovke v centimetroch obrazovky. */
export const naX = (a: number, b: number): number => (a - b) * R2
export const naY = (a: number, b: number, z: number): number => (a + b) * R2 * SI - z * CO
/** Čím väčšie číslo, tým bližšie k človeku. */
export const hlbka = (a: number, b: number, z: number): number => (a + b) * R2 * CO + z * SI
/** Bod na obrazovke a známa výška → miesto v izbe. */
export function zObrazu(x: number, y: number, z: number): readonly [number, number] {
  const q = (y + z * CO) / SI
  return [(q + x) * R2, (q - x) * R2]
}

export type Otocenie = 0 | 1 | 2 | 3
/** Miesto v kuse nábytku (x zľava doprava, y k človeku, keď stojí čelom dopredu) → miesto v izbe od jeho rohu. */
export const otoc = (x: number, y: number, r: Otocenie, w: number, d: number): readonly [number, number] => (r === 0 ? [x, y] : r === 1 ? [y, w - x] : r === 2 ? [w - x, d - y] : [d - y, x])
export const otocSmer = (x: number, y: number, r: Otocenie): readonly [number, number] => (r === 0 ? [x, y] : r === 1 ? [y, -x] : r === 2 ? [-x, -y] : [-y, x])
