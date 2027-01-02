// SPDX-License-Identifier: MPL-2.0
// Čiarový kód EAN-13 ako rad jednotiek a núl (95 modulov). Kreslí ho stránka, na papieri ho prečíta obyčajná čítačka.

const L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'] as const
const prevrat = (x: string): string => [...x].map((c) => (c === '1' ? '0' : '1')).join('')
/** Podľa prvej číslice kódu: ktoré číslice ľavej polovice majú párny zápis. */
const PARITA = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'] as const

export function ean13(kod: string): string {
  if (!/^\d{13}$/.test(kod)) throw new Error('EAN-13 má 13 číslic')
  const c = [...kod].map(Number)
  const parita = PARITA[c[0]!]!
  const lava = c.slice(1, 7).map((x, i) => (parita[i] === 'L' ? L[x]! : [...prevrat(L[x]!)].reverse().join('')))
  const prava = c.slice(7).map((x) => prevrat(L[x]!))
  return `101${lava.join('')}01010${prava.join('')}101`
}

/** Čierne pásy ako [začiatok, šírka] v moduloch. */
export function pasy(moduly: string): readonly (readonly [number, number])[] {
  return [...moduly.matchAll(/1+/g)].map((m) => [m.index, m[0].length] as const)
}
