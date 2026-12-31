// SPDX-License-Identifier: MPL-2.0
// Krátke oznamy dole. Podľa projektu Kometa, © 2026 tarzanislav, MIT (ui/src/lib/app.svelte.ts).

import { VRATIT_DO_MS, type Vratitelne } from '@poznamkovnik/jadro'
import { cesta } from './cesta.svelte'
import { txt } from './vzhlad.svelte'

interface Akcia {
  readonly text: string
  readonly spusti: () => void
}

export interface Toast {
  readonly id: number
  readonly text: string
  readonly druh: 'info' | 'chyba'
  readonly akcia?: Akcia
  /** Druhé tlačidlo: po rýchlom zápise sa dá vec vrátiť aj otvoriť. */
  readonly dalsia?: Akcia
  /** Ostane, kým ho človek nezavrie. */
  readonly trvaly: boolean
  /** Koľko z dlhšej práce je hotové, 0 až 1. */
  readonly podiel?: number
  readonly vznikol: number
  /** Obrazovka, ku ktorej patrí; na inej by zakrýval jej tlačidlá. Bez nej svieti všade. */
  readonly kde?: string
}

let poradie = 0
let toasty = $state.raw<readonly Toast[]>([])
const casovace = new Map<number, ReturnType<typeof setTimeout>>()
/** Kedy má oznam zmiznúť (podľa hodín, nie časovača: ten v uspanom telefóne stojí). */
const konce = new Map<number, number>()
/** Oznamy, na ktorých je myš, prst alebo fokus: čas im nebeží. `ostava` je, koľko im ešte ostáva. */
const drzane = new Map<number, { readonly kym: Set<Drzi>; readonly ostava: number }>()
/** Oznam so Späť zmizne skôr, než jadro krok zabudne, aj keby na ňom človek stále bol. */
const najneskor = new Map<number, number>()

export type Drzi = 'ukazovatel' | 'fokus'
/**
 * Ako dlho svieti „Späť“, keď si ho človek nevšíma. Po zmazaní dlho: vec ani zoznam už inak naspäť nedostane.
 * Pridané veci vidno na zozname a dajú sa zmazať, tam by dlhý oznam len zavadzal.
 */
export const SPAT_MS = { zmazane: 30_000, pridane: 9_000 } as const
/** O toľko skôr než jadro, aby sa ťuknutie v poslednej chvíli ešte stihlo. */
const REZERVA = 5_000

/** Posledný krok, ktorý sa dá vrátiť aj klávesmi Ctrl + Z mimo editora. */
let posledne: { id: number; vrat: () => void } | undefined

const obrazovka = (): string => [cesta.teraz.modul, ...cesta.teraz.casti].join('/')
const tu = (t: Toast): boolean => t.kde === undefined || t.kde === obrazovka()

export const oznamy = {
  /** Čo svieti na tejto obrazovke. */
  get vsetky() {
    return toasty.filter(tu)
  },
}

/** Prechod hneď po zápise je jeho súčasťou: formulár sa zatvorí, z nápadu sa otvorí poznámka. */
const PRECHOD_PO_ZAPISE = 1000

/** Človek je na inej obrazovke. Oznam, ktorý vznikol tesne predtým, ide s ním; starší počká na tej svojej. */
export function poPrechode(): void {
  const kde = obrazovka()
  const ide = (t: Toast): boolean => !tu(t) && Date.now() - t.vznikol < PRECHOD_PO_ZAPISE
  if (toasty.some(ide)) toasty = toasty.map((t) => (ide(t) ? { ...t, kde } : t))
  // Prvok zmizne spod prsta bez toho, aby prehliadač povedal, že z neho prst odišiel.
  for (const t of toasty.filter((t) => !tu(t))) for (const kym of ['ukazovatel', 'fokus'] as const) pustToast(t.id, kym)
}

export function zavriToast(id: number): void {
  clearTimeout(casovace.get(id))
  casovace.delete(id)
  drzane.delete(id)
  konce.delete(id)
  najneskor.delete(id)
  oCom.delete(id)
  pridane.delete(id)
  if (posledne?.id === id) posledne = undefined
  toasty = toasty.filter((t) => t.id !== id)
}

export function oznam(
  text: string,
  volby: { druh?: Toast['druh']; akcia?: Akcia; dalsia?: Akcia; trvaly?: boolean; ms?: number; podiel?: number; kde?: string } = {},
): number {
  const id = ++poradie
  // Nová správa nahradí starú, ktorá už len informuje: „Poznámka je uložená · Otvoriť“ nemá svietiť nad „Poznámka je v koši“.
  toasty.filter((t) => !t.trvaly && t.druh === 'info' && !najneskor.has(t.id)).forEach((t) => zavriToast(t.id))
  // Naraz najviac dva, aby nezakryli to, s čím človek pracuje; trvalé ostávajú.
  const prebytok = toasty.filter((t) => !t.trvaly && tu(t))
  if (prebytok.length >= 2 && prebytok[0]) zavriToast(prebytok[0].id)
  toasty = [...toasty, { id, text, druh: volby.druh ?? 'info', akcia: volby.akcia, dalsia: volby.dalsia, trvaly: volby.trvaly ?? false, podiel: volby.podiel, vznikol: Date.now(), kde: volby.kde }]
  if (!volby.trvaly) spusti(id, volby.ms ?? trvanie(text, volby.akcia !== undefined))
  return id
}

