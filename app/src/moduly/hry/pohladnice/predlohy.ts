// SPDX-License-Identifier: MPL-2.0
// Hotové pohľadnice. Text je len číslo priania danej príležitosti, aby bola predloha vo všetkých jazykoch.
// Poradie vecí je poradie vrstiev: čo je neskôr, leží navrchu.

import { type Atrament, type FarbaPapiera, type Karta, naMedze, PAPIER, type Papier, PISMO, type Pismo, type Prilezitost, PRILEZITOSTI, type Stitok, type Vec } from './logika'
import type { IdNalepky } from './nalepky'
import type { Hustota, Ladenie, Rastlina } from './skladba'

type Priania = readonly string[]
type Diel = (p: Priania) => Vec
const n = (i: IdNalepky, x: number, y: number, v: number, u = 0, f = -1, zr = false): Diel => () => ({ d: 'n', i, x, y, v, u, zr, f })
const t = (cislo: number, x: number, y: number, v: number, p: Stitok, pf: FarbaPapiera, a: Atrament = 'tmava', u = 0, z: Partial<Pismo> = {}): Diel => (pr) => ({ ...PISMO, d: 't', x, y, v, u, zr: false, t: pr[cislo] ?? pr[0]!, p, pf, a, ...z })
const vazba = (d: 'k' | 'e') => (x: number, y: number, v: number, druhy: readonly Rastlina[], ladenie: Ladenie, zarodok: number, hustota: Hustota = 1, cislo = -1, a: Atrament = 'tmava', z: Partial<Pismo> & { stuha?: number; u?: number } = {}): Diel => (pr) => ({ ...PISMO, stuha: -1, u: 0, d, x, y, v, zr: false, druhy, ladenie, zarodok, hustota, t: cislo < 0 ? '' : (pr[cislo] ?? pr[0]!), a, ...z })
const [k, e] = [vazba('k'), vazba('e')]

