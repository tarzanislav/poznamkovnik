// SPDX-License-Identifier: MPL-2.0
// Zadanie z čísla: to isté číslo a nastavenie dá na každom počítači v triede to isté. Každá stanica má svoj tvar zadania;
// správne riešenie sa z neho dá vypočítať (hodnotenie.ts), takže sa nikde nepíše zvlášť.

import { cenaZPrirazky, percentoZlavy, rozpisCeny } from './cena'
import { type Doklad, KOTUC_PAPIERA, novaPokladnica, odohraj, type Pokladnica } from './doklad'
import { danZ } from './dph'
import { type Papiere, porovnaj, pravdepodobnePriciny, skutocnePriciny, skutocnyStav } from './inventura'
import type { PodkladObjednavky } from './objednavka'
import { cislo as cele, jednoZ, objekt, precitaj, tvar, volitelne, vzor, zoznam } from './overenie'
import { type Hotovost, kusov, NOMINALY, odoberHotovost, pridajHotovost } from './peniaze'
import { pravidlo } from './pravidla'
import type { Predajna } from './predajna'
import { bezchybnaDodavka, CHYBY_PRIJMU, type ChybaPrijmu, type Dodane, type Dodavatel, type Dodavka, jeChladne, type Prijemka, zapisPrijem } from './prijem'
import { type Cenovka, cenovka, najnizsiaCena, type Regal, type Sarze, type ZmenaCeny } from './regal'
import { hmotnostKartonu, TAZKY_KARTON } from './sklad'
import { otvorSmenu } from './smena'
import { id, jednotkovaCena, type Tovar } from './tovar'
import { ano, type Cas, type Den, denZ, jedno, medzi, type Nahoda, nahodaZo, nahor, pridajDni, pridajSekundy, type Vysledok, vyber, zamiesaj } from './zaklad'
import { moznePoruchy, obsluz, PORUCHY_POKLADNE, type TypZakaznika, vPredaji, vyrobZakaznika, type Zakaznik } from './zakaznik'
import { type Kolko, obvyklyDatum, PRAZDNE, type Pricina, prijmiSarzu, type Sarza, vydaj, zapisDoklad, type Zasoby } from './zasoby'

export const STANICE = ['pokladna', 'smena', 'prijem', 'sklad', 'vykladanie', 'ceny', 'objednavka', 'inventura', 'zakaznik', 'hygiena', 'cela_smena'] as const
export type Stanica = (typeof STANICE)[number]

export const PORUCHY_REGALA = ['po_datume_v_regali', 'prehodene', 'stara_cenovka'] as const
export const PORUCHY_INVENTURY = ['prijem', 'zamena', 'dvakrat', 'odpis', 'kradez'] as const satisfies readonly Pricina[]
/** Čo sa dá na ktorej stanici pokaziť; z toho si vyberá učiteľ. */
export const PORUCHY = {
  pokladna: PORUCHY_POKLADNE, smena: ['zly_vydavok'], prijem: CHYBY_PRIJMU, sklad: [], vykladanie: PORUCHY_REGALA, ceny: [], objednavka: [], inventura: PORUCHY_INVENTURY, zakaznik: [],
  hygiena: ['zla_teplota'], cela_smena: PORUCHY_POKLADNE,
} as const satisfies Record<Stanica, readonly string[]>
export type Porucha = (typeof PORUCHY)[Stanica][number]
export const VSETKY_PORUCHY: readonly Porucha[] = [...new Set(Object.values(PORUCHY).flat())]

export interface NastavenieUlohy {
  readonly stanica: Stanica
  readonly zakaznikov?: number
  /** Čo sa má pokaziť; bez toho si úloha vyberie sama, prázdny zoznam = nič. */
  readonly poruchy?: readonly Porucha[]
  /** Sekúnd na celú úlohu; `null` alebo nič = bez času. */
  readonly cas?: number | null
  /** Len z tohto tovaru, ak sa z neho úloha dá postaviť. */
  readonly tovar?: readonly string[]
}
export const ZAKAZNIKOV_NAJVIAC = 20

// ── Obsah úloh ──

export interface Situacia {
  readonly id: string
  readonly obraz: string
  /** Kroky v poradí, v akom majú ísť za sebou. */
  readonly postup: readonly string[]
  /** Čo sa robiť nemá. */
  readonly zle: readonly string[]
}
export interface Zariadenie {
  readonly id: string
  readonly od: number
  readonly do: number
}
export interface ObsahUloh {
  readonly zakaznici: readonly TypZakaznika[]
  readonly situacie: readonly Situacia[]
  /** Čo je zlé na obrázku nebezpečnej predajne a skladu. */
  readonly nebezpecenstva: { readonly predajna: readonly string[]; readonly sklad: readonly string[] }
  readonly zariadenia: readonly Zariadenie[]
}
const krokId = vzor(/^[a-z0-9][a-z0-9_-]{0,39}$/)
const kluce = zoznam(krokId, 20, 1)
export function citajUlohy(json: unknown): Vysledok<ObsahUloh> {
  const v = precitaj(objekt({
    tvar,
    zakaznici: zoznam(objekt<TypZakaznika>({ id, od: cele(1, 120), do: cele(1, 120), bez_veku: volitelne(jednoZ(true)) }), 100, 1),
    situacie: zoznam(objekt<Situacia>({ id, obraz: id, postup: kluce, zle: kluce }), 100, 1),
    nebezpecenstva: objekt({ predajna: kluce, sklad: kluce }),
    zariadenia: zoznam(objekt<Zariadenie>({ id: krokId, od: cele(-40, 40), do: cele(-40, 40) }), 20, 1),
  }), json)
  if (!v.ok) return v
  const { tvar: _, ...obsah } = v.hodnota
  return ano(obsah)
}

