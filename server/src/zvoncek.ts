// SPDX-License-Identifier: AGPL-3.0-only
//
// Zvonček nákupu (0019) a pridelenej pripomienky (0022): kedy a ktorému zariadeniu rodiny odovzdať jeho vlastný balík
// s pevnou vetou. Zvonček zariadenia (adresa, balík, lístky) je v `meta` vlastný riadok, mení sa asi raz za desať dní. Kedy
// sa má zvoniť, je v jednom riadku pre všetky aj pre oba druhy, takže zazvonenie stojí rovnako pri dvoch aj pri dvadsiatich
// zariadeniach a strop odchádzajúcich požiadaviek platí spolu.
import { adresaSluzby, type Bajty, BUDIKY, DEN, HODINA, type IdHex, naB64, type OknoZvonceka, type SpravaZvoncek, type SpravaZvoncekMam, zB64, ZVONCEK } from '@poznamkovnik/protokol'
import type { VysledokDorucenia } from './budiky'
import { denUtc } from './hodiny'

const MINUTA = 60_000
/** Čo sa pridá dovtedy, je v tom istom zazvonení. */
export const POCKAJ = MINUTA
/** Tomu istému zariadeniu najskôr po takom čase. */
export const ODSTUP = 10 * MINUTA
export const OPAKUJ_PO = 30 * MINUTA
export const OPAKOVANI = 10
export const ZA_DEN = 20
/** Neskôr by upozornenie na nákup už nikomu nepomohlo. Pridelená pripomienka platí, kým sa nezačnú tiché hodiny. */
const PLATNOST = 4 * HODINA
const ZNOVA_PO = [MINUTA, 5 * MINUTA] as const
/** Bezplatný plán dovolí jednému prebudeniu 50 odchádzajúcich požiadaviek. */
const NARAZ = 40

export type DruhZvonceka = 'nakup' | 'pripomienky'
/**
 * Kľúč zvončeka v stave zvonení: nákup má holé Id zariadenia, ako vo verzii 0.3.0, pripomienky pred ním predponu. Riadok
 * pripomienok sa nesmie začínať na `zvoncek:`, tá istá verzia by ním zvonila na nákup.
 */
export type KlucZvonceka = string
const PRIPOMIENKY = 'p:'
const RIADKY: Readonly<Record<DruhZvonceka, string>> = { nakup: 'zvoncek:', pripomienky: 'zvoncek-pripomienky:' }

export const klucZvonceka = (druh: DruhZvonceka, zariadenie: IdHex): KlucZvonceka => (druh === 'nakup' ? zariadenie : PRIPOMIENKY + zariadenie)
export const druhZvonceka = (kluc: KlucZvonceka): DruhZvonceka => (kluc.startsWith(PRIPOMIENKY) ? 'pripomienky' : 'nakup')
export const zariadenieZvonceka = (kluc: KlucZvonceka): IdHex => (druhZvonceka(kluc) === 'nakup' ? kluc : kluc.slice(PRIPOMIENKY.length))
/** Riadok v `meta`, v ktorom je zvonček uložený. */
export const riadokZvonceka = (kluc: KlucZvonceka): string => RIADKY[druhZvonceka(kluc)] + zariadenieZvonceka(kluc)
/** Kľúč zvončeka, ktorý je v riadku `meta`; `undefined`, keď v ňom zvonček nie je. */
export function klucZRiadku(riadok: string): KlucZvonceka | undefined {
  for (const [druh, zaciatok] of Object.entries(RIADKY)) if (riadok.startsWith(zaciatok)) return klucZvonceka(druh as DruhZvonceka, riadok.slice(zaciatok.length))
  return undefined
}

/** Uložené zvončeky zariadení; mení ich len ich zariadenie. */
export interface Zvoncek {
  readonly clen: IdHex
  readonly podpis: string
  readonly adresa: string
  readonly kluc: string
  readonly opakovat: boolean
  readonly okna: readonly OknoZvonceka[]
  readonly balik: string
}
interface Zvonenie {
  /** Kedy sa má zazvoniť; chýba, keď nie je prečo. */
  readonly kedy?: number
  /** Koľkokrát ešte zopakovať, kým sa človek nepozrie. */
  readonly este?: number
  readonly pokusov?: number
  readonly naposledy?: number
  readonly dnes?: number
  /** Podpis zvončeka, ktorého odber služba odmietla. Zvonček sám je už zmazaný. */
  readonly zruseny?: string
}
export interface StavZvonceka {
  /** Deň UTC, ktorému patria počítadlá `dnes`. */
  readonly den: number
  /** Riadky, ktoré zvončeky kedy stáli; rátajú sa do rozpočtu priestoru (0002 §9). */
  readonly riadkov: number
  /** Kedy treba trvalo zmazať náhrobky; `null` = žiadne nečakajú. */
  readonly zmazat: number | null
  readonly zariadenia: Readonly<Record<KlucZvonceka, Zvonenie>>
}
export type Zvonceky = ReadonlyMap<KlucZvonceka, Zvoncek>
export const zvoncekyDruhu = (zvonceky: Zvonceky, druh: DruhZvonceka): Zvonceky => new Map([...zvonceky].filter(([kluc]) => druhZvonceka(kluc) === druh))

