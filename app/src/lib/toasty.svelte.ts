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
}

let poradie = 0
let toasty = $state.raw<readonly Toast[]>([])
const casovace = new Map<number, ReturnType<typeof setTimeout>>()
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
  if (posledne?.id === id) posledne = undefined
  toasty = toasty.filter((t) => t.id !== id)
}

export function oznam(
  text: string,
  volby: { druh?: Toast['druh']; akcia?: Toast['akcia']; trvaly?: boolean; ms?: number } = {},
): number {
  const id = ++poradie
  // Naraz najviac dva, aby nezakryli to, s čím človek pracuje; trvalé ostávajú.
  const prebytok = toasty.filter((t) => !t.trvaly)
  if (prebytok.length >= 2 && prebytok[0]) zavriToast(prebytok[0].id)
  toasty = [...toasty, { id, text, druh: volby.druh ?? 'info', akcia: volby.akcia, trvaly: volby.trvaly ?? false }]
  if (!volby.trvaly) casovace.set(id, setTimeout(() => zavriToast(id), volby.ms ?? (volby.akcia ? 8000 : 4000)))
  return id
}

export function oznamChybu(text = txt().spolocne.nepodariloSa): void {
  oznam(text, { druh: 'chyba', ms: 6000 })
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