/** Všetko, z čoho sa úlohy skladajú. */
export interface Obchod {
  readonly predajna: Predajna
  readonly dodavatelia: readonly Dodavatel[]
  readonly ulohy: ObsahUloh
}

// ── Tvary zadaní ──

interface Zaklad<S extends Stanica> {
  readonly stanica: S
  readonly cislo: number
  /** Deň a hodina, v ktorej sa úloha odohráva. */
  readonly cas: Cas
  /** Sekúnd na úlohu; `null` = bez času. */
  readonly limit: number | null
}
export interface ZadaniePokladne extends Zaklad<'pokladna'> {
  readonly pokladnik: string
  readonly pociatok: Hotovost
  /** Na koľko dokladov ostal papier. */
  readonly papier: number
  /** Čo vie vedúci priniesť, keď v zásuvke nie je z čoho vydať. */
  readonly drobne: Hotovost | null
  readonly zakaznici: readonly Zakaznik[]
}
export interface ZadanieSmeny extends Zaklad<'smena'> {
  /** Pokladnica na konci smeny, pred prepočtom; v zásuvke je to, čo v nej naozaj ostalo. */
  readonly pokladnica: Pokladnica
  readonly koniec: Cas
  /** Doklad so zle vydanými peniazmi. */
  readonly chybny: string | null
}
export interface ZadaniePrijmu extends Zaklad<'prijem'> {
  readonly dodavka: Dodavka
}
export interface ZadanieSkladu extends Zaklad<'sklad'> {
  readonly kartony: readonly { readonly tovar: string; readonly kartonov: number }[]
  /** Z ktorej šarže má ísť tovar do predajne ako prvej. */
  readonly vydaj: { readonly tovar: string; readonly sarze: readonly Sarza[] }
}
export interface RegalUlohy {
  readonly regal: Regal
  readonly sarze: Sarze
  /** Kusy zo skladu, ktoré treba vyložiť. */
  readonly dolozit: readonly string[]
  readonly cenovka: Cenovka
}
export interface ZadanieVykladania extends Zaklad<'vykladanie'> {
  readonly regaly: readonly RegalUlohy[]
}
export type PrikladCeny =
  | { readonly druh: 'predajna_cena'; readonly tovar: string; readonly nakup: number; readonly prirazka: number; readonly dph: number }
  | { readonly druh: 'marza' | 'prirazka'; readonly tovar: string; readonly nakup: number; readonly cena: number; readonly dph: number }
  | { readonly druh: 'dan'; readonly tovar: string; readonly cena: number; readonly dph: number }
  | { readonly druh: 'jednotkova'; readonly tovar: string; readonly cena: number }
  | { readonly druh: 'zlava'; readonly tovar: string; readonly historia: readonly ZmenaCeny[]; readonly zlacnenie: Den; readonly nova: number }
export interface ZadanieCien extends Zaklad<'ceny'> {
  readonly priklady: readonly PrikladCeny[]
}
export interface ZadanieObjednavky extends Zaklad<'objednavka'> {
  readonly dodavatel: string
  readonly riadky: readonly { readonly tovar: string; readonly podklad: PodkladObjednavky }[]
}
export interface ZadanieInventury extends Zaklad<'inventura'>, Papiere {
  /** Žiakovi sa ukáže `dennikEvidencie` a na počítanie `skutocnyStav`. */
  readonly zasoby: Zasoby
}
export interface ZadanieZakaznika extends Zaklad<'zakaznik'> {
  /** `moznosti` sú dobré aj zlé kroky zamiešané; žiak z nich skladá postup. `tovar` je, čo zákazník hľadá. */
  readonly situacie: readonly (Situacia & { readonly moznosti: readonly string[]; readonly tovar: string | null })[]
}
export interface Meranie {
  readonly zariadenie: string
  readonly cas: Cas
  readonly teplota: number
  readonly od: number
  readonly do: number
}
export interface ZadanieHygieny extends Zaklad<'hygiena'> {
  readonly miesto: 'predajna' | 'sklad'
  readonly nebezpecenstva: readonly string[]
  readonly merania: readonly Meranie[]
}
type Kratke = ZadaniePrijmu | ZadanieVykladania | ZadanieInventury | ZadanieZakaznika | ZadanieHygieny
export interface ZadanieCelejSmeny extends Zaklad<'cela_smena'> {
  readonly pokladna: ZadaniePokladne
  /** Čo príde po ktorom zákazníkovi (od 1). */
  readonly udalosti: readonly { readonly po: number; readonly zadanie: Kratke }[]
}
export type Zadanie = ZadaniePokladne | ZadanieSmeny | Kratke | ZadanieSkladu | ZadanieCien | ZadanieObjednavky | ZadanieCelejSmeny

