// SPDX-License-Identifier: MPL-2.0
// Genetik: vymyslené chlpáčiky s ozajstnou dedičnosťou. Každá vlastnosť má dve alely, po jednej od každého rodiča; veľké
// písmeno prevláda, pri farbe sa obe zmiešajú. Čisté funkcie.

import { cele, type Nahoda } from '../nahoda'

export const GENY = ['farba', 'rohy', 'bodky', 'usi', 'chvost', 'srst'] as const
export type Gen = (typeof GENY)[number]
/** `true` je prevládajúca alela: modrá, bez rohov, bodky, okrúhle uši, dlhý chvost, hladká srsť. */
export type Alely = readonly [boolean, boolean]
export type Genotyp = Readonly<Record<Gen, Alely>>

/** Čo vidno: 0 = dve prevládajúce alebo prevládajúca so skrytou, 1 = dve skryté; farba má tri podoby (modrá, zelená, žltá). */
export interface Vzhlad {
  readonly farba: 'modra' | 'zelena' | 'zlta'
  readonly rohy: boolean
  readonly bodky: boolean
  /** okrúhle */
  readonly usi: boolean
  /** dlhý */
  readonly chvost: boolean
  /** strapatá */
  readonly srst: boolean
}
export interface Chlpacik {
  readonly id: number
  readonly g: Genotyp
  readonly generacia: number
}

const ma = ([a, b]: Alely) => a || b
export function vzhlad(g: Genotyp): Vzhlad {
  const kolko = Number(g.farba[0]) + Number(g.farba[1])
  return { farba: kolko === 2 ? 'modra' : kolko === 1 ? 'zelena' : 'zlta', rohy: !ma(g.rohy), bodky: ma(g.bodky), usi: ma(g.usi), chvost: ma(g.chvost), srst: !ma(g.srst) }
}
export const potomok = (mama: Genotyp, otec: Genotyp, r: Nahoda): Genotyp => Object.fromEntries(GENY.map((gen): [Gen, Alely] => [gen, [mama[gen][cele(2, r)]!, otec[gen][cele(2, r)]!]])) as unknown as Genotyp

/** Tabuľka kríženia: štyri rovnako pravdepodobné dvojice alel. */
export const kriz = (mama: Genotyp, otec: Genotyp, gen: Gen): readonly Alely[] => mama[gen].flatMap((a) => otec[gen].map((b): Alely => [a, b]))
/** Z koľkých zo štyroch vyjde žiadaná podoba. */
export const kolkoZoStyroch = (mama: Genotyp, otec: Genotyp, gen: Gen, chcem: Vzhlad[Gen]): number =>
  kriz(mama, otec, gen).filter((a) => vzhlad({ ...mama, [gen]: a })[gen] === chcem).length

/** Skratka genotypu na zápis úloh: poradie ako GENY, veľké písmeno prevláda, napr. „Mm RR bb Uu CC HH“. */
export function zoSkratky(s: string): Genotyp {
  const casti = s.split(' ')
  return Object.fromEntries(GENY.map((gen, i): [Gen, Alely] => [gen, [...casti[i]!].map((z) => z === z.toUpperCase()) as unknown as Alely])) as unknown as Genotyp
}
export const doSkratky = (g: Genotyp): string => GENY.map((gen, i) => g[gen].map((a) => (a ? 'MRBUCH'[i]! : 'mrbuch'[i]!)).join('')).join(' ')

export type Ziadost = Partial<Vzhlad>
export const sedi = (v: Vzhlad, z: Ziadost): boolean => (Object.keys(z) as Gen[]).every((k) => v[k] === z[k])

