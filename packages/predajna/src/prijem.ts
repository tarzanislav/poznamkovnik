// SPDX-License-Identifier: MPL-2.0
// Príjem tovaru: objednávka, dodací list a skutočnosť vedľa seba. Čo žiak prijme zle, ostane v zásobách a nájde sa neskôr.

import { cislo, objekt, precitaj, text, tvar, zoznam } from './overenie'
import { type Pravidla, pravidlo } from './pravidla'
import type { Predajna } from './predajna'
import { id, type Tovar } from './tovar'
import { ano, type Cas, type Den, denZ, dniMedzi, nie, type Vysledok } from './zaklad'
import { type Kolko, obvyklyDatum, prijmiSarzu, type Zasoby } from './zasoby'

export interface Dodavatel {
  readonly id: string
  readonly nazov: string
  /** Za koľko dní po objednaní príde. */
  readonly lehota: number
  /** Dni v týždni, keď vozí; pondelok je 1. */
  readonly dni: readonly number[]
}
export function citajDodavatelov(json: unknown): Vysledok<readonly Dodavatel[]> {
  const v = precitaj(objekt({ tvar, dodavatelia: zoznam(objekt<Dodavatel>({ id, nazov: text(60), lehota: cislo(0, 30), dni: zoznam(cislo(1, 7), 7, 1) }), 50, 1) }), json)
  return v.ok ? ano(v.hodnota.dodavatelia) : v
}
/** Každý tovar musí mať od koho prísť. */
export function overDodavatelov(o: Predajna, d: readonly Dodavatel[]): Vysledok<true> {
  const bez = [...o.tovar.values()].find((t) => !d.some((x) => x.id === t.dodavatel))
  return bez ? nie('neznamy_dodavatel', bez.id) : ano(true)
}

export interface Objednavka {
  readonly cislo: string
  readonly dodavatel: string
  readonly riadky: readonly Kolko[]
}
export interface DodaciList extends Objednavka {
  readonly objednavka: string
}
/** Čo naozaj stojí na rampe. */
export interface Dodane extends Kolko {
  /** Koľko z toho má porušený obal. */
  readonly poskodene: number
  readonly datum: Den | null
  /** Nameraná teplota; `null` pri tovare, ktorý chlad nepotrebuje. */
  readonly teplota: number | null
}
export interface Dodavka {
  readonly dnes: Den
  readonly objednavka: Objednavka
  readonly list: DodaciList
  readonly dodane: readonly Dodane[]
}

export const ROZHODNUTIA = ['prijat', 'vyhrada', 'odmietnut'] as const
export type Rozhodnutie = (typeof ROZHODNUTIA)[number]
export const CHYBY_PRIJMU = ['teplota', 'po_datume', 'kratky_datum', 'neobjednane', 'poskodene', 'menej', 'viac'] as const
export type ChybaPrijmu = (typeof CHYBY_PRIJMU)[number]

export const jeChladne = (t: Tovar): boolean => t.skladovanie === 'chladene' || t.skladovanie === 'mrazene'
/** Pri chladenom rozhoduje teplota na obale; pri mrazenom zákonná hranica s krátkou odchýlkou pri preberaní. */
export function teplotaVPoriadku(t: Tovar, teplota: number | null, pravidla: Pravidla): boolean {
  if (!jeChladne(t)) return true
  if (teplota === null) return false
  if (t.skladovanie === 'chladene') return teplota <= t.teplota!.do
  const [najviac, odchylka] = [pravidlo(pravidla, 'mrazene_najviac'), pravidlo(pravidla, 'mrazene_odchylka')]
  return najviac.ok && teplota <= najviac.hodnota + (odchylka.ok ? odchylka.hodnota : 0)
}
/** Krátky dátum: zostáva menej než tretina obvyklej trvanlivosti, takže sa tovar nestihne predať. */
export const jeKratky = (t: Tovar, datum: Den | null, dnes: Den): boolean => datum !== null && dniMedzi(dnes, datum) * 3 < (t.trvanlivost ?? 0)