export interface Zazvonenie {
  readonly kluc: KlucZvonceka
  readonly podpis: string
  readonly adresa: URL
  readonly hlavicky: Readonly<Record<string, string>>
  readonly balik: Bajty
}

export const prazdnyStav = (cas: number, zmazat: number | null): StavZvonceka => ({ den: denUtc(cas), riadkov: 0, zmazat, zariadenia: {} })

export function dnesnyStav(s: StavZvonceka, cas: number): StavZvonceka {
  const den = denUtc(cas)
  if (s.den === den) return s
  return { ...s, den, zariadenia: Object.fromEntries(Object.entries(s.zariadenia).map(([id, { dnes: _, ...z }]) => [id, z])) }
}

const koniec = (z: Zvoncek): number => z.okna.at(-1)?.do ?? 0
export const mamZvoncek = (z: Zvoncek | undefined, stav: Zvonenie | undefined): SpravaZvoncekMam => ({ podpis: z?.podpis ?? null, do: z ? koniec(z) : 0, zruseny: !z && stav?.zruseny !== undefined })

/** Zvonček zo správy zariadenia, alebo prečo sa neprijme. `rovnake` sú uložené zvončeky toho istého druhu. */
export function zoSpravy(s: SpravaZvoncek, clen: IdHex, kluc: KlucZvonceka, rovnake: Zvonceky, cas: number): Zvoncek | 'nespravne' | 'plny' {
  if (s.adresa === null || s.kluc === null || !adresaSluzby(s.adresa)) return 'nespravne'
  if (s.okna[0]!.od < cas - DEN || s.okna.at(-1)!.do > cas + ZVONCEK.dopredu + DEN) return 'nespravne'
  if ([...rovnake].filter(([k, z]) => k !== kluc && z.clen === clen).length >= BUDIKY.zariadeni) return 'plny'
  return { clen, podpis: s.podpis, adresa: s.adresa, kluc: naB64(s.kluc), opakovat: s.opakovat, okna: s.okna, balik: naB64(s.upozornenia[0]!) }
}

/** Zariadenie si zvonček vymenilo: čo malo zazvoniť, ostáva; opakovanie len vtedy, keď ho človek stále chce. */
export function poVymene(doteraz: Zvonenie | undefined, novy: Zvoncek): Zvonenie {
  const { zruseny: _, ...z } = doteraz ?? {}
  if (z.este === undefined || novy.opakovat) return z
  const { este: __, kedy: ___, ...bezOpakovania } = z
  return bezOpakovania
}

/** Najbližšia chvíľa od `cas`, na ktorú má zariadenie lístok; na tiché hodiny ho nemá. */
const vOkne = (z: Zvoncek, cas: number): number | undefined => {
  const o = z.okna.find((x) => x.do > cas)
  return o && Math.max(o.od, cas)
}

/** Niekto pridal vec alebo pridelil pripomienku: komu a kedy zazvoniť. Keď sa nič nemení, vráti ten istý stav a nič sa nezapíše. */
export function zazvon(doteraz: StavZvonceka, zvonceky: Zvonceky, komu: (clen: IdHex) => boolean, cas: number): StavZvonceka {
  const s = dnesnyStav(doteraz, cas)
  const zariadenia = { ...s.zariadenia }
  let zmena = false
  for (const [id, z] of zvonceky) {
    const mal = zariadenia[id] ?? {}
    if (!komu(z.clen) || (mal.dnes ?? 0) >= ZA_DEN) continue
    const kedy = vOkne(z, Math.max(cas + POCKAJ, (mal.naposledy ?? 0) + ODSTUP))
    // Prvé zvonenie, ktoré ešte len príde, má všetko, čo pribudne dovtedy.
    if (kedy === undefined || (mal.kedy !== undefined && mal.este === undefined && mal.kedy <= kedy)) continue
    const { este: _, pokusov: __, ...ostatne } = mal
    zariadenia[id] = { ...ostatne, kedy: Math.min(kedy, mal.kedy ?? Infinity) }
    zmena = true
  }
  return zmena ? { ...s, zariadenia } : doteraz
}

/** Človek nové videl na niektorom zo svojich zariadení; `zvonceky` sú len toho druhu, ktorého sa to týka. */
export function videne(s: StavZvonceka, zvonceky: Zvonceky, clen: IdHex): StavZvonceka {
  const jeho = Object.entries(s.zariadenia).filter(([id, z]) => z.kedy !== undefined && zvonceky.get(id)?.clen === clen)
  if (jeho.length === 0) return s
  return { ...s, zariadenia: { ...s.zariadenia, ...Object.fromEntries(jeho.map(([id, { kedy: _, este: __, pokusov: ___, ...z }]) => [id, z])) } }
}