// ── Výroba ──

interface Dielna extends Obchod {
  readonly r: Nahoda
  readonly n: NastavenieUlohy
  readonly cislo: number
  readonly cas: Cas
  readonly mesiac: number
}
const spolocne = <S extends Stanica>(d: Dielna, stanica: S): Zaklad<S> => ({ stanica, cislo: d.cislo, cas: d.cas, limit: d.n.cas ?? null })
/** Vybrané poruchy, ktoré na stanicu patria; keď učiteľ nevybral, náhodných niekoľko. */
function poruchyPre<P extends Porucha>(d: Dielna, mozne: readonly P[], od: number, po: number): readonly P[] {
  return d.n.poruchy ? mozne.filter((x) => d.n.poruchy!.includes(x)) : vyber(d.r, mozne, medzi(d.r, od, po))
}
/** Tovar na stanicu: z vybraného, ak ho je dosť, inak z celej predajne. */
function ponuka(d: Dielna, hodi: (t: Tovar) => boolean, aspon: number): readonly Tovar[] {
  const vsetko = vPredaji(d.predajna, d.mesiac).filter(hodi)
  const vybrane = vsetko.filter((t) => d.n.tovar?.includes(t.id))
  return vybrane.length >= aspon ? vybrane : vsetko
}
const vklad = (r: Nahoda): Hotovost =>
  ({ 1000: medzi(r, 3, 6), 500: medzi(r, 4, 8), 200: medzi(r, 10, 20), 100: medzi(r, 15, 25), 50: medzi(r, 15, 25), 20: medzi(r, 20, 40), 10: medzi(r, 20, 40), 5: medzi(r, 20, 40), 2: 10, 1: 10 })
function prihlaseny(d: Dielna, pociatok: Hotovost, papier: number): Pokladnica {
  const [pokladnik, kod] = Object.entries(d.predajna.nastavenie.pokladnici)[0]!
  const p = otvorSmenu(novaPokladnica(papier), { pokladnik, kod, pociatok }, d.predajna, d.cas)
  if (!p.ok) throw new Error(p.dovod)
  return p.hodnota
}
const NA_ZAKAZNIKA = 180
/** Keď v zásuvke nie je z čoho vydať, vedúci prinesie toto. */
const DROBNE: Hotovost = { 500: 4, 200: 15, 100: 20, 50: 20, 20: 25, 10: 20, 5: 20 }

function pokladna(d: Dielna, pocet: number): ZadaniePokladne {
  const { r, predajna: o } = d
  const mozne = moznePoruchy(o)
  const chcene = d.n.poruchy ? mozne.filter((x) => d.n.poruchy!.includes(x)) : undefined
  const maDrobne = chcene ? chcene.includes('chybaju_drobne') : r() < 0.15
  const dojde = chcene ? chcene.includes('dosiel_papier') : r() < 0.15
  const pociatok: Hotovost = maDrobne ? { 2000: 1, 1000: 2, 500: 1 } : vklad(r)
  const papier = dojde ? medzi(r, 0, pocet - 1) : KOTUC_PAPIERA
  let drobne: Hotovost | null = maDrobne ? DROBNE : null
  let p = prihlaseny(d, pociatok, papier)
  const naOsobe = (chcene ?? mozne).filter((x) => x !== 'chybaju_drobne' && x !== 'dosiel_papier')
  const poradie = zamiesaj(r, naOsobe)
  const ktory = medzi(r, 0, pocet - 1)
  const boli: string[] = []
  const zakaznici = Array.from({ length: pocet }, (_, i) => {
    // Vybrané poruchy sa rozdelia medzi zákazníkov; náhodná príde asi ku každému druhému.
    const jeho = chcene ? poradie.filter((__, j) => j % pocet === i) : r() < 0.5 ? [jedno(r, naOsobe)] : []
    const v = vyrobZakaznika(r, p, o, {
      typy: d.ulohy.zakaznici, mesiac: d.mesiac, cas: pridajSekundy(d.cas, i * NA_ZAKAZNIKA), drobne, tovar: d.n.tovar, nedavni: boli.slice(-5),
      poruchy: drobne && i === ktory ? [...jeho.filter((x) => x !== 'karta_zamietnuta'), 'chybaju_drobne'] : jeho,
    })
    ;[p, drobne] = [v.pokladnica, v.drobne]
    boli.push(v.zakaznik.obraz)
    return v.zakaznik
  })
  return { ...spolocne(d, 'pokladna'), pokladnik: p.smena!.pokladnik, pociatok, papier, drobne: maDrobne ? DROBNE : null, zakaznici }
}

