// SPDX-License-Identifier: MPL-2.0
//
// Zvonček nákupu (0019). Tri veci, ktoré spolu súvisia len tým, že sa týkajú novej veci v spoločnom zozname:
//   1. čo pridali ostatní a človek to na tomto zariadení ešte nevidel (`nove`),
//   2. vlastný zvonček tohto zariadenia na serveri: balík s pevnou vetou a lístky na mesiac dopredu,
//   3. „zazvoň“ po tom, čo server potvrdil vec, ktorú pridal tento človek, a „videné“, keď sa na zoznam pozrel.

import { DEN, HODINA, type IdHex, naHex, type SpravaKlienta, type SpravaZvoncekMam, type SpravyKlienta, textNaBajty, zB64, ZVONCEK } from '@poznamkovnik/protokol'
import { objekt, zoznamTextov } from '../dokumenty/hodnoty'
import type { Cas, Id, IdClena, NastaveniaUctu, NoveVNakupe, Polozka, Sledovane, TextyUpozorneni, VolbaNakupu, Zoznam, Zrus, ZvoncekNakupu } from '../rozhranie'
import { hmac } from '../sifrovanie/primitiva'
import { Hodnota } from '../sledovane'
import type { Odber } from '../ucet/dokument'
import { Rad } from '../zamok'
import { podpisovacListkov, zasifrujUpozornenie } from './balik'
import { oknaTicha } from './ticho'
import { obsahZvonceka } from './obsah'

/** Lístky sa doplnia, keď ich ostáva na menej dní; kto aplikáciu otvorí raz za dva týždne, o zvonenie nepríde. */
const DOPLN_POD = 20 * DEN
/** Hodiny zariadenia smú ísť o chvíľu napred. */
const SKOR = 5 * 60_000
const ODPOVED = 30_000
const PO_ODMIETNUTI = HODINA
/** „Videné“ odíde toľko po poslednom pohľade a najneskôr toľko po prvom. */
export const [VIDENE_PO, VIDENE_NAJNESKOR] = [3_000, 10_000]
const BEZ_ZVONCEKA = { typ: 'zvoncek', podpis: '0'.repeat(16), adresa: null, kluc: null, opakovat: false, okna: [], upozornenia: [] } as const
/** Modul v nastaveniach účtu. */
const NAKUPY = 'nakupy'
/** Viac Id si netreba pamätať ani pri najdlhšom zozname. */
const PAMATAJ = 2_000
/** Podpis zvončeka: odtlačok všetkého, od čoho závisí, a deň, keď vznikol. */
const DLZKA_ODTLACKU = 12

export interface PriestorNakupu {
  readonly kontext: { readonly id: IdHex }
  readonly zoznamy: { readonly hlavicky: { readonly vsetky: Sledovane<readonly Zoznam[]> }; polozky(zoznam: Id): Sledovane<readonly Polozka[]> }
}
type SpravaZvonceka = Extract<SpravaKlienta, { typ: 'zvoncek' | 'zazvon' | 'videne' }>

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
  readonly rodina: Sledovane<PriestorNakupu | undefined>
  /** Rodina je dočítaná: čo v nej je, je naozaj všetko. */
  docitana(): boolean
  /** Server má zo zoznamu všetko, čo je v ňom napísané na tomto zariadení. */
  odoslany(zoznam: Id): boolean
  /** `false`, keď spojenie s rodinou nie je. */
  posli(s: SpravaZvonceka): boolean
  nacitaj(): Promise<unknown>
  uloz(stav: unknown): Promise<void>
}
/** Čo si zariadenie pamätá len u seba (`miestne`, kľúč `zvoncek`). */
interface Ulozene {
  /** Rodina, ktorej patrí `videne`; v inej sa začína odznova. */
  readonly prePriestor: IdHex
  /** Veci, ktoré človek v zozname už videl. */
  readonly videne: Readonly<Record<Id, readonly Id[]>>
  /** Zoznamy, do ktorých som pridal a na ktoré ešte treba zazvoniť, s číslom okruhu. */
  readonly zazvonit: Readonly<Record<Id, 0 | 1>>
  /** Adresa odberu, s ktorou bol zvonček naposledy odoslaný. */
  readonly adresa: string
}

