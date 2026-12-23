// SPDX-License-Identifier: MPL-2.0
//
// Opakovanie: podmnožina RRULE (RFC 5545, 3.3.10) počítaná v miestnych dňoch. Prvý výskyt je vždy samotný
// termín, ďalšie určuje pravidlo. Deň, ktorý v mesiaci nie je, sa vynechá.

import type { Cas, MiestnyTermin, Opakovanie, PravidloOpakovania } from '../rozhranie'
import { casZMinut, datumZoDna, denVTyzdni, denZ, denZDatumu, dniMesiaca, minutyZCasu, naMiestny, rozlozDen, zMiestneho } from './cas'

const DNI = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'] as const
const FREKVENCIE = { DAILY: 'den', WEEKLY: 'tyzden', MONTHLY: 'mesiac', YEARLY: 'rok' } as const
const NAJDALEJ = 2199
/** Celodenná vec sa ozve ráno, nie o polnoci. */
export const RANO = 8 * 60

// ───────── Text pravidla ─────────

/** Vzostupne a bez opakovania; „posledný“ (-1) je na konci. */
const zoradene = (x: readonly number[]): readonly number[] => [...new Set(x)].sort((a, b) => (a < 0 ? 99 : a) - (b < 0 ? 99 : b))

/**
 * Prečíta pravidlo. `undefined`: text nie je pravidlo, alebo je z novšej verzie, ktorá vie viac. Taká pripomienka
 * sa ukáže, upozorní na svoj termín, ale posunúť ju smie až verzia, ktorá jej rozumie.
 */
export function pravidloZTextu(text: Opakovanie): PravidloOpakovania | undefined {
  if (!precitane.has(text)) {
    if (precitane.size > 500) precitane.clear()
    precitane.set(text, precitaj(text))
  }
  return precitane.get(text)
}
/** Rovnakých pravidiel je v zozname veľa a plán sa počíta po každej zmene. */
const precitane = new Map<Opakovanie, PravidloOpakovania | undefined>()

