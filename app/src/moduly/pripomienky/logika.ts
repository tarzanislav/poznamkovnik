// SPDX-License-Identifier: MPL-2.0
// Pripomienky a termíny bez obrazovky: skupiny, čas a opakovanie slovom. Zápis jedným riadkom je v navrh.ts, aby naň
// nečakal Prehľad.

import {
  type Cas, type CasDna, casTerminu, type Clen, dalsiVyskyt, type Datum, type KategoriaTerminu, type MiestnyTermin, oKolkoDni, opisOpakovania, type Opakovanie, pasmoZariadenia,
  pravidloNaText, pravidloZTextu, type Pripomienka, type Termin, terminZCasu,
} from '@poznamkovnik/jadro'
import { hodina } from '../../lib/cas'
import { normalizuj } from '../../lib/text'
import type { TextyPripomienok } from '../../texty/pripomienky/sk'
import { datumZ } from './dni'

// ─────────── skupiny ───────────

export const SKUPINY = ['zmeskane', 'dnes', 'zajtra', 'neskor'] as const
export type Skupina = (typeof SKUPINY)[number]

/** Kedy sa má ozvať: odložená v novom čase. */
export const kedyPripomienky = (p: Pick<Pripomienka, 'termin' | 'stav' | 'odlozene_do'>): MiestnyTermin =>
  p.stav === 'odlozena' && p.odlozene_do !== undefined ? terminZCasu(p.odlozene_do, pasmoZariadenia()) : p.termin.cas === undefined ? p.termin : terminZCasu(casTerminu(p.termin), pasmoZariadenia())

/** Celodenná vec je zmeškaná až na druhý deň. */
export function skupina(p: Pick<Pripomienka, 'termin' | 'stav' | 'odlozene_do'>, teraz: Cas): Skupina {
  const t = kedyPripomienky(p)
  const dni = oKolkoDni(t.datum, teraz)
  if (dni < 0 || (dni === 0 && t.cas !== undefined && casTerminu(t) < teraz)) return 'zmeskane'
  return dni === 0 ? 'dnes' : dni === 1 ? 'zajtra' : 'neskor'
}

const podlaCasu = (a: Pripomienka, b: Pripomienka) => casTerminu(kedyPripomienky(a)) - casTerminu(kedyPripomienky(b)) || (a.id < b.id ? -1 : 1)
const jeHotova = (p: Pripomienka) => p.stav === 'hotova'

/** Skupiny v poradí na obrazovke; prázdne chýbajú. Vybavené sú od najnovšej. */
export function rozdelPripomienky(vsetky: readonly Pripomienka[], teraz: Cas): { readonly skupiny: readonly { readonly id: Skupina; readonly veci: readonly Pripomienka[] }[]; readonly vybavene: readonly Pripomienka[] } {
  const cakaju = vsetky.filter((p) => !jeHotova(p) && p.stav !== 'zrusena').sort(podlaCasu)
  return {
    skupiny: SKUPINY.map((id) => ({ id, veci: cakaju.filter((p) => skupina(p, teraz) === id) })).filter((s) => s.veci.length > 0),
    vybavene: vsetky.filter(jeHotova).sort((a, b) => (b.hotovo_kedy ?? 0) - (a.hotovo_kedy ?? 0)),
  }
}

/** Do 30 dní patrí aj to, čo je po termíne. */
export function rozdelTerminy(vsetky: readonly Termin[], teraz: Cas): { readonly do30: readonly Termin[]; readonly neskor: readonly Termin[]; readonly vybavene: readonly Termin[] } {
  const cakaju = vsetky.filter((t) => t.hotovo_kedy === undefined).sort((a, b) => (a.do < b.do ? -1 : a.do > b.do ? 1 : a.id < b.id ? -1 : 1))
  return {
    do30: cakaju.filter((t) => oKolkoDni(t.do, teraz) <= 30),
    neskor: cakaju.filter((t) => oKolkoDni(t.do, teraz) > 30),
    vybavene: vsetky.filter((t) => t.hotovo_kedy !== undefined).sort((a, b) => b.hotovo_kedy! - a.hotovo_kedy!),
  }
}