function smena(d: Dielna): ZadanieSmeny {
  const { r, predajna: o } = d
  const pocet = Math.max(1, Math.min(d.n.zakaznikov ?? 6, ZAKAZNIKOV_NAJVIAC))
  const zle = d.n.poruchy ? d.n.poruchy.includes('zly_vydavok') : r() < 0.75
  const ktory = zle ? medzi(r, 0, pocet - 1) : -1
  let p = prihlaseny(d, vklad(r), KOTUC_PAPIERA)
  let chybny: string | null = null
  for (let i = 0; i < pocet; i++) {
    const cas = pridajSekundy(d.cas, i * NA_ZAKAZNIKA)
    const v = vyrobZakaznika(r, p, o, { typy: d.ulohy.zakaznici, mesiac: d.mesiac, cas, poruchy: [], drobne: null, tovar: d.n.tovar, vydavok: i === ktory })
    if (i === ktory) {
      const povely = v.povely.map((x) => {
        if (x.co !== 'vydavok') return x
        // O jednu mincu či bankovku viac alebo menej: tak sa to pri pokladnici naozaj stáva.
        const menej = NOMINALY.filter((n) => n >= 5 && kusov(x.vydane, n) > 0 && Object.values(x.vydane).reduce((a, b) => a + b, 0) > 1).map((n) => odoberHotovost(x.vydane, { [n]: 1 }))
        const viac = NOMINALY.filter((n) => n >= 5 && n <= 1000 && kusov(v.pokladnica.zasuvka, n) > 0).map((n) => ano(pridajHotovost(x.vydane, { [n]: 1 })))
        const ine = jedno(r, [...menej, ...viac])
        return ine.ok ? { ...x, vydane: ine.hodnota } : x
      })
      p = odohraj(p, povely, o, cas).pokladnica
      chybny = p.doklady.at(-1)!.cislo
    } else p = v.pokladnica
  }
  return { ...spolocne(d, 'smena'), pokladnica: p, koniec: pridajSekundy(d.cas, pocet * NA_ZAKAZNIKA), chybny }
}

/** Vloží do dodávky jednu chybu; `undefined`, keď na ňu nie je vhodný riadok. */
function pokazDodavku(d: Dielna, v: Dodavka, chyba: ChybaPrijmu, pokazene: Set<string>): Dodavka | undefined {
  const { r, predajna: o } = d
  const T = (x: Dodane): Tovar => o.tovar.get(x.tovar)!
  const zmen = (hodi: (x: Dodane) => boolean, f: (x: Dodane) => Dodane): Dodavka | undefined => {
    const x = jedno(r, v.dodane.filter((y) => !pokazene.has(y.tovar) && hodi(y)))
    if (!x) return undefined
    pokazene.add(x.tovar)
    return { ...v, dodane: v.dodane.map((y) => (y === x ? f(x) : y)) }
  }
  const sDatumom = (x: Dodane): boolean => x.datum !== null
  switch (chyba) {
    case 'menej': return zmen((x) => x.mnozstvo > T(x).balenie, (x) => ({ ...x, mnozstvo: x.mnozstvo - T(x).balenie }))
    case 'viac': return zmen(() => true, (x) => ({ ...x, mnozstvo: x.mnozstvo + T(x).balenie }))
    case 'poskodene': return zmen((x) => x.mnozstvo > T(x).balenie, (x) => ({ ...x, poskodene: T(x).predaj === 'vaha' ? T(x).balenie : medzi(r, 1, T(x).balenie) }))
    case 'teplota': return zmen((x) => jeChladne(T(x)), (x) => ({ ...x, teplota: T(x).teplota!.do + medzi(r, 4, 9) }))
    case 'po_datume': return zmen(sDatumom, (x) => ({ ...x, datum: pridajDni(v.dnes, -medzi(r, 1, 5)) }))
    case 'kratky_datum': return zmen((x) => sDatumom(x) && T(x).trvanlivost! >= 6, (x) => ({ ...x, datum: pridajDni(v.dnes, medzi(r, 0, nahor(T(x).trvanlivost!, 3) - 1)) }))
    case 'neobjednane': {
      const t = jedno(r, vPredaji(o, d.mesiac).filter((y) => y.dodavatel === v.list.dodavatel && !v.dodane.some((x) => x.tovar === y.id)))
      if (!t) return undefined
      pokazene.add(t.id)
      const navyse = bezchybnaDodavka(o, [{ tovar: t.id, mnozstvo: t.balenie }], v.list.dodavatel, d.cas, 1)
      return { ...v, list: { ...v.list, riadky: [...v.list.riadky, ...navyse.list.riadky] }, dodane: [...v.dodane, ...navyse.dodane] }
    }
  }
}
function prijem(d: Dielna): ZadaniePrijmu {
  const { r, predajna: o } = d
  const chyby = poruchyPre(d, CHYBY_PRIJMU, 1, 3)
  let najlepsia: { readonly dodavka: Dodavka; readonly chyb: number } | undefined
  // Nie každý dodávateľ vozí chladené; vezme sa prvý, pri ktorom sa dajú vložiť všetky chyby.
  for (const dod of zamiesaj(r, d.dodavatelia)) {
    const tovar = vyber(r, ponuka(d, (t) => t.dodavatel === dod.id, 1), medzi(r, 4, 7))
    if (tovar.length === 0) continue
    let dodavka = bezchybnaDodavka(o, tovar.map((t) => ({ tovar: t.id, mnozstvo: t.balenie * medzi(r, 2, 4) })), dod.id, d.cas, medzi(r, 1, 99))
    const pokazene = new Set<string>()
    let chyb = 0
    for (const ch of chyby) {
      const x = pokazDodavku(d, dodavka, ch, pokazene)
      if (x) ((dodavka = x), chyb++)
    }
    if (!najlepsia || chyb > najlepsia.chyb) najlepsia = { dodavka, chyb }
    if (chyb === chyby.length) break
  }
  return { ...spolocne(d, 'prijem'), dodavka: najlepsia!.dodavka }
}

