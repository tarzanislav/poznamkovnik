// SPDX-License-Identifier: AGPL-3.0-only
//
// Budíky účtu (0009 B2): čo sa má komu a kedy odovzdať. Celý stav je jeden riadok v `meta` súkromného priestoru, takže
// zmena aj doručenie stoja jeden zapísaný riadok, nech má účet zariadení koľkokoľvek. Kto čo smie zapísať, posudzuje sa
// tu; úložisko, budík objektu a volanie služby má `Priestor`.
import {
  adresaSluzby, type Bajty, BUDIKY, DLZKA_ODTLACKU_ADRESY, HODINA, type IdBudika, type IdHex, naB64, naHex, type SpravaBudiky, type SpravaBudikyMam,
  textNaBajty, zB64,
} from '@poznamkovnik/protokol'
import { denUtc } from './hodiny'
import { sha256 } from './overenie'

interface Budik {
  readonly id: IdBudika
  readonly kedy: number
  readonly listok: string
  readonly balik: string
  /** Po neúspechu: koľko pokusov už bolo a kedy bude ďalší. */
  readonly pokusov?: number
  readonly znova?: number
}
interface Zariadenie {
  readonly odtlacok: string
  /** Chýbajú, keď odber služba odmietla; odtlačok ostáva, aby si zariadenie vypýtalo nový. */
  readonly odber?: { readonly adresa: string; readonly kluc: string }
  readonly dnes: number
  readonly budiky: readonly Budik[]
}
export interface StavUctu {
  /** Deň UTC, ktorému patria počítadlá `zapisov` a `dnes`. */
  readonly den: number
  readonly zapisov: number
  /** Riadky, ktoré budíky kedy stáli; rátajú sa do rozpočtu priestoru (0002 §9). */
  readonly riadkov: number
  /** Kedy treba trvalo zmazať náhrobky; `null` = žiadne nečakajú. Kvôli upozorneniu sa tak neprechádzajú všetky. */
  readonly zmazat: number | null
  readonly zariadenia: Readonly<Record<IdHex, Zariadenie>>
}

export interface Dorucenie {
  readonly zariadenie: IdHex
  readonly odtlacok: string
  readonly id: IdBudika
  readonly adresa: URL
  readonly hlavicky: Readonly<Record<string, string>>
  readonly balik: Bajty
}
export type VysledokDorucenia = 'dorucene' | 'odmietnute' | 'zruseny_odber' | 'znova'

/** Po chybe siete alebo služby ešte dva pokusy. */
const ZNOVA_PO = [60_000, 300_000] as const
/** Bezplatný plán dovolí jednému prebudeniu 50 odchádzajúcich požiadaviek; zvyšok ide v ďalšom. */
const NARAZ = 40
/** Hodiny zariadenia smú byť o toľko inde. */
const ODCHYLKA = HODINA

const prazdny = (cas: number, zmazat: number | null): StavUctu => ({ den: denUtc(cas), zapisov: 0, riadkov: 0, zmazat, zariadenia: {} })

/** Stav s počítadlami dnešného dňa. */
function dnesny(b: StavUctu, cas: number): StavUctu {
  const den = denUtc(cas)
  if (b.den === den) return b
  return { ...b, den, zapisov: 0, zariadenia: Object.fromEntries(Object.entries(b.zariadenia).map(([id, z]) => [id, { ...z, dnes: 0 }])) }
}

export const odtlacokAdresy = async (adresa: string): Promise<string> => naHex((await sha256(textNaBajty(adresa))).subarray(0, DLZKA_ODTLACKU_ADRESY))

const kedyDalej = (x: Budik): number => x.znova ?? x.kedy

/** Kedy má objekt najbližšie čo doručiť. */
export function najblizsi(b: StavUctu): number | null {
  let von: number | null = null
  for (const z of Object.values(b.zariadenia)) for (const x of z.budiky) von = Math.min(von ?? Infinity, kedyDalej(x))
  return von
}
export const maOdber = (b: StavUctu): boolean => Object.values(b.zariadenia).some((z) => z.odber)

