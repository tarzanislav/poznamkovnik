// SPDX-License-Identifier: MPL-2.0
//
// Zvonček zariadenia na serveri: čo majú spoločné zvonček nákupu (0019, `zvoncek.ts`) a pridelenej pripomienky
// (0022, `zvoncek-pridelenych.ts`):
//   1. balík s pevnou vetou a lístky na mesiac dopredu, ktoré si zariadenie na serveri drží samo pre seba,
//   2. „zazvoň“ ostatným po tom, čo server potvrdil, čo tento človek urobil,
//   3. „videné“, keď sa človek na nové pozrel.
// Každý druh má vlastné správy a vlastný stav; navzájom o sebe nevedia.

import { DEN, HODINA, naHex, type SpravaKlienta, type SpravaZvoncekMam, textNaBajty, zB64, ZVONCEK } from '@poznamkovnik/protokol'
import { objekt } from '../dokumenty/hodnoty'
import type { Cas, Id, IdClena, NastaveniaUctu, Sledovane, TextUpozornenia, TextyUpozorneni, VolbaNakupu } from '../rozhranie'
import { hmac } from '../sifrovanie/primitiva'
import type { Odber } from '../ucet/dokument'
import { Rad } from '../zamok'
import { podpisovacListkov, zasifrujUpozornenie } from './balik'
import { obsahZvonceka } from './obsah'
import { oknaTicha } from './ticho'

/** Lístky sa doplnia, keď ich ostáva na menej dní; kto aplikáciu otvorí raz za dva týždne, o zvonenie nepríde. */
const DOPLN_POD = 20 * DEN
/** Hodiny zariadenia smú ísť o chvíľu napred. */
const SKOR = 5 * 60_000
const ODPOVED = 30_000
const PO_ODMIETNUTI = HODINA
/** „Videné“ odíde toľko po poslednom pohľade a najneskôr toľko po prvom. */
export const [VIDENE_PO, VIDENE_NAJNESKOR] = [3_000, 10_000]
const NIC = { podpis: '0'.repeat(16), adresa: null, kluc: null, opakovat: false, okna: [], upozornenia: [] } as const
/** Podpis zvončeka: odtlačok všetkého, od čoho závisí, a deň, keď vznikol. */
const DLZKA_ODTLACKU = 12

export type SpravaZvonceka = Extract<SpravaKlienta, { typ: 'zvoncek' | 'zazvon' | 'videne' | 'zvoncek_pripomienky' | 'pridelene' | 'pridelene_videne' }>

export interface OkolieZvonceka {
  /** Hodiny servera, kým ich zariadenie pozná. */
  teraz(): Cas
  /** Spoločné zariadenie rodiny nepatrí nikomu: nič mu nezvoní a nič preň nie je nové. */
  readonly spolocne: boolean
  readonly kluc: Uint8Array
  ja(): IdClena
  /** Odber tohto zariadenia; `null` = človek upozornenia zapnuté nemá, `undefined` = ešte sa to nevie. */
  odber(): Odber | null | undefined
  /** Služba odber s touto adresou odmietla. */
  odberNeplati(adresa: string): void
  texty(jazyk: string): Promise<TextyUpozorneni> | undefined
  readonly volba: Sledovane<VolbaNakupu>
  nastavenia(): Pick<NastaveniaUctu, 'tiche_hodiny' | 'skryt_text_upozorneni' | 'moduly'>
  /** Rodina je dočítaná: čo v nej je, je naozaj všetko. */
  docitana(): boolean
  /** Server má z dokumentu rodiny všetko, čo je v ňom napísané na tomto zariadení. */
  odoslany(dok: Id): boolean
  /** `false`, keď spojenie s rodinou nie je. */
  posli(s: SpravaZvonceka): boolean
  nacitaj(): Promise<unknown>
  uloz(stav: unknown): Promise<void>
}

/** Čím sa druhy líšia. */
export interface DruhZvonceka {
  readonly zvoncek: 'zvoncek' | 'zvoncek_pripomienky'
  readonly videne: 'videne' | 'pridelene_videne'
  /** Modul v nastaveniach účtu; kto si ho vypol, v aplikácii by nemal ako zvonenie zastaviť. */
  readonly modul: string
  /** Kľúč upozornenia v balíku a cesta, ktorú otvorí ťuknutie. */
  readonly kluc: string
  readonly kam: string
  /** Prvá vec v odtlačku; druhy sa tým nikdy nezhodnú. Pri nákupe nemenné: zvonček by každé zariadenie nahralo znova. */
  readonly znacka: number | string
  text(t: TextyUpozorneni, skryty: boolean): TextUpozornenia
}