export interface UlohaG {
  readonly id: string
  readonly stado: readonly string[]
  readonly chcem: Ziadost
  /** Koľko takých má byť v jednom vrhu; 4 znamená, že rodičia musia byť čistí. */
  readonly naraz: 1 | 4
  /** Na koľko vrhov sa to dá stihnúť s rozumom; do toľkých sú tri hviezdy. */
  readonly vrhov: number
}
export const ULOHY_G: readonly UlohaG[] = [
  { id: 'zelena', stado: ['MM RR bb UU CC HH', 'mm RR bb UU CC HH'], chcem: { farba: 'zelena' }, naraz: 1, vrhov: 1 },
  { id: 'zlta', stado: ['Mm RR bb UU CC HH', 'Mm RR bb UU CC HH'], chcem: { farba: 'zlta' }, naraz: 1, vrhov: 2 },
  { id: 'rohy', stado: ['MM Rr bb UU CC HH', 'MM Rr bb UU CC HH'], chcem: { rohy: true }, naraz: 1, vrhov: 2 },
  { id: 'ciste', stado: ['Mm RR bb UU CC HH', 'Mm RR bb UU CC HH', 'MM RR bb UU CC HH'], chcem: { farba: 'modra' }, naraz: 4, vrhov: 3 },
  { id: 'skryte', stado: ['mm RR bb Uu CC HH', 'mm RR bb UU CC HH', 'mm RR bb Uu CC HH'], chcem: { usi: false }, naraz: 1, vrhov: 3 },
  { id: 'bodky', stado: ['MM RR Bb UU CC HH', 'mm RR bb UU CC HH'], chcem: { farba: 'zlta', bodky: true }, naraz: 1, vrhov: 3 },
  { id: 'modryRohac', stado: ['MM RR bb UU CC HH', 'mm rr bb UU CC HH'], chcem: { farba: 'modra', rohy: true }, naraz: 1, vrhov: 5 },
  { id: 'strapac', stado: ['mm RR bb UU Cc Hh', 'mm RR bb UU Cc Hh'], chcem: { chvost: false, srst: true }, naraz: 1, vrhov: 5 },
  { id: 'vystava', stado: ['Mm Rr BB UU CC Hh', 'mm Rr bb Uu CC Hh'], chcem: { farba: 'zlta', rohy: true, bodky: true, srst: true }, naraz: 1, vrhov: 8 },
  { id: 'sampion', stado: ['MM Rr bb Uu Cc HH', 'Mm RR Bb Uu CC Hh', 'mm Rr bb UU Cc Hh'], chcem: { farba: 'modra', rohy: true, bodky: true, usi: false, chvost: false }, naraz: 1, vrhov: 14 },
]
export const MIEST = 8
export const VRH = 4

/** Ako dobre to človek zvládol: tri hviezdy do `vrhov`, dve do dvojnásobku, inak jedna. */
export const hviezdy = (u: UlohaG, vrhov: number): 1 | 2 | 3 => (vrhov <= u.vrhov ? 3 : vrhov <= u.vrhov * 2 ? 2 : 1)

/** Kto sa hodí na chov: koľko z alel, ktoré treba, má. Slúži pomoci aj skúške, že sa úloha dá vyhrať. */
export function vhodnost(g: Genotyp, z: Ziadost): number {
  let n = 0
  for (const [gen, chcem] of Object.entries(z) as [Gen, Vzhlad[Gen]][]) {
    const velkych = Number(g[gen][0]) + Number(g[gen][1])
    if (gen === 'farba') n += chcem === 'modra' ? velkych : chcem === 'zlta' ? 2 - velkych : 1
    else if ((gen === 'bodky' || gen === 'usi' || gen === 'chvost') === chcem) n += velkych > 0 ? 1.5 + velkych * 0.25 : 0
    else n += 2 - velkych
  }
  return n
}
/** Ktoré alely treba: `true` veľkú, `false` malú, a koľko. */
const treba = (gen: Gen, chcem: Vzhlad[Gen]): { readonly velka: boolean; readonly kolko: 1 | 2 } | undefined =>
  gen === 'farba' ? (chcem === 'zelena' ? undefined : { velka: chcem === 'modra', kolko: 2 }) : gen === 'rohy' || gen === 'srst' ? { velka: !chcem, kolko: chcem ? 2 : 1 } : { velka: !!chcem, kolko: chcem ? 1 : 2 }
/** Koľko z potrebných alel by mláďa tejto dvojice pri najväčšom šťastí malo. */
const moznost = (a: Genotyp, b: Genotyp, z: Ziadost): number =>
  (Object.entries(z) as [Gen, Vzhlad[Gen]][]).reduce((n, [gen, chcem]) => {
    const t = treba(gen, chcem)
    const m = t ? Math.min(t.kolko, Number(a[gen].includes(t.velka)) + Number(b[gen].includes(t.velka))) / t.kolko : Number(kolkoZoStyroch(a, b, gen, chcem) > 0)
    // Bez niektorej potrebnej alely by sa dvojica k cieľu nikdy nedostala.
    return n + (m || -3)
  }, 0)