/** Čo server prezradí zariadeniam účtu; upozornenie, ktorého čas nastal, už neráta. */
export function prehlad(b: StavUctu | undefined, cas: number): SpravaBudikyMam {
  if (!b) return { zapisov: 0, zariadenia: [] }
  const s = dnesny(b, cas)
  return {
    zapisov: s.zapisov,
    zariadenia: Object.entries(s.zariadenia).map(([zariadenie, z]) => ({
      zariadenie, odtlacok: z.odtlacok, zruseny: !z.odber, dnes: z.dnes, budiky: z.budiky.filter((x) => x.kedy > cas).map((x) => x.id),
    })),
  }
}

/**
 * Nový stav po správe `budiky`, alebo prečo sa neprijme. Správa sa prijme celá alebo vôbec; keď nič nemení, vráti sa
 * pôvodný stav a nič sa nezapíše. `odtlacky` sú odtlačky adries v poradí `s.zoznamy`, `smie` povie, či zariadenie
 * patrí účtu a nie je odpojené.
 */
export function prijmi(
  doteraz: StavUctu | undefined, s: SpravaBudiky, odtlacky: readonly string[], smie: (zariadenie: IdHex) => boolean, cas: number, zmazat: () => number | null,
): StavUctu | 'nespravne' | 'bez_prava' | 'plny' | 'preplnene' {
  const b = dnesny(doteraz ?? prazdny(cas, zmazat()), cas)
  const dnes = denUtc(cas)
  const zariadenia: Record<IdHex, Zariadenie> = { ...b.zariadenia }
  let zmena = false
  let lenRusi = true
  let balikov = 0
  for (const [i, z] of s.zoznamy.entries()) {
    const mal = zariadenia[z.zariadenie]
    if (z.adresa === null || z.kluc === null) {
      if (mal) zmena = true
      delete zariadenia[z.zariadenie]
      continue
    }
    lenRusi = false
    if (!smie(z.zariadenie)) return 'bez_prava'
    if (!adresaSluzby(z.adresa)) return 'nespravne'
    const odtlacok = odtlacky[i]!
    const ten = mal?.odtlacok === odtlacok ? mal : undefined
    // Túto adresu služba odmietla; zariadenie si musí vypýtať novú.
    if (ten && !ten.odber) return 'bez_prava'
    const kluc = naB64(z.kluc)
    const ostavaju = new Set(z.ostavaju)
    const budiky = (ten?.budiky ?? []).filter((x) => ostavaju.has(x.id))
    if (ten?.odber?.kluc !== kluc || budiky.length !== ten.budiky.length || z.nove.length > 0) zmena = true
    for (const n of z.nove) {
      if (n.kedy < cas - ODCHYLKA || n.kedy > cas + BUDIKY.dopredu + ODCHYLKA) return 'nespravne'
      budiky.push({ id: n.id, kedy: n.kedy, listok: n.listok, balik: naB64(s.upozornenia[balikov++]!) })
    }
    if (new Set(budiky.map((x) => x.id)).size !== budiky.length) return 'nespravne'
    const poDnoch = new Map<number, number>([[dnes, mal?.dnes ?? 0]])
    for (const x of budiky) poDnoch.set(denUtc(x.kedy), (poDnoch.get(denUtc(x.kedy)) ?? 0) + 1)
    if (budiky.length > BUDIKY.naZariadenie || Math.max(...poDnoch.values()) > BUDIKY.zaDen) return 'plny'
    zariadenia[z.zariadenie] = { odtlacok, odber: { adresa: z.adresa, kluc }, dnes: mal?.dnes ?? 0, budiky }
  }
  // Miesto po zrušenom odbere patrí tomu, kto upozornenia naozaj chce.
  for (const [id, z] of Object.entries(zariadenia)) if (!z.odber && Object.keys(zariadenia).length > BUDIKY.zariadeni) delete zariadenia[id]
  if (Object.keys(zariadenia).length > BUDIKY.zariadeni) return 'plny'
  if (!zmena) return doteraz ?? b
  // Odhlásiť sa dá vždy; bez prihlásenia ho niet čo rušiť, takže to strop neobíde.
  if (b.zapisov >= BUDIKY.zapisovZaDen && !lenRusi) return 'preplnene'
  return { ...b, zapisov: b.zapisov + 1, zariadenia }
}

