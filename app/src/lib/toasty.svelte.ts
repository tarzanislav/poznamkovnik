// SPDX-License-Identifier: MPL-2.0
// Krátke oznamy dole. Podľa projektu Kometa, © 2026 tarzanislav, MIT (ui/src/lib/app.svelte.ts).

import type { Vratitelne } from '@poznamkovnik/jadro'
import { txt } from './vzhlad.svelte'

export interface Toast {
  readonly id: number
  readonly text: string
  readonly druh: 'info' | 'chyba'
  readonly akcia?: { readonly text: string; readonly spusti: () => void }
  /** Ostane, kým ho človek nezavrie. */
  readonly trvaly: boolean
  /** Koľko z dlhšej práce je hotové, 0 až 1. */
  readonly podiel?: number
}

let poradie = 0
let toasty = $state.raw<readonly Toast[]>([])
const casovace = new Map<number, ReturnType<typeof setTimeout>>()
/** Koľko ešte ostáva oznamu, nad ktorým človek práve je; čas mu vtedy nebeží. */
const zastavene = new Map<number, number>()
const konce = new Map<number, number>()
/** Posledný krok, ktorý sa dá vrátiť aj klávesmi Ctrl + Z mimo editora. */
let posledne: { id: number; vrat: () => void } | undefined

export const oznamy = {
  get vsetky() {
    return toasty
  },
}

export function zavriToast(id: number): void {
  clearTimeout(casovace.get(id))
  casovace.delete(id)
  zastavene.delete(id)
  konce.delete(id)
  if (posledne?.id === id) posledne = undefined
  toasty = toasty.filter((t) => t.id !== id)
}

export function oznam(
  text: string,
  volby: { druh?: Toast['druh']; akcia?: Toast['akcia']; trvaly?: boolean; ms?: number; podiel?: number } = {},
): number {
  const id = ++poradie
  // Naraz najviac dva, aby nezakryli to, s čím človek pracuje; trvalé ostávajú.
  const prebytok = toasty.filter((t) => !t.trvaly)
  if (prebytok.length >= 2 && prebytok[0]) zavriToast(prebytok[0].id)
  toasty = [...toasty, { id, text, druh: volby.druh ?? 'info', akcia: volby.akcia, trvaly: volby.trvaly ?? false, podiel: volby.podiel }]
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

/** Kým je na ozname myš, prst alebo fokus, nezmizne. Oznam so Späť má pevný koniec, lebo dlhšie sa krok vrátiť nedá. */
export function podrzToast(id: number): void {
  if (!casovace.has(id) || posledne?.id === id) return
  clearTimeout(casovace.get(id))
  casovace.delete(id)
  zastavene.set(id, Math.max(2000, (konce.get(id) ?? 0) - Date.now()))
}
export function pustToast(id: number): void {
  const ms = zastavene.get(id)
  if (ms === undefined) return
  zastavene.delete(id)
  spusti(id, ms)
}

export function oznamChybu(text = txt().spolocne.nepodariloSa): void {
  oznam(text, { druh: 'chyba', ms: Math.max(8000, trvanie(text, false)) })
}

/** Oznam s tlačidlom Späť. Jadro drží vrátenie 10 s, oznam zmizne o niečo skôr. */
export function oznamSoSpat(text: string, vratitelne: Vratitelne): void {
  let pouzite = false
  const vrat = () => {
    if (pouzite) return
    pouzite = true
    zavriToast(id)
    vratitelne.vrat().catch(() => oznamChybu())
  }
  const id = oznam(text, { akcia: { text: txt().spolocne.vziatSpat, spusti: vrat }, ms: 9000 })
  posledne = { id, vrat }
}

export function vratPosledne(): boolean {
  if (!posledne) return false
  posledne.vrat()
  return true
}
