// SPDX-License-Identifier: MPL-2.0
// Skladanie stroja: kam sa súčiastka zmestí, čo ostáva v poličke, otáčanie, pomoc a uložený stroj. Čisté funkcie.

import { DRUHY, type Druh, KOSIK, kosinus, LOPTA_R, type Scena, SIRKA, sinus, STOL, stupne, type Suciastka, TVARY, ZAVAZIE_R } from './logika'

export type Policka = Partial<Readonly<Record<Druh, number>>>
/** Otočený obdĺžnik: stred, polovičné rozmery, uhol v stupňoch. */
type Obdlznik = readonly [x: number, y: number, hw: number, hh: number, uhol: number]
/** O koľko sa smú súčiastky prekryť, aby sa dali položiť tesne k sebe. */
const VOLA = 0.7

function obrys({ druh, x, y, uhol }: Suciastka): Obdlznik {
  const { hw, hh } = TVARY[druh]
  return [x, y, hw, hh, druh === 'pas' || druh === 'hojdacka' ? 0 : uhol]
}

function pretinaju(a: Obdlznik, b: Obdlznik): boolean {
  const osi = [a, b].map(([, , , , u]) => [kosinus(stupne(u)), sinus(stupne(u))] as const)
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]]
  for (const [c, s] of osi) {
    for (const [ox, oy] of [[c, s], [-s, c]] as const) {
      const dosah = [a, b].reduce((n, t, i) => n + t[2] * Math.abs(osi[i]![0] * ox + osi[i]![1] * oy) + t[3] * Math.abs(-osi[i]![1] * ox + osi[i]![0] * oy), 0)
      if (Math.abs(dx * ox + dy * oy) >= dosah - VOLA) return false
    }
  }
  return true
}

/** Čo na stene už je a uhnúť sa to nedá. */
function pevneObrysy(scena: Scena): Obdlznik[] {
  const [kx, ky] = scena.kosik
  return [
    [kx, ky - KOSIK.v / 2, KOSIK.hw + KOSIK.stena, KOSIK.v / 2, 0],
    [scena.lopta[0], scena.lopta[1], LOPTA_R, LOPTA_R, 0],
    ...(scena.zavazia ?? []).map(([x, y]): Obdlznik => [x, y, ZAVAZIE_R, ZAVAZIE_R, 0]),
    ...(scena.steny ?? []).map(([x, y, w, h, u = 0]): Obdlznik => [x, y, w / 2, h / 2, u]),
    ...(scena.dvierka ?? []).map((d): Obdlznik => [d.x, d.y, d.sirka / 2, 1, d.uhol ?? 0]),
    ...(scena.pevne ?? []).map(obrys),
  ]
}

/** Zmestí sa súčiastka na stenu tak, aby sa s ničím nekrížila? */
export function zmestiSa(scena: Scena, ostatne: readonly Suciastka[], s: Suciastka): boolean {
  const o = obrys(s)
  const [x, y, hw, hh, u] = o
  const [c, si] = [Math.abs(kosinus(stupne(u))), Math.abs(sinus(stupne(u)))]
  const [sx, sy] = [hw * c + hh * si - VOLA, hw * si + hh * c - VOLA]
  if (x < sx || x > SIRKA - sx || y < sy || y > STOL - sy) return false
  return ![...pevneObrysy(scena), ...ostatne.map(obrys)].some((p) => pretinaju(o, p))
}

/** Najbližšie miesto, kam sa súčiastka zmestí; prst nebýva presný. */
export function najblizsie(scena: Scena, ostatne: readonly Suciastka[], s: Suciastka, daleko = 9): Suciastka | undefined {
  const [x, y] = [Math.round(s.x), Math.round(s.y)]
  let naj: Suciastka | undefined
  let najd = Infinity
  for (let dx = -daleko; dx <= daleko; dx++) {
    for (let dy = -daleko; dy <= daleko; dy++) {
      const d = dx * dx + dy * dy
      if (d >= najd || d > daleko * daleko) continue
      const t = { ...s, x: x + dx, y: y + dy }
      if (!zmestiSa(scena, ostatne, t)) continue
      naj = t
      najd = d
    }
  }
  return naj
}

/** Ďalšia poloha v smere hodín (alebo naspäť), v ktorej sa súčiastka zmestí. */
export function otocena(scena: Scena, ostatne: readonly Suciastka[], s: Suciastka, smer: 1 | -1 = 1): Suciastka | undefined {
  const { po, poloh } = TVARY[s.druh]
  for (let i = 1; i < poloh; i++) {
    const t = { ...s, uhol: srovnaj(s.druh, s.uhol + smer * po * i) }
    if (zmestiSa(scena, ostatne, t)) return t
  }
  return undefined
}
/** Uhol v rozsahu, v ktorom súčiastka vyzerá rôzne: rampa po polobrate vyzerá rovnako. */
export function srovnaj(druh: Druh, uhol: number): number {
  const { po, poloh } = TVARY[druh]
  const kolo = po * poloh
  return kolo === 0 ? 0 : ((Math.round(uhol / po) * po) % kolo + kolo) % kolo
}

/** Uhol, v akom súčiastka vyjde z poličky. */
export const ZACIATOK: Readonly<Record<Druh, number>> = { rampa: 15, pruzina: 0, trampolina: 0, pas: 0, vetrak: 0, domino: 0, hojdacka: 0, balonik: 0, tlacidlo: 0 }

export function ostava(policka: Policka, stroj: readonly Suciastka[], druh: Druh): number {
  return (policka[druh] ?? 0) - stroj.filter((s) => s.druh === druh).length
}

const sedi = (a: Suciastka, b: Suciastka) => a.druh === b.druh && a.uhol === b.uhol && Math.abs(a.x - b.x) <= 1 && Math.abs(a.y - b.y) <= 1
/** Prvá súčiastka riešenia, ktorá v stroji ešte nie je na svojom mieste. */
export const pomoc = (riesenie: readonly Suciastka[], stroj: readonly Suciastka[]): Suciastka | undefined => riesenie.find((r) => !stroj.some((s) => sedi(r, s)))

/** Uložený stroj z inej verzie: čo nesedí, sa vynechá. */
export function overStroj(scena: Scena, policka: Policka, x: unknown): Suciastka[] {
  const stroj: Suciastka[] = []
  for (const v of Array.isArray(x) ? x : []) {
    if (typeof v !== 'object' || v === null) continue
    const { druh, x: sx, y: sy, uhol } = v as Partial<Record<keyof Suciastka, unknown>>
    if (!DRUHY.includes(druh as Druh) || ![sx, sy, uhol].every(Number.isFinite)) continue
    const s: Suciastka = { druh: druh as Druh, x: sx as number, y: sy as number, uhol: srovnaj(druh as Druh, uhol as number) }
    if (ostava(policka, stroj, s.druh) > 0 && zmestiSa(scena, stroj, s)) stroj.push(s)
  }
  return stroj
}
