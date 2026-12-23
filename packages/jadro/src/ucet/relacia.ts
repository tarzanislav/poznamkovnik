// SPDX-License-Identifier: MPL-2.0
//
// Jedno párovanie dvoch zariadení cez schránku (0003 §5.2). Poradie správ:
//
//   snímajúci  → ukazujúci   záväzok, čerstvý kľúč, rola, predstavenie
//   ukazujúci  → snímajúci   r_u, čerstvý kľúč, rola, predstavenie
//   snímajúci  → ukazujúci   r_s
//   (obe strany majú kontrolné kódy; ďalej sa šifruje kľúčom z čerstvých kľúčov, nie z QR kódu)
//   človek opíše prvých 6 číslic z prijímajúceho do odovzdávajúceho, potom druhých 6 naopak
//   prijímajúci → odovzdávajúci   súhlas – až po OPÍSANÍ kódu človekom
//   odovzdávajúci → prijímajúci   zapečatené tajomstvá – až po OPÍSANÍ kódu človekom A súhlase
//   prijímajúci → odovzdávajúci   hotovo
//
// Čokoľvek iné (iné poradie, iná rola, neotvorená správa) párovanie skončí a nič sa neodovzdá.
// Kód overuje aj prijímajúci: kto odfotil QR kód a ovláda server, by ho inak pripojil k vlastnému účtu.
// Číslice overujú prvé správy a v nich čerstvé kľúče, preto platia aj pre každú správu po nich.

import { type Bajty, CASY, cestaSchranky, naB64, SCHRANKA_RAMEC, SCHRANKA_ZATVORENIE, zB64 } from '@poznamkovnik/protokol'
import { Chyba } from '../chyby'
import { textAleboNic } from '../dokumenty/polia'
import type { Prostredie } from '../prostredie'
import type { KodChyby, Parovanie, StavParovania } from '../rozhranie'
import { cerstvyPar, KanalParovania, type KontrolneKody, kodujQr, kontrolneKody, type ObsahQr, odtlacokUvodu, sediZavazok, type StranaQr, zavazok } from '../sifrovanie/parovanie'
import { nahodne, rovnakeTajne } from '../sifrovanie/primitiva'
import type { Soket } from '../siet/spojenie'
import { Hodnota } from '../sledovane'

export type RolaParovania = 'odovzdava' | 'prijima'
export type Sprava = Record<string, unknown>
type VolbyPotvrdenia = NonNullable<Parameters<Parovanie['potvrd']>[0]>
type Potvrdenie = Omit<Extract<StavParovania, { krok: 'caka_na_potvrdenie' }>, 'krok' | 'kontrolnyKod'>

const NAJVIAC_POKUSOV = 3

export interface UlohyParovania {
  /** Čím sa táto strana predstaví. */
  readonly predstavenie: Sprava
  /** Overí predstavenie druhej strany a povie, čo má vidieť používateľ. Chyba párovanie skončí. */
  posud(druha: Sprava): Potvrdenie
  /** Odovzdávajúca strana: vykoná zmenu a vráti zapečatené tajomstvá. */
  odovzdaj?(volby: VolbyPotvrdenia): Promise<Bajty>
  /** Prijímajúca strana: overí, uloží a začne používať, čo dostala. */
  prijmi?(zapecatene: Bajty, volby: { readonly zlucit: boolean }): Promise<void>
}

export class RelaciaParovania implements Parovanie {
  readonly qr: string | undefined
  readonly plati_do: number
  readonly #stav = new Hodnota<StavParovania>({ krok: 'caka_na_druhu_stranu' }, true)
  readonly #kanal: KanalParovania
  readonly #soket: Soket
  readonly #skoncene: (chyba: Chyba | undefined) => void
  readonly #vyprsanie: ReturnType<typeof setTimeout>
  #koniec = false
  #spracuva: Promise<void> = Promise.resolve()

  readonly #moje = nahodne(32)
  readonly #cerstvy = cerstvyPar()
  #cerstvyDruhej: Bajty | undefined
  #zavazokDruhej: Bajty | undefined
  #prvaSnima: Bajty | undefined
  #prvaUkazuje: Bajty | undefined
  #cislaDruhej: Bajty | undefined
  #kody: KontrolneKody | undefined
  #potvrdenie: Potvrdenie | undefined
  #pokusy = 0
  #volby: VolbyPotvrdenia | undefined
  #suhlas = false
  #odovzdane = false

