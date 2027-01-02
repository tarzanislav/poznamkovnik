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

type Farba = [number, number, number]
const doGama = (x: number) => (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055)
const zGama = (x: number) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)
/** Priesvitná biela alebo čierna nad farbou, ako ju skladá prehliadač. */
const pod = (farba: Farba, svetlost: number, krytie: number) => farba.map((x) => zGama(doGama(x) * (1 - krytie) + svetlost * krytie)) as Farba
/** Oba kraje prechodu bielej a čiernej: [svetlosť, krytie]. */
const kraje = (prechod: string) => [...prechod.matchAll(/oklch\((\d+)% 0 0 \/ ([\d.]+)\)/g)].map((m) => [Number(m[1]) / 100, Number(m[2])] as const)

it('nájdené slovo má hlavnú farbu textu; vedľajšia by na zvýraznení mala v troch vzhľadoch pod 4,5 : 1', () => {
  expect(/\nmark \{([^}]*)\}/.exec(zaklad)?.[1]).toContain('color: var(--text);')
})

/** Krajina má základ zo šalvie (deň) a jej tmavej noci; čo má iné, je v jej vlastnom neskoršom bloku. */
const zakladDna = (farba: string) => (farba === 'krajina' ? 'salvia' : farba.split('-')[0])
const zakladNoci = (farba: string) => (farba === 'krajina' ? 'salvia-tmava' : farba)

it('Krajina naozaj zdieľa bloky šalvie', () => {
  expect(css).toContain("[data-farba='krajina'],\n[data-farba='salvia-tmava'],\n[data-farba='salvia'] {")
  expect(css).toContain("[data-rezim='noc'] [data-farba='krajina'],\n[data-rezim='noc'][data-farba='salvia-tmava'],")
})

describe.each(['salvia', 'salvia-tmava', 'krajina', 'pastel', 'vychod', 'klasik', 'grafit', 'slivka'])('farba %s', (farba) => {
  it.each([['den'], ['noc']])('%s má dosť kontrastu', (rezim) => {
    const premenne = new Map([
      ...blok(`[data-farba='${zakladDna(farba)}'] {`),
      ...(rezim === 'noc' ? blok(`[data-rezim='noc'] [data-farba='${zakladNoci(farba)}'] {`) : []),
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
  it.each([['den'], ['noc']])('%s má dosť kontrastu aj na prechodoch a leskoch', (rezim) => {
    const premenne = new Map([
      ...blok(`[data-farba='${zakladDna(farba)}'] {`),
      ...(rezim === 'noc' ? blok(`[data-rezim='noc'] [data-farba='${zakladNoci(farba)}'] {`) : []),
      ...blok(`[data-rezim='${rezim}'],`),
      ...(css.includes(`[data-rezim='${rezim}'] [data-farba][data-farba='${farba}'] {`) ? blok(`[data-rezim='${rezim}'] [data-farba][data-farba='${farba}'] {`) : []),
    ])
    const f = (meno: string) => linearne(premenne.get(meno)!, premenne)
    const kontrastDvoch = (a: Farba, b: Farba) => kontrast(jas(a), jas(b))
    const zle: string[] = []
    const over = (popis: string, a: Farba, b: Farba, aspon: number) => kontrastDvoch(a, b) < aspon && zle.push(`${popis}: ${kontrastDvoch(a, b).toFixed(2)} < ${aspon}`)
    // Dolný okraj pozadia a karty leží medzi dvoma plochami, preto stačí tá nepriaznivejšia.
    for (const plocha of ['--stlacene', '--papier-2']) over(`--chyba na ${plocha}`, f('--chyba'), f(plocha), 4.5)
    // Presný dolný okraj pozadia (--stol-dole); color-mix v oklab mieša tretie odmocniny jasu.
    if (rezim === 'den' && farba !== 'grafit') {
      const podiel = Number(/^color-mix\(in oklab, var\(--stol\), var\(--stlacene\) (\d+)%\)$/.exec(premenne.get('--stol-dole')!)![1]) / 100
      const dole = ((1 - podiel) * Math.cbrt(jas(f('--stol'))) + podiel * Math.cbrt(jas(f('--stlacene')))) ** 3
      if (kontrast(jas(f('--obrys')), dole) < 3) zle.push(`--obrys na --stol-dole: ${kontrast(jas(f('--obrys')), dole).toFixed(2)} < 3`)
    }
    expect(kraje(premenne.get('--lesk')!)).toHaveLength(2)
    expect(kraje(premenne.get('--lesk-pera')!)).toHaveLength(2)
    for (const [svetlost, krytie] of kraje(premenne.get('--lesk')!)) {
      over(`tlačidlo, lesk ${svetlost}/${krytie}`, f('--pero'), pod(f('--pero-jemne'), svetlost, krytie), 4.5)
      over(`mazanie, lesk ${svetlost}/${krytie}`, f('--chyba'), pod(f('--chyba-jemne'), svetlost, krytie), 4.5)
    }
    for (const [svetlost, krytie] of kraje(premenne.get('--lesk-pera')!)) for (const p of ['--pero', '--pero-silne']) over(`hlavné tlačidlo ${p}, lesk ${svetlost}/${krytie}`, f('--na-pere'), pod(f(p), svetlost, krytie), 4.5)
    // Prúžok vybranej časti v menu, všetky odtiene častí.
    const sytost = farba === 'klasik' ? 0 : 1
    for (const [, id, odtien] of css.matchAll(/^\.c-(\w+) \{ --hc: (\d+)/gm)) {
      const pruzok = linearne(`oklch(${premenne.get('--cl3')} ${Number(premenne.get('--cc3')) * sytost} ${odtien})`, premenne)
      for (const p of ['--papier', '--papier-2']) over(`prúžok ${id} na ${p}`, pruzok, f(p), 3)
    }
    expect(zle).toEqual([])
  })
})
