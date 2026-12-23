// SPDX-License-Identifier: MPL-2.0
//
// Jediné miesto, kde sa rozhoduje, kedy zariadenie na čo upozorní (0009 A). Čistá funkcia: nič neplánuje, nič si
// nepamätá. Android, web aj otvorená aplikácia berú tento zoznam.

import {
  type Cas,
  type Datum,
  type KategoriaTerminu,
  type NastaveniaPlanu,
  type PolozkaUpozornenia,
  PREDSTIH_TERMINU,
  type Pripomienka,
  type Termin,
  type Upozornenie,
  type ZaznamyPlanu,
} from '../rozhranie'
import { datumZoDna, DEN, denZDatumu, naMiestny, pasmoZariadenia, zMiestneho } from './cas'
import { casTerminu, pravidloZTextu, RANO, terminVDen, terminZCasu, vyskyty } from './opakovanie'
import { koniecTichychHodin } from './ticho'

const MINUTA = 60_000
/** Na koľko dní dopredu plán siaha. */
const DOPREDU = 14 * DEN
/** Staršie upozornenie už ako zmeškané nepríde; vec ostáva v zozname medzi zmeškanými. Dlhšie sa pamätá aj to, čo zaznelo. */
export const SPAT = 30 * DEN
/** Časovač sa môže oneskoriť; až potom je upozornenie zmeškané. */
const DOBEH = 10 * MINUTA
/** Pri `stupnovanie: bezne` sa nevybavená pripomienka ozve ešte raz a potom posledný raz: minúty po termíne a úroveň. */
const STUPNE = [
  [15, 2],
  [60, 3],
] as const
/** Strážca: od koľkých dní pred termínom denne a koľko dní po ňom ešte. */
const DENNE_OD = 3
const PO_TERMINE = 7
/** Po koľkých dňoch bez odozvy sa prvé upozornenie Strážcu zopakuje výraznejšie. */
const ZNOVA_PO = 3

type Uroven = Upozornenie['uroven']
interface Krok {
  readonly kluc: string
  /** Bez ohľadu na tiché hodiny. */
  readonly kedy: Cas
  readonly uroven: Uroven
  readonly polozka: PolozkaUpozornenia
}
interface Skupina {
  readonly polozky: Map<string, PolozkaUpozornenia>
  readonly kluce: string[]
  uroven: Uroven
}

/** Kľúč jedného upozornenia: záznam, výskyt a krok. Pamätá sa v zariadení, preto sa jeho tvar nemení. */
const kluc = (id: string, vyskyt: string, krok: string | number): string => `${id}|${vyskyt}|${krok}`

export function planUpozorneni(teraz: Cas, zaznamy: ZaznamyPlanu, nastavenia: NastaveniaPlanu): readonly Upozornenie[] {
  const { ja, zaznelo, tiche_hodiny } = nastavenia
  const pasmo = nastavenia.pasmo ?? pasmoZariadenia()
  const plan: Upozornenie[] = []
  const poTichu = new Map<Cas, Skupina>()
  const zmeskane: Skupina = { polozky: new Map(), kluce: [], uroven: 1 }

  const zarad = (k: Krok): void => {
    if (zaznelo.has(k.kluc) || k.kedy > teraz + DOPREDU) return
    const kedy = koniecTichychHodin(k.kedy, tiche_hodiny, pasmo) ?? k.kedy
    if (kedy < teraz - DOBEH) pridaj(zmeskane, k)
    else if (kedy === k.kedy) plan.push({ kluc: k.kluc, kedy, druh: k.polozka.co, uroven: k.uroven, polozky: [k.polozka], kluce: [k.kluc] })
    else {
      let s = poTichu.get(kedy)
      if (s === undefined) poTichu.set(kedy, (s = { polozky: new Map(), kluce: [], uroven: 1 }))
      pridaj(s, k)
    }
  }

  const videne = new Set<string>()
  const moja = (z: Pripomienka | Termin): boolean => {
    if (z.zmazane !== undefined || (z.komu !== undefined && z.komu !== ja) || videne.has(z.id)) return false
    videne.add(z.id)
    return true
  }
  for (const p of zaznamy.pripomienky) if (moja(p)) for (const k of krokyPripomienky(p, teraz, pasmo, zaznelo)) zarad(k)
  for (const t of zaznamy.terminy) if (moja(t)) for (const k of krokyTerminu(t, teraz, pasmo, zaznelo)) zarad(k)

  if (zmeskane.kluce.length > 0) {
    const kedy = koniecTichychHodin(teraz, tiche_hodiny, pasmo) ?? teraz
    // Čo sa ozve v tej istej chvíli po tichých hodinách, patrí do toho istého súhrnu.
    const spolu = poTichu.get(kedy)
    if (spolu !== undefined) {
      poTichu.delete(kedy)
      for (const [id, x] of spolu.polozky) zmeskane.polozky.set(id, x)
      zmeskane.kluce.push(...spolu.kluce)
      zmeskane.uroven = Math.max(zmeskane.uroven, spolu.uroven) as Uroven
    }
    plan.push({ kluc: `zmeskane|${zmeskane.kluce.at(-1)}`, kedy, druh: 'zmeskane', uroven: zmeskane.uroven, polozky: [...zmeskane.polozky.values()], kluce: zmeskane.kluce })
  }
  for (const [kedy, s] of poTichu) {
    const polozky = [...s.polozky.values()]
    const sama = polozky.length === 1
    const t = terminZCasu(kedy, pasmo)
    plan.push({ kluc: sama ? s.kluce.at(-1)! : `ticho|${t.datum}T${t.cas}`, kedy, druh: sama ? polozky[0]!.co : 'po_tichu', uroven: s.uroven, polozky, kluce: s.kluce })
  }
  return plan.sort((a, b) => a.kedy - b.kedy || (a.kluc < b.kluc ? -1 : 1))
}