/** Šarže jedného tovaru s rôznymi dátumami od zajtrajška. */
function sarzeS(d: Dielna, t: Tovar, pocet: number): readonly Sarza[] {
  const dnes = denZ(d.cas)
  let datum = dnes
  return Array.from({ length: pocet }, (_, i) => {
    datum = pridajDni(datum, medzi(d.r, 1, Math.max(1, Math.min(20, nahor(t.trvanlivost!, pocet)))))
    return { id: `S${i + 1}`, tovar: t.id, datum, prijate: pridajDni(dnes, i - pocet) }
  })
}
function sklad(d: Dielna): ZadanieSkladu {
  const { r } = d
  const z = (hodi: (t: Tovar) => boolean, kolko: number): readonly Tovar[] => vyber(r, ponuka(d, hodi, kolko), kolko)
  const tovar = new Set([
    ...z((t) => t.skladovanie === 'chladene' && t.surove === true, 1), ...z((t) => t.skladovanie === 'chladene' && !t.surove, 2), ...z((t) => t.skladovanie === 'mrazene', 1),
    ...z((t) => t.skladovanie === 'drogeria', 2), ...z((t) => t.skladovanie === 'suche' && hmotnostKartonu(t) >= TAZKY_KARTON, 1), ...z((t) => t.skladovanie === 'suche' && hmotnostKartonu(t) < TAZKY_KARTON, 2),
  ])
  const t = jedno(r, ponuka(d, (x) => x.datum !== 'bez' && x.trvanlivost! >= 5, 1))
  return { ...spolocne(d, 'sklad'), kartony: zamiesaj(r, [...tovar]).map((x) => ({ tovar: x.id, kartonov: medzi(r, 1, 4) })), vydaj: { tovar: t.id, sarze: zamiesaj(r, sarzeS(d, t, 3)) } }
}

function vykladanie(d: Dielna): ZadanieVykladania {
  const { r } = d
  const dnes = denZ(d.cas)
  const tovar = vyber(r, ponuka(d, (t) => t.predaj === 'kusy' && t.datum !== 'bez' && t.trvanlivost! >= 6, 3), 3)
  const poruchy = zamiesaj(r, poruchyPre(d, PORUCHY_REGALA, 1, 3))
  const regaly = tovar.map((t, i): RegalUlohy => {
    const ma = (x: (typeof PORUCHY_REGALA)[number]): boolean => poruchy.some((y, j) => y === x && j % tovar.length === i)
    const zive = sarzeS(d, t, 3)
    const stara: Sarza = { id: 'S0', tovar: t.id, datum: pridajDni(dnes, -medzi(r, 1, 4)), prijate: pridajDni(dnes, -20) }
    const rad = [...(ma('po_datume_v_regali') ? Array<string>(medzi(r, 1, 2)).fill('S0') : []), ...Array<string>(medzi(r, 1, 3)).fill('S1'), ...Array<string>(medzi(r, 1, 3)).fill('S2')]
    const sarze = Object.fromEntries([stara, ...zive].map((s) => [s.id, s]))
    const regal: Regal = { tovar: t.id, kapacita: 14, kusy: rad }
    // Otočený rad má najneskorší dátum vpredu, takže je zle vždy.
    const kusy = ma('prehodene') ? [...rad].reverse() : rad
    return { regal: { ...regal, kusy }, sarze, dolozit: Array<string>(medzi(r, 3, 6)).fill('S3'), cenovka: cenovka(ma('stara_cenovka') ? { ...t, cena: t.cena + jedno(r, [-20, -10, 10, 20, 30].filter((x) => t.cena + x > 0)) } : t) }
  })
  return { ...spolocne(d, 'vykladanie'), regaly }
}

