// SPDX-License-Identifier: MPL-2.0
// Pravidlá Záhradky (0030). Čo je v dokumente, hovorí jadro; koľko kvapiek kto má a ako ďaleko rastlinka je, sa vždy
// počíta z nich, nikde sa neukladá súčet. Preto sa dvaja naraz nikdy neprepíšu.

import type { Datum, IdClena, Karticka, MiestoOzdoby, Polozka, Pripomienka, StavZahrady, Termin, ZasadenaRastlina } from '@poznamkovnik/jadro'
import { denSuboru } from '../../../lib/cas'

/** Id rastlín sú natrvalo: sú v dokumente aj v menách obrázkov hra-<id>-<1 až 4>.webp. */
export const RASTLINY = ['slnecnica', 'rajciak', 'jahoda', 'tulipan', 'tekvica', 'jablon', 'levandula', 'mrkva', 'ruza'] as const
export type IdRastliny = (typeof RASTLINY)[number]
export const jeRastlina = (id: string): id is IdRastliny => (RASTLINY as readonly string[]).includes(id)

/** Od koľkej kvapky je ktoré štádium. Prvá kvapka je darček k zasadeniu, preto sa hneď prvý deň niečo stane. */
export const PRAHY = [0, 1, 4, 9] as const
export const DORASTENA = 9
export type Stadium = 1 | 2 | 3 | 4
export const stadium = (kvapiek: number): Stadium => PRAHY.filter((p) => kvapiek >= p).length as Stadium
/** Kde medzi dvoma štádiami rastlinka je, 0 až 1: každá kvapka ju aspoň trochu zväčší. */
export function kusCesty(kvapiek: number): number {
  const s = stadium(kvapiek)
  return s === 4 ? 1 : (kvapiek - PRAHY[s - 1]!) / (PRAHY[s]! - PRAHY[s - 1]!)
}

export const NAJVIAC_DENNE = 3
/** Nevyliata kvapka počká, aby víkend mimo telefónu nič nepokazil. */
export const CAKA_DNI = 7

// ───────── Ozdoby ─────────

/** Od koľkej spoločnej kvapky rodina ozdobu má. Id sú natrvalo. */
export const OZDOBY = [
  ['motyle', 4], ['lampas', 10], ['budka', 18], ['jezko', 28], ['lavicka', 40], ['strasiak', 54], ['jazierko', 70], ['vcelin', 88], ['mostik', 108], ['hojdacka', 130], ['sklenik', 155],
] as const
export type IdOzdoby = (typeof OZDOBY)[number][0]
export const odomknute = (kvapiek: number): readonly IdOzdoby[] => OZDOBY.filter(([, od]) => kvapiek >= od).map(([id]) => id)

// ───────── Rastlinky ─────────

const kluc = (r: Pick<ZasadenaRastlina, 'clen' | 'cislo'>): string => `${r.clen}|${r.cislo}`

/** Koľko kvapiek dostala rastlinka. */
export const kvapiek = (s: StavZahrady, r: Pick<ZasadenaRastlina, 'clen' | 'cislo'>): number => s.kvapky.filter((k) => kluc(k) === kluc(r)).length
/** Čo členovi práve rastie. */
export const naZahone = (s: StavZahrady, clen: IdClena): ZasadenaRastlina | undefined => s.rastliny.filter((r) => r.clen === clen && r.obrate === undefined).at(-1)
export const album = (s: StavZahrady): readonly ZasadenaRastlina[] => s.rastliny.filter((r) => r.obrate !== undefined).sort((a, b) => (a.obrate! < b.obrate! ? 1 : a.obrate! > b.obrate! ? -1 : b.cislo - a.cislo))
/** Všetky kvapky rodiny. Obratá rastlinka stojí vždy rovnako, takže staré kvapky netreba čítať ani pamätať. */
export function spolocneKvapky(s: StavZahrady): number {
  const rastu = s.rastliny.filter((r) => r.obrate === undefined)
  return album(s).length * DORASTENA + rastu.reduce((n, r) => n + Math.min(DORASTENA, kvapiek(s, r)), 0)
}

// ───────── Z čoho je kvapka ─────────

/** Jedna dokončená vec. `odtlacok` nič neprezradí: je to len krátke číslo z Id. */
export interface Udalost {
  readonly den: Datum
  readonly odtlacok: string
}