/** Čo si zariadenie pamätá len u seba. */
export interface UlozenyZvoncek {
  /** Adresa odberu, s ktorou bol zvonček naposledy odoslaný. */
  readonly adresa: string
}

export abstract class ZvoncekNaServeri<O extends OkolieZvonceka, U extends UlozenyZvoncek> {
  protected readonly nacitanie: Promise<void>
  readonly #rad = new Rad()
  /** Čo má server; `undefined`, kým to na tomto spojení nepovedal, a navždy pri tom, ktorý zvonček nepozná. */
  protected server: SpravaZvoncekMam | undefined
  protected pripojene = false
  protected zatvorene = false
  #vLete = 0
  #pauzaDo = 0
  #casovac: ReturnType<typeof setTimeout> | undefined

  constructor(readonly o: O, readonly druh: DruhZvonceka, protected u: U) {
    // Čo sa medzitým urobilo, má prednosť pred uloženým; spojí to `precitaj`.
    this.nacitanie = o.nacitaj().catch(() => undefined).then((x) => void (this.u = this.precitaj(objekt(x))))
    if (!o.spolocne) o.volba.subscribe(() => this.prehodnot())
  }

  /** Uložený stav spojený s tým, čo sa stalo, kým sa čítal. */
  protected abstract precitaj(x: Readonly<Record<string, unknown>>): U
  /** Pošle ostatným „zazvoň“ za to, čo už server má. */
  protected abstract zazvon(): void

  protected zapamataj(zmena: Partial<U>): void {
    this.u = { ...this.u, ...zmena }
    void this.nacitanie.then(() => this.o.uloz(this.u)).catch(() => {})
  }

  /** Účet z tohto zariadenia odchádza: server má zvonček zabudnúť hneď, nie až keď odber odmietne služba. */
  odhlas(): void {
    if (this.server !== undefined && this.server.podpis !== null) this.o.posli({ typ: this.druh.zvoncek, ...NIC })
    this.zatvor()
  }

