// SPDX-License-Identifier: MPL-2.0
// Pravidlá vykopávok bez kreslenia: čas, jama so skalou a pieskom, skladanie a zoraďovanie. Jama má súradnice 0 až 1.

import { type Nahoda, zamiesaj } from '../nahoda'
import { type Nalez, NALEZY, OBDOBIA, VEK_ZEME } from './data'
import type { B } from './kresba'

// ── čas ──
/** Koľko sekúnd od polnoci by bolo, keby celé dejiny Zeme trvali jeden deň. */
export const sekundaDna = (vek: number): number => Math.round(86400 * (1 - Math.min(VEK_ZEME, Math.max(0, vek)) / VEK_ZEME))
export function hodiny(vek: number): string {
  const s = Math.min(86399, sekundaDna(vek))
  return [s / 3600, (s / 60) % 60, s % 60].map((x) => String(Math.floor(x)).padStart(2, '0')).join(':')
}
export interface Pas {
  readonly hore: number
  readonly dole: number
  readonly po: number
  readonly od: number
}
/** Aký dávny čas je v hĺbke `y`; nad prvou vrstvou je dnešok, pod poslednou vznik Zeme. */
export function vekVHlbke(y: number, pasy: readonly Pas[]): number {
  const p = pasy.find((x) => y < x.dole)
  if (!p) return VEK_ZEME
  return p.po + (p.od - p.po) * Math.max(0, Math.min(1, (y - p.hore) / (p.dole - p.hore)))
}
/** Kam sa posunúť, aby bol pod čiarou tento čas. */
export function hlbkaVeku(vek: number, pasy: readonly Pas[]): number {
  const p = pasy.find((x) => vek < x.od) ?? pasy.at(-1)!
  return p.hore + (p.dole - p.hore) * Math.max(0, Math.min(1, (vek - p.po) / (p.od - p.po)))
}

// ── jama ──
export const MRIEZKA = 30
/** Dosah štetca. */
export const STETEC = 0.11
const TVRDOST = 2
export interface Platna {
  readonly b: readonly B[]
  readonly stred: B
  /** Koľko úderov ešte vydrží; 0 a menej = už tam nie je. */
  zdravie: number
}
export interface Jama {
  readonly platne: Platna[]
  /** Koľko piesku ostáva v políčku, 1 až 0. */
  readonly piesok: Float32Array
}
/** Platne skaly: pokrivená mriežka, v ktorej susedia majú spoločný okraj. */
export function novaJama(skala: number, r: Nahoda): Jama {
  const n = 4
  const odchylka = (k: number) => (r() - 0.5) * k
  const rohy = Array.from({ length: n + 1 }, (_, j) => Array.from({ length: n + 1 }, (_, i): B => [i / n + (i % n ? odchylka(0.13) : 0), j / n + (j % n ? odchylka(0.13) : 0)]))
  const medzi = (a: B, b: B, okraj: boolean): B => [(a[0] + b[0]) / 2 + (okraj ? 0 : odchylka(0.07)), (a[1] + b[1]) / 2 + (okraj ? 0 : odchylka(0.07))]
  const vodorovne = Array.from({ length: n + 1 }, (_, j) => Array.from({ length: n }, (_, i) => medzi(rohy[j]![i]!, rohy[j]![i + 1]!, j % n === 0)))
  const zvislo = Array.from({ length: n }, (_, j) => Array.from({ length: n + 1 }, (_, i) => medzi(rohy[j]![i]!, rohy[j + 1]![i]!, i % n === 0)))
  const vsetky = Array.from({ length: n * n }, (_, k): Platna => {
    const [i, j] = [k % n, Math.floor(k / n)]
    const b = [rohy[j]![i]!, vodorovne[j]![i]!, rohy[j]![i + 1]!, zvislo[j]![i + 1]!, rohy[j + 1]![i + 1]!, vodorovne[j + 1]![i]!, rohy[j + 1]![i]!, zvislo[j]![i]!]
    return { b, stred: [b.reduce((s, x) => s + x[0], 0) / 8, b.reduce((s, x) => s + x[1], 0) / 8], zdravie: TVRDOST }
  })
  return { platne: zamiesaj(vsetky, r).slice(0, Math.round(skala * n * n)), piesok: new Float32Array(MRIEZKA * MRIEZKA).fill(1) }
}
export function vnutri([x, y]: B, b: readonly B[]): boolean {
  let je = false
  for (let i = 0, j = b.length - 1; i < b.length; j = i++) {
    const [[ax, ay], [bx, by]] = [b[i]!, b[j]!]
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) je = !je
  }
  return je
}
export const podSkalou = (j: Jama, b: B): Platna | undefined => j.platne.find((p) => p.zdravie > 0 && vnutri(b, p.b))