/** FNV-1a na šesť znakov. Nie je to šifra, len rovnaký krátky názov tej istej veci na každom zariadení. */
export function odtlacok(co: string): string {
  let h = 0x811c9dc5
  for (let i = 0; i < co.length; i++) h = Math.imul(h ^ co.charCodeAt(i), 0x01000193) >>> 0
  return h.toString(36).padStart(7, '0').slice(-6)
}
const den = (cas: number): Datum => denSuboru(new Date(cas))
const vec = (cas: number, co: string): Udalost => ({ den: den(cas), odtlacok: odtlacok(co) })

/** Opakovaná pripomienka po „Hotovo“ len posunie dátum a nepovie, kto ju vybavil; patrí tomu, komu je, inak tomu, kto ju založil. */
export const zPripomienok = (p: readonly Pripomienka[], ja: IdClena): readonly Udalost[] =>
  p.flatMap((x) => {
    if (x.hotovo_kto === ja && x.hotovo_kedy !== undefined) return [vec(x.hotovo_kedy, x.id)]
    const { zmena_datumu: z } = x
    return x.opakovanie !== undefined && z !== undefined && z.kto === undefined && (x.komu ?? x.vytvoril) === ja ? [vec(z.kedy, `${x.id}|${den(z.kedy)}`)] : []
  })
export const zTerminov = (t: readonly Termin[], ja: IdClena): readonly Udalost[] => t.flatMap((x) => x.vybavenia.filter((v) => v.kto === ja).map((v) => vec(v.kedy, `${x.id}|${den(v.kedy)}`)))
/** Celý nákup z jedného zoznamu za deň je jedna vec, nie každé mlieko zvlášť. */
export const klucNakupu = (zoznam: string, d: Datum): string => `${zoznam}|nakup|${d}`
export const zNakupu = (zoznam: string, polozky: readonly Polozka[], ja: IdClena): readonly Udalost[] =>
  [...new Set(polozky.filter((p) => p.odskrtnute && p.odskrtol === ja && p.odskrtnute_kedy !== undefined).map((p) => den(p.odskrtnute_kedy!)))].map((d) => ({ den: d, odtlacok: odtlacok(klucNakupu(zoznam, d)) }))
/** Pochvala, ktorú som dal alebo dostal, a kroky mojich výziev. Nálepka nemá dátum, preto platia najviac posledné tri. */
export const zKarticiek = (k: readonly Karticka[], ja: IdClena): readonly Udalost[] =>
  k.flatMap((x) => {
    if (x.druh === 'pochvala') return x.komu === ja || x.vytvoril === ja ? [vec(x.vytvorene, x.id)] : []
    const n = x.druh === 'vyzva' ? Object.keys(x.nalepky?.[ja] ?? {}).length : 0
    return Array.from({ length: Math.min(n, NAJVIAC_DENNE) }, (_, i) => vec(x.upravene, `${x.id}|${n - i}`))
  })

/** Darček k zasadeniu; nerobí sa z ničoho, do troch denne sa neráta. Bez Id člena: v rodine mám iné a vyliaty darček by sa po prenose vrátil. */
export const darcek = (r: Pick<ZasadenaRastlina, 'cislo' | 'zasadene'>): string => `${r.zasadene}|${odtlacok(`darcek|${r.cislo}`)}`

const posunDen = (d: Datum, o: number): Datum => {
  const [r, m, x] = d.split('-').map(Number) as [number, number, number]
  return denSuboru(new Date(r, m - 1, x + o))
}
export const odKedy = (dnes: Datum): Datum => posunDen(dnes, -(CAKA_DNI - 1))

/**
 * Kľúče kvapiek, ktoré človek ešte má. Kvapky dávajú až veci od dňa, keď si prvý raz niečo zasadil; z jednej veci je vždy
 * len jedna a z jedného dňa najviac tri.
 */