/** Ako veľmi termín horí: farba je len navyše, to isté hovoria slová. */
export const naliehavost = (dni: number): 'hori' | 'blizko' | 'ma_cas' => (dni <= 3 ? 'hori' : dni <= 30 ? 'blizko' : 'ma_cas')

// ─────────── slovom ───────────

const formaty = new Map<string, Intl.DateTimeFormat>()
function den(datum: Datum, kod: string, sRokom: boolean): string {
  const kluc = `${kod}|${sRokom}`
  let f = formaty.get(kluc)
  if (!f) {
    const mesiac = kod.startsWith('en') ? 'short' : 'numeric'
    formaty.set(kluc, (f = new Intl.DateTimeFormat(kod, { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: mesiac, ...(sRokom ? { year: 'numeric' } : {}) })))
  }
  return f.format(new Date(`${datum}T00:00:00Z`)).replace(/(\d\.?) /g, '$1\u00a0')
}

/** „dnes“, „zajtra“, „piatok 25. 12.“; vzdialenejší iný rok aj s rokom. Dni sa rátajú v pásme zariadenia, ktoré to ukáže. */
export function denSlovom(datum: Datum, teraz: Cas, kod: string, t: TextyPripomienok, pasmo?: string): string {
  const dni = oKolkoDni(datum, teraz, pasmo)
  if (dni === 0) return t.cas.dnes
  if (dni === 1) return t.cas.zajtra
  return den(datum, kod, datum.slice(0, 4) !== datumZ(new Date(teraz)).slice(0, 4) && Math.abs(dni) > 60)
}

export const hodinaSlovom = (cas: CasDna, kod: string): string => hodina(new Date(2026, 0, 1, Number(cas.slice(0, 2)), Number(cas.slice(3))).getTime(), { kod })

export function kedySlovom(termin: Pick<MiestnyTermin, 'datum' | 'cas'>, teraz: Cas, kod: string, t: TextyPripomienok, pasmo?: string): string {
  const d = denSlovom(termin.datum, teraz, kod, t, pasmo)
  return termin.cas === undefined ? d : `${d} ${hodinaSlovom(termin.cas, kod)}`
}

/** „každý mesiac: prvý pondelok“. */
export function opakovanieSlovom(termin: MiestnyTermin, opakovanie: Opakovanie, t: TextyPripomienok): string {
  const o = opisOpakovania(termin, opakovanie)
  const y = t.opakovanie
  if (!o) return y.ine
  if (o.kazde === 'den') return y.dni(o.interval)
  if (o.kazde === 'rok') return y.roky(o.interval)
  if (o.kazde === 'tyzden') {
    const dni = o.dni ?? []
    if (o.interval === 1 && dni.join() === '1,2,3,4,5') return y.pracovne
    return `${y.tyzdne(o.interval)}: ${dni.length === 1 ? t.cas.dni[dni[0]! - 1] : dni.map((d) => t.cas.dniSkratky[d - 1]).join(', ')}`
  }
  const kedy = o.poradia ? o.poradia.map((x) => y.poradie(x.kolky, x.den - 1, t.cas.dni[x.den - 1]!)) : (o.dniMesiaca ?? []).map(y.denVMesiaci)
  return `${y.mesiace(o.interval)}: ${kedy.join(', ')}`
}

export function predstihSlovom(minut: number, t: TextyPripomienok): string {
  if (minut === 0) return t.predstih.vcas
  if (minut === 7 * 1440) return t.predstih.tyzden
  return minut % 1440 === 0 ? t.predstih.dni(minut / 1440) : minut % 60 === 0 ? t.predstih.hodin(minut / 60) : t.predstih.minut(minut)
}
export const PREDSTIHY: readonly number[] = [0, 10, 60, 1440, 7 * 1440]

// ─────────── voľby opakovania pre zvolený deň ───────────

/**
 * Narodeniny 29. februára má človek každý rok, v nepriestupnom 28.: „každý rok“ je vtedy posledný deň februára. Samotné
 * FREQ=YEARLY by sa podľa RFC 5545 ozvalo raz za štyri roky.
 */