interface Predloha {
  readonly s?: true
  readonly p: Partial<Papier>
  readonly veci: readonly Diel[]
}
export const PREDLOHY: Readonly<Record<Prilezitost, readonly Predloha[]>> = {
  narodeniny: [
    {
      p: { f: 'belasa', v: 'luce', t: 'dole', tf: 'ruzova', tv: 'bodky' },
      veci: [n('vlajocky', 500, 100, 960), n('balony', 178, 640, 420, -8), n('balony', 826, 640, 410, 9, 8), n('torta', 500, 860, 620), n('darcek', 200, 1190, 280, -8), n('mafin', 815, 1195, 250, 8), t(0, 500, 385, 76, 'stuha', 'koralova', 'tmava'), n('hviezdicky', 395, 1275, 120, 8), n('srdce', 620, 1285, 92, 12)],
    },
    {
      p: { f: 'ruzova', v: 'ziadny', r: 'linka' },
      veci: [e(500, 620, 900, ['ruza', 'pivonka', 'margareta', 'eukalypt', 'zavoj'], 'ruzove', 108, 1, 0, 'vinova'), n('srdcia', 500, 1215, 190, -4)],
    },
    {
      s: true,
      p: { f: 'maslova', v: 'bodky', r: 'konfety' },
      veci: [n('balon', 205, 400, 400, -10), n('balon', 1195, 400, 400, 10, 6), n('balon', 1050, 560, 300, 4, 8), n('balon', 345, 570, 300, 4, 5), t(1, 700, 400, 76, 'listok', 'biela', 'tmava', -2), n('darcek', 700, 770, 310, 0), n('ciapka', 470, 800, 210, -14), n('konfety', 930, 795, 230, 4)],
    },
  ],
  meniny: [
    {
      p: { f: 'matova', v: 'listky', r: 'okno' },
      veci: [k(500, 560, 920, ['georgina', 'ruza', 'margareta', 'oliva', 'bobule'], 'broskynove', 107, 1), t(0, 500, 1180, 76, 'stuha', 'broskynova', 'hneda')],
    },
    {
      s: true,
      p: { f: 'levandulova', v: 'kvietky', t: 'dole', tf: 'biela' },
      veci: [e(440, 480, 850, ['ruza', 'ceresna', 'levandula', 'oliva'], 'fialove', 212, 1, 0, 'fialova'), n('darcek', 1115, 620, 400, 7, 8), n('motyl', 1020, 250, 230, 12, 8), n('motyl', 1235, 330, 140, -14, 10), n('srdce', 900, 800, 120, -10, 9)],
    },
  ],
  dakujem: [
    {
      p: { f: 'kraft', t: 'dole', tf: 'kremova', tv: 'kvietky' },
      veci: [k(500, 560, 940, ['slnecnica', 'margareta', 'nevadza', 'jarny', 'paprad'], 'prirodne', 138, 1, -1, 'tmava', { stuha: 7 }), t(0, 500, 1180, 116, 'visacka', 'biela', 'hneda', -3, { rez: 'kurziva' })],
    },
    {
      s: true,
      p: { f: 'broskynova', v: 'pasiky', r: 'vlnky' },
      veci: [n('eukalypt', 250, 690, 360, -58), n('eukalypt', 560, 770, 330, 74), n('jarny', 330, 560, 330, -18), n('pivonka', 300, 700, 300, -8), n('ruza', 480, 760, 230, 12, 1), n('margareta', 205, 560, 170), n('ceresna', 590, 690, 130, 10), t(1, 800, 410, 104, 'listok', 'kremova', 'vinova'), n('vtacik', 1120, 715, 260, 0, -1, true), n('srdce', 985, 640, 80, 14)],
    },
  ],
  mysl: [
    {
      p: { f: 'polnocna', v: 'hviezdicky' },
      veci: [n('mesiac', 500, 430, 640, 0), n('medved', 400, 905, 400, -5), n('zajac', 690, 935, 330, 7), n('srdce', 560, 745, 110, 8), t(0, 500, 1215, 92, 'listok', 'kremova', 'tmava', 0, { rez: 'kurziva' }), n('hviezdicky', 845, 190, 190, 14), n('iskra', 150, 690, 150, 0)],
    },
    {
      s: true,
      p: { f: 'ruzova', v: 'srdiecka', t: 'hore', tf: 'biela' },
      veci: [n('caj', 360, 585, 560, 0, 9), n('siska', 655, 790, 220, 14), n('macka', 1115, 690, 380, 6), t(2, 880, 250, 74, 'stuha', 'koralova'), n('srdcia', 640, 500, 170, 6), n('paskaBodky', 120, 90, 320, -28)],
    },
  ],
  uzdravenie: [
    {
      p: { f: 'matova', v: 'bodky', r: 'vlnky' },
      veci: [t(0, 500, 965, 84, 'stuha', 'maslova', 'zelena'), n('medved', 500, 540, 560, -3), n('naplast', 720, 735, 250, 14), n('caj', 300, 1180, 260, -4), n('citron', 720, 1185, 210, 8), n('margareta', 510, 1215, 140), n('hviezda', 250, 290, 140, -14), n('oblacik', 750, 260, 190, 4)],
    },
    {
      s: true,
      p: { f: 'belasa', v: 'ziadny', t: 'dole', tf: 'matova', tv: 'kvietky' },
      veci: [n('duha', 700, 410, 860, 0), n('slnko', 1130, 260, 330, 6), n('oblacik', 265, 285, 290, -3), t(1, 700, 615, 84, 'listok', 'biela', 'modra'), n('kuriatko', 300, 800, 220, -6), n('margareta', 1090, 820, 180), n('mak', 1235, 760, 150, 12), n('motyl', 960, 830, 140, 14)],
    },
  ],
  mama: [
    {
      p: { f: 'ruzova', v: 'kvietky' },
      veci: [e(500, 600, 920, ['pivonka', 'sasanka', 'ceresna', 'eukalypt', 'zavoj'], 'ruzove', 311, 2, 1, 'vinova'), n('srdce', 500, 1210, 200, 0), n('srdce', 350, 1235, 110, -14, 10), n('srdce', 650, 1235, 110, 14, 10)],
    },
    {
      s: true,
      p: { f: 'kremova', v: 'ziadny', r: 'linka' },
      veci: [k(995, 500, 800, ['tulipan', 'ruza', 'ceresna', 'jarny', 'zavoj'], 'broskynove', 260, 1), t(0, 430, 400, 84, 'utrzok', 'ruzova', 'vinova', -2, { rez: 'kurziva' }), n('motyl', 300, 700, 190, -12), n('srdcia', 560, 735, 150, 8)],
    },
  ],
  otec: [
    {
      p: { f: 'polnocna', v: 'kocky', r: 'okno' },
      veci: [n('kakao', 500, 480, 520, 0, 7), n('hviezdicky', 250, 290, 210, -8), n('iskra', 790, 330, 190, 0), t(0, 500, 950, 92, 'listok', 'belasa', 'modra'), n('jezko', 290, 1190, 260, 0), n('javor', 690, 1180, 210, 22), n('stvorlistok', 520, 1235, 130, 10)],
    },
    {
      s: true,
      p: { f: 'kraft', v: 'ziadny', r: 'vetvicky' },
      veci: [e(700, 500, 860, ['oliva', 'eukalypt', 'paprad', 'bobule'], 'prirodne', 427, 2, 1, 'zelena'), n('hviezda', 1210, 760, 210, 10), n('kakao', 190, 770, 250, -6, 4)],
    },
  ],
  jar: [
    {
      p: { f: 'belasa', v: 'ziadny', r: 'znamka' },
      veci: [k(500, 560, 880, ['tulipan', 'narcis', 'ceresna', 'jarny', 'bahniatka'], 'prirodne', 141, 1, -1, 'tmava', { stuha: 2 }), t(0, 500, 1165, 116, 'listok', 'maslova', 'zelena', 0, { rez: 'kurziva' }), n('vcielka', 205, 250, 150, -10), n('motyl', 800, 245, 170, 14)],
    },
    {
      s: true,
      p: { f: 'matova', v: 'listky', t: 'dole', tf: 'kremova' },
      veci: [n('konvalinka', 190, 640, 480, -6), n('snezienka', 410, 660, 430, 4), n('narcis', 300, 850, 230, 0), n('tulipan', 1195, 640, 480, 8), n('tulipan', 1020, 680, 410, -6, 2), n('ceresna', 1115, 870, 190), t(1, 700, 215, 86, 'stuha', 'ruzova', 'zelena'), n('vtacik', 715, 640, 330), n('lienka', 575, 860, 110, 40), n('motyl', 1215, 190, 170, 12)],
    },
  ],
  velkanoc: [
    {
      p: { f: 'maslova', v: 'bodky', t: 'dole', tf: 'matova', tv: 'kvietky' },
      veci: [t(0, 500, 255, 88, 'stuha', 'biela', 'zelena'), n('bahniatka', 170, 690, 560, -14), n('bahniatka', 830, 690, 560, 16, -1, true), n('kosik', 500, 720, 660, 0), n('kuriatko', 240, 1120, 320, -5), n('baranok', 735, 1120, 380, 0), n('kraslica', 480, 1215, 190, 8)],
    },
    {
      s: true,
      p: { f: 'levandulova', v: 'ziadny', r: 'vlnky' },
      veci: [e(480, 500, 780, ['tulipan', 'narcis', 'margareta', 'jarny', 'bahniatka'], 'prirodne', 538, 1, 1, 'fialova'), n('vajicko', 1010, 420, 300, 10, 8), n('kraslica', 1150, 600, 300, -6), n('zajac', 980, 695, 300, -4)],
    },
  ],
  vianoce: [
    {
      p: { f: 'lesna', v: 'vlocky' },
      veci: [e(500, 610, 930, ['vianocna', 'cecina', 'cezmina', 'bobule'], 'vianocne', 105, 1, 0, 'vinova'), n('zvoncek', 500, 1215, 250, 0), n('vlocka', 215, 1220, 170, 10, 13), n('vlocka', 785, 1220, 170, -10, 13)],
    },
    {
      s: true,
      p: { f: 'vinova', v: 'hviezdicky', t: 'dole', tf: 'biela' },
      veci: [n('stromcek', 330, 470, 780, 0), n('darcek', 560, 790, 260, 6, 0), n('darcek', 130, 800, 210, -8, 2), t(1, 930, 350, 88, 'listok', 'kremova', 'zelena'), n('snehuliak', 1140, 700, 430, 3), n('kakao', 800, 800, 200, -4), n('hviezdicky', 660, 170, 150, 10)],
    },
    {
      p: { f: 'kraft', v: 'ziadny', r: 'linka' },
      veci: [n('cecina', 300, 420, 480, -52), n('cecina', 700, 420, 480, 52), n('cecina', 500, 330, 440, 0), n('pernik', 500, 500, 420, 0), n('gula', 245, 620, 210, -8), n('gula', 755, 620, 210, 8, 4), t(3, 500, 890, 96, 'stuha', 'vinova', 'zlata'), n('sviecka', 500, 1170, 320, 0), n('rukavica', 255, 1170, 210, -10), n('rukavica', 745, 1170, 210, 10, 4, true)],
    },
  ],
  novyrok: [
    {
      p: { f: 'polnocna', v: 'luce', r: 'konfety' },
      veci: [n('pripitok', 500, 555, 640, 0), n('iskra', 185, 380, 220, 0), n('iskra', 820, 340, 190, 12), n('hviezdicky', 800, 800, 220, 8), n('hviezdicky', 210, 790, 190, -14), t(0, 500, 1080, 104, 'listok', 'maslova', 'modra')],
    },
    {
      s: true,
      p: { f: 'belasa', v: 'vlocky', t: 'dole', tf: 'biela' },
      veci: [n('snehuliak', 310, 510, 660, -2), t(1, 935, 380, 80, 'stuha', 'polnocna', 'zlata'), n('stvorlistok', 740, 770, 220, 10), n('lienka', 960, 800, 160, -24), n('vtacik', 1185, 745, 280, 0, 0, true), n('vlocka', 1200, 170, 190, 12, 13)],
    },
  ],
  prazdna: [
    { p: { f: 'kremova', r: 'linka' }, veci: [] },
    { s: true, p: { f: 'matova', v: 'bodky', r: 'okno' }, veci: [] },
  ],
}