/** Bez zariadenia, ktoré účet odpojil; `undefined`, keď žiadne budíky nemalo. */
export function bezZariadenia(b: StavUctu, zariadenie: IdHex): StavUctu | undefined {
  if (!b.zariadenia[zariadenie]) return undefined
  const { [zariadenie]: _, ...zariadenia } = b.zariadenia
  return { ...b, zariadenia }
}

/** Čo treba odovzdať teraz. */
export function splatne(b: StavUctu, cas: number): Dorucenie[] {
  const von: Dorucenie[] = []
  for (const [zariadenie, z] of Object.entries(b.zariadenia)) {
    const adresa = z.odber && adresaSluzby(z.odber.adresa)
    if (!adresa) continue
    for (const x of z.budiky) {
      if (kedyDalej(x) > cas || x.kedy + BUDIKY.platnost <= cas || von.length >= NARAZ) continue
      von.push({
        zariadenie, odtlacok: z.odtlacok, id: x.id, adresa, balik: zB64(x.balik),
        hlavicky: {
          authorization: `vapid t=${x.listok}, k=${z.odber!.kluc}`,
          'content-type': 'application/octet-stream',
          'content-encoding': 'aes128gcm',
          ttl: String(Math.floor((x.kedy + BUDIKY.platnost - cas) / 1000)),
          urgency: 'high',
        },
      })
    }
  }
  return von
}

/** Kód odpovede služby. 401 a 403: lístok neplatí, ani ďalší platiť nebude, preto si zariadenie vypýta nový odber. */
export function vysledok(stav: number): VysledokDorucenia {
  if (stav >= 200 && stav < 300) return 'dorucene'
  if ([401, 403, 404, 410].includes(stav)) return 'zruseny_odber'
  return stav === 429 || stav >= 500 ? 'znova' : 'odmietnute'
}

/** Stav po doručovaní. Medzitým sa mohol zoznam zmeniť, preto sa mení len to, čo v ňom ešte je. */
export function poDoruceni(doteraz: StavUctu, vysledky: readonly (Dorucenie & { readonly vysledok: VysledokDorucenia })[], cas: number): StavUctu {
  const b = dnesny(doteraz, cas)
  const zariadenia: Record<IdHex, Zariadenie> = { ...b.zariadenia }
  for (const v of vysledky) {
    const z = zariadenia[v.zariadenie]
    if (!z || z.odtlacok !== v.odtlacok) continue
    if (v.vysledok === 'zruseny_odber') {
      zariadenia[v.zariadenie] = { odtlacok: z.odtlacok, dnes: z.dnes, budiky: [] }
      continue
    }
    const x = z.budiky.find((y) => y.id === v.id)
    const pokusov = (x?.pokusov ?? 0) + 1
    const dalsi = v.vysledok === 'znova' ? ZNOVA_PO[pokusov - 1] : undefined
    zariadenia[v.zariadenie] = {
      ...z,
      dnes: z.dnes + (pokusov === 1 ? 1 : 0),
      budiky: z.budiky.flatMap((y) => (y.id !== v.id ? [y] : dalsi === undefined ? [] : [{ ...y, pokusov, znova: cas + dalsi }])),
    }
  }
  return { ...b, zariadenia }
}

/** Bez toho, čo sa nepodarilo doručiť do konca platnosti (server stál, denný limit). */
export function bezStarych(b: StavUctu, cas: number): StavUctu {
  const stary = (x: Budik): boolean => x.kedy + BUDIKY.platnost <= cas
  if (!Object.values(b.zariadenia).some((z) => z.budiky.some(stary))) return b
  return { ...b, zariadenia: Object.fromEntries(Object.entries(b.zariadenia).map(([id, z]) => [id, { ...z, budiky: z.budiky.filter((x) => !stary(x)) }])) }
}
