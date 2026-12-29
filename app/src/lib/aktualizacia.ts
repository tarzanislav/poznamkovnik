// SPDX-License-Identifier: MPL-2.0
//
// Kedy a ako prejsť na novú verziu. Dve pravidlá vlastníka (docs/prevadzka/vydanie.md):
//  1. nikdy nestratiť dáta: najprv sa všetko uloží, a keď sa to nepodarí, ostáva stará verzia;
//  2. nikdy neprerušiť činnosť: samo len po dlhšom čase na pozadí (alebo pri štarte, main.ts) a len keď je pokoj
//     vo všetkých oknách. Inak ostáva nenápadná ponuka, ktorú človek použije, keď chce.
// Obrazovka sa zmrazí len medzi uložením a samotným prechodom. Sťahovanie, nastavenia telefónu ani okno systému ju nedržia.

import type { NovaVerzia, ObalPlatformy } from '../platforma/rozhranie'

/** Odkedy je pobyt na pozadí „dlhší“. */
export const DLHO = 15 * 60_000
/** Najviac jeden samočinný prechod za tento čas; zlá verzia tak nikdy nespustí slučku obnovovania. */
export const ODSTUP = 60 * 60_000
/** Ponuka počká, kým človek dopíše. */
const SKUS_PONUKU = 5_000
/** Hotový súbor sa len overí; priebeh sa ukáže, až keď sa naozaj sťahuje. */
const UKAZ_PRIEBEH = 400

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
  readonly platforma: Pick<ObalPlatformy, 'priNovejVerzii' | 'pripravNovuVerziu' | 'prejdiNaNovuVerziu' | 'priPozadi'>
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
  /** Priebeh sťahovania, 0 až 1; `undefined` = už sa nesťahuje. */
  readonly stahuje: (podiel: number | undefined) => void
  /** Systém novú verziu nenainštaloval; príde až po tom, čo `prejdi` skončilo. */
  readonly nepodarilaSa: (chyba: unknown) => void
}

export class Aktualizacia {
  #nova: NovaVerzia | undefined
  #odkedyVPozadi: number | undefined
  #casovac: ReturnType<typeof setTimeout> | undefined
  #casovacPonuky: ReturnType<typeof setTimeout> | undefined
  #casovacOkna: ReturnType<typeof setInterval> | undefined
  #prechadza = false
  #vPozadi = false
  #zrusenie: AbortController | undefined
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
    clearInterval(this.#casovacOkna)
    this.zrusStahovanie()
  }

  #pozadie(vPozadi: boolean): void {
    this.#vPozadi = vPozadi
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
    await this.prejdi(true).catch(() => {})
  }

  /** Prechod na novú verziu, samočinný aj po ťuknutí na „Použiť“. Pri chybe ostáva všetko tak, ako bolo. */
  async prejdi(sama = false): Promise<void> {
    if (this.#prechadza) return
    this.#prechadza = true
    clearInterval(this.#casovacOkna)
    let ponukni = false
    try {
      if (this.o.platforma.pripravNovuVerziu && !(await this.#priprav(sama))) ponukni = true
      else await this.#odovzdaj()
    } finally {
      this.#prechadza = false
    }
    if (ponukni) this.#ponukni()
  }

  /** Človek sťahovanie zastavil. Čo sa stiahlo, ostáva na pokračovanie. */
  zrusStahovanie(): void {
    this.#zrusenie?.abort()
  }

  /** Stiahne novú verziu, kým človek pokračuje v práci. Vráti, či smie hneď pokračovať oknom systému. */
  async #priprav(sama: boolean): Promise<boolean> {
    const { o } = this
    const dotyk = o.dotyk()
    const zrusenie = (this.#zrusenie = new AbortController())
    let ukazane = false
    // Hlásenie o postupe vie prísť ešte po zrušení (odhlásenie v telefóne chvíľu trvá). Vrátilo by oznam, ktorý už nič neskryje.
    const ukaz = (podiel: number) => {
      if (this.#zrusenie !== zrusenie || zrusenie.signal.aborted) return
      ukazane = true
      o.stahuje(podiel)
    }
    const casovac = setTimeout(() => ukazane || ukaz(0), UKAZ_PRIEBEH)
    try {
      await o.platforma.pripravNovuVerziu!(ukaz, zrusenie.signal)
    } finally {
      clearTimeout(casovac)
      this.#zrusenie = undefined
      if (ukazane) o.stahuje(undefined)
    }
    this.#nova = { sama: this.#nova?.sama ?? false }
    // Kým sa sťahovalo, človek mohol začať písať, odísť alebo sa vrátiť. Do toho mu nič neskočí, len sa ponúkne.
    return o.dotyk() === dotyk && this.#vPozadi === sama
  }

  async #odovzdaj(): Promise<void> {
    const { o } = this
    let okno: { readonly vysledok: Promise<void> } | void
    o.zmraz(true)
    try {
      if (!(await o.uloz())) throw new Error('Rozpísané sa neuložilo')
      o.ulozMiesto()
      okno = await o.platforma.prejdiNaNovuVerziu()
    } catch (chyba) {
      o.zahodMiesto()
      o.ostalaStara()
      throw chyba
    } finally {
      o.zmraz(false)
    }
    if (okno) this.#cakajNaSystem(okno.vysledok)
  }

  /** Rozhoduje človek v okne systému. Kým nerozhodne, beží stará verzia ako zvyčajne. */
  #cakajNaSystem(vysledok: Promise<void>): void {
    const { o } = this
    o.zahodMiesto()
    o.ostalaStara()
    const dotyk = o.dotyk()
    const casovac = (this.#casovacOkna = setInterval(() => {
      // Dotkol sa aplikácie, takže okno systému už nie je navrchu a výsledok prísť nemusí. Ďalšie ťuknutie ho otvorí znova.
      if (o.dotyk() === dotyk) return
      clearInterval(casovac)
      this.#ponukni()
    }, SKUS_PONUKU))
    vysledok.then(
      () => clearInterval(casovac),
      (chyba) => {
        clearInterval(casovac)
        // Medzitým si človek mohol okno otvoriť znova; potom platí až to nové.
        if (this.#casovacOkna === casovac) o.nepodarilaSa(chyba)
      },
    )
  }

  #ponukni(): void {
    clearTimeout(this.#casovacPonuky)
    if (!this.#nova || this.#zrusenie) return
    if (!this.o.smiePonuknut()) this.#casovacPonuky = setTimeout(() => this.#ponukni(), SKUS_PONUKU)
    else this.o.ponukni(this.#nova)
  }
}
