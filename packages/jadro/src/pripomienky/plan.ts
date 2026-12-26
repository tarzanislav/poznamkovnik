// SPDX-License-Identifier: MPL-2.0
//
// Jediné miesto, kde sa rozhoduje, kedy zariadenie na čo upozorní (0009 A). Čistá funkcia: nič neplánuje, nič si
// nepamätá. Android, web aj otvorená aplikácia berú tento zoznam.

import { dniVyskytov } from '../dni/dni'
import { KROKY_PLATBY, splatnosti } from '../rozpocet/platby'
import {
  type Cas,
  type DenRoka,
  type IdClena,
  type KategoriaTerminu,
  type MiestnyTermin,
  type NastaveniaPlanu,
  type PravidelnaPlatba,
  type PolozkaUpozornenia,
  PREDSTIH_TERMINU,
  type Pripomienka,
  type PripomenutieNapadu,
  type Termin,
  type Upozornenie,
  type ZaznamyPlanu,
} from '../rozhranie'
import { datumZoDna, DEN, denZDatumu, naMiestny, pasmoZariadenia, zMiestneho } from './cas'
import { casTerminu, casVDen, pravidloZTextu, RANO, terminVDen, terminZCasu, vyskyty } from './opakovanie'
import { koniecOkna, oknaTicha } from './ticho'