function precitaj(text: Opakovanie): PravidloOpakovania | undefined {
  const casti = new Map<string, string>()
  for (const c of text.toUpperCase().split(';')) {
    const [k, h, navyse] = c.split('=')
    if (k === undefined || h === undefined || h === '' || navyse !== undefined || casti.has(k)) return undefined
    casti.set(k, h)
  }
  const daj = (k: string): string | undefined => {
    const h = casti.get(k)
    casti.delete(k)
    return h
  }
  const cisla = (h: string | undefined, od: number, po: number): readonly number[] | undefined => {
    const v = h?.split(',').map((x) => (/^-?\d{1,4}$/u.test(x) ? Number(x) : NaN))
    return v?.every((x) => x >= od && x <= po) === true ? zoradene(v) : undefined
  }

  const kazde = FREKVENCIE[daj('FREQ') as keyof typeof FREKVENCIE] as (typeof FREKVENCIE)[keyof typeof FREKVENCIE] | undefined
  const interval = cisla(casti.has('INTERVAL') ? daj('INTERVAL') : '1', 1, 999)
  // Týždeň sa začína pondelkom, čo je v RFC predvolené; iný začiatok nepoznáme.
  if (kazde === undefined || interval?.length !== 1 || (daj('WKST') ?? 'MO') !== 'MO') return undefined
  const v: { -readonly [K in keyof PravidloOpakovania]: PravidloOpakovania[K] } = { kazde, interval: interval[0]! }

  const [pocet, do_] = [daj('COUNT'), daj('UNTIL')]
  if (pocet !== undefined) {
    const p = cisla(pocet, 1, 999)
    if (p?.length !== 1 || do_ !== undefined) return undefined
    v.koniec = { pocet: p[0]! }
  } else if (do_ !== undefined) {
    const m = /^(\d{4})(\d\d)(\d\d)(?:T(\d\d)(\d\d)(\d\d)Z)?$/u.exec(do_)
    const datum = m === null ? undefined : `${m[1]}-${m[2]}-${m[3]}`
    if (m === null || denZDatumu(datum) === undefined) return undefined
    v.koniec = m[4] === undefined ? { do: datum! } : { do: datum!, cas: Date.parse(`${datum}T${m[4]}:${m[5]}:${m[6]}Z`) }
  }

  const [mesiace, dniMesiaca, dni] = [daj('BYMONTH'), daj('BYMONTHDAY'), daj('BYDAY')]
  if (casti.size > 0) return undefined
  if (mesiace !== undefined) {
    const m = cisla(mesiace, 1, 12)
    if (m === undefined || kazde !== 'rok') return undefined
    v.mesiace = m
  }
  if (dniMesiaca !== undefined) {
    const d = cisla(dniMesiaca, -1, 31)
    if (d === undefined || d.includes(0) || dni !== undefined || (kazde !== 'mesiac' && kazde !== 'rok')) return undefined
    v.dniMesiaca = d
  }
  if (dni !== undefined) {
    const d = dni.split(',').map((x) => /^(-1|[1-5])?(MO|TU|WE|TH|FR|SA|SU)$/u.exec(x))
    if (d.some((x) => x === null)) return undefined
    const den = (x: RegExpExecArray | null): number => DNI.indexOf(x![2] as 'MO') + 1
    if (kazde === 'tyzden' && d.every((x) => x![1] === undefined)) v.dni = zoradene(d.map(den))
    // Pri roku platí poradie v rámci mesiaca, len ak je mesiac uvedený.
    else if ((kazde === 'mesiac' || (kazde === 'rok' && v.mesiace !== undefined)) && d.every((x) => x![1] !== undefined)) v.poradia = d.map((x) => ({ kolky: Number(x![1]), den: den(x) }))
    else return undefined
  }
  return v
}

/** Text RRULE na uloženie do `opakovanie`. */
export function pravidloNaText(p: PravidloOpakovania): Opakovanie {
  const casti = [`FREQ=${Object.entries(FREKVENCIE).find(([, h]) => h === p.kazde)![0]}`]
  if (p.interval !== 1) casti.push(`INTERVAL=${p.interval}`)
  if (p.mesiace !== undefined) casti.push(`BYMONTH=${p.mesiace.join(',')}`)
  if (p.dniMesiaca !== undefined) casti.push(`BYMONTHDAY=${p.dniMesiaca.join(',')}`)
  if (p.dni !== undefined) casti.push(`BYDAY=${p.dni.map((d) => DNI[d - 1]).join(',')}`)
  if (p.poradia !== undefined) casti.push(`BYDAY=${p.poradia.map((x) => `${x.kolky}${DNI[x.den - 1]}`).join(',')}`)
  if (p.koniec !== undefined) {
    if ('pocet' in p.koniec) casti.push(`COUNT=${p.koniec.pocet}`)
    else if (p.koniec.cas !== undefined) casti.push(`UNTIL=${new Date(p.koniec.cas).toISOString().replace(/[-:]|\.\d+/gu, '')}`)
    else casti.push(`UNTIL=${p.koniec.do.replaceAll('-', '')}`)
  }
  return casti.join(';')
}

/** Pravidlo s dňami doplnenými z termínu: „každý týždeň“ pri pondelku je „každý pondelok“. Podklad na vetu. */
export function opisOpakovania(termin: MiestnyTermin, opakovanie: Opakovanie): PravidloOpakovania | undefined {
  const p = pravidloZTextu(opakovanie)
  const den = denZDatumu(termin.datum)
  if (p === undefined || den === undefined) return undefined
  const d = rozlozDen(den)
  if (p.kazde === 'tyzden') return { ...p, dni: p.dni ?? [denVTyzdni(den)] }
  if (p.kazde === 'den') return p
  return {
    ...p,
    ...(p.kazde === 'rok' ? { mesiace: p.mesiace ?? [d.mesiac] } : {}),
    ...(p.poradia === undefined ? { dniMesiaca: p.dniMesiaca ?? [d.den] } : {}),
  }
}

