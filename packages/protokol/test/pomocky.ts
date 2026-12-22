// SPDX-License-Identifier: MPL-2.0
/** Predvídateľná náhoda (mulberry32); semienko sa vypíše v názve testu alebo pri zlyhaní. */
export function nahoda(semienko: number) {
  let s = semienko >>> 0
  const dalsie = (): number => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  const cele = (podHranicou: number): number => Math.floor(dalsie() * podHranicou)
  return {
    cele,
    bajty: (n: number): Uint8Array<ArrayBuffer> => Uint8Array.from({ length: n }, () => cele(256)),
    vyber: <T>(z: readonly T[]): T => z[cele(z.length)]!,
  }
}
export type Nahoda = ReturnType<typeof nahoda>