const MINUTA = 60_000
/** Na koľko dní dopredu plán siaha, keď si volajúci nepovie inak. */
const DOPREDU = 14 * DEN
/** Staršie upozornenie už ako zmeškané nepríde; vec ostáva v zozname medzi zmeškanými. Dlhšie sa pamätá aj to, čo zaznelo. */
export const SPAT = 30 * DEN
/** Časovač sa môže oneskoriť; až potom je upozornenie zmeškané. */
const DOBEH = 10 * MINUTA
/** Pri `stupnovanie: bezne` sa pripomienka bez odozvy ozve ešte raz a potom posledný raz: predstih (záporný je po termíne) a úroveň. */
const STUPNE = [
  [-15, 2],
  [-60, 3],
] as const
/** Strážca: od koľkých dní pred termínom denne a koľko dní po ňom ešte. */
const DENNE_OD = 3
export const PO_TERMINE = 7
/** Dokedy sa dá ešte pripomenúť deň, ktorý už bol: po víkende bez telefónu alebo po dlhších tichých hodinách. */
const PO_DNI = 2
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
  const { ja, zaznelo, dopredu = DOPREDU } = nastavenia
  const pasmo = nastavenia.pasmo ?? pasmoZariadenia()
  const ticho = oknaTicha(nastavenia.tiche_hodiny, pasmo, teraz - SPAT, (SPAT + dopredu) / DEN + 8)
  const plan: Upozornenie[] = []
  const poTichu = new Map<Cas, Skupina>()
  const zmeskane: Skupina = { polozky: new Map(), kluce: [], uroven: 1 }

  const zarad = (k: Krok): void => {
    if (zaznelo.has(k.kluc) || k.kedy > teraz + dopredu) return
    const kedy = koniecOkna(ticho, k.kedy) ?? k.kedy
    if (kedy < teraz - DOBEH) {
      if (nastavenia.lenBuduce !== true) pridaj(zmeskane, k)
    } else if (kedy === k.kedy) plan.push({ kluc: k.kluc, kedy, druh: k.polozka.co, uroven: k.uroven, polozky: [k.polozka], kluce: [k.kluc] })
    else {
      let s = poTichu.get(kedy)
      if (s === undefined) poTichu.set(kedy, (s = { polozky: new Map(), kluce: [], uroven: 1 }))
      pridaj(s, k)
    }
  }

  /** Narodeniny, splatnosť ani nápad nie sú úloha, ktorá mešká: platí vždy len posledný krok, a ten hovorí, ako je to teraz. */
  const zaradDen = ({ do: do_, ...k }: KrokDna): void => {
    if (zaznelo.has(k.kluc) || k.kedy > teraz + dopredu) return
    let kedy = koniecOkna(ticho, k.kedy) ?? k.kedy
    const meska = kedy < teraz - DOBEH
    if (meska) {
      if (nastavenia.lenBuduce === true) return
      kedy = koniecOkna(ticho, teraz) ?? teraz
    }
    if (kedy >= do_) return
    if (kedy === k.kedy || (meska && kedy === teraz)) return void plan.push({ kluc: k.kluc, kedy, druh: k.polozka.co, uroven: 1, polozky: [k.polozka], kluce: [k.kluc] })
    let s = poTichu.get(kedy)
    if (s === undefined) poTichu.set(kedy, (s = { polozky: new Map(), kluce: [], uroven: 1 }))
    pridaj(s, k)
  }

  const videne = new Set<string>()
  const moja = (z: Pripomienka | Termin): boolean => {
    if (!jePreMna(z, ja) || videne.has(z.id)) return false
    videne.add(z.id)
    return true
  }
  for (const p of zaznamy.pripomienky) if (moja(p)) for (const k of krokyPripomienky(p, teraz, ja, pasmo, zaznelo, dopredu)) zarad(k)
  for (const t of zaznamy.terminy) if (moja(t)) for (const k of krokyTerminu(t, teraz, ja, pasmo, zaznelo)) zarad(k)

  for (const d of zaznamy.dni ?? []) for (const k of krokyDna(d, teraz, pasmo, dopredu)) zaradDen(k)
  for (const p of zaznamy.platby ?? []) for (const k of krokyPlatby(p, teraz, pasmo, dopredu)) zaradDen(k)
  for (const n of zaznamy.napady ?? []) if (n.kedy >= teraz - SPAT) zaradDen(krokNapadu(n, pasmo))
  if (nastavenia.lenBuduce !== true) {
    for (const l of zaznamy.limity ?? []) {
      const kluce = (l.percent === 100 ? ([80, 100] as const) : ([80] as const)).map((x) => kluc(l.id, l.mesiac, x))
      const posledny = kluce.at(-1)!
      if (zaznelo.has(posledny)) continue
      plan.push({ kluc: posledny, kedy: koniecOkna(ticho, teraz) ?? teraz, druh: 'limit', uroven: 1, polozky: [{ co: 'limit', zaznam: l, vyskyt: { datum: l.mesiac, pasmo } }], kluce })
    }
  }

  if (zmeskane.kluce.length > 0) {
    const kedy = koniecOkna(ticho, teraz) ?? teraz
    // Súhrn po tichých hodinách, ktorý je na rade dovtedy, sa ukáže spolu s ním, nie ako ďalšie okno.
    for (const [k, spolu] of poTichu) {
      if (k > kedy) continue
      poTichu.delete(k)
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
  // Ukazujú sa v tomto poradí a posledné ostane navrchu; narodeniny majú byť nad súhrnom zmeškaných.
  const vaha = (u: Upozornenie): number => (u.druh === 'zmeskane' ? 0 : 1)
  return plan.sort((a, b) => a.kedy - b.kedy || vaha(a) - vaha(b) || (a.kluc < b.kluc ? -1 : 1))
}

/** Pridelené mne, moje bez „Komu“ a spoločné bez „Komu“ (0009 A2). */
export const jePreMna = (z: Pripomienka | Termin, ja: string): boolean => z.zmazane === undefined && (z.komu === undefined || z.komu === ja)

/** Neskoršie opakovania tej istej veci, ktoré po odozve na toto upozornenie už netreba. */
export function zrusiOdozva(u: Upozornenie): readonly string[] {
  return u.kluce.flatMap((k) => {
    const [id = '', vyskyt = '', krok = ''] = k.split('|')
    const p = u.polozky.find((x) => x.zaznam.id === id)
    if (p === undefined || (p.co !== 'pripomienka' && p.co !== 'termin')) return []
    if (!('termin' in p.zaznam)) return krok === String(predstihTerminu(p.zaznam.kategoria)) ? [kluc(id, vyskyt, 'znova')] : []
    const stupnuje = p.zaznam.stupnovanie === 'bezne' && Number(krok) <= Math.min(...p.zaznam.predstihy, ...(p.zaznam.predstihy.length === 0 ? [0] : []))
    return stupnuje ? STUPNE.map(([x]) => kluc(id, vyskyt, x)) : []
  })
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

function* krokyPripomienky(p: Pripomienka, teraz: Cas, ja: IdClena, pasmo: string, zaznelo: NastaveniaPlanu['zaznelo'], dopredu: number): Generator<Krok> {
  if (p.stav === 'hotova' || p.stav === 'zrusena') return
  const predstihy = p.predstihy.length === 0 ? [0] : [...new Set(p.predstihy)].sort((a, b) => b - a)
  const kroky: (readonly [krok: number, uroven: Uroven])[] = predstihy.map((x) => [x, 1])
  if (p.stupnovanie === 'bezne') kroky.push(...STUPNE)
  const odlozene = p.stav === 'odlozena' ? p.odlozene_do : undefined
  let odlozenyVyskyt = p.termin
  const dnes = naMiestny(pasmo, teraz).den
  const zaDnom = dnes + dopredu / DEN + Math.ceil(predstihy[0]! / 1440) + 1
  // Zo starších výskytov opakovanej veci stačí posledný; keby zmeškaná bola každý deň mesiaca, vie sa o nej raz.
  const dni: number[] = []
  for (const { den } of vyskyty(p.termin, p.opakovanie === undefined ? undefined : pravidloZTextu(p.opakovanie), dnes - SPAT / DEN - 1)) {
    if (den > zaDnom) break
    if (den < dnes - 1) dni[0] = den
    else dni.push(den)
  }
  // Z opakovanej veci, ktorú mi niekto pridelil, sa hneď ozve len najbližší výskyt.
  let pridelene = prideleneInym(p, ja)
  for (const den of dni) {
    const cas = casVDen(p.termin, den, pasmo)
    const vyskyt = terminVDen(p.termin, den)
    if (odlozene !== undefined && cas <= odlozene) odlozenyVyskyt = vyskyt
    const meno = menoVyskytu(vyskyt)
    // Odozva na skoršie upozornenie (deň vopred) nehovorí nič o tom, či si človek všimne to hlavné.
    const zareagoval = p.stupnovanie === 'bezne' && kroky.some(([x]) => x <= predstihy.at(-1)! && zaznelo.get(kluc(p.id, meno, x))?.odozva !== undefined)
    const casy = poPrideleni(kroky.map(([krok, uroven]) => ({ krok, uroven, kedy: cas - krok * MINUTA })), cas, pridelene)
    if (pridelene !== undefined && cas > pridelene) pridelene = undefined
    for (const { krok, uroven, kedy } of casy) {
      if (kedy < teraz - SPAT || kedy > teraz + dopredu || kedy < odKedy(p, cas, teraz, ja) || (odlozene !== undefined && kedy <= odlozene) || (krok < 0 && zareagoval)) continue
      yield { kluc: kluc(p.id, meno, krok), kedy, uroven, polozka: { co: 'pripomienka', zaznam: p, vyskyt } }
    }
  }
  if (odlozene !== undefined && odlozene >= teraz - SPAT) {
    yield { kluc: kluc(p.id, menoVyskytu(odlozenyVyskyt), `o${odlozene}`), kedy: odlozene, uroven: 1, polozka: { co: 'pripomienka', zaznam: p, vyskyt: odlozenyVyskyt } }
  }
}

export const menoVyskytu = ({ datum, cas }: MiestnyTermin): string => (cas === undefined ? datum : `${datum}T${cas}`)

/**
 * Čo malo zaznieť skôr, než záznam vznikol, nie je zmeškané. Pri veci, čo ešte len bude, nie je zmeškaný ani predstih,
 * ktorý prešiel skôr, než som jej sám zmenil dátum, alebo než ju „Hotovo“ posunulo. Zmena od iného človeka moje
 * upozornenie nezahodí, neviem o nej.
 */
function odKedy(z: Pripomienka | Termin, cas: Cas, teraz: Cas, ja: IdClena): Cas {
  const zmena = z.zmena_datumu
  return cas > teraz && zmena !== undefined && (zmena.kto === undefined || zmena.kto === ja) ? Math.max(z.vytvorene, zmena.kedy) : z.vytvorene
}

/** Kedy mi vec niekto iný pridelil. */
const prideleneInym = (z: Pripomienka | Termin, ja: IdClena): Cas | undefined => (z.komu === ja && z.pridelil !== undefined && z.pridelil !== ja ? z.pridelene : undefined)

/** Z upozornení, ktoré prešli skôr, než vec mala koho upozorniť, príde posledné hneď po pridelení. */
function poPrideleni<K extends { readonly kedy: Cas }>(kroky: readonly K[], cas: Cas, pridelene: Cas | undefined): readonly K[] {
  if (pridelene === undefined || cas <= pridelene) return kroky
  const presli = kroky.filter((k) => k.kedy < pridelene)
  if (presli.length === 0) return kroky
  return [{ ...presli.reduce((a, b) => (b.kedy > a.kedy ? b : a)), kedy: pridelene }, ...kroky.filter((k) => k.kedy >= pridelene)]
}

/** Strážca termínov: prvý raz podľa kategórie, po troch dňoch bez odozvy znova, od troch dní pred termínom denne. */
function* krokyTerminu(t: Termin, teraz: Cas, ja: IdClena, pasmo: string, zaznelo: NastaveniaPlanu['zaznelo']): Generator<Krok> {
  const posledny = denZDatumu(t.do)
  if (posledny === undefined || t.hotovo_kedy !== undefined) return
  const cas = zMiestneho(pasmo, posledny, RANO)
  const predstih = predstihTerminu(t.kategoria)
  const prvy = kluc(t.id, t.do, predstih)
  const kroky: (readonly [den: number, krok: string | number, uroven: Uroven])[] = [[posledny - predstih, predstih, 1]]
  const zaznel = zaznelo.get(prvy)
  const pridelene = prideleneInym(t, ja)
  const prvyDen = zaznel !== undefined ? naMiestny(pasmo, zaznel.kedy).den : Math.max(posledny - predstih, pridelene === undefined ? -Infinity : naMiestny(pasmo, pridelene).den)
  // Termín založený až po prvom upozornení sa po prvý raz ozve tri dni vopred.
  const bude = zaznel !== undefined || Math.max(zMiestneho(pasmo, prvyDen, RANO), pridelene ?? 0) >= odKedy(t, cas, teraz, ja)
  if (bude && zaznel?.odozva === undefined && prvyDen + ZNOVA_PO < posledny - DENNE_OD) kroky.push([prvyDen + ZNOVA_PO, 'znova', 2])
  for (let d = DENNE_OD; d >= -PO_TERMINE; d--) kroky.push([posledny - d, d, d > 0 ? 2 : 3])
  for (const { krok, uroven, kedy } of poPrideleni(kroky.map(([den, krok, uroven]) => ({ krok, uroven, kedy: zMiestneho(pasmo, den, RANO) })), cas, pridelene)) {
    if (kedy < teraz - SPAT || kedy < odKedy(t, cas, teraz, ja)) continue
    yield { kluc: kluc(t.id, t.do, krok), kedy, uroven, polozka: { co: 'termin', zaznam: t, vyskyt: { datum: datumZoDna(posledny), pasmo } } }
  }
}

interface KrokDna extends Krok {
  /** Odkedy to už neplatí: hovorí to ďalší krok, alebo je po dni. */
  readonly do: Cas
}

/** Dôležitý deň: ráno toľko dní vopred, koľko si človek zvolil. Pamätný deň sa dodatočne nepripomína. */
function* krokyDna(d: DenRoka, teraz: Cas, pasmo: string, dopredu: number): Generator<KrokDna> {
  if (d.kroky.length === 0) return
  const dnes = naMiestny(pasmo, teraz).den
  for (const den of dniVyskytov(d.den, dnes - PO_DNI, dnes + Math.ceil(dopredu / DEN) + d.kroky[0]!)) {
    const vyskyt = { datum: datumZoDna(den), pasmo }
    for (const [i, krok] of d.kroky.entries()) {
      const kedy = zMiestneho(pasmo, den - krok, RANO)
      const dalsi = d.kroky[i + 1]
      // Kto si človeka práve zapísal, o jeho dni vie.
      if (kedy < d.vytvorene || kedy < teraz - SPAT) continue
      yield {
        kluc: kluc(d.id, vyskyt.datum, krok),
        kedy,
        do: dalsi !== undefined ? zMiestneho(pasmo, den - dalsi, RANO) : zMiestneho(pasmo, den + 1 + (d.ticho ? 0 : PO_DNI), 0),
        uroven: 1,
        polozka: { co: 'den', zaznam: d, vyskyt },
      }
    }
  }
}

/** Pravidelná platba: ráno toľko dní pred splatnosťou, koľko si človek zvolil. Ozve sa aj na ďalší mesiac, hoci „Zaplatené“ nikto neťukol. */
function* krokyPlatby(p: PravidelnaPlatba, teraz: Cas, pasmo: string, dopredu: number): Generator<KrokDna> {
  const kroky = [...new Set(p.kroky ?? KROKY_PLATBY)].sort((a, b) => b - a)
  if (kroky.length === 0) return
  const dnes = naMiestny(pasmo, teraz).den
  for (const datum of splatnosti(p)) {
    const den = denZDatumu(datum)!
    if (den > dnes + Math.ceil(dopredu / DEN) + kroky[0]!) return
    if (den < dnes - PO_DNI) continue
    for (const [i, krok] of kroky.entries()) {
      const kedy = zMiestneho(pasmo, den - krok, RANO)
      const dalsi = kroky[i + 1]
      // Kto si platbu práve zapísal, o jej splatnosti vie.
      if (kedy < p.vytvorene || kedy < teraz - SPAT) continue
      yield {
        kluc: kluc(p.id, datum, krok),
        kedy,
        do: zMiestneho(pasmo, dalsi !== undefined ? den - dalsi : den + 1 + PO_DNI, dalsi !== undefined ? RANO : 0),
        uroven: 1,
        polozka: { co: 'platba', zaznam: p, vyskyt: { datum, pasmo } },
      }
    }
  }
}

/** Nápad sa ozve raz; kto aplikáciu dlho neotvoril, uvidí ho aj potom. */
const krokNapadu = (n: PripomenutieNapadu, pasmo: string): KrokDna => ({ kluc: kluc(n.id, String(n.kedy), 0), kedy: n.kedy, do: Infinity, uroven: 1, polozka: { co: 'napad', zaznam: n, vyskyt: terminZCasu(n.kedy, pasmo) } })

/** Kam vedie ťuknutie na upozornenie, časti adresy v aplikácii. */
export function kamVedie(u: Upozornenie | undefined): readonly string[] {
  if (u === undefined) return []
  if (u.polozky.every((p) => p.co === 'den')) return ['dni', ...(u.polozky.length === 1 ? [cielDna(u.polozky[0]!.zaznam as DenRoka)] : [])]
  // Limit je na hlavnej obrazovke rozpočtu, platba medzi platbami.
  if (u.polozky.every((p) => p.co === 'limit')) return ['rozpocet']
  if (u.polozky.every((p) => p.co === 'platba')) return ['rozpocet', 'platby', ...(u.polozky.length === 1 ? [u.polozky[0]!.zaznam.id] : [])]
  if (u.polozky.every((p) => p.co === 'napad')) return ['napady', ...(u.polozky.length === 1 ? [u.polozky[0]!.zaznam.id] : [])]
  return ['pripomienky', ...(u.polozky.length === 1 ? [u.polozky[0]!.zaznam.id] : [])]
}
/** Deň človeka otvorí človeka, príležitosť bez neho sama seba. */
const cielDna = (d: DenRoka): string => d.osoba ?? d.id

/** Upozornenie len na pamätné dni je bez zvuku. */
export const jeTiche = (u: Upozornenie): boolean => u.polozky.every((p) => p.co === 'den' && p.zaznam.ticho)

/** Koľko dní pred termínom sa Strážca ozve prvý raz. Kategóriu z novšej verzie berie ako „iné“. */
export const predstihTerminu = (kategoria: KategoriaTerminu): number => PREDSTIH_TERMINU[kategoria] ?? PREDSTIH_TERMINU.ine