// ───────── Výskyty ─────────

function dniVMesiaci(p: PravidloOpakovania, rok: number, mesiac: number, denTerminu: number): readonly number[] {
  const kolko = dniMesiaca(rok, mesiac)
  const prvy = denZ(rok, mesiac, 1)
  const v =
    p.poradia === undefined
      ? (p.dniMesiaca ?? [denTerminu]).map((d) => (d === -1 ? kolko : d))
      : p.poradia.map(({ kolky, den }) => {
          if (kolky === -1) return kolko - ((denVTyzdni(prvy + kolko - 1) - den + 7) % 7)
          return 1 + ((den - denVTyzdni(prvy) + 7) % 7) + (kolky - 1) * 7
        })
  return zoradene(v.filter((d) => d <= kolko)).map((d) => prvy + d - 1)
}

/** Dni pravidla po termíne, v ktorého období sa začína rátať; `od` preskočí celé obdobia pred ním. */
function* dniPravidla(p: PravidloOpakovania, zaciatok: number, od: number): Generator<number> {
  const z = rozlozDen(zaciatok)
  const krok = (kolko: number): number => Math.max(0, Math.floor(kolko / p.interval)) * p.interval
  if (p.kazde === 'den') {
    for (let d = zaciatok + krok(od - zaciatok); ; d += p.interval) yield d
  } else if (p.kazde === 'tyzden') {
    const pondelok = zaciatok - denVTyzdni(zaciatok) + 1
    const dni = p.dni ?? [denVTyzdni(zaciatok)]
    for (let t = pondelok + krok(Math.floor((od - pondelok) / 7)) * 7; ; t += p.interval * 7) for (const d of dni) yield t + d - 1
  } else {
    const ciel = rozlozDen(od)
    if (p.kazde === 'mesiac') {
      for (let m = krok((ciel.rok - z.rok) * 12 + ciel.mesiac - z.mesiac); ; m += p.interval) {
        const rok = z.rok + Math.floor((z.mesiac - 1 + m) / 12)
        if (rok > NAJDALEJ) return
        yield* dniVMesiaci(p, rok, ((z.mesiac - 1 + m) % 12) + 1, z.den)
      }
    }
    for (let rok = z.rok + krok(ciel.rok - z.rok); rok <= NAJDALEJ; rok += p.interval) for (const m of p.mesiace ?? [z.mesiac]) yield* dniVMesiaci(p, rok, m, z.den)
  }
}

/** Deň výskytu a koľký je v poradí; poradie platí len pri konci po počte. */
interface Vyskyt {
  readonly den: number
  readonly poradie: number
}

/**
 * Výskyty od dňa `od` (vrátane) do konca pravidla, bez konca pokračujú donekonečna. Prvý výskyt je samotný termín.
 * Neznáme pravidlo má len termín.
 */
export function* vyskyty(termin: MiestnyTermin, pravidlo: PravidloOpakovania | undefined, od = -Infinity): Generator<Vyskyt> {
  const zaciatok = denZDatumu(termin.datum)
  if (zaciatok === undefined) return
  if (zaciatok >= od) yield { den: zaciatok, poradie: 1 }
  if (pravidlo === undefined) return
  const k = pravidlo.koniec
  const pocet = k !== undefined && 'pocet' in k ? k.pocet : undefined
  const posledny = k !== undefined && 'do' in k ? (k.cas === undefined ? denZDatumu(k.do)! : naMiestny(termin.pasmo, k.cas).den) : Infinity
  const koniecCas = k !== undefined && 'do' in k ? k.cas : undefined
  let poradie = 1
  // Pri konci po počte treba spočítať aj výskyty pred `od`, inak sa celé obdobia preskočia.
  for (const den of dniPravidla(pravidlo, zaciatok, pocet === undefined ? Math.max(zaciatok, od) : zaciatok)) {
    if (den <= zaciatok) continue
    poradie++
    if (den > posledny || (pocet !== undefined && poradie > pocet)) return
    if (koniecCas !== undefined && den === posledny && zMiestneho(termin.pasmo, den, minutyZCasu(termin.cas) ?? 0) > koniecCas) return
    if (den >= od) yield { den, poradie }
  }
}