/** Nová pohľadnica z predlohy. */
export function zPredlohy(pre: Prilezitost, cislo: number, priania: Priania, id: string, cas: number): Karta {
  const p = PREDLOHY[pre][cislo] ?? PREDLOHY[pre][0]!
  return { id, cas, pre, naSirku: p.s === true, p: { ...PAPIER, ...p.p }, veci: p.veci.map((d) => d(priania)).map((v) => ({ ...v, v: naMedze(v.d, v.v) })) }
}

/** Veľkonočná nedeľa (gregoriánsky kalendár). */
function velkaNoc(rok: number): Date {
  const [a, b, c] = [rok % 19, Math.floor(rok / 100), rok % 100]
  const d = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30
  const e2 = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - d - (c % 4)) % 7
  const f = d + e2 - 7 * Math.floor((a + 11 * d + 22 * e2) / 451) + 114
  return new Date(rok, Math.floor(f / 31) - 1, (f % 31) + 1)
}
/** Sviatky, ktoré sú na dosah, idú dopredu; ostatné príležitosti sú stále v rovnakom poradí a prázdna je posledná. */
export function poradiePrilezitosti(dnes: Date): readonly Prilezitost[] {
  const rok = dnes.getFullYear()
  const den = (m: number, d: number) => new Date(rok, m - 1, d)
  const noc = velkaNoc(rok)
  const pred = (d: Date, dni: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + dni)
  const obdobia: readonly (readonly [Prilezitost, Date, Date])[] = [
    ['novyrok', den(12, 26), den(12, 31)],
    ['novyrok', den(1, 1), den(1, 8)],
    ['vianoce', den(11, 24), den(12, 26)],
    ['velkanoc', pred(noc, -24), pred(noc, 1)],
    ['mama', den(4, 24), den(5, 16)],
    ['otec', den(5, 30), den(6, 22)],
    ['jar', den(3, 1), den(5, 20)],
  ]
  const teraz = obdobia.filter(([, od, po]) => dnes >= od && dnes < pred(po, 1)).map(([p]) => p)
  return [...new Set([...teraz, ...PRILEZITOSTI])]
}