function ceny(d: Dielna): ZadanieCien {
  const { r, predajna: o } = d
  const dnes = denZ(d.cas)
  const s = (hodi: (t: Tovar) => boolean = () => true): Tovar => jedno(r, ponuka(d, (t) => t.cena >= 50 && hodi(t), 1))
  const [a, b, c, e, f, g] = [s(), s(), s(), s(), s((t) => t.obsah !== undefined && t.obsah.jednotka !== 'ks'), s()]
  const skor = pridajDni(dnes, -medzi(r, 60, 120))
  const akcia = pridajDni(dnes, -medzi(r, 15, 28))
  // Pred zlacnením bola cena na chvíľu nižšia: zľava sa počíta z nej, nie z poslednej.
  const nizsia = g.cena - jedno(r, [5, 10, 15, 20])
  const historia: readonly ZmenaCeny[] = [{ od: skor, cena: g.cena }, { od: akcia, cena: nizsia }, { od: pridajDni(akcia, 7), cena: g.cena }]
  const priklady: readonly PrikladCeny[] = [
    { druh: 'predajna_cena', tovar: a.id, nakup: a.nakup, prirazka: 5 * medzi(r, 3, 10), dph: a.dph },
    { druh: 'dan', tovar: b.id, cena: b.cena, dph: b.dph },
    { druh: 'prirazka', tovar: c.id, nakup: c.nakup, cena: c.cena, dph: c.dph },
    { druh: 'marza', tovar: e.id, nakup: e.nakup, cena: e.cena, dph: e.dph },
    { druh: 'jednotkova', tovar: f.id, cena: f.cena },
    ...(pravidlo(o.pravidla, 'zlava_dni').ok ? [{ druh: 'zlava' as const, tovar: g.id, historia, zlacnenie: dnes, nova: Math.max(1, nahor(nizsia * medzi(r, 6, 9), 10)) }] : []),
  ]
  return { ...spolocne(d, 'ceny'), priklady: zamiesaj(r, priklady) }
}
/** Výsledok príkladu: centy, pri marži a prirážke desatiny percenta, pri zľave celé percentá. */
export function vysledokPrikladu(p: PrikladCeny, o: Predajna): number {
  switch (p.druh) {
    case 'predajna_cena': return cenaZPrirazky(p.nakup, p.prirazka, p.dph)
    case 'dan': return danZ(p.cena, p.dph)
    case 'marza': return rozpisCeny(p.nakup, p.cena, p.dph).marza
    case 'prirazka': return rozpisCeny(p.nakup, p.cena, p.dph).prirazka
    case 'jednotkova': return jednotkovaCena({ ...o.tovar.get(p.tovar)!, cena: p.cena }).cena
    case 'zlava': {
      const dni = pravidlo(o.pravidla, 'zlava_dni')
      return percentoZlavy(p.nova, najnizsiaCena(p.historia, p.zlacnenie, dni.ok ? dni.hodnota : 0) ?? p.nova)
    }
  }
}

function objednavka(d: Dielna): ZadanieObjednavky {
  const { r } = d
  const dod = jedno(r, d.dodavatelia)
  const interval = nahor(7, dod.dni.length)
  const riadky = vyber(r, ponuka(d, (t) => t.dodavatel === dod.id && t.predaj === 'kusy', 1), 5).map((t) => {
    // Chlieb a pečivo sa predajú v ten istý deň, inak by sa celé balenie objednať neoplatilo nikdy.
    const denny = (t.trvanlivost ?? 99) <= 3
    const denne = denny ? medzi(r, t.balenie, 2 * t.balenie) : medzi(r, 1, Math.max(2, nahor(t.balenie, 2)))
    const predaje = Array.from({ length: 7 }, () => medzi(r, 0, 2 * denne))
    return {
      tovar: t.id,
      podklad: {
        predaje, zasoba: medzi(r, 0, denny ? nahor(denne, 3) : denne * 4), naCeste: !denny && r() < 0.3 ? t.balenie : 0, lehota: dod.lehota, interval, poistna: denny ? nahor(denne, 5) : denne, balenie: t.balenie,
        ...(t.trvanlivost === undefined ? {} : { trvanlivost: t.trvanlivost }),
      },
    }
  })
  return { ...spolocne(d, 'objednavka'), dodavatel: dod.id, riadky }
}