export const terminVDen = (termin: MiestnyTermin, den: number): MiestnyTermin => ({ ...termin, datum: datumZoDna(den) })

/** Najbližší výskyt, ktorého čas (`casTerminu`) je po chvíli `po`. Keď sa už neopakuje, `undefined`. */
export function dalsiVyskyt(termin: MiestnyTermin, opakovanie: Opakovanie | undefined, po: Cas, pasmo = termin.pasmo): MiestnyTermin | undefined {
  const pravidlo = opakovanie === undefined ? undefined : pravidloZTextu(opakovanie)
  for (const v of vyskyty(termin, pravidlo, denChvile(termin, po, pasmo))) {
    const vyskyt = terminVDen(termin, v.den)
    if (casTerminu(vyskyt, pasmo) > po) return vyskyt
  }
  return undefined
}

const denChvile = (termin: MiestnyTermin, cas: Cas, pasmo: string): number => naMiestny(termin.cas === undefined ? pasmo : termin.pasmo, cas).den

/**
 * Kam sa posunie vybavená opakovaná vec: na prvý výskyt, ktorý je po termíne aj po tejto chvíli, takže po dovolenke
 * netreba vybaviť každý zmeškaný deň zvlášť. Termín je potom začiatok pravidla, preto sa z konca po počte odráta,
 * čo už bolo. `undefined`: bol to posledný výskyt.
 */
export function posunPoVybaveni(termin: MiestnyTermin, opakovanie: Opakovanie, teraz: Cas, pasmo: string): { readonly termin: MiestnyTermin; readonly opakovanie: Opakovanie } | undefined {
  const pravidlo = pravidloZTextu(opakovanie)
  const zaciatok = denZDatumu(termin.datum)
  if (pravidlo === undefined || zaciatok === undefined) return undefined
  const k = pravidlo.koniec
  for (const v of vyskyty(termin, pravidlo, Math.max(zaciatok + 1, denChvile(termin, teraz, pasmo)))) {
    const posunuty = terminVDen(termin, v.den)
    // Dnešná celodenná vec ešte trvá, aj keď ranné upozornenie už bolo.
    if (termin.cas !== undefined && casTerminu(posunuty) <= teraz) continue
    return { termin: posunuty, opakovanie: k !== undefined && 'pocet' in k ? pravidloNaText({ ...pravidlo, koniec: { pocet: k.pocet - v.poradie + 1 } }) : opakovanie }
  }
  return undefined
}

/** Okamih termínu; celodenný je ráno (8:00) v pásme zariadenia. */
export const casTerminu = (termin: MiestnyTermin, pasmo = termin.pasmo): Cas => casVDen(termin, denZDatumu(termin.datum) ?? 0, pasmo)

/** To isté pre výskyt v inom dni. */
export function casVDen(termin: MiestnyTermin, den: number, pasmo: string): Cas {
  const minuty = minutyZCasu(termin.cas)
  return minuty === undefined ? zMiestneho(pasmo, den, RANO) : zMiestneho(termin.pasmo, den, minuty)
}

/** Miestny termín z okamihu. */
export function terminZCasu(cas: Cas, pasmo: string): MiestnyTermin {
  const m = naMiestny(pasmo, cas)
  return { datum: datumZoDna(m.den), cas: casZMinut(m.minuty), pasmo }
}
