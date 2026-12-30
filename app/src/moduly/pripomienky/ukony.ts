// SPDX-License-Identifier: MPL-2.0
// Čo sa dá s pripomienkou a termínom urobiť; rovnaké zo zoznamu, z okna aj z pruhu s upozornením.

import { type Cas, type Id, type KategoriaTerminu, type Novy, type Opakovanie, type Pripomienka, type Priestor, type Termin, casTerminu, doKalendara, pasmoZariadenia, type MiestnyTermin } from '@poznamkovnik/jadro'
import { jadro, jeSpolocne, skus } from '../../lib/app.svelte'
import { menoSuboru } from '../../lib/text'
import { oznam, oznamChybu, oznamSoSpat } from '../../lib/toasty.svelte'
import { txt } from '../../lib/vzhlad.svelte'
import { platforma } from '../../platforma'
import { datumZ, CASY } from './dni'
import { kedySlovom, type Komu } from './logika'
import { ptxt } from './texty.svelte'

export type Uloha = Pripomienka | Termin
export const jePripomienka = (z: Uloha): z is Pripomienka => 'termin' in z

const priestor = (z: Uloha): Priestor => jadro().priestor(z.priestor)!
const kolekcia = (z: Uloha) => (jePripomienka(z) ? priestor(z).pripomienky : priestor(z).terminy)
export const slovom = (t: Pick<MiestnyTermin, 'datum' | 'cas'>): string => kedySlovom(t, Date.now(), txt().kod, ptxt())

/** Id vecí, ktoré sa práve vybavujú: druhé ťuknutie by opakovanú vec posunulo ešte raz. */
const vybavuje = new Set<Id>()

export async function vybav(z: Uloha): Promise<void> {
  if (vybavuje.has(z.id)) return
  vybavuje.add(z.id)
  try {
    const v = await skus(() => kolekcia(z).hotovo(z.id))
    if (!v) return
    const po = jePripomienka(z) ? priestor(z).pripomienky.jeden(z.id).hodnota() : priestor(z).terminy.jeden(z.id).hodnota()
    const dalsi = po === undefined || po.hotovo_kedy !== undefined ? undefined : jePripomienka(po) ? po.termin : { datum: po.do }
    oznamSoSpat(dalsi ? ptxt().ukony.najblizsie(z.nazov, slovom(dalsi)) : ptxt().ukony.vybavena(z.nazov), v, 'pridane')
  } finally {
    vybavuje.delete(z.id)
  }
}

export const vratMedziNevybavene = (z: Uloha) => skus(() => kolekcia(z).zrusHotovo(z.id))
export const prijmi = (z: Uloha) => skus(() => kolekcia(z).prijmi(z.id))
/** Vec, ktorú mi niekto pridelil, mám pred očami; upozornenie na ňu na zamknutej obrazovke už netreba. */
export const oznacVidene = (z: Uloha) => {
  void kolekcia(z).oznacVidene(z.id).catch(() => {})
  void platforma.webPush?.zhasni('pridelene').catch(() => {})
}

export async function zmaz(z: Uloha): Promise<void> {
  const v = await skus(() => kolekcia(z).zmaz(z.id))
  if (v) oznamSoSpat(ptxt().ukony.zmazana(z.nazov), v, 'zmazane', z.id)
}

// ─────────── odloženie ───────────

/** Odložiť sa dá len na neskôr než teraz a než prvé upozornenie; na skorší čas je zmena termínu. */
export const najskorOdlozit = (p: Pripomienka, teraz: Cas): Cas => Math.max(teraz, casTerminu(p.termin) - Math.max(0, ...p.predstihy) * 60_000)

/** Kam sa dá odložiť jedným ťuknutím. „Na večer“ len vtedy, keď večer ešte len bude. */
export function moznostiOdlozenia(p: Pripomienka, teraz: Cas): readonly { readonly text: string; readonly kedy: Cas }[] {
  const t = ptxt().ukony
  const dnes = datumZ(new Date(teraz))
  const zajtra = new Date(teraz)
  zajtra.setDate(zajtra.getDate() + 1)
  const pasmo = pasmoZariadenia()
  const najskor = najskorOdlozit(p, teraz)
  return [
    { text: t.oHodinu, kedy: Math.ceil(najskor / 60_000) * 60_000 + 3_600_000 },
    { text: t.naVecer, kedy: casTerminu({ datum: dnes, cas: CASY.vecer!, pasmo }) },
    { text: t.naZajtra, kedy: casTerminu({ datum: datumZ(zajtra), cas: CASY.rano!, pasmo }) },
  ].filter((m) => m.kedy > najskor)
}