export type Uder = { readonly druh: 'jemne' } | { readonly druh: 'praskla' | 'odpadla'; readonly odpadli: readonly Platna[]; readonly platna: Platna }
/** Úder kladivkom: platňa pod ním praskne alebo odpadne, susedné trochu povolia. Mimo skaly sa kladivkom nebúcha. */
export function udri(j: Jama, b: B): Uder {
  const p = podSkalou(j, b)
  if (!p) return { druh: 'jemne' }
  const odpadli: Platna[] = []
  for (const x of j.platne) {
    if (x.zdravie <= 0) continue
    x.zdravie -= x === p ? 1 : Math.hypot(x.stred[0] - p.stred[0], x.stred[1] - p.stred[1]) < 0.32 ? 0.35 : 0
    if (x.zdravie <= 0) odpadli.push(x)
  }
  return { druh: odpadli.includes(p) ? 'odpadla' : 'praskla', odpadli, platna: p }
}
const stredPolicka = (i: number): B => [((i % MRIEZKA) + 0.5) / MRIEZKA, (Math.floor(i / MRIEZKA) + 0.5) / MRIEZKA]
/** Miesta, na ktoré sa štetec po ceste pritlačí; rovnaké používa kresba. */
export function odtlacky(a: B, b: B): readonly B[] {
  const k = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / (STETEC * 0.3)))
  return Array.from({ length: k }, (_, i): B => [a[0] + ((b[0] - a[0]) * (i + 1)) / k, a[1] + ((b[1] - a[1]) * (i + 1)) / k])
}
/** Ťah štetcom; vráti, koľko piesku odišlo (v políčkach). Pod skalu sa nedostane. */
export function omet(j: Jama, a: B, b: B, sila = 0.12): number {
  let prec = 0
  for (const t of odtlacky(a, b)) {
    for (let i = 0; i < j.piesok.length; i++) {
      const s = stredPolicka(i)
      const d = Math.hypot(s[0] - t[0], s[1] - t[1]) / STETEC
      if (d >= 1 || j.piesok[i]! < 0.01 || podSkalou(j, s)) continue
      const ubudlo = j.piesok[i]! * sila * (1 - d * d)
      j.piesok[i]! -= ubudlo
      prec += ubudlo
    }
  }
  return prec
}
const CIEL = Array.from({ length: MRIEZKA * MRIEZKA }, (_, i) => i).filter((i) => Math.hypot(stredPolicka(i)[0] - 0.5, stredPolicka(i)[1] - 0.5) < 0.47)
/** Ako veľmi je nález odkrytý, 0 až 1. Kúty jamy sa nerátajú. */
export const odkryte = (j: Jama): number => CIEL.reduce((n, i) => n + 1 - Math.max(0, (j.piesok[i]! - 0.16) / 0.84), 0) / CIEL.length
export const HOTOVO = 0.9
/** Jeden krok pre toho, kto neťahá prstom: najprv skala, potom najzasypanejšie miesto. */
export function poKusku(j: Jama): { readonly druh: 'kladivko'; readonly kam: B; readonly uder: Uder } | { readonly druh: 'stetec'; readonly od: B; readonly kam: B } {
  const p = j.platne.filter((x) => x.zdravie > 0).sort((a, b) => a.zdravie - b.zdravie || Math.hypot(a.stred[0] - 0.5, a.stred[1] - 0.5) - Math.hypot(b.stred[0] - 0.5, b.stred[1] - 0.5))[0]
  if (p) return { druh: 'kladivko', kam: p.stred, uder: udri(j, p.stred) }
  let [naj, kde] = [-1, 0]
  for (const i of CIEL) {
    const s = stredPolicka(i)
    let v = 0
    for (const k of CIEL) if (Math.hypot(stredPolicka(k)[0] - s[0], stredPolicka(k)[1] - s[1]) < STETEC) v += j.piesok[k]!
    if (v > naj) [naj, kde] = [v, i]
  }
  const s = stredPolicka(kde)
  const [od, kam]: [B, B] = [[s[0] - 0.11, s[1] + 0.03], [s[0] + 0.11, s[1] - 0.03]]
  for (let i = 0; i < 3; i++) omet(j, i % 2 ? kam : od, i % 2 ? od : kam, 0.26)
  return { druh: 'stetec', od, kam }
}

// ── skladanie kostry ──
/** Diel prischne, keď je jeho stred dosť blízko; malým dielom sa odpustí rovnako veľa. */
export const sadne = (kde: B, ciel: B): boolean => Math.hypot(kde[0] - ciel[0], kde[1] - ciel[1]) < 78

// ── zoraď od najstaršieho ──
/** Nálezy z rôznych období, aby bolo poradie jednoznačné; zamiešané. */
export function ulohaPoradia(r: Nahoda, kolko = 5): readonly Nalez[] {
  const obdobia = zamiesaj(OBDOBIA.filter((o) => NALEZY.some((n) => n.obdobie === o.id)), r).slice(0, kolko)
  return obdobia.map((o) => zamiesaj(NALEZY.filter((n) => n.obdobie === o.id), r)[0]!)
}
export const najstarsi = (z: readonly Nalez[]): Nalez => z.reduce((a, b) => (b.vek > a.vek ? b : a))