export interface PosudokRiadka {
  readonly tovar: string
  readonly objednane: number
  readonly podlaListu: number
  readonly dodane: number
  readonly chyby: readonly ChybaPrijmu[]
  /** Rozhodnutia, ktoré sa dajú obhájiť; prvé je najlepšie. */
  readonly spravne: readonly [Rozhodnutie, ...Rozhodnutie[]]
  /** Koľko sa má zapísať na príjemku, keď sa niečo prijme. */
  readonly prijat: number
}
const mnozstvoZ = (r: readonly Kolko[], tovar: string): number => r.find((x) => x.tovar === tovar)?.mnozstvo ?? 0
export function posudRiadok(d: Dodavka, skutocne: Dodane, t: Tovar, pravidla: Pravidla): PosudokRiadka {
  const [objednane, podlaListu] = [mnozstvoZ(d.objednavka.riadky, t.id), mnozstvoZ(d.list.riadky, t.id)]
  const { mnozstvo, poskodene, datum, teplota } = skutocne
  const zle = {
    teplota: !teplotaVPoriadku(t, teplota, pravidla),
    po_datume: datum !== null && datum < d.dnes,
    kratky_datum: datum !== null && datum >= d.dnes && jeKratky(t, datum, d.dnes),
    neobjednane: objednane === 0,
    poskodene: poskodene > 0,
    menej: mnozstvo < podlaListu,
    viac: mnozstvo > podlaListu,
  } satisfies Record<ChybaPrijmu, boolean>
  const chyby = CHYBY_PRIJMU.filter((c) => zle[c])
  const celeZle = zle.teplota || zle.po_datume || zle.neobjednane || poskodene >= mnozstvo
  return {
    tovar: t.id, objednane, podlaListu, dodane: mnozstvo, chyby,
    // Krátky dátum sa dá aj prijať, keď sa o tom spíše výhrada a dohodne zľava; rozhodne vedúci.
    spravne: celeZle ? ['odmietnut'] : zle.kratky_datum ? ['odmietnut', 'vyhrada'] : chyby.length > 0 ? ['vyhrada'] : ['prijat'],
    prijat: celeZle ? 0 : Math.min(mnozstvo - poskodene, podlaListu),
  }
}
export const posudDodavku = (d: Dodavka, o: Predajna): readonly PosudokRiadka[] => d.dodane.map((x) => posudRiadok(d, x, o.tovar.get(x.tovar)!, o.pravidla))

export interface RozhodnutieRiadka {
  readonly rozhodnutie: Rozhodnutie
  /** Koľko sa zapisuje na príjemku; bez neho to, čo je na dodacom liste. */
  readonly mnozstvo?: number
}
export interface Prijemka {
  readonly cislo: string
  readonly dodavatel: string
  readonly cas: Cas
  readonly riadky: readonly { readonly tovar: string; readonly rozhodnutie: Rozhodnutie; readonly podlaListu: number; readonly zapisane: number }[]
}

/**
 * Zapíše rozhodnutia a ich následky. „Prijať“ zapíše to, čo je na dodacom liste, aj keď prepravka chýba; skutočne pribudne
 * len to, čo prišlo. Pri výhrade platí napísané množstvo a poškodené kusy sa vrátia.
 */
export function zapisPrijem(z: Zasoby, d: Dodavka, rozhodnutia: Readonly<Record<string, RozhodnutieRiadka>>, o: Predajna, cas: Cas): Vysledok<{ readonly zasoby: Zasoby; readonly prijemka: Prijemka }> {
  let zasoby = z
  const riadky: Prijemka['riadky'][number][] = []
  const prijemka = `P-${d.list.cislo}`
  for (const x of d.dodane) {
    const r = rozhodnutia[x.tovar]
    if (!o.tovar.has(x.tovar)) return nie('neznamy_tovar', x.tovar)
    if (!r) return nie('chyba_rozhodnutie', x.tovar)
    if (r.mnozstvo !== undefined && (!Number.isSafeInteger(r.mnozstvo) || r.mnozstvo < 0)) return nie('zle_mnozstvo', x.tovar)
    const podlaListu = mnozstvoZ(d.list.riadky, x.tovar)
    const zapisane = r.rozhodnutie === 'odmietnut' ? 0 : (r.mnozstvo ?? podlaListu)
    riadky.push({ tovar: x.tovar, rozhodnutie: r.rozhodnutie, podlaListu, zapisane })
    if (r.rozhodnutie === 'odmietnut') continue
    // S výhradou ide späť všetko, čo sa neprijíma; bez nej vodič nechá celú dodávku.
    const skutocne = r.rozhodnutie === 'vyhrada' ? Math.min(x.mnozstvo - x.poskodene, zapisane) : x.mnozstvo
    if (skutocne > 0 || zapisane > 0) zasoby = prijmiSarzu(zasoby, { tovar: x.tovar, datum: x.datum, skutocne, zapisane, cas, doklad: prijemka })
  }
  return ano({ zasoby, prijemka: { cislo: prijemka, dodavatel: d.list.dodavatel, cas, riadky } })
}

/** Dodávka, v ktorej všetko sedí; úloha do nej potom vloží chyby. */
export function bezchybnaDodavka(o: Predajna, riadky: readonly Kolko[], dodavatel: string, cas: Cas, poradie: number): Dodavka {
  const dnes = denZ(cas)
  const c = `${dnes.replaceAll('-', '')}-${poradie}`
  return {
    dnes, objednavka: { cislo: `OB-${c}`, dodavatel, riadky }, list: { cislo: `DL-${c}`, objednavka: `OB-${c}`, dodavatel, riadky },
    dodane: riadky.map(({ tovar, mnozstvo }) => {
      const t = o.tovar.get(tovar)!
      const teplota = t.skladovanie === 'mrazene' ? t.teplota!.do - 2 : t.teplota ? Math.min(t.teplota.do, t.teplota.od + 1) : null
      return { tovar, mnozstvo, poskodene: 0, datum: obvyklyDatum(t, dnes), teplota }
    }),
  }
}