/** V súhrne je každý záznam raz, s posledným výskytom. */
function pridaj(s: Skupina, k: Krok): void {
  s.polozky.set(k.polozka.zaznam.id, k.polozka)
  s.kluce.push(k.kluc)
  s.uroven = Math.max(s.uroven, k.uroven) as Uroven
}

/** Prvé upozornenie na termín; odloženie na skorší čas patrí výskytu, ktorý už niekto vybavil. */
export const prveUpozornenie = (p: Pick<Pripomienka, 'termin' | 'predstihy'>, pasmo?: string): Cas =>
  casTerminu(p.termin, pasmo) - Math.max(0, ...p.predstihy) * MINUTA

function* krokyPripomienky(p: Pripomienka, teraz: Cas, pasmo: string, zaznelo: NastaveniaPlanu['zaznelo']): Generator<Krok> {
  if (p.stav === 'hotova' || p.stav === 'zrusena') return
  const predstihy = p.predstihy.length === 0 ? [0] : [...new Set(p.predstihy)].sort((a, b) => b - a)
  const odlozene = p.stav === 'odlozena' ? p.odlozene_do : undefined
  if (odlozene !== undefined && odlozene >= teraz - SPAT) {
    yield { kluc: kluc(p.id, menoVyskytu(p, p.termin.datum), `o${odlozene}`), kedy: odlozene, uroven: 1, polozka: { co: 'pripomienka', zaznam: p, vyskyt: p.termin } }
  }
  const od = naMiestny(pasmo, teraz - SPAT).den - 1
  for (const { den } of vyskyty(p.termin, p.opakovanie === undefined ? undefined : pravidloZTextu(p.opakovanie), od)) {
    const vyskyt = terminVDen(p.termin, den)
    const cas = casTerminu(vyskyt, pasmo)
    if (cas - predstihy[0]! * MINUTA > teraz + DOPREDU) return
    const meno = menoVyskytu(p, vyskyt.datum)
    const kroky: (readonly [krok: number, uroven: Uroven])[] = predstihy.map((x) => [x, 1])
    if (p.stupnovanie === 'bezne' && !predstihy.some((x) => zaznelo.get(kluc(p.id, meno, x))?.odozva !== undefined)) kroky.push(...STUPNE.map(([po, uroven]) => [-po, uroven] as const))
    for (const [predstih, uroven] of kroky) {
      const kedy = cas - predstih * MINUTA
      if (kedy < teraz - SPAT || kedy < odKedy(p, cas, teraz) || (odlozene !== undefined && kedy <= odlozene)) continue
      yield { kluc: kluc(p.id, meno, predstih), kedy, uroven, polozka: { co: 'pripomienka', zaznam: p, vyskyt } }
    }
  }
}

const menoVyskytu = (p: Pripomienka, datum: Datum): string => (p.termin.cas === undefined ? datum : `${datum}T${p.termin.cas}`)

/**
 * Čo malo zaznieť skôr, než záznam vznikol, nie je zmeškané. Predstih, ktorý prešiel pred poslednou úpravou veci, čo
 * ešte len bude, tiež nie: človek práve zmenil dátum a vie o ňom.
 */
const odKedy = (z: Pripomienka | Termin, cas: Cas, teraz: Cas): Cas => (cas > teraz ? Math.max(z.vytvorene, z.upravene) : z.vytvorene)

/** Strážca termínov: prvý raz podľa kategórie, po troch dňoch bez odozvy znova, od troch dní pred termínom denne. */
function* krokyTerminu(t: Termin, teraz: Cas, pasmo: string, zaznelo: NastaveniaPlanu['zaznelo']): Generator<Krok> {
  const posledny = denZDatumu(t.do)
  if (posledny === undefined || t.hotovo_kedy !== undefined) return
  const cas = zMiestneho(pasmo, posledny, RANO)
  const predstih = predstihTerminu(t.kategoria)
  const prvy = kluc(t.id, t.do, predstih)
  const kroky: (readonly [den: number, krok: string | number, uroven: Uroven])[] = [[posledny - predstih, predstih, 1]]
  const zaznel = zaznelo.get(prvy)
  const prvyDen = zaznel === undefined ? posledny - predstih : naMiestny(pasmo, zaznel.kedy).den
  // Termín založený až po prvom upozornení sa po prvý raz ozve tri dni vopred.
  const bude = zaznel !== undefined || zMiestneho(pasmo, prvyDen, RANO) >= odKedy(t, cas, teraz)
  if (bude && zaznel?.odozva === undefined && prvyDen + ZNOVA_PO < posledny - DENNE_OD) kroky.push([prvyDen + ZNOVA_PO, 'znova', 2])
  for (let d = DENNE_OD; d >= -PO_TERMINE; d--) kroky.push([posledny - d, d, d > 0 ? 2 : 3])
  for (const [den, krok, uroven] of kroky) {
    const kedy = zMiestneho(pasmo, den, RANO)
    if (kedy < teraz - SPAT || kedy < odKedy(t, cas, teraz)) continue
    yield { kluc: kluc(t.id, t.do, krok), kedy, uroven, polozka: { co: 'termin', zaznam: t, vyskyt: { datum: datumZoDna(posledny), pasmo } } }
  }
}

/** Koľko dní pred termínom sa Strážca ozve prvý raz. Kategóriu z novšej verzie berie ako „iné“. */
export const predstihTerminu = (kategoria: KategoriaTerminu): number => PREDSTIH_TERMINU[kategoria] ?? PREDSTIH_TERMINU.ine