export const zvoniNajskor = (s: StavZvonceka): number | null => Object.values(s.zariadenia).reduce<number | null>((von, { kedy }) => (kedy === undefined ? von : Math.min(von ?? Infinity, kedy)), null)
/** Kedy zabudnúť prvý zvonček, ktorý už nemá lístok. */
export const konciNajskor = (zvonceky: Zvonceky): number | null => [...zvonceky.values()].reduce<number | null>((von, z) => Math.min(von ?? Infinity, koniec(z)), null)
export const skoncene = (zvonceky: Zvonceky, cas: number): KlucZvonceka[] => [...zvonceky].filter(([, z]) => koniec(z) <= cas).map(([id]) => id)

/**
 * Čo odovzdať teraz a stav, v ktorom je to už odovzdané. Zapíše sa skôr, než sa zavolá služba: keby objekt medzitým
 * skončil, radšej raz nezazvoní, než by zvonil dookola.
 */
export function splatneZvonenia(doteraz: StavZvonceka, zvonceky: Zvonceky, cas: number): { readonly stav: StavZvonceka; readonly komu: readonly Zazvonenie[] } {
  const s = dnesnyStav(doteraz, cas)
  const zariadenia = { ...s.zariadenia }
  const komu: Zazvonenie[] = []
  for (const [id, stav] of Object.entries(s.zariadenia)) {
    if (stav.kedy === undefined || stav.kedy > cas || komu.length >= NARAZ) continue
    const { kedy: _, este, ...ostatne } = stav
    const z = zvonceky.get(id)
    const adresa = z && adresaSluzby(z.adresa)
    const teraz = z && vOkne(z, cas)
    if (!z || !adresa || teraz === undefined || (stav.dnes ?? 0) >= ZA_DEN) {
      zariadenia[id] = ostatne
      continue
    }
    // Budík objektu môže prísť neskoro, až do tichých hodín; zazvoní sa po nich.
    if (teraz > cas) {
      zariadenia[id] = { ...stav, kedy: teraz }
      continue
    }
    const okno = z.okna.find((x) => x.do > cas)!
    const zostava = este ?? (z.opakovat ? OPAKOVANI : 0)
    const dalsie = zostava > 0 ? vOkne(z, cas + OPAKUJ_PO) : undefined
    zariadenia[id] = { ...ostatne, naposledy: cas, dnes: (stav.dnes ?? 0) + (stav.pokusov ? 0 : 1), ...(dalsie === undefined ? {} : { kedy: dalsie, este: zostava - 1 }) }
    komu.push({
      kluc: id, podpis: z.podpis, adresa, balik: zB64(z.balik),
      hlavicky: {
        authorization: `vapid t=${okno.listok}, k=${z.kluc}`,
        'content-type': 'application/octet-stream',
        'content-encoding': 'aes128gcm',
        // V tichých hodinách nepríde ani to, čo služba nestihla doručiť skôr.
        ttl: String(Math.floor(Math.min(druhZvonceka(id) === 'nakup' ? PLATNOST : Infinity, okno.do - cas) / 1000)),
        urgency: 'high',
        // Kým je telefón vypnutý, u služby čaká len posledné. Hodnota nesmie službe povedať, o čo ide, tá ju vidí nezašifrovanú.
        topic: z.podpis,
      },
    })
  }
  return { stav: { ...s, zariadenia }, komu }
}

/** Čo z odovzdávania vyplynulo: komu skúsiť znova a čí odber už neplatí. Úspech nič nemení. */
export function poZvoneni(
  s: StavZvonceka, zvonceky: Zvonceky, vysledky: readonly (Zazvonenie & { readonly vysledok: VysledokDorucenia })[], cas: number,
): { readonly stav: StavZvonceka; readonly zrusene: readonly KlucZvonceka[] } {
  const zariadenia = { ...s.zariadenia }
  const zrusene: KlucZvonceka[] = []
  let zmena = false
  for (const v of vysledky) {
    // Medzitým si zariadenie mohlo zvonček vymeniť alebo zrušiť.
    if (zvonceky.get(v.kluc)?.podpis !== v.podpis) continue
    const stav = zariadenia[v.kluc] ?? {}
    if (v.vysledok === 'zruseny_odber') {
      zariadenia[v.kluc] = { zruseny: v.podpis }
      zrusene.push(v.kluc)
      zmena = true
    }
    const po = v.vysledok === 'znova' ? ZNOVA_PO[stav.pokusov ?? 0] : undefined
    if (po !== undefined) {
      zariadenia[v.kluc] = { ...stav, pokusov: (stav.pokusov ?? 0) + 1, kedy: Math.min(cas + po, stav.kedy ?? Infinity) }
      zmena = true
    } else if (stav.pokusov !== undefined && v.vysledok !== 'zruseny_odber') {
      const { pokusov: _, ...ostatne } = stav
      zariadenia[v.kluc] = ostatne
      zmena = true
    }
  }
  return { stav: zmena ? { ...s, zariadenia } : s, zrusene }
}

/** Stav bez zvončekov, ktoré už nie sú; `zruseny` ostáva, aby sa o tom zariadenie dozvedelo. */
export const bezZvoncekov = (s: StavZvonceka, ids: readonly KlucZvonceka[]): StavZvonceka => ({ ...s, zariadenia: Object.fromEntries(Object.entries(s.zariadenia).filter(([id]) => !ids.includes(id))) })