  zatvor(): void {
    this.zatvorene = true
    clearTimeout(this.#casovac)
    clearTimeout(this.#videneCasovac)
  }

  // ───────── Videné ─────────

  /** Odkedy čaká, že sa človek pozrel. */
  #videneOd: Cas | undefined
  #videneCasovac: ReturnType<typeof setTimeout> | undefined
  zbadane(): void {
    if (this.o.spolocne || this.zatvorene) return
    // Vec príde skôr, než sa ten, kto ju pridal, dozvie, že ju server má, a zazvoní. „Videné“ preto musí chvíľu počkať, inak
    // by nemalo čo zrušiť. Pri prezeraní zoznamu tak stačí jedno; server so zvonením čaká minútu.
    const cas = this.o.teraz()
    this.#videneOd ??= cas
    clearTimeout(this.#videneCasovac)
    this.#videneCasovac = setTimeout(() => this.#skusVidene(), Math.max(0, Math.min(VIDENE_PO, this.#videneOd + VIDENE_NAJNESKOR - cas)))
  }
  #skusVidene(): void {
    clearTimeout(this.#videneCasovac)
    this.#videneCasovac = undefined
    if (this.#videneOd === undefined || this.server === undefined || !this.o.posli({ typ: this.druh.videne })) return
    this.#videneOd = undefined
  }

  // ───────── Spojenie ─────────

  /** Stav spojenia s rodinou alebo toho, čo je v nej odoslané, sa mohol zmeniť. */
  spojenie(pripojene: boolean): void {
    if (this.pripojene && !pripojene) {
      this.server = undefined
      this.#vLete = 0
    }
    this.pripojene = pripojene
    this.prehodnot()
  }

  mam(m: SpravaZvoncekMam): void {
    this.server = m
    this.pripojene = true
    this.#vLete = 0
    // Čo sa nepodarilo povedať bez spojenia. Keď časovač beží, povie to on.
    if (this.#videneCasovac === undefined) this.#skusVidene()
    this.prehodnot()
  }

  chyba(kod: string, skusPo: Cas | undefined): void {
    this.#vLete = 0
    this.#pauzaDo = (kod === 'preplnene' || kod === 'pomalsie' ? skusPo : undefined) ?? this.o.teraz() + PO_ODMIETNUTI
    this.prehodnot()
  }

  prehodnot(): void {
    if (this.zatvorene) return
    clearTimeout(this.#casovac)
    this.#casovac = setTimeout(() => void this.#posud().catch(() => {}), 50)
  }
  /** Aplikácia odchádza: čo sa urobilo, už server má; zazvoniť treba hneď a povedať aj, že sa človek pozrel. */
  predPozadim(): Promise<void> {
    this.#skusVidene()
    return this.#posud().catch(() => {})
  }

  async #posud(): Promise<void> {
    await this.nacitanie
    if (this.zatvorene) return
    this.zazvon()
    await this.#rad.spusti(() => this.#zosulad())
  }

  // ───────── Zvonček tohto zariadenia ─────────

  async #zosulad(): Promise<void> {
    const { server, druh } = this
    const cas = this.o.teraz()
    if (server === undefined || this.o.spolocne || this.#pauzaDo > cas || this.#vLete > cas) return
    const odber = this.o.odber()
    if (odber === undefined) return
    const volba = await this.o.volba.pripravene()
    const vypnute = volba === 'nie' || this.o.nastavenia().moduly[druh.modul] === false
    const okna = odber === null || vypnute ? [] : this.#okna(cas, odber.pasmo)
    if (odber === null || okna.length === 0) {
      if (server.podpis !== null) this.#posli(NIC)
      return
    }
    if (server.zruseny && this.u.adresa === odber.adresa) return this.o.odberNeplati(odber.adresa)
    const { tiche_hodiny, skryt_text_upozorneni: skryty } = this.o.nastavenia()
    const texty = await this.o.texty(odber.jazyk)
    if (texty === undefined) return
    const text = druh.text(texty, skryty)
    const opakovat = volba === 'opakovane'
    const odtlacok = naHex(hmac(this.o.kluc, textNaBajty(JSON.stringify([druh.znacka, odber.adresa, odber.od, odber.jazyk, odber.pasmo, odber.povod, text, opakovat, tiche_hodiny]))).subarray(0, 8)).slice(0, DLZKA_ODTLACKU)
    const podpis = odtlacok + (Math.floor(cas / DEN) & 0xffff).toString(16).padStart(4, '0')
    // Dnešné lístky sú najdlhšie, aké sa dajú vyrobiť; pri mnohých tichých hodinách nemusia vystačiť ani na `DOPLN_POD`.
    if (server.podpis === podpis || (server.podpis?.startsWith(odtlacok) === true && server.do - cas >= DOPLN_POD)) return
    const listok = await podpisovacListkov({ verejny: odber.kluc, tajny: odber.tajny }, odber.adresa, odber.povod)
    const balik = await zasifrujUpozornenie({ p256dh: zB64(odber.p256dh), auth: zB64(odber.auth) }, obsahZvonceka(odber, text, druh))
    const hotove = await Promise.all(okna.map(async (o) => ({ ...o, listok: await listok(o.od, ZVONCEK.listok) })))
    // Kým sa podpisovalo, spojenie mohlo spadnúť; po ďalšom sa začne odznova.
    if (this.server === undefined) return
    if (this.#posli({ podpis, adresa: odber.adresa, kluc: zB64(odber.kluc), opakovat, okna: hotove, upozornenia: [balik] })) this.zapamataj({ adresa: odber.adresa } as Partial<U>)
  }

  #posli(s: Omit<Extract<SpravaKlienta, { typ: 'zvoncek' }>, 'typ'>): boolean {
    if (!this.o.posli({ typ: this.druh.zvoncek, ...s })) return false
    this.#vLete = this.o.teraz() + ODPOVED
    return true
  }

  /** Kedy sa smie zvoniť: mesiac dopredu bez tichých hodín, na kusy, na ktoré stačí jeden lístok. */
  #okna(cas: Cas, pasmo: string): { readonly od: Cas; readonly do: Cas }[] {
    const koniec = cas + ZVONCEK.dopredu
    const von: { readonly od: Cas; readonly do: Cas }[] = []
    let od = cas - SKOR
    for (const t of [...oknaTicha(this.o.nastavenia().tiche_hodiny, pasmo, cas, ZVONCEK.dopredu / DEN + 1), { od: koniec, do: koniec }]) {
      const do_ = Math.min(t.od, koniec)
      for (let k = od; k < do_ && von.length < ZVONCEK.okien; k += ZVONCEK.okno) von.push({ od: k, do: Math.min(k + ZVONCEK.okno, do_) })
      od = Math.max(od, t.do)
    }
    return von
  }
}
