// SPDX-License-Identifier: MPL-2.0
// Časť Androidu, ktorá nepotrebuje prehliadač: prevod údajov pre doplnok „obal“
// (src-tauri/gen/android/app/…/ObalPlugin.kt), úschova kľúčov a postup aktualizácie.

import type { Uschova } from '@poznamkovnik/jadro'
import type { NovaVerzia, VysledokKontroly, VysledokUkonu } from './rozhranie'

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

const HODINA = 60 * 60 * 1000
/** Ako často sa pýtame na novú verziu, aj v stále otvorenej aplikácii. */
export const KONTROLA = 6 * HODINA
/** Tú istú verziu ponúkneme znova najskôr po tomto čase, nie pri každom otvorení. */
export const PONUKA = 3 * 24 * HODINA
/** Okno systému sa po ťuknutí ukáže do pár sekúnd; dovtedy ďalšie ťuknutie nič nespustí. */
const OTVARA_SA = 3_000

export interface Prostredie {
  readonly teraz: () => number
  /** Splní sa, keď sa človek vráti z nastavení systému do aplikácie. */
  readonly navrat: () => Promise<void>
  /** Kedy sme naposledy ktorú verziu ponúkli (prežije zatvorenie aplikácie). */
  readonly pamat: Pick<Storage, 'getItem' | 'setItem'>
}

interface Zistene {
  readonly verzia?: string
  readonly velkost: number
  /** Celý overený súbor už je v telefóne. */
  readonly stiahnute: boolean
  /** Pripojenie, za ktoré sa môže platiť podľa objemu (mobilné dáta). */
  readonly merane: boolean
}

const KLUC_PONUKY = 'poznamkovnik-ponuka'

/**
 * Zistenie, stiahnutie a inštalácia novej verzie. Cez Wi-Fi sa stiahne potichu, cez mobilné dáta až po súhlase.
 * Okno systému otvorí len človek ťuknutím (`prejdi`); kedy mu ponuku ukázať, rozhodne lib/aktualizacia.ts.
 */
export class Aktualizacie {
  private naposledy = -Infinity
  private nova: NovaVerzia | undefined
  private bezi: Promise<void> | undefined
  private otvorene = -Infinity
  private readonly prijemcovia = new Set<(nova: NovaVerzia) => void>()

  constructor(
    private readonly volaj: Volaj,
    private readonly okolie: Prostredie,
  ) {}

  /** Tichá kontrola. Chyba (bez internetu, vydanie ešte nie je, zlý súbor) počká na ďalší pokus a nič neohlási. */
  async skontroluj(): Promise<void> {
    if (this.bezi || this.okolie.teraz() - this.naposledy < KONTROLA) return
    this.naposledy = this.okolie.teraz()
    try {
      const z = await this.volaj<Zistene>('aktualizacia_zisti')
      if (z.verzia === undefined) return void (this.nova = undefined)
      if (!z.stiahnute && !z.merane) await this.volaj('aktualizacia_stiahni')
      if (!this.smiePonuknut(z.verzia)) return
      this.ohlas(z.stiahnute || !z.merane ? {} : { stiahnut: z.velkost })
    } catch (chyba) {
      if (naChybu(chyba).kod === 'io') this.naposledy = -Infinity
    }
  }

  /** Človek sa pýta sám: bez ohľadu na odstupy a s pravdivou odpoveďou. */
  async skontrolujHned(): Promise<VysledokKontroly> {
    try {
      const z = await this.volaj<Zistene>('aktualizacia_zisti')
      if (z.verzia === undefined) return { stav: 'najnovsia' }
      return { stav: 'pripravena', ...(z.stiahnute || !z.merane ? {} : { stiahnut: z.velkost }) }
    } catch (chyba) {
      const { kod } = naChybu(chyba)
      // Kým nie je žiadne vydanie pre Android, novšia verzia neexistuje.
      return { stav: kod === 'nenajdene' ? 'najnovsia' : kod === 'io' ? 'bez_internetu' : 'nezistene' }
    }
  }

  private smiePonuknut(verzia: string): boolean {
    const teraz = this.okolie.teraz()
    try {
      const p = JSON.parse(this.okolie.pamat.getItem(KLUC_PONUKY) ?? 'null') as { verzia?: string; cas?: number } | null
      if (p?.verzia === verzia && Math.abs(teraz - (p.cas ?? 0)) < PONUKA) return false
      this.okolie.pamat.setItem(KLUC_PONUKY, JSON.stringify({ verzia, cas: teraz }))
    } catch {
      // Bez pamäti sa ponúkne raz za spustenie.
      return this.nova === undefined
    }
    return true
  }

  private ohlas(nova: { stiahnut?: number }): void {
    this.nova = { sama: false, ...nova }
    for (const f of this.prijemcovia) f(this.nova)
  }

  priNovej(volaj: (nova: NovaVerzia) => void): () => void {
    this.prijemcovia.add(volaj)
    if (this.nova) volaj(this.nova)
    return () => this.prijemcovia.delete(volaj)
  }

  /** Dvojité ťuknutie nespustí dve sťahovania ani dve okná systému. */
  prejdi(): Promise<void> {
    // Keď sa okno systému stratilo (človek odišiel domov), výsledok nemusí prísť; ďalšie ťuknutie ho otvorí znova.
    if (this.bezi && this.okolie.teraz() - this.otvorene > OTVARA_SA) this.bezi = undefined
    this.bezi ??= this.vykonaj()
    const toto = this.bezi
    return toto.finally(() => {
      if (this.bezi === toto) this.bezi = undefined
    })
  }

  private async vykonaj(): Promise<void> {
    this.otvorene = Infinity
    try {
      const { povolenie } = await this.volaj<{ povolenie: boolean }>('aktualizacia_stiahni')
      if (!povolenie) {
        const navrat = this.okolie.navrat()
        await this.volaj('aktualizacia_povolenie')
        await navrat
      }
      this.otvorene = this.okolie.teraz()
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