const PREDAJE = 6
/** Jeden pokus o inventúru; `undefined`, keď by sa príčina nedala jednoznačne dohľadať. */
function skusInventuru(d: Dielna, poruchy: readonly (typeof PORUCHY_INVENTURY)[number][]): ZadanieInventury | undefined {
  const { r, predajna: o } = d
  const [dnes, vcera] = [denZ(d.cas), pridajDni(denZ(d.cas), -1)]
  const rano: Cas = `${vcera}T06:30:00`
  const trvaly = (t: Tovar): boolean => t.predaj === 'kusy' && !t.vek && (t.trvanlivost ?? 99) >= 10
  const tovar = vyber(r, ponuka(d, trvaly, 8), 8)
  if (tovar.length < 8) return undefined
  const [zleDodany, nablokovany, odniesol, dvakrat, ukradnuty, ...ostatne] = tovar as [Tovar, Tovar, Tovar, Tovar, Tovar, ...Tovar[]]
  const prepadnuty = ostatne.find((t) => t.datum !== 'bez')
  const ma = (x: (typeof PORUCHY_INVENTURY)[number]): boolean => poruchy.includes(x)
  let z: Zasoby = PRAZDNE
  const pociatok = (t: Tovar, mnozstvo: number, datum: Den | null): void => {
    z = prijmiSarzu(z, { tovar: t.id, datum, skutocne: mnozstvo, zapisane: mnozstvo, cas: rano, doklad: null, druh: 'pociatok' })
  }
  for (const t of tovar) pociatok(t, medzi(r, 10, 24), obvyklyDatum(t, dnes))

  const dodavka = bezchybnaDodavka(o, [zleDodany, ...tovar.slice(1).filter((t) => t.dodavatel === zleDodany.dodavatel).slice(0, 2)].map((t) => ({ tovar: t.id, mnozstvo: 2 * t.balenie })), zleDodany.dodavatel, rano, 1)
  const naRampe = ma('prijem') ? { ...dodavka, dodane: dodavka.dodane.map((x) => (x.tovar === zleDodany.id ? { ...x, mnozstvo: x.mnozstvo - zleDodany.balenie } : x)) } : dodavka
  const prijate = zapisPrijem(z, naRampe, Object.fromEntries(naRampe.dodane.map((x) => [x.tovar, { rozhodnutie: 'prijat' as const }])), o, rano)
  if (!prijate.ok) return undefined
  z = prijate.hodnota.zasoby

  let p = prihlaseny({ ...d, cas: rano }, vklad(r), KOTUC_PAPIERA)
  const predaj = (naDoklad: readonly Kolko[], vzal?: readonly Kolko[]): boolean => {
    const cas = pridajSekundy(rano, 3600 + p.poradie * 1200)
    const zak: Zakaznik = { obraz: '', vek: null, pas: naDoklad.map((x) => ({ ...x, ako: 'vyber', kod: null, rozmysli: false })), obaly: [], odlozi: false, platby: [{ sposob: 'karta', suma: null, schvalena: true }], povie: [], poruchy: [] }
    p = obsluz(p, zak, o, null, cas).pokladnica
    const v = zapisDoklad(z, p.doklady.at(-1)!, vzal)
    if (v.ok) z = v.hodnota
    return v.ok
  }
  const kus = (t: Tovar, mnozstvo: number): Kolko => ({ tovar: t.id, mnozstvo })
  const nakupy: (() => boolean)[] = Array.from({ length: PREDAJE }, () => () => predaj(vyber(r, tovar, medzi(r, 1, 3)).map((t) => kus(t, medzi(r, 1, 2)))))
  const [k1, k2, k3, k4] = zamiesaj(r, [1, 2, 3, 4]) as [number, number, number, number]
  const iny = ostatne.find((t) => t !== prepadnuty)!
  if (ma('zamena')) nakupy.push(() => predaj([kus(iny, 1), kus(nablokovany, k1)], [kus(iny, 1), kus(odniesol, k1)]))
  if (ma('dvakrat')) nakupy.push(() => predaj([kus(dvakrat, k2), kus(iny, 1), kus(dvakrat, k2)], [kus(dvakrat, k2), kus(iny, 1)]))
  for (const f of zamiesaj(r, nakupy)) if (!f()) return undefined

  const strata = (t: Tovar, mnozstvo: number, pricina: Pricina, sarza?: string): boolean => {
    const v = vydaj(z, { tovar: t.id, mnozstvo, druh: pricina === 'odpis' ? 'odpis' : 'strata', cas: `${vcera}T18:00:00`, plati: 'skutocnost', pricina, ...(sarza ? { sarza } : {}) })
    if (v.ok) z = v.hodnota
    return v.ok
  }
  if (ma('odpis')) {
    if (!prepadnuty) return undefined
    // Večer niekto vyhodil kusy po dátume a nezapísal to.
    pociatok(prepadnuty, k3, vcera)
    if (!strata(prepadnuty, k3, 'odpis', `S${Object.keys(z.sarze).length}`)) return undefined
  }
  if (ma('kradez') && !strata(ukradnuty, k4, 'kradez')) return undefined

  const papiere: { readonly doklady: readonly Doklad[]; readonly prijemky: readonly Prijemka[] } = { doklady: p.doklady, prijemky: [prijate.hodnota.prijemka] }
  const rozdiely = porovnaj(z, skutocnyStav(z), o).filter((x) => x.rozdiel !== 0)
  const daSaNajst = rozdiely.every(({ tovar: t }) => {
    const [prava, ...dalsie] = skutocnePriciny(z, t)
    const mozne = pravdepodobnePriciny(z, rozdiely, t, papiere, o, dnes)
    return prava && dalsie.length === 0 && (prava === 'kradez' ? mozne.every((m) => m.sila === 1) : mozne[0]?.pricina === prava)
  })
  const pokazene = poruchy.length + (ma('zamena') ? 1 : 0)
  return daSaNajst && rozdiely.length === pokazene ? { ...spolocne(d, 'inventura'), zasoby: z, ...papiere } : undefined
}
function inventura(d: Dielna): ZadanieInventury {
  const poruchy = poruchyPre(d, PORUCHY_INVENTURY, 1, 3)
  for (let pokus = 0; ; pokus++) {
    // Keď sa s vybraným tovarom alebo poruchami nedá, po čase sa uberie, aby úloha vždy vznikla.
    const v = skusInventuru(pokus < 50 ? d : { ...d, n: { stanica: 'inventura' } }, poruchy.slice(0, Math.max(0, poruchy.length - Math.floor(pokus / 100))))
    if (v) return v
  }
}

