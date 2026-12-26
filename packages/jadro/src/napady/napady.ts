// SPDX-License-Identifier: MPL-2.0
//
// Nápady (M9, 0014): čo z nich vychádza na upozornenie, na týždenné prezretie a na „Pamätáš si?“. Čisté funkcie; samostatné
// pripomienky z nápadov nevznikajú.

import { podobnost } from '../hladany-text'
import { DEN, denVTyzdni, denZDatumu, minutyZCasu, naMiestny, zMiestneho } from '../pripomienky/cas'
import type { Cas, CasDna, Datum, Id, Napad, PripomenutieNapadu } from '../rozhranie'

/** Dlhší text by sa v upozornení ani na jednom riadku neukázal. */
const NAZOV = 120

/** Prvý riadok nápadu, skrátený na celé slovo. */
export function nazovNapadu(text: string, najviac = NAZOV): string {
  const riadok = text.trim().split('\n', 1)[0]!.trim()
  if (riadok.length <= najviac) return riadok
  const rez = riadok.slice(0, najviac)
  const medzera = rez.lastIndexOf(' ')
  return `${(medzera > najviac / 2 ? rez.slice(0, medzera) : rez).replace(/[\ud800-\udbff]$/u, '').trimEnd()}…`
}

/** Nápady, na ktoré sa má upozorniť. Hotový už nie. */
export const pripomenutiaNapadov = (napady: readonly Napad[]): readonly PripomenutieNapadu[] =>
  napady.flatMap((n) => (n.pripomenut === undefined || n.stav === 'hotovy' || n.zmazane !== undefined ? [] : [{ id: n.id, nazov: nazovNapadu(n.text), kedy: n.pripomenut }]))

// ─────────── týždenné prezretie ───────────

/** Posledná chvíľa týždenného prezretia, ktorá už bola; `den` 1 = pondelok … 7 = nedeľa. */
export function posledneTyzdenne({ den, cas }: { readonly den: number; readonly cas: CasDna }, teraz: Cas, pasmo: string): Cas {
  const minuty = minutyZCasu(cas) ?? 0
  const dnes = naMiestny(pasmo, teraz).den
  const naposledy = dnes - ((denVTyzdni(dnes) - den + 7) % 7)
  const kedy = zMiestneho(pasmo, naposledy, minuty)
  return kedy <= teraz ? kedy : zMiestneho(pasmo, naposledy - 7, minuty)
}

/** Nové nápady, ktoré človek od svojho zapísania ešte neprezrel, od najnovšieho. */
export const naPrezretie = (napady: readonly Napad[], hranica: Cas): readonly Napad[] =>
  napady.filter((n) => n.stav === 'novy' && n.prezrety === undefined && n.vytvorene < hranica).sort(odNajnovsieho)

export const odNajnovsieho = (a: Pick<Napad, 'id' | 'vytvorene'>, b: Pick<Napad, 'id' | 'vytvorene'>): number => b.vytvorene - a.vytvorene || (a.id < b.id ? 1 : -1)

// ─────────── Pamätáš si? ───────────

/** Od koľkých nápadov má spomienka zmysel, aký starý má nápad byť a ako dlho sa ten istý neopakuje. */
export const SPOMIENKA = { odPoctu: 5, starsiNez: 30, neopakovat: 90 } as const

/** Kedy sa ktorý nápad na tomto zariadení naposledy pripomenul. */
export type UkazaneSpomienky = Readonly<Record<Id, Datum>>

/**
 * Nápad, ktorý dnes pripomenúť: jeden na celý deň, najdlhšie nepripomenutý. Keď sa dnes už niektorý ukázal, je to on alebo
 * nič, aby ich nebolo za deň viac.
 */
export function spomienka(napady: readonly Napad[], ukazane: UkazaneSpomienky, dnes: Datum, teraz: Cas): Napad | undefined {
  if (napady.length < SPOMIENKA.odPoctu) return undefined
  const vhodne = napady.filter((n) => n.stav === 'novy' && n.vytvorene <= teraz - SPOMIENKA.starsiNez * DEN)
  const dnesny = Object.keys(ukazane).find((id) => ukazane[id] === dnes)
  if (dnesny !== undefined) return vhodne.find((n) => n.id === dnesny)
  const den = denZDatumu(dnes)!
  const naposledy = (n: Napad): number => denZDatumu(ukazane[n.id] ?? '') ?? -Infinity
  return vhodne
    .filter((n) => den - naposledy(n) >= SPOMIENKA.neopakovat)
    .sort((a, b) => (naposledy(a) === naposledy(b) ? 0 : naposledy(a) - naposledy(b)) || miesaj(a.id, den) - miesaj(b.id, den) || (a.id < b.id ? -1 : 1))[0]
}

/** Poradie, ktoré vyzerá náhodne, ale v ten istý deň je na každom zariadení rovnaké. */
const miesaj = (id: Id, den: number): number => [...id].reduce((n, z) => (Math.imul(n, 31) + z.charCodeAt(0)) >>> 0, Math.imul(den, 0x9e3779b1) >>> 0)

/** Záznamy staršie, než sa ešte porovnávajú, si netreba pamätať. */
export const zapisSpomienku = (ukazane: UkazaneSpomienky, id: Id, dnes: Datum): UkazaneSpomienky => {
  const den = denZDatumu(dnes)!
  return { ...Object.fromEntries(Object.entries(ukazane).filter(([, d]) => den - (denZDatumu(d) ?? 0) < SPOMIENKA.neopakovat)), [id]: dnes }
}

// ─────────── podobné ───────────

/** Staršie nápady podobné tomu, čo človek práve píše; najpodobnejší prvý. */
export function podobneNapady(text: string, napady: readonly Napad[], najviac: number): readonly Napad[] {
  const skore = podobnost(text, 4)
  return napady
    .map((n) => ({ n, s: skore(n.text) }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s || odNajnovsieho(a.n, b.n))
    .slice(0, najviac)
    .map((x) => x.n)
}
