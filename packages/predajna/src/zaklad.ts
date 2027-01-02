// SPDX-License-Identifier: MPL-2.0
// Spoločný základ cvičnej predajne: výsledok s dôvodom, celé čísla, dni a náhoda z čísla úlohy (0034).

/** Prečo sa niečo nedá. Každý dôvod má vetu v obsah/predajna/texty-sk.json, v časti `dovody`. */
export const DOVODY = [
  // obsah a doplnky
  'zly_typ', 'nezname_pole', 'chyba_pole', 'mimo_rozsahu', 'zly_text', 'privela', 'novsi_tvar', 'zly_tvar', 'kod_obsadeny', 'id_obsadene',
  'neuplny_tovar', 'zla_sadzba', 'neznamy_dodavatel', 'nie_je',
  // pravidlá
  'pravidlo_chyba', 'pravidlo_neoverene',
  // kódy a tovar
  'kod_tvar', 'kod_kontrola', 'kod_cudzi', 'neznamy_kod', 'neznamy_tovar', 'zle_mnozstvo', 'prazdna_vaha', 'len_kusy', 'len_vaha',
  // pokladnica
  'nie_je_smena', 'smena_bezi', 'zly_kod', 'zamknuta', 'najprv_vek', 'po_medzisucte', 'najprv_medzisucet', 'caka_vydavok', 'caka_doklad', 'nic_na_overenie',
  'prazdny_nakup', 'rozrobeny_nakup', 'odlozeny_nakup', 'neznamy_riadok', 'riadok_stornovany', 'len_storno', 'zla_zlava', 'treba_veduceho', 'nema_zalohu',
  'uz_platene', 'nie_je_platba', 'zla_suma', 'hotovost_na_5', 'len_hotovost', 'nie_je_v_zasuvke', 'chyba_vydavok', 'dosiel_papier', 'neznamy_doklad', 'uz_vratene',
  // zásoby a regál
  'malo_zasob', 'neznama_sarza', 'plny_regal', 'chyba_rozhodnutie',
] as const
export type Dovod = (typeof DOVODY)[number]

export interface Odmietnutie {
  readonly ok: false
  readonly dovod: Dovod
  /** Presné miesto v neznámych údajoch, napríklad `tovar[3].cena`. */
  readonly kde?: string
}
export type Vysledok<T> = { readonly ok: true; readonly hodnota: T } | Odmietnutie

export const ano = <T>(hodnota: T): Vysledok<T> => ({ ok: true, hodnota })
export const nie = (dovod: Dovod, kde?: string): Odmietnutie => (kde === undefined ? { ok: false, dovod } : { ok: false, dovod, kde })

// ── Celé čísla ──

/** Podiel zaokrúhlený na celé, polovica od nuly. Počíta sa zvyškom, aby výsledok nezávisel od desatinných čísel. */
export function podiel(citatel: number, menovatel: number): number {
  if (citatel < 0) return -podiel(-citatel, menovatel) || 0
  const zvysok = citatel % menovatel
  return (citatel - zvysok) / menovatel + (2 * zvysok >= menovatel ? 1 : 0)
}
/** Podiel nahor; predajňa neobjedná pol kartónu. */
export const nahor = (citatel: number, menovatel: number): number => (citatel + ((menovatel - (citatel % menovatel)) % menovatel)) / menovatel
export const nadol = (citatel: number, menovatel: number): number => (citatel - (citatel % menovatel)) / menovatel
export const sucetZ = <T>(co: readonly T[], f: (x: T) => number): number => co.reduce((n, x) => n + f(x), 0)

/** Rozdelí sumu podľa váh tak, že časti dajú presne ju; zvyšné centy dostanú najväčšie zvyšky. */
export function rozdel(suma: number, vahy: readonly number[]): number[] {
  const spolu = sucetZ(vahy, (v) => v)
  if (spolu === 0) return vahy.map(() => 0)
  const casti = vahy.map((v) => nadol(suma * v, spolu))
  const poradie = vahy.map((v, i) => [(suma * v) % spolu, i] as const).sort((a, b) => b[0] - a[0] || a[1] - b[1])
  const chyba = suma - sucetZ(casti, (c) => c)
  for (const [, i] of poradie.slice(0, chyba)) casti[i]!++
  return casti
}

// ── Dni a čas ──

/** `RRRR-MM-DD`. */
export type Den = string
/** `RRRR-MM-DDTHH:MM:SS`, miestny čas predajne. Dáva ho ten, kto logiku volá; ako text sa dá porovnávať aj tlačiť. */
export type Cas = string

const DEN_MS = 86_400_000
const naMs = (c: string): number => Date.parse(`${c.length === 10 ? `${c}T00:00:00` : c}Z`)
export const denZ = (c: Cas): Den => c.slice(0, 10)
export const jeDen = (x: string): boolean => /^\d{4}-\d\d-\d\d$/.test(x) && !Number.isNaN(naMs(x)) && new Date(naMs(x)).toISOString().startsWith(x)
export const pridajDni = (d: Den, dni: number): Den => new Date(naMs(d) + dni * DEN_MS).toISOString().slice(0, 10)
export const dniMedzi = (od: Den, po: Den): number => (naMs(po) - naMs(od)) / DEN_MS
export const pridajSekundy = (c: Cas, s: number): Cas => new Date(naMs(c) + s * 1000).toISOString().slice(0, 19)
export const sekundMedzi = (od: Cas, po: Cas): number => nadol(naMs(po) - naMs(od), 1000)

// ── Náhoda z čísla ──

export type Nahoda = () => number
/** Mulberry32: to isté číslo dá na každom počítači tú istú úlohu. */
export function nahodaZo(zarodok: number): Nahoda {
  let a = zarodok >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
/** Celé číslo od–do vrátane oboch. */
export const medzi = (r: Nahoda, od: number, po: number): number => od + Math.floor(r() * (po - od + 1))
export const jedno = <T>(r: Nahoda, z: readonly T[]): T => z[Math.floor(r() * z.length)]!
export function zamiesaj<T>(r: Nahoda, co: readonly T[]): T[] {
  const v = [...co]
  for (let i = v.length - 1; i > 0; i--) {
    const j = medzi(r, 0, i)
    ;[v[i], v[j]] = [v[j]!, v[i]!]
  }
  return v
}
export const vyber = <T>(r: Nahoda, co: readonly T[], kolko: number): T[] => zamiesaj(r, co).slice(0, kolko)
