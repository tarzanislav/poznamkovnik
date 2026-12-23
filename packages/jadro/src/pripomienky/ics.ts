// SPDX-License-Identifier: MPL-2.0
//
// Pripomienky a termíny pre kalendár v telefóne: iCalendar podľa RFC 5545. Pásmo je opísané priamo v súbore
// (VTIMEZONE), aby opakovaná vec ostala po zmene času o tej istej hodine v každom kalendári.

import type { Cas, MiestnyTermin, MoznostiKalendara, Pripomienka, Termin, ZaznamyPlanu } from '../rozhranie'
import { casZMinut, datumZoDna, DEN, denVTyzdni, denZDatumu, dniMesiaca, minutyZCasu, pasmoZariadenia, posunPasma, rozlozDen, zMiestneho } from './cas'
import { opisOpakovania, pravidloNaText, RANO } from './opakovanie'
import { predstihTerminu } from './plan'

const MINUTA = 60_000

export function doKalendara(zaznamy: ZaznamyPlanu, moznosti: MoznostiKalendara): string {
  const pasmo = moznosti.pasmo ?? pasmoZariadenia()
  const peciatka = naUtc(moznosti.teraz)
  const udalosti = [
    ...zaznamy.pripomienky.filter((p) => p.zmazane === undefined && denZDatumu(p.termin.datum) !== undefined).flatMap((p) => pripomienka(p, peciatka, moznosti)),
    ...zaznamy.terminy.filter((t) => t.zmazane === undefined && denZDatumu(t.do) !== undefined).flatMap((t) => termin(t, peciatka, moznosti)),
  ]
  const sCasom = zaznamy.pripomienky.filter((p) => p.zmazane === undefined && p.opakovanie !== undefined && jeSCasom(p.termin))
  const pasma = [...new Set(sCasom.map((p) => p.termin.pasmo))].flatMap((x) =>
    opisPasma(x, Math.min(...sCasom.filter((p) => p.termin.pasmo === x).map((p) => rozlozDen(denZDatumu(p.termin.datum)!).rok))),
  )
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Poznamkovnik//Pripomienky//SK', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', ...(moznosti.nazov === undefined ? [] : [`X-WR-CALNAME:${text(moznosti.nazov)}`]), `X-WR-TIMEZONE:${pasmo}`, ...pasma, ...udalosti, 'END:VCALENDAR']
    .map(zalom)
    .join('')
}

const jeSCasom = (t: MiestnyTermin): boolean => denZDatumu(t.datum) !== undefined && minutyZCasu(t.cas) !== undefined

function pripomienka(p: Pripomienka, peciatka: string, moznosti: MoznostiKalendara): string[] {
  const { termin: t } = p
  const den = denZDatumu(t.datum)!
  const minuty = minutyZCasu(t.cas)
  const opis = p.opakovanie === undefined ? undefined : opisOpakovania(t, p.opakovanie)
  // Bez opakovania stačí presný okamih; opakovaná vec potrebuje miestny čas a pásmo.
  const zaciatok =
    minuty === undefined
      ? `DTSTART;VALUE=DATE:${datum(den)}`
      : opis === undefined
        ? `DTSTART:${naUtc(zMiestneho(t.pasmo, den, minuty))}`
        : `DTSTART;TZID=${parameter(t.pasmo)}:${datum(den)}T${hodiny(minuty)}`
  let pravidlo = opis
  if (opis?.koniec !== undefined && 'do' in opis.koniec) {
    // Koniec musí mať rovnaký tvar ako začiatok: pri celodennej veci dátum, inak okamih v UTC.
    const { do: do_ } = opis.koniec
    pravidlo = { ...opis, koniec: minuty === undefined ? { do: do_ } : { do: do_, cas: opis.koniec.cas ?? zMiestneho(t.pasmo, denZDatumu(do_)!, minuty) } }
  }
  const predstihy = p.predstihy.length === 0 ? [0] : [...new Set(p.predstihy)]
  return udalost(p, p.nazov, peciatka, [
    zaciatok,
    ...(minuty === undefined ? ['TRANSP:TRANSPARENT'] : []),
    ...popis(moznosti.popis?.(p) ?? ''),
    ...(pravidlo === undefined ? [] : [`RRULE:${pravidloNaText(pravidlo)}`]),
    ...predstihy.flatMap((x) => alarm(p.nazov, minuty === undefined ? RANO - x : -x)),
  ])
}