export function ajNepriestupne(opakovanie: Opakovanie, datum: Datum | undefined): Opakovanie {
  const p = datum?.endsWith('-02-29') ? pravidloZTextu(opakovanie) : undefined
  return p?.kazde === 'rok' && !p.mesiace && !p.dniMesiaca && !p.poradia ? pravidloNaText({ ...p, mesiace: [2], dniMesiaca: [-1] }) : opakovanie
}
const KAZDY_ROK = pravidloNaText({ kazde: 'rok', interval: 1 })
const POSLEDNY_FEBRUAR = ajNepriestupne(KAZDY_ROK, '2028-02-29')

/** Čo sa pri danom dni ponúka, podľa druhu. Mesačné podľa poradia nie sú pri každom dni. */
function ponuka(datum: Datum): ReadonlyMap<string, Opakovanie> {
  const d = new Date(`${datum}T00:00:00Z`)
  const [denMesiaca, denTyzdna] = [d.getUTCDate(), ((d.getUTCDay() + 6) % 7) + 1]
  const poslednych = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate() - denMesiaca
  const kolky = Math.ceil(denMesiaca / 7)
  return new Map([
    ['nie', ''],
    ['den', pravidloNaText({ kazde: 'den', interval: 1 })],
    ['pracovne', pravidloNaText({ kazde: 'tyzden', interval: 1, dni: [1, 2, 3, 4, 5] })],
    ['tyzden', pravidloNaText({ kazde: 'tyzden', interval: 1, dni: [denTyzdna] })],
    ['dva_tyzdne', pravidloNaText({ kazde: 'tyzden', interval: 2, dni: [denTyzdna] })],
    ['mesiac', pravidloNaText({ kazde: 'mesiac', interval: 1, dniMesiaca: [denMesiaca] })],
    ...(poslednych === 0 ? [['posledny_den', pravidloNaText({ kazde: 'mesiac', interval: 1, dniMesiaca: [-1] })] as const] : []),
    ...(kolky <= 4 ? [['kolky', pravidloNaText({ kazde: 'mesiac', interval: 1, poradia: [{ kolky, den: denTyzdna }] })] as const] : []),
    ...(poslednych < 7 ? [['posledny', pravidloNaText({ kazde: 'mesiac', interval: 1, poradia: [{ kolky: -1, den: denTyzdna }] })] as const] : []),
    ['rok', ajNepriestupne(KAZDY_ROK, datum)],
  ])
}

/** Čo sa pri danom dni ponúka; `''` = neopakovať. Iné pravidlo (z jedného riadka) sa pridá na koniec. */
export function volbyOpakovania(datum: Datum, vlastne: Opakovanie | undefined): readonly Opakovanie[] {
  // Vec z 29. 2. je teraz na 28. 2.; ďalšie „každý rok“ by v ponuke vyzeralo rovnako.
  const v = [...ponuka(datum).values()].map((x) => (x === KAZDY_ROK && vlastne === POSLEDNY_FEBRUAR ? vlastne : x))
  return vlastne && !v.includes(vlastne) ? [...v, vlastne] : v
}

/**
 * Pravidlo po zmene dňa: „každý pondelok“ sa posunie s ním, inak by deň a opakovanie hovorili každý niečo iné. Vlastné
 * pravidlo ostáva.
 */
export function pravidloPreDen(opakovanie: Opakovanie, stary: Datum, novy: Datum): Opakovanie {
  const druh = opakovanie === POSLEDNY_FEBRUAR ? 'rok' : [...ponuka(stary)].find(([, x]) => x === opakovanie)?.[0]
  const nova = ponuka(novy)
  return druh === undefined ? ajNepriestupne(opakovanie, novy) : (nova.get(druh) ?? nova.get('mesiac')!)
}

/**
 * Prvý výskyt pravidla odo dňa `od` (inak od dneška), ktorý ešte len bude. Pravidlo, ktoré deň samo neurčuje („každý
 * mesiac“), bez `od` nevráti nič: deň musí povedať človek.
 */
