// SPDX-License-Identifier: MPL-2.0
//
// Nová verzia webovej aplikácie: zistenie, stiahnutie a prevzatie cez pomocný skript (zostavenie/sw.js).
//
// iPhone (Safari 16.4 a novšie): skript sa kontroluje pri otvorení aplikácie a pri `update()`. Aplikácia na ploche
// sa pri návrate z pozadia zvyčajne neotvára odznova, preto sa pýtame aj pri návrate a po čase. Čakajúca verzia
// by sa sama prevzala až po úplnom zatvorení, preto ju prevezmeme sami, keď je pokoj.

import type { VysledokKontroly } from './rozhranie'

/** Ako často sa pozrieť v aplikácii, ktorá ostáva otvorená (tablet v kuchyni). */
export const PRAVIDELNE = 4 * 60 * 60_000
/** Pri návrate do aplikácie najviac raz za tento čas. */
export const PRI_NAVRATE = 15 * 60_000
/** Prevzatie trvá asi sekundu; keď sa dovtedy neohlási, ostáva stará verzia. */
const PREVZATIE = 5_000
/** Pri štarte človek zatiaľ nič nevidí. Verzia, ktorá sa nestihne prevziať, sa mu len ponúkne, alebo príde pri ďalšom otvorení. */
const PREVZATIE_PRI_STARTE = 3_000
const STAHOVANIE = 120_000

const pockaj = (ms: number) => new Promise<undefined>((h) => setTimeout(h, ms))

/**
 * Čaká nová verzia popri bežiacej? Na `navigator.serviceWorker.controller` sa spoľahnúť nedá: vo WebKite je pri úplne
 * prvej inštalácii niekedy nastavený skôr, než sa skript spustí, a nový človek by hneď videl „Je tu nová verzia“.
 */
export const cakaNovaVerzia = (r: Pick<ServiceWorkerRegistration, 'waiting' | 'active'> | undefined): boolean => !!r?.waiting && !!r.active

export interface StavSkriptu {
  /** Predošlá verzia je uložená a dá sa na ňu vrátiť. */
  readonly predosla: boolean
  /** Práve beží predošlá verzia, lebo sa na ňu človek vrátil. */
  readonly vratena: boolean
}

export class WebVerzia {
  #registracia: ServiceWorkerRegistration | undefined
  #caka = false
  #naposledy = -Infinity
  readonly #prijemcovia = new Set<() => void>()

  constructor(
    private readonly kontajner: ServiceWorkerContainer,
    private readonly okolie: { readonly obnov: () => void; readonly teraz: () => number; readonly dostupny: () => Promise<boolean> },
  ) {}

