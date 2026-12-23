// SPDX-License-Identifier: MPL-2.0
// Otvorené jadro a veci, ktoré potrebujú všetky moduly.

import type { ChybaJadra, Clen, Jadro, Priestor } from '@poznamkovnik/jadro'
import { zaznamenajChybu } from './chyby'
import { oznamChybu } from './toasty.svelte'
import { txt } from './vzhlad.svelte'

/** Čo o aktualizácii vedia obrazovky; poskytuje ho App.svelte cez kontext `AKTUALIZUJ`. */
export interface Aktualizovanie {
  /** Prejde na pripravenú verziu, ako po ťuknutí na „Použiť“. Čo ešte nie je v telefóne, najprv stiahne. */
  readonly pouzi: () => void
  /** Koľko z novej verzie sa už stiahlo (0 až 1); `undefined` = nesťahuje sa. */
  readonly stahovanie: () => number | undefined
  readonly zrus: () => void
  /** Zistí, či je novšia, a hneď ju použije; inak povie prečo nie. */
  readonly najdi: () => Promise<void>
}
export const AKTUALIZUJ = Symbol('aktualizuj')

let otvorene = $state.raw<Jadro | undefined>()

export function nastavJadro(j: Jadro | undefined): void {
  otvorene = j
}

/** Jadro. Obrazovky modulov existujú len vtedy, keď je otvorené. */
export function jadro(): Jadro {
  if (!otvorene) throw new Error('Jadro ešte nie je otvorené')
  return otvorene
}

/** Spoločné zariadenie rodiny (tablet v kuchyni) nemá vlastný účet: vlastné poznámky, ďalšie zariadenia ani záchranný kód. */
export const jeSpolocne = (): boolean => jadro().sukromny === undefined

/** Zošit, ktorý má človek práve otvorený na obrazovke Poznámky; tam patrí aj rýchly zápis. */
export const otvorenyZosit = $state<{ id: string | undefined }>({ id: undefined })

export const kodChyby = (chyba: unknown): string | undefined => (chyba as Partial<ChybaJadra> | undefined)?.kod

let poChybe: () => void = () => {}
/** Čo urobiť po zápise, ktorý zlyhal bez známeho dôvodu (App.svelte overí, či je úložisko pripojené). */
export function priChybeZapisu(f: () => void): void {
  poChybe = f
}

/** Vykoná zápis a chybu povie človeku. Vráti `undefined`, ak zápis neprešiel. */
export async function skus<T>(uloha: () => Promise<T>): Promise<T | undefined> {
  try {
    return await uloha()
  } catch (chyba) {
    zaznamenajChybu(chyba)
    const kod = kodChyby(chyba)
    const t = txt()
    oznamChybu(kod === 'plne' ? t.spolocne.neulozilo : kod === 'len_na_citanie' ? t.editor.lenNaCitanie : kod === 'offline' ? t.pripojenie.netrebaSiet : kod === 'bez_prava' ? t.spolocne.bezPrava : t.spolocne.nepodariloSa)
    if (kod === undefined || kod === 'ine' || kod === 'ulozisko_odpojene') poChybe()
    return undefined
  }
}

/** Môj priestor a rodina, v tomto poradí. */
export function zoradPriestory(priestory: readonly Priestor[] | undefined): readonly Priestor[] {
  return [...(priestory ?? [])].sort((a, b) => Number(a.info.hodnota().druh === 'rodina') - Number(b.info.hodnota().druh === 'rodina'))
}

export function najdiClena(clenovia: readonly Clen[] | undefined, id: string | undefined): Clen | undefined {
  return id === undefined ? undefined : clenovia?.find((c) => c.id === id)
}