export async function odloz(p: Pripomienka, dokedy: Cas): Promise<void> {
  const v = await skus(() => priestor(p).pripomienky.odloz(p.id, dokedy))
  if (!v) return
  const d = new Date(dokedy)
  oznamSoSpat(ptxt().ukony.odlozena(slovom({ datum: datumZ(d), cas: d.toTimeString().slice(0, 5) })), v, 'pridane')
}

// ─────────── zápis ───────────

export interface NovaPripomienka {
  readonly nazov: string
  readonly termin: Pick<MiestnyTermin, 'datum' | 'cas'>
  readonly opakovanie?: Opakovanie
  readonly predstihy?: readonly number[]
  readonly ciel?: Pripomienka['ciel']
}
export interface NovyTermin {
  readonly nazov: string
  readonly kategoria: KategoriaTerminu
  readonly do: string
  readonly miesto?: string
  readonly vziat?: string
  readonly opakovat_po_mesiacoch?: number
}

export const predvolenyKomu = (): Komu => (jeSpolocne() ? 'rodina' : 'ja')
export const komuPatri = (z: Uloha): Komu => (z.priestor === jadro().sukromny?.info.hodnota().id ? 'ja' : (z.komu ?? 'rodina'))
/** Dieťa zo spoločných vecí zmaže a vezme si k sebe len to, čo samo zapísalo; inak by mu tlačidlo len oznámilo chybu. */
export function smiemZmazat(z: Uloha): boolean {
  const p = priestor(z).info.hodnota()
  return p.mojaRola !== 'dieta' || p.druh !== 'rodina' || z.vytvoril === jadro().ja(z.priestor)
}
const kam = (komu: Komu): Priestor => (komu === 'ja' ? jadro().sukromny : undefined) ?? jadro().rodina.priestor.hodnota()!
const clen = (komu: Komu) => (komu === 'ja' || komu === 'rodina' ? undefined : komu)

export async function pridajPripomienku(n: NovaPripomienka, komu: Komu): Promise<Pripomienka | undefined> {
  return skus(async () => {
    const { pripomienky } = kam(komu)
    const p = await pripomienky.pridaj({
      predstihy: [0], stupnovanie: 'vypnute', stav: 'aktivna', ...n, termin: { ...n.termin, pasmo: pasmoZariadenia() },
    } satisfies Novy<Pripomienka>)
    if (clen(komu)) await pripomienky.pridel(p.id, clen(komu))
    return p
  })
}

export async function pridajTermin(n: NovyTermin, komu: Komu): Promise<Termin | undefined> {
  return skus(async () => {
    const { terminy } = kam(komu)
    const t = await terminy.pridaj(n as Novy<Termin>)
    if (clen(komu)) await terminy.pridel(t.id, clen(komu))
    return t
  })
}

/** Zmena toho, komu vec patrí. Medzi mojím priestorom a rodinou je to kópia, preto má potom nové Id. */
export async function zmenKomu(z: Uloha, komu: Komu): Promise<void> {
  if (komu === komuPatri(z)) return
  const ciel = kam(komu)
  const idCiela = ciel.info.hodnota().id
  const id = z.priestor === idCiela ? z.id : await kolekcia(z).presun(z.id, { priestor: idCiela })
  if (z.priestor === idCiela || clen(komu)) await (jePripomienka(z) ? ciel.pripomienky : ciel.terminy).pridel(id, clen(komu))
}

// ─────────── kalendár ───────────

/** Súbor .ics otvorí kalendár v telefóne aj v počítači; potom upozorňuje on, aj keď je Poznámkovník zavretý. */
export async function doKalendaraZariadenia(z: Uloha): Promise<void> {
  const obsah = doKalendara({ pripomienky: jePripomienka(z) ? [z] : [], terminy: jePripomienka(z) ? [] : [z] }, { teraz: Date.now(), nazov: txt().aplikacia })
  const uloz = async (): Promise<void> => {
    const v = await platforma.ulozSubor(`${menoSuboru(z.nazov) || 'poznamkovnik'}.ics`, new Blob([obsah], { type: 'text/calendar' }))
    if (v === 'hotovo') oznam(ptxt().detail.kalendarHotovo, { ms: 9000 })
    else if (v === 'treba_tuknut') oznam(ptxt().detail.kalendarHotovo, { trvaly: true, akcia: { text: txt().spolocne.ulozit, spusti: () => void uloz() } })
    else if (v === 'nejde') oznamChybu()
  }
  await uloz()
}