  constructor(
    readonly p: Prostredie,
    readonly obsah: ObsahQr,
    readonly strana: StranaQr,
    readonly rola: RolaParovania,
    readonly ulohy: UlohyParovania,
    skoncene: (chyba: Chyba | undefined) => void,
  ) {
    this.qr = strana === 'ukazuje' ? kodujQr(obsah) : undefined
    this.plati_do = p.teraz() + CASY.schranka
    this.#skoncene = skoncene
    this.#kanal = new KanalParovania(obsah, strana)
    // Platnosť stráži aj toto zariadenie, nielen server (0003 §5.2).
    this.#vyprsanie = setTimeout(() => this.#zlyhaj('vyprsane'), CASY.schranka)
    this.#soket = p.otvorSoket(p.server.replace(/^http/u, 'ws') + cestaSchranky(obsah.schranka))
    this.#soket.binaryType = 'arraybuffer'
    this.#soket.onmessage = (e) => {
      const { data } = e
      this.#spracuva = this.#spracuva
        .then(() => (this.#koniec ? undefined : this.#prisla(data)))
        .catch((chyba: unknown) => this.#zlyhaj(chyba instanceof Chyba ? chyba.kod : 'neplatne'))
    }
    this.#soket.onclose = (e) => {
      if (e.code === SCHRANKA_ZATVORENIE.vyprsala) this.#zlyhaj('vyprsane')
      else if (e.code === SCHRANKA_ZATVORENIE.obsadena || e.code === SCHRANKA_ZATVORENIE.nespravne) this.#zlyhaj('neplatne')
      else this.#zlyhaj('offline')
    }
    this.#soket.onerror = () => {}
  }

  get stav(): Hodnota<StavParovania> {
    return this.#stav
  }

  #posli(m: Sprava): Bajty {
    const ramec = this.#kanal.zasifruj(m)
    this.#soket.send(ramec)
    return ramec
  }

  async #prisla(data: unknown): Promise<void> {
    if (typeof data === 'string') {
      if (data === SCHRANKA_RAMEC.pripojena && this.strana === 'snima' && this.#prvaSnima === undefined) {
        this.#prvaSnima = this.#posli({ typ: 'zavazok', zavazok: naB64(zavazok(this.#moje)), kx: naB64(this.#cerstvy.verejny), rola: this.rola, ...this.ulohy.predstavenie })
      }
      if (data === SCHRANKA_RAMEC.odisla) throw new Chyba('zrusene', 'druhá strana odišla')
      return
    }
    // Ukazujúca strana po čase platnosti nič neprijme, ani keď ju server nechá pripojenú.
    if (this.p.teraz() >= this.plati_do) throw new Chyba('vyprsane')
    const ramec = Uint8Array.from(data instanceof Uint8Array ? data : new Uint8Array(data as ArrayBuffer))
    const m = this.#kanal.otvor(ramec)
    if (m['typ'] === 'zrusene') throw new Chyba('zrusene')
    if (this.#kody === undefined) this.#uvod(m, ramec)
    else await this.#poKode(m)
  }