/** Najlepšia dvojica zo stáda: tá, ktorá môže mať žiadané mláďa hneď, inak tá, ktorá spojí najviac potrebných alel. */
export function najlepsiPar(stado: readonly Chlpacik[], z: Ziadost): readonly [Chlpacik, Chlpacik] | undefined {
  let naj: readonly [Chlpacik, Chlpacik] | undefined
  let bodov = -1
  for (let i = 0; i < stado.length; i++)
    for (let j = i + 1; j < stado.length; j++) {
      const [a, b] = [stado[i]!, stado[j]!]
      const nadej = (Object.entries(z) as [Gen, Vzhlad[Gen]][]).reduce((p, [gen, chcem]) => (p * kolkoZoStyroch(a.g, b.g, gen, chcem)) / 4, 1)
      const n = moznost(a.g, b.g, z) * 12 + (nadej > 0 ? 40 + 4 * Math.log2(nadej) : 0) + vhodnost(a.g, z) + vhodnost(b.g, z)
      if (n > bodov) ((bodov = n), (naj = [a, b]))
    }
  return naj
}
/** Koho si nechať, aby sa nestratila žiadna potrebná alela: najvhodnejší, ale z každej alely aspoň jeden nositeľ. */
export function vyberChov(vsetci: readonly Chlpacik[], z: Ziadost, miest = MIEST): readonly Chlpacik[] {
  const poradie = [...vsetci].sort((a, b) => vhodnost(b.g, z) - vhodnost(a.g, z) || a.id - b.id)
  const povinni = new Set<Chlpacik>()
  for (const [gen, chcem] of Object.entries(z) as [Gen, Vzhlad[Gen]][]) {
    const t = treba(gen, chcem)
    for (const velka of t ? [t.velka] : [true, false]) {
      const nositel = poradie.find((c) => c.g[gen].includes(velka))
      if (nositel) povinni.add(nositel)
    }
  }
  return [...povinni, ...poradie.filter((c) => !povinni.has(c))].slice(0, miest)
}

// ── DNA ──
export const PISMENA = ['A', 'T', 'C', 'G'] as const
export type Pismeno = (typeof PISMENA)[number]
export const PAR: Readonly<Record<Pismeno, Pismeno>> = { A: 'T', T: 'A', C: 'G', G: 'C' }
/** Náhodné vlákno, v ktorom nie sú tri rovnaké písmená za sebou. */
export function vlakno(dlzka: number, r: Nahoda): readonly Pismeno[] {
  const v: Pismeno[] = []
  while (v.length < dlzka) {
    const p = PISMENA[cele(4, r)]!
    if (v.at(-1) !== p || v.at(-2) !== p) v.push(p)
  }
  return v
}
/** Dvojvlákno s niekoľkými preklepmi; vráti aj to, kde sú. */
export function sPreklepmi(horne: readonly Pismeno[], kolko: number, r: Nahoda): { readonly dolne: readonly Pismeno[]; readonly chyby: readonly number[] } {
  const dolne = horne.map((p) => PAR[p])
  const chyby: number[] = []
  while (chyby.length < kolko) {
    const i = cele(horne.length, r)
    if (chyby.includes(i)) continue
    chyby.push(i)
    const ine = PISMENA.filter((p) => p !== PAR[horne[i]!])
    dolne[i] = ine[cele(ine.length, r)]!
  }
  return { dolne, chyby: chyby.sort((a, b) => a - b) }
}

export function overStado(x: unknown): readonly Chlpacik[] | undefined {
  if (!Array.isArray(x) || x.length === 0 || x.length > MIEST) return undefined
  const dobre = (x as Partial<Chlpacik>[]).every((c) => typeof c?.id === 'number' && typeof c.generacia === 'number' && GENY.every((gen) => Array.isArray(c.g?.[gen]) && c.g[gen].length === 2 && c.g[gen].every((a) => typeof a === 'boolean')))
  return dobre && new Set((x as Chlpacik[]).map((c) => c.id)).size === x.length ? (x as readonly Chlpacik[]) : undefined
}