  async spusti(): Promise<void> {
    const r = await this.kontajner.register('/sw.js', { scope: '/', updateViaCache: 'none' })
    this.#registracia = r
    this.#naposledy = this.okolie.teraz()
    if (cakaNovaVerzia(r)) this.#ohlas()
    r.addEventListener('updatefound', () => {
      const novy = r.installing
      novy?.addEventListener('statechange', () => novy.state === 'installed' && cakaNovaVerzia(r) && this.#ohlas())
    })
    // Iné okno už novú verziu prevzalo; tu ešte beží stará a stačí ju obnoviť.
    const mal = this.kontajner.controller
    this.kontajner.addEventListener('controllerchange', () => mal && this.#ohlas())
  }

  #ohlas(): void {
    this.#caka = true
    this.#prijemcovia.forEach((f) => f())
  }

  priNovej(volaj: () => void): () => void {
    this.#prijemcovia.add(volaj)
    if (this.#caka) volaj()
    return () => this.#prijemcovia.delete(volaj)
  }

  /** Tichá kontrola na pozadí; chyba len počká na ďalšiu príležitosť. */
  async pozriSa(odstup: number): Promise<void> {
    if (!this.#registracia || this.okolie.teraz() - this.#naposledy < odstup) return
    this.#naposledy = this.okolie.teraz()
    await this.#registracia.update().catch(() => (this.#naposledy = -Infinity))
  }

  /** Človek sa pýta sám; odpoveď musí byť pravda, preto sa čaká aj na dokončenie sťahovania. */
  async skontroluj(): Promise<VysledokKontroly['stav']> {
    const r = this.#registracia ?? (await this.kontajner.getRegistration().catch(() => undefined))
    if (this.#caka || cakaNovaVerzia(r)) return 'pripravena'
    if (!r) return (await this.okolie.dostupny()) ? 'nezistene' : 'bez_internetu'
    try {
      await r.update()
      this.#naposledy = this.okolie.teraz()
    } catch {
      return (await this.okolie.dostupny()) ? 'nezistene' : 'bez_internetu'
    }
    const novy = r.installing
    if (novy) {
      const stav = await Promise.race([
        new Promise<string>((h) => novy.addEventListener('statechange', () => h(novy.state))),
        pockaj(STAHOVANIE),
      ])
      if (stav !== 'installed') return (await this.okolie.dostupny()) ? 'nezistene' : 'bez_internetu'
      return cakaNovaVerzia(r) ? 'pripravena' : 'najnovsia'
    }
    // Kto sa vrátil na predošlú verziu, môže novú skúsiť znova.
    return cakaNovaVerzia(r) || (await this.stav()).vratena ? 'pripravena' : 'najnovsia'
  }

  /** Prevezme čakajúcu verziu a obnoví stránku. Keď sa to nepodarí, stránka sa už sama neobnoví. */
  async prejdi(najviac = PREVZATIE): Promise<void> {
    const r = this.#registracia ?? (await this.kontajner.getRegistration())
    const cakajuci = r?.waiting
    if (!cakajuci) {
      // Novú verziu už prevzalo iné okno, alebo sa človek vracia z predošlej.
      if ((await this.stav()).vratena) await this.#sprava('prevezmi')
      return this.okolie.obnov()
    }
    await new Promise<void>((hotovo, zle) => {
      const koniec = (uspech: boolean) => {
        clearTimeout(casovac)
        this.kontajner.removeEventListener('controllerchange', prevzata)
        if (!uspech) return zle(new Error('Nová verzia sa neprevzala'))
        this.okolie.obnov()
        hotovo()
      }
      const prevzata = () => koniec(true)
      // Obnoví sa až vtedy, keď novú verziu naozaj riadi nový skript.
      this.kontajner.addEventListener('controllerchange', prevzata)
      const casovac = setTimeout(() => koniec(r.active === cakajuci), najviac)
      cakajuci.postMessage('prevezmi')
    })
  }

  /** Pri štarte, ešte pred prvým vykreslením. `smie` rozhodne až vtedy, keď je čo prevziať. */
  async dokonciPriStarte(smie: () => Promise<boolean>): Promise<void> {
    const r = await this.kontajner.getRegistration()
    if (!r || !cakaNovaVerzia(r) || !(await smie())) return
    this.#registracia = r
    await this.prejdi(PREVZATIE_PRI_STARTE)
    // Stránka sa práve obnovuje; kým sa tak nestane, nemá zmysel nič kresliť.
    await pockaj(PREVZATIE)
  }

  async #sprava(co: string): Promise<unknown> {
    const skript = this.kontajner.controller
    if (!skript) return undefined
    const { port1, port2 } = new MessageChannel()
    const odpoved = new Promise((h) => (port1.onmessage = ({ data }) => h(data)))
    skript.postMessage(co, [port2])
    return Promise.race([odpoved, pockaj(2_000)])
  }

  async stav(): Promise<StavSkriptu> {
    return ((await this.#sprava('stav')) as StavSkriptu | undefined) ?? { predosla: false, vratena: false }
  }

  /** Záchrana, keď nová verzia nefunguje: ďalej sa podáva predošlá, kým nevyjde ďalšia. */
  async vratPredoslu(): Promise<boolean> {
    if ((await this.#sprava('vrat')) !== true) return false
    this.okolie.obnov()
    return true
  }
}