export function nastavPodiel(id: number, podiel: number): void {
  toasty = toasty.map((t) => (t.id === id ? { ...t, podiel } : t))
}

/** Dlhší text sa číta dlhšie; pomalý čitateľ potrebuje asi 90 ms na znak. */
export const trvanie = (text: string, sTlacidlom: boolean): number => Math.min(15_000, Math.max(sTlacidlom ? 8000 : 5000, 2000 + text.length * 90))

function spusti(id: number, ms: number): void {
  konce.set(id, Date.now() + ms)
  casovace.set(id, setTimeout(() => zavriToast(id), ms))
}

/** Kým je na ozname myš, prst alebo fokus, nezmizne. */
export function podrzToast(id: number, kym: Drzi): void {
  const uz = drzane.get(id)
  if (uz) return void uz.kym.add(kym)
  if (!casovace.has(id)) return
  clearTimeout(casovace.get(id))
  casovace.delete(id)
  drzane.set(id, { kym: new Set([kym]), ostava: Math.max(2000, konce.get(id)! - Date.now()) })
  const hranica = najneskor.get(id)
  if (hranica !== undefined) spusti(id, hranica - Date.now())
}
export function pustToast(id: number, kym: Drzi): void {
  const d = drzane.get(id)
  if (!d) return
  d.kym.delete(kym)
  if (d.kym.size > 0) return
  drzane.delete(id)
  clearTimeout(casovace.get(id))
  spusti(id, Math.min(d.ostava, (najneskor.get(id) ?? Infinity) - Date.now()))
}

/** Po návrate do aplikácie: čo malo zmiznúť, kým telefón spal, zmizne hneď. */
export function upracOznamy(): void {
  for (const [id, koniec] of [...konce]) if (casovace.has(id) && koniec <= Date.now()) zavriToast(id)
}

export function oznamChybu(text = txt().spolocne.nepodariloSa): void {
  oznam(text, { druh: 'chyba', ms: Math.max(8000, trvanie(text, false)) })
}

/** Oznamy s Vrátiť, ktoré len potvrdzujú, že niečo pribudlo alebo sa vybavilo. */
const pridane = new Set<number>()

/**
 * Človek už píše ďalšiu vec: potvrdenie predošlej by zakrylo štítky a návrhy nad poľom. Predošlú vidno na zozname a dá sa
 * tam zmazať. Oznam o zmazaní ostáva, jeho „Vrátiť“ inde nie je.
 */
export function zavriPridane(): void {
  for (const id of [...pridane]) zavriToast(id)
}

/** Oznam → Id veci, o ktorej je. */
const oCom = new Map<number, string>()

/** Vec sa vrátila inou cestou (z koša) alebo ju človek zmazal; oznam, že je v koši alebo uložená, by už klamal. */
export function zavriOznamO(vec: string): void {
  for (const [id, co] of [...oCom]) if (co === vec) zavriToast(id)
}

/** Oznam s tlačidlom Vrátiť. `vec` je Id veci, o ktorej je: keď ju človek zmaže alebo vráti inak, starý oznam o nej zmizne; `otvor` pridá tlačidlo Otvoriť, alebo s iným slovom. */
export function oznamSoSpat(text: string, vratitelne: Vratitelne, co: keyof typeof SPAT_MS = 'zmazane', vec?: string, otvor?: () => void, slovo?: string): void {
  let pouzite = false
  const vrat = () => {
    if (pouzite) return
    pouzite = true
    zavriToast(id)
    vratitelne.vrat().catch((chyba: { kod?: string }) => oznamChybu(chyba?.kod === 'neskoro' ? txt().spolocne.neskoroVratit : undefined))
  }
  if (vec) zavriOznamO(vec)
  // Pridané veci vidno na zozname; dva také oznamy nad sebou by na malom telefóne len zavadzali.
  if (co === 'pridane') for (const stary of [...pridane]) zavriToast(stary)
  const id = oznam(text, { akcia: { text: txt().spolocne.vziatSpat, spusti: vrat }, ...(otvor ? { dalsia: { text: slovo ?? txt().zapis.otvorit, spusti: otvor } } : {}), ms: SPAT_MS[co], ...(co === 'pridane' ? { kde: obrazovka() } : {}) })
  if (co === 'pridane') pridane.add(id)
  najneskor.set(id, Date.now() + VRATIT_DO_MS - REZERVA)
  posledne = { id, vrat }
  if (vec) oCom.set(id, vec)
}

/** Svieti „Vrátiť“; obnovenie stránky na novú verziu by ho človeku vzalo. */
export const daSaVratit = (): boolean => najneskor.size > 0

export function vratPosledne(): boolean {
  // Čo práve nesvieti, by sa vrátilo potichu a človek by nevedel, čo mu zmizlo.
  if (!posledne || !oznamy.vsetky.some((t) => t.id === posledne!.id)) return false
  posledne.vrat()
  return true
}