export function prvyVyskyt(opakovanie: Opakovanie, od: Datum | undefined, cas: CasDna | undefined, teraz: Cas): Datum | undefined {
  if (!od && !/DAILY|BY/.test(opakovanie)) return undefined
  const pasmo = pasmoZariadenia()
  const zaciatok = od ?? datumZ(new Date(teraz))
  const d = new Date(`${zaciatok}T00:00:00Z`)
  // „Každý druhý“ sa ráta až od prvého výskytu, preto sa ten prvý hľadá bez intervalu. Bez BY… určuje deň samotný začiatok.
  if (!/DAILY|BY/.test(opakovanie)) return zaciatok
  const vcera = new Date(d.getTime() - 86_400_000).toISOString().slice(0, 10)
  return dalsiVyskyt({ datum: vcera, cas, pasmo }, opakovanie.replace(/;INTERVAL=\d+/, ''), Math.max(teraz, casTerminu({ datum: zaciatok, cas: '00:00', pasmo }) - 1))?.datum
}

/** Čas, ktorý už bol; opakovaná vec sa nikdy nezačína v minulosti. */
export const uzBolo = (datum: Datum, cas: CasDna | undefined, teraz: Cas): boolean =>
  cas === undefined ? oKolkoDni(datum, teraz) < 0 : casTerminu({ datum, cas, pasmo: pasmoZariadenia() }) <= teraz

// ─────────── druh termínu podľa napísaného ───────────

/** „Očkovanie psa“ patrí veterinárovi, nie lekárovi. */
const ZVIERA = /\b(pes|ps[aou]|psik\w*|psovi|mack\w*|kock\w*|kocur\w*|kralik\w*|dogs?|puppy|cats?|kitten|rabbit|hund\w*|katze\w*|kaninchen)\b|собак|щен|кошк|кота(?!\p{L})|кролик/u

/** Slová zo všetkých jazykov naraz, bez diakritiky; hľadajú sa na začiatku slova. */
const SLOVA_KATEGORII: readonly (readonly [KategoriaTerminu, RegExp])[] = [
  ['zubar', /zubar|zubni|dentist|zahnarzt|стоматолог|зубн/u],
  ['veterinar', /veterin|\bvet\b|tierarzt|ветеринар/u],
  ['ek', /emisn|\bek\b|emission|abgas|выброс/u],
  ['stk', /\bstk\b|technick|\bmot\b|car inspection|\btuv\b|техосмотр/u],
  ['poistka', /poist|pojist|insur|versicher|страхов|осаго|каско/u],
  ['zaruka', /zaruk|warranty|garanti|гаранти/u],
  ['licencia', /licenc|predplat|subscription|\babo\b|lizenz|лицензи|подписк/u],
  ['doklad', /\bpas\b|\bpasu\b|cestovn|obciansk|obcansk|vodicak|ridicak|ridicsk|passport|driving licence|\bid card|reisepass|personalausweis|fuhrerschein|паспорт|права(?!\p{L})/u],
  ['lekar', /lekar|doktor|ockovan|prehliadk|prohlidk|doctor|vaccin|check-up|arzt|impf|врач|прививк|осмотр/u],
]
export function kategoriaPodlaNazvu(nazov: string): KategoriaTerminu {
  const text = normalizuj(nazov)
  const kategoria = SLOVA_KATEGORII.find(([, re]) => re.test(text))?.[0] ?? 'ine'
  return kategoria === 'lekar' && ZVIERA.test(text) ? 'veterinar' : kategoria
}
export const KATEGORIE: readonly KategoriaTerminu[] = ['lekar', 'zubar', 'veterinar', 'stk', 'ek', 'poistka', 'doklad', 'zaruka', 'licencia', 'ine']

// ─────────── komu ───────────

/** Len mne, celej rodine alebo jednému členovi. */
export type Komu = 'ja' | 'rodina' | Clen['id']

export const meno = (clenovia: readonly Clen[], id: string | undefined): string => clenovia.find((c) => c.id === id)?.meno ?? '?'
