// SPDX-License-Identifier: MPL-2.0
// Voľné polia: osem stĺpcov lícom hore, štyri odkladacie polia a štyri ciele. Naraz sa presunie toľko kariet, koľko by sa
// dalo preniesť po jednej cez voľné polia a prázdne stĺpce.

import { cervena, farba, hodnota } from '../karty/karty'
import { type Kopa, type Pravidla, type Presun, presun, type StavKariet, vrch } from '../karty/pasians'
import type { Hladanie } from '../hladanie'
import { type Nahoda, zamiesaj } from '../nahoda'

export const [VOLNE, CIEL, STOL] = [0, 4, 8] as const
const STLPCOV = 8

const jeRad = (k: readonly number[], od: number): boolean => k.slice(od + 1).every((x, i) => hodnota(x) === hodnota(k[od + i]!) - 1 && cervena(x) !== cervena(k[od + i]!))

/** Najdlhší rad, ktorý sa dá preniesť; prázdny cieľový stĺpec sa na pomoc nepočíta. */
export function najviacNaraz(s: StavKariet, na: number): number {
  const volnych = s.kopy.slice(VOLNE, CIEL).filter((k) => k.karty.length === 0).length
  const prazdnych = s.kopy.filter((k, i) => k.druh === 'stol' && k.karty.length === 0 && i !== na).length
  return (volnych + 1) * 2 ** prazdnych
}

function smiePolozit(s: StavKariet, { z, od, na }: Presun): boolean {
  const [zdroj, ciel] = [s.kopy[z]!, s.kopy[na]!]
  const n = zdroj.karty.length - od
  const [karta, horna] = [zdroj.karty[od]!, vrch(ciel)]
  if (ciel.druh === 'volne') return n === 1 && horna === undefined
  if (ciel.druh === 'ciel') return n === 1 && zdroj.druh !== 'ciel' && (horna === undefined ? hodnota(karta) === 0 : farba(horna) === farba(karta) && hodnota(karta) === hodnota(horna) + 1)
  if (n > najviacNaraz(s, na)) return false
  return horna === undefined || (cervena(horna) !== cervena(karta) && hodnota(horna) === hodnota(karta) + 1)
}

const naCieli = (s: StavKariet, cervene: boolean) => Math.min(...[0, 1, 2, 3].filter((f) => f < 2 === cervene).map((f) => s.kopy.slice(CIEL, STOL).find((k) => k.karty.length > 0 && farba(k.karty[0]!) === f)?.karty.length ?? 0))

function samo(s: StavKariet, vsetko: boolean): Presun | undefined {
  for (let z = 0; z < s.kopy.length; z++) {
    const k = s.kopy[z]!
    const karta = vrch(k)
    if (karta === undefined || k.druh === 'ciel' || (!vsetko && hodnota(karta) > naCieli(s, !cervena(karta)) + 1)) continue
    for (let na = CIEL; na < STOL; na++) if (smiePolozit(s, { z, od: k.karty.length - 1, na })) return { z, od: k.karty.length - 1, na }
  }
  return undefined
}

function mozne(s: StavKariet): Presun[] {
  const von: Presun[] = []
  s.kopy.forEach((k, z) => {
    if (k.druh === 'ciel' || k.karty.length === 0) return
    let bolPrazdny = false
    let boloVolne = false
    for (let od = k.karty.length - 1; od >= 0 && jeRad(k.karty, od); od--) {
      if (k.druh === 'volne' && od < k.karty.length - 1) break
      s.kopy.forEach((c, na) => {
        if (na === z || !smiePolozit(s, { z, od, na })) return
        if (c.druh === 'volne' && (k.druh === 'volne' || boloVolne)) return
        if (c.druh === 'stol' && c.karty.length === 0) {
          if (od === 0 || bolPrazdny) return
        }
        von.push({ z, od, na })
        if (c.druh === 'volne') boloVolne = true
        if (c.druh === 'stol' && c.karty.length === 0) bolPrazdny = true
      })
      bolPrazdny = false
    }
  })
  return von
}

/** Koľko práce ešte ostáva: menej je lepšie. */
function praca(s: StavKariet): number {
  let c = 0
  const treba = [0, 0, 0, 0]
  for (const k of s.kopy.slice(CIEL, STOL)) {
    if (k.karty.length > 0) treba[farba(k.karty[0]!)] = k.karty.length
    c -= k.karty.length * 5
  }
  for (const k of s.kopy) {
    if (k.druh === 'volne') c += k.karty.length * 4
    if (k.druh !== 'stol') continue
    if (k.karty.length === 0) c -= 6
    k.karty.forEach((x, i) => {
      // Karta, na ktorú čaká cieľ, nemá byť zasypaná a nižšia nemá ležať pod vyššou.
      if (hodnota(x) === treba[farba(x)]) c += (k.karty.length - 1 - i) * 3
      if (i > 0 && !(hodnota(k.karty[i - 1]!) === hodnota(x) + 1 && cervena(x) !== cervena(k.karty[i - 1]!))) c += 2.2
      if (k.karty.slice(0, i).some((y) => hodnota(y) < hodnota(x))) c += 1.6
    })
  }
  return c
}

