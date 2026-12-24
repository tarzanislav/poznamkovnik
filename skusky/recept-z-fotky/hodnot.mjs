// SPDX-License-Identifier: MPL-2.0
// Hodnotí texty, ktoré ostali v poli okna v aplikácii. node hodnot.mjs [priečinok]
import { existsSync, readFileSync } from 'node:fs'
import { ohodnot } from './meraj.mjs'
const kde = process.argv[2] ?? 'vys-chrome'
const prva = JSON.parse(readFileSync('odpoved.json', 'utf8')), druha = JSON.parse(readFileSync('odpovedn.json', 'utf8'))
const tretia = JSON.parse(readFileSync('odpovedt.json', 'utf8'))
const spolu = {}
const pridaj = (sada, m, o) => {
  const f = `${kde}/${m}.txt`
  if (!existsSync(f)) return
  const v = ohodnot(o, readFileSync(f, 'utf8'))
  const g = (spolu[sada] ??= { n: 0 })
  for (const k of ['slov', 'dobre', 'mnozstiev', 'mnozstva', 'cisel', 'cisla']) g[k] = (g[k] ?? 0) + v[k]
  g.n++; g.otazniky = (g.otazniky ?? 0) + v.zle.filter((z) => / ≠ .*\? /.test(z)).length
  console.log(m.padEnd(6), `slová ${((100 * v.dobre) / v.slov).toFixed(0)} %`, `množstvá ${v.mnozstva}/${v.mnozstiev}`, `čísla ${v.cisla}/${v.cisel}`, `kroky ${v.kroky.join('/')}`, `surovín ${v.surovin.join('/')}`, `porcie ${v.porcie}`, v.nazov ? '' : 'NÁZOV', v.zle.join('; '))
}
for (const [m, o] of Object.entries(prva)) { pridaj('prvá sada, bežné', m, o); pridaj('prvá sada, horšie', m + 'x', o) }
for (const [m, o] of Object.entries(druha)) pridaj('druhá sada, bežné', 'n' + m, o)
for (const [m, o] of Object.entries(tretia)) pridaj('tretia sada, bežné', 't' + m, o)
if (existsSync('odpovedz.json')) for (const [m, o] of Object.entries(JSON.parse(readFileSync('odpovedz.json', 'utf8')))) pridaj('štvrtá sada, bežné', 'z' + m, o)
for (const [k, g] of Object.entries(spolu)) console.log(`${k} (${g.n}): slová ${((100 * g.dobre) / g.slov).toFixed(1)} % (${g.dobre}/${g.slov}), množstvá ${((100 * g.mnozstva) / g.mnozstiev).toFixed(1)} % (${g.mnozstva}/${g.mnozstiev}, z chybných označených otáznikom ${g.otazniky}), čísla v postupe ${((100 * g.cisla) / g.cisel).toFixed(1)} % (${g.cisla}/${g.cisel})`)
