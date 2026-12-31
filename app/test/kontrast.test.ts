// SPDX-License-Identifier: MPL-2.0
// Farby číta priamo z tokeny.css a prepočíta ich, takže sa nedajú pokaziť nenápadnou úpravou.
import { describe, expect, it } from 'vitest'
import css from '../src/styl/tokeny.css?raw'
import zaklad from '../src/styl/zaklad.css?raw'

function blok(vyber: string): Map<string, string> {
  const od = css.indexOf(vyber)
  const telo = css.slice(css.indexOf('{', od) + 1, css.indexOf('}', od))
  return new Map([...telo.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map((m) => [m[1]!, m[2]!.trim()]))
}

function linearne(hodnota: string, premenne: Map<string, string>): [number, number, number] {
  const cislo = (t: string): number => {
    const calc = /^calc\(var\((--\w+)\) \* ([\d.]+)\)$/.exec(t)
    if (calc) return Number(premenne.get(calc[1]!)) * Number(calc[2])
    const premenna = /^var\((--\w+)\)$/.exec(t)
    return Number(premenna ? premenne.get(premenna[1]!) : t)
  }
  const m = /^oklch\(([\d.]+)% (calc\([^)]*\)[^)]*\)|var\([^)]*\)|[\d.]+) (var\([^)]*\)|[\d.]+)\)$/.exec(hodnota)
  if (!m) throw new Error(`Farbu neviem prečítať: ${hodnota}`)
  const L = Number(m[1]) / 100
  const C = cislo(m[2]!)
  const h = (cislo(m[3]!) * Math.PI) / 180
  const a = C * Math.cos(h)
  const b = C * Math.sin(h)
  const l3 = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m3 = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s3 = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
  return [
    4.0767416621 * l3 - 3.3077115913 * m3 + 0.2309699292 * s3,
    -1.2684380046 * l3 + 2.6097574011 * m3 - 0.3413193965 * s3,
    -0.0041960863 * l3 - 0.7034186147 * m3 + 1.707614701 * s3,
  ].map((x) => Math.min(1, Math.max(0, x))) as [number, number, number]
}

const jas = ([r, g, b]: [number, number, number]) => 0.2126 * r + 0.7152 * g + 0.0722 * b
const kontrast = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)

/** [popredie, pozadie, najmenší kontrast] – text 4,5 : 1, obrysy ovládačov 3 : 1 (WCAG 2.2 AA). */
const DVOJICE: readonly (readonly [string, string, number])[] = [
  ...['--text', '--text-2', '--text-3', '--pero'].flatMap((t) => ['--papier', '--papier-2', '--stol', '--stlacene'].map((p) => [t, p, 4.5] as const)),
  ['--pero', '--pero-jemne', 4.5],
  ['--na-pere', '--pero', 4.5],
  ['--na-pere', '--pero-silne', 4.5],
  ['--text', '--zvyraznene', 4.5],
  ['--obrys', '--papier-2', 3],
  ['--chyba', '--papier', 4.5],
  ['--chyba', '--stol', 4.5],
  ['--chyba', '--chyba-jemne', 4.5],
  ['--papier', '--chyba', 4.5],
  ['--na-opaku', '--opak', 7],
  ['--obrys', '--papier', 3],
  ['--obrys', '--stol', 3],
]

it('nájdené slovo má hlavnú farbu textu; vedľajšia by na zvýraznení mala v troch vzhľadoch pod 4,5 : 1', () => {
  expect(/\nmark \{([^}]*)\}/.exec(zaklad)?.[1]).toContain('color: var(--text);')
})

describe.each(['salvia', 'salvia-tmava', 'pastel', 'vychod', 'klasik', 'grafit', 'slivka'])('farba %s', (farba) => {
  it.each([['den'], ['noc']])('%s má dosť kontrastu', (rezim) => {
    const premenne = new Map([
      ...blok(`[data-farba='${farba.split('-')[0]}'] {`),
      ...(rezim === 'noc' ? blok(`[data-rezim='noc'] [data-farba='${farba}'] {`) : []),
      ...blok(`[data-rezim='${rezim}'],`),
      // Vzhľad si smie spoločné hodnoty noci upraviť v neskoršom bloku.
      ...[`[data-rezim='${rezim}'][data-farba='${farba}'] {`, `[data-rezim='${rezim}'] [data-farba][data-farba='${farba}'] {`].flatMap((v) => (css.includes(v) ? [...blok(v)] : [])),
    ])
    // Text na zošite, na lístku na ploche (výraznejší papier) a na znaku člena: rovnaká svetlosť pre všetky odtiene, stačí najnepriaznivejší.
    for (let i = 0; i < 8; i++) premenne.set(`--zosit-${i}`, `oklch(${premenne.get('--zl')} ${premenne.get('--zc')} ${premenne.get(`--hz${i}`)})`)
    const zlp = premenne.get('--zlp') === 'var(--zl)' ? premenne.get('--zl') : premenne.get('--zlp')
    const sytost = /--f-listok: oklch\(var\(--zlp\) ([\d.]+) var\(--odtien\)\)/.exec(css)![1]
    for (let i = 0; i < 7; i++) premenne.set(`--listok-${i}`, `oklch(${zlp} ${sytost} ${new RegExp(`\\.pastel${i} \\{ --odtien: (\\d+)`).exec(css)![1]})`)
    premenne.set('--listok-7', `oklch(${zlp} 0.01 75)`)
    const zosity = ['zosit', 'listok'].flatMap((co) => Array.from({ length: 8 }, (_, i) => [['--text', `--${co}-${i}`, 7], ['--text-2', `--${co}-${i}`, 4.5], ['--pero', `--${co}-${i}`, 4.5]] as const).flat())
    const slabe = [...DVOJICE, ...zosity].flatMap(([popredie, pozadie, aspon]) => {
      const k = kontrast(jas(linearne(premenne.get(popredie)!, premenne)), jas(linearne(premenne.get(pozadie)!, premenne)))
      return k < aspon ? [`${popredie} na ${pozadie}: ${k.toFixed(2)} < ${aspon}`] : []
    })
    expect(slabe).toEqual([])
  })
})