function termin(t: Termin, peciatka: string, moznosti: MoznostiKalendara): string[] {
  return udalost(t, t.nazov, peciatka, [
    `DTSTART;VALUE=DATE:${datum(denZDatumu(t.do)!)}`,
    'TRANSP:TRANSPARENT',
    ...(t.miesto === undefined || t.miesto === '' ? [] : [`LOCATION:${text(t.miesto)}`]),
    ...popis(moznosti.popis?.(t) ?? [t.preco, t.vziat].filter((x) => x !== undefined && x !== '').join('\n')),
    ...[predstihTerminu(t.kategoria), 3, 0].flatMap((dni) => alarm(t.nazov, RANO - dni * 24 * 60)),
  ])
}

const udalost = (z: Pripomienka | Termin, nazov: string, peciatka: string, riadky: readonly string[]): string[] => [
  'BEGIN:VEVENT',
  // Rovnaké UID pri ďalšom exporte záznam v kalendári nahradí, nezdvojí.
  `UID:${z.id}@poznamkovnik`,
  `DTSTAMP:${peciatka}`,
  `LAST-MODIFIED:${naUtc(z.upravene)}`,
  `SUMMARY:${text(nazov)}`,
  ...riadky,
  'END:VEVENT',
]

const popis = (t: string): string[] => (t === '' ? [] : [`DESCRIPTION:${text(t)}`])

const alarm = (nazov: string, minuty: number): string[] => ['BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${text(nazov)}`, `TRIGGER:${trvanie(minuty)}`, 'END:VALARM']

function trvanie(minuty: number): string {
  const m = Math.abs(minuty)
  const [dni, hodin, zvysok] = [Math.floor(m / 1440), Math.floor((m % 1440) / 60), m % 60]
  const cas = `${hodin > 0 ? `${hodin}H` : ''}${zvysok > 0 || m === 0 ? `${zvysok}M` : ''}`
  return `${minuty < 0 ? '-' : ''}P${dni > 0 ? `${dni}D` : ''}${cas === '' ? '' : `T${cas}`}`
}

const datum = (den: number): string => datumZoDna(den).replaceAll('-', '')
const hodiny = (minuty: number): string => `${casZMinut(minuty).replace(':', '')}00`
const naUtc = (cas: Cas): string => new Date(cas).toISOString().replace(/[-:]|\.\d+/gu, '')
const text = (t: string): string => t.replace(/[\\;,]/gu, '\\$&').replace(/\r\n|\r|\n/gu, '\\n').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/gu, '')
const parameter = (t: string): string => (/^[\w/+-]+$/u.test(t) ? t : `"${t.replace(/["\u0000-\u001f\u007f]/gu, '')}"`)

/** Riadok má najviac 75 bajtov; pokračovanie sa začína medzerou a znak sa nikdy nerozdelí. */
function zalom(riadok: string): string {
  const bajty = new TextEncoder()
  let von = ''
  let dlzka = 0
  for (const znak of riadok) {
    const n = bajty.encode(znak).length
    if (dlzka + n > 75) {
      von += '\r\n '
      dlzka = 1
    }
    von += znak
    dlzka += n
  }
  return `${von}\r\n`
}

// ───────── Pásmo ─────────

interface Prechod {
  readonly cas: Cas
  readonly pred: number
  readonly po: number
}

const ROKOV = 5