export class ZvoncekZariadenia implements ZvoncekNakupu {
  readonly nove = new Hodnota<readonly NoveVNakupe[]>([], false, () => void this.#sleduj())
  #u: Ulozene = { prePriestor: '', videne: {}, zazvonit: {}, adresa: '' }
  readonly #nacitanie: Promise<void>
  readonly #rad = new Rad()
  /** Čo má server; `undefined`, kým to na tomto spojení nepovedal, a navždy pri tom, ktorý zvončeky nepozná. */
  #server: SpravaZvoncekMam | undefined
  #pripojene = false
  #vLete = 0
  #pauzaDo = 0
  #casovac: ReturnType<typeof setTimeout> | undefined
  #zatvorene = false
  #priestor: PriestorNakupu | undefined
  readonly #odbery = new Map<Id, Zrus>()
  #zrusHlavicky: Zrus | undefined

  constructor(readonly o: OkolieZvonceka) {
    this.#nacitanie = o.nacitaj().catch(() => undefined).then((x) => {
      const u = objekt(x)
      const videne = Object.fromEntries(Object.entries(objekt(u['videne'])).map(([k, v]) => [k, zoznamTextov(v)]))
      const zazvonit = Object.fromEntries(Object.entries(objekt(u['zazvonit'])).flatMap(([k, v]) => (v === 0 || v === 1 ? [[k, v] as const] : [])))
      // Čo sa medzitým pridalo, má prednosť pred uloženým.
      this.#u = { prePriestor: String(u['prePriestor'] ?? ''), videne, adresa: String(u['adresa'] ?? ''), zazvonit: { ...zazvonit, ...this.#u.zazvonit } }
    })
    if (!o.spolocne) o.volba.subscribe(() => this.prehodnot())
  }

  #zapamataj(zmena: Partial<Ulozene>): void {
    this.#u = { ...this.#u, ...zmena }
    void this.#nacitanie.then(() => this.o.uloz(this.#u)).catch(() => {})
  }

  /** Účet z tohto zariadenia odchádza: server má zvonček zabudnúť hneď, nie až keď odber odmietne služba. */
  odhlas(): void {
    if (this.#server !== undefined && this.#server.podpis !== null) this.#posli(BEZ_ZVONCEKA)
    this.zatvor()
  }

  zatvor(): void {
    this.#zatvorene = true
    clearTimeout(this.#casovac)
    clearTimeout(this.#videneCasovac)
    this.#zrusHlavicky?.()
    for (const zrus of this.#odbery.values()) zrus()
  }

  // ───────── Čo je nové ─────────

  async #sleduj(): Promise<void> {
    if (this.o.spolocne) return this.nove.nastav([])
    await this.#nacitanie
    this.o.rodina.subscribe((p) => {
      if (p === this.#priestor && this.#zrusHlavicky !== undefined) return
      this.#zrusHlavicky?.()
      for (const zrus of this.#odbery.values()) zrus()
      this.#odbery.clear()
      this.#priestor = p
      if (p === undefined) {
        this.#zrusHlavicky = undefined
        return this.#prepocitaj()
      }
      this.#zrusHlavicky = p.zoznamy.hlavicky.vsetky.subscribe((zoznamy) => {
        const zive = new Set(zoznamy.filter((z) => z.zmazane === undefined).map((z) => z.id))
        for (const [id, zrus] of this.#odbery) {
          if (zive.has(id)) continue
          zrus()
          this.#odbery.delete(id)
        }
        for (const id of zive) if (!this.#odbery.has(id)) this.#odbery.set(id, p.zoznamy.polozky(id).subscribe(() => this.#prepocitaj()))
        this.#prepocitaj()
      })
    })
  }

  #planovane = false
  /** Zmeny, ktoré prišli naraz, sa posúdia raz. */
  #prepocitaj(): void {
    if (this.#planovane || !this.#sledujeSa) return
    this.#planovane = true
    queueMicrotask(() => {
      this.#planovane = false
      if (!this.#zatvorene) this.#porovnaj()
    })
  }
  get #sledujeSa(): boolean {
    return this.#zrusHlavicky !== undefined || this.#priestor === undefined
  }

  /** Veci, ktoré ešte treba kúpiť a pridal ich niekto iný. */
  #cudzie(p: PriestorNakupu, zoznam: Id): readonly Polozka[] {
    const ja = this.o.ja()
    return p.zoznamy.polozky(zoznam).hodnota().filter((x) => !x.odskrtnute && x.pridal !== ja)
  }

  #porovnaj(): void {
    const p = this.#priestor
    if (p === undefined) return this.#nastavNove([])
    const zoznamy = p.zoznamy.hlavicky.vsetky.hodnota().filter((z) => z.zmazane === undefined)
    if (!p.zoznamy.hlavicky.vsetky.nacitane() || zoznamy.some((z) => !p.zoznamy.polozky(z.id).nacitane())) return
    if (this.#u.prePriestor !== p.kontext.id) {
      // Kto do rodiny práve vstúpil alebo aplikáciu práve aktualizoval, nemá mať nové všetko, čo tam už bolo.
      if (this.o.docitana()) this.#zapamataj({ prePriestor: p.kontext.id, videne: Object.fromEntries(zoznamy.map((z) => [z.id, this.#cudzie(p, z.id).map((x) => x.id)])) })
      return this.#nastavNove([])
    }
    this.#nastavNove(zoznamy.flatMap((z) => {
      const videne = new Set(this.#u.videne[z.id])
      const polozky = this.#cudzie(p, z.id).filter((x) => !videne.has(x.id))
      return polozky.length === 0 ? [] : [{ zoznam: z.id, priestor: p.kontext.id, polozky }]
    }))
  }
  #nastavNove(nove: readonly NoveVNakupe[]): void {
    if (!this.nove.nacitane() || JSON.stringify(nove) !== JSON.stringify(this.nove.nahliadni())) this.nove.nastav(nove)
  }

  async videne(zoznam: Id): Promise<void> {
    await this.nove.pripravene()
    const p = this.#priestor
    if (p === undefined || !p.zoznamy.hlavicky.vsetky.hodnota().some((z) => z.id === zoznam)) return
    this.zbadane()
    if (!this.nove.nahliadni().some((n) => n.zoznam === zoznam) || this.#u.prePriestor !== p.kontext.id) return
    const zive = new Set(p.zoznamy.hlavicky.vsetky.hodnota().map((z) => z.id))
    const doteraz = Object.fromEntries(Object.entries(this.#u.videne).filter(([id]) => zive.has(id)))
    this.#zapamataj({ videne: { ...doteraz, [zoznam]: this.#cudzie(p, zoznam).map((x) => x.id).slice(-PAMATAJ) } })
    this.#porovnaj()
  }

  /** Odkedy čaká, že sa človek pozrel. */
  #videneOd: Cas | undefined
  #videneCasovac: ReturnType<typeof setTimeout> | undefined
  zbadane(): void {
    if (this.o.spolocne || this.#zatvorene) return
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
    if (this.#videneOd === undefined || this.#server === undefined || !this.o.posli({ typ: 'videne' })) return
    this.#videneOd = undefined
  }

  // ───────── Zazvonenie ostatným ─────────

  /** Človek na tomto zariadení pridal vec do zoznamu rodiny. */
  pridane(zoznam: Id, okruh: 0 | 1): void {
    this.#zapamataj({ zazvonit: { ...this.#u.zazvonit, [zoznam]: okruh } })
    this.prehodnot()
  }

  #zazvon(): void {
    const caka = Object.entries(this.#u.zazvonit)
    if (caka.length === 0 || !this.#pripojene) return
    // Server, ktorý zvončeky pozná, sa ohlásil skôr, než poslal zmeny. Tento nie, niet komu povedať.
    if (this.#server === undefined) return this.o.docitana() ? this.#zapamataj({ zazvonit: {} }) : undefined
    const hotove = caka.filter(([zoznam]) => this.o.odoslany(zoznam))
    const okruhy = new Set(hotove.map(([, okruh]) => okruh))
    for (const okruh of okruhy) if (!this.o.posli({ typ: 'zazvon', okruh })) return
    if (hotove.length > 0) this.#zapamataj({ zazvonit: Object.fromEntries(caka.filter((x) => !hotove.includes(x))) })
  }

  // ───────── Zvonček tohto zariadenia ─────────

  /** Stav spojenia s rodinou alebo toho, čo je v nej odoslané, sa mohol zmeniť. */
  spojenie(pripojene: boolean): void {
    if (this.#pripojene && !pripojene) {
      this.#server = undefined
      this.#vLete = 0
    }
    this.#pripojene = pripojene
    this.#prepocitaj()
    this.prehodnot()
  }

  mam(m: SpravaZvoncekMam): void {
    this.#server = m
    this.#pripojene = true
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
    if (this.#zatvorene) return
    clearTimeout(this.#casovac)
    this.#casovac = setTimeout(() => void this.#posud().catch(() => {}), 50)
  }
  /** Aplikácia odchádza: čo sa pridalo, už server má; zazvoniť treba hneď a povedať aj, že sa človek pozrel. */
  predPozadim(): Promise<void> {
    this.#skusVidene()
    return this.#posud().catch(() => {})
  }

  async #posud(): Promise<void> {
    await this.#nacitanie
    if (this.#zatvorene) return
    this.#zazvon()
    await this.#rad.spusti(() => this.#zosulad())
  }

  async #zosulad(): Promise<void> {
    const server = this.#server
    const cas = this.o.teraz()
    if (server === undefined || this.o.spolocne || this.#pauzaDo > cas || this.#vLete > cas) return
    const odber = this.o.odber()
    if (odber === undefined) return
    const volba = await this.o.volba.pripravene()
    // Kto si Nákupy vypol, v aplikácii by nemal ako zvonenie zastaviť.
    const vypnute = volba === 'nie' || this.o.nastavenia().moduly[NAKUPY] === false
    const okna = odber === null || vypnute ? [] : this.#okna(cas, odber.pasmo)
    if (odber === null || okna.length === 0) {
      if (server.podpis !== null) this.#posli(BEZ_ZVONCEKA)
      return
    }
    if (server.zruseny && this.#u.adresa === odber.adresa) return this.o.odberNeplati(odber.adresa)
    const { tiche_hodiny, skryt_text_upozorneni: skryty } = this.o.nastavenia()
    const texty = await this.o.texty(odber.jazyk)
    if (texty === undefined) return
    const text = texty.nakup(skryty)
    const opakovat = volba === 'opakovane'
    const odtlacok = naHex(hmac(this.o.kluc, textNaBajty(JSON.stringify([1, odber.adresa, odber.od, odber.jazyk, odber.pasmo, odber.povod, text, opakovat, tiche_hodiny]))).subarray(0, 8)).slice(0, DLZKA_ODTLACKU)
    const podpis = odtlacok + (Math.floor(cas / DEN) & 0xffff).toString(16).padStart(4, '0')
    // Dnešné lístky sú najdlhšie, aké sa dajú vyrobiť; pri mnohých tichých hodinách nemusia vystačiť ani na `DOPLN_POD`.
    if (server.podpis === podpis || (server.podpis?.startsWith(odtlacok) === true && server.do - cas >= DOPLN_POD)) return
    const listok = await podpisovacListkov({ verejny: odber.kluc, tajny: odber.tajny }, odber.adresa, odber.povod)
    const balik = await zasifrujUpozornenie({ p256dh: zB64(odber.p256dh), auth: zB64(odber.auth) }, obsahZvonceka(odber, text))
    const hotove = await Promise.all(okna.map(async (o) => ({ ...o, listok: await listok(o.od, ZVONCEK.listok) })))
    // Kým sa podpisovalo, spojenie mohlo spadnúť; po ďalšom sa začne odznova.
    if (this.#server === undefined) return
    if (this.#posli({ typ: 'zvoncek', podpis, adresa: odber.adresa, kluc: zB64(odber.kluc), opakovat, okna: hotove, upozornenia: [balik] })) this.#zapamataj({ adresa: odber.adresa })
  }

  #posli(s: { readonly typ: 'zvoncek' } & SpravyKlienta['zvoncek']): boolean {
    if (!this.o.posli(s)) return false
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
