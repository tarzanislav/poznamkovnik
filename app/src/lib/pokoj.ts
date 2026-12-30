// SPDX-License-Identifier: MPL-2.0
//
// Jediné miesto, ktoré vie, či človek práve niečo robí. Pýta sa ho každá samočinná aktualizácia
// (lib/aktualizacia.ts); kým odpoveď nie je „nič“, aplikácia sa sama neobnoví (docs/prevadzka/vydanie.md).
//
// Zásada: čo sa nevie, to sa neprerušuje. Obrazovka, ktorá v registri modulov nepovie `pokoj`, okno,
// ktoré neodpovie, aj pole s textom, o ktorom nikto nepovedal, že sa ukladá samo, znamenajú „neprerušovať“.

import { jeVrstva } from './cesta.svelte'

const prebieha = new Map<symbol, string>()
const straze = new Set<() => string | false | undefined>()
let obrazovkaSmie: () => boolean = () => false
let poslednePisanie = -Infinity
let poslednyDotyk = -Infinity

/** Ako dlho po poslednom stlačení klávesu ešte človek „píše“, aj keď pole už opustil. */
export const DOPISUJE = 60_000

/** Začala sa činnosť, ktorú obnovenie stránky nesmie prerušiť. Vrátená funkcia ju ukončí. */
export function zacniCinnost(nazov: string): () => void {
  const kluc = Symbol(nazov)
  prebieha.set(kluc, nazov)
  return () => prebieha.delete(kluc)
}

export async function pocas<T>(nazov: string, praca: () => Promise<T>): Promise<T> {
  const koniec = zacniCinnost(nazov)
  try {
    return await praca()
  } finally {
    koniec()
  }
}

/** Podmienka, ktorá sa zisťuje až pri otázke (napr. „práve sa odosiela“). Vráti názov činnosti alebo nič. */
export function strazCinnost(zisti: () => string | false | undefined): () => void {
  straze.add(zisti)
  return () => straze.delete(zisti)
}

/** Kostra aplikácie povie, či sa dá prerušiť to, čo je práve na obrazovke. */
export function ohlasObrazovku(smie: () => boolean): () => void {
  obrazovkaSmie = smie
  return () => (obrazovkaSmie = () => false)
}

const TEXTOVE = 'input:not([type=checkbox], [type=radio], [type=file], [type=button], [type=range], [type=color]), textarea, [contenteditable=""], [contenteditable=true]'

/**
 * Názov činnosti v tomto okne; `undefined` = pokoj. `okrem` vynechá stráže, na ktoré sa pýtajúci nemá ohliadať:
 * keď prehliadač odpojil databázu, ukladanie ani odosielanie už nedobehne a pomôže práve len nové načítanie.
 */
export function coRobi(okrem: readonly string[] = []): string | undefined {
  for (const nazov of prebieha.values()) return nazov
  if (jeOkno()) return 'okno'
  const { activeElement } = document
  if (activeElement?.closest(TEXTOVE) || activeElement?.localName === 'select') return 'pise'
  if (Date.now() - poslednePisanie < DOPISUJE) return 'pise'
  // Text v poli, ktorý nikto neukladá, by obnovenie zahodilo. Pole, ktoré sa ukladá samo, má `data-uklada-sa`.
  for (const pole of document.querySelectorAll<HTMLInputElement>(TEXTOVE)) {
    if (pole.value !== undefined && pole.value !== pole.defaultValue && !pole.closest('[data-uklada-sa]')) return 'rozpisane'
  }
  for (const zisti of straze) {
    const nazov = zisti()
    if (nazov && !okrem.includes(nazov)) return nazov
  }
  return obrazovkaSmie() ? undefined : 'obrazovka'
}

/** Je nad obrazovkou okno? Čo je v ňom rozpísané, by sa odchodom na inú obrazovku stratilo. */
export const jeOkno = (): boolean => jeVrstva() || document.querySelector('dialog[open]') !== null

/** Kým má človek otvorené okno alebo píše, nič sa mu na obrazovke nepohne; kurzor v poli neprekáža. */
const maPokoj = (): boolean => !jeOkno() && Date.now() - poslednePisanie > 10_000

/** Smie sa ukázať malá ponuka dole? Nie cez okno, v obchode ani uprostred písania. */
export const smiePonuknut = (): boolean => prebieha.size === 0 && maPokoj()

/** Smie zaznieť pripomienka? V obchode áno: kto nakupuje hodinu, nesmie zabudnúť na dieťa v škôlke. */
export const smieUpozornit = (): boolean => [...prebieha.values()].every((x) => x === 'obchod') && maPokoj()

/** Kto sa minútu ničoho nedotkol, možno pri zariadení nie je: počítač doma svieti, aj keď je človek v obchode. */
const PRITOMNY = 60_000
let poslednaPritomnost = Date.now()
export const jeTu = (): boolean => document.visibilityState === 'visible' && Date.now() - poslednaPritomnost < PRITOMNY