function zakaznik(d: Dielna): ZadanieZakaznika {
  const { r } = d
  return {
    ...spolocne(d, 'zakaznik'),
    situacie: vyber(r, d.ulohy.situacie, Math.min(d.n.zakaznikov ?? 3, d.ulohy.situacie.length)).map((s) => ({
      ...s, moznosti: zamiesaj(r, [...s.postup, ...s.zle]), tovar: s.id === 'hlada' ? jedno(r, ponuka(d, () => true, 1)).id : null,
    })),
  }
}
function hygiena(d: Dielna): ZadanieHygieny {
  const { r } = d
  const miesto = jedno(r, ['predajna', 'sklad'] as const)
  const merania = d.ulohy.zariadenia.flatMap((x) => ['06:00:00', '12:00:00', '18:00:00'].map((h): Meranie => {
    const dobra = x.do < 0 ? medzi(r, x.do - 4, x.do) : medzi(r, x.od, x.do)
    return { zariadenie: x.id, cas: `${denZ(d.cas)}T${h}`, teplota: dobra, od: x.od, do: x.do }
  }))
  const zle = poruchyPre(d, PORUCHY.hygiena, 0, 1).length > 0 ? medzi(r, 0, merania.length - 1) : -1
  return {
    ...spolocne(d, 'hygiena'), miesto, nebezpecenstva: d.ulohy.nebezpecenstva[miesto],
    merania: merania.map((m, i) => (i === zle ? { ...m, teplota: m.do + medzi(r, 2, 8) } : m)),
  }
}

const KRATKE = { prijem, vykladanie, inventura, zakaznik, hygiena } as const
function celaSmena(d: Dielna): ZadanieCelejSmeny {
  const { r } = d
  const zaklad = pokladna(d, zakaznikov(d, 10))
  const kusky = vyber(r, Object.keys(KRATKE) as (keyof typeof KRATKE)[], 3)
  const udalosti = kusky.map((s, i) => {
    // Každá udalosť má svoje číslo, aby sa dala zopakovať aj sama.
    const cislo = medzi(r, 1, 999_999)
    const n: NastavenieUlohy = { stanica: s, ...(s === 'zakaznik' ? { zakaznikov: 1 } : {}) }
    return { po: Math.max(1, nahor((i + 1) * zaklad.zakaznici.length, kusky.length + 1)), zadanie: KRATKE[s](dielna(cislo, n, d)) }
  })
  return { ...spolocne(d, 'cela_smena'), pokladna: { ...zaklad, limit: null }, udalosti }
}

const zakaznikov = (d: Dielna, kolko: number): number => Math.max(1, Math.min(d.n.zakaznikov ?? kolko, ZAKAZNIKOV_NAJVIAC))
function dielna(cislo: number, n: NastavenieUlohy, o: Obchod): Dielna {
  const r = nahodaZo(Math.imul(cislo, 16) + STANICE.indexOf(n.stanica))
  const den = pridajDni('2027-01-04', medzi(r, 0, 360))
  return { predajna: o.predajna, dodavatelia: o.dodavatelia, ulohy: o.ulohy, r, n, cislo, cas: `${den}T${String(medzi(r, 7, 16)).padStart(2, '0')}:00:00`, mesiac: Number(den.slice(5, 7)) }
}
/** Zadanie stanice podľa čísla. Ten istý obsah, číslo a nastavenie dajú vždy to isté zadanie. */
export function zadanie(cislo: number, n: NastavenieUlohy, o: Obchod): Zadanie {
  const d = dielna(cislo, n, o)
  switch (n.stanica) {
    case 'pokladna': return pokladna(d, zakaznikov(d, 5))
    case 'smena': return smena(d)
    case 'sklad': return sklad(d)
    case 'ceny': return ceny(d)
    case 'objednavka': return objednavka(d)
    case 'cela_smena': return celaSmena(d)
    default: return KRATKE[n.stanica](d)
  }
}