export function mojeKvapky(udalosti: readonly Udalost[], s: StavZahrady, ja: IdClena, dnes: Datum): readonly string[] {
  const moje = s.rastliny.filter((r) => r.clen === ja)
  const prva = moje[0]
  if (prva === undefined) return []
  const darceky = moje.map(darcek)
  const vyliate = new Set(s.kvapky.filter((k) => k.kto === ja).map((k) => k.kluc))
  /** Tá istá vec iný deň (znova odškrtnutá, posunutý čas) už kvapku nedá. */
  const pouzite = new Set([...vyliate].map((k) => k.slice(11)))
  const od = odKedy(dnes) > prva.zasadene ? odKedy(dnes) : prva.zasadene
  const dni = new Map<Datum, string[]>()
  for (const u of [...udalosti].sort((a, b) => (a.den < b.den ? -1 : a.den > b.den ? 1 : a.odtlacok < b.odtlacok ? -1 : 1))) {
    if (u.den < od || u.den > dnes || pouzite.has(u.odtlacok)) continue
    pouzite.add(u.odtlacok)
    dni.set(u.den, [...(dni.get(u.den) ?? []), `${u.den}|${u.odtlacok}`])
  }
  const zoDni = [...dni].flatMap(([d, kluce]) => kluce.slice(0, Math.max(0, NAJVIAC_DENNE - [...vyliate].filter((k) => k.startsWith(d) && !darceky.includes(k)).length)))
  return [...darceky.filter((k) => !vyliate.has(k) && k.slice(0, 10) >= odKedy(dnes)), ...zoDni]
}

// ───────── Kde čo na obrazovke stojí ─────────

export interface Miesto {
  readonly x: number
  readonly y: number
  /** Vzadu menšie. */
  readonly mierka: number
}

/** Záhony v miernej perspektíve; posledný je vpredu v strede a patrí tomu, kto sa pozerá. `x` a `y` sú podiel trávnika. */
export function rozmiestni(n: number, naSirku: boolean): readonly Miesto[] {
  if (n <= 0) return []
  const vRade = naSirku ? (n <= 6 ? 5 : 6) : n <= 5 ? 2 : 3
  const rady: number[] = []
  for (let zostava = n - 1; zostava > 0; zostava -= vRade) rady.unshift(Math.min(vRade, zostava))
  // Vzadu je ich radšej menej než vpredu.
  if (rady.length > 1 && naSirku) {
    const spolu = rady.reduce((a, b) => a + b, 0)
    rady.splice(0, rady.length, Math.floor(spolu / rady.length), ...rady.slice(1).map((_, i, z) => Math.floor((spolu - Math.floor(spolu / rady.length)) / z.length) + (i === z.length - 1 ? (spolu - Math.floor(spolu / rady.length)) % z.length : 0)))
  }
  rady.push(1)
  const posledny = rady.length - 1
  return rady.flatMap((kolko, i) => {
    const t = posledny === 0 ? 1 : i / posledny
    const [zadny, sirka] = [naSirku ? 0.3 : 0.24, naSirku ? Math.min(0.8, 0.22 + 0.16 * kolko) : (vRade === 3 && kolko === 3 ? 0.64 : 0.52) + 0.04 * t]
    return Array.from({ length: kolko }, (_, j) => {
      // Dvaja sami: nie za sebou, ale šikmo.
      const x = kolko > 1 ? 0.5 - sirka / 2 + (sirka * j) / (kolko - 1) : n === 2 ? (i === 0 ? 0.29 : 0.65) : kolko === 1 && i < posledny ? (rady[i + 1] === 1 ? 0.3 : 0.5) : 0.5
      return { x, y: posledny === 0 ? 0.74 : zadny + (0.86 - zadny) * t ** 1.08, mierka: 0.66 + 0.34 * t }
    })
  })
}

const MIESTA: readonly MiestoOzdoby[] = [0.09, 0.5, 0.91, 0.28, 0.72].flatMap((x) => [0.06, 0.34, 0.62, 0.92].map((y) => ({ x, y })))
/** Kam ozdobu postaviť prvý raz: čo najďalej od záhonov aj ostatných ozdôb. */
export function volneMiesto(obsadene: readonly MiestoOzdoby[]): MiestoOzdoby {
  const daleko = (m: MiestoOzdoby) => Math.min(9, ...obsadene.map((o) => Math.hypot(o.x - m.x, (o.y - m.y) * 0.8)))
  return MIESTA.reduce((a, b) => (daleko(b) > daleko(a) + 0.001 ? b : a))
}

// ───────── Deň a rok ─────────

export type CastDna = 'den' | 'vecer' | 'noc'
/** Koniec noci, začiatok večera a noci; v zime sa stmieva skôr. */
const SVETLO = { zima: [7, 16, 18], jar: [6, 18.5, 20.5], leto: [5, 19.5, 21.5], jesen: [6.5, 17, 19] } as const
export function castDna(kedy: Date, obdobie: keyof typeof SVETLO): CastDna {
  const [rano, vecer, noc] = SVETLO[obdobie]
  const h = kedy.getHours() + kedy.getMinutes() / 60
  return h < rano || h >= noc ? 'noc' : h >= vecer ? 'vecer' : 'den'
}