  /** Úvod: predstavenie so záväzkom a čerstvým kľúčom, potom odhalenie. */
  #uvod(m: Sprava, ramec: Bajty): void {
    if (this.strana === 'ukazuje') {
      if (this.#prvaSnima === undefined) {
        if (m['typ'] !== 'zavazok') throw new Chyba('neplatne')
        this.#zavazokDruhej = zB64(String(m['zavazok']), 32)
        this.#prvaSnima = ramec
        this.#posudDruhu(m)
        this.#prvaUkazuje = this.#posli({ typ: 'cislo', cislo: naB64(this.#moje), kx: naB64(this.#cerstvy.verejny), rola: this.rola, ...this.ulohy.predstavenie })
        return
      }
      if (m['typ'] !== 'odhalenie') throw new Chyba('neplatne')
      const rs = zB64(String(m['cislo']), 32)
      // Bez záväzku by si druhá strana mohla vybrať číslo podľa môjho a trafiť kontrolný kód (P2).
      if (!sediZavazok(rs, this.#zavazokDruhej!)) throw new Chyba('neplatne')
      this.#cislaDruhej = rs
    } else {
      if (this.#prvaSnima === undefined || m['typ'] !== 'cislo') throw new Chyba('neplatne')
      this.#cislaDruhej = zB64(String(m['cislo']), 32)
      this.#prvaUkazuje = ramec
      this.#posudDruhu(m)
      this.#posli({ typ: 'odhalenie', cislo: naB64(this.#moje) })
    }
    const [rs, ru] = this.strana === 'snima' ? [this.#moje, this.#cislaDruhej] : [this.#cislaDruhej, this.#moje]
    const uvod = odtlacokUvodu(this.#prvaSnima!, this.#prvaUkazuje!, rs, ru)
    this.#kanal.poUvode(this.#cerstvy, this.#cerstvyDruhej!, uvod)
    this.#kody = kontrolneKody(this.obsah.t, uvod)
    this.#cakajNaPotvrdenie()
  }

  #posudDruhu(m: Sprava): void {
    this.#cerstvyDruhej = zB64(String(m['kx']), 32)
    // Rolu určuje obrazovka každej strany; rovnaké roly znamenajú, že jeden z ľudí robí niečo iné.
    if (m['rola'] !== (this.rola === 'odovzdava' ? 'prijima' : 'odovzdava')) throw new Chyba('neplatne')
    this.#potvrdenie = this.ulohy.posud(m)
  }

  #cakajNaPotvrdenie(): void {
    // Odovzdávajúca strana svoje číslice ukáže, až keď opísaním overí druhú; inak by človek nevedel, čo skôr.
    this.#stav.nastav({
      krok: 'caka_na_potvrdenie',
      ...this.#potvrdenie!,
      ...(this.rola === 'prijima' ? { kontrolnyKod: this.#kody!.prijimajuca } : {}),
    })
  }

  async potvrd(volby: VolbyPotvrdenia = {}): Promise<void> {
    const s = this.#stav.nahliadni()
    if (this.#koniec || s.krok !== 'caka_na_potvrdenie' || this.#kody === undefined) throw new Chyba('neplatne')
    const spravny = this.rola === 'odovzdava' ? this.#kody.prijimajuca : this.#kody.odovzdavajuca
    if (!rovnakyKod(volby.kod, spravny)) {
      if (volby.kod !== undefined && ++this.#pokusy >= NAJVIAC_POKUSOV) this.#zlyhaj('neplatne')
      throw new Chyba('neplatne', 'Kód nesedí')
    }
    this.#volby = volby
    if (this.rola === 'prijima') {
      this.#stav.nastav({ krok: 'prenasa_sa' })
      this.#posli({ typ: 'suhlas' })
    } else {
      this.#stav.nastav({ krok: 'caka_na_opisanie', popis: s.popis, kontrolnyKod: this.#kody.odovzdavajuca })
      await this.#skusOdovzdat()
    }
  }

  async #poKode(m: Sprava): Promise<void> {
    if (this.rola === 'odovzdava') {
      if (m['typ'] === 'suhlas' && !this.#suhlas) {
        this.#suhlas = true
        await this.#skusOdovzdat()
      } else if (m['typ'] === 'hotovo' && this.#odovzdane) {
        this.#dokonci()
      } else {
        throw new Chyba('neplatne')
      }
      return
    }
    const zapecatene = textAleboNic(m['zapecatene'])
    // Tajomstvá prijmeme, až keď ich používateľ na tejto strane potvrdil.
    if (m['typ'] !== 'tajomstva' || zapecatene === undefined || this.#volby === undefined || this.#odovzdane) throw new Chyba('neplatne')
    this.#odovzdane = true
    const zlucit = this.#potvrdenie?.zluciDoterajsiUcet === true && this.#volby.bezZlucenia !== true
    await this.ulohy.prijmi!(zB64(zapecatene), { zlucit })
    if (this.#koniec) return
    this.#posli({ typ: 'hotovo' })
    this.#dokonci()
  }

  /** Odovzdá, len ak používateľ opísal kód a druhá strana súhlasila. */
  async #skusOdovzdat(): Promise<void> {
    if (this.#volby === undefined || !this.#suhlas || this.#odovzdane) return
    this.#odovzdane = true
    this.#stav.nastav({ krok: 'prenasa_sa' })
    let zapecatene: Bajty
    try {
      zapecatene = await this.ulohy.odovzdaj!(this.#volby)
    } catch (e) {
      this.#zlyhaj(e instanceof Chyba ? e.kod : 'ine')
      throw e
    }
    if (!this.#koniec) this.#posli({ typ: 'tajomstva', zapecatene: naB64(zapecatene) })
  }

  async zrus(): Promise<void> {
    if (this.#koniec) return
    try {
      // Kým ukazujúca strana čaká na odhalenie, nevie, ktorým kľúčom druhá strana práve číta; zrušenie jej
      // vtedy oznámi server tým, že sa táto strana odpojila.
      const medzi = this.strana === 'ukazuje' && this.#kody === undefined
      if (this.#prvaSnima !== undefined && !medzi) this.#posli({ typ: 'zrusene' })
    } catch {
      // spojenie už nie je
    }
    this.#zlyhaj('zrusene')
  }

  #dokonci(): void {
    this.#uzavri()
    this.#stav.nastav({ krok: 'hotovo' })
    this.#skoncene(undefined)
  }

  #zlyhaj(kod: KodChyby): void {
    if (this.#koniec) return
    this.#uzavri()
    this.#stav.nastav({ krok: 'zlyhalo', kod })
    this.#skoncene(new Chyba(kod, 'párovanie zlyhalo'))
  }

  #uzavri(): void {
    this.#koniec = true
    clearTimeout(this.#vyprsanie)
    // Krátky odklad, aby posledná správa odišla skôr, než sa spojenie zavrie.
    setTimeout(() => {
      try {
        this.#soket.close(1000)
      } catch {
        // už zatvorené
      }
    }, 250)
  }
}

function rovnakyKod(zadany: string | undefined, spravny: string): boolean {
  if (zadany === undefined) return false
  const k = new TextEncoder()
  return rovnakeTajne(k.encode(zadany.replace(/\D/gu, '')), k.encode(spravny))
}

