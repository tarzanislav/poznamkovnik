// SPDX-License-Identifier: MPL-2.0
//
// Kedy a ako prejsť na novú verziu. Dve pravidlá vlastníka (docs/prevadzka/vydanie.md):
//  1. nikdy nestratiť dáta: najprv sa všetko uloží, a keď sa to nepodarí, ostáva stará verzia;
//  2. nikdy neprerušiť činnosť: samo len po dlhšom čase na pozadí (alebo pri štarte, main.ts) a len keď je pokoj
//     vo všetkých oknách. Inak ostáva nenápadná ponuka, ktorú človek použije, keď chce.

import type { NovaVerzia, ObalPlatformy } from '../platforma/rozhranie'

/** Odkedy je pobyt na pozadí „dlhší“. */
export const DLHO = 15 * 60_000
/** Najviac jeden samočinný prechod za tento čas; zlá verzia tak nikdy nespustí slučku obnovovania. */
export const ODSTUP = 60 * 60_000
/** Ponuka počká, kým človek dopíše. */
const SKUS_PONUKU = 5_000

const KLUC = 'poznamkovnik-aktualizacia'
type Pamat = Pick<Storage, 'getItem' | 'setItem'>

export function smieSamocinne(pamat: Pamat, teraz: number): boolean {
  try {
    const naposledy = Number(pamat.getItem(KLUC) ?? -Infinity)
    return !(Math.abs(teraz - naposledy) < ODSTUP)
  } catch {
    return false
  }
}
/** Zapíše sa pred prechodom. Keď sa zapísať nedá, samočinný prechod sa nesmie stať. */
export function zapisSamocinne(pamat: Pamat, teraz: number): boolean {
  try {
    pamat.setItem(KLUC, String(teraz))
    return !smieSamocinne(pamat, teraz)
  } catch {
    return false
  }
}

export interface OkolieAktualizacie {
  readonly platforma: Pick<ObalPlatformy, 'priNovejVerzii' | 'prejdiNaNovuVerziu' | 'priPozadi'>
  readonly teraz: () => number
  readonly pamat: Pamat
  readonly coRobi: () => string | undefined
  readonly smiePonuknut: () => boolean
  readonly coRobiaIneOkna: () => Promise<string | undefined>
  /** Kedy sa človek naposledy niečoho dotkol. */
  readonly dotyk: () => number
  /** Uloží rozpísané a počká, kým je všetko trvalo zapísané. `false` alebo chyba = ostáva stará verzia. */
  readonly uloz: () => Promise<boolean>
  /** Prechod sa nepodaril, človek pokračuje v starej verzii. */
  readonly ostalaStara: () => void
  readonly ulozMiesto: () => void
  readonly zahodMiesto: () => void
  /** Na zlomok sekundy medzi uložením a obnovením sa obrazovka prestane dať ovládať, aby sa nič nové nestratilo. */
  readonly zmraz: (ano: boolean) => void
  readonly ponukni: (nova: NovaVerzia) => void
}

export class Aktualizacia {
  #nova: NovaVerzia | undefined
  #odkedyVPozadi: number | undefined
  #casovac: ReturnType<typeof setTimeout> | undefined
  #casovacPonuky: ReturnType<typeof setTimeout> | undefined
  #prechadza = false
  readonly #zrus: (() => void)[]

  constructor(private readonly o: OkolieAktualizacie) {
    this.#zrus = [
      o.platforma.priNovejVerzii((nova) => {
        this.#nova = nova
        this.#ponukni()
        void this.#skusSama()
      }),
      o.platforma.priPozadi((vPozadi) => this.#pozadie(vPozadi)),
    ]
  }

  zatvor(): void {
    for (const f of this.#zrus) f()
    clearTimeout(this.#casovac)
    clearTimeout(this.#casovacPonuky)
  }

  #pozadie(vPozadi: boolean): void {
    clearTimeout(this.#casovac)
    if (vPozadi) {
      this.#odkedyVPozadi ??= this.o.teraz()
      // V telefóne časovač na pozadí nebeží; vtedy sa to stane pri návrate, skôr než sa človek niečoho dotkne.
      this.#casovac = setTimeout(() => void this.#skusSama(), DLHO + 1_000)
    } else {
      void this.#skusSama().finally(() => (this.#odkedyVPozadi = undefined))
    }
  }

  async #skusSama(): Promise<void> {
    const { o } = this
    const nova = this.#nova
    if (!nova?.sama || this.#prechadza) return
    if (this.#odkedyVPozadi === undefined || o.teraz() - this.#odkedyVPozadi < DLHO) return
    if (!smieSamocinne(o.pamat, o.teraz()) || o.coRobi()) return
    const dotyk = o.dotyk()
    if (await o.coRobiaIneOkna()) return
    // Kým sme sa pýtali ostatných okien, človek sa mohol vrátiť a začať.
    if (o.coRobi() || o.dotyk() !== dotyk) return
    if (!zapisSamocinne(o.pamat, o.teraz())) return
    // Neúspech nevadí: stará verzia beží ďalej a ponuka ostáva.
    await this.prejdi().catch(() => {})
  }

  /** Prechod na novú verziu, samočinný aj po ťuknutí na „Použiť“. Pri chybe ostáva všetko tak, ako bolo. */
  async prejdi(): Promise<void> {
    if (this.#prechadza) return
    this.#prechadza = true
    this.o.zmraz(true)
    try {
      if (!(await this.o.uloz())) throw new Error('Rozpísané sa neuložilo')
      this.o.ulozMiesto()
      await this.o.platforma.prejdiNaNovuVerziu()
    } catch (chyba) {
      this.o.zahodMiesto()
      this.o.ostalaStara()
      throw chyba
    } finally {
      this.o.zmraz(false)
      this.#prechadza = false
    }
  }

  #ponukni(): void {
    clearTimeout(this.#casovacPonuky)
    if (!this.#nova) return
    if (!this.o.smiePonuknut()) this.#casovacPonuky = setTimeout(() => this.#ponukni(), SKUS_PONUKU)
    else this.o.ponukni(this.#nova)
  }
}