const odtlacok = (s: StavKariet) => s.kopy.map((k) => k.karty.join(',')).slice(0, STOL).sort().join('|') + '#' + s.kopy.slice(STOL).map((k) => k.karty.join(',')).sort().join('|')

/** Riešenie nájdené lúčovým hľadaním: v každom kroku ostane len pár najsľubnejších stolov. Počíta sa po kúskoch. */
export function* vyries(s: StavKariet, sirka: number, krokov = 130): Generator<undefined, readonly Presun[] | undefined, void> {
  interface Uzol { readonly s: StavKariet; readonly c: number; readonly cesta: Presun[] }
  let luc: Uzol[] = [{ s, c: 0, cesta: [] }]
  const videne = new Set<string>([odtlacok(s)])
  for (let i = 0; i < krokov && luc.length > 0; i++) {
    const dalsie: Uzol[] = []
    for (const u of luc) {
      yield
      for (const t of mozne(u.s)) {
        let n = presun(u.s, t)
        const cesta = [...u.cesta, t]
        for (let x = samo(n, false); x; x = samo(n, false)) {
          n = presun(n, x)
          cesta.push(x)
        }
        const o = odtlacok(n)
        if (videne.has(o)) continue
        videne.add(o)
        if (n.kopy.every((k) => k.druh === 'ciel' || k.karty.length === 0)) return cesta
        dalsie.push({ s: n, c: praca(n), cesta })
      }
    }
    luc = dalsie.sort((a, b) => a.c - b.c).slice(0, sirka)
  }
  return undefined
}

/** Nájdené riešenie: na ktorom stole aký ťah. Kým sa ho hráč drží, netreba hľadať znova. */
const cesta = new Map<string, Presun>()

function* hladajRadu(s: StavKariet): Hladanie<Presun | undefined> {
  if (!cesta.has(odtlacok(s))) {
    const nova0 = yield* vyries(s, 40)
    // Na pomalom telefóne môže druhé, dôkladné hľadanie trvať dlho; kto sa nedočká, dostane aspoň najlepší najbližší ťah.
    if (!nova0) yield mozne(s).map((t) => ({ t, c: praca(presun(s, t)) })).sort((a, b) => a.c - b.c)[0]?.t
    const nova = nova0 ?? (yield* vyries(s, 240))
    if (nova) {
      cesta.clear()
      let n = s
      for (const t of nova) {
        cesta.set(odtlacok(n), t)
        n = presun(n, t)
      }
    }
  }
  return cesta.get(odtlacok(s)) ?? samo(s, true)
}

export const VOLNE_POLIA: Pravidla = {
  zaciatokCiela: 'A',
  stlpcov: STLPCOV,
  miesta: [
    ...Array.from({ length: STOL }, (_, i) => ({ stlpec: i, rad: 0 as const })),
    ...Array.from({ length: STLPCOV }, (_, i) => ({ stlpec: i, rad: 1 as const, vejar: 'dole' as const })),
  ],
  rozdaj(r: Nahoda) {
    const karty = zamiesaj(Array.from({ length: 52 }, (_, i) => i), r)
    const prazdna = (druh: Kopa['druh']): Kopa => ({ druh, karty: [], rubom: 0 })
    return {
      tahy: 0,
      kopy: [...Array.from({ length: 4 }, () => prazdna('volne')), ...Array.from({ length: 4 }, () => prazdna('ciel')), ...Array.from({ length: STLPCOV }, (_, i): Kopa => ({ druh: 'stol', karty: karty.splice(0, i < 4 ? 7 : 6), rubom: 0 }))],
    }
  },
  smieVziat: (s, z, od) => {
    const k = s.kopy[z]!
    return k.druh === 'stol' ? od < k.karty.length && jeRad(k.karty, od) : od === k.karty.length - 1
  },
  smiePolozit,
  poPresune: (s) => s,
  rada: hladajRadu,
  samo,
  samoStale: true,
  dohraSa: (s) => s.kopy.every((k) => k.druh !== 'stol' || k.karty.every((x, i) => i === 0 || hodnota(k.karty[i - 1]!) > hodnota(x))),
  vyhra: (s) => s.kopy.every((k) => k.druh === 'ciel' || k.karty.length === 0),
}