function prechody(pasmo: string, rok: number): Prechod[] {
  const von: Prechod[] = []
  for (let den = Date.UTC(rok, 0, 1); den < Date.UTC(rok + 1, 0, 1); den += DEN) {
    const [pred, po] = [posunPasma(pasmo, den), posunPasma(pasmo, den + DEN)]
    if (pred === po) continue
    let [od, do_] = [den, den + DEN]
    while (do_ - od > MINUTA) {
      const stred = Math.floor((od + do_) / 2 / MINUTA) * MINUTA
      if (posunPasma(pasmo, stred) === pred) od = stred
      else do_ = stred
    }
    von.push({ cas: do_, pred, po })
  }
  return von
}

/** Opis pásma od roku `rok`: pravidlo prechodu, a keď sa prechody nedajú opísať pravidlom, ich zoznam. */
function opisPasma(pasmo: string, rok: number): string[] {
  const roky = Array.from({ length: ROKOV }, (_, i) => prechody(pasmo, rok + i))
  const casti: string[] = []
  const cast = (letny: boolean, zaciatok: string, pred: number, po: number, dalsie: readonly string[]): void => {
    const druh = letny ? 'DAYLIGHT' : 'STANDARD'
    casti.push(`BEGIN:${druh}`, `DTSTART:${zaciatok}`, `TZOFFSETFROM:${posun(pred)}`, `TZOFFSETTO:${posun(po)}`, ...dalsie, `END:${druh}`)
  }
  const vsetky = roky.flat()
  const prvy = vsetky[0]
  const zaciatocny = prvy?.pred ?? posunPasma(pasmo, Date.UTC(rok, 0, 1))
  // Čo platí pred prvým prechodom roka.
  cast(prvy !== undefined && prvy.po < prvy.pred, '19700101T000000', zaciatocny, zaciatocny, [])
  for (const letny of [true, false]) {
    const moje = roky.map((r) => r.filter((x) => x.po > x.pred === letny))
    const pravidlo = pravidloPrechodov(moje)
    if (pravidlo !== undefined) cast(letny, miestne(moje[0]![0]!), moje[0]![0]!.pred, moje[0]![0]!.po, [`RRULE:${pravidlo}`])
    else for (const x of moje.flat()) cast(letny, miestne(x), x.pred, x.po, [])
  }
  return ['BEGIN:VTIMEZONE', `TZID:${text(pasmo)}`, ...casti, 'END:VTIMEZONE']
}

/** Miestny čas prechodu podľa hodín pred ním; tak ho žiada RFC. */
function miestne(x: Prechod): string {
  const m = new Date(x.cas + x.pred).toISOString()
  return `${m.slice(0, 10).replaceAll('-', '')}T${m.slice(11, 19).replaceAll(':', '')}`
}

const posun = (ms: number): string => `${ms < 0 ? '-' : '+'}${casZMinut(Math.abs(ms) / MINUTA).replace(':', '')}`

/** „Každý rok posledná nedeľa marca“, ak to platí pre všetky roky a hodina je tá istá. */
function pravidloPrechodov(roky: readonly (readonly Prechod[])[]): string | undefined {
  if (roky.some((r) => r.length !== 1)) return undefined
  const x = roky.map(([p]) => {
    const den = Math.floor((p!.cas + p!.pred) / DEN)
    const { rok, mesiac, den: d } = rozlozDen(den)
    return { spolocne: `${mesiac}|${denVTyzdni(den)}|${p!.cas + p!.pred - den * DEN}|${p!.pred}|${p!.po}`, mesiac, vTyzdni: denVTyzdni(den), kolky: Math.ceil(d / 7), posledny: d + 7 > dniMesiaca(rok, mesiac) }
  })
  const [prvy] = x
  if (prvy === undefined || x.some((y) => y.spolocne !== prvy.spolocne)) return undefined
  const kolky = x.every((y) => y.posledny) ? -1 : x.every((y) => y.kolky === prvy.kolky) ? prvy.kolky : undefined
  return kolky === undefined ? undefined : pravidloNaText({ kazde: 'rok', interval: 1, mesiace: [prvy.mesiac], poradia: [{ kolky, den: prvy.vTyzdni }] })
}

