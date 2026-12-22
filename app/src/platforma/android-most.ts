// SPDX-License-Identifier: MPL-2.0
// Časť Androidu, ktorá nepotrebuje prehliadač: prevod údajov pre doplnok „obal“
// (src-tauri/gen/android/app/…/ObalPlugin.kt), úschova kľúčov a postup aktualizácie.

import type { Uschova } from '@poznamkovnik/jadro'
import type { VysledokUkonu } from './rozhranie'

/** Zavolá príkaz doplnku. */
export type Volaj = <T>(prikaz: string, argumenty?: Record<string, unknown>) => Promise<T>

/** Kód chyby z Kotlinu; nikdy neobsahuje údaje používateľa. */
export class ChybaObalu extends Error {
  constructor(readonly kod: string) {
    super(kod)
    this.name = 'ChybaObalu'
  }
}

/** Tauri odmieta objektom `{ message, code }` alebo textom. */
export function naChybu(chyba: unknown): ChybaObalu {
  if (chyba instanceof ChybaObalu) return chyba
  const kod = typeof chyba === 'object' && chyba !== null ? (chyba as { code?: unknown }).code : undefined
  return new ChybaObalu(typeof kod === 'string' ? kod : 'nejde')
}

export function naBase64(bajty: Uint8Array): string {
  let text = ''
  for (let i = 0; i < bajty.length; i += 0x8000) text += String.fromCharCode(...bajty.subarray(i, i + 0x8000))
  return btoa(text)
}

export function zBase64(text: string): Uint8Array {
  return Uint8Array.from(atob(text), (znak) => znak.charCodeAt(0))
}

/**
 * Kľúče zabalené kľúčom z Android Keystore (0003 §8). Nečitateľná úschova je vždy chyba, nikdy
 * `undefined`: to by jadro pochopilo ako čisté zariadenie a ponúklo nový účet.
 */
export function uschovaAndroid(volaj: Volaj): Uschova {
  return {
    async uloz(nazov, bajty) {
      await volaj('uschova_uloz', { nazov, bajty: naBase64(bajty) })
    },
    async nacitaj(nazov) {
      const { bajty } = await volaj<{ bajty?: string }>('uschova_nacitaj', { nazov })
      return bajty === undefined ? undefined : zBase64(bajty)
    },
    async zmaz(nazov) {
      await volaj('uschova_zmaz', { nazov })
    },
  }
}

/** Úkon systému, ktorý človek môže zrušiť. */
export async function ukon(praca: Promise<unknown>): Promise<VysledokUkonu> {
  try {
    await praca
    return 'hotovo'
  } catch (chyba) {
    return naChybu(chyba).kod === 'zrusene' ? 'zrusene' : 'nejde'
  }
}

export const DEN = 24 * 60 * 60 * 1000
/** Ako dlho po poslednom stlačení klávesu sa nová verzia neohlási. */
export const TICHO = 10_000

export interface Prostredie {
  readonly teraz: () => number
  /** Čas posledného písania. */
  readonly pisanie: () => number
  readonly pockaj: (ms: number) => Promise<void>
  /** Splní sa, keď sa človek vráti z nastavení systému do aplikácie. */
  readonly navrat: () => Promise<void>
}

/** Zistenie, stiahnutie a inštalácia novej verzie. Bez zavolania `prejdi` sa nič nestiahne. */
export class Aktualizacie {
  private naposledy = -Infinity
  private caka = false
  private bezi: Promise<void> | undefined
  private readonly prijemcovia = new Set<() => void>()

  constructor(
    private readonly volaj: Volaj,
    private readonly okolie: Prostredie,
  ) {}

  /** Najviac raz za deň; chyba (bez internetu, vydanie ešte nie je) ticho počká na ďalší pokus. */
  async skontroluj(): Promise<void> {
    if (this.caka || this.okolie.teraz() - this.naposledy < DEN) return
    this.naposledy = this.okolie.teraz()
    try {
      const { verzia } = await this.volaj<{ verzia?: string }>('aktualizacia_zisti')
      if (verzia === undefined) return
    } catch (chyba) {
      if (naChybu(chyba).kod === 'io') this.naposledy = -Infinity
      return
    }
    for (let zostava = this.zostavaTicha(); zostava > 0; zostava = this.zostavaTicha()) await this.okolie.pockaj(zostava)
    this.caka = true
    this.prijemcovia.forEach((f) => f())
  }

  private zostavaTicha(): number {
    return this.okolie.pisanie() + TICHO - this.okolie.teraz()
  }

  priNovej(volaj: () => void): () => void {
    this.prijemcovia.add(volaj)
    if (this.caka) volaj()
    return () => this.prijemcovia.delete(volaj)
  }

  /** Dvojité ťuknutie nespustí dve sťahovania. */
  prejdi(): Promise<void> {
    this.bezi ??= this.vykonaj().finally(() => (this.bezi = undefined))
    return this.bezi
  }

  private async vykonaj(): Promise<void> {
    try {
      const { povolenie } = await this.volaj<{ povolenie: boolean }>('aktualizacia_stiahni')
      if (!povolenie) {
        const navrat = this.okolie.navrat()
        await this.volaj('aktualizacia_povolenie')
        await navrat
      }
      await this.volaj('aktualizacia_nainstaluj')
    } catch (chyba) {
      throw naChybu(chyba)
    }
  }
}

/** Rozhodne o svetlých alebo tmavých ikonách v lištách podľa pozadia stránky. */
export function vzhladPozadia(r: number, g: number, b: number): { readonly tmavy: boolean; readonly farba: string } {
  const hex = (n: number) => n.toString(16).padStart(2, '0')
  return { tmavy: 0.299 * r + 0.587 * g + 0.114 * b < 128, farba: `#${hex(r)}${hex(g)}${hex(b)}` }
}