/** Zavolá hneď, keď je človek pri zariadení, inak pri jeho najbližšom dotyku. Vracia zrušenie. */
export function kedTuBude(volaj: () => void): () => void {
  if (jeTu()) {
    volaj()
    return () => {}
  }
  const zrus = new AbortController()
  const skus = () => {
    if (document.visibilityState !== 'visible') return
    zrus.abort()
    volaj()
  }
  for (const u of ['pointerdown', 'keydown', 'wheel', 'touchmove']) addEventListener(u, skus, { capture: true, passive: true, signal: zrus.signal })
  document.addEventListener('visibilitychange', skus, { signal: zrus.signal })
  return () => zrus.abort()
}

/** Kedy sa človek naposledy niečoho dotkol; ak sa to zmenilo, kým sme sa rozhodovali, je tu. */
export const naposledyDotyk = (): number => poslednyDotyk

// ── ostatné okná s aplikáciou ──

const KANAL = 'poznamkovnik-pokoj'
const ZAMOK_OKNA = 'poznamkovnik-okno'
let kanal: BroadcastChannel | undefined
let mojZamok: Promise<boolean> | undefined

type Sprava = { readonly otazka: string } | { readonly odpoved: string; readonly robi: string | null }

function pocuvajDotyky(okno: Pick<Window, 'addEventListener'>): void {
  const dotyk = () => (poslednyDotyk = poslednaPritomnost = Date.now())
  for (const u of ['pointerdown', 'keydown', 'wheel', 'touchmove']) okno.addEventListener(u, dotyk, { capture: true, passive: true })
  okno.addEventListener('input', () => (poslednePisanie = Date.now()), { capture: true, passive: true })
}

/** Okno, do ktorého kreslí táto stránka (lístok na ploche vo Windows): čo v ňom človek robí, robí v aplikácii. Vracia odhlásenie. */
export function sledujDruheOkno(okno: Window): () => void {
  pocuvajDotyky(okno)
  return strazCinnost(() => {
    const { document: d } = okno
    const pole = d.activeElement?.closest<HTMLInputElement>(TEXTOVE)
    // Kurzor ostáva v lístku, aj keď človek dávno robí inde; vtedy preruší len to, čo sa ešte neuložilo.
    return pole != null && (d.hasFocus() || !!pole.value) && 'pise'
  })
}

/** Zavolá sa raz pri štarte: okno odteraz odpovedá ostatným a dá o sebe vedieť. */
export function spustiPokoj(): void {
  // Aplikáciu si práve otvoril alebo sa k nej vrátil, napríklad ťuknutím na upozornenie.
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && (poslednaPritomnost = Date.now()))
  pocuvajDotyky(globalThis)
  // Výber súboru alebo fotky: v telefóne je vtedy navrchu iná aplikácia, hoci človek je uprostred práce.
  addEventListener(
    'click',
    ({ target }) => {
      if (!(target instanceof HTMLInputElement) || target.type !== 'file') return
      const koniec = zacniCinnost('vyber_suboru')
      for (const u of ['change', 'cancel']) target.addEventListener(u, koniec, { once: true })
    },
    { capture: true },
  )
  for (const [zaciatok, koniec] of [['beforeprint', 'afterprint'], ['compositionstart', 'compositionend']] as const) {
    addEventListener(zaciatok, () => addEventListener(koniec, zacniCinnost(zaciatok), { once: true, capture: true }), { capture: true })
  }

  mojZamok = new Promise((mam) => {
    // Kým okno žije, drží spoločný zámok; podľa počtu držiteľov vieme, koľko odpovedí má prísť.
    navigator.locks.request(ZAMOK_OKNA, { mode: 'shared' }, () => (mam(true), new Promise(() => {}))).catch(() => mam(false))
  })
  kanal = new BroadcastChannel(KANAL)
  kanal.addEventListener('message', ({ data }: MessageEvent<Sprava>) => {
    if ('otazka' in data) kanal!.postMessage({ odpoved: data.otazka, robi: coRobi() ?? null } satisfies Sprava)
  })
}

/** Čo robí človek v inom okne s aplikáciou. Okno, ktoré neodpovie (napr. uspané), sa berie ako zaneprázdnené. */
export async function coRobiaIneOkna(cakaj = 1_000): Promise<string | undefined> {
  if (!kanal || !(await mojZamok)) return 'ine_okno'
  const { held } = await navigator.locks.query()
  let ostava = (held ?? []).filter((z) => z.name === ZAMOK_OKNA).length - 1
  if (ostava <= 0) return undefined
  const moj = kanal
  const otazka = crypto.randomUUID()
  return new Promise((hotovo) => {
    const skonci = (v: string | undefined) => {
      clearTimeout(casovac)
      moj.removeEventListener('message', prijmi)
      hotovo(v)
    }
    const prijmi = ({ data }: MessageEvent<Sprava>) => {
      if (!('odpoved' in data) || data.odpoved !== otazka) return
      if (data.robi) skonci(`ine_okno:${data.robi}`)
      else if (--ostava === 0) skonci(undefined)
    }
    const casovac = setTimeout(() => skonci('ine_okno'), cakaj)
    moj.addEventListener('message', prijmi)
    moj.postMessage({ otazka } satisfies Sprava)
  })
}
