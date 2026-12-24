// SPDX-License-Identifier: MPL-2.0
// Podiel správnych slov a správnych množstiev. node meraj.mjs <rozmer> <jazyky: jeden|oba> [surovo] [otoc]
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { motor, ppm } from './jadro.mjs'
import { akoPgm, naSedu, vyrovnajSvetlo, opravText, riadkyZTabulky, rozdelText, rozoberSuroviny } from './kod/kod.mjs'
export const slova = (t) => t.normalize('NFC').split(/\s+/).map((s) => s.replace(/^[^\p{L}\p{N}°½¼¾⅓⅔]+|[^\p{L}\p{N}°½¼¾⅓⅔]+$/gu, '')).filter(Boolean)
/** Najdlhšia spoločná postupnosť slov: koľko slov je správne a v správnom poradí. */
export function zhoda(a, b) { let p = new Uint16Array(b.length + 1); for (const x of a) { const n = new Uint16Array(b.length + 1); for (let j = 1; j <= b.length; j++) n[j] = x === b[j - 1] ? p[j - 1] + 1 : Math.max(p[j], n[j - 1]); p = n } return p[b.length] }
const miera = (s) => [s.mnozstvo ?? '', s.mnozstvo_do ?? '', s.jednotka ?? ''].join('|')
const blizko = (a, b) => { const [x, y] = [a, b].map((t) => new Set([...t.toLowerCase()].map((_, i, p) => p.slice(i, i + 2).join('')))); let n = 0; for (const k of x) if (y.has(k)) n++; return (2 * n) / (x.size + y.size) }
export function ohodnot(o, text) {
  const cele = [o.nazov, o.porcie, 'Suroviny Postup'.split(' ')[0] && (o.jazyk === 'sk' ? 'Suroviny' : 'Ingredience'), ...o.suroviny, 'Postup', ...o.kroky].join('\n')
  const [spravne, precitane] = [slova(cele), slova(text)]
  const r = rozdelText(text)
  const moje = [...rozoberSuroviny(r.suroviny.join('\n'))]
  const zle = []
  let mnozstva = 0
  const vzor = o.suroviny.flatMap((s) => rozoberSuroviny(s))
  for (const v of vzor) {
    const naj = moje.map((m) => [m, blizko(v.nazov, m.nazov) + (miera(m) === miera(v) ? 0.01 : 0)]).sort((a, b) => b[1] - a[1])[0]
    if (naj && naj[1] > 0.5 && miera(naj[0]) === miera(v)) mnozstva++
    else zle.push(`${miera(v)} ${v.nazov} ≠ ${naj ? miera(naj[0]) + ' ' + naj[0].nazov : 'nič'}`)
  }
  // Čísla v postupe: časy, teploty, rozmery.
  const cisla = (t) => t.match(/\d+(?:[.,]\d+)?(?:\s?[–-]\s?\d+)?\s?(?:°C|\p{L}+)?/gu)?.map((x) => x.replace(/\s/g, '').toLowerCase()) ?? []
  const [cv, cm] = [cisla(o.kroky.join('\n')), cisla(r.kroky.join('\n'))]
  const cisel = zhoda(cv, cm)
  return { slov: spravne.length, dobre: zhoda(spravne, precitane), mnozstiev: vzor.length, mnozstva, cisel: cv.length, cisla: cisel, zle, kroky: [r.kroky.length, o.kroky.length], surovin: [moje.length, vzor.length], nazov: r.nazov === o.nazov, porcie: r.porcie }
}
if (process.argv[1].endsWith('meraj.mjs')) {
  const [rozmer = '2400', kolko = 'jeden', ...prepinace] = process.argv.slice(2)
  const odpoved = JSON.parse(readFileSync('odpoved.json', 'utf8'))
  const nadstavenia = Object.fromEntries(prepinace.filter((p) => p.includes('=')).map((p) => p.split('=')))
  const motory = {}
  const mena = [...Object.keys(odpoved), 'sk01x', 'sk05x', 'cs03x', 'cs06x']
  const spolu = {}
  mkdirSync('vysledky', { recursive: true })
  for (const m of mena) {
    const o = odpoved[m.slice(0, 4)]
    const j = kolko === 'oba' ? 'slk+ces' : kolko === 'opacne' ? (o.jazyk === 'sk' ? 'ces' : 'slk') : o.jazyk === 'sk' ? 'slk' : 'ces'
    motory[j] ??= await motor(j, nadstavenia)
    const { body, sirka, vyska } = ppm(`ppm/${m}-${rozmer}.ppm`)
    const t0 = performance.now()
    let s = naSedu(body, sirka * vyska)
    if (!prepinace.includes('surovo')) s = vyrovnajSvetlo(s, sirka, vyska)
    if (prepinace.includes('uloz')) writeFileSync(`vysledky/${m}.pgm`, akoPgm(s, sirka, vyska))
    const { text, tsv, istota, uhol } = motory[j].citaj(akoPgm(s, sirka, vyska), prepinace.includes('otoc'))
    const ms = Math.round(performance.now() - t0)
    writeFileSync(`vysledky/${m}.txt`, opravText(riadkyZTabulky(tsv))); writeFileSync(`vysledky/${m}.tsv`, tsv)
    const v = ohodnot(o, opravText(riadkyZTabulky(tsv)))
    const skupina = m.endsWith('x') ? 'horšie' : 'bežné'
    const g = (spolu[skupina] ??= { slov: 0, dobre: 0, mnozstiev: 0, mnozstva: 0, cisel: 0, cisla: 0, ms: 0, n: 0 })
    for (const k of ['slov', 'dobre', 'mnozstiev', 'mnozstva', 'cisel', 'cisla']) g[k] += v[k]
    g.ms += ms; g.n++
    if (!prepinace.includes('strucne')) console.log(m.padEnd(6), `slová ${((100 * v.dobre) / v.slov).toFixed(0)} %`, `množstvá ${v.mnozstva}/${v.mnozstiev}`, `čísla v postupe ${v.cisla}/${v.cisel}`, `kroky ${v.kroky.join('/')}`, `istota ${istota}`, `uhol ${((uhol * 180) / Math.PI).toFixed(1)}`, `${ms} ms`, v.nazov ? '' : 'NÁZOV', v.zle.join('; '))
  }
  for (const [k, g] of Object.entries(spolu)) console.log(`${k} (${g.n}): slová ${((100 * g.dobre) / g.slov).toFixed(1)} %, množstvá ${((100 * g.mnozstva) / g.mnozstiev).toFixed(1)} % (${g.mnozstva}/${g.mnozstiev}), čísla v postupe ${((100 * g.cisla) / g.cisel).toFixed(1)} %, priemer ${Math.round(g.ms / g.n)} ms`)
}
